'use client';
import { Environment, Lightformer } from '@react-three/drei';

/** Studio light built from softboxes, so no HDR file has to be downloaded. */
export function Studio({ res = 256 }: { res?: number }) {
  return (
    <Environment resolution={res} frames={1}>
      <color attach="background" args={['#06160f']} />
      <Lightformer form="rect" intensity={7} color="#ffe6bd" position={[-6, 4, 4]} scale={[5, 6, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={6} color="#ffc87a" position={[8, 1.5, -3]} scale={[2, 9, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={2.4} color="#d9ffe9" position={[1, -2, 9]} scale={[8, 1.6, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={3.6} color="#fff3dc" position={[0, 8, -2]} scale={[8, 2, 1]} target={[0, 0, 0]} />
    </Environment>
  );
}
