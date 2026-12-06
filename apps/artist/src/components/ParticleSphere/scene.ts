import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  Matrix4,
  Mesh,
  OrthographicCamera,
  Points,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
} from 'three';
import {ImprovedNoise} from 'three/addons/math/ImprovedNoise.js';
import {
  resolveParticleSphereConfig,
  type ParticleSphereConfig,
  type ParticleSphereConfigOverrides,
} from './config';
import {createParticleSphereShaders} from './shaders';
import {buildTrailAttributes, createTrailHistory} from './trails';

const positionNoise = new ImprovedNoise();

function spherePositions(
  count: number,
  noiseOffset: Vector3,
  noiseStrength: number,
  noiseFrequency: number,
) {
  const positions = new Float32Array(count * 3);
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  for (let index = 0; index < count; index++) {
    const y = 1 - (2 * (index + 0.5)) / count;
    const radius = Math.sqrt(1 - y * y);
    const angle = index * goldenAngle;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const nx = x * noiseFrequency + noiseOffset.x;
    const ny = y * noiseFrequency + noiseOffset.y;
    const nz = z * noiseFrequency + noiseOffset.z;
    positions.set(
      [
        x + positionNoise.noise(nx, ny, nz) * noiseStrength,
        y + positionNoise.noise(nx + 31, ny + 47, nz + 59) * noiseStrength,
        z + positionNoise.noise(nx + 67, ny + 79, nz + 101) * noiseStrength,
      ],
      index * 3,
    );
  }

  return positions;
}

export function createParticleSphere({
  canvas,
  onUnavailable,
  config: configOverrides,
}: {
  canvas: HTMLCanvasElement;
  onUnavailable: () => void;
  config?: ParticleSphereConfigOverrides;
}) {
  const config: ParticleSphereConfig =
    resolveParticleSphereConfig(configOverrides);
  const shaders = createParticleSphereShaders(config.trail.samples);

  const renderer = new WebGLRenderer({canvas, alpha: true, antialias: true});
  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
  camera.position.z = 5;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const trailHistory = createTrailHistory(
    config.trail.samples,
    config.trail.duration,
  );
  const currentState = new Vector4(0, 0, 0, 0);
  trailHistory.seed(
    currentState,
    reducedMotion.matches ? 0 : config.motion.rotationSpeed,
  );

  const geometry = new BufferGeometry();
  const trailGeometry = new BufferGeometry();
  const noiseOffset = new Vector3(
    Math.random() * 256,
    Math.random() * 256,
    Math.random() * 256,
  );
  const sharedUniforms = {
    uTrailStates: {value: trailHistory.samples},
    uPointerZ: {value: config.pointer.depthZ},
    uPointerRadiusSq: {value: config.pointer.radiusSquared},
    uPointerMaxPull: {value: config.pointer.maxPull},
    uDifferentialExponent: {value: config.motion.differentialExponent},
    uDifferentialFloor: {value: config.motion.differentialFloor},
    uPointSize: {value: config.particles.size},
    uResolution: {value: new Vector2(1, 1)},
    uTrailTailTaper: {value: config.trail.tailTaper},
    uTrailOpacity: {value: config.trail.opacity},
    uTrailFadeExponent: {value: config.trail.fadeExponent},
    uColorFloor: {value: config.shading.colorFloor},
    uBackBrightness: {value: config.shading.backBrightness},
    uBackOpacity: {value: config.shading.backOpacity},
    uWeights: {
      value: Array.from({length: 8}, (_, index) =>
        new Matrix4().fromArray(
          Array.from(
            {length: 16},
            () => (Math.random() * 2 - 1) * (index < 2 ? 1.2 : 0.85),
          ),
        ),
      ),
    },
    uBiases: {
      value: Array.from(
        {length: 5},
        () =>
          new Vector4(
            Math.random() * 2 - 1,
            Math.random() * 2 - 1,
            Math.random() * 2 - 1,
            Math.random() * 2 - 1,
          ),
      ),
    },
  };
  const trailMaterial = new ShaderMaterial({
    vertexShader: shaders.trailVertexShader,
    fragmentShader: shaders.trailFragmentShader,
    uniforms: {...sharedUniforms},
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  });
  const material = new ShaderMaterial({
    vertexShader: shaders.vertexShader,
    fragmentShader: shaders.fragmentShader,
    uniforms: {...sharedUniforms},
    transparent: true,
    depthWrite: false,
  });

  const sphere = new Group();
  sphere.rotation.x = config.particles.tiltX;

  const trails = new Mesh(trailGeometry, trailMaterial);
  trails.frustumCulled = false;
  trails.renderOrder = 0;
  sphere.add(trails);

  const particles = new Points(geometry, material);
  particles.frustumCulled = false;
  particles.renderOrder = 1;
  sphere.add(particles);

  scene.add(sphere);

  const pointer = new Vector2();
  const target = new Vector2(0, 0);
  const smoothedPointer = new Vector2(0, 0);
  let smoothedAttraction = 0;
  let rotation = 0;
  let attraction = 0;
  let touchPointer: number | undefined;
  let frame: number | undefined;
  let previousTime: number | undefined;
  let disposed = false;
  let count = 0;

  function projectPointer() {
    target.set(pointer.x * camera.right, pointer.y * camera.top);
  }

  function resize() {
    const {width, height} = canvas.getBoundingClientRect();
    if (!width || !height) return;

    const shorter = Math.min(width, height);
    const scale = shorter * config.particles.cameraScale;
    camera.left = -width / (2 * scale);
    camera.right = width / (2 * scale);
    camera.top = height / (2 * scale);
    camera.bottom = -height / (2 * scale);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    sharedUniforms.uPointSize.value =
      config.particles.size * renderer.getPixelRatio();
    renderer.getDrawingBufferSize(sharedUniforms.uResolution.value);
    sharedUniforms.uResolution.value.set(
      Math.max(1, sharedUniforms.uResolution.value.x),
      Math.max(1, sharedUniforms.uResolution.value.y),
    );

    const nextCount = Math.min(
      config.particles.maxCount,
      Math.max(
        config.particles.minCount,
        Math.round(config.particles.densityBase * (shorter / 800) ** 2),
      ),
    );
    if (nextCount !== count) {
      const positions = spherePositions(
        nextCount,
        noiseOffset,
        config.particles.noiseStrength,
        config.particles.noiseFrequency,
      );
      geometry.dispose();
      geometry.setAttribute('position', new BufferAttribute(positions, 3));

      const trailAttributes = buildTrailAttributes(
        positions,
        config.trail.samples,
      );
      trailGeometry.dispose();
      trailGeometry.setAttribute(
        'position',
        new BufferAttribute(trailAttributes.positions, 3),
      );
      trailGeometry.setAttribute(
        'aTrail',
        new BufferAttribute(trailAttributes.trail, 2),
      );
      trailGeometry.setIndex(new BufferAttribute(trailAttributes.indices, 1));
      count = nextCount;
    }
    projectPointer();
  }

  function updatePointer(event: PointerEvent) {
    if (event.pointerType === 'touch' && event.pointerId !== touchPointer)
      return;

    const bounds = canvas.getBoundingClientRect();
    pointer.set(
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      1 - ((event.clientY - bounds.top) / bounds.height) * 2,
    );
    projectPointer();
    attraction = config.pointer.strength;
  }

  function pointerDown(event: PointerEvent) {
    if (!event.isPrimary) return;
    if (event.pointerType === 'touch') {
      touchPointer = event.pointerId;
      canvas.setPointerCapture(event.pointerId);
    }
    updatePointer(event);
  }

  function releasePointer() {
    const captured = touchPointer;
    attraction = 0;
    touchPointer = undefined;
    if (captured !== undefined && canvas.hasPointerCapture(captured)) {
      canvas.releasePointerCapture(captured);
    }
  }

  function pointerUp(event: PointerEvent) {
    if (event.pointerId === touchPointer) releasePointer();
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
    if (!reducedMotion.matches) rotation += delta * config.motion.rotationSpeed;
    smoothedPointer.lerp(
      target,
      1 - Math.exp(-delta * config.pointer.positionSmoothing),
    );
    smoothedAttraction +=
      (attraction - smoothedAttraction) *
      (1 - Math.exp(-delta * config.pointer.strengthSmoothing));
    currentState.set(
      smoothedPointer.x,
      smoothedPointer.y,
      smoothedAttraction,
      rotation,
    );
    if (delta > 0) trailHistory.update(currentState, delta);
    renderer.render(scene, camera);
    frame = requestAnimationFrame(animate);
  }

  function visibilityChanged() {
    stop();
    releasePointer();
    if (!document.hidden && !disposed) {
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

  function dispose() {
    if (disposed) return;
    disposed = true;
    stop();
    observer.disconnect();
    document.removeEventListener('visibilitychange', visibilityChanged);
    window.removeEventListener('blur', releasePointer);
    canvas.removeEventListener('pointermove', updatePointer);
    canvas.removeEventListener('pointerdown', pointerDown);
    canvas.removeEventListener('pointerleave', releasePointer);
    canvas.removeEventListener('pointerup', pointerUp);
    canvas.removeEventListener('pointercancel', releasePointer);
    canvas.removeEventListener('lostpointercapture', releasePointer);
    canvas.removeEventListener('webglcontextlost', contextLost);
    releasePointer();
    geometry.dispose();
    trailGeometry.dispose();
    material.dispose();
    trailMaterial.dispose();
    renderer.dispose();
  }

  renderer.debug.onShaderError = () => {
    throw new Error('Unable to compile the particle sphere shader.');
  };

  try {
    resize();
    renderer.render(scene, camera);
    observer.observe(canvas);
    document.addEventListener('visibilitychange', visibilityChanged);
    window.addEventListener('blur', releasePointer);
    canvas.addEventListener('pointermove', updatePointer);
    canvas.addEventListener('pointerdown', pointerDown);
    canvas.addEventListener('pointerleave', releasePointer);
    canvas.addEventListener('pointerup', pointerUp);
    canvas.addEventListener('pointercancel', releasePointer);
    canvas.addEventListener('lostpointercapture', releasePointer);
    canvas.addEventListener('webglcontextlost', contextLost);
    visibilityChanged();
  } catch (error) {
    dispose();
    throw error;
  }

  return dispose;
}
