import { Canvas, useFrame } from '@react-three/fiber/native';
import { useRef } from 'react';
import type { Mesh } from 'three';
import type { SceneProps } from '../Scene3D';

/**
 * Streak orb: glowing low-poly icosphere that grows brighter/faster with the streak.
 * Triangles: icosahedron detail 3 = 20*4^3 = 1280, inner shell detail 1 = 80, ring 2*12*48 = 1152 → ≈2.5k.
 */
function Orb({ streak }: { streak: number }) {
  const outer = useRef<Mesh>(null);
  const inner = useRef<Mesh>(null);
  const ring = useRef<Mesh>(null);
  const heat = Math.min(1, streak / 30);
  useFrame(({ clock }, dt) => {
    const tt = clock.getElapsedTime();
    const pulse = 1 + Math.sin(tt * (2 + heat * 2)) * 0.04;
    if (outer.current) {
      outer.current.rotation.y += dt * (0.3 + heat * 0.6);
      outer.current.rotation.x += dt * 0.1;
      outer.current.scale.setScalar(pulse);
    }
    if (inner.current) inner.current.rotation.y -= dt * 0.8;
    if (ring.current) ring.current.rotation.z += dt * 0.5;
  });
  return (
    <group>
      <mesh ref={outer}>
        <icosahedronGeometry args={[1, 3]} />
        <meshStandardMaterial color="#FF8A3D" emissive="#FF5A1F" emissiveIntensity={0.35 + heat * 0.65} roughness={0.25} metalness={0.2} flatShading transparent opacity={0.92} />
      </mesh>
      <mesh ref={inner} scale={0.55}>
        <icosahedronGeometry args={[1, 1]} />
        <meshBasicMaterial color="#FFE2B8" wireframe />
      </mesh>
      <mesh ref={ring} rotation={[Math.PI / 2.4, 0, 0]}>
        <torusGeometry args={[1.45, 0.025, 12, 48]} />
        <meshBasicMaterial color="#7C5CFF" />
      </mesh>
    </group>
  );
}

export default function OrbScene({ active, onReady, value = 0 }: SceneProps) {
  return (
    <Canvas frameloop={active ? 'always' : 'never'} camera={{ position: [0, 0, 4], fov: 45 }} onCreated={() => onReady()} style={{ flex: 1 }}>
      <ambientLight intensity={0.5} />
      <pointLight position={[2, 3, 4]} intensity={2} />
      <pointLight position={[-3, -2, 1]} intensity={1} color="#22D3EE" />
      <Orb streak={value} />
    </Canvas>
  );
}
