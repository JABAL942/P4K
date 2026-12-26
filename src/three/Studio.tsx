'use client';
import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';

const PANELS: [string, number, [number, number, number], [number, number]][] = [['#ffe6bd', 7, [-6, 4, 4], [5, 6]], ['#ffc87a', 6, [8, 1.5, -3], [2, 9]], ['#d9ffe9', 2.4, [1, -2, 9], [8, 1.6]], ['#fff3dc', 3.6, [0, 8, -2], [8, 2]]];
/** Reflections for the globe from four soft panels, so no light file has to be downloaded. */
export function Studio() {
  const gl = useThree((s) => s.gl), scene = useThree((s) => s.scene);
  useEffect(() => {
    const room = new THREE.Scene(); room.background = new THREE.Color('#06160f'); const geo = new THREE.PlaneGeometry(1, 1), mats: THREE.Material[] = [];
    for (const [color, power, at, size] of PANELS) { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }), o = new THREE.Mesh(geo, m); o.position.set(...at); o.scale.set(size[0], size[1], 1); o.lookAt(0, 0, 0); mats.push(m); room.add(o); }
    const pm = new THREE.PMREMGenerator(gl), map = pm.fromScene(room); scene.environment = map.texture; pm.dispose(); geo.dispose(); mats.forEach((m) => m.dispose());
    return () => { scene.environment = null; map.dispose(); };
  }, [gl, scene]);
  return null;
}
