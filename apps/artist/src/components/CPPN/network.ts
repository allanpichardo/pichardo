import type {CPPNConfig} from './config';

export interface CPPNNetwork {
  width: number;
  depth: number;
  blocks: number;
  tailMask: readonly [number, number, number, number];
  weightTexWidth: number;
  weightTexHeight: number;
  weightData: Float32Array;
  biasTexWidth: number;
  biasTexHeight: number;
  biasData: Float32Array;
  noiseTexSize: number;
  noiseData: Uint8Array;
  updateLatentBiases: (time: number) => void;
}

const GOLDEN_RATIO_CONJUGATE = 0.6180339887498949;
const NOISE_TEXTURE_SIZE = 100;

function createRng(seed: number | null): () => number {
  if (seed === null) return Math.random;

  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createCPPNNetwork(config: CPPNConfig): CPPNNetwork {
  const {width, depth, seed, inputWeightScale, hiddenWeightScale, biasScale} =
    config.network;
  const {latentDimensions, latentAmplitude} = config.animation;

  const blocks = Math.ceil(width / 4);
  const tailCount = width - (blocks - 1) * 4;
  const tailMask: readonly [number, number, number, number] = [
    1,
    tailCount >= 2 ? 1 : 0,
    tailCount >= 3 ? 1 : 0,
    tailCount >= 4 ? 1 : 0,
  ];

  const rand = createRng(seed);
  const randRange = (scale: number) => (rand() * 2 - 1) * scale;

  const weightTexWidth = blocks;
  const weightTexHeight = 4 * blocks * depth + 4;
  const weightData = new Float32Array(weightTexWidth * weightTexHeight * 4);

  const setWeightTexel = (
    colBlock: number,
    row: number,
    v0: number,
    v1: number,
    v2: number,
    v3: number,
  ) => {
    const offset = (row * weightTexWidth + colBlock) * 4;
    weightData[offset] = v0;
    weightData[offset + 1] = v1;
    weightData[offset + 2] = v2;
    weightData[offset + 3] = v3;
  };

  // Layer 0: spatial input vec4(x, y, r, 0) -> hidden layer 0
  for (let outNeuron = 0; outNeuron < width; outNeuron++) {
    setWeightTexel(
      0,
      outNeuron,
      randRange(inputWeightScale),
      randRange(inputWeightScale),
      randRange(inputWeightScale),
      0,
    );
  }

  // Variance-scaled hidden and output weights (matches ParticleSphere at width=8)
  const scaledHidden = hiddenWeightScale * Math.sqrt(8 / width);

  // Hidden layers 1 .. depth - 1
  for (let layer = 1; layer < depth; layer++) {
    const layerRowOffset = layer * blocks * 4;
    for (let outNeuron = 0; outNeuron < width; outNeuron++) {
      const row = layerRowOffset + outNeuron;
      for (let inBlock = 0; inBlock < blocks; inBlock++) {
        const baseIn = inBlock * 4;
        setWeightTexel(
          inBlock,
          row,
          baseIn < width ? randRange(scaledHidden) : 0,
          baseIn + 1 < width ? randRange(scaledHidden) : 0,
          baseIn + 2 < width ? randRange(scaledHidden) : 0,
          baseIn + 3 < width ? randRange(scaledHidden) : 0,
        );
      }
    }
  }

  // Output layer: hidden layer depth - 1 -> RGB
  const outputRowOffset = depth * blocks * 4;
  for (let channel = 0; channel < 3; channel++) {
    const row = outputRowOffset + channel;
    for (let inBlock = 0; inBlock < blocks; inBlock++) {
      const baseIn = inBlock * 4;
      setWeightTexel(
        inBlock,
        row,
        baseIn < width ? randRange(scaledHidden) : 0,
        baseIn + 1 < width ? randRange(scaledHidden) : 0,
        baseIn + 2 < width ? randRange(scaledHidden) : 0,
        baseIn + 3 < width ? randRange(scaledHidden) : 0,
      );
    }
  }

  // Biases packed as 1 x (blocks * depth + 1) RGBA32F texture
  const biasTexWidth = 1;
  const biasTexHeight = blocks * depth + 1;
  const biasData = new Float32Array(biasTexHeight * 4);

  for (let layer = 0; layer < depth; layer++) {
    const offset = layer * blocks * 4;
    for (let outNeuron = 0; outNeuron < width; outNeuron++) {
      biasData[offset + outNeuron] = randRange(biasScale);
    }
  }

  const outputBiasOffset = depth * blocks * 4;
  for (let channel = 0; channel < 3; channel++) {
    biasData[outputBiasOffset + channel] = randRange(biasScale);
  }

  // Latent projection into layer 0 biases: b0(t) = baseLayer0Biases + W_z * z(t)
  const baseLayer0Biases = new Float32Array(width);
  for (let i = 0; i < width; i++) {
    baseLayer0Biases[i] = biasData[i] ?? 0;
  }

  const latentWeightScale = inputWeightScale / Math.sqrt(latentDimensions);
  const latentWeights = new Float32Array(width * latentDimensions);
  for (let i = 0; i < latentWeights.length; i++) {
    latentWeights[i] = randRange(latentWeightScale);
  }

  const latentFrequencies = new Float32Array(latentDimensions);
  const latentPhases = new Float32Array(latentDimensions);
  for (let k = 0; k < latentDimensions; k++) {
    latentFrequencies[k] = 0.65 + ((k * GOLDEN_RATIO_CONJUGATE) % 1) * 0.7;
    latentPhases[k] = rand() * Math.PI * 2;
  }

  const latentVector = new Float32Array(latentDimensions);

  function updateLatentBiases(time: number) {
    for (let k = 0; k < latentDimensions; k++) {
      const freq = latentFrequencies[k] ?? 1;
      const phase = latentPhases[k] ?? 0;
      latentVector[k] = latentAmplitude * Math.sin(freq * time + phase);
    }

    for (let neuron = 0; neuron < width; neuron++) {
      let sum = baseLayer0Biases[neuron] ?? 0;
      const weightOffset = neuron * latentDimensions;
      for (let k = 0; k < latentDimensions; k++) {
        sum += (latentWeights[weightOffset + k] ?? 0) * (latentVector[k] ?? 0);
      }
      biasData[neuron] = sum;
    }
  }

  updateLatentBiases(0);

  // Precomputed 100x100 RGBA random texture for Paper Shaders valueNoiseR/fbmR
  const noiseData = new Uint8Array(NOISE_TEXTURE_SIZE * NOISE_TEXTURE_SIZE * 4);
  for (let i = 0; i < noiseData.length; i += 4) {
    noiseData[i] = Math.floor(rand() * 256);
    noiseData[i + 1] = Math.floor(rand() * 256);
    noiseData[i + 2] = Math.floor(rand() * 256);
    noiseData[i + 3] = 255;
  }

  return {
    width,
    depth,
    blocks,
    tailMask,
    weightTexWidth,
    weightTexHeight,
    weightData,
    biasTexWidth,
    biasTexHeight,
    biasData,
    noiseTexSize: NOISE_TEXTURE_SIZE,
    noiseData,
    updateLatentBiases,
  };
}
