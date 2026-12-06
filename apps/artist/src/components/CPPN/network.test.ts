import {describe, expect, it} from 'vitest';
import {resolveCPPNConfig} from './config';
import {createCPPNNetwork} from './network';
import {createCPPNShaders} from './shaders';

describe('createCPPNNetwork', () => {
  it('computes exact texture dimensions and tail masks for arbitrary widths and depths', () => {
    const net6 = createCPPNNetwork(
      resolveCPPNConfig({network: {width: 6, depth: 2, seed: 7}}),
    );
    expect(net6.blocks).toBe(2);
    expect(net6.tailMask).toEqual([1, 1, 0, 0]);
    expect(net6.weightTexWidth).toBe(2);
    expect(net6.weightTexHeight).toBe(4 * 2 * 2 + 4);
    expect(net6.weightData.length).toBe(
      net6.weightTexWidth * net6.weightTexHeight * 4,
    );
    expect(net6.biasTexWidth).toBe(1);
    expect(net6.biasTexHeight).toBe(2 * 2 + 1);
    expect(net6.biasData.length).toBe(net6.biasTexHeight * 4);

    // Padded neuron slots (neurons 6 and 7) in layer 0 bias must stay zero
    expect(net6.biasData[6]).toBe(0);
    expect(net6.biasData[7]).toBe(0);

    // Unused tail inputs in hidden layer 1 must have zero weights
    const layer1RowOffset = 1 * net6.blocks * 4;
    for (let outNeuron = 0; outNeuron < 6; outNeuron++) {
      const row = layer1RowOffset + outNeuron;
      const tailBlockOffset = (row * net6.weightTexWidth + 1) * 4;
      expect(net6.weightData[tailBlockOffset + 2]).toBe(0);
      expect(net6.weightData[tailBlockOffset + 3]).toBe(0);
    }

    const net16 = createCPPNNetwork(
      resolveCPPNConfig({network: {width: 16, depth: 4, seed: 7}}),
    );
    expect(net16.blocks).toBe(4);
    expect(net16.tailMask).toEqual([1, 1, 1, 1]);
    expect(net16.weightTexWidth).toBe(4);
    expect(net16.weightTexHeight).toBe(4 * 4 * 4 + 4);
    expect(net16.biasTexHeight).toBe(4 * 4 + 1);
  });

  it('produces identical weights and biases for the same seed', () => {
    const config = resolveCPPNConfig({
      network: {width: 10, depth: 3, seed: 12345},
    });
    const first = createCPPNNetwork(config);
    const second = createCPPNNetwork(config);

    expect(Array.from(first.weightData)).toEqual(Array.from(second.weightData));
    expect(Array.from(first.biasData)).toEqual(Array.from(second.biasData));
    expect(first.noiseTexSize).toBe(100);
    expect(first.noiseData.length).toBe(100 * 100 * 4);
    expect(Array.from(first.noiseData)).toEqual(Array.from(second.noiseData));
  });

  it('animates layer 0 biases via latent trajectory while keeping deeper layers fixed', () => {
    const config = resolveCPPNConfig({
      network: {width: 8, depth: 3, seed: 99},
      animation: {latentAmplitude: 1.0, latentDimensions: 4},
    });
    const network = createCPPNNetwork(config);
    const initialLayer0 = Array.from(network.biasData.slice(0, 8));
    const initialDeeper = Array.from(network.biasData.slice(8));

    network.updateLatentBiases(2.5);
    const updatedLayer0 = Array.from(network.biasData.slice(0, 8));
    const updatedDeeper = Array.from(network.biasData.slice(8));

    expect(updatedLayer0).not.toEqual(initialLayer0);
    expect(updatedDeeper).toEqual(initialDeeper);
  });

  it('keeps biases constant when latentAmplitude is 0', () => {
    const config = resolveCPPNConfig({
      network: {width: 8, depth: 2, seed: 11},
      animation: {latentAmplitude: 0},
    });
    const network = createCPPNNetwork(config);
    const initial = Array.from(network.biasData);

    network.updateLatentBiases(10);
    expect(Array.from(network.biasData)).toEqual(initial);
  });
});

describe('createCPPNShaders', () => {
  it('omits hidden-layer ping-pong loop when depth is 1 and includes it for depth > 1', () => {
    const shallow = createCPPNShaders({
      blocks: 2,
      depth: 1,
      tailMask: [1, 1, 1, 0],
    });
    expect(shallow.fragmentShader).toContain('const int BLOCKS = 2;');
    expect(shallow.fragmentShader).toContain('const int DEPTH = 1;');
    expect(shallow.fragmentShader).toContain(
      'const vec4 TAIL_MASK = vec4(1.0, 1.0, 1.0, 0.0);',
    );
    expect(shallow.fragmentShader).not.toContain('vec4 next[BLOCKS];');
    expect(shallow.fragmentShader).toContain('uMonochrome');
    expect(shallow.fragmentShader).toContain('vec3(0.2126, 0.7152, 0.0722)');
    expect(shallow.fragmentShader).toContain('uNoiseTexture');
    expect(shallow.fragmentShader).toContain('uGrainIntensity');
    expect(shallow.fragmentShader).toContain('uGrainNoise');
    expect(shallow.fragmentShader).toContain('fbmR(');

    const deep = createCPPNShaders({
      blocks: 4,
      depth: 4,
      tailMask: [1, 1, 1, 1],
    });
    expect(deep.fragmentShader).toContain('vec4 next[BLOCKS];');
    expect(deep.fragmentShader).toContain(
      'for (int layer = 1; layer < DEPTH; layer++)',
    );
  });
});
