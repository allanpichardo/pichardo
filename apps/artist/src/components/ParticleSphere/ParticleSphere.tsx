'use client';

import {useEffect, useRef, useState} from 'react';
import type {ParticleSphereConfigOverrides} from './config';
import styles from './ParticleSphere.module.scss';

export function ParticleSphere({
  config,
}: {
  config?: ParticleSphereConfigOverrides;
} = {}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>(
    'loading',
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let active = true;
    let dispose: (() => void) | undefined;

    void import('./scene')
      .then(({createParticleSphere}) => {
        if (!active) return;

        dispose = createParticleSphere({
          canvas,
          config,
          onUnavailable: () => setStatus('unavailable'),
        });
        setStatus('ready');
      })
      .catch(() => {
        if (active) setStatus('unavailable');
      });

    return () => {
      active = false;
      dispose?.();
    };
  }, [config]);

  return (
    <main
      className={`ParticleSphere ${styles.ParticleSphere}`}
      data-fullscreen
      aria-label="Interactive particle sphere"
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="A rotating sphere of colored square particles leaving trails as they move and react to the pointer."
        data-ready={status === 'ready'}
        hidden={status === 'unavailable'}
      />
      {status === 'unavailable' ? (
        <p role="status">This artwork needs a browser with WebGL support.</p>
      ) : null}
    </main>
  );
}
