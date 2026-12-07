import { useEffect, useMemo, useRef, useState } from 'react';
import { OrbitControls, RoundedBox, Text } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { AV_CENTER_GRID, HQ_COLS, HQ_ROWS } from '../engine/hqMap';
import { kinematicsEngine } from '../engine/kinematics';
import type { AgentId } from '../types/simulation';
import { ProceduralMaxTacAgent, gridToWorld } from './ProceduralMaxTacAgent';
import { ProceduralMaxTacAv } from './ProceduralMaxTacAv';
import {
  createArmoryGrateTexture,
  createBrushedMetalTexture,
  createCyberDeckFloorTexture,
  createCyberWallPanelTexture,
  createHangarConcreteTexture,
  createHazardStripeTexture,
  createLoungeCarpetTexture,
  createMedbayTileTexture,
  createSoftCloudTexture,
  createTowerFacadeTexture,
} from './textures';

const AGENT_IDS: AgentId[] = ['vance', 'nyx', 'kael', 'sora'];

function KinematicsTicker() {
  useFrame((_, delta) => {
    kinematicsEngine.step(delta, performance.now());
  });
  return null;
}

/**
 * Suspended Cyberpunk Linear LED Light Fixture (twin wires + matte steel bar + colored neon diffuser).
 */
function CyberLinearLight({
  position,
  length = 2.8,
  color = '#00F0FF',
  rotationY = 0,
}: {
  position: [number, number, number];
  length?: number;
  color?: string;
  rotationY?: number;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[-length * 0.36, 0.42, 0]}>
        <boxGeometry args={[0.02, 0.84, 0.02]} />
        <meshStandardMaterial color="#1b2436" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh position={[length * 0.36, 0.42, 0]}>
        <boxGeometry args={[0.02, 0.84, 0.02]} />
        <meshStandardMaterial color="#1b2436" metalness={0.8} roughness={0.3} />
      </mesh>
      <RoundedBox args={[length, 0.08, 0.16]} radius={0.02} smoothness={2} castShadow>
        <meshStandardMaterial color="#192234" metalness={0.85} roughness={0.28} />
      </RoundedBox>
      <mesh position={[0, -0.045, 0]}>
        <boxGeometry args={[length - 0.1, 0.022, 0.09]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={2.6} />
      </mesh>
    </group>
  );
}

/**
 * Architectural Doorway Portal with steel jambs, overhead transom lintel, glowing accent bar,
 * and crisp overhead <Text> room plaque (matching virtual-office architectural craft).
 */
function CyberDoorwayPortal({
  position,
  span = 2.0,
  rotationY = 0,
  label,
  color,
}: {
  position: [number, number, number];
  span?: number;
  rotationY?: number;
  label: string;
  color: string;
}) {
  const height = 2.6;
  const lintelY = 2.45;
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Left & Right Steel Jamb Pillars */}
      <mesh position={[-span / 2 + 0.06, height / 2, 0]} castShadow>
        <boxGeometry args={[0.12, height, 0.24]} />
        <meshStandardMaterial color="#212d44" metalness={0.82} roughness={0.3} />
      </mesh>
      <mesh position={[span / 2 - 0.06, height / 2, 0]} castShadow>
        <boxGeometry args={[0.12, height, 0.24]} />
        <meshStandardMaterial color="#212d44" metalness={0.82} roughness={0.3} />
      </mesh>
      {/* Overhead Transom Lintel */}
      <RoundedBox
        args={[span, 0.32, 0.24]}
        radius={0.03}
        smoothness={2}
        position={[0, lintelY, 0]}
        castShadow
      >
        <meshStandardMaterial color="#141c2e" metalness={0.8} roughness={0.32} />
      </RoundedBox>
      {/* Glowing Neon Accent Under-Bar */}
      <mesh position={[0, lintelY - 0.15, 0.125]}>
        <boxGeometry args={[span - 0.2, 0.035, 0.02]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={2.5} />
      </mesh>
      {/* Crisp Overhead Room Plaque Text */}
      <Text
        position={[0, lintelY + 0.02, 0.132]}
        fontSize={0.14}
        letterSpacing={0.08}
        anchorX="center"
        anchorY="middle"
        color="#f8fafc"
      >
        {label}
      </Text>
      {/* Flush Glowing Floor Threshold Strip */}
      <mesh position={[0, 0.018, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[span - 0.18, 0.08]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.6} />
      </mesh>
    </group>
  );
}

/**
 * Framed Cyberpunk Glass Partition Wall with Steel Mullions & Neon Top Rail.
 */
function FramedGlassWall({
  position,
  length,
  rotationY = 0,
  accent,
}: {
  position: [number, number, number];
  length: number;
  rotationY?: number;
  accent: string;
}) {
  const height = 2.4;
  const mullionCount = Math.max(2, Math.round(length / 1.4));
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Base Steel Kickplate */}
      <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
        <boxGeometry args={[length, 0.44, 0.14]} />
        <meshStandardMaterial color="#1b2538" metalness={0.82} roughness={0.32} />
      </mesh>
      {/* Tinted Translucent Glass Pane */}
      <mesh position={[0, 1.32, 0]}>
        <boxGeometry args={[length - 0.08, 1.78, 0.05]} />
        <meshStandardMaterial
          color={accent}
          emissive={accent}
          emissiveIntensity={0.22}
          transparent
          opacity={0.18}
          roughness={0.12}
          metalness={0.6}
        />
      </mesh>
      {/* Top Steel Header + Neon Strip */}
      <mesh position={[0, height - 0.06, 0]} castShadow>
        <boxGeometry args={[length, 0.12, 0.14]} />
        <meshStandardMaterial color="#1d283d" metalness={0.85} roughness={0.28} />
      </mesh>
      <mesh position={[0, height + 0.01, 0]}>
        <boxGeometry args={[length, 0.04, 0.06]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={2.2} />
      </mesh>
      {/* Vertical Architectural Steel Mullions */}
      {Array.from({ length: mullionCount + 1 }, (_, i) => {
        const x = -length / 2 + (i * length) / mullionCount;
        return (
          <mesh key={i} position={[x, height / 2, 0]} castShadow>
            <boxGeometry args={[0.07, height, 0.15]} />
            <meshStandardMaterial color="#25334d" metalness={0.85} roughness={0.28} />
          </mesh>
        );
      })}
    </group>
  );
}

/**
 * Ribbed Cyberpunk Acoustic / Conduit Wall Slats with glowing vertical neon channel.
 */
function CyberWallSlats({
  position,
  rotationY = 0,
  width = 2.6,
  height = 2.2,
  accent = '#00F0FF',
}: {
  position: [number, number, number];
  rotationY?: number;
  width?: number;
  height?: number;
  accent?: string;
}) {
  const count = Math.floor(width / 0.22);
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, height / 2, -0.02]}>
        <boxGeometry args={[width, height, 0.03]} />
        <meshStandardMaterial color="#0e1422" roughness={0.6} />
      </mesh>
      {Array.from({ length: count }, (_, i) => {
        const x = -width / 2 + 0.12 + i * 0.22;
        const isNeon = i === Math.floor(count / 2);
        return (
          <mesh key={i} position={[x, height / 2, 0.02]} castShadow>
            <boxGeometry args={[0.09, height - 0.12, 0.06]} />
            {isNeon ? (
              <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={2.2} />
            ) : (
              <meshStandardMaterial color="#24314a" metalness={0.75} roughness={0.35} />
            )}
          </mesh>
        );
      })}
    </group>
  );
}

/**
 * Holotable Centerpiece + Dual Curved Dispatch Consoles & Chairs.
 */
function HolotableDeckInterior() {
  const holoRef = useRef<THREE.Group | null>(null);
  const ringOuterRef = useRef<THREE.Mesh | null>(null);
  const ringInnerRef = useRef<THREE.Mesh | null>(null);
  const [hx, , hz] = gridToWorld(11.5, 3.5);
  const [desk1X, , desk1Z] = gridToWorld(9.4, 1.3);
  const [desk2X, , desk2Z] = gridToWorld(13.8, 1.3);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (holoRef.current) {
      holoRef.current.rotation.y = t * 0.45;
      holoRef.current.position.y = 1.24 + Math.sin(t * 2.2) * 0.045;
    }
    if (ringOuterRef.current) ringOuterRef.current.rotation.z = -t * 0.65;
    if (ringInnerRef.current) ringInnerRef.current.rotation.z = t * 0.95;
  });

  return (
    <group>
      {/* Central Octagonal Armored Holotable */}
      <group position={[hx, 0, hz]}>
        <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.08, 1.32, 0.72, 8]} />
          <meshStandardMaterial color="#1b2840" metalness={0.82} roughness={0.28} />
        </mesh>
        <mesh position={[0, 0.73, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.78, 1.0, 8]} />
          <meshStandardMaterial
            color="#00F0FF"
            emissive="#00F0FF"
            emissiveIntensity={2.6}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.34, 1.46, 8]} />
          <meshStandardMaterial
            color="#FCEE0A"
            emissive="#FCEE0A"
            emissiveIntensity={1.6}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh position={[0, 1.22, 0]}>
          <cylinderGeometry args={[1.2, 0.68, 0.95, 16, 1, true]} />
          <meshBasicMaterial
            color="#00F0FF"
            transparent
            opacity={0.12}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
        <mesh ref={ringOuterRef} position={[0, 1.32, 0]} rotation={[Math.PI / 2.2, 0.2, 0]}>
          <torusGeometry args={[0.95, 0.018, 8, 36]} />
          <meshBasicMaterial color="#FCEE0A" transparent opacity={0.85} />
        </mesh>
        <mesh ref={ringInnerRef} position={[0, 1.42, 0]} rotation={[Math.PI / 1.9, -0.25, 0]}>
          <torusGeometry args={[0.68, 0.014, 8, 32]} />
          <meshBasicMaterial color="#FF2A85" transparent opacity={0.78} />
        </mesh>

        <group ref={holoRef} position={[0, 1.24, 0]}>
          {[
            { p: [0, 0.3, 0], s: [0.24, 0.6, 0.24], c: '#00F0FF' },
            { p: [-0.38, 0.2, 0.22], s: [0.18, 0.4, 0.18], c: '#FF2A85' },
            { p: [0.36, 0.24, -0.18], s: [0.17, 0.48, 0.17], c: '#FCEE0A' },
            { p: [0.24, 0.16, 0.34], s: [0.15, 0.32, 0.15], c: '#00F0FF' },
            { p: [-0.28, 0.18, -0.32], s: [0.16, 0.36, 0.16], c: '#9D4EDD' },
          ].map((b, idx) => (
            <mesh key={idx} position={b.p as [number, number, number]}>
              <boxGeometry args={b.s as [number, number, number]} />
              <meshBasicMaterial color={b.c} wireframe transparent opacity={0.92} />
            </mesh>
          ))}
          <mesh position={[0.36, 0.56, -0.18]}>
            <octahedronGeometry args={[0.09, 0]} />
            <meshStandardMaterial color="#FF003C" emissive="#FF003C" emissiveIntensity={3.2} />
          </mesh>
        </group>
        <pointLight position={[0, 2.0, 0]} color="#00F0FF" intensity={2.8} distance={8} />
      </group>

      {/* Dual Dispatch Telemetry Workstations along North Wall */}
      {[
        { x: desk1X, z: desk1Z, accent: '#FCEE0A' },
        { x: desk2X, z: desk2Z, accent: '#00F0FF' },
      ].map((d, i) => (
        <group key={i} position={[d.x, 0, d.z]}>
          {/* Desk Tabletop */}
          <RoundedBox args={[1.95, 0.09, 0.8]} radius={0.025} smoothness={2} position={[0, 0.76, 0]} castShadow receiveShadow>
            <meshStandardMaterial color="#1f2c45" metalness={0.75} roughness={0.3} />
          </RoundedBox>
          {/* Steel Desk Legs */}
          <mesh position={[-0.86, 0.38, 0]} castShadow>
            <boxGeometry args={[0.09, 0.76, 0.68]} />
            <meshStandardMaterial color="#131b2b" metalness={0.8} roughness={0.35} />
          </mesh>
          <mesh position={[0.86, 0.38, 0]} castShadow>
            <boxGeometry args={[0.09, 0.76, 0.68]} />
            <meshStandardMaterial color="#131b2b" metalness={0.8} roughness={0.35} />
          </mesh>
          {/* Triple Curved Cyberpunk Monitors */}
          {[-0.56, 0, 0.56].map((mx, mi) => (
            <group key={mi} position={[mx, 1.06, -0.18]} rotation={[0, mi === 0 ? 0.24 : mi === 2 ? -0.24 : 0, 0]}>
              <RoundedBox args={[0.52, 0.34, 0.04]} radius={0.015} smoothness={2}>
                <meshStandardMaterial color="#0b111e" metalness={0.85} roughness={0.2} />
              </RoundedBox>
              <mesh position={[0, 0, 0.024]}>
                <planeGeometry args={[0.46, 0.28]} />
                <meshStandardMaterial
                  color={mi === 1 ? d.accent : '#00F0FF'}
                  emissive={mi === 1 ? d.accent : '#00F0FF'}
                  emissiveIntensity={1.6}
                />
              </mesh>
            </group>
          ))}
        </group>
      ))}
    </group>
  );
}

/**
 * Armory & Cyber-Rig Interior: Weapon Wall, Calibration Workbench, Cyber-Rig Stand & Ammo Crates.
 */
function ArmoryInterior({ metalTex }: { metalTex: THREE.CanvasTexture }) {
  const [rx, , rz] = gridToWorld(2.5, 1.6);
  const [benchX, , benchZ] = gridToWorld(5.8, 1.7);

  return (
    <group>
      {/* Illuminated Weapon Rack Wall */}
      <group position={[rx, 0, rz]}>
        <RoundedBox args={[2.3, 1.85, 0.48]} radius={0.04} smoothness={2} position={[0, 0.92, -0.15]} castShadow receiveShadow>
          <meshStandardMaterial map={metalTex} color="#342d3d" metalness={0.8} roughness={0.3} />
        </RoundedBox>
        <mesh position={[0, 1.78, 0.11]}>
          <boxGeometry args={[2.1, 0.08, 0.05]} />
          <meshStandardMaterial color="#FF9E00" emissive="#FF9E00" emissiveIntensity={2.6} />
        </mesh>
        {[-0.75, -0.25, 0.25, 0.75].map((x, idx) => (
          <mesh key={idx} position={[x, 0.98, 0.14]} rotation={[0, 0, 0.08]} castShadow>
            <boxGeometry args={[0.09, 0.82, 0.09]} />
            <meshStandardMaterial
              color={idx >= 2 ? '#FF003C' : '#556787'}
              emissive={idx >= 2 ? '#FF003C' : '#FF9E00'}
              emissiveIntensity={idx >= 2 ? 2.4 : 0.7}
              metalness={0.88}
              roughness={0.22}
            />
          </mesh>
        ))}
      </group>

      {/* Heavy Cyber-Rig Calibration Workbench */}
      <group position={[benchX, 0, benchZ]}>
        <RoundedBox args={[1.9, 0.12, 0.9]} radius={0.025} smoothness={2} position={[0, 0.82, 0]} castShadow receiveShadow>
          <meshStandardMaterial map={metalTex} color="#3b3642" metalness={0.78} roughness={0.32} />
        </RoundedBox>
        {[-0.82, 0.82].map((lx) => (
          <mesh key={lx} position={[lx, 0.41, 0]} castShadow>
            <boxGeometry args={[0.12, 0.82, 0.78]} />
            <meshStandardMaterial color="#1a1c26" metalness={0.82} roughness={0.35} />
          </mesh>
        ))}
        {/* Diagnostic Holo Screen on Workbench */}
        <mesh position={[0, 1.15, -0.25]}>
          <boxGeometry args={[0.95, 0.45, 0.04]} />
          <meshStandardMaterial color="#1f1408" emissive="#FF9E00" emissiveIntensity={1.6} />
        </mesh>
        {/* Stacked NCPD Ammo Crates */}
        <RoundedBox args={[0.68, 0.42, 0.52]} radius={0.03} smoothness={2} position={[-0.45, 0.21, 0.1]} castShadow>
          <meshStandardMaterial color="#2a3140" metalness={0.72} roughness={0.35} />
        </RoundedBox>
        <mesh position={[-0.45, 0.24, 0.37]}>
          <boxGeometry args={[0.48, 0.09, 0.02]} />
          <meshStandardMaterial color="#FCEE0A" emissive="#FCEE0A" emissiveIntensity={1.6} />
        </mesh>
      </group>

      <pointLight position={[rx + 1.5, 2.1, rz + 1.4]} color="#FF9E00" intensity={2.2} distance={7.5} />
    </group>
  );
}

/**
 * Medbay & Psych-Eval Interior: Translucent Emerald Bio-Pod, Psych-Eval Chair, Wall ECG Screen & Med Cabinet.
 */
function MedbayInterior() {
  const [bedX, , bedZ] = gridToWorld(20.5, 1.9);
  const [chairX, , chairZ] = gridToWorld(17.7, 1.9);

  return (
    <group>
      {/* Emerald Glass Neural Suppression Bio-Pod */}
      <group position={[bedX, 0, bedZ]}>
        <RoundedBox args={[2.25, 0.56, 1.0]} radius={0.05} smoothness={3} position={[0, 0.34, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#1d3d46" metalness={0.7} roughness={0.28} />
        </RoundedBox>
        <mesh position={[0, 0.64, 0.51]}>
          <boxGeometry args={[2.12, 0.05, 0.04]} />
          <meshStandardMaterial color="#00FF9D" emissive="#00FF9D" emissiveIntensity={2.6} />
        </mesh>
        <mesh position={[0, 0.82, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.45, 0.45, 1.96, 18, 1, true, 0, Math.PI]} />
          <meshStandardMaterial
            color="#00FF9D"
            emissive="#00FF9D"
            emissiveIntensity={0.75}
            transparent
            opacity={0.3}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Wall-Mounted Glowing ECG Telemetry Screen */}
        <RoundedBox args={[1.45, 0.66, 0.06]} radius={0.02} smoothness={2} position={[0, 1.66, -0.58]}>
          <meshStandardMaterial color="#0c2620" metalness={0.8} roughness={0.2} />
        </RoundedBox>
        <mesh position={[0, 1.66, -0.54]}>
          <planeGeometry args={[1.34, 0.54]} />
          <meshStandardMaterial color="#00FF9D" emissive="#00FF9D" emissiveIntensity={1.5} />
        </mesh>
      </group>

      {/* Psych-Eval Neural Therapy Chair + Overhead Scanner Halo */}
      <group position={[chairX, 0, chairZ]}>
        <mesh position={[0, 0.1, 0]} receiveShadow>
          <cylinderGeometry args={[0.58, 0.64, 0.16, 16]} />
          <meshStandardMaterial color="#1c2c38" metalness={0.8} roughness={0.3} />
        </mesh>
        <RoundedBox args={[0.76, 0.24, 0.85]} radius={0.05} smoothness={3} position={[0, 0.42, 0.05]} castShadow>
          <meshStandardMaterial color="#d2e2f0" metalness={0.35} roughness={0.45} />
        </RoundedBox>
        <RoundedBox
          args={[0.76, 0.78, 0.2]}
          radius={0.05}
          smoothness={3}
          position={[0, 0.85, -0.34]}
          rotation={[-0.25, 0, 0]}
          castShadow
        >
          <meshStandardMaterial color="#d2e2f0" metalness={0.35} roughness={0.45} />
        </RoundedBox>
        {/* Glowing Neural Scanner Halo above Chair */}
        <mesh position={[0, 1.48, -0.18]} rotation={[Math.PI / 2.2, 0, 0]}>
          <torusGeometry args={[0.38, 0.03, 10, 28]} />
          <meshStandardMaterial color="#00F0FF" emissive="#00F0FF" emissiveIntensity={2.4} />
        </mesh>
      </group>

      <pointLight position={[bedX - 1.2, 2.1, bedZ + 1.0]} color="#00FF9D" intensity={2.4} distance={7.5} />
    </group>
  );
}

/**
 * Decompression Lounge Interior: Espresso Counter + Barstools, NiCola Vending Kiosk,
 * Rounded L-Shaped Synthwave Sofa & Smoked-Glass Coffee Table.
 */
function DecompressionLoungeInterior() {
  const steamRef = useRef<THREE.Group | null>(null);
  const [barX, , barZ] = gridToWorld(2.8, 9.0);
  const [couchX, , couchZ] = gridToWorld(6.6, 12.2);

  useFrame(({ clock }) => {
    if (!steamRef.current) return;
    const t = clock.getElapsedTime();
    steamRef.current.children.forEach((child, i) => {
      const p = (t * 0.55 + i * 0.33) % 1;
      child.position.y = 1.04 + p * 0.58;
      child.position.x = Math.sin(t * 2 + i) * 0.06;
      const s = 0.045 + p * 0.075;
      child.scale.set(s, s, s);
    });
  });

  return (
    <group>
      {/* Synth-Espresso Counter + Neon Trim + Barstools */}
      <group position={[barX, 0, barZ]}>
        <RoundedBox args={[2.15, 0.92, 0.84]} radius={0.04} smoothness={3} position={[0, 0.46, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#2a203d" metalness={0.55} roughness={0.38} />
        </RoundedBox>
        <mesh position={[0, 0.89, 0.43]}>
          <boxGeometry args={[2.06, 0.06, 0.04]} />
          <meshStandardMaterial color="#FCEE0A" emissive="#FCEE0A" emissiveIntensity={2.5} />
        </mesh>
        <mesh position={[0, 0.12, 0.43]}>
          <boxGeometry args={[2.06, 0.05, 0.04]} />
          <meshStandardMaterial color="#FF2A85" emissive="#FF2A85" emissiveIntensity={2.2} />
        </mesh>
        {/* Espresso Synth Machine */}
        <RoundedBox args={[0.52, 0.46, 0.44]} radius={0.04} smoothness={2} position={[-0.45, 1.12, -0.05]} castShadow>
          <meshStandardMaterial color="#3c4966" metalness={0.85} roughness={0.22} />
        </RoundedBox>
        {/* Glowing Synth-Espresso Mugs */}
        <mesh position={[0.38, 1.0, 0.1]}>
          <cylinderGeometry args={[0.06, 0.05, 0.14, 12]} />
          <meshStandardMaterial color="#00F0FF" emissive="#00F0FF" emissiveIntensity={1.6} />
        </mesh>
        <mesh position={[0.62, 1.0, -0.05]}>
          <cylinderGeometry args={[0.06, 0.05, 0.14, 12]} />
          <meshStandardMaterial color="#FCEE0A" emissive="#FCEE0A" emissiveIntensity={1.6} />
        </mesh>
        {/* Rising Steam */}
        <group ref={steamRef} position={[-0.45, 0, 0.08]}>
          {[0, 1, 2].map((i) => (
            <mesh key={i}>
              <sphereGeometry args={[1, 8, 8]} />
              <meshBasicMaterial color="#e6f4ff" transparent opacity={0.38} />
            </mesh>
          ))}
        </group>

        {/* 2 Sleek Barstools in front of Counter */}
        {[-0.45, 0.45].map((sx, si) => (
          <group key={si} position={[sx, 0, 0.85]}>
            <mesh position={[0, 0.3, 0]} castShadow>
              <cylinderGeometry args={[0.04, 0.16, 0.6, 12]} />
              <meshStandardMaterial color="#2a344a" metalness={0.85} roughness={0.25} />
            </mesh>
            <mesh position={[0, 0.62, 0]} castShadow>
              <cylinderGeometry args={[0.21, 0.21, 0.08, 16]} />
              <meshStandardMaterial color="#4a2869" roughness={0.5} />
            </mesh>
          </group>
        ))}

        {/* Illuminated NiCola / Synth-Caf Vending Kiosk */}
        <group position={[-1.55, 0.98, -0.05]}>
          <RoundedBox args={[0.74, 1.96, 0.68]} radius={0.04} smoothness={2} castShadow>
            <meshStandardMaterial color="#241938" metalness={0.72} roughness={0.28} />
          </RoundedBox>
          <mesh position={[0, 0.22, 0.35]}>
            <boxGeometry args={[0.56, 1.0, 0.03]} />
            <meshStandardMaterial color="#FF2A85" emissive="#FF2A85" emissiveIntensity={2.0} />
          </mesh>
          <mesh position={[0, 0.84, 0.35]}>
            <boxGeometry args={[0.6, 0.16, 0.04]} />
            <meshStandardMaterial color="#FCEE0A" emissive="#FCEE0A" emissiveIntensity={2.4} />
          </mesh>
        </group>
        <pointLight position={[0, 1.9, 0.9]} color="#FF2A85" intensity={2.2} distance={7} />
      </group>

      {/* Rounded Synthwave Leather Sofa + Smoked-Glass Coffee Table */}
      <group position={[couchX, 0, couchZ]}>
        {/* Sofa Cushion Base */}
        <RoundedBox args={[2.45, 0.4, 0.94]} radius={0.08} smoothness={4} position={[0, 0.26, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#422461" roughness={0.55} metalness={0.25} />
        </RoundedBox>
        {/* Sofa Backrest */}
        <RoundedBox args={[2.45, 0.48, 0.24]} radius={0.07} smoothness={4} position={[0, 0.56, -0.36]} castShadow>
          <meshStandardMaterial color="#522d78" roughness={0.52} metalness={0.25} />
        </RoundedBox>
        {/* Left & Right Armrests */}
        {[-1.12, 1.12].map((ax) => (
          <RoundedBox key={ax} args={[0.22, 0.42, 0.94]} radius={0.06} smoothness={3} position={[ax, 0.4, 0]} castShadow>
            <meshStandardMaterial color="#4a286e" roughness={0.52} />
          </RoundedBox>
        ))}
        {/* Glowing Underglow Strip */}
        <mesh position={[0, 0.05, 0.48]}>
          <boxGeometry args={[2.3, 0.045, 0.04]} />
          <meshStandardMaterial color="#FCEE0A" emissive="#FCEE0A" emissiveIntensity={2.2} />
        </mesh>

        {/* Low Smoked-Glass Cyberpunk Coffee Table in front of Sofa */}
        <group position={[0, 0, 1.15]}>
          <RoundedBox args={[1.4, 0.07, 0.68]} radius={0.02} smoothness={2} position={[0, 0.36, 0]} castShadow>
            <meshStandardMaterial color="#102536" metalness={0.9} roughness={0.12} transparent opacity={0.82} />
          </RoundedBox>
          <mesh position={[0, 0.18, 0]} castShadow>
            <boxGeometry args={[0.9, 0.34, 0.32]} />
            <meshStandardMaterial color="#1a2133" metalness={0.75} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.39, 0]}>
            <boxGeometry args={[1.38, 0.02, 0.66]} />
            <meshStandardMaterial color="#00F0FF" emissive="#00F0FF" emissiveIntensity={1.2} wireframe />
          </mesh>
        </group>

        <pointLight position={[0, 1.6, 0.7]} color="#FCEE0A" intensity={1.3} distance={5.5} />
      </group>
    </group>
  );
}

/**
 * Expanded AV Hangar Interior: Massive Hazard-Striped Landing Deck, Overhead Steel Gantries
 * & Full-Scale Militech Manticore MaxTac AV with Live Sliding Side Doors.
 */
function HangarInterior({ hazardTex }: { hazardTex: THREE.CanvasTexture }) {
  const avGroupRef = useRef<THREE.Group | null>(null);
  const avDoorRef = useRef(0);
  const [ax, , az] = gridToWorld(AV_CENTER_GRID.x, AV_CENTER_GRID.y);

  // Sync doorTarget cleanly to React state only when it flips (0 <-> 1)
  const doorStateRef = useRef(0);
  const [, setDoorRenderTick] = useMemo(() => [0, () => {}], []);
  void setDoorRenderTick;

  useFrame(({ clock }) => {
    const av = kinematicsEngine.av;
    avDoorRef.current = av.doorTarget;
    if (av.doorTarget !== doorStateRef.current) {
      doorStateRef.current = av.doorTarget;
    }
    if (!avGroupRef.current) return;
    const hover = av.state === 'DOCKED' ? 0 : Math.sin(clock.getElapsedTime() * 4) * 0.09;
    const visible =
      av.state === 'DOCKED' || av.state === 'LAUNCHING' || av.state === 'RETURNING';
    avGroupRef.current.visible = visible;
    avGroupRef.current.position.y = av.hangarAltitude * 6.2 + hover;
  });

  return (
    <group position={[ax, 0, az]}>
      {/* Enlarged Textured Diagonal Yellow/Black Hazard Landing Pad Frame */}
      {[
        { p: [0, 0.022, -3.15], s: [6.4, 0.38] },
        { p: [0, 0.022, 3.15], s: [6.4, 0.38] },
        { p: [-3.02, 0.022, 0], s: [0.38, 6.0] },
        { p: [3.02, 0.022, 0], s: [0.38, 6.0] },
      ].map((strip, idx) => (
        <mesh
          key={idx}
          position={strip.p as [number, number, number]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
        >
          <planeGeometry args={strip.s as [number, number]} />
          <meshStandardMaterial map={hazardTex} roughness={0.5} />
        </mesh>
      ))}

      {/* Inner Cyan Pad Targeting Ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
        <ringGeometry args={[2.1, 2.24, 36]} />
        <meshStandardMaterial
          color="#00F0FF"
          emissive="#00F0FF"
          emissiveIntensity={1.6}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Left & Right Boarding Lane Guide Strips on Floor */}
      {[-3.45, 3.45].map((lx, i) => (
        <mesh key={i} position={[lx, 0.024, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.14, 3.6]} />
          <meshStandardMaterial color="#FCEE0A" emissive="#FCEE0A" emissiveIntensity={1.4} />
        </mesh>
      ))}

      {/* Armored Hangar Bay Structural Gantry Columns */}
      {[-3.3, 3.3].map((gx, i) => (
        <group key={i} position={[gx, 0, -3.45]}>
          <RoundedBox args={[0.42, 3.3, 0.42]} radius={0.04} smoothness={2} position={[0, 1.65, 0]} castShadow>
            <meshStandardMaterial color="#1f293d" metalness={0.82} roughness={0.32} />
          </RoundedBox>
          <mesh position={[0, 3.05, 0.22]}>
            <boxGeometry args={[0.28, 0.16, 0.06]} />
            <meshStandardMaterial color="#FF003C" emissive="#FF003C" emissiveIntensity={3.0} />
          </mesh>
        </group>
      ))}

      <group ref={avGroupRef}>
        <HangarManticoreWrapper />
      </group>
      <pointLight position={[0, 3.8, 0]} color="#00F0FF" intensity={2.6} distance={10} />
      <pointLight position={[2.4, 2.2, 2.2]} color="#FF003C" intensity={1.5} distance={7.5} />
    </group>
  );
}

/**
 * Bridges kinematicsEngine.av.doorTarget smoothly into ProceduralMaxTacAv's sliding side doors.
 */
function HangarManticoreWrapper() {
  const doorRef = useRef(0);
  const groupRef = useRef<THREE.Group | null>(null);
  const [doorOpen, setDoorOpen] = useState(0);

  useFrame(() => {
    const target = kinematicsEngine.av.doorTarget;
    if (target !== doorRef.current) {
      doorRef.current = target;
      setDoorOpen(target);
    }
  });

  return (
    <group ref={groupRef}>
      <ProceduralMaxTacAv
        rotation={[0, 0, 0]}
        scale={1.0}
        thrusterIntensity={0.75}
        doorOpen={doorOpen}
      />
    </group>
  );
}

/**
 * High-Altitude Drifting Cyberpunk Cloud Deck & Neon City Smog surrounding the Penthouse Tower.
 * Masks lower tower drop-off and sells the sky-high Night City penthouse elevation.
 */
function HighAltitudeCloudsAndTraffic() {
  const cloudGroupRef = useRef<THREE.Group | null>(null);
  const trafficGroupRef = useRef<THREE.Group | null>(null);

  const cloudTex = useMemo(() => createSoftCloudTexture(), []);
  useEffect(() => {
    return () => cloudTex.dispose();
  }, [cloudTex]);

  const clouds = useMemo(
    () => [
      { x: -18, y: -4.8, z: -14, s: 24, tint: '#3b6ea5', op: 0.42 },
      { x: 4, y: -5.4, z: -18, s: 28, tint: '#4d3a80', op: 0.38 },
      { x: 20, y: -4.6, z: -10, s: 22, tint: '#2a5f7a', op: 0.4 },
      { x: -20, y: -5.2, z: 6, s: 24, tint: '#5a2d6b', op: 0.36 },
      { x: 18, y: -6.0, z: 14, s: 26, tint: '#284d78', op: 0.36 },
      { x: -4, y: -6.4, z: 18, s: 28, tint: '#3c2e6b', op: 0.35 },
      { x: 0, y: -9.5, z: 0, s: 52, tint: '#1b294d', op: 0.55 },
      { x: -14, y: -8.2, z: -4, s: 32, tint: '#224a6e', op: 0.45 },
      { x: 14, y: -8.6, z: 4, s: 32, tint: '#452861', op: 0.42 },
    ],
    [],
  );

  const trafficStreaks = useMemo(
    () => [
      { y: -1.8, z: -13.5, speed: 3.4, dir: 1, color: '#00F0FF', offset: 0 },
      { y: -3.2, z: -15.5, speed: 4.1, dir: -1, color: '#FF003C', offset: 14 },
      { y: 1.4, z: -16.8, speed: 2.8, dir: 1, color: '#FCEE0A', offset: 25 },
      { y: -2.4, z: -12.0, speed: 3.8, dir: -1, color: '#FF2A85', offset: 8 },
    ],
    [],
  );

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (cloudGroupRef.current) {
      cloudGroupRef.current.children.forEach((mesh, idx) => {
        const base = clouds[idx];
        mesh.position.x = base.x + Math.sin(t * 0.08 + idx * 1.4) * 2.2;
        mesh.position.z = base.z + Math.cos(t * 0.06 + idx * 1.1) * 1.6;
      });
    }
    if (trafficGroupRef.current) {
      trafficGroupRef.current.children.forEach((mesh, idx) => {
        const lane = trafficStreaks[idx];
        const span = 54;
        const pos = ((t * lane.speed + lane.offset) % span) - span * 0.5;
        mesh.position.x = pos * lane.dir;
      });
    }
  });

  return (
    <group>
      {/* Layered Soft Drifting Cloud Banks beneath Penthouse */}
      <group ref={cloudGroupRef}>
        {clouds.map((c, i) => (
          <mesh key={i} position={[c.x, c.y, c.z]} rotation={[-Math.PI / 2, 0, i * 0.7]}>
            <planeGeometry args={[c.s, c.s]} />
            <meshBasicMaterial
              map={cloudTex}
              color={c.tint}
              transparent
              opacity={c.op}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>

      {/* Distant Night City Sky-Traffic AV Light Streaks */}
      <group ref={trafficGroupRef}>
        {trafficStreaks.map((lane, i) => (
          <mesh key={i} position={[0, lane.y, lane.z]}>
            <boxGeometry args={[1.6, 0.09, 0.14]} />
            <meshStandardMaterial
              color={lane.color}
              emissive={lane.color}
              emissiveIntensity={3.2}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}

type SkyscraperStyle =
  | 'ARASAKA_TIERED'
  | 'TWIN_SKYBRIDGE'
  | 'OCTAGON_SPIRE'
  | 'HOLO_MEGABLOCK'
  | 'SLANTED_APEX';

/**
 * Varied, Non-Repetitive Cyberpunk 2077 Night City Megablock Skyline around the Penthouse.
 * 5 distinct architectural archetypes: Tiered Ziggurat, Twin Skybridge, Octagonal Glass Spire,
 * Holo-Billboard Megablock, and Slanted-Roof Corpo Tower.
 */
function NightCitySkylineBackdrop({ towerTex }: { towerTex: THREE.CanvasTexture }) {
  const towers = useMemo(
    (): Array<{
      x: number;
      z: number;
      w: number;
      h: number;
      color: string;
      accent2: string;
      style: SkyscraperStyle;
      rotY?: number;
    }> => [
      // North Hero Skyline
      { x: -20, z: -18, w: 4.4, h: 26, color: '#00F0FF', accent2: '#FF2A85', style: 'HOLO_MEGABLOCK' },
      { x: -12.5, z: -20, w: 4.8, h: 32, color: '#FCEE0A', accent2: '#00F0FF', style: 'TWIN_SKYBRIDGE' },
      { x: -4.5, z: -19, w: 4.6, h: 36, color: '#FF003C', accent2: '#FCEE0A', style: 'ARASAKA_TIERED' },
      { x: 4.0, z: -21, w: 4.6, h: 31, color: '#00F0FF', accent2: '#9D4EDD', style: 'OCTAGON_SPIRE' },
      { x: 12.0, z: -18.5, w: 4.4, h: 33, color: '#FF9E00', accent2: '#FF2A85', style: 'SLANTED_APEX' },
      { x: 19.5, z: -16, w: 4.2, h: 25, color: '#00FF9D', accent2: '#00F0FF', style: 'HOLO_MEGABLOCK' },
      // Deep Distant Horizon Megatowers
      { x: -16, z: -28, w: 5.8, h: 42, color: '#9D4EDD', accent2: '#FF2A85', style: 'ARASAKA_TIERED' },
      { x: 0.5, z: -30, w: 6.0, h: 46, color: '#00F0FF', accent2: '#FCEE0A', style: 'OCTAGON_SPIRE' },
      { x: 15.5, z: -27, w: 5.6, h: 39, color: '#FF2A85', accent2: '#FCEE0A', style: 'TWIN_SKYBRIDGE' },
      // West Skyline
      { x: -21.5, z: -9.5, w: 4.4, h: 28, color: '#FF003C', accent2: '#FCEE0A', style: 'SLANTED_APEX', rotY: Math.PI / 2 },
      { x: -22.5, z: -1.0, w: 4.4, h: 26, color: '#9D4EDD', accent2: '#00F0FF', style: 'OCTAGON_SPIRE' },
      { x: -21.5, z: 8.0, w: 4.4, h: 23, color: '#00F0FF', accent2: '#FF2A85', style: 'HOLO_MEGABLOCK', rotY: Math.PI / 2 },
      // East Mid-Distance Towers peeking above clouds
      { x: 22.5, z: -5.5, w: 4.2, h: 21, color: '#FCEE0A', accent2: '#00F0FF', style: 'TWIN_SKYBRIDGE', rotY: -Math.PI / 2 },
      { x: 23.0, z: 6.0, w: 4.0, h: 19, color: '#FF2A85', accent2: '#9D4EDD', style: 'ARASAKA_TIERED' },
    ],
    [],
  );

  return (
    <group>
      {towers.map((t, idx) => {
        const baseY = -17;
        return (
          <group key={idx} position={[t.x, baseY, t.z]} rotation={[0, t.rotY ?? 0, 0]}>
            {/* 1. ARASAKA TIERED NEO-BRUTALIST ZIGGURAT SPIRE */}
            {t.style === 'ARASAKA_TIERED' && (
              <group>
                {/* Wide Armored Base Tier */}
                <mesh position={[0, t.h * 0.25, 0]}>
                  <boxGeometry args={[t.w * 1.15, t.h * 0.5, t.w * 1.15]} />
                  <meshStandardMaterial map={towerTex} color="#182036" metalness={0.58} roughness={0.45} />
                </mesh>
                {/* Narrower Mid Tier */}
                <mesh position={[0, t.h * 0.65, 0]}>
                  <boxGeometry args={[t.w * 0.82, t.h * 0.34, t.w * 0.82]} />
                  <meshStandardMaterial map={towerTex} color="#1e2740" metalness={0.65} roughness={0.38} />
                </mesh>
                {/* Crown Penthouse Block + Pagoda Neon Rim */}
                <mesh position={[0, t.h * 0.9, 0]}>
                  <boxGeometry args={[t.w * 0.56, t.h * 0.18, t.w * 0.56]} />
                  <meshStandardMaterial color="#121829" metalness={0.78} roughness={0.3} />
                </mesh>
                <mesh position={[0, t.h * 0.82, 0]}>
                  <boxGeometry args={[t.w * 0.92, 0.22, t.w * 0.92]} />
                  <meshStandardMaterial color={t.color} emissive={t.color} emissiveIntensity={2.6} />
                </mesh>
                {/* Twin Corporate Antenna Needles */}
                {[-0.65, 0.65].map((ox) => (
                  <group key={ox} position={[ox, t.h, 0]}>
                    <mesh position={[0, 1.8, 0]}>
                      <cylinderGeometry args={[0.05, 0.12, 3.6, 6]} />
                      <meshStandardMaterial color="#2a3652" metalness={0.85} roughness={0.28} />
                    </mesh>
                    <mesh position={[0, 3.65, 0]}>
                      <sphereGeometry args={[0.17, 8, 8]} />
                      <meshStandardMaterial color="#FF003C" emissive="#FF003C" emissiveIntensity={3.6} />
                    </mesh>
                  </group>
                ))}
              </group>
            )}

            {/* 2. TWIN ARMORED TOWERS CONNECTED BY GLOWING SKYBRIDGE */}
            {t.style === 'TWIN_SKYBRIDGE' && (
              <group>
                {/* Left Slab */}
                <mesh position={[-t.w * 0.34, t.h * 0.48, 0]}>
                  <boxGeometry args={[t.w * 0.44, t.h * 0.96, t.w * 0.78]} />
                  <meshStandardMaterial map={towerTex} color="#1a243d" metalness={0.62} roughness={0.42} />
                </mesh>
                {/* Right Taller Slab */}
                <mesh position={[t.w * 0.34, t.h * 0.54, 0]}>
                  <boxGeometry args={[t.w * 0.44, t.h * 1.08, t.w * 0.78]} />
                  <meshStandardMaterial map={towerTex} color="#202b47" metalness={0.65} roughness={0.4} />
                </mesh>
                {/* Glowing Elevated Skybridge Connecting Both Towers */}
                <mesh position={[0, t.h * 0.66, 0]}>
                  <boxGeometry args={[t.w * 0.55, 1.35, t.w * 0.42]} />
                  <meshStandardMaterial color="#10253b" metalness={0.8} roughness={0.2} />
                </mesh>
                <mesh position={[0, t.h * 0.66, t.w * 0.22]}>
                  <boxGeometry args={[t.w * 0.52, 0.32, 0.08]} />
                  <meshStandardMaterial color={t.accent2} emissive={t.accent2} emissiveIntensity={2.8} />
                </mesh>
                {/* Vertical Edge Light Rails */}
                <mesh position={[-t.w * 0.57, t.h * 0.48, t.w * 0.39]}>
                  <boxGeometry args={[0.16, t.h * 0.88, 0.16]} />
                  <meshStandardMaterial color={t.color} emissive={t.color} emissiveIntensity={2.4} />
                </mesh>
                <mesh position={[t.w * 0.57, t.h * 0.54, t.w * 0.39]}>
                  <boxGeometry args={[0.16, t.h * 0.95, 0.16]} />
                  <meshStandardMaterial color={t.color} emissive={t.color} emissiveIntensity={2.4} />
                </mesh>
              </group>
            )}

            {/* 3. OCTAGONAL GLASS CORPO SPIRE WITH NEON RING FLOORS */}
            {t.style === 'OCTAGON_SPIRE' && (
              <group>
                <mesh position={[0, t.h * 0.48, 0]}>
                  <cylinderGeometry args={[t.w * 0.48, t.w * 0.58, t.h * 0.96, 8]} />
                  <meshStandardMaterial map={towerTex} color="#162844" metalness={0.78} roughness={0.28} />
                </mesh>
                {/* Glowing Horizontal Neon Floor Rings */}
                {[0.38, 0.62, 0.84, 0.96].map((frac, ri) => (
                  <mesh key={ri} position={[0, t.h * frac, 0]} rotation={[Math.PI / 2, 0, 0]}>
                    <torusGeometry args={[t.w * (0.55 - frac * 0.07), 0.11, 8, 8]} />
                    <meshStandardMaterial
                      color={ri % 2 === 0 ? t.color : t.accent2}
                      emissive={ri % 2 === 0 ? t.color : t.accent2}
                      emissiveIntensity={2.6}
                    />
                  </mesh>
                ))}
                {/* Domed Glass Observatory Crown */}
                <mesh position={[0, t.h * 0.96, 0]}>
                  <sphereGeometry args={[t.w * 0.42, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
                  <meshStandardMaterial
                    color={t.color}
                    emissive={t.color}
                    emissiveIntensity={0.8}
                    transparent
                    opacity={0.72}
                  />
                </mesh>
              </group>
            )}

            {/* 4. HOLO-BILLBOARD MEGABLOCK WITH FLOATING NEON SIGNAGE */}
            {t.style === 'HOLO_MEGABLOCK' && (
              <group>
                <mesh position={[0, t.h * 0.5, 0]}>
                  <boxGeometry args={[t.w, t.h, t.w * 0.92]} />
                  <meshStandardMaterial map={towerTex} color="#1b2238" metalness={0.55} roughness={0.48} />
                </mesh>
                {/* Protruding Floating Cyberpunk Neon Billboards */}
                <group position={[0, t.h * 0.72, t.w * 0.56]}>
                  <mesh>
                    <boxGeometry args={[t.w * 1.18, 2.8, 0.14]} />
                    <meshStandardMaterial color="#0b1020" metalness={0.8} roughness={0.3} />
                  </mesh>
                  <mesh position={[0, 0, 0.09]}>
                    <planeGeometry args={[t.w * 1.06, 2.3]} />
                    <meshStandardMaterial
                      color={t.accent2}
                      emissive={t.accent2}
                      emissiveIntensity={2.2}
                    />
                  </mesh>
                </group>
                {/* Secondary Side Vertical Holographic Banner */}
                <mesh position={[t.w * 0.56, t.h * 0.58, 0]}>
                  <boxGeometry args={[0.14, 7.5, 1.4]} />
                  <meshStandardMaterial color={t.color} emissive={t.color} emissiveIntensity={2.4} />
                </mesh>
                {/* Rooftop Cooling Pods */}
                {[-0.9, 0.9].map((cx) => (
                  <mesh key={cx} position={[cx, t.h + 0.55, 0]}>
                    <cylinderGeometry args={[0.62, 0.68, 1.1, 10]} />
                    <meshStandardMaterial color="#25314a" metalness={0.75} roughness={0.35} />
                  </mesh>
                ))}
              </group>
            )}

            {/* 5. SLANTED-ROOF ASYMMETRIC CORPO TOWER + EXTERNAL ELEVATOR RAIL */}
            {t.style === 'SLANTED_APEX' && (
              <group>
                <mesh position={[0, t.h * 0.45, 0]}>
                  <boxGeometry args={[t.w, t.h * 0.9, t.w * 0.9]} />
                  <meshStandardMaterial map={towerTex} color="#1c243b" metalness={0.64} roughness={0.38} />
                </mesh>
                {/* Dramatic Slanted Bevel Crown Roof */}
                <mesh position={[0, t.h * 0.94, 0]} rotation={[0, 0, -0.38]}>
                  <boxGeometry args={[t.w * 1.04, 2.6, t.w * 0.88]} />
                  <meshStandardMaterial color="#151d30" metalness={0.8} roughness={0.28} />
                </mesh>
                {/* Glowing Diagonal Roof Edge Neon Strip */}
                <mesh position={[0, t.h * 0.985, t.w * 0.46]} rotation={[0, 0, -0.38]}>
                  <boxGeometry args={[t.w * 1.06, 0.24, 0.1]} />
                  <meshStandardMaterial color={t.color} emissive={t.color} emissiveIntensity={2.8} />
                </mesh>
                {/* Glowing External Mag-Lev Elevator Track */}
                <mesh position={[-t.w * 0.3, t.h * 0.46, t.w * 0.48]}>
                  <boxGeometry args={[0.38, t.h * 0.86, 0.24]} />
                  <meshStandardMaterial color={t.accent2} emissive={t.accent2} emissiveIntensity={2.0} />
                </mesh>
              </group>
            )}
          </group>
        );
      })}
    </group>
  );
}

/**
 * Complete Architectural Cyberpunk 2077 MaxTac Precinct Building
 * (Textured Zone Floors, Panelled Outer Walls with Panoramic Window Bays,
 * Framed Glass Partitions, Overhead Doorway Portals, Suspended LED Lights).
 */
function PrecinctBuilding() {
  const tex = useMemo(() => {
    return {
      deck: createCyberDeckFloorTexture(6, 4),
      armory: createArmoryGrateTexture(3.5, 3),
      medbay: createMedbayTileTexture(3.5, 3),
      lounge: createLoungeCarpetTexture(4, 3),
      hangar: createHangarConcreteTexture(4, 3),
      hazard: createHazardStripeTexture(8, 1),
      wall: createCyberWallPanelTexture(6, 1),
      metal: createBrushedMetalTexture('#5c6b85'),
      tower: createTowerFacadeTexture(4, 3),
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(tex).forEach((t) => t.dispose());
    };
  }, [tex]);

  return (
    <group>
      {/* Surrounding Refined Night City Skyline + High-Altitude Clouds */}
      <NightCitySkylineBackdrop towerTex={tex.tower} />
      <HighAltitudeCloudsAndTraffic />

      {/* ================= PENTHOUSE MEGABLOCK TOWER BODY DESCENDING INTO CLOUDS ================= */}
      {/* Upper Cantilevered Penthouse Mechanical Deck Ring */}
      <mesh position={[0, -0.58, 0]} receiveShadow>
        <boxGeometry args={[HQ_COLS + 1.6, 0.96, HQ_ROWS + 1.6]} />
        <meshStandardMaterial color="#101728" metalness={0.74} roughness={0.42} />
      </mesh>
      <mesh position={[0, -0.09, 0]} receiveShadow>
        <boxGeometry args={[HQ_COLS + 0.6, 0.12, HQ_ROWS + 0.6]} />
        <meshStandardMaterial color="#1a253b" metalness={0.78} roughness={0.34} />
      </mesh>

      {/* Main Skyscraper Tower Body Shaft descending deep into the Night City clouds */}
      <mesh position={[0, -13.5, 0]}>
        <boxGeometry args={[HQ_COLS + 0.2, 25.0, HQ_ROWS + 0.2]} />
        <meshStandardMaterial map={tex.tower} color="#172238" metalness={0.55} roughness={0.45} />
      </mesh>

      {/* 4 Heavy Brutalist Corner Structural Buttresses along the Tower Shaft */}
      {[
        [-HQ_COLS * 0.5 - 0.35, -HQ_ROWS * 0.5 - 0.35],
        [HQ_COLS * 0.5 + 0.35, -HQ_ROWS * 0.5 - 0.35],
        [-HQ_COLS * 0.5 - 0.35, HQ_ROWS * 0.5 + 0.35],
        [HQ_COLS * 0.5 + 0.35, HQ_ROWS * 0.5 + 0.35],
      ].map(([bx, bz], i) => (
        <group key={i} position={[bx, -11.5, bz]}>
          <mesh>
            <boxGeometry args={[1.15, 22.8, 1.15]} />
            <meshStandardMaterial color="#141d30" metalness={0.78} roughness={0.38} />
          </mesh>
          {/* Vertical Exterior Tower Neon Light Rail */}
          <mesh position={[bx > 0 ? 0.6 : -0.6, 3.5, bz > 0 ? 0.6 : -0.6]}>
            <boxGeometry args={[0.12, 14.0, 0.12]} />
            <meshStandardMaterial
              color={i % 2 === 0 ? '#00F0FF' : '#FCEE0A'}
              emissive={i % 2 === 0 ? '#00F0FF' : '#FCEE0A'}
              emissiveIntensity={2.0}
            />
          </mesh>
        </group>
      ))}

      {/* Cantilevered Diagonal Support Struts under the Penthouse Slab (Front South & East Faces) */}
      {[-8, -2, 4, 9].map((sx) => (
        <mesh key={sx} position={[sx, -1.65, HQ_ROWS * 0.5 + 0.45]} rotation={[0.45, 0, 0]}>
          <boxGeometry args={[0.45, 2.2, 0.55]} />
          <meshStandardMaterial color="#182236" metalness={0.8} roughness={0.35} />
        </mesh>
      ))}
      {[-5, 0, 5].map((sz) => (
        <mesh key={sz} position={[HQ_COLS * 0.5 + 0.45, -1.65, sz]} rotation={[0, 0, -0.45]}>
          <boxGeometry args={[0.55, 2.2, 0.45]} />
          <meshStandardMaterial color="#182236" metalness={0.8} roughness={0.35} />
        </mesh>
      ))}

      {/* Exterior Glowing Penthouse Fascia Strips + MAXTAC Exterior Signage */}
      <mesh position={[0, -0.06, HQ_ROWS * 0.5 + 0.32]}>
        <boxGeometry args={[HQ_COLS + 0.6, 0.07, 0.05]} />
        <meshStandardMaterial color="#00F0FF" emissive="#00F0FF" emissiveIntensity={2.0} />
      </mesh>
      <mesh position={[HQ_COLS * 0.5 + 0.32, -0.06, 0]}>
        <boxGeometry args={[0.05, 0.07, HQ_ROWS + 0.6]} />
        <meshStandardMaterial color="#FCEE0A" emissive="#FCEE0A" emissiveIntensity={1.8} />
      </mesh>
      <Text
        position={[0, -0.6, HQ_ROWS * 0.5 + 0.85]}
        fontSize={0.55}
        letterSpacing={0.22}
        anchorX="center"
        anchorY="middle"
        color="#FCEE0A"
      >
        NCPD // MAXTAC PRECINCT 07
      </Text>

      {/* Main Textured Precinct Base Deck Floor (Holotable + Corridors) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]} receiveShadow>
        <planeGeometry args={[HQ_COLS, HQ_ROWS]} />
        <meshStandardMaterial map={tex.deck} metalness={0.42} roughness={0.44} />
      </mesh>

      {/* Distinct Textured Room Floors (y = 0.008 cleanly above base deck, synced to 28x16 map) */}
      {/* Armory Floor (x: 1..7 -> world -9.5) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-9.5, 0.008, -4.0]} receiveShadow>
        <planeGeometry args={[7.0, 6.0]} />
        <meshStandardMaterial map={tex.armory} metalness={0.55} roughness={0.42} />
      </mesh>
      {/* Medbay Floor (x: 16..26 -> world +7.5) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[7.5, 0.008, -4.0]} receiveShadow>
        <planeGeometry args={[11.0, 6.0]} />
        <meshStandardMaterial map={tex.medbay} metalness={0.28} roughness={0.32} />
      </mesh>
      {/* Decompression Lounge Carpet Floor (x: 1..11 -> world -7.5) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-7.5, 0.008, 3.5]} receiveShadow>
        <planeGeometry args={[11.0, 7.0]} />
        <meshStandardMaterial map={tex.lounge} metalness={0.12} roughness={0.78} />
      </mesh>
      {/* Expanded AV Hangar Concrete Tarmac Floor (x: 13..26 -> world +6.0) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[6.0, 0.008, 3.5]} receiveShadow>
        <planeGeometry args={[14.0, 7.0]} />
        <meshStandardMaterial map={tex.hangar} metalness={0.22} roughness={0.68} />
      </mesh>

      {/* ================= OUTER ARCHITECTURAL SHELL (NORTH & WEST WALLS) ================= */}
      {/* North Wall: Solid Textured Composite Lower + Upper Header + Panoramic Night City Windows */}
      <group position={[0, 0, -HQ_ROWS * 0.5]}>
        {/* Lower Solid Composite Dado Wall */}
        <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
          <boxGeometry args={[HQ_COLS + 0.3, 1.1, 0.32]} />
          <meshStandardMaterial map={tex.wall} metalness={0.62} roughness={0.38} />
        </mesh>
        {/* Upper Structural Crown Beam */}
        <mesh position={[0, 2.7, 0]} castShadow>
          <boxGeometry args={[HQ_COLS + 0.3, 0.38, 0.36]} />
          <meshStandardMaterial color="#141c2e" metalness={0.82} roughness={0.3} />
        </mesh>
        {/* Cyber Yellow Architectural Fascia Neon Strip */}
        <mesh position={[0, 2.52, 0.19]}>
          <boxGeometry args={[HQ_COLS, 0.07, 0.04]} />
          <meshStandardMaterial color="#FCEE0A" emissive="#FCEE0A" emissiveIntensity={2.2} />
        </mesh>
        {/* Panoramic Tinted Glass Window Band */}
        <mesh position={[0, 1.82, 0]}>
          <boxGeometry args={[HQ_COLS - 0.4, 1.42, 0.08]} />
          <meshStandardMaterial color="#0e2a47" transparent opacity={0.28} metalness={0.85} roughness={0.1} />
        </mesh>
        {/* Architectural Vertical Structural Columns along North Wall */}
        {[-12, -8, -4, 0, 4, 8, 12].map((cx) => (
          <mesh key={cx} position={[cx, 1.45, 0.02]} castShadow>
            <boxGeometry args={[0.32, 2.9, 0.4]} />
            <meshStandardMaterial color="#1f2b42" metalness={0.82} roughness={0.3} />
          </mesh>
        ))}
      </group>

      {/* West Wall: Solid Composite Wall + Neon Slats + Structural Columns */}
      <group position={[-HQ_COLS * 0.5, 0, 0]}>
        <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.32, 1.1, HQ_ROWS + 0.3]} />
          <meshStandardMaterial map={tex.wall} metalness={0.62} roughness={0.38} />
        </mesh>
        <mesh position={[0, 2.7, 0]} castShadow>
          <boxGeometry args={[0.36, 0.38, HQ_ROWS + 0.3]} />
          <meshStandardMaterial color="#141c2e" metalness={0.82} roughness={0.3} />
        </mesh>
        <mesh position={[0.19, 2.52, 0]}>
          <boxGeometry args={[0.04, 0.07, HQ_ROWS]} />
          <meshStandardMaterial color="#00F0FF" emissive="#00F0FF" emissiveIntensity={2.2} />
        </mesh>
        <mesh position={[0, 1.82, 0]}>
          <boxGeometry args={[0.08, 1.42, HQ_ROWS - 0.4]} />
          <meshStandardMaterial color="#142342" transparent opacity={0.28} metalness={0.85} roughness={0.1} />
        </mesh>
        {[-8, -4, 0, 4, 8].map((cz) => (
          <mesh key={cz} position={[0.02, 1.45, cz]} castShadow>
            <boxGeometry args={[0.4, 2.9, 0.32]} />
            <meshStandardMaterial color="#1f2b42" metalness={0.82} roughness={0.3} />
          </mesh>
        ))}
      </group>

      {/* Low Architectural Cutaway Curbs on Front (South & East) so Camera View is 100% Open */}
      <mesh position={[0, 0.14, HQ_ROWS * 0.5]} receiveShadow>
        <boxGeometry args={[HQ_COLS + 0.3, 0.28, 0.2]} />
        <meshStandardMaterial color="#1a2438" metalness={0.8} roughness={0.34} />
      </mesh>
      <mesh position={[HQ_COLS * 0.5, 0.14, 0]} receiveShadow>
        <boxGeometry args={[0.2, 0.28, HQ_ROWS + 0.3]} />
        <meshStandardMaterial color="#1a2438" metalness={0.8} roughness={0.34} />
      </mesh>

      {/* Ribbed Cyberpunk Acoustic / Conduit Wall Accents */}
      <CyberWallSlats position={[-13.78, 0.2, 3.8]} rotationY={Math.PI / 2} width={3.2} height={2.1} accent="#FF2A85" />
      <CyberWallSlats position={[-13.78, 0.2, -3.8]} rotationY={Math.PI / 2} width={2.8} height={2.1} accent="#FF9E00" />
      <CyberWallSlats position={[-2.0, 0.2, -7.78]} width={3.2} height={2.1} accent="#00F0FF" />

      {/* ================= INTERIOR FRAMED GLASS PARTITIONS & DOORWAY PORTALS (28x16 synced!) ================= */}
      {/* Armory | Holotable Partition (x = 8 -> world -5.5) */}
      <FramedGlassWall position={[-5.5, 0, -5.8]} length={3.2} rotationY={Math.PI / 2} accent="#FF9E00" />
      <CyberDoorwayPortal position={[-5.5, 0, -2.5]} span={2.6} rotationY={Math.PI / 2} label="ARMORY · CYBER-RIG" color="#FF9E00" />

      {/* Holotable | Medbay Partition (x = 16 -> world +2.5) */}
      <FramedGlassWall position={[2.5, 0, -5.8]} length={3.2} rotationY={Math.PI / 2} accent="#00FF9D" />
      <CyberDoorwayPortal position={[2.5, 0, -2.5]} span={2.6} rotationY={Math.PI / 2} label="MEDBAY · PSYCH" color="#00FF9D" />

      {/* North-South Corridor Divider (y = 7 -> world -0.5) */}
      <FramedGlassWall position={[-11.2, 0, -0.5]} length={4.2} accent="#FCEE0A" />
      <CyberDoorwayPortal position={[-7.5, 0, -0.5]} span={3.0} label="DECOMPRESSION LOUNGE" color="#FF2A85" />
      <FramedGlassWall position={[-4.8, 0, -0.5]} length={2.2} accent="#00F0FF" />
      <CyberDoorwayPortal position={[-2.2, 0, -0.5]} span={2.8} label="HOLOTABLE DECK" color="#00F0FF" />
      <FramedGlassWall position={[0.2, 0, -0.5]} length={1.8} accent="#00F0FF" />
      <CyberDoorwayPortal position={[2.8, 0, -0.5]} span={3.0} label="AV HANGAR BAY" color="#FCEE0A" />
      <FramedGlassWall position={[6.8, 0, -0.5]} length={4.8} accent="#00FF9D" />
      <CyberDoorwayPortal position={[10.8, 0, -0.5]} span={3.0} label="FLIGHT DECK EAST" color="#FCEE0A" />

      {/* Lounge | AV Hangar Divider (x = 12 -> world -1.5, doorway at north y=8..10) */}
      <FramedGlassWall position={[-1.5, 0, 5.2]} length={4.4} rotationY={Math.PI / 2} accent="#FCEE0A" />

      {/* ================= SUSPENDED LINEAR CYBERPUNK LED LIGHT FIXTURES ================= */}
      <CyberLinearLight position={[-9.5, 2.55, -3.8]} length={3.2} color="#FF9E00" />
      <CyberLinearLight position={[-2.0, 2.55, -4.0]} length={4.2} color="#00F0FF" />
      <CyberLinearLight position={[7.5, 2.55, -3.8]} length={4.6} color="#00FF9D" />
      <CyberLinearLight position={[-7.5, 2.55, 3.6]} length={4.6} color="#FF2A85" />
      <CyberLinearLight position={[6.5, 3.45, 3.6]} length={5.8} color="#FCEE0A" />

      {/* ================= DETAILED CYBERPUNK 2077 ROOM INTERIORS ================= */}
      <HolotableDeckInterior />
      <ArmoryInterior metalTex={tex.metal} />
      <MedbayInterior />
      <DecompressionLoungeInterior />
      <HangarInterior hazardTex={tex.hazard} />
    </group>
  );
}

export function PrecinctHqScene({
  onSelectAgent,
  forceHelmets = false,
}: {
  onSelectAgent: (id: AgentId) => void;
  forceHelmets?: boolean;
}) {
  return (
    <div className="relative z-0 isolate h-full w-full overflow-hidden bg-[#070b18]">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [19, 17, 21], fov: 33, near: 0.5, far: 150 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={['#0b1124']} />
        <fog attach="fog" args={['#0c142b', 24, 62]} />

        {/* Architectural Cyberpunk 2077 Lighting */}
        <ambientLight intensity={0.88} color="#a4c0f0" />
        <hemisphereLight args={['#6edaff', '#30144d', 0.72]} />
        <directionalLight
          position={[14, 24, 14]}
          intensity={1.6}
          color="#edf5ff"
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-camera-left={-16}
          shadow-camera-right={16}
          shadow-camera-top={16}
          shadow-camera-bottom={-16}
        />
        <directionalLight position={[-15, 11, -12]} intensity={0.8} color="#FF2A85" />
        <directionalLight position={[12, 9, -14]} intensity={0.75} color="#00F0FF" />

        <KinematicsTicker />
        <PrecinctBuilding />

        {/* 4 Textured Smooth MaxTac Operatives */}
        {AGENT_IDS.map((id) => (
          <ProceduralMaxTacAgent
            key={id}
            id={id}
            onSelect={onSelectAgent}
            forceHelmets={forceHelmets}
          />
        ))}

        <OrbitControls
          makeDefault
          enableDamping
          dampingFactor={0.08}
          target={[0, 0.5, 0.5]}
          minDistance={10}
          maxDistance={34}
          minPolarAngle={Math.PI * 0.16}
          maxPolarAngle={Math.PI * 0.42}
        />
      </Canvas>

      {/* Bottom-left Camera Controls Hint */}
      <div className="cyber-clip-sm pointer-events-none absolute bottom-3 left-3 z-10 border border-[#00F0FF]/35 bg-[#070b14]/88 px-3 py-1 text-[9px] tracking-wider text-[#9bb8eb]">
        CAM-01 // MAXTAC PRECINCT HQ 2.5D • DRAG ORBIT • SCROLL ZOOM • CLICK OPERATIVE TO INSPECT
      </div>
    </div>
  );
}
