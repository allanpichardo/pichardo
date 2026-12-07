import {getInfo, getPublished} from '../content/queries';
import type {LlmsInput} from './llms';

export async function loadLlmsInput(): Promise<LlmsInput> {
  const [info, pages, works, events, posts] = await Promise.all([
    getInfo(),
    getPublished('pages'),
    getPublished('works'),
    getPublished('events'),
    getPublished('posts'),
  ]);
  return {
    info,
    pages,
    works,
    events,
    posts,
    origin: process.env.ARTIST_URL || 'http://localhost:3000',
  };
}

export function markdownResponse(body: string): Response {
  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, max-age=0, must-revalidate',
    },
  });
}
