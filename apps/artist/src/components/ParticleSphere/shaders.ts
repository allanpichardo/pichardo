export const vertexShader = /* glsl */ `
  uniform vec3 uPointer;
  uniform float uAttraction;
  uniform float uPointSize;
  uniform float uRotation;

  varying vec3 vCoordinates;
  varying float vDepth;

  void main() {
    vCoordinates = position;
    float radius = length(position);
    float differential = 12.0;
    float angle = uRotation / max(pow(radius, differential), 0.25);
    float sine = sin(angle);
    float cosine = cos(angle);
    vec3 rotated = vec3(
      cosine * position.x + sine * position.z,
      position.y,
      -sine * position.x + cosine * position.z
    );
    vec3 world = (modelMatrix * vec4(rotated, 1.0)).xyz;
    vec3 delta = uPointer - world;
    float distanceSquared = dot(delta, delta);
    float influence = exp(-distanceSquared / 0.05) * uAttraction;
    vec3 pull = delta / max(1.0, length(delta) / 0.65);
    world += pull * influence;

    vDepth = smoothstep(-1.0, 1.0, world.z);
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
    gl_PointSize = uPointSize;
  }
`;

export const fragmentShader = /* glsl */ `
  uniform mat4 uWeights[8];
  uniform vec4 uBiases[5];

  varying vec3 vCoordinates;
  varying float vDepth;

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
    return 0.18 + 0.82 * vec3(
      0.5 + 0.5 * tanhActivation(outputValue.r),
      0.5 + 0.5 * tanhActivation(outputValue.g),
      0.5 + 0.5 * tanhActivation(outputValue.b)
    );
  }

  void main() {
    float radius = length(gl_PointCoord - 0.5);
    float edge = fwidth(radius);
    float coverage = 1.0 - smoothstep(0.5 - edge, 0.5, radius);
    if (coverage < 0.01) discard;

    vec3 color = cppn(vCoordinates) * mix(0.55, 1.0, vDepth);
    gl_FragColor = vec4(color, coverage * mix(0.45, 1.0, vDepth));
    #include <colorspace_fragment>
  }
`;
