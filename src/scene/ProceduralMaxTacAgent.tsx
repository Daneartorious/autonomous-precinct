import { useEffect, useMemo, useRef, useState } from 'react';
import { Html, RoundedBox } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { HQ_COLS, HQ_ROWS } from '../engine/hqMap';
import { kinematicsEngine } from '../engine/kinematics';
import { usePrecinctStore } from '../store/usePrecinctStore';
import type { AgentId } from '../types/simulation';
import {
  KaelMantisBlade,
  NyxSmartSmg,
  SoraBioScanner,
  SoraSedativePistol,
  VanceBullpupRifle,
} from './ProceduralWeapons';
import { createBrushedMetalTexture, createOperativeArmorTexture } from './textures';

export function gridToWorld(gx: number, gy: number): [number, number, number] {
  return [gx - HQ_COLS * 0.5 + 0.5, 0, gy - HQ_ROWS * 0.5 + 0.5];
}

const DOWN_VEC = new THREE.Vector3(0, -1, 0);
const TEMP_DIR = new THREE.Vector3();
const TEMP_QUAT = new THREE.Quaternion();
const VANCE_R_SHOULDER = new THREE.Vector3(0.31, 0.96, 0);
const VANCE_L_SHOULDER = new THREE.Vector3(-0.31, 0.96, 0);
const VANCE_READY_GRIP = new THREE.Vector3(0.12, 0.72, 0.23);
const VANCE_READY_BARREL = new THREE.Vector3(-0.11, 0.77, 0.28);

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

interface OperativeStyle {
  coatHex: string;
  armorHex: string;
  pantsHex: string;
  helmetHex: string;
  armHex: string;
  accentHex: string;
  visorHex: string;
  skinHex: string;
  hairHex: string;
  metalness: number;
  widthScale: number;
  heightScale: number;
  depthScale: number;
  shoulderScale: number;
  blinkOffset: number;
}

const OPERATIVE_STYLES: Record<AgentId, OperativeStyle> = {
  vance: {
    coatHex: '#183260',
    armorHex: '#254a8a',
    pantsHex: '#132240',
    helmetHex: '#1f3b70',
    armHex: '#243f70',
    accentHex: '#FCEE0A',
    visorHex: '#FCEE0A',
    skinHex: '#d8ad8c',
    hairHex: '#4b5563',
    metalness: 0.55,
    widthScale: 1.03,
    heightScale: 1.03,
    depthScale: 1.0,
    shoulderScale: 1.05,
    blinkOffset: 0.6,
  },
  nyx: {
    coatHex: '#2a1a4e',
    armorHex: '#473082',
    pantsHex: '#1b1530',
    helmetHex: '#3f2e6e',
    armHex: '#8d9cb8',
    accentHex: '#FF2A85',
    visorHex: '#00F0FF',
    skinHex: '#cfa68a',
    hairHex: '#18181f',
    metalness: 0.82,
    widthScale: 1.19,
    heightScale: 1.12,
    depthScale: 1.14,
    shoulderScale: 1.24,
    blinkOffset: 1.9,
  },
  kael: {
    coatHex: '#3a1a28',
    armorHex: '#592338',
    pantsHex: '#222633',
    helmetHex: '#3b2432',
    armHex: '#383d4d',
    accentHex: '#FF003C',
    visorHex: '#FF3B00',
    skinHex: '#e0b796',
    hairHex: '#24181e',
    metalness: 0.58,
    widthScale: 0.9,
    heightScale: 0.99,
    depthScale: 0.9,
    shoulderScale: 0.84,
    blinkOffset: 3.1,
  },
  sora: {
    coatHex: '#1c4854',
    armorHex: '#dce8f5',
    pantsHex: '#18323b',
    helmetHex: '#e6eff8',
    armHex: '#b8ccde',
    accentHex: '#00FF9D',
    visorHex: '#00FF9D',
    skinHex: '#f0cbb0',
    hairHex: '#162530',
    metalness: 0.42,
    widthScale: 0.84,
    heightScale: 0.93,
    depthScale: 0.86,
    shoulderScale: 0.8,
    blinkOffset: 4.5,
  },
};

function UnmaskedHead({
  id,
  style,
  leftEyeRef,
  rightEyeRef,
}: {
  id: AgentId;
  style: OperativeStyle;
  leftEyeRef: React.RefObject<THREE.Group | null>;
  rightEyeRef: React.RefObject<THREE.Group | null>;
}) {
  return (
    <group>
      <mesh position={[0, -0.15, 0]} castShadow>
        <cylinderGeometry args={[0.068, 0.08, 0.12, 12]} />
        <meshStandardMaterial color={style.skinHex} roughness={0.62} />
      </mesh>
      <mesh
        scale={id === 'nyx' ? [1.06, 1.02, 1.04] : id === 'sora' ? [0.92, 0.96, 0.94] : [1, 1, 1]}
        castShadow
      >
        <sphereGeometry args={[0.168, 18, 18]} />
        <meshStandardMaterial color={style.skinHex} roughness={0.58} />
      </mesh>
      {([-1, 1] as const).map((side) => (
        <mesh key={side} position={[side * (id === 'nyx' ? 0.172 : 0.16), -0.01, -0.01]}>
          <sphereGeometry args={[0.032, 8, 8]} />
          <meshStandardMaterial color={style.skinHex} roughness={0.62} />
        </mesh>
      ))}

      {/* Eyes */}
      <group ref={leftEyeRef} position={[-0.056, 0.015, 0.148]}>
        <mesh>
          <sphereGeometry args={[0.022, 10, 10]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.25} />
        </mesh>
        <mesh position={[0, 0, 0.016]}>
          <sphereGeometry args={[0.012, 8, 8]} />
          <meshStandardMaterial
            color={id === 'nyx' ? '#00F0FF' : '#1e293b'}
            emissive={id === 'nyx' ? '#00F0FF' : '#000000'}
            emissiveIntensity={id === 'nyx' ? 2.6 : 0}
          />
        </mesh>
      </group>
      <group ref={rightEyeRef} position={[0.056, 0.015, 0.148]}>
        <mesh>
          <sphereGeometry args={[0.022, 10, 10]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.25} />
        </mesh>
        <mesh position={[0, 0, 0.016]}>
          <sphereGeometry args={[0.012, 8, 8]} />
          <meshStandardMaterial
            color={id === 'kael' ? '#FF5500' : id === 'vance' ? '#334155' : '#1e293b'}
            emissive={id === 'kael' ? '#FF3B00' : '#000000'}
            emissiveIntensity={id === 'kael' ? 1.8 : 0}
          />
        </mesh>
      </group>

      {/* Eyebrows */}
      <mesh
        position={[-0.056, 0.054, 0.15]}
        rotation={[0, 0, id === 'nyx' ? -0.22 : id === 'vance' ? -0.1 : id === 'sora' ? 0.08 : -0.14]}
      >
        <boxGeometry args={[0.054, id === 'sora' ? 0.012 : 0.018, 0.014]} />
        <meshStandardMaterial color={style.hairHex} roughness={0.7} />
      </mesh>
      <mesh
        position={[0.056, 0.054, 0.15]}
        rotation={[0, 0, id === 'nyx' ? 0.22 : id === 'vance' ? 0.1 : id === 'sora' ? -0.08 : 0.14]}
      >
        <boxGeometry args={[0.054, id === 'sora' ? 0.012 : 0.018, 0.014]} />
        <meshStandardMaterial color={style.hairHex} roughness={0.7} />
      </mesh>

      <mesh position={[0, -0.012, 0.168]}>
        <boxGeometry args={[0.022, 0.04, 0.024]} />
        <meshStandardMaterial color={style.skinHex} roughness={0.62} />
      </mesh>
      <mesh position={[0, -0.068, 0.152]} rotation={[0, 0, id === 'kael' ? 0.08 : 0]}>
        <boxGeometry args={[id === 'sora' ? 0.044 : 0.052, 0.012, 0.012]} />
        <meshStandardMaterial color={id === 'sora' ? '#b86b68' : '#7c4e43'} roughness={0.5} />
      </mesh>

      {/* VANCE: Mature Wise Leader */}
      {id === 'vance' && (
        <group>
          <mesh position={[0, 0.055, -0.018]} castShadow>
            <sphereGeometry args={[0.172, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
            <meshStandardMaterial color="#374151" roughness={0.72} />
          </mesh>
          {([-1, 1] as const).map((side) => (
            <mesh key={side} position={[side * 0.152, 0.035, 0.02]}>
              <boxGeometry args={[0.028, 0.075, 0.08]} />
              <meshStandardMaterial color="#cbd5e1" roughness={0.65} />
            </mesh>
          ))}
          <RoundedBox args={[0.21, 0.09, 0.13]} radius={0.03} smoothness={2} position={[0, -0.095, 0.09]}>
            <meshStandardMaterial color="#4b5563" roughness={0.82} />
          </RoundedBox>
          <mesh position={[0.064, -0.018, 0.154]}>
            <boxGeometry args={[0.052, 0.01, 0.01]} />
            <meshStandardMaterial color="#FCEE0A" emissive="#FCEE0A" emissiveIntensity={1.6} />
          </mesh>
        </group>
      )}

      {/* NYX: Male Harsh Face + Facial Cyberware */}
      {id === 'nyx' && (
        <group>
          <RoundedBox args={[0.22, 0.09, 0.14]} radius={0.025} smoothness={2} position={[0, -0.095, 0.085]}>
            <meshStandardMaterial color={style.skinHex} roughness={0.58} />
          </RoundedBox>
          <RoundedBox args={[0.24, 0.095, 0.27]} radius={0.035} smoothness={2} position={[0, 0.145, -0.02]} castShadow>
            <meshStandardMaterial color="#181822" roughness={0.68} />
          </RoundedBox>
          <RoundedBox
            args={[0.085, 0.115, 0.05]}
            radius={0.015}
            smoothness={2}
            position={[-0.105, -0.042, 0.125]}
            rotation={[0, -0.35, 0]}
          >
            <meshStandardMaterial color="#8c9cb5" metalness={0.92} roughness={0.2} />
          </RoundedBox>
          <mesh position={[-0.112, -0.028, 0.152]} rotation={[0, -0.35, -0.15]}>
            <boxGeometry args={[0.062, 0.012, 0.01]} />
            <meshStandardMaterial color="#00F0FF" emissive="#00F0FF" emissiveIntensity={2.6} />
          </mesh>
          <mesh position={[0.158, 0.032, 0.062]} rotation={[0, Math.PI / 2, 0]}>
            <cylinderGeometry args={[0.024, 0.024, 0.022, 10]} />
            <meshStandardMaterial color="#FF2A85" emissive="#FF2A85" emissiveIntensity={2.4} />
          </mesh>
          <mesh position={[-0.04, 0.092, 0.142]}>
            <boxGeometry args={[0.08, 0.018, 0.014]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.22} />
          </mesh>
        </group>
      )}

      {/* KAEL: Agile Merc Face */}
      {id === 'kael' && (
        <group>
          <mesh position={[0, 0.06, -0.015]} castShadow>
            <sphereGeometry args={[0.175, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
            <meshStandardMaterial color="#231720" roughness={0.7} />
          </mesh>
          <RoundedBox
            args={[0.18, 0.065, 0.12]}
            radius={0.025}
            smoothness={2}
            position={[0.02, 0.145, 0.08]}
            rotation={[0.2, 0.15, -0.1]}
          >
            <meshStandardMaterial color="#2c1c27" roughness={0.68} />
          </RoundedBox>
          <mesh position={[0.082, -0.028, 0.145]} rotation={[0, 0.25, -0.3]}>
            <boxGeometry args={[0.065, 0.01, 0.01]} />
            <meshStandardMaterial color="#FF003C" emissive="#FF003C" emissiveIntensity={1.8} />
          </mesh>
        </group>
      )}

      {/* SORA: Female Medic */}
      {id === 'sora' && (
        <group>
          <mesh position={[0, 0.052, -0.015]} castShadow>
            <sphereGeometry args={[0.164, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.6]} />
            <meshStandardMaterial color="#162633" roughness={0.55} />
          </mesh>
          {([-1, 1] as const).map((side) => (
            <RoundedBox
              key={side}
              args={[0.045, 0.15, 0.08]}
              radius={0.02}
              smoothness={2}
              position={[side * 0.14, -0.01, 0.04]}
            >
              <meshStandardMaterial color="#162633" roughness={0.55} />
            </RoundedBox>
          ))}
          <mesh position={[0, 0.1, -0.165]}>
            <torusGeometry args={[0.036, 0.012, 8, 16]} />
            <meshStandardMaterial color="#00FF9D" emissive="#00FF9D" emissiveIntensity={2.2} />
          </mesh>
          <mesh position={[0, 0.01, -0.22]} rotation={[0.35, 0, 0]} castShadow>
            <capsuleGeometry args={[0.048, 0.19, 8, 12]} />
            <meshStandardMaterial color="#162633" roughness={0.55} />
          </mesh>
          <mesh position={[0.125, 0.025, 0.095]} rotation={[0, 0.55, 0]}>
            <boxGeometry args={[0.042, 0.016, 0.01]} />
            <meshStandardMaterial color="#00FF9D" emissive="#00FF9D" emissiveIntensity={2.2} />
          </mesh>
        </group>
      )}
    </group>
  );
}

function CombatMaxTacHelmet({
  style,
  helmetTex,
}: {
  style: OperativeStyle;
  helmetTex: THREE.CanvasTexture;
}) {
  return (
    <group>
      <mesh castShadow>
        <sphereGeometry args={[0.185, 18, 18]} />
        <meshStandardMaterial
          map={helmetTex}
          metalness={style.metalness + 0.12}
          roughness={0.22}
        />
      </mesh>
      <RoundedBox args={[0.055, 0.06, 0.25]} radius={0.02} smoothness={2} position={[0, 0.145, -0.02]}>
        <meshStandardMaterial color={style.accentHex} emissive={style.accentHex} emissiveIntensity={1.6} />
      </RoundedBox>
      {([-1, 1] as const).map((side) => (
        <mesh key={side} position={[side * 0.185, -0.01, -0.01]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.045, 0.045, 0.04, 12]} />
          <meshStandardMaterial color="#192233" metalness={0.85} roughness={0.25} />
        </mesh>
      ))}
      <RoundedBox args={[0.24, 0.145, 0.11]} radius={0.035} smoothness={3} position={[0, -0.01, 0.12]}>
        <meshStandardMaterial color="#070c15" metalness={0.95} roughness={0.08} />
      </RoundedBox>
      {[
        [-0.068, 0.026],
        [0.068, 0.026],
        [-0.046, -0.028],
        [0.046, -0.028],
      ].map(([lx, ly], idx) => (
        <mesh key={idx} position={[lx, ly, 0.178]}>
          <sphereGeometry args={[0.026, 10, 10]} />
          <meshStandardMaterial
            color={style.visorHex}
            emissive={style.visorHex}
            emissiveIntensity={3.2}
          />
        </mesh>
      ))}
    </group>
  );
}

export function ProceduralMaxTacAgent({
  id,
  onSelect,
  forceHelmets = false,
}: {
  id: AgentId;
  onSelect: (id: AgentId) => void;
  forceHelmets?: boolean;
}) {
  const agent = usePrecinctStore((s) => s.agents[id]);
  const selectedAgentId = usePrecinctStore((s) => s.selectedAgentId);
  const activeIncident = usePrecinctStore((s) => s.activeIncident);
  const isSelected = selectedAgentId === id;
  const style = OPERATIVE_STYLES[id];

  // HQ Idle Mode (unmasked + weapons holstered/folded) vs Combat Ready Mode (helmets ON + weapons drawn/two-handed/extended)
  const isEmergencyStage = Boolean(
    activeIncident &&
      ['LOCAL_OVERWHELMED', 'MAXTAC_AUTHORIZED', 'AV_IN_TRANSIT', 'FIELD_ENGAGEMENT'].includes(
        activeIncident.stage,
      ),
  );
  const isCombatReady = forceHelmets || isEmergencyStage || agent.cyberpsychosisAlert;

  const rootRef = useRef<THREE.Group | null>(null);
  const bodyRef = useRef<THREE.Group | null>(null);
  const upperBodyRef = useRef<THREE.Group | null>(null);
  const leftLegRef = useRef<THREE.Group | null>(null);
  const rightLegRef = useRef<THREE.Group | null>(null);
  const leftArmRef = useRef<THREE.Group | null>(null);
  const rightArmRef = useRef<THREE.Group | null>(null);
  const headRef = useRef<THREE.Group | null>(null);
  const leftEyeRef = useRef<THREE.Group | null>(null);
  const rightEyeRef = useRef<THREE.Group | null>(null);
  const nyxHoloRef = useRef<THREE.Group | null>(null);
  const ringRef = useRef<THREE.Mesh | null>(null);

  const smoothPos = useRef(
    new THREE.Vector3(
      ...gridToWorld(kinematicsEngine.agents[id].gridX, kinematicsEngine.agents[id].gridY),
    ),
  );
  const smoothYaw = useRef(0);
  const walkBlend = useRef(0);
  const [bubbleText, setBubbleText] = useState<string>('');
  const lastBubbleRef = useRef<string>('');

  const textures = useMemo(() => {
    const armorTex = createOperativeArmorTexture(style.armorHex, style.coatHex, style.accentHex);
    const coatTex = createOperativeArmorTexture(style.coatHex, style.pantsHex, style.accentHex);
    const armTex = createBrushedMetalTexture(style.armHex);
    const helmetTex = createOperativeArmorTexture(style.helmetHex, style.armorHex, style.accentHex);
    return { armorTex, coatTex, armTex, helmetTex };
  }, [style]);

  useEffect(() => {
    return () => {
      textures.armorTex.dispose();
      textures.coatTex.dispose();
      textures.armTex.dispose();
      textures.helmetTex.dispose();
    };
  }, [textures]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.08);
    const k = kinematicsEngine.agents[id];
    const nowMs = performance.now();

    const activeBubble = k.bubbleText && nowMs <= k.bubbleExpiresAt ? k.bubbleText : '';
    if (activeBubble !== lastBubbleRef.current) {
      lastBubbleRef.current = activeBubble;
      setBubbleText(activeBubble);
    }

    const [tx, , tz] = gridToWorld(k.gridX, k.gridY);
    const posT = 1 - Math.exp(-10 * dt);
    smoothPos.current.x = THREE.MathUtils.lerp(smoothPos.current.x, tx, posT);
    smoothPos.current.z = THREE.MathUtils.lerp(smoothPos.current.z, tz, posT);

    if (rootRef.current) {
      const avAlt = kinematicsEngine.av.hangarAltitude;
      const isBoarded = k.boardingPhase === 'BOARDED';
      const isEntering = k.boardingPhase === 'ENTERING';
      // Step cleanly onto elevated Manticore AV cabin deck (y = 0.42) & ride up with AV liftoff
      const deckY = isBoarded
        ? 0.42 + avAlt * 6.2
        : isEntering
          ? 0.24
          : 0;
      rootRef.current.position.set(smoothPos.current.x, deckY, smoothPos.current.z);
      // Hide operatives once the AV has lifted off out of the Penthouse Hangar
      rootRef.current.visible = !(
        isBoarded &&
        (kinematicsEngine.av.state === 'IN_TRANSIT' ||
          kinematicsEngine.av.state === 'ON_STATION' ||
          avAlt > 0.72)
      );
    }

    if (k.isMoving && (Math.abs(k.facingX) > 0.01 || Math.abs(k.facingY) > 0.01)) {
      const targetYaw = Math.atan2(k.facingX, k.facingY);
      smoothYaw.current = lerpAngle(smoothYaw.current, targetYaw, 1 - Math.exp(-9 * dt));
    }

    walkBlend.current = THREE.MathUtils.lerp(
      walkBlend.current,
      k.isMoving ? 1 : 0,
      1 - Math.exp(-10 * dt),
    );
    const wb = walkBlend.current;
    const t = clock.getElapsedTime();
    const rotT = 1 - Math.exp(-9 * dt);

    if (bodyRef.current) {
      bodyRef.current.rotation.y = smoothYaw.current;
      // Distinct tactical crouch dip when Vance/Kael are in Combat Ready stance
      const combatDip = isCombatReady && (id === 'vance' || id === 'kael') ? -0.04 : 0;
      const walkBob = (1 - Math.cos(k.walkPhase * 2.8)) * (isCombatReady ? 0.016 : 0.025) * wb;
      const breath = Math.sin(t * 2.2 + style.blinkOffset) * 0.011 * (1 - wb);
      bodyRef.current.position.y = combatDip + walkBob + breath;
    }

    // Distinct torso posture per role & mode (Vance tactical bladed lean, Kael agile crouch, Nyx heavy posture)
    if (upperBodyRef.current) {
      const targetPitch = isCombatReady
        ? id === 'vance'
          ? 0.09
          : id === 'kael'
            ? 0.14
            : 0.04
        : 0.0;
      const targetTwist = isCombatReady && id === 'vance' ? -0.16 : 0;
      upperBodyRef.current.rotation.x = THREE.MathUtils.lerp(
        upperBodyRef.current.rotation.x,
        targetPitch,
        rotT,
      );
      upperBodyRef.current.rotation.y = THREE.MathUtils.lerp(
        upperBodyRef.current.rotation.y,
        targetTwist,
        rotT,
      );
    }

    // Leg stride (tighter controlled tactical stride for Vance in Combat Ready, brisk agile stride for Kael)
    const strideMult =
      isCombatReady && id === 'vance'
        ? 0.42
        : id === 'kael'
          ? 0.62
          : id === 'nyx'
            ? 0.46
            : 0.52;
    const swing = Math.sin(k.walkPhase * 1.45) * wb;
    if (leftLegRef.current) leftLegRef.current.rotation.x = swing * strideMult;
    if (rightLegRef.current) rightLegRef.current.rotation.x = -swing * strideMult;

    // Role-specific Arm Stances: HQ Idle (relaxed/holstered) vs Combat Ready (two-handed / extended blades)
    if (leftArmRef.current && rightArmRef.current) {
      let lRx = -swing * 0.44;
      let lRy = 0;
      let lRz = 0;
      let rRx = swing * 0.44;
      let rRy = 0;
      let rRz = 0;

      if (isCombatReady) {
        if (id === 'vance') {
          // Exact 3D IK alignment: Right hand grips pistol handle, Left hand grips forward barrel (menyamping across chest)
          const swayY = Math.sin(t * 2.2) * 0.012 + swing * 0.015;
          TEMP_DIR.set(
            VANCE_READY_GRIP.x - VANCE_R_SHOULDER.x,
            VANCE_READY_GRIP.y + swayY - VANCE_R_SHOULDER.y,
            VANCE_READY_GRIP.z - VANCE_R_SHOULDER.z,
          ).normalize();
          TEMP_QUAT.setFromUnitVectors(DOWN_VEC, TEMP_DIR);
          rightArmRef.current.quaternion.slerp(TEMP_QUAT, rotT);

          TEMP_DIR.set(
            VANCE_READY_BARREL.x - VANCE_L_SHOULDER.x,
            VANCE_READY_BARREL.y + swayY - VANCE_L_SHOULDER.y,
            VANCE_READY_BARREL.z - VANCE_L_SHOULDER.z,
          ).normalize();
          TEMP_QUAT.setFromUnitVectors(DOWN_VEC, TEMP_DIR);
          leftArmRef.current.quaternion.slerp(TEMP_QUAT, rotT);
          // Skip Euler override below for Vance combat ready
          lRx = Number.NaN;
        } else if (id === 'kael') {
          // Agile predator Mantis Blade steady guard stance — vertical razor blades pointing up-forward
          const prowl = Math.sin(t * 2.8) * 0.05 + swing * 0.2;
          lRx = -1.04 + prowl;
          lRy = 0.16;
          lRz = 0.14;
          rRx = -0.96 - prowl;
          rRy = -0.16;
          rRz = -0.14;
        } else if (id === 'nyx') {
          // Heavy right arm aiming Smart-SMG + massive left arm projecting Breach Holo-Deck
          rRx = -1.16 + Math.sin(t * 2.0) * 0.03 + swing * 0.08;
          rRy = -0.12;
          lRx = -0.96 + Math.sin(t * 2.5) * 0.04;
          lRy = 0.42;
        } else {
          // Sora: Right arm aiming Sedative Pistol + Left arm projecting active Bio-Scanner
          rRx = -1.08 + Math.sin(t * 2.1) * 0.025 + swing * 0.08;
          rRy = -0.1;
          lRx = -0.78 + Math.sin(t * 2.4) * 0.04;
          lRy = 0.26;
        }
      } else {
        // Calm HQ Idle Mode — weapons holstered/folded, relaxed human posture & natural walk swing
        if (id === 'nyx') {
          lRx = THREE.MathUtils.lerp(-0.52 + Math.sin(t * 2.1) * 0.04, -swing * 0.36, wb);
          lRy = THREE.MathUtils.lerp(0.28, 0, wb);
          rRx = THREE.MathUtils.lerp(-0.08 + Math.cos(t * 2.0) * 0.03, swing * 0.38, wb);
        } else if (id === 'kael') {
          lRx = THREE.MathUtils.lerp(-0.12 + Math.sin(t * 2.2) * 0.04, -swing * 0.5, wb);
          rRx = THREE.MathUtils.lerp(-0.12 + Math.cos(t * 2.2) * 0.04, swing * 0.5, wb);
          lRz = 0.08;
          rRz = -0.08;
        } else {
          lRx = THREE.MathUtils.lerp(-0.08 + Math.sin(t * 1.9) * 0.03, -swing * 0.42, wb);
          rRx = THREE.MathUtils.lerp(-0.1 + Math.cos(t * 2.0) * 0.03, swing * 0.42, wb);
        }
      }

      if (!Number.isNaN(lRx)) {
        leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, lRx, rotT);
        leftArmRef.current.rotation.y = THREE.MathUtils.lerp(leftArmRef.current.rotation.y, lRy, rotT);
        leftArmRef.current.rotation.z = THREE.MathUtils.lerp(leftArmRef.current.rotation.z, lRz, rotT);
        rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, rRx, rotT);
        rightArmRef.current.rotation.y = THREE.MathUtils.lerp(rightArmRef.current.rotation.y, rRy, rotT);
        rightArmRef.current.rotation.z = THREE.MathUtils.lerp(rightArmRef.current.rotation.z, rRz, rotT);
      }
    }

    if (nyxHoloRef.current) {
      nyxHoloRef.current.rotation.z = t * 1.4;
    }

    if (headRef.current) {
      const glitch =
        agent.chromeLoad >= 80 && Math.sin(t * 26) > 0.85 ? (Math.random() - 0.5) * 0.22 : 0;
      const headScan = isCombatReady
        ? id === 'vance'
          ? 0.14
          : Math.sin(t * 1.6 + style.blinkOffset) * 0.12
        : Math.sin(t * 0.95 + style.blinkOffset) * 0.2;
      headRef.current.rotation.y = headScan + glitch;
    }

    const blinkCycle = (t + style.blinkOffset) % 4.2;
    const blinkScaleY = blinkCycle > 4.05 ? 0.12 : 1;
    if (leftEyeRef.current) leftEyeRef.current.scale.y = blinkScaleY;
    if (rightEyeRef.current) rightEyeRef.current.scale.y = blinkScaleY;

    if (ringRef.current) {
      const pulse = 1 + Math.sin(t * 4.5) * 0.07;
      ringRef.current.scale.set(pulse, pulse, 1);
    }
  });

  const ringColor = isSelected
    ? '#FCEE0A'
    : agent.chromeLoad >= 75
      ? '#FF003C'
      : style.accentHex;

  return (
    <group
      ref={rootRef}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(id);
      }}
    >
      {/* Ground Tactical Status Ring */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
        <ringGeometry args={[0.38, isSelected ? 0.54 : 0.46, 28]} />
        <meshBasicMaterial
          color={ringColor}
          transparent
          opacity={isSelected ? 0.95 : 0.62}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Distinct Proportioned & Textured MaxTac Body */}
      <group ref={bodyRef} scale={[style.widthScale, style.heightScale, style.depthScale]}>
        {/* Articulated Armored Legs */}
        {[
          { ref: leftLegRef, x: -0.115 },
          { ref: rightLegRef, x: 0.115 },
        ].map(({ ref, x }, idx) => (
          <group key={idx} ref={ref} position={[x, 0.48, 0]}>
            <mesh position={[0, -0.14, 0]} castShadow>
              <capsuleGeometry args={[0.074, 0.18, 8, 12]} />
              <meshStandardMaterial color={style.pantsHex} roughness={0.55} metalness={0.3} />
            </mesh>
            <RoundedBox
              args={[id === 'nyx' ? 0.15 : 0.13, 0.24, 0.15]}
              radius={0.03}
              smoothness={3}
              position={[0, -0.32, 0.01]}
              castShadow
            >
              <meshStandardMaterial
                map={textures.armorTex}
                metalness={style.metalness}
                roughness={0.35}
              />
            </RoundedBox>
            <RoundedBox args={[0.14, 0.11, 0.22]} radius={0.03} smoothness={3} position={[0, -0.43, 0.035]} castShadow>
              <meshStandardMaterial color="#121826" metalness={0.65} roughness={0.35} />
            </RoundedBox>
            <mesh position={[0, -0.42, 0.146]}>
              <boxGeometry args={[0.11, 0.026, 0.015]} />
              <meshStandardMaterial
                color={style.accentHex}
                emissive={style.accentHex}
                emissiveIntensity={2.0}
              />
            </mesh>
          </group>
        ))}

        {/* Upper Body Pivot Group (for tactical crouch/blade twist) */}
        <group ref={upperBodyRef}>
          {/* Tactical Belt & Holsters */}
          <RoundedBox args={[0.42, 0.09, 0.28]} radius={0.03} smoothness={3} position={[0, 0.54, 0]} castShadow>
            <meshStandardMaterial color="#141a28" metalness={0.6} roughness={0.4} />
          </RoundedBox>
          <mesh position={[0, 0.54, 0.145]}>
            <boxGeometry args={[0.08, 0.05, 0.02]} />
            <meshStandardMaterial color={style.accentHex} emissive={style.accentHex} emissiveIntensity={2.0} />
          </mesh>

          {/* SORA HQ IDLE HOLSTERS: Sedative Pistol on Right Hip + Bio-Scanner on Left Belt */}
          {id === 'sora' && !isCombatReady && (
            <>
              <group position={[0.24, 0.48, 0.02]} rotation={[1.38, 0.15, 0]}>
                <SoraSedativePistol scale={0.92} />
              </group>
              <group position={[-0.24, 0.53, 0.04]} rotation={[0, 0, Math.PI / 2]}>
                <SoraBioScanner active={false} />
              </group>
            </>
          )}

          {/* Sculpted Textured MaxTac Torso */}
          <RoundedBox
            args={[id === 'sora' ? 0.39 : 0.44, 0.52, id === 'nyx' ? 0.32 : 0.27]}
            radius={0.08}
            smoothness={4}
            position={[0, 0.83, 0]}
            castShadow
          >
            <meshStandardMaterial
              map={textures.coatTex}
              metalness={style.metalness * 0.8}
              roughness={0.42}
            />
          </RoundedBox>

          {/* Front Ballistic Chest Rig */}
          <RoundedBox
            args={[
              id === 'nyx' ? 0.39 : id === 'kael' ? 0.31 : 0.34,
              id === 'nyx' ? 0.38 : 0.33,
              id === 'nyx' ? 0.15 : 0.1,
            ]}
            radius={0.035}
            smoothness={3}
            position={[0, 0.87, 0.13]}
            castShadow
          >
            <meshStandardMaterial
              map={textures.armorTex}
              metalness={style.metalness + 0.12}
              roughness={0.3}
            />
          </RoundedBox>
          <mesh position={[0, 0.93, id === 'nyx' ? 0.21 : 0.19]}>
            <boxGeometry args={[0.18, 0.04, 0.02]} />
            <meshStandardMaterial
              color={style.accentHex}
              emissive={style.accentHex}
              emissiveIntensity={2.5}
            />
          </mesh>

          {/* Armored Tactical Collar */}
          <mesh position={[0, 1.1, -0.03]} castShadow>
            <cylinderGeometry args={[0.2, 0.22, 0.11, 14, 1, true, Math.PI * 0.25, Math.PI * 1.5]} />
            <meshStandardMaterial
              map={textures.armorTex}
              metalness={0.75}
              roughness={0.3}
              side={THREE.DoubleSide}
            />
          </mesh>

          {/* Scaled Shoulder Pauldrons */}
          {([-1, 1] as const).map((side) => (
            <group
              key={side}
              position={[side * 0.28, 1.02, 0]}
              rotation={[0, 0, side * -0.24]}
              scale={style.shoulderScale}
            >
              <RoundedBox args={[0.16, 0.17, 0.24]} radius={0.04} smoothness={3} castShadow>
                <meshStandardMaterial
                  map={textures.armorTex}
                  metalness={style.metalness + 0.15}
                  roughness={0.28}
                />
              </RoundedBox>
              <mesh position={[side * 0.078, 0.02, 0]}>
                <boxGeometry args={[0.02, 0.09, 0.16]} />
                <meshStandardMaterial
                  color={style.accentHex}
                  emissive={style.accentHex}
                  emissiveIntensity={2.2}
                />
              </mesh>
            </group>
          ))}

          {/* VANCE COMBAT READY (MENYAMPING): Rifle locked across chest touching Right Hand (handle) & Left Hand (barrel) */}
          {id === 'vance' && isCombatReady && (
            <group position={[0.16, 0.81, 0.22]} rotation={[-0.11, -1.34, 0]}>
              <VanceBullpupRifle scale={1.0} showLaser={false} />
            </group>
          )}

          {/* Left Arm */}
          <group ref={leftArmRef} position={[-0.31, 0.96, 0]}>
            <mesh position={[0, -0.14, 0]} castShadow>
              <capsuleGeometry args={[id === 'nyx' ? 0.068 : 0.056, 0.18, 8, 10]} />
              <meshStandardMaterial map={textures.armTex} metalness={0.78} roughness={0.28} />
            </mesh>
            <RoundedBox
              args={[id === 'nyx' ? 0.13 : 0.105, 0.18, 0.12]}
              radius={0.03}
              smoothness={3}
              position={[0, -0.29, 0.01]}
              castShadow
            >
              <meshStandardMaterial map={textures.armorTex} metalness={style.metalness + 0.1} roughness={0.3} />
            </RoundedBox>

            {/* KAEL LEFT FOREARM MANTIS BLADE (Folded above wrist in HQ Idle <-> Extended straight along arm in Combat) */}
            {id === 'kael' && <KaelMantisBlade side={-1} deployed={isCombatReady} />}

            {/* NYX LEFT FOREARM HOLO-DECK (Compact check in HQ Idle, Full Breach Ring in Combat) */}
            {id === 'nyx' && (
              <group position={[0, -0.26, 0.16]} rotation={[-0.35, 0, 0]}>
                <mesh>
                  <planeGeometry args={[isCombatReady ? 0.28 : 0.2, isCombatReady ? 0.18 : 0.12]} />
                  <meshStandardMaterial
                    color="#00F0FF"
                    emissive="#00F0FF"
                    emissiveIntensity={isCombatReady ? 2.6 : 1.7}
                    transparent
                    opacity={0.82}
                    side={THREE.DoubleSide}
                  />
                </mesh>
                <group ref={nyxHoloRef} position={[0, 0.02, 0.025]}>
                  <mesh>
                    <ringGeometry args={[0.045, 0.068, 6]} />
                    <meshStandardMaterial
                      color="#FF2A85"
                      emissive="#FF2A85"
                      emissiveIntensity={2.6}
                      transparent
                      opacity={0.92}
                      side={THREE.DoubleSide}
                    />
                  </mesh>
                </group>
              </group>
            )}

            {/* SORA LEFT HAND ACTIVE BIO-SCANNER IN COMBAT */}
            {id === 'sora' && isCombatReady && (
              <group position={[0, -0.37, 0.06]} rotation={[1.45, 0, 0]}>
                <SoraBioScanner active />
              </group>
            )}
          </group>

          {/* Right Arm */}
          <group ref={rightArmRef} position={[0.31, 0.96, 0]}>
            <mesh position={[0, -0.14, 0]} castShadow>
              <capsuleGeometry args={[id === 'nyx' ? 0.068 : 0.056, 0.18, 8, 10]} />
              <meshStandardMaterial map={textures.armTex} metalness={0.78} roughness={0.28} />
            </mesh>
            <RoundedBox
              args={[id === 'nyx' ? 0.13 : 0.105, 0.18, 0.12]}
              radius={0.03}
              smoothness={3}
              position={[0, -0.29, 0.01]}
              castShadow
            >
              <meshStandardMaterial map={textures.armorTex} metalness={style.metalness + 0.1} roughness={0.3} />
            </RoundedBox>

            {/* KAEL RIGHT FOREARM MANTIS BLADE */}
            {id === 'kael' && <KaelMantisBlade side={1} deployed={isCombatReady} />}

            {/* NYX RIGHT HAND SMART-SMG IN COMBAT */}
            {id === 'nyx' && isCombatReady && (
              <group position={[0.02, -0.38, 0.08]} rotation={[1.52, 0, 0]}>
                <NyxSmartSmg scale={0.98} />
              </group>
            )}

            {/* SORA RIGHT HAND SEDATIVE PISTOL IN COMBAT */}
            {id === 'sora' && isCombatReady && (
              <group position={[0, -0.37, 0.06]} rotation={[1.5, 0, 0]}>
                <SoraSedativePistol scale={1.0} />
              </group>
            )}
          </group>

          {/* Back Rig + HQ Idle Back Holsters */}
          {id === 'sora' ? (
            <group position={[0, 0.87, -0.2]}>
              <RoundedBox args={[0.26, 0.34, 0.14]} radius={0.035} smoothness={3} castShadow>
                <meshStandardMaterial map={textures.armorTex} metalness={0.45} roughness={0.3} />
              </RoundedBox>
              <mesh position={[0, 0.02, -0.076]}>
                <boxGeometry args={[0.13, 0.04, 0.02]} />
                <meshStandardMaterial color="#00FF9D" emissive="#00FF9D" emissiveIntensity={2.6} />
              </mesh>
              <mesh position={[0, 0.02, -0.076]}>
                <boxGeometry args={[0.04, 0.13, 0.02]} />
                <meshStandardMaterial color="#00FF9D" emissive="#00FF9D" emissiveIntensity={2.6} />
              </mesh>
            </group>
          ) : (
            <group position={[0, 0.88, -0.18]}>
              <RoundedBox
                args={[id === 'nyx' ? 0.28 : 0.21, id === 'nyx' ? 0.36 : 0.28, id === 'nyx' ? 0.14 : 0.09]}
                radius={0.03}
                smoothness={3}
                castShadow
              >
                <meshStandardMaterial map={textures.armTex} color="#28344a" metalness={0.8} roughness={0.3} />
              </RoundedBox>
              <mesh position={[0, 0.02, id === 'nyx' ? -0.076 : -0.05]}>
                <boxGeometry args={[0.035, 0.2, 0.015]} />
                <meshStandardMaterial color={style.accentHex} emissive={style.accentHex} emissiveIntensity={2.2} />
              </mesh>
            </group>
          )}

          {/* VANCE HQ IDLE: Bullpup Rifle Holstered Diagonally Across Back */}
          {id === 'vance' && !isCombatReady && (
            <group position={[0.03, 0.89, -0.27]} rotation={[1.55, 0.62, 1.55]}>
              <VanceBullpupRifle scale={0.96} showLaser={false} />
            </group>
          )}

          {/* NYX HQ IDLE: Smart-SMG Holstered Diagonally Across Heavy Back Rig */}
          {id === 'nyx' && !isCombatReady && (
            <group position={[-0.02, 0.89, -0.3]} rotation={[1.55, -0.58, 1.55]}>
              <NyxSmartSmg scale={0.95} />
            </group>
          )}

          {/* Head */}
          <group ref={headRef} position={[0, 1.31, 0]}>
            {isCombatReady ? (
              <CombatMaxTacHelmet style={style} helmetTex={textures.helmetTex} />
            ) : (
              <UnmaskedHead
                id={id}
                style={style}
                leftEyeRef={leftEyeRef}
                rightEyeRef={rightEyeRef}
              />
            )}
          </group>
        </group>
      </group>

      {/* Decoupled Floating Callsign & Speech Bubble */}
      <Html
        position={[0, 1.85 * style.heightScale + 0.12, 0]}
        center
        zIndexRange={[5, 0]}
        style={{ pointerEvents: 'none', userSelect: 'none' }}
      >
        <div className="flex flex-col items-center gap-1 whitespace-nowrap">
          {bubbleText && (
            <div
              className="cyber-clip-sm max-w-[230px] truncate border bg-[#070B16]/94 px-2.5 py-1 text-[10px] font-medium text-[#F2F7FF] shadow-[0_6px_20px_rgba(0,0,0,0.9)]"
              style={{
                borderColor: style.accentHex,
                borderLeftWidth: '3px',
              }}
            >
              {bubbleText}
            </div>
          )}
          <div
            className="cyber-clip-sm border bg-[#070B16]/92 px-2 py-0.5 text-[9px] font-bold tracking-widest shadow-md"
            style={{
              borderColor: isSelected ? '#FCEE0A' : `${style.accentHex}88`,
              color: isSelected ? '#FCEE0A' : style.accentHex,
            }}
          >
            {agent.name.toUpperCase()} // {agent.callsign}
          </div>
        </div>
      </Html>
    </group>
  );
}
