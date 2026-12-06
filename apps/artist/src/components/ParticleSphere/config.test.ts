import {describe, expect, it} from 'vitest';
import {PARTICLE_SPHERE_CONFIG, resolveParticleSphereConfig} from './config';

describe('resolveParticleSphereConfig', () => {
  it('returns default values when no overrides are passed', () => {
    expect(resolveParticleSphereConfig()).toEqual(PARTICLE_SPHERE_CONFIG);
  });

  it('merges partial section overrides without mutating defaults', () => {
    const resolved = resolveParticleSphereConfig({
      particles: {maxCount: 4000, size: 4},
      trail: {duration: 1.2},
      pointer: {strength: 1},
    });

    expect(resolved.particles.maxCount).toBe(4000);
    expect(resolved.particles.minCount).toBe(
      PARTICLE_SPHERE_CONFIG.particles.minCount,
    );
    expect(resolved.particles.size).toBe(4);
    expect(resolved.trail.duration).toBe(1.2);
    expect(resolved.trail.samples).toBe(PARTICLE_SPHERE_CONFIG.trail.samples);
    expect(resolved.pointer.strength).toBe(1);
    expect(resolved.pointer.depthZ).toBe(PARTICLE_SPHERE_CONFIG.pointer.depthZ);
    expect(PARTICLE_SPHERE_CONFIG.trail.duration).toBe(0.65);
  });

  it('clamps unsafe values to valid ranges', () => {
    const resolved = resolveParticleSphereConfig({
      particles: {minCount: 2000, maxCount: 500, size: 0, cameraScale: -1},
      trail: {samples: 200, duration: 0, opacity: 2, tailTaper: -0.5},
      motion: {differentialFloor: 0},
      pointer: {radiusSquared: 0, maxPull: 0},
      shading: {colorFloor: 1.5, backBrightness: -1, backOpacity: 2},
    });

    expect(resolved.particles.minCount).toBe(2000);
    expect(resolved.particles.maxCount).toBe(2000);
    expect(resolved.particles.size).toBeGreaterThan(0);
    expect(resolved.particles.cameraScale).toBeGreaterThan(0);
    expect(resolved.trail.samples).toBe(48);
    expect(resolved.trail.duration).toBeGreaterThan(0);
    expect(resolved.trail.opacity).toBe(1);
    expect(resolved.trail.tailTaper).toBe(0);
    expect(resolved.motion.differentialFloor).toBeGreaterThan(0);
    expect(resolved.pointer.radiusSquared).toBeGreaterThan(0);
    expect(resolved.pointer.maxPull).toBeGreaterThan(0);
    expect(resolved.shading.colorFloor).toBe(1);
    expect(resolved.shading.backBrightness).toBe(0);
    expect(resolved.shading.backOpacity).toBe(1);
  });
});
