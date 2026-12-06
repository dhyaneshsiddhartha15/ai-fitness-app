import { Canvas, useFrame } from '@react-three/fiber/native';
import { useRef } from 'react';
import type { Group, Mesh } from 'three';
import type { SceneProps } from '../Scene3D';

/**
 * Plan-generation scene: a torus knot with orbiting "nutrients".
 * Triangles: knot 96*10*2 = 1920, 3 spheres * (12*8*2) = 576 → ≈2.5k.
 */
function Loader() {
  const knot = useRef<Mesh>(null);
  const orbit = useRef<Group>(null);
  useFrame((_, dt) => {
    if (knot.current) {
      knot.current.rotation.x += dt * 0.5;
      knot.current.rotation.y += dt * 0.7;
    }
    if (orbit.current) orbit.current.rotation.z += dt * 1.2;
  });
  const colors = ['#22D3EE', '#FF8A3D', '#34D399'];
  return (
    <group>
      <mesh ref={knot}>
        <torusKnotGeometry args={[0.8, 0.24, 96, 10]} />
        <meshStandardMaterial color="#7C5CFF" emissive="#3B1FCC" emissiveIntensity={0.4} metalness={0.4} roughness={0.25} />
      </mesh>
      <group ref={orbit}>
        {colors.map((c, i) => {
          const a = (i / colors.length) * Math.PI * 2;
          return (
            <mesh key={c} position={[Math.cos(a) * 1.7, Math.sin(a) * 1.7, 0]}>
              <sphereGeometry args={[0.14, 12, 8]} />
              <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.6} />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}

export default function LoaderScene({ active, onReady }: SceneProps) {
  return (
    <Canvas frameloop={active ? 'always' : 'never'} camera={{ position: [0, 0, 5], fov: 45 }} onCreated={() => onReady()} style={{ flex: 1 }}>
      <ambientLight intensity={0.5} />
      <directionalLight position={[3, 3, 5]} intensity={1.5} />
      <pointLight position={[-3, -3, 2]} intensity={1.2} color="#22D3EE" />
      <Loader />
    </Canvas>
  );
}
