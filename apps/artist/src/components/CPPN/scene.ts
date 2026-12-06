import {
  ClampToEdgeWrapping,
  DataTexture,
  FloatType,
  Mesh,
  NearestFilter,
  OrthographicCamera,
  PlaneGeometry,
  RepeatWrapping,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  UnsignedByteType,
  Vector2,
  WebGLRenderer,
} from 'three';
import {
  resolveCPPNConfig,
  type CPPNConfig,
  type CPPNConfigOverrides,
} from './config';
import {createCPPNNetwork} from './network';
import {createCPPNShaders} from './shaders';

function createFloatTexture(data: Float32Array, width: number, height: number) {
  const texture = new DataTexture(data, width, height, RGBAFormat, FloatType);
  texture.minFilter = NearestFilter;
  texture.magFilter = NearestFilter;
  texture.wrapS = ClampToEdgeWrapping;
  texture.wrapT = ClampToEdgeWrapping;
  texture.generateMipmaps = false;
  texture.flipY = false;
  texture.needsUpdate = true;
  return texture;
}

function createNoiseTexture(data: Uint8Array, size: number) {
  const texture = new DataTexture(
    data,
    size,
    size,
    RGBAFormat,
    UnsignedByteType,
  );
  texture.minFilter = NearestFilter;
  texture.magFilter = NearestFilter;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.generateMipmaps = false;
  texture.flipY = false;
  texture.needsUpdate = true;
  return texture;
}

export interface CPPNSceneHandle {
  setMonochrome: (monochrome: boolean) => void;
  dispose: () => void;
}

export function createCPPNScene({
  canvas,
  onUnavailable,
  config: configOverrides,
}: {
  canvas: HTMLCanvasElement;
  onUnavailable: () => void;
  config?: CPPNConfigOverrides;
}): CPPNSceneHandle {
  const config: CPPNConfig = resolveCPPNConfig(configOverrides);
  const network = createCPPNNetwork(config);
  const shaders = createCPPNShaders({
    blocks: network.blocks,
    depth: network.depth,
    tailMask: network.tailMask,
  });

  const renderer = new WebGLRenderer({
    canvas,
    alpha: false,
    antialias: false,
  });
  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const weightTexture = createFloatTexture(
    network.weightData,
    network.weightTexWidth,
    network.weightTexHeight,
  );
  const biasTexture = createFloatTexture(
    network.biasData,
    network.biasTexWidth,
    network.biasTexHeight,
  );
  const noiseTexture = createNoiseTexture(
    network.noiseData,
    network.noiseTexSize,
  );

  const uniforms = {
    uWeights: {value: weightTexture},
    uBiases: {value: biasTexture},
    uNoiseTexture: {value: noiseTexture},
    uResolution: {value: new Vector2(1, 1)},
    uPixelRatio: {value: 1},
    uCoordinateScale: {value: config.space.scale},
    uRadialWeight: {value: config.space.radialWeight},
    uColorFloor: {value: config.color.colorFloor},
    uContrast: {value: config.color.contrast},
    uSaturation: {value: config.color.saturation},
    uMonochrome: {value: config.color.monochrome ? 1 : 0},
    uGrainIntensity: {value: config.grain.intensity},
    uGrainNoise: {value: config.grain.noise},
    uGrainScale: {value: config.grain.scale},
  };

  const geometry = new PlaneGeometry(2, 2);
  const material = new ShaderMaterial({
    vertexShader: shaders.vertexShader,
    fragmentShader: shaders.fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
  });

  const quad = new Mesh(geometry, material);
  quad.frustumCulled = false;
  scene.add(quad);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let frame: number | undefined;
  let previousTime: number | undefined;
  let latentTime = 0;
  let disposed = false;

  function shouldAnimate() {
    return (
      !document.hidden &&
      !disposed &&
      !reducedMotion.matches &&
      config.animation.latentSpeed !== 0
    );
  }

  function resize() {
    const {width, height} = canvas.getBoundingClientRect();
    if (!width || !height) return;

    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, config.render.maxPixelRatio),
    );
    uniforms.uPixelRatio.value = renderer.getPixelRatio();
    renderer.setSize(width, height, false);
    renderer.getDrawingBufferSize(uniforms.uResolution.value);
    uniforms.uResolution.value.set(
      Math.max(1, uniforms.uResolution.value.x),
      Math.max(1, uniforms.uResolution.value.y),
    );
    renderer.render(scene, camera);
  }

  function stop() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
  }

  function animate(time: number) {
    const delta =
      previousTime === undefined
        ? 0
        : Math.max(0, Math.min((time - previousTime) / 1000, 0.05));
    previousTime = time;

    if (delta > 0 && !reducedMotion.matches) {
      latentTime += delta * config.animation.latentSpeed;
      network.updateLatentBiases(latentTime);
      biasTexture.needsUpdate = true;
    }

    renderer.render(scene, camera);

    if (shouldAnimate()) {
      frame = requestAnimationFrame(animate);
    } else {
      frame = undefined;
    }
  }

  function syncLoop() {
    stop();
    if (shouldAnimate()) {
      previousTime = undefined;
      frame = requestAnimationFrame(animate);
    }
  }

  function contextLost(event: Event) {
    event.preventDefault();
    dispose();
    onUnavailable();
  }

  const observer = new ResizeObserver(resize);

  function setMonochrome(monochrome: boolean) {
    if (disposed) return;
    const next = monochrome ? 1 : 0;
    if (uniforms.uMonochrome.value === next) return;
    uniforms.uMonochrome.value = next;
    renderer.render(scene, camera);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    stop();
    observer.disconnect();
    document.removeEventListener('visibilitychange', syncLoop);
    reducedMotion.removeEventListener('change', syncLoop);
    canvas.removeEventListener('webglcontextlost', contextLost);
    geometry.dispose();
    material.dispose();
    weightTexture.dispose();
    biasTexture.dispose();
    noiseTexture.dispose();
    renderer.dispose();
  }

  renderer.debug.onShaderError = () => {
    throw new Error('Unable to compile the CPPN shader.');
  };

  try {
    resize();
    renderer.render(scene, camera);
    observer.observe(canvas);
    document.addEventListener('visibilitychange', syncLoop);
    reducedMotion.addEventListener('change', syncLoop);
    canvas.addEventListener('webglcontextlost', contextLost);
    syncLoop();
  } catch (error) {
    dispose();
    throw error;
  }

  return {setMonochrome, dispose};
}
