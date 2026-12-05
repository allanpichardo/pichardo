'use client';

import {useEffect, useRef, useState} from 'react';
import styles from './ParticleSphere.module.scss';

export function ParticleSphere() {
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
  }, []);

  return (
    <main
      className={`ParticleSphere ${styles.ParticleSphere}`}
      data-fullscreen
      aria-label="Interactive particle sphere"
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="A rotating sphere of colored circular particles that stretch toward the pointer."
        data-ready={status === 'ready'}
        hidden={status === 'unavailable'}
      />
      {status === 'unavailable' ? (
        <p role="status">This artwork needs a browser with WebGL support.</p>
      ) : null}
    </main>
  );
}
