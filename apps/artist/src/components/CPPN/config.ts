export interface CPPNConfig {
  network: {
    /** Number of neurons per hidden layer (clamped to 1–64). */
    width: number;
    /** Number of hidden layers (clamped to 1–12). */
    depth: number;
    /** Optional deterministic seed (null generates a fresh network per mount). */
    seed: number | null;
    /** Weight initialization scale for the input layer (spatial feature complexity). */
    inputWeightScale: number;
    /** Weight initialization scale for hidden and output layers (variance-scaled by width). */
    hiddenWeightScale: number;
    /** Bias initialization scale across layers. */
    biasScale: number;
  };
  space: {
    /** Spatial coordinate zoom/frequency scale (higher zooms out / adds repetition). */
    scale: number;
    /** Influence of radial distance r = length(p) as an input (0 disables radial pull). */
    radialWeight: number;
  };
  animation: {
    /** Latent space traversal speed in radians per second (0 pauses, negative reverses). */
    latentSpeed: number;
    /** Number of animated latent vector dimensions (clamped to 1–16). */
    latentDimensions: number;
    /** Traversal radius in latent space (controls how strongly the pattern morphs). */
    latentAmplitude: number;
  };
  color: {
    /** Converts the CPPN RGB output to perceptual Rec. 709 luminance grayscale. */
    monochrome: boolean;
    /** Minimum brightness floor (0 to 1). */
    colorFloor: number;
    /** Pre-activation contrast gain on the RGB output layer. */
    contrast: number;
    /** Color saturation multiplier when monochrome is false (0 = gray, 1 = natural, >1 = vivid). */
    saturation: number;
  };
  grain: {
    /** Multi-scale grainy distortion along color transitions (0 disables). */
    intensity: number;
    /** Tactile surface grain overlay strength (0 to 1, 0 disables). */
    noise: number;
    /** Spatial frequency scale of the grain texture (higher = finer, lower = coarser). */
    scale: number;
  };
  render: {
    /** Maximum device pixel ratio used for the WebGL drawing buffer (clamped to 0.5–3). */
    maxPixelRatio: number;
  };
}

export type CPPNConfigOverrides = {
  [Section in keyof CPPNConfig]?: Partial<CPPNConfig[Section]>;
};

export const CPPN_CONFIG: CPPNConfig = {
  network: {
    width: 6,
    depth: 2,
    seed: null,
    inputWeightScale: 1.2,
    hiddenWeightScale: 0.9,
    biasScale: 0.8,
  },
  space: {
    scale: 1.5,
    radialWeight: 0.75,
  },
  animation: {
    latentSpeed: 0.15,
    latentDimensions: 4,
    latentAmplitude: 1.0,
  },
  color: {
    monochrome: false,
    colorFloor: 0.018,
    contrast: 1.0,
    saturation: 1.0,
  },
  grain: {
    intensity: 0.45,
    noise: 0.25,
    scale: 0.7,
  },
  render: {
    maxPixelRatio: 2,
  },
};

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export function resolveCPPNConfig(overrides?: CPPNConfigOverrides): CPPNConfig {
  const network = {
    ...CPPN_CONFIG.network,
    ...overrides?.network,
  };
  const space = {
    ...CPPN_CONFIG.space,
    ...overrides?.space,
  };
  const animation = {
    ...CPPN_CONFIG.animation,
    ...overrides?.animation,
  };
  const color = {
    ...CPPN_CONFIG.color,
    ...overrides?.color,
  };
  const grain = {
    ...CPPN_CONFIG.grain,
    ...overrides?.grain,
  };
  const render = {
    ...CPPN_CONFIG.render,
    ...overrides?.render,
  };

  return {
    network: {
      width: clamp(Math.round(network.width), 1, 64),
      depth: clamp(Math.round(network.depth), 1, 12),
      seed:
        network.seed === null || !Number.isFinite(network.seed)
          ? null
          : Math.trunc(network.seed),
      inputWeightScale: Math.max(0, network.inputWeightScale),
      hiddenWeightScale: Math.max(0, network.hiddenWeightScale),
      biasScale: Math.max(0, network.biasScale),
    },
    space: {
      scale: Math.max(0.05, space.scale),
      radialWeight: Math.max(0, space.radialWeight),
    },
    animation: {
      latentSpeed: Number.isFinite(animation.latentSpeed)
        ? animation.latentSpeed
        : CPPN_CONFIG.animation.latentSpeed,
      latentDimensions: clamp(Math.round(animation.latentDimensions), 1, 16),
      latentAmplitude: Math.max(0, animation.latentAmplitude),
    },
    color: {
      monochrome: Boolean(color.monochrome),
      colorFloor: clamp(color.colorFloor, 0, 1),
      contrast: Math.max(0.05, color.contrast),
      saturation: Math.max(0, color.saturation),
    },
    grain: {
      intensity: Math.max(0, grain.intensity),
      noise: clamp(grain.noise, 0, 1),
      scale: Math.max(0.05, grain.scale),
    },
    render: {
      maxPixelRatio: clamp(render.maxPixelRatio, 0.5, 3),
    },
  };
}
