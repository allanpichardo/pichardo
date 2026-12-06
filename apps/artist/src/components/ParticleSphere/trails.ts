import {Vector4} from 'three';
import {PARTICLE_SPHERE_CONFIG} from './config';

export interface TrailHistory {
  readonly samples: Vector4[];
  seed(state: Vector4, rotationVelocity: number): void;
  update(state: Vector4, delta: number): void;
}

export function createTrailHistory(
  sampleCount = PARTICLE_SPHERE_CONFIG.trail.samples,
  duration = PARTICLE_SPHERE_CONFIG.trail.duration,
): TrailHistory {
  const sampleInterval = duration / Math.max(sampleCount - 1, 1);
  const rawHistory = Array.from({length: sampleCount + 1}, () => new Vector4());
  const samples = Array.from({length: sampleCount}, () => new Vector4());
  const previousState = new Vector4();
  let accumulator = 0;

  function syncSamples() {
    const head = samples[0];
    const current = rawHistory[0];
    if (head && current) head.copy(current);

    const alpha = 1 - accumulator / sampleInterval;
    for (let index = 1; index < sampleCount; index++) {
      const target = samples[index];
      const newer = rawHistory[index];
      const older = rawHistory[index + 1];
      if (target && newer && older) {
        target.lerpVectors(newer, older, alpha);
      }
    }
  }

  function seed(state: Vector4, rotationVelocity: number) {
    accumulator = 0;
    previousState.copy(state);

    const current = rawHistory[0];
    if (current) current.copy(state);

    for (let index = 1; index <= sampleCount; index++) {
      const entry = rawHistory[index];
      if (entry) {
        entry.set(
          state.x,
          state.y,
          state.z,
          state.w - (index - 1) * sampleInterval * rotationVelocity,
        );
      }
    }

    syncSamples();
  }

  function update(state: Vector4, delta: number) {
    const clampedDelta = Math.max(0, delta);
    accumulator += clampedDelta;

    while (accumulator >= sampleInterval) {
      const overshoot = accumulator - sampleInterval;
      const fraction =
        clampedDelta > 0
          ? Math.min(1, Math.max(0, 1 - overshoot / clampedDelta))
          : 1;

      for (let index = sampleCount; index >= 2; index--) {
        const destination = rawHistory[index];
        const source = rawHistory[index - 1];
        if (destination && source) destination.copy(source);
      }

      const newestSnapshot = rawHistory[1];
      if (newestSnapshot) {
        newestSnapshot.lerpVectors(previousState, state, fraction);
      }

      accumulator -= sampleInterval;
    }

    const current = rawHistory[0];
    if (current) current.copy(state);
    previousState.copy(state);

    syncSamples();
  }

  return {
    samples,
    seed,
    update,
  };
}

export function buildTrailAttributes(
  basePositions: Float32Array,
  sampleCount = PARTICLE_SPHERE_CONFIG.trail.samples,
) {
  const particleCount = Math.floor(basePositions.length / 3);
  const verticesPerParticle = sampleCount * 2;
  const vertexCount = particleCount * verticesPerParticle;
  const positions = new Float32Array(vertexCount * 3);
  const trail = new Float32Array(vertexCount * 2);
  const segmentsPerParticle = Math.max(sampleCount - 1, 0);
  const indices = new Uint32Array(particleCount * segmentsPerParticle * 6);

  let indexOffset = 0;

  for (let particle = 0; particle < particleCount; particle++) {
    const baseOffset = particle * 3;
    const x = basePositions[baseOffset] ?? 0;
    const y = basePositions[baseOffset + 1] ?? 0;
    const z = basePositions[baseOffset + 2] ?? 0;
    const particleVertexStart = particle * verticesPerParticle;

    for (let sample = 0; sample < sampleCount; sample++) {
      const leftVertex = particleVertexStart + sample * 2;
      const rightVertex = leftVertex + 1;

      const leftPosOffset = leftVertex * 3;
      positions[leftPosOffset] = x;
      positions[leftPosOffset + 1] = y;
      positions[leftPosOffset + 2] = z;

      const rightPosOffset = rightVertex * 3;
      positions[rightPosOffset] = x;
      positions[rightPosOffset + 1] = y;
      positions[rightPosOffset + 2] = z;

      const leftTrailOffset = leftVertex * 2;
      trail[leftTrailOffset] = sample;
      trail[leftTrailOffset + 1] = -1;

      const rightTrailOffset = rightVertex * 2;
      trail[rightTrailOffset] = sample;
      trail[rightTrailOffset + 1] = 1;
    }

    for (let segment = 0; segment < segmentsPerParticle; segment++) {
      const a = particleVertexStart + segment * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;

      indices[indexOffset++] = a;
      indices[indexOffset++] = c;
      indices[indexOffset++] = b;
      indices[indexOffset++] = b;
      indices[indexOffset++] = c;
      indices[indexOffset++] = d;
    }
  }

  return {positions, trail, indices};
}
