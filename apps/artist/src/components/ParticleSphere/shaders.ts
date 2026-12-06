const particleWorldChunk = /* glsl */ `
  uniform float uPointerZ;
  uniform float uPointerRadiusSq;
  uniform float uPointerMaxPull;
  uniform float uDifferentialExponent;
  uniform float uDifferentialFloor;

  vec3 particleWorld(vec3 basePosition, vec4 state) {
    float radius = length(basePosition);
    float angle =
      state.w / max(pow(radius, uDifferentialExponent), uDifferentialFloor);
    float sine = sin(angle);
    float cosine = cos(angle);
    vec3 rotated = vec3(
      cosine * basePosition.x + sine * basePosition.z,
      basePosition.y,
      -sine * basePosition.x + cosine * basePosition.z
    );
    vec3 world = (modelMatrix * vec4(rotated, 1.0)).xyz;
    vec3 pointer = vec3(state.xy, uPointerZ);
    vec3 delta = pointer - world;
    float distanceSquared = dot(delta, delta);
    float influence = exp(-distanceSquared / uPointerRadiusSq) * state.z;
    vec3 pull = delta / max(1.0, length(delta) / uPointerMaxPull);
    return world + pull * influence;
  }
`;

const cppnChunk = /* glsl */ `
  uniform mat4 uWeights[8];
  uniform vec4 uBiases[5];
  uniform float uColorFloor;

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

  vec3 cppn(vec3 coordinates) {
    vec4 inputValue = vec4(coordinates * 1.5, 1.0);
    vec4 firstA = activate(uWeights[0] * inputValue + uBiases[0]);
    vec4 firstB = activate(uWeights[1] * inputValue + uBiases[1]);
    vec4 secondA = activate(
      uWeights[2] * firstA + uWeights[3] * firstB + uBiases[2]
    );
    vec4 secondB = activate(
      uWeights[4] * firstA + uWeights[5] * firstB + uBiases[3]
    );
    vec3 outputValue = (
      uWeights[6] * secondA + uWeights[7] * secondB + uBiases[4]
    ).rgb;
    return uColorFloor + (1.0 - uColorFloor) * vec3(
      0.5 + 0.5 * tanhActivation(outputValue.r),
      0.5 + 0.5 * tanhActivation(outputValue.g),
      0.5 + 0.5 * tanhActivation(outputValue.b)
    );
  }
`;

export function createParticleSphereShaders(trailSamples: number) {
  const vertexShader = /* glsl */ `
    uniform vec4 uTrailStates[${trailSamples}];
    uniform float uPointSize;

    varying vec3 vColor;
    varying float vDepth;

    ${particleWorldChunk}
    ${cppnChunk}

    void main() {
      vec3 world = particleWorld(position, uTrailStates[0]);

      vColor = cppn(position);
      vDepth = smoothstep(-1.0, 1.0, world.z);
      gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
      gl_PointSize = uPointSize;
    }
  `;

  const fragmentShader = /* glsl */ `
    uniform float uBackBrightness;
    uniform float uBackOpacity;

    varying vec3 vColor;
    varying float vDepth;

    void main() {
      vec3 color = vColor * mix(uBackBrightness, 1.0, vDepth);
      gl_FragColor = vec4(color, mix(uBackOpacity, 1.0, vDepth));
      #include <colorspace_fragment>
    }
  `;

  const trailVertexShader = /* glsl */ `
    const int TRAIL_SAMPLES = ${trailSamples};

    attribute vec2 aTrail;

    uniform vec4 uTrailStates[${trailSamples}];
    uniform vec2 uResolution;
    uniform float uPointSize;
    uniform float uTrailTailTaper;

    varying vec3 vColor;
    varying float vDepth;
    varying float vProgress;
    varying float vAcross;
    varying float vHalfWidth;
    varying float vThinFade;
    varying float vMotionFade;

    ${particleWorldChunk}
    ${cppnChunk}

    vec2 clipToPixels(vec4 clip) {
      return (clip.xy / clip.w) * 0.5 * uResolution;
    }

    void main() {
      int idx = int(aTrail.x + 0.5);
      float side = aTrail.y;
      float progress = aTrail.x / float(TRAIL_SAMPLES - 1);

      vec3 currWorld = particleWorld(position, uTrailStates[idx]);
      vec4 currClip = projectionMatrix * viewMatrix * vec4(currWorld, 1.0);
      vec2 currPx = clipToPixels(currClip);

      int prevIdx = max(idx - 1, 0);
      int nextIdx = min(idx + 1, TRAIL_SAMPLES - 1);
      vec3 prevWorld = particleWorld(position, uTrailStates[prevIdx]);
      vec3 nextWorld = particleWorld(position, uTrailStates[nextIdx]);
      vec2 prevPx = clipToPixels(
        projectionMatrix * viewMatrix * vec4(prevWorld, 1.0)
      );
      vec2 nextPx = clipToPixels(
        projectionMatrix * viewMatrix * vec4(nextWorld, 1.0)
      );

      vec2 forward = prevPx - currPx;
      vec2 backward = currPx - nextPx;
      vec2 tangent = prevPx - nextPx;

      float forwardLen = length(forward);
      float backwardLen = length(backward);
      float tangentLen = length(tangent);

      vec2 direction = vec2(1.0, 0.0);
      if (tangentLen > 0.0001) {
        direction = tangent / tangentLen;
      } else if (forwardLen > 0.0001) {
        direction = forward / forwardLen;
      } else if (backwardLen > 0.0001) {
        direction = backward / backwardLen;
      }

      float segLen = max(forwardLen, backwardLen);
      float motionFade = smoothstep(0.0, 0.08, segLen);

      vec2 normal = vec2(-direction.y, direction.x);

      float visualRadius =
        max(uPointSize * 0.5, 0.25) * mix(1.0, uTrailTailTaper, progress);
      float renderHalfWidth = max(visualRadius, 0.5);
      float thinFade = clamp(visualRadius / 0.5, 0.0, 1.0);
      float aaPad = 1.0;
      float paddedRadius = (renderHalfWidth + aaPad) * step(0.0001, segLen);

      vec2 offsetNdc = (normal * side * paddedRadius) / (0.5 * uResolution);
      gl_Position = currClip + vec4(offsetNdc * currClip.w, 0.0, 0.0);

      vColor = cppn(position);
      vDepth = smoothstep(-1.0, 1.0, currWorld.z);
      vProgress = progress;
      vAcross = side * (renderHalfWidth + aaPad);
      vHalfWidth = renderHalfWidth;
      vThinFade = thinFade;
      vMotionFade = motionFade;
    }
  `;

  const trailFragmentShader = /* glsl */ `
    uniform float uTrailOpacity;
    uniform float uTrailFadeExponent;
    uniform float uBackBrightness;
    uniform float uBackOpacity;

    varying vec3 vColor;
    varying float vDepth;
    varying float vProgress;
    varying float vAcross;
    varying float vHalfWidth;
    varying float vThinFade;
    varying float vMotionFade;

    void main() {
      float dist = abs(vAcross);
      float coverage = 1.0 - smoothstep(vHalfWidth - 0.5, vHalfWidth + 0.5, dist);
      float trailFade = pow(1.0 - vProgress, uTrailFadeExponent) * uTrailOpacity;
      float alpha =
        coverage *
        vThinFade *
        vMotionFade *
        trailFade *
        mix(uBackOpacity, 1.0, vDepth);
      if (alpha < 0.005) discard;

      vec3 color = vColor * mix(uBackBrightness, 1.0, vDepth);
      gl_FragColor = vec4(color, alpha);
      #include <colorspace_fragment>
    }
  `;

  return {
    vertexShader,
    fragmentShader,
    trailVertexShader,
    trailFragmentShader,
  };
}
