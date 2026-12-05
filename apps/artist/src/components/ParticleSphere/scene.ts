import {
  BufferAttribute,
  BufferGeometry,
  Matrix4,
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
import {fragmentShader, vertexShader} from './shaders';

const POSITION_NOISE_STRENGTH = 0.5025;
const POSITION_NOISE_FREQUENCY = 18;
const positionNoise = new ImprovedNoise();

function spherePositions(count: number, noiseOffset: Vector3) {
  const positions = new Float32Array(count * 3);
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  for (let index = 0; index < count; index++) {
    const y = 1 - (2 * (index + 0.5)) / count;
    const radius = Math.sqrt(1 - y * y);
    const angle = index * goldenAngle;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const nx = x * POSITION_NOISE_FREQUENCY + noiseOffset.x;
    const ny = y * POSITION_NOISE_FREQUENCY + noiseOffset.y;
    const nz = z * POSITION_NOISE_FREQUENCY + noiseOffset.z;
    positions.set(
      [
        x + positionNoise.noise(nx, ny, nz) * POSITION_NOISE_STRENGTH,
        y +
          positionNoise.noise(nx + 31, ny + 47, nz + 59) *
            POSITION_NOISE_STRENGTH,
        z +
          positionNoise.noise(nx + 67, ny + 79, nz + 101) *
            POSITION_NOISE_STRENGTH,
      ],
      index * 3,
    );
  }

  return new BufferAttribute(positions, 3);
}

export function createParticleSphere({
  canvas,
  onUnavailable,
}: {
  canvas: HTMLCanvasElement;
  onUnavailable: () => void;
}) {
  const renderer = new WebGLRenderer({canvas, alpha: true, antialias: true});
  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
  camera.position.z = 5;

  const geometry = new BufferGeometry();
  const noiseOffset = new Vector3(
    Math.random() * 256,
    Math.random() * 256,
    Math.random() * 256,
  );
  const uniforms = {
    uPointer: {value: new Vector3(0, 0, 0.7)},
    uAttraction: {value: 0},
    uPointSize: {value: 2.5},
    uRotation: {value: 0},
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
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    transparent: true,
    depthWrite: false,
  });
  const particles = new Points(geometry, material);
  particles.rotation.x = 0.15;
  particles.frustumCulled = false;
  scene.add(particles);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = new Vector2();
  const target = new Vector3(0, 0, 0.7);
  let attraction = 0;
  let touchPointer: number | undefined;
  let frame: number | undefined;
  let previousTime = performance.now();
  let disposed = false;
  let count = 0;

  function projectPointer() {
    target.set(pointer.x * camera.right, pointer.y * camera.top, 0.7);
  }

  function resize() {
    const {width, height} = canvas.getBoundingClientRect();
    if (!width || !height) return;

    const shorter = Math.min(width, height);
    const scale = shorter * 1.3;
    camera.left = -width / (2 * scale);
    camera.right = width / (2 * scale);
    camera.top = height / (2 * scale);
    camera.bottom = -height / (2 * scale);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    uniforms.uPointSize.value = 2.5 * renderer.getPixelRatio();

    const nextCount = Math.min(
      1200,
      Math.max(1600, Math.round(12000 * (shorter / 800) ** 2)),
    );
    if (nextCount !== count) {
      geometry.dispose();
      geometry.setAttribute(
        'position',
        spherePositions(nextCount, noiseOffset),
      );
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
    attraction = -1;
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
    const delta = Math.min((time - previousTime) / 1000, 0.05);
    previousTime = time;
    if (!reducedMotion.matches) uniforms.uRotation.value += delta * 0.12;
    uniforms.uPointer.value.lerp(target, 1 - Math.exp(-delta * 10));
    uniforms.uAttraction.value +=
      (attraction - uniforms.uAttraction.value) * (1 - Math.exp(-delta * 7));
    renderer.render(scene, camera);
    frame = requestAnimationFrame(animate);
  }

  function visibilityChanged() {
    stop();
    releasePointer();
    if (!document.hidden && !disposed) {
      previousTime = performance.now();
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
    material.dispose();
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
