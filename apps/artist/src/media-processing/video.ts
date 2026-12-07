import {stat} from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import {runProcess} from './process';
import type {Artifact, Probe, Renditions} from './types';

function object(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new Error('Invalid video metadata.');
  return Object.fromEntries(Object.entries(value));
}
function number(value: unknown) {
  const result =
    typeof value === 'number'
      ? value
      : typeof value === 'string'
        ? Number(value)
        : NaN;
  if (!Number.isFinite(result))
    throw new Error('Invalid numeric video metadata.');
  return result;
}
export async function probeVideo(filename: string): Promise<Probe> {
  const parsed: unknown = JSON.parse(
    await runProcess(
      'ffprobe',
      [
        '-v',
        'error',
        '-protocol_whitelist',
        'file,pipe',
        '-show_streams',
        '-show_format',
        '-of',
        'json',
        filename,
      ],
      30_000,
    ),
  );
  const result = object(parsed);
  if (!Array.isArray(result.streams)) throw new Error('No video streams.');
  const streams = result.streams.map(object);
  const video = streams.find(
    (stream) =>
      stream.codec_type === 'video' &&
      !object(stream.disposition ?? {}).attached_pic,
  );
  if (!video) throw new Error('A real video stream is required.');
  const format = object(result.format);
  const width = number(video.width);
  const height = number(video.height);
  const duration = number(format.duration ?? video.duration);
  const rate =
    typeof video.avg_frame_rate === 'string'
      ? video.avg_frame_rate.split('/').map(Number)
      : [30, 1];
  const fps = rate[1] ? (rate[0] ?? 30) / rate[1] : 30;
  if (width < 1 || height < 1 || width * height > 100_000_000 || duration <= 0)
    throw new Error('Unsupported video dimensions or duration.');
  return {
    streamIndex: number(video.index),
    width,
    height,
    duration,
    fps: fps > 0 ? fps : 30,
    audio: streams.some((stream) => stream.codec_type === 'audio'),
    codec: String(video.codec_name),
    format: String(format.format_name),
  };
}
export function previewSegments(duration: number) {
  if (duration <= 6) return [{start: 0, duration}];
  return [0.1, 0.5, 0.9].map((fraction) => ({
    start: Math.min(duration - 2, duration * fraction),
    duration: 2,
  }));
}
export interface VideoProgressEvent {
  stage: 'probe' | 'webm' | 'mp4' | 'poster' | 'preview';
  status: 'started' | 'progress' | 'completed';
  elapsedSeconds?: number;
  percent?: number;
  speed?: string;
  bytes?: number;
  width?: number;
  height?: number;
  durationSeconds?: number;
  codec?: string;
}
export type VideoProgressReporter = (event: VideoProgressEvent) => void;
function elapsedSeconds(startedAt: number) {
  return Number(((Date.now() - startedAt) / 1000).toFixed(1));
}
export function createProgressParser(
  durationSeconds: number,
  onProgress: (update: {percent: number; speed?: string}) => void,
  intervalMs = 10_000,
  now: () => number = Date.now,
) {
  let outTimeUs: number | undefined;
  let speed: string | undefined;
  let lastReport = now();
  return (line: string) => {
    const separator = line.indexOf('=');
    if (separator < 1) return;
    const key = line.slice(0, separator).trim();
    const value = line.slice(separator + 1).trim();
    if (key === 'out_time_us' || key === 'out_time_ms') {
      const parsed = Number(value);
      if (Number.isFinite(parsed) && parsed >= 0) outTimeUs = parsed;
    } else if (key === 'speed' && value && value !== 'N/A') {
      speed = value;
    } else if (key === 'progress') {
      if (
        value === 'continue' &&
        now() - lastReport >= intervalMs &&
        outTimeUs !== undefined &&
        durationSeconds > 0
      ) {
        const percent = Math.min(
          99,
          Math.max(
            0,
            Math.round((outTimeUs / 1_000_000 / durationSeconds) * 100),
          ),
        );
        onProgress({percent, ...(speed ? {speed} : {})});
        lastReport = now();
      }
      outTimeUs = undefined;
      speed = undefined;
    }
  };
}
const ffmpeg = (args: string[], onStdoutLine?: (line: string) => void) =>
  runProcess(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-nostdin',
      '-y',
      ...(onStdoutLine ? ['-progress', 'pipe:1', '-nostats'] : []),
      '-protocol_whitelist',
      'file,pipe',
      ...args,
    ],
    undefined,
    onStdoutLine,
  );
export async function videoRenditions(
  source: string,
  directory: string,
  generation: string,
  onProgress?: VideoProgressReporter,
): Promise<Renditions> {
  const input = await probeVideo(source);
  onProgress?.({
    stage: 'probe',
    status: 'completed',
    width: input.width,
    height: input.height,
    durationSeconds: Number(input.duration.toFixed(1)),
    codec: input.codec,
  });
  const fps = Math.min(30, input.fps);
  const scale = `scale=w='min(1920,iw)':h='min(1080,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1,fps=${fps}`;
  const webm = `${generation}-primary.webm`;
  const mp4 = `${generation}-mp4.mp4`;
  const common = [
    '-i',
    source,
    '-map',
    `0:${input.streamIndex}`,
    '-map',
    '0:a:0?',
    '-vf',
    scale,
    '-map_metadata',
    '-1',
    '-sn',
    '-dn',
  ];
  const webmStart = Date.now();
  onProgress?.({stage: 'webm', status: 'started'});
  await ffmpeg(
    [
      ...common,
      '-c:v',
      'libsvtav1',
      '-crf',
      '30',
      '-preset',
      '8',
      '-svtav1-params',
      'lp=2',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'libopus',
      '-b:a',
      '128k',
      path.join(directory, webm),
    ],
    onProgress
      ? createProgressParser(input.duration, (update) => {
          onProgress({
            stage: 'webm',
            status: 'progress',
            elapsedSeconds: elapsedSeconds(webmStart),
            ...update,
          });
        })
      : undefined,
  );
  onProgress?.({
    stage: 'webm',
    status: 'completed',
    elapsedSeconds: elapsedSeconds(webmStart),
    bytes: (await stat(path.join(directory, webm))).size,
  });
  const mp4Start = Date.now();
  onProgress?.({stage: 'mp4', status: 'started'});
  await ffmpeg(
    [
      ...common,
      '-c:v',
      'libx264',
      '-crf',
      '23',
      '-preset',
      'medium',
      '-threads',
      '2',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      '-movflags',
      '+faststart',
      path.join(directory, mp4),
    ],
    onProgress
      ? createProgressParser(input.duration, (update) => {
          onProgress({
            stage: 'mp4',
            status: 'progress',
            elapsedSeconds: elapsedSeconds(mp4Start),
            ...update,
          });
        })
      : undefined,
  );
  onProgress?.({
    stage: 'mp4',
    status: 'completed',
    elapsedSeconds: elapsedSeconds(mp4Start),
    bytes: (await stat(path.join(directory, mp4))).size,
  });
  const artifacts: Artifact[] = [];
  for (const output of [
    {filename: webm, role: 'primary', mimeType: 'video/webm', codec: 'av1'},
    {filename: mp4, role: 'mp4', mimeType: 'video/mp4', codec: 'h264'},
  ] satisfies {
    filename: string;
    role: Artifact['role'];
    mimeType: string;
    codec: string;
  }[]) {
    const filename = path.join(directory, output.filename);
    const metadata = await probeVideo(filename);
    if (
      metadata.codec !== output.codec ||
      metadata.width > 1920 ||
      metadata.height > 1080 ||
      metadata.fps > 30.1 ||
      metadata.audio !== input.audio ||
      Math.abs(metadata.duration - input.duration) > 1
    )
      throw new Error('Video output validation failed.');
    artifacts.push({
      role: output.role,
      filename: output.filename,
      mimeType: output.mimeType,
      filesize: (await stat(filename)).size,
      width: metadata.width,
      height: metadata.height,
    });
  }
  const poster = `${generation}-poster.webp`;
  const posterStart = Date.now();
  await ffmpeg([
    '-ss',
    String(Math.min(input.duration / 2, input.duration - 0.01)),
    '-i',
    source,
    '-map',
    `0:${input.streamIndex}`,
    '-frames:v',
    '1',
    '-vf',
    "scale=w='min(640,iw)':h='min(640,ih)':force_original_aspect_ratio=decrease",
    '-c:v',
    'libwebp',
    '-quality',
    '90',
    path.join(directory, poster),
  ]);
  const posterMeta = await sharp(path.join(directory, poster)).metadata();
  const posterBytes = (await stat(path.join(directory, poster))).size;
  onProgress?.({
    stage: 'poster',
    status: 'completed',
    elapsedSeconds: elapsedSeconds(posterStart),
    bytes: posterBytes,
  });
  artifacts.push({
    role: 'poster',
    filename: poster,
    mimeType: 'image/webp',
    filesize: posterBytes,
    width: posterMeta.width ?? 1,
    height: posterMeta.height ?? 1,
  });
  const preview = `${generation}-preview.gif`;
  const previewStart = Date.now();
  onProgress?.({stage: 'preview', status: 'started'});
  for (const settings of [
    {width: 320, fps: 8},
    {width: 240, fps: 6},
    {width: 160, fps: 4},
  ]) {
    const segments = previewSegments(input.duration);
    const filters = segments.map(
      (segment, index) =>
        `[0:${input.streamIndex}]trim=start=${segment.start}:duration=${segment.duration},setpts=PTS-STARTPTS[s${index}]`,
    );
    const joined = segments.map((_, index) => `[s${index}]`).join('');
    filters.push(
      `${joined}concat=n=${segments.length}:v=1:a=0,fps=${settings.fps},scale=w='min(${settings.width},iw)':h='min(${settings.width},ih)':force_original_aspect_ratio=decrease,split[a][b]`,
      '[a]palettegen=max_colors=128[p]',
      '[b][p]paletteuse=dither=bayer[out]',
    );
    await ffmpeg([
      '-i',
      source,
      '-filter_complex_threads',
      '1',
      '-filter_complex',
      filters.join(';'),
      '-map',
      '[out]',
      '-an',
      '-loop',
      '0',
      path.join(directory, preview),
    ]);
    if ((await stat(path.join(directory, preview))).size < 2_000_000) break;
  }
  const previewMeta = await sharp(path.join(directory, preview), {
    animated: true,
  }).metadata();
  const previewBytes = (await stat(path.join(directory, preview))).size;
  if (previewBytes >= 2_000_000 || !previewMeta.pages || previewMeta.pages < 1)
    throw new Error('Preview output validation failed.');
  onProgress?.({
    stage: 'preview',
    status: 'completed',
    elapsedSeconds: elapsedSeconds(previewStart),
    bytes: previewBytes,
  });
  artifacts.push({
    role: 'preview',
    filename: preview,
    mimeType: 'image/gif',
    filesize: previewBytes,
    width: previewMeta.width ?? 1,
    height: previewMeta.pageHeight ?? previewMeta.height ?? 1,
  });
  return {kind: 'video', duration: input.duration, artifacts};
}
