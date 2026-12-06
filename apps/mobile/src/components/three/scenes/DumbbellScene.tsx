import { Canvas, useFrame } from '@react-three/fiber/native';
import { useRef } from 'react';
import type { Group } from 'three';
import type { SceneProps } from '../Scene3D';
import { useTilt } from '../useTilt';

/**
 * Hero dumbbell, built from primitives (no model download).
 * Triangles: handle 16 seg ≈ 64, 6 plates × (24 seg sides 48 + caps 48) = 576,
 * 2 knurl rings × (8×24×2) = 768 → ≈1.4k (budget 5k).
 */
function Dumbbell({ active }: { active: boolean }) {
  const group = useRef<Group>(null);
  const tilt = useTilt(active);
  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    g.rotation.y += dt * 0.6;
    // Ease towards the device tilt.
    g.rotation.x += (tilt.current.x * 0.8 + 0.35 - g.rotation.x) * Math.min(1, dt * 4);
    g.rotation.z += (-tilt.current.y * 0.8 - g.rotation.z) * Math.min(1, dt * 4);
  });
  const plate = (x: number, r: number, w: number, color: string) => (
    <mesh key={`${x}-${r}`} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[r, r, w, 24, 1]} />
      <meshStandardMaterial color={color} metalness={0.55} roughness={0.32} />
    </mesh>
  );
  return (
    <group ref={group}>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.11, 0.11, 2.4, 16, 1]} />
        <meshStandardMaterial color="#C9CEDA" metalness={0.9} roughness={0.25} />
      </mesh>
      {[-0.35, 0.35].map((x) => (
        <mesh key={`k${x}`} position={[x, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.12, 0.02, 8, 24]} />
          <meshStandardMaterial color="#8F96A8" metalness={0.8} roughness={0.4} />
        </mesh>
      ))}
      {plate(-0.78, 0.62, 0.22, '#7C5CFF')}
      {plate(-1.0, 0.5, 0.18, '#22D3EE')}
      {plate(0.78, 0.62, 0.22, '#7C5CFF')}
      {plate(1.0, 0.5, 0.18, '#22D3EE')}
      {plate(-1.14, 0.16, 0.1, '#FF8A3D')}
      {plate(1.14, 0.16, 0.1, '#FF8A3D')}
    </group>
  );
}

export default function DumbbellScene({ active, onReady }: SceneProps) {
  return (
    <Canvas
      frameloop={active ? 'always' : 'never'}
      camera={{ position: [0, 0.4, 4.2], fov: 40 }}
      onCreated={() => onReady()}
      style={{ flex: 1 }}
    >
      <ambientLight intensity={0.6} />
      <directionalLight position={[3, 4, 5]} intensity={1.6} />
      <pointLight position={[-3, -2, 2]} intensity={1.2} color="#22D3EE" />
      <pointLight position={[3, -1, -2]} intensity={0.8} color="#FF8A3D" />
      <Dumbbell active={active} />
    </Canvas>
  );
}
