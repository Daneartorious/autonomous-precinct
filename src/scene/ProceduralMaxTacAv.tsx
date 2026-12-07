import { useRef } from 'react';
import { RoundedBox, Text } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * 100% Procedural Low-Poly Cyberpunk 2077 Militech Manticore / MaxTac AV.
 * Modeled after the iconic heavy quad-VTOL troop transport:
 * - True-to-scale hollow lit troop cabin (interior clearance ~2.15m, taller than buffed Nyx)
 * - Left & Right armored side bay doors that slide REARWARD (-Z) on rails for 2+2 squad boarding
 * - 4 massive corner vertical VTOL thruster pods with Cyber Yellow hazard winglets & cyan plasma jets
 * - Bulky armored nose, tinted cockpit canopy, chin autocannon & purple-cyan optical sensor turret
 * - Upper dorsal armored engine hump, alternating NCPD strobes & angled twin rear V-tail fins
 */
export function ProceduralMaxTacAv({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  thrusterIntensity = 0.45,
  doorOpen = 0, // 0 = closed, 1 = fully slid rearward
}: {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  thrusterIntensity?: number;
  doorOpen?: number;
}) {
  const thrusterMatsRef = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const strobeRedRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const strobeCyanRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const leftDoorRef = useRef<THREE.Group | null>(null);
  const rightDoorRef = useRef<THREE.Group | null>(null);
  const currentDoorRef = useRef(doorOpen);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.08);

    // Smoothly slide side doors rearward (-Z)
    currentDoorRef.current = THREE.MathUtils.lerp(
      currentDoorRef.current,
      doorOpen,
      1 - Math.exp(-6.5 * dt),
    );
    const slideZ = -currentDoorRef.current * 2.05;
    const popOutX = currentDoorRef.current > 0.02 ? 0.14 : 0;

    if (leftDoorRef.current) {
      leftDoorRef.current.position.z = -0.1 + slideZ;
      leftDoorRef.current.position.x = -1.32 - popOutX;
    }
    if (rightDoorRef.current) {
      rightDoorRef.current.position.z = -0.1 + slideZ;
      rightDoorRef.current.position.x = 1.32 + popOutX;
    }

    // Quad plasma thruster glow pulse
    const pulse = 0.8 + Math.sin(t * 16) * 0.2;
    const emissive = (1.1 + thrusterIntensity * 2.8) * pulse;
    for (const mat of thrusterMatsRef.current) {
      if (mat) mat.emissiveIntensity = emissive;
    }

    // Alternating NCPD MaxTac rooftop strobes
    const flash = Math.sin(t * 9) > 0;
    if (strobeRedRef.current) strobeRedRef.current.emissiveIntensity = flash ? 3.8 : 0.35;
    if (strobeCyanRef.current) strobeCyanRef.current.emissiveIntensity = !flash ? 3.8 : 0.35;
  });

  const quadPodPositions: Array<[number, number, number, -1 | 1, -1 | 1]> = [
    [-1.78, 1.05, 1.72, -1, 1], // Front-Left
    [1.78, 1.05, 1.72, 1, 1], // Front-Right
    [-1.78, 1.05, -2.05, -1, -1], // Rear-Left
    [1.78, 1.05, -2.05, 1, -1], // Rear-Right
  ];

  return (
    <group position={position} rotation={rotation} scale={scale}>
      {/* ==================== HOLLOW LIT TROOP CABIN BAY (Interior H ~2.15m > Nyx!) ==================== */}
      {/* Lower Armored Belly Floor Deck (y = 0.22..0.42) */}
      <RoundedBox
        args={[2.6, 0.22, 4.9]}
        radius={0.05}
        smoothness={2}
        position={[0, 0.31, -0.1]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#1f2530" metalness={0.78} roughness={0.38} />
      </RoundedBox>
      {/* White/Silver Lower Belly Trim (matching Manticore reference photo!) */}
      <mesh position={[0, 0.23, -0.1]}>
        <boxGeometry args={[2.68, 0.14, 2.8]} />
        <meshStandardMaterial color="#cfd7e3" metalness={0.45} roughness={0.45} />
      </mesh>

      {/* Cabin Interior Overhead Ceiling Slab (y = 2.58 -> interior clearance = 2.16m!) */}
      <RoundedBox
        args={[2.68, 0.26, 4.8]}
        radius={0.06}
        smoothness={2}
        position={[0, 2.66, -0.15]}
        castShadow
      >
        <meshStandardMaterial color="#272e3a" metalness={0.78} roughness={0.34} />
      </RoundedBox>

      {/* Glowing Cabin Interior Ceiling Light Strips */}
      <mesh position={[0, 2.51, -0.1]}>
        <boxGeometry args={[1.2, 0.04, 2.1]} />
        <meshStandardMaterial color="#00F0FF" emissive="#00F0FF" emissiveIntensity={1.9} />
      </mesh>

      {/* Forward Cockpit Bulkhead & Rear Engine Bulkhead (leaves Left & Right sides 100% OPEN for boarding!) */}
      <mesh position={[0, 1.48, 1.15]} castShadow>
        <boxGeometry args={[2.46, 2.12, 0.24]} />
        <meshStandardMaterial color="#171d28" metalness={0.75} roughness={0.4} />
      </mesh>
      <mesh position={[0, 1.48, -1.48]} castShadow>
        <boxGeometry args={[2.46, 2.12, 0.3]} />
        <meshStandardMaterial color="#171d28" metalness={0.75} roughness={0.4} />
      </mesh>

      {/* Rear Armored Tail Engine Section */}
      <RoundedBox
        args={[2.48, 2.18, 1.35]}
        radius={0.08}
        smoothness={2}
        position={[0, 1.48, -2.25]}
        castShadow
      >
        <meshStandardMaterial color="#252c38" metalness={0.76} roughness={0.36} />
      </RoundedBox>

      {/* Interior Tactical Jump-Seats (center spine facing outward left & right) */}
      <RoundedBox args={[0.55, 0.45, 2.1]} radius={0.04} smoothness={2} position={[0, 0.64, -0.15]}>
        <meshStandardMaterial color="#2f394a" metalness={0.5} roughness={0.55} />
      </RoundedBox>
      <RoundedBox args={[0.16, 1.15, 2.0]} radius={0.03} smoothness={2} position={[0, 1.15, -0.15]}>
        <meshStandardMaterial color="#1e2533" metalness={0.6} roughness={0.5} />
      </RoundedBox>

      {/* Exterior Upper & Lower Side Door Slide Rails */}
      {([-1, 1] as const).map((side) => (
        <group key={side}>
          <mesh position={[side * 1.35, 2.48, -0.9]}>
            <boxGeometry args={[0.08, 0.12, 4.2]} />
            <meshStandardMaterial color="#151a24" metalness={0.85} roughness={0.3} />
          </mesh>
          <mesh position={[side * 1.35, 0.42, -0.9]}>
            <boxGeometry args={[0.08, 0.1, 4.2]} />
            <meshStandardMaterial color="#151a24" metalness={0.85} roughness={0.3} />
          </mesh>
        </group>
      ))}

      {/* ==================== LEFT & RIGHT SLIDING ARMORED SIDE DOORS ==================== */}
      {(
        [
          { side: -1 as const, ref: leftDoorRef },
          { side: 1 as const, ref: rightDoorRef },
        ] as const
      ).map(({ side, ref }) => (
        <group key={side} ref={ref} position={[side * 1.32, 1.48, -0.1]}>
          {/* Heavy Beveled Armored Door Slab */}
          <RoundedBox args={[0.18, 2.04, 2.42]} radius={0.05} smoothness={2} castShadow>
            <meshStandardMaterial color="#2f3642" metalness={0.74} roughness={0.36} />
          </RoundedBox>
          {/* Recessed Vertical Door Seam */}
          <mesh position={[side * 0.095, 0, 0]}>
            <boxGeometry args={[0.02, 1.82, 0.04]} />
            <meshStandardMaterial color="#11151d" />
          </mesh>
          {/* Cyber Yellow Exterior Grab Rails (iconic detail from Manticore photo!) */}
          <mesh position={[side * 0.11, -0.28, 0]}>
            <boxGeometry args={[0.03, 0.05, 1.55]} />
            <meshStandardMaterial color="#FCEE0A" emissive="#FCEE0A" emissiveIntensity={0.8} />
          </mesh>
          {/* Door Status Marker Lights */}
          <mesh position={[side * 0.105, -0.78, -0.35]}>
            <boxGeometry args={[0.03, 0.09, 0.18]} />
            <meshStandardMaterial color="#ffffff" emissive="#d8f4ff" emissiveIntensity={1.6} />
          </mesh>
          <mesh position={[side * 0.105, -0.78, 0.35]}>
            <boxGeometry args={[0.03, 0.09, 0.18]} />
            <meshStandardMaterial color="#ffffff" emissive="#d8f4ff" emissiveIntensity={1.6} />
          </mesh>
        </group>
      ))}

      {/* ==================== UPPER DORSAL ARMORED SPINE HUMP (VMAT-551) ==================== */}
      <group position={[0, 3.05, 0.05]}>
        <RoundedBox args={[2.15, 0.72, 3.35]} radius={0.14} smoothness={2} castShadow>
          <meshStandardMaterial color="#2c3340" metalness={0.76} roughness={0.34} />
        </RoundedBox>
        {/* Sloped Forward Dorsal Hood */}
        <mesh position={[0, -0.16, 1.85]} rotation={[0.42, 0, 0]} castShadow>
          <boxGeometry args={[1.86, 0.48, 1.05]} />
          <meshStandardMaterial color="#252c38" metalness={0.78} roughness={0.34} />
        </mesh>
        {/* VMAT-551 Side Stencils */}
        <Text
          position={[1.09, 0.05, -0.2]}
          rotation={[0, Math.PI / 2, 0]}
          fontSize={0.24}
          letterSpacing={0.08}
          color="#cbd5e1"
        >
          MAXTAC-551
        </Text>
        <Text
          position={[-1.09, 0.05, -0.2]}
          rotation={[0, -Math.PI / 2, 0]}
          fontSize={0.24}
          letterSpacing={0.08}
          color="#cbd5e1"
        >
          MAXTAC-551
        </Text>
        {/* Alternating Red/Cyan NCPD MaxTac Rooftop Strobes */}
        <mesh position={[-0.45, 0.39, 0.7]}>
          <boxGeometry args={[0.55, 0.09, 0.2]} />
          <meshStandardMaterial ref={strobeRedRef} color="#FF003C" emissive="#FF003C" emissiveIntensity={2.8} />
        </mesh>
        <mesh position={[0.45, 0.39, 0.7]}>
          <boxGeometry args={[0.55, 0.09, 0.2]} />
          <meshStandardMaterial ref={strobeCyanRef} color="#00F0FF" emissive="#00F0FF" emissiveIntensity={2.8} />
        </mesh>
      </group>

      {/* ==================== BULKY ARMORED NOSE, CANOPY & CHIN TURRET ==================== */}
      <group position={[0, 1.48, 2.25]}>
        {/* Lower Armored Nose Hull */}
        <RoundedBox args={[2.15, 1.1, 1.65]} radius={0.09} smoothness={2} position={[0, -0.25, -0.1]} castShadow>
          <meshStandardMaterial color="#232a36" metalness={0.8} roughness={0.34} />
        </RoundedBox>
        {/* Tinted Cyberpunk Cockpit Canopy Glass */}
        <mesh position={[0, 0.42, 0.15]} rotation={[0.38, 0, 0]}>
          <boxGeometry args={[1.82, 0.68, 1.15]} />
          <meshStandardMaterial
            color="#2b1729"
            emissive="#00F0FF"
            emissiveIntensity={0.65}
            metalness={0.92}
            roughness={0.12}
          />
        </mesh>
        {/* Heavy Armored Front Nose Bumper Cowling */}
        <RoundedBox args={[1.65, 0.68, 0.75]} radius={0.08} smoothness={2} position={[0, -0.02, 0.68]} castShadow>
          <meshStandardMaterial color="#2d3442" metalness={0.82} roughness={0.3} />
        </RoundedBox>
        {/* Chin-Mounted Heavy Rotary Autocannon + Yellow Muzzle Band */}
        <group position={[0.55, -0.45, 0.65]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.075, 0.09, 0.95, 10]} />
            <meshStandardMaterial color="#181e29" metalness={0.9} roughness={0.22} />
          </mesh>
          <mesh position={[0, 0, 0.4]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.088, 0.088, 0.14, 10]} />
            <meshStandardMaterial color="#FCEE0A" emissive="#FCEE0A" emissiveIntensity={1.2} />
          </mesh>
        </group>
        {/* Chin Purple/Cyan Optical Targeting Sensor Pod */}
        <group position={[0, -0.58, 0.78]}>
          <mesh>
            <sphereGeometry args={[0.24, 12, 12]} />
            <meshStandardMaterial color="#1a202c" metalness={0.88} roughness={0.22} />
          </mesh>
          <mesh position={[0, 0, 0.21]}>
            <sphereGeometry args={[0.095, 10, 10]} />
            <meshStandardMaterial color="#9D4EDD" emissive="#c06bff" emissiveIntensity={3.0} />
          </mesh>
        </group>
      </group>

      {/* ==================== 4 MASSIVE QUAD CORNER VTOL THRUSTER PODS ==================== */}
      {quadPodPositions.map(([px, py, pz, sideX, sideZ], idx) => (
        <group key={idx} position={[px, py, pz]}>
          {/* Heavy Upper Hydraulic Strut Connecting to Hull */}
          <mesh position={[-sideX * 0.42, 0.45, 0]} castShadow>
            <boxGeometry args={[0.68, 0.62, 0.85]} />
            <meshStandardMaterial color="#1a202b" metalness={0.82} roughness={0.34} />
          </mesh>

          {/* Bulky Vertical Armored Thruster Leg Housing */}
          <RoundedBox args={[0.78, 1.98, 1.16]} radius={0.09} smoothness={2} castShadow receiveShadow>
            <meshStandardMaterial color="#272e3b" metalness={0.8} roughness={0.32} />
          </RoundedBox>

          {/* Upper Circular Pivot Drum */}
          <mesh position={[sideX * 0.36, 0.56, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.32, 0.32, 0.14, 12]} />
            <meshStandardMaterial color="#3c4659" metalness={0.88} roughness={0.26} />
          </mesh>

          {/* Iconic Angled Cyber Yellow Hazard Winglet (matching Manticore reference photo!) */}
          <mesh
            position={[sideX * 0.22, -0.52, sideZ * 0.58]}
            rotation={[sideZ * 0.28, 0, sideX * -0.12]}
            castShadow
          >
            <boxGeometry args={[0.56, 0.52, 0.24]} />
            <meshStandardMaterial color="#b5a618" emissive="#FCEE0A" emissiveIntensity={0.25} roughness={0.45} />
          </mesh>

          {/* Glowing Cyan Corner Navigation Accent Light */}
          <mesh position={[sideX * 0.42, -0.58, sideZ * 0.42]}>
            <boxGeometry args={[0.06, 0.14, 0.14]} />
            <meshStandardMaterial color="#00F0FF" emissive="#00F0FF" emissiveIntensity={2.8} />
          </mesh>

          {/* Bottom VTOL Plasma Thruster Nozzle (Cyan-Emerald Glow like Flight Photo!) */}
          <mesh position={[0, -0.98, 0]}>
            <cylinderGeometry args={[0.32, 0.4, 0.22, 12]} />
            <meshStandardMaterial
              ref={(el) => {
                thrusterMatsRef.current[idx] = el;
              }}
              color="#00FFCC"
              emissive="#00F0FF"
              emissiveIntensity={2.0}
            />
          </mesh>
        </group>
      ))}

      {/* ==================== TWIN ANGLED REAR V-TAIL STABILIZER FINS ==================== */}
      {([-1, 1] as const).map((side) => (
        <group key={side} position={[side * 1.12, 2.48, -2.92]}>
          <mesh rotation={[-0.22, 0, side * -0.32]} castShadow>
            <boxGeometry args={[0.16, 1.35, 0.85]} />
            <meshStandardMaterial color="#232a36" metalness={0.82} roughness={0.32} />
          </mesh>
          <mesh position={[0, 0.62, -0.35]}>
            <sphereGeometry args={[0.08, 8, 8]} />
            <meshStandardMaterial color="#FF003C" emissive="#FF003C" emissiveIntensity={3.2} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
