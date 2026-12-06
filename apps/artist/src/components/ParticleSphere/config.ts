export interface ParticleSphereConfig {
  particles: {
    /** Particle diameter in CSS pixels. */
    size: number;
    /** Minimum particle count on small viewports. */
    minCount: number;
    /** Maximum particle count on large viewports. */
    maxCount: number;
    /** Reference particle count at an 800px shorter viewport side. */
    densityBase: number;
    /** Camera zoom relative to the shorter viewport dimension. */
    cameraScale: number;
    /** Sphere tilt around the X axis, in radians. */
    tiltX: number;
    /** Amplitude of 3D noise applied to base sphere positions. */
    noiseStrength: number;
    /** Spatial frequency of 3D position noise. */
    noiseFrequency: number;
  };
  trail: {
    /** Trail persistence in seconds. */
    duration: number;
    /** Number of sample points along each trail (clamped to 2–48). */
    samples: number;
    /** Tail tip width relative to the particle head (0 to 1). */
    tailTaper: number;
    /** Peak trail opacity at the head (0 to 1). */
    opacity: number;
    /** Exponential opacity falloff along the trail (higher fades sooner). */
    fadeExponent: number;
  };
  motion: {
    /** Base rotation speed around the Y axis, in radians per second. */
    rotationSpeed: number;
    /** Exponent for radius-based differential spin (higher = faster core vs. outer shell). */
    differentialExponent: number;
    /** Lower bound on the differential divisor (caps maximum inner spin speed). */
    differentialFloor: number;
  };
  pointer: {
    /** Pointer force strength (negative repels, positive attracts). */
    strength: number;
    /** Z depth of the virtual pointer plane in world units. */
    depthZ: number;
    /** Squared falloff radius of pointer influence in world units. */
    radiusSquared: number;
    /** Maximum displacement distance applied by the pointer. */
    maxPull: number;
    /** Exponential smoothing rate for pointer position tracking. */
    positionSmoothing: number;
    /** Exponential smoothing rate for interaction strength ease-in/out. */
    strengthSmoothing: number;
  };
  shading: {
    /** Minimum RGB brightness floor of the CPPN color palette (0 to 1). */
    colorFloor: number;
    /** Brightness multiplier for the farthest back-side particles (0 to 1). */
    backBrightness: number;
    /** Opacity multiplier for the farthest back-side particles (0 to 1). */
    backOpacity: number;
  };
}

export type ParticleSphereConfigOverrides = {
  [Section in keyof ParticleSphereConfig]?: Partial<
    ParticleSphereConfig[Section]
  >;
};

export const PARTICLE_SPHERE_CONFIG: ParticleSphereConfig = {
  particles: {
    size: 100.5,
    minCount: 1200,
    maxCount: 1200,
    densityBase: 120000,
    cameraScale: 0.9,
    tiltX: 0.15,
    noiseStrength: 0.5025,
    noiseFrequency: 18,
  },
  trail: {
    duration: 0.25,
    samples: 24,
    tailTaper: 0.12,
    opacity: 0.72,
    fadeExponent: 1.8,
  },
  motion: {
    rotationSpeed: 0.012,
    differentialExponent: 12,
    differentialFloor: 0.25,
  },
  pointer: {
    strength: -1,
    depthZ: 0.7,
    radiusSquared: 0.05,
    maxPull: 0.65,
    positionSmoothing: 10,
    strengthSmoothing: 7,
  },
  shading: {
    colorFloor: 0.018,
    backBrightness: 0.55,
    backOpacity: 0.45,
  },
};

export function resolveParticleSphereConfig(
  overrides?: ParticleSphereConfigOverrides,
): ParticleSphereConfig {
  const particles = {
    ...PARTICLE_SPHERE_CONFIG.particles,
    ...overrides?.particles,
  };
  const trail = {
    ...PARTICLE_SPHERE_CONFIG.trail,
    ...overrides?.trail,
  };
  const motion = {
    ...PARTICLE_SPHERE_CONFIG.motion,
    ...overrides?.motion,
  };
  const pointer = {
    ...PARTICLE_SPHERE_CONFIG.pointer,
    ...overrides?.pointer,
  };
  const shading = {
    ...PARTICLE_SPHERE_CONFIG.shading,
    ...overrides?.shading,
  };

  const minCount = Math.max(1, Math.round(particles.minCount));
  const maxCount = Math.max(minCount, Math.round(particles.maxCount));

  return {
    particles: {
      ...particles,
      size: Math.max(0.5, particles.size),
      minCount,
      maxCount,
      densityBase: Math.max(1, particles.densityBase),
      cameraScale: Math.max(0.05, particles.cameraScale),
    },
    trail: {
      duration: Math.max(0.01, trail.duration),
      samples: Math.max(2, Math.min(48, Math.round(trail.samples))),
      tailTaper: Math.max(0, Math.min(1, trail.tailTaper)),
      opacity: Math.max(0, Math.min(1, trail.opacity)),
      fadeExponent: Math.max(0.1, trail.fadeExponent),
    },
    motion: {
      ...motion,
      differentialFloor: Math.max(0.001, motion.differentialFloor),
    },
    pointer: {
      ...pointer,
      radiusSquared: Math.max(0.0001, pointer.radiusSquared),
      maxPull: Math.max(0.0001, pointer.maxPull),
      positionSmoothing: Math.max(0.1, pointer.positionSmoothing),
      strengthSmoothing: Math.max(0.1, pointer.strengthSmoothing),
    },
    shading: {
      colorFloor: Math.max(0, Math.min(1, shading.colorFloor)),
      backBrightness: Math.max(0, Math.min(1, shading.backBrightness)),
      backOpacity: Math.max(0, Math.min(1, shading.backOpacity)),
    },
  };
}
