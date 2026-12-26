'use client';
import { useEffect, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { Studio } from './Studio';
import { make, type ModelName } from './models';
import { dispose } from './kit';

const TILT: Partial<Record<ModelName, number>> = { spiceBowl: 0.35, tea: 0.2, baklava: 0.3 };
export default function ModelViewer({ model, lite, still }: { model: ModelName; lite: boolean; still: boolean }) {
  const { obj, r } = useMemo(() => { const o = make(model, { lite }); o.rotation.x = TILT[model] ?? 0; const b = new THREE.Box3().setFromObject(o).getBoundingSphere(new THREE.Sphere()); o.position.sub(b.center); return { obj: o, r: b.radius }; }, [model, lite]);
  useEffect(() => () => dispose(obj), [obj]);
  return (
    <Canvas aria-hidden="true" dpr={[1, 1.8]} camera={{ position: [0, r * 0.4, r * 3.9], fov: 34 }} style={{ touchAction: 'pan-y' }}>
      <Studio /><directionalLight position={[-4, 5, 4]} intensity={2.4} color="#ffdca8" /><ambientLight intensity={0.3} /><primitive object={obj} />
      <OrbitControls enableZoom={false} enablePan={false} autoRotate={!still} autoRotateSpeed={1.4} minPolarAngle={0.7} maxPolarAngle={2.2} />
    </Canvas>
  );
}
