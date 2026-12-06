import {Vector4} from 'three';
import {describe, expect, it} from 'vitest';
import {buildTrailAttributes, createTrailHistory} from './trails';

describe('createTrailHistory', () => {
  it('seeds past rotation evenly when motion is enabled and stays static for reduced motion', () => {
    const history = createTrailHistory(5, 0.4);
    history.seed(new Vector4(0.2, -0.3, 0, 1.0), 0.5);

    expect(history.samples.map((sample) => sample.w)).toEqual([
      1.0, 0.95, 0.9, 0.85, 0.8,
    ]);
    for (const sample of history.samples) {
      expect(sample.x).toBeCloseTo(0.2);
      expect(sample.y).toBeCloseTo(-0.3);
      expect(sample.z).toBeCloseTo(0);
    }

    history.seed(new Vector4(0, 0, 0, 1.0), 0);
    expect(history.samples.map((sample) => sample.w)).toEqual([
      1.0, 1.0, 1.0, 1.0, 1.0,
    ]);
  });

  it('maintains exact sample ages across arbitrary frame rates and frame drops', () => {
    const sampleCount = 6;
    const duration = 0.5;
    const interval = duration / (sampleCount - 1); // 0.1s
    const speed = 2.0;

    const history = createTrailHistory(sampleCount, duration);
    history.seed(new Vector4(0, 0, 0, 0), speed);

    // Simulate irregular frame times (120Hz, 60Hz, and a large 0.23s drop)
    const deltas = [0.008, 0.016, 0.016, 0.05, 0.03, 0.23, 0.017, 0.044];
    let time = 0;

    for (const delta of deltas) {
      time += delta;
      history.update(new Vector4(time, -time, -0.5, time * speed), delta);

      for (let index = 0; index < sampleCount; index++) {
        const expectedTime = time - index * interval;
        const sample = history.samples[index];
        expect(sample?.w).toBeCloseTo(expectedTime * speed, 5);
      }
    }
  });

  it('captures pointer deflections along the trail without discontinuities across shift boundaries', () => {
    const history = createTrailHistory(5, 0.4); // 0.1s per sample
    history.seed(new Vector4(0, 0, 0, 0), 1.0);

    // Step smoothly across multiple sample boundaries while pointer moves linearly
    const step = 0.025;
    let time = 0;
    let previousTailX = history.samples[4]?.x ?? 0;

    for (let frame = 0; frame < 40; frame++) {
      time += step;
      history.update(new Vector4(time * 3, 0, -1, time), step);
      const tailX = history.samples[4]?.x ?? 0;
      expect(tailX).toBeGreaterThanOrEqual(previousTailX - 1e-6);
      previousTailX = tailX;
    }

    // After 1.0s of linear pointer movement (x = 3t), sample i should sit at 3 * (1 - 0.1 * i)
    for (let index = 0; index < 5; index++) {
      expect(history.samples[index]?.x).toBeCloseTo(3 * (1 - 0.1 * index), 5);
    }
  });
});

describe('buildTrailAttributes', () => {
  it('generates paired ribbon vertices and triangle indices for every particle', () => {
    const basePositions = new Float32Array([1, 2, 3, -4, 5, -6]);
    const {positions, trail, indices} = buildTrailAttributes(basePositions, 4);

    // 2 particles * 4 samples * 2 sides = 16 vertices
    expect(positions).toHaveLength(16 * 3);
    expect(trail).toHaveLength(16 * 2);
    // 2 particles * 3 segments * 6 indices = 36 indices
    expect(indices).toHaveLength(36);

    // First particle repeats (1, 2, 3) across its 8 vertices
    for (let vertex = 0; vertex < 8; vertex++) {
      expect(positions[vertex * 3]).toBe(1);
      expect(positions[vertex * 3 + 1]).toBe(2);
      expect(positions[vertex * 3 + 2]).toBe(3);
      expect(trail[vertex * 2]).toBe(Math.floor(vertex / 2));
      expect(trail[vertex * 2 + 1]).toBe(vertex % 2 === 0 ? -1 : 1);
    }

    // Second particle repeats (-4, 5, -6) across vertices 8..15
    for (let vertex = 8; vertex < 16; vertex++) {
      expect(positions[vertex * 3]).toBe(-4);
      expect(positions[vertex * 3 + 1]).toBe(5);
      expect(positions[vertex * 3 + 2]).toBe(-6);
    }

    // First quad of particle 0 connects vertices (0, 2, 1) and (1, 2, 3)
    expect(Array.from(indices.slice(0, 6))).toEqual([0, 2, 1, 1, 2, 3]);
    // First quad of particle 1 starts at vertex 8
    expect(Array.from(indices.slice(18, 24))).toEqual([8, 10, 9, 9, 10, 11]);
  });
});
