import { Canvas, useFrame } from '@react-three/fiber/native';
import { useMemo, useRef } from 'react';
import { Vector2, type Group } from 'three';
import type { SceneProps } from '../Scene3D';

/**
 * Milestone trophy made from a lathe profile.
 * Triangles: cup lathe 14 pts * 32 seg * 2 = 896, handles 2*(8*24*2)=768, base box 12 → ≈1.7k.
 */
function Trophy() {
  const g = useRef<Group>(null);
  const profile = useMemo(
    () =>
      [
        [0.0, -1.0], [0.55, -1.0], [0.55, -0.85], [0.2, -0.8], [0.12, -0.55], [0.1, -0.2], [0.18, -0.05],
        [0.45, 0.1], [0.62, 0.4], [0.7, 0.75], [0.72, 1.0], [0.66, 1.0], [0.6, 0.78], [0.0, 0.7],
      ].map(([x, y]) => new Vector2(x, y)),
    [],
  );
  useFrame(({ clock }, dt) => {
    if (!g.current) return;
    g.current.rotation.y += dt * 0.9;
    g.current.position.y = Math.sin(clock.getElapsedTime() * 2) * 0.06;
  });
  return (
    <group ref={g} scale={1.1}>
      <mesh>
        <latheGeometry args={[profile, 32]} />
        <meshStandardMaterial color="#FFC94D" metalness={0.85} roughness={0.22} emissive="#7A4A00" emissiveIntensity={0.25} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.72, 0.55, 0]} rotation={[0, 0, s * 0.2]}>
          <torusGeometry args={[0.24, 0.05, 8, 24, Math.PI * 1.2]} />
          <meshStandardMaterial color="#FFC94D" metalness={0.85} roughness={0.22} />
        </mesh>
      ))}
      <mesh position={[0, -1.12, 0]}>
        <boxGeometry args={[0.9, 0.22, 0.9]} />
        <meshStandardMaterial color="#7C5CFF" metalness={0.3} roughness={0.4} />
      </mesh>
    </group>
  );
}

export default function TrophyScene({ active, onReady }: SceneProps) {
  return (
    <Canvas frameloop={active ? 'always' : 'never'} camera={{ position: [0, 0.2, 4.4], fov: 42 }} onCreated={() => onReady()} style={{ flex: 1 }}>
      <ambientLight intensity={0.6} />
      <directionalLight position={[2, 4, 4]} intensity={2} />
      <pointLight position={[-3, 0, 2]} intensity={1.2} color="#22D3EE" />
      <Trophy />
    </Canvas>
  );
}
