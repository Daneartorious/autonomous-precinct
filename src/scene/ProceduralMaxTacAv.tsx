import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';

/**
 * Refined 100% Procedural Cyberpunk 2077 MaxTac VTOL Interceptor AV Gunship.
 * Metallic navy-gunmetal hull, bold Cyber Yellow NCPD chevrons, panoramic cyan cockpit,
 * alternating crimson/cyan NCPD rooftop strobes, and twin glowing plasma VTOL nacelles.
 */
export function ProceduralMaxTacAv({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  thrusterIntensity = 0.45,
}: {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  thrusterIntensity?: number;
}) {
  const glowLeftRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const glowRightRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const strobeRedRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const strobeBlueRef = useRef<THREE.MeshStandardMaterial | null>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const pulse = 0.78 + Math.sin(t * 15) * 0.22;
    const emissive = (1.1 + thrusterIntensity * 2.5) * pulse;
    if (glowLeftRef.current) glowLeftRef.current.emissiveIntensity = emissive;
    if (glowRightRef.current) glowRightRef.current.emissiveIntensity = emissive;

    // Alternating NCPD MaxTac rooftop strobes
    const flash = Math.sin(t * 8.5) > 0;
    if (strobeRedRef.current) strobeRedRef.current.emissiveIntensity = flash ? 3.5 : 0.3;
    if (strobeBlueRef.current) strobeBlueRef.current.emissiveIntensity = !flash ? 3.5 : 0.3;
  });

  return (
    <group position={position} rotation={rotation} scale={scale}>
      {/* Main Armored Fuselage Core */}
      <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.72, 0.64, 3.3]} />
        <meshStandardMaterial color="#1d2c48" metalness={0.76} roughness={0.28} />
      </mesh>

      {/* Side Armored Cheek Plates */}
      {([-1, 1] as const).map((side) => (
        <mesh
          key={side}
          position={[side * 0.92, 0.5, 0.45]}
          rotation={[0, 0, side * 0.18]}
          castShadow
        >
          <boxGeometry args={[0.18, 0.44, 2.25]} />
          <meshStandardMaterial color="#27395c" metalness={0.8} roughness={0.26} />
        </mesh>
      ))}

      {/* Sloped Armored Nose Cone */}
      <mesh position={[0, 0.48, 1.92]} rotation={[0.25, 0, 0]} castShadow>
        <boxGeometry args={[1.38, 0.48, 1.0]} />
        <meshStandardMaterial color="#253759" metalness={0.82} roughness={0.24} />
      </mesh>

      {/* Front Cyber Yellow Nose Bumper / Chevron */}
      <mesh position={[0, 0.36, 2.38]} rotation={[0.25, 0, 0]}>
        <boxGeometry args={[1.28, 0.12, 0.14]} />
        <meshStandardMaterial color="#FCEE0A" emissive="#FCEE0A" emissiveIntensity={0.75} />
      </mesh>

      {/* Panoramic Tinted Cyberpunk Cockpit Canopy */}
      <mesh position={[0, 0.88, 1.08]} rotation={[0.32, 0, 0]}>
        <boxGeometry args={[1.18, 0.34, 1.24]} />
        <meshStandardMaterial
          color="#08384d"
          emissive="#00F0FF"
          emissiveIntensity={1.15}
          metalness={0.92}
          roughness={0.1}
        />
      </mesh>

      {/* Upper Spine + NCPD Lightbar */}
      <mesh position={[0, 0.97, -0.45]} castShadow>
        <boxGeometry args={[0.98, 0.24, 1.9]} />
        <meshStandardMaterial color="#263654" metalness={0.75} roughness={0.32} />
      </mesh>

      {/* Alternating Red/Cyan NCPD MaxTac Rooftop Strobes */}
      <mesh position={[-0.28, 1.12, 0.25]}>
        <boxGeometry args={[0.38, 0.08, 0.16]} />
        <meshStandardMaterial ref={strobeRedRef} color="#FF003C" emissive="#FF003C" emissiveIntensity={2.5} />
      </mesh>
      <mesh position={[0.28, 1.12, 0.25]}>
        <boxGeometry args={[0.38, 0.08, 0.16]} />
        <meshStandardMaterial ref={strobeBlueRef} color="#00F0FF" emissive="#00F0FF" emissiveIntensity={2.5} />
      </mesh>

      {/* Bold Cyber Yellow MaxTac Side Stripes */}
      {([-1, 1] as const).map((side) => (
        <mesh key={side} position={[side * 1.02, 0.56, 0.4]}>
          <boxGeometry args={[0.04, 0.16, 2.05]} />
          <meshStandardMaterial color="#FCEE0A" emissive="#FCEE0A" emissiveIntensity={0.85} />
        </mesh>
      ))}

      {/* Twin Angled Rear Tail Stabilizers */}
      {([-1, 1] as const).map((side) => (
        <group key={side} position={[side * 0.96, 0.74, -1.55]}>
          <mesh rotation={[0.16, 0, side * -0.35]} castShadow>
            <boxGeometry args={[0.16, 0.74, 0.9]} />
            <meshStandardMaterial color="#18243b" metalness={0.82} roughness={0.28} />
          </mesh>
          {/* Neon Yellow Fin Trim */}
          <mesh position={[side * 0.06, 0.1, -0.44]} rotation={[0.16, 0, side * -0.35]}>
            <boxGeometry args={[0.04, 0.58, 0.05]} />
            <meshStandardMaterial color="#FCEE0A" emissive="#FCEE0A" emissiveIntensity={1.2} />
          </mesh>
          <mesh position={[0, 0.34, -0.44]}>
            <sphereGeometry args={[0.065, 8, 8]} />
            <meshStandardMaterial color="#FF003C" emissive="#FF003C" emissiveIntensity={2.8} />
          </mesh>
        </group>
      ))}

      {/* Twin Articulated VTOL Thruster Nacelles */}
      {([-1, 1] as const).map((side) => (
        <group key={side} position={[side * 1.24, 0.46, -0.15]}>
          <mesh position={[-side * 0.24, 0.08, 0]} castShadow>
            <boxGeometry args={[0.48, 0.2, 0.8]} />
            <meshStandardMaterial color="#19253b" metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.36, 0.4, 1.5, 14]} />
            <meshStandardMaterial color="#2a3b5c" metalness={0.85} roughness={0.25} />
          </mesh>
          {/* Nacelle Accent Band */}
          <mesh position={[0, 0, 0.35]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.38, 0.38, 0.14, 14]} />
            <meshStandardMaterial color="#FCEE0A" emissive="#FCEE0A" emissiveIntensity={0.55} />
          </mesh>
          {/* Bottom Vertical Plasma Thruster Ring */}
          <mesh position={[0, -0.22, 0]}>
            <cylinderGeometry args={[0.28, 0.34, 0.16, 14]} />
            <meshStandardMaterial
              ref={side === -1 ? glowLeftRef : glowRightRef}
              color="#00F0FF"
              emissive="#00F0FF"
              emissiveIntensity={2.0}
            />
          </mesh>
        </group>
      ))}

      {/* Armored Landing Skids */}
      {([-0.7, 0.7] as const).map((x) => (
        <mesh key={x} position={[x, 0.12, 0.05]} castShadow>
          <boxGeometry args={[0.13, 0.13, 2.38]} />
          <meshStandardMaterial color="#101829" metalness={0.75} roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
}
