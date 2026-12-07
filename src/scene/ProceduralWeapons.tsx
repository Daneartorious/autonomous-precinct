import { useMemo } from 'react';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

/**
 * Vance's Sculpted Cyberpunk Tactical Bullpup Rifle (NCPD MaxTac Spec).
 * Multi-part geometry: contoured stock, angled mag, sculpted receiver,
 * cylindrical fluted barrel + compensator, reflex holo-sight, and tactical laser rail.
 */
export function VanceBullpupRifle({
  scale = 1,
  showLaser = false,
}: {
  scale?: number;
  showLaser?: boolean;
}) {
  return (
    <group scale={scale}>
      {/* Main Sculpted Receiver Housing */}
      <RoundedBox args={[0.068, 0.115, 0.44]} radius={0.018} smoothness={3} position={[0, 0, 0]} castShadow>
        <meshStandardMaterial color="#1d273b" metalness={0.82} roughness={0.28} />
      </RoundedBox>

      {/* Rear Contoured Buttstock */}
      <RoundedBox args={[0.062, 0.135, 0.16]} radius={0.018} smoothness={2} position={[0, -0.015, -0.26]} castShadow>
        <meshStandardMaterial color="#121926" metalness={0.65} roughness={0.42} />
      </RoundedBox>
      {/* Rubberized Buttpad */}
      <mesh position={[0, -0.015, -0.345]}>
        <boxGeometry args={[0.064, 0.135, 0.024]} />
        <meshStandardMaterial color="#0b0f17" roughness={0.85} />
      </mesh>

      {/* Sloped Forward Shroud / Handguard */}
      <RoundedBox args={[0.062, 0.09, 0.24]} radius={0.016} smoothness={3} position={[0, 0.006, 0.28]} castShadow>
        <meshStandardMaterial color="#273652" metalness={0.85} roughness={0.24} />
      </RoundedBox>

      {/* Cyber Yellow NCPD Side Accent Rails */}
      {([-1, 1] as const).map((side) => (
        <mesh key={side} position={[side * 0.036, 0.015, 0.18]}>
          <boxGeometry args={[0.008, 0.022, 0.26]} />
          <meshStandardMaterial color="#FCEE0A" emissive="#FCEE0A" emissiveIntensity={1.6} />
        </mesh>
      ))}

      {/* Cylindrical Fluted Barrel + Muzzle Compensator */}
      <mesh position={[0, 0.018, 0.44]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.017, 0.019, 0.16, 12]} />
        <meshStandardMaterial color="#42506b" metalness={0.92} roughness={0.2} />
      </mesh>
      <mesh position={[0, 0.018, 0.53]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.024, 0.021, 0.055, 8]} />
        <meshStandardMaterial color="#19202e" metalness={0.9} roughness={0.25} />
      </mesh>

      {/* Angled Ergonomic Pistol Grip */}
      <RoundedBox
        args={[0.048, 0.135, 0.062]}
        radius={0.012}
        smoothness={2}
        position={[0, -0.105, 0.04]}
        rotation={[-0.28, 0, 0]}
        castShadow
      >
        <meshStandardMaterial color="#111622" roughness={0.75} />
      </RoundedBox>

      {/* Angled Forward Vertical Foregrip */}
      <RoundedBox
        args={[0.042, 0.105, 0.05]}
        radius={0.012}
        smoothness={2}
        position={[0, -0.088, 0.28]}
        rotation={[0.2, 0, 0]}
        castShadow
      >
        <meshStandardMaterial color="#151d2e" roughness={0.72} />
      </RoundedBox>

      {/* Bullpup Rear Curved Magazine */}
      <RoundedBox
        args={[0.046, 0.15, 0.072]}
        radius={0.01}
        smoothness={2}
        position={[0, -0.11, -0.14]}
        rotation={[0.18, 0, 0]}
        castShadow
      >
        <meshStandardMaterial color="#2a364d" metalness={0.75} roughness={0.35} />
      </RoundedBox>

      {/* Top Picatinny Rail + Holographic Reflex Optic */}
      <mesh position={[0, 0.068, 0.04]}>
        <boxGeometry args={[0.036, 0.02, 0.34]} />
        <meshStandardMaterial color="#101724" metalness={0.85} roughness={0.3} />
      </mesh>
      <group position={[0, 0.105, 0.04]}>
        <RoundedBox args={[0.048, 0.058, 0.12]} radius={0.01} smoothness={2} castShadow>
          <meshStandardMaterial color="#1c2940" metalness={0.85} roughness={0.22} />
        </RoundedBox>
        {/* Glowing Reflex Sight Glass */}
        <mesh position={[0, 0.005, 0.055]}>
          <planeGeometry args={[0.034, 0.034]} />
          <meshStandardMaterial
            color="#00F0FF"
            emissive="#00F0FF"
            emissiveIntensity={2.2}
            transparent
            opacity={0.75}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      {/* Underbarrel Tactical Laser Module + Subtle Beam when Combat Ready */}
      <mesh position={[0, -0.032, 0.42]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.015, 0.015, 0.09, 10]} />
        <meshStandardMaterial color="#161f30" metalness={0.85} roughness={0.25} />
      </mesh>
      {showLaser && (
        <mesh position={[0, -0.032, 0.92]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.004, 0.004, 0.92, 6]} />
          <meshBasicMaterial color="#FCEE0A" transparent opacity={0.62} />
        </mesh>
      )}
    </group>
  );
}

/**
 * Kael's Sculpted Forearm-Mounted Cyberpunk Thermal Mantis Blade.
 * - Stowed (HQ Idle): compact articulated cyber-housing folded neatly on top of the wrist/forearm.
 * - Deployed (Combat Ready): hydraulic hinge opens slightly proud of the forearm and projects
 *   a razor-sharp ExtrudeGeometry curved Mantis blade vertically up-forward (opposite of hanging down),
 *   sleeker and deadlier with a thin glowing thermal plasma edge.
 */
export function KaelMantisBlade({
  side,
  deployed,
}: {
  side: -1 | 1;
  deployed: boolean;
}) {
  const { spineGeom, edgeGeom } = useMemo(() => {
    // 2D sharp Cyberpunk Mantis Blade profile in (Z = length forward/up, Y = blade width)
    // Length ~0.44 units (sleek, sharp, deadly, not overly long)
    const spineShape = new THREE.Shape();
    spineShape.moveTo(0.0, -0.024);
    spineShape.lineTo(0.18, -0.028);
    spineShape.lineTo(0.32, -0.016);
    spineShape.lineTo(0.44, 0.022); // razor-sharp forward-swept needle tip!
    spineShape.lineTo(0.34, 0.026);
    spineShape.lineTo(0.14, 0.018);
    spineShape.lineTo(0.0, 0.016);
    spineShape.closePath();

    const spine = new THREE.ExtrudeGeometry(spineShape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 2,
    });
    spine.translate(0, 0, -0.006);

    // Thin razor glowing thermal cutting edge hugging the sharp outer curve
    const edgeShape = new THREE.Shape();
    edgeShape.moveTo(0.02, -0.026);
    edgeShape.lineTo(0.19, -0.032);
    edgeShape.lineTo(0.335, -0.02);
    edgeShape.lineTo(0.455, 0.023); // razor glowing needle point
    edgeShape.lineTo(0.425, 0.018);
    edgeShape.lineTo(0.315, -0.012);
    edgeShape.lineTo(0.18, -0.023);
    edgeShape.lineTo(0.02, -0.02);
    edgeShape.closePath();

    const edge = new THREE.ExtrudeGeometry(edgeShape, {
      depth: 0.006,
      bevelEnabled: false,
    });
    edge.translate(0, 0, -0.003);

    return { spineGeom: spine, edgeGeom: edge };
  }, []);

  if (!deployed) {
    // HQ Idle: Folded neatly along the outer/upper wrist housing
    return (
      <group position={[side * 0.062, -0.24, 0.01]}>
        <RoundedBox args={[0.04, 0.2, 0.068]} radius={0.012} smoothness={2} castShadow>
          <meshStandardMaterial color="#2a2d3a" metalness={0.88} roughness={0.26} />
        </RoundedBox>
        <mesh position={[side * 0.012, -0.078, 0.02]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.02, 0.02, 0.046, 10]} />
          <meshStandardMaterial color="#68768f" metalness={0.92} roughness={0.2} />
        </mesh>
        <mesh position={[side * 0.021, 0.0, 0.012]}>
          <boxGeometry args={[0.008, 0.15, 0.014]} />
          <meshStandardMaterial color="#FF003C" emissive="#FF003C" emissiveIntensity={1.4} />
        </mesh>
      </group>
    );
  }

  // Combat Ready: Opens slightly proud of the forearm and projects VERTICALLY up-forward
  // (blade plane vertical in Y-Z, needle tip aimed upward/forward along local +Z when arm is raised!)
  return (
    <group position={[side * 0.068, -0.24, 0.015]}>
      {/* Open Forearm Actuator Housing */}
      <RoundedBox args={[0.044, 0.18, 0.072]} radius={0.012} smoothness={2} castShadow>
        <meshStandardMaterial color="#232836" metalness={0.9} roughness={0.24} />
      </RoundedBox>
      {/* Twin Chrome Hydraulic Pistons */}
      <mesh position={[side * 0.022, -0.04, 0.02]}>
        <cylinderGeometry args={[0.009, 0.009, 0.12, 8]} />
        <meshStandardMaterial color="#9aa8bf" metalness={0.95} roughness={0.16} />
      </mesh>
      {/* Articulated Wrist Hinge Joint */}
      <mesh position={[side * 0.018, -0.095, 0.032]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.024, 0.024, 0.052, 10]} />
        <meshStandardMaterial color="#6b7a94" metalness={0.92} roughness={0.2} />
      </mesh>

      {/* Razor-Sharp Vertical Mantis Blade tilted down slightly along the forearm axis */}
      <group position={[side * 0.022, -0.105, 0.032]} rotation={[0.68, -Math.PI / 2, 0]}>
        <mesh geometry={spineGeom} castShadow>
          <meshStandardMaterial color="#1f2533" metalness={0.94} roughness={0.18} />
        </mesh>
        <mesh geometry={edgeGeom}>
          <meshStandardMaterial color="#FF2A00" emissive="#FF4500" emissiveIntensity={3.4} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Nyx's Sculpted Heavy Cyberpunk Smart-SMG (Kang Tao / Arasaka Tactical Smart-Link).
 */
export function NyxSmartSmg({ scale = 1 }: { scale?: number }) {
  return (
    <group scale={scale}>
      {/* Compact Chunky Smart-Weapon Receiver */}
      <RoundedBox args={[0.078, 0.125, 0.32]} radius={0.02} smoothness={3} castShadow>
        <meshStandardMaterial color="#2b2147" metalness={0.8} roughness={0.28} />
      </RoundedBox>
      {/* Brushed Chrome Upper Heat Shroud */}
      <RoundedBox args={[0.068, 0.055, 0.28]} radius={0.014} smoothness={2} position={[0, 0.062, 0.03]} castShadow>
        <meshStandardMaterial color="#7d8ca8" metalness={0.92} roughness={0.22} />
      </RoundedBox>
      {/* Twin Smart-Link Barrel Ports */}
      <mesh position={[0, 0.02, 0.21]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.022, 0.024, 0.12, 10]} />
        <meshStandardMaterial color="#181c29" metalness={0.9} roughness={0.25} />
      </mesh>
      {/* Glowing Cyan Smart-Link Tracking Lens */}
      <mesh position={[0, 0.065, 0.175]}>
        <boxGeometry args={[0.045, 0.025, 0.018]} />
        <meshStandardMaterial color="#00F0FF" emissive="#00F0FF" emissiveIntensity={2.8} />
      </mesh>
      {/* Hot Magenta Side Data Strips */}
      {([-1, 1] as const).map((side) => (
        <mesh key={side} position={[side * 0.042, 0.005, 0.02]}>
          <boxGeometry args={[0.008, 0.02, 0.2]} />
          <meshStandardMaterial color="#FF2A85" emissive="#FF2A85" emissiveIntensity={2.4} />
        </mesh>
      ))}
      {/* Angled Grip + Extended Smart-Mag */}
      <RoundedBox
        args={[0.05, 0.13, 0.062]}
        radius={0.012}
        smoothness={2}
        position={[0, -0.1, -0.05]}
        rotation={[-0.24, 0, 0]}
        castShadow
      >
        <meshStandardMaterial color="#12141f" roughness={0.75} />
      </RoundedBox>
      <RoundedBox
        args={[0.046, 0.16, 0.062]}
        radius={0.01}
        smoothness={2}
        position={[0, -0.115, 0.08]}
        rotation={[0.26, 0, 0]}
        castShadow
      >
        <meshStandardMaterial color="#1f273b" metalness={0.78} roughness={0.32} />
      </RoundedBox>
    </group>
  );
}

/**
 * Sora's Sculpted Trauma Team Non-Lethal Neural Sedative Pistol.
 * Ceramic-white frame, sleek barrel, and visible glowing emerald sedative ampoule cylinder.
 */
export function SoraSedativePistol({ scale = 1 }: { scale?: number }) {
  return (
    <group scale={scale}>
      {/* Sleek Ceramic-White Upper Slide */}
      <RoundedBox args={[0.05, 0.075, 0.25]} radius={0.016} smoothness={3} position={[0, 0.02, 0.04]} castShadow>
        <meshStandardMaterial color="#dce8f5" metalness={0.45} roughness={0.28} />
      </RoundedBox>
      {/* Teal Lower Frame */}
      <RoundedBox args={[0.046, 0.048, 0.2]} radius={0.012} smoothness={2} position={[0, -0.022, 0.02]} castShadow>
        <meshStandardMaterial color="#18424d" metalness={0.65} roughness={0.35} />
      </RoundedBox>
      {/* Glowing Emerald Sedative Ampoule Canister Mounted on Top */}
      <mesh position={[0, 0.068, 0.02]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.018, 0.018, 0.13, 12]} />
        <meshStandardMaterial color="#00FF9D" emissive="#00FF9D" emissiveIntensity={2.6} />
      </mesh>
      {/* Precision Injector Barrel Tip */}
      <mesh position={[0, 0.02, 0.19]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.012, 0.015, 0.07, 10]} />
        <meshStandardMaterial color="#4c6173" metalness={0.9} roughness={0.2} />
      </mesh>
      {/* Angled Ergonomic Pistol Grip */}
      <RoundedBox
        args={[0.042, 0.115, 0.055]}
        radius={0.012}
        smoothness={2}
        position={[0, -0.085, -0.045]}
        rotation={[-0.3, 0, 0]}
        castShadow
      >
        <meshStandardMaterial color="#14232c" roughness={0.7} />
      </RoundedBox>
    </group>
  );
}

/**
 * Sora's Handheld Trauma Bio-Telemetry Scanner with optional Holographic Scan Cone.
 */
export function SoraBioScanner({ active = false }: { active?: boolean }) {
  return (
    <group>
      <RoundedBox args={[0.085, 0.042, 0.165]} radius={0.014} smoothness={2} castShadow>
        <meshStandardMaterial color="#1a343d" metalness={0.78} roughness={0.26} />
      </RoundedBox>
      <mesh position={[0, 0.024, 0.01]}>
        <planeGeometry args={[0.065, 0.11]} />
        <meshStandardMaterial
          color="#00FF9D"
          emissive="#00FF9D"
          emissiveIntensity={active ? 2.8 : 1.4}
        />
      </mesh>
      {active && (
        <mesh position={[0, 0.0, 0.2]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.11, 0.24, 14, 1, true]} />
          <meshBasicMaterial
            color="#00FF9D"
            transparent
            opacity={0.22}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  );
}
