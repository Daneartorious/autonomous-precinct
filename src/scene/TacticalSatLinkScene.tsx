import { useEffect, useMemo, useRef, useState } from 'react';
import { Html, OrbitControls, RoundedBox } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { rtsCombatSim, type TacticalCallout } from '../engine/combatSim';
import { usePrecinctStore } from '../store/usePrecinctStore';
import type { ActiveIncident, AgentId, ChoreographyPrimitive } from '../types/simulation';
import { generateSeededArena, type SeededArenaData } from './arenaGenerator';
import { ProceduralMaxTacAv } from './ProceduralMaxTacAv';
import {
  KaelMantisBlade,
  NyxSmartSmg,
  SoraBioScanner,
  SoraSedativePistol,
  VanceBullpupRifle,
} from './ProceduralWeapons';
import { createHangarConcreteTexture, createTowerFacadeTexture } from './textures';

/**
 * Runs 60 FPS RTS Combat Simulation + Auto-Cinematic Follow Camera with Micro-Shake.
 */
function RtsSimAndAutoCamera({
  primitive,
  actorId,
  controlsRef,
}: {
  primitive: ChoreographyPrimitive;
  actorId: AgentId;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
}) {
  const userDraggingRef = useRef(false);

  useEffect(() => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    const onStart = () => {
      userDraggingRef.current = true;
    };
    const onEnd = () => {
      userDraggingRef.current = false;
    };
    ctrl.addEventListener('start', onStart);
    ctrl.addEventListener('end', onEnd);
    return () => {
      ctrl.removeEventListener('start', onStart);
      ctrl.removeEventListener('end', onEnd);
    };
  }, [controlsRef]);

  useFrame(({ camera }, delta) => {
    rtsCombatSim.step(delta, primitive, actorId);

    const ctrl = controlsRef.current;
    if (!ctrl) return;

    const shake = rtsCombatSim.cameraShake;
    const sx = shake > 0.01 ? (Math.random() - 0.5) * shake : 0;
    const sy = shake > 0.01 ? (Math.random() - 0.5) * shake * 0.6 : 0;

    if (!userDraggingRef.current) {
      const t = 1 - Math.exp(-3.2 * Math.min(delta, 0.06));
      const prevTx = ctrl.target.x;
      const prevTz = ctrl.target.z;
      ctrl.target.x = THREE.MathUtils.lerp(ctrl.target.x, rtsCombatSim.cameraFocusX + sx, t);
      ctrl.target.y = THREE.MathUtils.lerp(ctrl.target.y, 0.95 + sy, t);
      ctrl.target.z = THREE.MathUtils.lerp(ctrl.target.z, rtsCombatSim.cameraFocusZ, t);

      // Carry camera smoothly with target shift so framing stays cinematic without fighting zoom
      camera.position.x += (ctrl.target.x - prevTx) * 0.72;
      camera.position.z += (ctrl.target.z - prevTz) * 0.72;
    }
    ctrl.update();
  });

  return null;
}

/**
 * Seeded Procedural District Environment (biome covers, street perimeter buildings, neon signs, rain).
 */
function SeededDistrictArena({ arena }: { arena: SeededArenaData }) {
  const rainRef = useRef<THREE.Group | null>(null);
  const tarmacTex = useMemo(() => createHangarConcreteTexture(5, 5), []);
  const towerTex = useMemo(() => createTowerFacadeTexture(2, 2), []);

  useEffect(() => {
    return () => {
      tarmacTex.dispose();
      towerTex.dispose();
    };
  }, [tarmacTex, towerTex]);

  const rainDrops = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => ({
        x: ((i * 37) % 18) - 9,
        y: (i * 1.9) % 8,
        z: ((i * 53) % 18) - 9,
        spd: 7 + (i % 5) * 1.4,
      })),
    [],
  );

  useFrame((_, delta) => {
    if (!rainRef.current || !arena.biome.rainEnabled) return;
    const dt = Math.min(delta, 0.06);
    rainRef.current.children.forEach((mesh, idx) => {
      mesh.position.y -= rainDrops[idx].spd * dt;
      if (mesh.position.y < 0.2) mesh.position.y = 8.5;
    });
  });

  return (
    <group>
      {/* Textured Wet Night City Street Deck */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[28, 28]} />
        <meshStandardMaterial
          map={tarmacTex}
          color={arena.biome.groundTint}
          metalness={arena.biome.rainEnabled ? 0.58 : 0.35}
          roughness={arena.biome.rainEnabled ? 0.32 : 0.62}
        />
      </mesh>
      <gridHelper args={[20, 20, arena.biome.gridColor, '#1a253d']} position={[0, 0.015, 0]} />

      {/* Seeded Tactical Cover Props (aligned with RTS cover nodes!) */}
      {arena.covers.map((c) => (
        <group key={c.id} position={[c.x, 0, c.z]} rotation={[0, c.rotY, 0]}>
          {c.kind === 'GLASS_DIVIDER' ? (
            <group>
              <mesh position={[0, 0.22, 0]} castShadow>
                <boxGeometry args={[c.w, 0.44, 0.28]} />
                <meshStandardMaterial color="#1a2740" metalness={0.85} roughness={0.28} />
              </mesh>
              <mesh position={[0, 0.72, 0]}>
                <boxGeometry args={[c.w - 0.08, 0.62, 0.08]} />
                <meshStandardMaterial
                  color={c.accent}
                  emissive={c.accent}
                  emissiveIntensity={0.35}
                  transparent
                  opacity={0.35}
                />
              </mesh>
              <mesh position={[0, 1.04, 0]}>
                <boxGeometry args={[c.w, 0.05, 0.1]} />
                <meshStandardMaterial color={c.accent} emissive={c.accent} emissiveIntensity={2.4} />
              </mesh>
            </group>
          ) : c.kind === 'STALL' ? (
            <group>
              <RoundedBox args={[c.w, c.h, c.d]} radius={0.04} smoothness={2} position={[0, c.h * 0.5, 0]} castShadow receiveShadow>
                <meshStandardMaterial color={c.color} metalness={0.55} roughness={0.45} />
              </RoundedBox>
              {/* Glowing Market Stall Awning / Neon Sign Strip */}
              <mesh position={[0, c.h + 0.08, c.d * 0.48]}>
                <boxGeometry args={[c.w * 0.92, 0.12, 0.08]} />
                <meshStandardMaterial color={c.accent} emissive={c.accent} emissiveIntensity={2.5} />
              </mesh>
            </group>
          ) : (
            <group>
              <RoundedBox args={[c.w, c.h, c.d]} radius={0.04} smoothness={2} position={[0, c.h * 0.5, 0]} castShadow receiveShadow>
                <meshStandardMaterial color={c.color} metalness={0.72} roughness={0.36} />
              </RoundedBox>
              <mesh position={[0, c.h - 0.14, c.d * 0.51]}>
                <boxGeometry args={[c.w * 0.75, 0.07, 0.03]} />
                <meshStandardMaterial color={c.accent} emissive={c.accent} emissiveIntensity={1.9} />
              </mesh>
            </group>
          )}
        </group>
      ))}

      {/* Seeded Perimeter Night City Street Buildings */}
      {arena.perimeterBuildings.map((b, i) => (
        <group key={i} position={[b.x, b.h * 0.5, b.z]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[b.w, b.h, b.d]} />
            <meshStandardMaterial map={towerTex} color={b.color} metalness={0.55} roughness={0.45} />
          </mesh>
          <mesh position={[0, 0, b.d * 0.51]}>
            <boxGeometry args={[0.16, b.h * 0.85, 0.05]} />
            <meshStandardMaterial color={b.neonColor} emissive={b.neonColor} emissiveIntensity={2.2} />
          </mesh>
          {b.hasBillboard && (
            <mesh position={[0, b.h * 0.15, b.d * 0.54]}>
              <boxGeometry args={[b.w * 0.72, 1.15, 0.08]} />
              <meshStandardMaterial color={b.billboardColor} emissive={b.billboardColor} emissiveIntensity={2.0} />
            </mesh>
          )}
        </group>
      ))}

      {/* Floating Street Vertical Neon Signboards */}
      {arena.neonSigns.map((s, i) => (
        <mesh key={i} position={[s.x, s.y, s.z]} rotation={[0, s.rotY, 0]}>
          <boxGeometry args={[s.w, s.h, 0.1]} />
          <meshStandardMaterial color={s.color} emissive={s.color} emissiveIntensity={2.8} />
        </mesh>
      ))}

      {/* Subtle Neon Rain Streaks for Rainy Night City Biomes */}
      {arena.biome.rainEnabled && (
        <group ref={rainRef}>
          {rainDrops.map((r, i) => (
            <mesh key={i} position={[r.x, r.y, r.z]}>
              <boxGeometry args={[0.015, 0.55, 0.015]} />
              <meshBasicMaterial color={arena.biome.secondaryNeon} transparent opacity={0.28} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
}

/**
 * Hovering / Swooping Manticore AV with Live Drop-In Tethers & Spotlight Cone.
 */
function TacticalDropAv() {
  const avGroupRef = useRef<THREE.Group | null>(null);
  const tethersRef = useRef<THREE.Group | null>(null);

  useFrame(() => {
    if (avGroupRef.current) {
      avGroupRef.current.position.set(0, rtsCombatSim.avY, rtsCombatSim.avZ);
    }
    if (tethersRef.current) {
      tethersRef.current.visible = rtsCombatSim.dropTethersAlpha > 0.05;
    }
  });

  return (
    <group ref={avGroupRef} position={[0, 8.4, 2.6]}>
      <ProceduralMaxTacAv scale={0.58} thrusterIntensity={1.0} doorOpen={1} rotation={[0.05, Math.PI, 0]} />
      {/* Spotlight Cone */}
      <mesh position={[0, -3.1, -2.2]} rotation={[0.42, 0, 0]}>
        <coneGeometry args={[3.2, 6.2, 20, 1, true]} />
        <meshBasicMaterial
          color="#00F0FF"
          transparent
          opacity={0.085}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      {/* 4 Glowing Drop/Rappel Tethers during 0..2.2s Drop-In */}
      <group ref={tethersRef}>
        {[
          [-1.1, -0.3],
          [-1.1, 0.4],
          [1.1, -0.3],
          [1.1, 0.4],
        ].map(([tx, tz], i) => (
          <mesh key={i} position={[tx, -2.1, tz]}>
            <cylinderGeometry args={[0.018, 0.018, 4.2, 6]} />
            <meshBasicMaterial color="#FCEE0A" transparent opacity={0.75} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/**
 * Smooth 60 FPS Continuous RTS Operative (Articulated Stride + Active Weapons/Tools).
 */
function RtsFieldOperative({ id, isActor }: { id: AgentId; isActor: boolean }) {
  const groupRef = useRef<THREE.Group | null>(null);
  const leftLegRef = useRef<THREE.Mesh | null>(null);
  const rightLegRef = useRef<THREE.Mesh | null>(null);
  const vanceRifleRef = useRef<THREE.Group | null>(null);
  const muzzleRef = useRef<THREE.Mesh | null>(null);
  const slashArcRef = useRef<THREE.Mesh | null>(null);
  const pulseRingRef = useRef<THREE.Mesh | null>(null);

  const tetherLineObj = useMemo(() => {
    const geom = new THREE.BufferGeometry();
    const mat = new THREE.LineBasicMaterial({ color: '#00F0FF', transparent: true, opacity: 0.92 });
    return new THREE.Line(geom, mat);
  }, []);

  const palette =
    id === 'vance'
      ? { body: '#1c3563', accent: '#FCEE0A' }
      : id === 'nyx'
        ? { body: '#311f59', accent: '#FF2A85' }
        : id === 'kael'
          ? { body: '#451d2e', accent: '#FF003C' }
          : { body: '#d4e2f0', accent: '#00FF9D' };

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const op = rtsCombatSim.operatives[id];
    const h = rtsCombatSim.hostile;
    if (!groupRef.current) return;

    const bob = op.isMoving ? (1 - Math.cos(op.walkPhase * 2)) * 0.04 : 0;
    groupRef.current.position.set(op.x, op.y + bob, op.z);
    groupRef.current.rotation.y = op.yaw;

    // Articulated leg stride while sprinting cover-to-cover or flanking
    const stride = op.isMoving ? Math.sin(op.walkPhase) * 0.55 : 0;
    if (leftLegRef.current) leftLegRef.current.rotation.x = stride;
    if (rightLegRef.current) rightLegRef.current.rotation.x = -stride;

    if (vanceRifleRef.current) {
      vanceRifleRef.current.position.z = 0.28 - op.recoil * 0.055;
    }
    if (muzzleRef.current) {
      muzzleRef.current.visible = op.muzzleFlash > 0.25;
      const s = 0.8 + op.muzzleFlash * 0.6;
      muzzleRef.current.scale.set(s, s, s);
    }
    if (slashArcRef.current) {
      slashArcRef.current.visible = op.slashActive;
      slashArcRef.current.rotation.z = t * 14;
    }
    if (pulseRingRef.current) {
      const showWave = op.deescalatingActive || op.healingActive;
      pulseRingRef.current.visible = showWave;
      if (showWave) {
        const p = (t * 0.9) % 1;
        const s = 0.5 + p * 3.4;
        pulseRingRef.current.scale.set(s, s, 1);
      }
    }

    // Nyx curving live Quickhack Data-Tether
    tetherLineObj.visible = id === 'nyx' && op.hackingActive;
    if (tetherLineObj.visible) {
      const p0 = new THREE.Vector3(op.x - 0.15, op.y + 1.1, op.z);
      const p2 = new THREE.Vector3(h.x, h.y + 1.35, h.z);
      const p1 = p0
        .clone()
        .lerp(p2, 0.5)
        .add(new THREE.Vector3(Math.sin(t * 9) * 0.45, 1.5 + Math.cos(t * 7) * 0.2, 0));
      tetherLineObj.geometry.setFromPoints(new THREE.QuadraticBezierCurve3(p0, p1, p2).getPoints(22));
    }
  });

  return (
    <group>
      <group ref={groupRef}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
          <ringGeometry args={[0.38, 0.48, 24]} />
          <meshBasicMaterial color={palette.accent} transparent opacity={isActor ? 0.95 : 0.55} />
        </mesh>

        <RoundedBox
          args={[id === 'nyx' ? 0.52 : id === 'sora' ? 0.38 : 0.44, 0.62, 0.28]}
          radius={0.07}
          smoothness={3}
          position={[0, 0.88, 0]}
          castShadow
        >
          <meshStandardMaterial color={palette.body} metalness={0.72} roughness={0.3} />
        </RoundedBox>

        <mesh ref={leftLegRef} position={[-0.12, 0.34, 0]} castShadow>
          <capsuleGeometry args={[0.075, 0.42, 6, 10]} />
          <meshStandardMaterial color="#121826" roughness={0.5} />
        </mesh>
        <mesh ref={rightLegRef} position={[0.12, 0.34, 0]} castShadow>
          <capsuleGeometry args={[0.075, 0.42, 6, 10]} />
          <meshStandardMaterial color="#121826" roughness={0.5} />
        </mesh>

        <group position={[0, 1.38, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.18, 14, 14]} />
            <meshStandardMaterial color={palette.body} metalness={0.85} roughness={0.22} />
          </mesh>
          <mesh position={[0, 0.01, 0.15]}>
            <boxGeometry args={[0.2, 0.06, 0.06]} />
            <meshStandardMaterial color={palette.accent} emissive={palette.accent} emissiveIntensity={3.2} />
          </mesh>
        </group>

        {/* Vance Two-Handed Shoulder-Aiming Rifle */}
        {id === 'vance' && (
          <group>
            <mesh position={[0.21, 0.99, 0.16]} rotation={[-1.42, -0.32, 0]} castShadow>
              <capsuleGeometry args={[0.055, 0.28, 6, 8]} />
              <meshStandardMaterial color="#243f70" metalness={0.65} roughness={0.32} />
            </mesh>
            <mesh position={[-0.08, 1.0, 0.28]} rotation={[-1.48, 0.62, 0]} castShadow>
              <capsuleGeometry args={[0.055, 0.34, 6, 8]} />
              <meshStandardMaterial color="#243f70" metalness={0.65} roughness={0.32} />
            </mesh>
            <group ref={vanceRifleRef} position={[0.14, 1.04, 0.28]}>
              <VanceBullpupRifle scale={1.04} showLaser />
              <mesh ref={muzzleRef} position={[0, 0.02, 0.6]} visible={false}>
                <sphereGeometry args={[0.15, 8, 8]} />
                <meshBasicMaterial color="#FCEE0A" />
              </mesh>
            </group>
          </group>
        )}

        {/* Kael Deployed Vertical Thermal Mantis Blades + Slash Arc */}
        {id === 'kael' && (
          <>
            <group position={[0, 1.05, 0.1]} rotation={[-1.0, 0, 0]}>
              <group position={[-0.32, 0, 0]}>
                <KaelMantisBlade side={-1} deployed />
              </group>
              <group position={[0.32, 0, 0]}>
                <KaelMantisBlade side={1} deployed />
              </group>
            </group>
            <mesh ref={slashArcRef} position={[0, 0.96, 0.62]} rotation={[0.35, 0, 0]} visible={false}>
              <torusGeometry args={[0.76, 0.05, 8, 24, Math.PI * 1.2]} />
              <meshStandardMaterial color="#FF2A00" emissive="#FF5500" emissiveIntensity={3.8} />
            </mesh>
          </>
        )}

        {/* Nyx Smart-SMG */}
        {id === 'nyx' && (
          <group position={[0.28, 0.96, 0.28]}>
            <NyxSmartSmg scale={1.05} />
            <mesh ref={muzzleRef} position={[0, 0.02, 0.32]} visible={false}>
              <sphereGeometry args={[0.12, 8, 8]} />
              <meshBasicMaterial color="#00F0FF" />
            </mesh>
          </group>
        )}

        {/* Sora Sedative Pistol + Active Bio-Scanner + Emerald Wave */}
        {id === 'sora' && (
          <>
            <group position={[0.24, 0.96, 0.26]}>
              <SoraSedativePistol scale={1.05} />
              <mesh ref={muzzleRef} position={[0, 0.02, 0.25]} visible={false}>
                <sphereGeometry args={[0.1, 8, 8]} />
                <meshBasicMaterial color="#00FF9D" />
              </mesh>
            </group>
            <group position={[-0.26, 0.94, 0.24]}>
              <SoraBioScanner active />
            </group>
            <mesh ref={pulseRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.08, 0]} visible={false}>
              <ringGeometry args={[0.45, 0.56, 32]} />
              <meshBasicMaterial color="#00FF9D" transparent opacity={0.75} side={THREE.DoubleSide} />
            </mesh>
          </>
        )}

        <Html position={[0, 1.84, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
          <div
            className="border bg-[#070B16]/90 px-1.5 py-0.5 text-[8px] font-bold tracking-widest"
            style={{ borderColor: palette.accent, color: palette.accent }}
          >
            {id.toUpperCase()}
          </div>
        </Html>
      </group>

      <primitive object={tetherLineObj} />
    </group>
  );
}

/**
 * Archetype-Specific Cyberpsycho + Sandevistan Ghost Afterimages + Blackwall Turrets + Hostage.
 */
function RtsHostileCluster({
  archetype,
  primitive,
}: {
  archetype: string;
  primitive: ChoreographyPrimitive;
}) {
  const hostileRef = useRef<THREE.Group | null>(null);
  const bodyMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const empRef = useRef<THREE.Mesh | null>(null);
  const ghostRefs = useRef<Array<THREE.Mesh | null>>([]);
  const turretRefs = useRef<Array<THREE.Group | null>>([]);

  const isBerserker = archetype === 'CHROME_BERSERKER';
  const isNetrunner = archetype === 'BLACKWALL_NETRUNNER';
  const bulk = isBerserker ? 1.32 : 1.0;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const h = rtsCombatSim.hostile;
    if (hostileRef.current) {
      const jitter = h.empStunned > 0 ? (Math.random() - 0.5) * 0.2 : 0;
      hostileRef.current.position.set(h.x + jitter, h.y, h.z);
      hostileRef.current.rotation.y = h.yaw;
    }
    if (bodyMatRef.current) {
      bodyMatRef.current.emissiveIntensity = h.hitFlash > 0.1 ? 2.4 : 0.15;
    }
    if (empRef.current) {
      empRef.current.visible = h.empStunned > 0 || isNetrunner;
      const p = 1 + Math.sin(t * 6) * 0.12;
      empRef.current.scale.set(p, p, p);
    }

    // Update up to 4 Sandevistan Afterimage Ghosts
    for (let i = 0; i < 4; i++) {
      const mesh = ghostRefs.current[i];
      if (!mesh) continue;
      const g = h.ghosts[i];
      if (g && g.life > 0.05) {
        mesh.visible = true;
        mesh.position.set(g.x, 0.95, g.z);
        mesh.rotation.y = g.yaw;
      } else {
        mesh.visible = false;
      }
    }

    // Update Blackwall Security Turrets
    rtsCombatSim.turrets.forEach((turret, idx) => {
      const grp = turretRefs.current[idx];
      if (!grp) return;
      grp.position.set(turret.x, 0, turret.z);
      grp.rotation.y = turret.yaw;
    });
  });

  const auraColor =
    primitive === 'SUBJECT_SURRENDER'
      ? '#00FF9D'
      : primitive === 'DE_ESCALATION_TALK'
        ? '#FF9E00'
        : '#FF003C';

  return (
    <group>
      <group ref={hostileRef} scale={bulk}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
          <ringGeometry args={[0.55, 0.72, 28]} />
          <meshBasicMaterial color={auraColor} transparent opacity={0.85} side={THREE.DoubleSide} />
        </mesh>

        <RoundedBox args={[0.56, 0.72, 0.34]} radius={0.08} smoothness={3} position={[0, 0.96, 0]} castShadow>
          <meshStandardMaterial
            ref={bodyMatRef}
            color="#301320"
            emissive="#FF5500"
            emissiveIntensity={0.15}
            metalness={0.85}
            roughness={0.25}
          />
        </RoundedBox>
        {[-0.15, 0.15].map((x) => (
          <mesh key={x} position={[x, 0.34, 0]} castShadow>
            <capsuleGeometry args={[0.085, 0.44, 6, 10]} />
            <meshStandardMaterial color="#1a1219" roughness={0.45} />
          </mesh>
        ))}
        <mesh position={[0, 1.5, 0]} castShadow>
          <sphereGeometry args={[0.2, 14, 14]} />
          <meshStandardMaterial color="#4a1829" metalness={0.85} roughness={0.22} />
        </mesh>
        <mesh position={[0, 1.52, 0.17]}>
          <boxGeometry args={[0.22, 0.06, 0.05]} />
          <meshStandardMaterial color={auraColor} emissive={auraColor} emissiveIntensity={3.5} />
        </mesh>

        {/* EMP / Blackwall ICE Dome */}
        <mesh ref={empRef} position={[0, 1.0, 0]} visible={false}>
          <sphereGeometry args={[0.92, 16, 12]} />
          <meshBasicMaterial
            color={isNetrunner ? '#FF003C' : '#00F0FF'}
            wireframe
            transparent
            opacity={0.42}
          />
        </mesh>

        <Html position={[0, 2.02, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
          <div
            className="whitespace-nowrap border bg-[#070B16]/92 px-2 py-0.5 text-[8px] font-bold tracking-widest"
            style={{ borderColor: auraColor, color: auraColor }}
          >
            {primitive === 'SUBJECT_SURRENDER'
              ? 'SURRENDERED'
              : archetype.replace(/_/g, ' ')}
          </div>
        </Html>
      </group>

      {/* Sandevistan Ghost Afterimage Trails */}
      {[0, 1, 2, 3].map((i) => (
        <mesh
          key={i}
          ref={(el) => {
            ghostRefs.current[i] = el;
          }}
          visible={false}
        >
          <capsuleGeometry args={[0.24, 1.05, 6, 8]} />
          <meshBasicMaterial
            color={i % 2 === 0 ? '#00F0FF' : '#FF9E00'}
            transparent
            opacity={0.35}
            wireframe
          />
        </mesh>
      ))}

      {/* Blackwall Automated Security Turrets */}
      {rtsCombatSim.turrets.map((turret, idx) => (
        <group
          key={idx}
          ref={(el) => {
            turretRefs.current[idx] = el;
          }}
          position={[turret.x, 0, turret.z]}
        >
          <mesh position={[0, 0.45, 0]} castShadow>
            <cylinderGeometry args={[0.24, 0.34, 0.9, 8]} />
            <meshStandardMaterial color="#1a2233" metalness={0.85} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.96, 0.2]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.06, 0.08, 0.5, 8]} />
            <meshStandardMaterial
              color={turret.hacked ? '#00F0FF' : '#FF003C'}
              emissive={turret.hacked ? '#00F0FF' : '#FF003C'}
              emissiveIntensity={2.6}
            />
          </mesh>
        </group>
      ))}

      {/* Civilian Hostage Node */}
      {primitive === 'HOSTAGE_STANDOFF' && (
        <group position={[rtsCombatSim.hostile.x + 0.95, 0, rtsCombatSim.hostile.z + 0.6]}>
          <mesh position={[0, 0.65, 0]}>
            <capsuleGeometry args={[0.16, 0.6, 6, 10]} />
            <meshStandardMaterial color="#FCEE0A" emissive="#FCEE0A" emissiveIntensity={0.6} />
          </mesh>
          <Html position={[0, 1.5, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
            <div className="border border-[#FCEE0A] bg-[#070B16]/92 px-1.5 py-0.5 text-[8px] font-bold text-[#FCEE0A]">
              CIVILIAN HOSTAGE
            </div>
          </Html>
        </group>
      )}
    </group>
  );
}

/**
 * Pooled 3D Projectiles & Impact Sparks rendered at 60 FPS with zero allocations.
 */
function ProjectilesAndSparksLayer() {
  const projRefs = useRef<Array<THREE.Mesh | null>>([]);
  const sparkRefs = useRef<Array<THREE.Mesh | null>>([]);

  useFrame(() => {
    rtsCombatSim.projectiles.forEach((p, idx) => {
      const m = projRefs.current[idx];
      if (!m) return;
      m.visible = p.active;
      if (p.active) {
        m.position.set(p.x, p.y, p.z);
        (m.material as THREE.MeshBasicMaterial).color.set(p.color);
      }
    });

    rtsCombatSim.sparks.forEach((s, idx) => {
      const m = sparkRefs.current[idx];
      if (!m) return;
      m.visible = s.active;
      if (s.active) {
        m.position.set(s.x, s.y, s.z);
        const sc = Math.max(0.2, s.life);
        m.scale.set(sc, sc, sc);
        (m.material as THREE.MeshBasicMaterial).color.set(s.color);
      }
    });
  });

  return (
    <group>
      {rtsCombatSim.projectiles.map((_, idx) => (
        <mesh
          key={`p-${idx}`}
          ref={(el) => {
            projRefs.current[idx] = el;
          }}
          visible={false}
        >
          <sphereGeometry args={[0.078, 6, 6]} />
          <meshBasicMaterial color="#FCEE0A" />
        </mesh>
      ))}
      {rtsCombatSim.sparks.map((_, idx) => (
        <mesh
          key={`s-${idx}`}
          ref={(el) => {
            sparkRefs.current[idx] = el;
          }}
          visible={false}
        >
          <boxGeometry args={[0.06, 0.06, 0.06]} />
          <meshBasicMaterial color="#FF9E00" />
        </mesh>
      ))}
    </group>
  );
}

function LiveEcgTelemetryStrip() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const agents = usePrecinctStore((s) => s.agents);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const render = (now: number) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#070B16';
      ctx.fillRect(0, 0, w, h);

      const live = usePrecinctStore.getState().agents;
      const ids: AgentId[] = ['vance', 'nyx', 'kael', 'sora'];
      const colW = w / 4;

      ids.forEach((id, idx) => {
        const a = live[id];
        const x0 = idx * colW;
        const speed = 0.04 + (a.cortisol / 100) * 0.06;
        const color = a.injured || a.chromeLoad >= 80 ? '#FF003C' : a.accentColor;

        ctx.strokeStyle = 'rgba(31, 43, 66, 0.8)';
        ctx.strokeRect(x0 + 1, 1, colW - 2, h - 2);

        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let x = 6; x < colW - 6; x += 2) {
          const phase = ((x + now * speed) % 34) / 34;
          const spike =
            phase > 0.42 && phase < 0.48
              ? -12
              : phase >= 0.48 && phase < 0.54
                ? 8
                : Math.sin(phase * Math.PI * 2) * 1.5;
          const py = h * 0.62 + spike;
          if (x === 6) ctx.moveTo(x0 + x, py);
          else ctx.lineTo(x0 + x, py);
        }
        ctx.stroke();

        ctx.fillStyle = color;
        ctx.font = 'bold 9px ui-monospace, monospace';
        ctx.fillText(
          `${a.name.toUpperCase()}  BPM ${72 + Math.round(a.cortisol * 0.9)}  CHR ${a.chromeLoad}%`,
          x0 + 8,
          13,
        );
      });

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [agents]);

  return (
    <canvas
      ref={canvasRef}
      width={880}
      height={44}
      className="h-11 w-full border-t border-[#1F2B42] bg-[#070B16]"
    />
  );
}

export function TacticalSatLinkScene({ incident }: { incident: ActiveIncident }) {
  const district = usePrecinctStore((s) => s.districts[incident.districtId]);
  const phase = incident.phases[incident.currentPhaseIndex];
  const primitive: ChoreographyPrimitive = phase?.primitive ?? 'PERIMETER_LOCK';
  const actorId: AgentId = phase?.actorId ?? 'vance';

  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  // Generate deterministic seeded district arena once per incident!
  const arena = useMemo(
    () => generateSeededArena(incident.districtId, incident.id),
    [incident.districtId, incident.id],
  );

  // Initialize continuous RTS encounter when incident changes
  useEffect(() => {
    rtsCombatSim.initEncounter(
      arena,
      incident.seed.archetype,
      incident.seed.complianceLikelihood,
    );
  }, [arena, incident.seed.archetype, incident.seed.complianceLikelihood]);

  // Smooth 5Hz HUD telemetry sync (Hostility, Compliance & non-overlapping Tactical Callouts)
  const [hudStats, setHudStats] = useState<{
    hostility: number;
    compliance: number;
    callouts: TacticalCallout[];
  }>({ hostility: 80, compliance: 15, callouts: [] });

  useEffect(() => {
    const id = window.setInterval(() => {
      setHudStats({
        hostility: Math.round(rtsCombatSim.hostility),
        compliance: Math.round(rtsCombatSim.compliance),
        callouts: [...rtsCombatSim.callouts],
      });
    }, 200);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="relative flex h-full w-full flex-col bg-[#060913]">
      {/* Top Sat-Link Live Status Header */}
      <div className="z-20 flex flex-wrap items-center justify-between gap-2 border-b border-[#FF003C]/50 bg-[#140914]/95 px-4 py-2 text-xs">
        <div className="flex items-center gap-2.5">
          <span className="h-2.5 w-2.5 animate-ping bg-[#FF003C]" />
          <span className="font-black tracking-[0.18em] text-[#FF003C]">
            SAT-LINK // {district.name.toUpperCase()}
          </span>
          <span className="border border-[#00F0FF]/50 bg-[#00F0FF]/15 px-2 py-0.5 text-[10px] font-bold text-[#00F0FF]">
            {arena.biome.label} [{arena.seedCode}]
          </span>
        </div>
        <div className="text-[10px] text-[#FCEE0A]">
          {incident.seed.subjectLabel} • {incident.approach ?? 'SURGICAL_BREACH'}
        </div>
      </div>

      {/* 3D Seeded Tactical Sector Viewport */}
      <div className="relative z-0 isolate min-h-0 flex-1">
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [9.5, 9.6, 11.2], fov: 36 }}
          gl={{ antialias: true }}
        >
          <color attach="background" args={[arena.biome.fogColor]} />
          <fog attach="fog" args={[arena.biome.fogColor, 18, 40]} />

          <ambientLight intensity={0.78} color={arena.biome.ambientColor} />
          <hemisphereLight args={[arena.biome.secondaryNeon, '#1b0f2e', 0.55]} />
          <directionalLight position={[10, 17, 9]} intensity={1.45} color="#e6f2ff" castShadow />
          <pointLight position={[0, 4.2, -4.0]} color="#FF003C" intensity={2.4} distance={12} />
          <pointLight position={[0, 4.2, 2.6]} color={arena.biome.primaryNeon} intensity={2.0} distance={12} />

          <RtsSimAndAutoCamera primitive={primitive} actorId={actorId} controlsRef={controlsRef} />
          <SeededDistrictArena arena={arena} />
          <TacticalDropAv />

          {(['vance', 'nyx', 'kael', 'sora'] as AgentId[]).map((id) => (
            <RtsFieldOperative key={id} id={id} isActor={actorId === id} />
          ))}

          <RtsHostileCluster archetype={incident.seed.archetype} primitive={primitive} />
          <ProjectilesAndSparksLayer />

          <OrbitControls
            ref={controlsRef}
            makeDefault
            enableDamping
            dampingFactor={0.08}
            target={[0, 0.9, -0.8]}
            minDistance={6.5}
            maxDistance={21}
            minPolarAngle={Math.PI * 0.16}
            maxPolarAngle={Math.PI * 0.42}
          />
        </Canvas>

        {/* Dynamic Non-Overlapping Top-Left Target Hostility vs Compliance HUD */}
        <div className="cyber-clip-sm pointer-events-none absolute top-3 left-3 z-20 w-64 border border-[#1F2B42] bg-[#070B16]/88 p-2.5 backdrop-blur-xs">
          <div className="mb-1.5 flex items-center justify-between text-[9px] font-bold tracking-widest">
            <span className="text-[#00F0FF]">TARGET TELEMETRY</span>
            <span className="text-[#FCEE0A]">{primitive.replace(/_/g, ' ')}</span>
          </div>
          <div className="space-y-1.5">
            <div>
              <div className="mb-0.5 flex justify-between text-[9px]">
                <span className="text-[#FF003C]">HOSTILITY</span>
                <span className="font-bold text-[#FF003C]">{hudStats.hostility}%</span>
              </div>
              <div className="h-1.5 bg-[#1A2438]">
                <div
                  className="h-full bg-[#FF003C] transition-all duration-300"
                  style={{ width: `${hudStats.hostility}%` }}
                />
              </div>
            </div>
            <div>
              <div className="mb-0.5 flex justify-between text-[9px]">
                <span className="text-[#00FF9D]">COMPLIANCE</span>
                <span className="font-bold text-[#00FF9D]">{hudStats.compliance}%</span>
              </div>
              <div className="h-1.5 bg-[#1A2438]">
                <div
                  className="h-full bg-[#00FF9D] transition-all duration-300"
                  style={{ width: `${hudStats.compliance}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Dynamic Non-Overlapping Bottom-Left Live Tactical Event Ticker */}
        <div className="pointer-events-none absolute bottom-3 left-3 z-20 flex flex-col gap-1.5">
          {hudStats.callouts.map((c) => (
            <div
              key={c.id}
              className="cyber-clip-sm border bg-[#070B16]/90 px-2.5 py-1 text-[10px] font-bold tracking-wider shadow-md backdrop-blur-xs"
              style={{
                borderColor: `${c.accent}88`,
                borderLeftWidth: '3px',
                borderLeftColor: c.accent,
                color: c.accent,
              }}
            >
              {c.label}
            </div>
          ))}
        </div>
      </div>

      {/* Live Bio-Telemetry ECG Strip */}
      <LiveEcgTelemetryStrip />
    </div>
  );
}
