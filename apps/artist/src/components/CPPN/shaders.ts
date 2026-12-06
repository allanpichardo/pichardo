export interface CPPNShaderOptions {
  blocks: number;
  depth: number;
  tailMask: readonly [number, number, number, number];
}

// Adapted from @paper-design/shaders (grain-gradient.ts & shader-utils.ts)
const paperGrainChunk = /* glsl */ `
  vec2 rotate2d(vec2 uv, float th) {
    return mat2(cos(th), sin(th), -sin(th), cos(th)) * uv;
  }

  vec3 permute(vec3 x) {
    return mod(((x * 34.0) + 1.0) * x, 289.0);
  }

  float snoise(vec2 v) {
    const vec4 C = vec4(
      0.211324865405187,
      0.366025403784439,
      -0.577350269189626,
      0.024390243902439
    );
    vec2 i = floor(v + dot(v, C.yy));
    vec2 x0 = v - i + dot(i, C.xx);
    vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz;
    x12.xy -= i1;
    i = mod(i, 289.0);
    vec3 p = permute(
      permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0)
    );
    vec3 m = max(
      0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)),
      0.0
    );
    m = m * m;
    m = m * m;
    vec3 x = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x) - 0.5;
    vec3 ox = floor(x + 0.5);
    vec3 a0 = x - ox;
    m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
    vec3 g;
    g.x = a0.x * x0.x + h.x * x0.y;
    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
  }

  float randomR(vec2 p) {
    vec2 uv = floor(p) / 100.0 + 0.5;
    return texture(uNoiseTexture, fract(uv)).r;
  }

  float valueNoiseR(vec2 st) {
    vec2 i = floor(st);
    vec2 f = fract(st);
    float a = randomR(i);
    float b = randomR(i + vec2(1.0, 0.0));
    float c = randomR(i + vec2(0.0, 1.0));
    float d = randomR(i + vec2(1.0, 1.0));
    vec2 u = f * f * (3.0 - 2.0 * f);
    float x1 = mix(a, b, u.x);
    float x2 = mix(c, d, u.x);
    return mix(x1, x2, u.y);
  }

  vec4 fbmR(vec2 n0, vec2 n1, vec2 n2, vec2 n3) {
    float amplitude = 0.2;
    vec4 total = vec4(0.0);
    for (int i = 0; i < 3; i++) {
      n0 = rotate2d(n0, 0.3);
      n1 = rotate2d(n1, 0.3);
      n2 = rotate2d(n2, 0.3);
      n3 = rotate2d(n3, 0.3);
      total.x += valueNoiseR(n0) * amplitude;
      total.y += valueNoiseR(n1) * amplitude;
      total.z += valueNoiseR(n2) * amplitude;
      total.z += valueNoiseR(n3) * amplitude;
      n0 *= 1.99;
      n1 *= 1.99;
      n2 *= 1.99;
      n3 *= 1.99;
      amplitude *= 0.6;
    }
    return total;
  }
`;

export function createCPPNShaders({
  blocks,
  depth,
  tailMask,
}: CPPNShaderOptions) {
  const tailMaskLiteral = tailMask.map((v) => v.toFixed(1)).join(', ');

  const vertexShader = /* glsl */ `
    varying vec2 vUv;

    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `;

  const hiddenLayersChunk =
    depth > 1
      ? /* glsl */ `
    vec4 next[BLOCKS];

    for (int layer = 1; layer < DEPTH; layer++) {
      int layerRowOffset = layer * BLOCKS * 4;
      int layerBiasOffset = layer * BLOCKS;

      for (int outBlock = 0; outBlock < BLOCKS; outBlock++) {
        int rowStart = layerRowOffset + outBlock * 4;
        vec4 sum = texelFetch(uBiases, ivec2(0, layerBiasOffset + outBlock), 0);

        for (int inBlock = 0; inBlock < BLOCKS; inBlock++) {
          vec4 v = current[inBlock];
          sum += vec4(
            dot(texelFetch(uWeights, ivec2(inBlock, rowStart + 0), 0), v),
            dot(texelFetch(uWeights, ivec2(inBlock, rowStart + 1), 0), v),
            dot(texelFetch(uWeights, ivec2(inBlock, rowStart + 2), 0), v),
            dot(texelFetch(uWeights, ivec2(inBlock, rowStart + 3), 0), v)
          );
        }

        vec4 activated = activate(sum);
        if (outBlock == BLOCKS - 1) {
          activated *= TAIL_MASK;
        }
        next[outBlock] = activated;
      }

      for (int b = 0; b < BLOCKS; b++) {
        current[b] = next[b];
      }
    }
  `
      : '';

  const fragmentShader = /* glsl */ `
    const int BLOCKS = ${blocks};
    const int DEPTH = ${depth};
    const vec4 TAIL_MASK = vec4(${tailMaskLiteral});

    uniform sampler2D uWeights;
    uniform sampler2D uBiases;
    uniform sampler2D uNoiseTexture;
    uniform vec2 uResolution;
    uniform float uPixelRatio;
    uniform float uCoordinateScale;
    uniform float uRadialWeight;
    uniform float uColorFloor;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uMonochrome;
    uniform float uGrainIntensity;
    uniform float uGrainNoise;
    uniform float uGrainScale;

    varying vec2 vUv;

    ${paperGrainChunk}

    float tanhActivation(float x) {
      return 2.0 / (1.0 + exp(-2.0 * clamp(x, -10.0, 10.0))) - 1.0;
    }

    vec4 activate(vec4 x) {
      return vec4(
        sin(x.x),
        tanhActivation(x.y),
        2.0 * exp(-x.z * x.z) - 1.0,
        sin(x.w)
      );
    }

    void main() {
      float grainDist = 0.0;
      float grainDistY = 0.0;
      float rawNoise = 0.0;
      float grainNoise = 0.0;

      if (uGrainIntensity > 0.0 || uGrainNoise > 0.0) {
        vec2 grainUv =
          (gl_FragCoord.xy - 0.5 * uResolution) /
          max(uPixelRatio, 1.0) *
          uGrainScale;
        float baseNoise = snoise(grainUv * 0.5);
        vec4 fbmVals = fbmR(
          0.002 * grainUv + 10.0,
          0.003 * grainUv,
          0.001 * grainUv,
          rotate2d(0.4 * grainUv, 2.0)
        );
        grainDist = baseNoise * snoise(grainUv * 0.2) - fbmVals.x - fbmVals.y;
        grainDistY =
          baseNoise * snoise(grainUv * 0.2 + 31.7) - fbmVals.y - fbmVals.x;
        rawNoise = 0.75 * baseNoise - fbmVals.w - fbmVals.z;
        grainNoise = clamp(rawNoise, 0.0, 1.0);
      }

      float shorter = max(min(uResolution.x, uResolution.y), 1.0);
      vec2 aspect = uResolution / shorter;
      vec2 p = (vUv * 2.0 - 1.0) * aspect * uCoordinateScale;
      if (uGrainIntensity > 0.0) {
        p += vec2(grainDist + 0.4, grainDistY + 0.4) * uGrainIntensity * 0.14;
      }
      vec4 spatialInput = vec4(p.x, p.y, length(p) * uRadialWeight, 0.0);

      vec4 current[BLOCKS];

      for (int outBlock = 0; outBlock < BLOCKS; outBlock++) {
        int rowStart = outBlock * 4;
        vec4 bias = texelFetch(uBiases, ivec2(0, outBlock), 0);
        vec4 sum = vec4(
          dot(texelFetch(uWeights, ivec2(0, rowStart + 0), 0), spatialInput),
          dot(texelFetch(uWeights, ivec2(0, rowStart + 1), 0), spatialInput),
          dot(texelFetch(uWeights, ivec2(0, rowStart + 2), 0), spatialInput),
          dot(texelFetch(uWeights, ivec2(0, rowStart + 3), 0), spatialInput)
        ) + bias;
        vec4 activated = activate(sum);
        if (outBlock == BLOCKS - 1) {
          activated *= TAIL_MASK;
        }
        current[outBlock] = activated;
      }

      ${hiddenLayersChunk}

      int outRowOffset = DEPTH * BLOCKS * 4;
      vec3 outSum = texelFetch(uBiases, ivec2(0, DEPTH * BLOCKS), 0).rgb;

      for (int inBlock = 0; inBlock < BLOCKS; inBlock++) {
        vec4 v = current[inBlock];
        outSum += vec3(
          dot(texelFetch(uWeights, ivec2(inBlock, outRowOffset + 0), 0), v),
          dot(texelFetch(uWeights, ivec2(inBlock, outRowOffset + 1), 0), v),
          dot(texelFetch(uWeights, ivec2(inBlock, outRowOffset + 2), 0), v)
        );
      }

      if (uGrainIntensity > 0.0) {
        outSum += (grainDist + 0.4) * uGrainIntensity * 0.28;
      }
      if (uGrainNoise > 0.0) {
        outSum += grainNoise * uGrainNoise * 0.9;
      }

      vec3 mapped = vec3(
        0.5 + 0.5 * tanhActivation(outSum.r * uContrast),
        0.5 + 0.5 * tanhActivation(outSum.g * uContrast),
        0.5 + 0.5 * tanhActivation(outSum.b * uContrast)
      );
      vec3 color = uColorFloor + (1.0 - uColorFloor) * mapped;

      if (uGrainNoise > 0.0) {
        float darkGrain = clamp(-rawNoise - 0.55, 0.0, 1.0);
        color = clamp(
          color + (grainNoise * 0.42 - darkGrain * 0.28) * uGrainNoise,
          0.0,
          1.0
        );
      }

      float luminance = dot(color, vec3(0.2126, 0.7152, 0.0722));
      if (uMonochrome > 0.5) {
        color = vec3(luminance);
      } else {
        color = clamp(mix(vec3(luminance), color, uSaturation), 0.0, 1.0);
      }

      gl_FragColor = vec4(color, 1.0);
      #include <colorspace_fragment>
    }
  `;

  return {vertexShader, fragmentShader};
}
