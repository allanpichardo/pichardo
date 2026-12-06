import {describe, expect, it} from 'vitest';
import {CPPN_CONFIG, resolveCPPNConfig} from './config';

describe('resolveCPPNConfig', () => {
  it('returns default values when no overrides are passed', () => {
    expect(resolveCPPNConfig()).toEqual(CPPN_CONFIG);
  });

  it('merges partial section overrides without mutating defaults', () => {
    const defaultWidth = CPPN_CONFIG.network.width;
    const defaultMonochrome = CPPN_CONFIG.color.monochrome;

    const resolved = resolveCPPNConfig({
      network: {width: 24, depth: 5, seed: 42},
      animation: {latentSpeed: 0.4},
      color: {monochrome: true},
      grain: {intensity: 0.7, noise: 0.35},
    });

    expect(resolved.network.width).toBe(24);
    expect(resolved.network.depth).toBe(5);
    expect(resolved.network.seed).toBe(42);
    expect(resolved.network.inputWeightScale).toBe(
      CPPN_CONFIG.network.inputWeightScale,
    );
    expect(resolved.animation.latentSpeed).toBe(0.4);
    expect(resolved.animation.latentDimensions).toBe(
      CPPN_CONFIG.animation.latentDimensions,
    );
    expect(resolved.color.monochrome).toBe(true);
    expect(resolved.color.colorFloor).toBe(CPPN_CONFIG.color.colorFloor);
    expect(resolved.grain.intensity).toBe(0.7);
    expect(resolved.grain.noise).toBe(0.35);
    expect(resolved.grain.scale).toBe(CPPN_CONFIG.grain.scale);
    expect(CPPN_CONFIG.network.width).toBe(defaultWidth);
    expect(CPPN_CONFIG.color.monochrome).toBe(defaultMonochrome);
  });

  it('clamps unsafe values to valid ranges', () => {
    const resolved = resolveCPPNConfig({
      network: {
        width: 500,
        depth: 0,
        seed: Number.NaN,
        inputWeightScale: -2,
        hiddenWeightScale: -1,
        biasScale: -0.5,
      },
      space: {scale: 0, radialWeight: -1},
      animation: {
        latentSpeed: Number.POSITIVE_INFINITY,
        latentDimensions: 100,
        latentAmplitude: -3,
      },
      color: {colorFloor: 1.5, contrast: 0, saturation: -2},
      grain: {intensity: -1, noise: 2.5, scale: 0},
      render: {maxPixelRatio: 8},
    });

    expect(resolved.network.width).toBe(64);
    expect(resolved.network.depth).toBe(1);
    expect(resolved.network.seed).toBeNull();
    expect(resolved.network.inputWeightScale).toBe(0);
    expect(resolved.network.hiddenWeightScale).toBe(0);
    expect(resolved.network.biasScale).toBe(0);
    expect(resolved.space.scale).toBeGreaterThan(0);
    expect(resolved.space.radialWeight).toBe(0);
    expect(resolved.animation.latentSpeed).toBe(
      CPPN_CONFIG.animation.latentSpeed,
    );
    expect(resolved.animation.latentDimensions).toBe(16);
    expect(resolved.animation.latentAmplitude).toBe(0);
    expect(resolved.color.colorFloor).toBe(1);
    expect(resolved.color.contrast).toBeGreaterThan(0);
    expect(resolved.color.saturation).toBe(0);
    expect(resolved.grain.intensity).toBe(0);
    expect(resolved.grain.noise).toBe(1);
    expect(resolved.grain.scale).toBeGreaterThan(0);
    expect(resolved.render.maxPixelRatio).toBe(3);
  });

  it('allows negative and zero latentSpeed', () => {
    expect(
      resolveCPPNConfig({animation: {latentSpeed: 0}}).animation.latentSpeed,
    ).toBe(0);
    expect(
      resolveCPPNConfig({animation: {latentSpeed: -0.25}}).animation
        .latentSpeed,
    ).toBe(-0.25);
  });
});
