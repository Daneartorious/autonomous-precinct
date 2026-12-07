import { useEffect, useMemo, useRef } from 'react';
import { Html, OrbitControls, RoundedBox } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { usePrecinctStore } from '../store/usePrecinctStore';
import type { ActiveIncident, AgentId, ChoreographyPrimitive } from '../types/simulation';
import { ProceduralMaxTacAv } from './ProceduralMaxTacAv';
import {
  KaelMantisBlade,
  NyxSmartSmg,
  SoraBioScanner,
  SoraSedativePistol,
  VanceBullpupRifle,
} from './ProceduralWeapons';
import { createHangarConcreteTexture } from './textures';

const HOSTILE_POS = new THREE.Vector3(0, 0, -3.6);

const SQUAD_POSITIONS: Record<AgentId, [number, number, number]> = {
  vance: [-2.4, 0, 2.2],
  nyx: [2.6, 0, 2.4],
  kael: [-0.8, 0, 1.4],
  sora: [1.4, 0, 3.2],
};

/**
 * Animated Combat Operative with Active Weapon & Tool Choreography in 3D Field Ops.
 */
function FieldOperative({
  id,
  primitive,
  isActor,
}: {
  id: AgentId;
  primitive: ChoreographyPrimitive;
  isActor: boolean;
}) {
  const groupRef = useRef<THREE.Group | null>(null);
  const vanceRifleRef = useRef<THREE.Group | null>(null);
  const muzzleRef = useRef<THREE.Mesh | null>(null);
  const tracerRef = useRef<THREE.Mesh | null>(null);
  const slashArcRef = useRef<THREE.Mesh | null>(null);
  const pulseRingRef = useRef<THREE.Mesh | null>(null);
  const tetherLineObj = useMemo(() => {
    const geom = new THREE.BufferGeometry();
    const mat = new THREE.LineBasicMaterial({ color: '#00F0FF', transparent: true, opacity: 0.9 });
    return new THREE.Line(geom, mat);
  }, []);

  const base = SQUAD_POSITIONS[id];
  const palette =
    id === 'vance'
      ? { body: '#1c3563', accent: '#FCEE0A' }
      : id === 'nyx'
        ? { body: '#311f59', accent: '#FF2A85' }
        : id === 'kael'
          ? { body: '#451d2e', accent: '#FF003C' }
          : { body: '#d4e2f0', accent: '#00FF9D' };

  const firingBullet =
    (id === 'vance' &&
      (primitive === 'FIREFIGHT_EXCHANGE' ||
        primitive === 'PERIMETER_LOCK' ||
        (primitive === 'HOSTAGE_STANDOFF' && isActor))) ||
    (id === 'nyx' && primitive === 'FIREFIGHT_EXCHANGE');

  const kaelLunging =
    id === 'kael' &&
    (primitive === 'HEAVY_BREACH' ||
      primitive === 'ROGUE_ACTION' ||
      primitive === 'FIREFIGHT_EXCHANGE');

  const nyxHacking =
    id === 'nyx' &&
    (primitive === 'QUICKHACK_BREACH' || primitive === 'CYBERWARE_MELTDOWN');

  const soraActiveTool =
    id === 'sora' &&
    (primitive === 'DE_ESCALATION_TALK' ||
      primitive === 'SUBJECT_SURRENDER' ||
      primitive === 'SQUAD_INJURY');

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (!groupRef.current) return;

    // Kael high-speed Mantis Blade LUNGE dash & slash onto hostile!
    if (kaelLunging) {
      const cycle = (t * 0.95) % 1;
      // Fast dash forward (0..0.35), slash dwell (0.35..0.55), agile retreat (0.55..1)
      const lungeT =
        cycle < 0.35
          ? cycle / 0.35
          : cycle < 0.55
            ? 1
            : Math.max(0, 1 - (cycle - 0.55) / 0.45);
      const ease = lungeT * lungeT * (3 - 2 * lungeT);
      groupRef.current.position.set(
        THREE.MathUtils.lerp(base[0], HOSTILE_POS.x - 0.55, ease),
        Math.sin(ease * Math.PI) * 0.42,
        THREE.MathUtils.lerp(base[2], HOSTILE_POS.z + 0.85, ease),
      );
      if (slashArcRef.current) {
        slashArcRef.current.visible = cycle >= 0.3 && cycle <= 0.62;
        slashArcRef.current.rotation.z = (cycle - 0.3) * 9.0;
      }
    } else if (id === 'sora' && primitive === 'SQUAD_INJURY') {
      // Sora dashes to assist Kael/frontline operative with bio-scanner
      groupRef.current.position.set(
        THREE.MathUtils.lerp(base[0], SQUAD_POSITIONS.kael[0] + 0.75, 0.7),
        0,
        THREE.MathUtils.lerp(base[2], SQUAD_POSITIONS.kael[2] + 0.4, 0.7),
      );
    } else {
      groupRef.current.position.set(
        base[0] + Math.sin(t * 2.2 + id.length) * 0.12,
        0,
        base[2] + Math.cos(t * 1.9 + id.length) * 0.1,
      );
      if (slashArcRef.current) slashArcRef.current.visible = false;
    }

    // Face the hostile target
    const dx = HOSTILE_POS.x - groupRef.current.position.x;
    const dz = HOSTILE_POS.z - groupRef.current.position.z;
    groupRef.current.rotation.y = Math.atan2(dx, dz);

    // Vance Bullpup Rifle / Nyx Smart-SMG firing muzzle flash + recoil + flying tracer projectile!
    if (firingBullet) {
      const burst = (t * 5.2 + id.length) % 1;
      if (vanceRifleRef.current && id === 'vance') {
        // Aiming stance recoil kick along -Z
        vanceRifleRef.current.position.z = 0.28 - (burst < 0.2 ? 0.045 : 0);
      }
      if (muzzleRef.current) {
        muzzleRef.current.visible = burst < 0.25;
        const s = 0.8 + Math.random() * 0.6;
        muzzleRef.current.scale.set(s, s, s);
      }
      if (tracerRef.current) {
        tracerRef.current.visible = true;
        const start = groupRef.current.position.clone().add(new THREE.Vector3(0, 1.05, 0));
        const end = HOSTILE_POS.clone().add(new THREE.Vector3(0, 1.0, 0));
        const pos = start.lerp(end, burst);
        // Nyx Smart-SMG rounds curve slightly like Cyberpunk 2077 smart bullets!
        if (id === 'nyx') {
          pos.x += Math.sin(burst * Math.PI) * 0.75;
          pos.y += Math.sin(burst * Math.PI) * 0.45;
        }
        tracerRef.current.position.copy(pos);
      }
    } else if (id === 'sora' && primitive === 'SUBJECT_SURRENDER') {
      // Sora firing glowing emerald sedative dart from her Sedative Pistol
      const dartT = (t * 1.4) % 1;
      if (muzzleRef.current) muzzleRef.current.visible = dartT < 0.18;
      if (tracerRef.current) {
        tracerRef.current.visible = true;
        const start = groupRef.current.position.clone().add(new THREE.Vector3(0, 1.0, 0));
        const end = HOSTILE_POS.clone().add(new THREE.Vector3(0, 0.9, 0));
        tracerRef.current.position.copy(start.lerp(end, dartT));
      }
    } else {
      if (muzzleRef.current) muzzleRef.current.visible = false;
      if (tracerRef.current) tracerRef.current.visible = false;
    }

    // Nyx Quickhack Data-Tether Beam curving from Wrist Holo-Deck to Cyberpsycho
    tetherLineObj.visible = nyxHacking;
    if (nyxHacking) {
      const p0 = groupRef.current.position.clone().add(new THREE.Vector3(-0.2, 1.1, 0));
      const p2 = HOSTILE_POS.clone().add(new THREE.Vector3(0, 1.35, 0));
      const p1 = p0
        .clone()
        .lerp(p2, 0.5)
        .add(new THREE.Vector3(Math.sin(t * 9) * 0.5, 1.45 + Math.cos(t * 7) * 0.2, 0));
      const curve = new THREE.QuadraticBezierCurve3(p0, p1, p2);
      tetherLineObj.geometry.setFromPoints(curve.getPoints(22));
    }

    // Sora expanding Emerald De-Escalation / Bio-Heal Pulse Ring
    if (pulseRingRef.current) {
      pulseRingRef.current.visible = soraActiveTool;
      if (soraActiveTool) {
        const p = (t * 0.85) % 1;
        const s = 0.5 + p * 3.2;
        pulseRingRef.current.scale.set(s, s, 1);
      }
    }
  });

  return (
    <group>
      <group ref={groupRef} position={base}>
        {/* Ground Role Ring */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
          <ringGeometry args={[0.38, 0.48, 24]} />
          <meshBasicMaterial color={palette.accent} transparent opacity={isActor ? 0.95 : 0.55} />
        </mesh>

        {/* Compact Combat-Ready MaxTac Operative Body */}
        <RoundedBox
          args={[id === 'nyx' ? 0.52 : id === 'sora' ? 0.38 : 0.44, 0.62, 0.28]}
          radius={0.07}
          smoothness={3}
          position={[0, 0.88, 0]}
          castShadow
        >
          <meshStandardMaterial color={palette.body} metalness={0.72} roughness={0.3} />
        </RoundedBox>
        {/* Legs */}
        {[-0.12, 0.12].map((lx) => (
          <mesh key={lx} position={[lx, 0.32, 0]} castShadow>
            <capsuleGeometry args={[0.075, 0.42, 6, 10]} />
            <meshStandardMaterial color="#121826" roughness={0.5} />
          </mesh>
        ))}
        {/* 4-Optic MaxTac Combat Helmet */}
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

        {/* Active Sculpted Weapon + Two-Handed Aiming Arms for Vance */}
        {id === 'vance' && (
          <group>
            {/* Right Aiming Arm locked onto Pistol Grip */}
            <mesh position={[0.21, 0.99, 0.16]} rotation={[-1.42, -0.32, 0]} castShadow>
              <capsuleGeometry args={[0.055, 0.28, 6, 8]} />
              <meshStandardMaterial color="#243f70" metalness={0.65} roughness={0.32} />
            </mesh>
            {/* Left Support Arm reaching forward onto Barrel Handguard */}
            <mesh position={[-0.08, 1.0, 0.28]} rotation={[-1.48, 0.62, 0]} castShadow>
              <capsuleGeometry args={[0.055, 0.34, 6, 8]} />
              <meshStandardMaterial color="#243f70" metalness={0.65} roughness={0.32} />
            </mesh>
            {/* Rifle raised to right shoulder aiming straight at Hostile */}
            <group ref={vanceRifleRef} position={[0.14, 1.04, 0.28]}>
              <VanceBullpupRifle scale={1.04} showLaser />
              <mesh ref={muzzleRef} position={[0, 0.02, 0.6]} visible={false}>
                <sphereGeometry args={[0.15, 8, 8]} />
                <meshBasicMaterial color="#FCEE0A" />
              </mesh>
            </group>
          </group>
        )}

        {id === 'kael' && (
          <group position={[0, 1.05, 0.1]} rotation={[-1.0, 0, 0]}>
            <group position={[-0.32, 0, 0]}>
              <KaelMantisBlade side={-1} deployed />
            </group>
            <group position={[0.32, 0, 0]}>
              <KaelMantisBlade side={1} deployed />
            </group>
          </group>
        )}

        {id === 'nyx' && (
          <group position={[0.28, 0.96, 0.28]}>
            <NyxSmartSmg scale={1.05} />
            <mesh ref={muzzleRef} position={[0, 0.02, 0.32]} visible={false}>
              <sphereGeometry args={[0.12, 8, 8]} />
              <meshBasicMaterial color="#00F0FF" />
            </mesh>
          </group>
        )}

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
              <SoraBioScanner active={soraActiveTool} />
            </group>
          </>
        )}

        {/* Kael Thermal Slash Arc FX during Lunge */}
        {id === 'kael' && (
          <mesh ref={slashArcRef} position={[0, 0.95, 0.55]} rotation={[0.4, 0, 0]} visible={false}>
            <torusGeometry args={[0.72, 0.045, 8, 24, Math.PI * 1.15]} />
            <meshStandardMaterial color="#FF2A00" emissive="#FF5500" emissiveIntensity={3.6} />
          </mesh>
        )}

        {/* Sora Emerald De-Escalation / Bio-Heal Wave */}
        {id === 'sora' && (
          <mesh ref={pulseRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.08, 0]} visible={false}>
            <ringGeometry args={[0.45, 0.56, 32]} />
            <meshBasicMaterial color="#00FF9D" transparent opacity={0.75} side={THREE.DoubleSide} />
          </mesh>
        )}

        <Html position={[0, 1.82, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
          <div
            className="border bg-[#070B16]/90 px-1.5 py-0.5 text-[8px] font-bold tracking-widest"
            style={{ borderColor: palette.accent, color: palette.accent }}
          >
            {id.toUpperCase()}
          </div>
        </Html>
      </group>

      {/* World-Space Flying Tracer / Smart-Bullet / Sedative Dart */}
      <mesh ref={tracerRef} visible={false}>
        <sphereGeometry args={[0.075, 8, 8]} />
        <meshBasicMaterial
          color={id === 'vance' ? '#FCEE0A' : id === 'nyx' ? '#00F0FF' : '#00FF9D'}
        />
      </mesh>

      {/* World-Space Nyx Quickhack Data-Tether */}
      <primitive object={tetherLineObj} />
    </group>
  );
}

/**
 * 3D Cyberpsycho Hostile & Optional Civilian Hostage reacting dynamically to Choreography Primitives.
 */
function HostileAndCivilians({ primitive }: { primitive: ChoreographyPrimitive }) {
  const hostileRef = useRef<THREE.Group | null>(null);
  const auraRef = useRef<THREE.Mesh | null>(null);
  const empRef = useRef<THREE.Mesh | null>(null);

  const surrendered = primitive === 'SUBJECT_SURRENDER';
  const escaped = primitive === 'SUBJECT_ESCAPE';
  const meltdown = primitive === 'CYBERWARE_MELTDOWN';
  const hostage = primitive === 'HOSTAGE_STANDOFF';

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (!hostileRef.current) return;

    if (escaped) {
      hostileRef.current.position.set(
        HOSTILE_POS.x + ((t * 3.5) % 8) - 2,
        0,
        HOSTILE_POS.z - ((t * 2.4) % 5),
      );
    } else if (surrendered) {
      hostileRef.current.position.set(HOSTILE_POS.x, -0.35, HOSTILE_POS.z);
    } else {
      const jitter = meltdown ? (Math.random() - 0.5) * 0.25 : Math.sin(t * 3.5) * 0.15;
      hostileRef.current.position.set(HOSTILE_POS.x + jitter, 0, HOSTILE_POS.z);
    }

    if (auraRef.current) {
      const pulse = 1 + Math.sin(t * 6) * 0.14;
      auraRef.current.scale.set(pulse, pulse, 1);
    }

    if (empRef.current) {
      empRef.current.visible = meltdown || primitive === 'QUICKHACK_BREACH';
      const p = (t * 1.4) % 1;
      const s = 0.5 + p * 3.4;
      empRef.current.scale.set(s, s, s);
    }
  });

  const auraColor = surrendered
    ? '#00FF9D'
    : primitive === 'DE_ESCALATION_TALK'
      ? '#FF9E00'
      : '#FF003C';

  return (
    <group>
      <group ref={hostileRef} position={[HOSTILE_POS.x, 0, HOSTILE_POS.z]}>
        {/* Threat Aura Ring */}
        <mesh ref={auraRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
          <ringGeometry args={[0.55, 0.72, 28]} />
          <meshBasicMaterial color={auraColor} transparent opacity={0.85} side={THREE.DoubleSide} />
        </mesh>

        {/* Cyberpsycho Body */}
        <RoundedBox args={[0.56, 0.72, 0.34]} radius={0.08} smoothness={3} position={[0, 0.96, 0]} castShadow>
          <meshStandardMaterial color="#2e131e" metalness={0.85} roughness={0.25} />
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

        {/* EMP / Quickhack Glitch Sphere */}
        <mesh ref={empRef} position={[0, 1.0, 0]} visible={false}>
          <sphereGeometry args={[0.6, 16, 12]} />
          <meshBasicMaterial color="#00F0FF" wireframe transparent opacity={0.45} />
        </mesh>

        <Html position={[0, 2.02, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
          <div
            className="whitespace-nowrap border bg-[#070B16]/92 px-2 py-0.5 text-[8px] font-bold tracking-widest"
            style={{ borderColor: auraColor, color: auraColor }}
          >
            {surrendered ? 'SUBJECT // SURRENDERED' : escaped ? 'SUBJECT // FLEEING' : 'HOSTILE // CYBERPSYCHO'}
          </div>
        </Html>
      </group>

      {/* Civilian / Hostage Node when HOSTAGE_STANDOFF is active */}
      {hostage && (
        <group position={[HOSTILE_POS.x + 0.9, 0, HOSTILE_POS.z + 0.65]}>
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
 * Live Procedural Bio-Telemetry ECG Waveform Strip beneath the 3D Sat-Link Feed.
 */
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

  const tarmacTex = useMemo(() => createHangarConcreteTexture(4, 4), []);
  useEffect(() => {
    return () => tarmacTex.dispose();
  }, [tarmacTex]);

  return (
    <div className="relative flex h-full w-full flex-col bg-[#060913]">
      {/* Top Sat-Link Live Engagement Status Header */}
      <div className="z-20 flex flex-wrap items-center justify-between gap-2 border-b border-[#FF003C]/50 bg-[#140914]/95 px-4 py-2 text-xs">
        <div className="flex items-center gap-2.5">
          <span className="h-2.5 w-2.5 animate-ping bg-[#FF003C]" />
          <span className="font-black tracking-[0.18em] text-[#FF003C]">
            LIVE SAT-LINK // {district.name.toUpperCase()}
          </span>
          <span className="border border-[#00F0FF]/50 bg-[#00F0FF]/15 px-2 py-0.5 text-[10px] font-bold text-[#00F0FF]">
            {primitive}
          </span>
        </div>
        <div className="text-[10px] text-[#FCEE0A]">
          SUBJECT: {incident.seed.subjectLabel} • APPROACH: {incident.approach ?? 'SURGICAL_BREACH'}
        </div>
      </div>

      {/* 3D Tactical Sector Viewport */}
      <div className="relative z-0 isolate min-h-0 flex-1">
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [8.5, 9.2, 10.5], fov: 36 }}
          gl={{ antialias: true }}
        >
          <color attach="background" args={['#060913']} />
          <fog attach="fog" args={['#060913', 18, 38]} />

          <ambientLight intensity={0.75} color="#8ba8db" />
          <directionalLight position={[10, 16, 8]} intensity={1.4} color="#dcebff" castShadow />
          <pointLight position={[0, 4, -3.5]} color="#FF003C" intensity={2.4} distance={10} />
          <pointLight position={[0, 4, 2.5]} color="#00F0FF" intensity={2.0} distance={10} />

          {/* Night City Tactical Sector Ground */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[16, 16]} />
            <meshStandardMaterial map={tarmacTex} metalness={0.35} roughness={0.65} />
          </mesh>
          <gridHelper args={[16, 16, '#FF003C', '#1c2840']} position={[0, 0.015, 0]} />

          {/* Cyberpunk Street Cover Crates & Neon Barricades */}
          {[
            [-2.2, 0.45, 0.5],
            [2.4, 0.45, 0.3],
            [-3.8, 0.8, -2.5],
            [3.8, 0.8, -2.2],
          ].map(([cx, cy, cz], i) => (
            <RoundedBox
              key={i}
              args={[1.2, cy * 2, 0.65]}
              radius={0.04}
              smoothness={2}
              position={[cx, cy, cz]}
              castShadow
            >
              <meshStandardMaterial color="#1a2438" metalness={0.75} roughness={0.38} />
            </RoundedBox>
          ))}

          {/* Hovering MaxTac Manticore AV Overhead with Open Side Bay Doors & Spotlight Cone */}
          <group position={[0, 5.6, 0.8]}>
            <ProceduralMaxTacAv scale={0.55} thrusterIntensity={1.0} doorOpen={1} rotation={[0.08, Math.PI, 0]} />
            <mesh position={[0, -2.6, -1.6]} rotation={[0.35, 0, 0]}>
              <coneGeometry args={[2.8, 5.6, 20, 1, true]} />
              <meshBasicMaterial
                color="#00F0FF"
                transparent
                opacity={0.09}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
          </group>

          {/* 4 Active Combat Operatives Using Their Redesigned Weapons & Tools */}
          {(['vance', 'nyx', 'kael', 'sora'] as AgentId[]).map((id) => (
            <FieldOperative
              key={id}
              id={id}
              primitive={primitive}
              isActor={actorId === id}
            />
          ))}

          {/* Hostile Cyberpsycho & Optional Civilian Hostage */}
          <HostileAndCivilians primitive={primitive} />

          <OrbitControls
            makeDefault
            enableDamping
            target={[0, 0.8, -0.6]}
            minDistance={7}
            maxDistance={20}
            minPolarAngle={Math.PI * 0.16}
            maxPolarAngle={Math.PI * 0.42}
          />
        </Canvas>
      </div>

      {/* Live Bio-Telemetry ECG Strip */}
      <LiveEcgTelemetryStrip />
    </div>
  );
}
