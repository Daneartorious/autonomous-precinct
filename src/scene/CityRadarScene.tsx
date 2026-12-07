import { useMemo, useRef, useState } from 'react';
import { Html, OrbitControls } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { AlertTriangle, Eye, Navigation } from 'lucide-react';
import * as THREE from 'three';
import { cognitiveEngine } from '../engine/cognitiveEngine';
import { kinematicsEngine } from '../engine/kinematics';
import { usePrecinctStore } from '../store/usePrecinctStore';
import type { DistrictId } from '../types/simulation';
import { ProceduralMaxTacAv } from './ProceduralMaxTacAv';
import { TacticalSatLinkScene } from './TacticalSatLinkScene';

interface District3DLayout {
  id: DistrictId;
  pos: [number, number];
  palette: string[];
  towers: Array<[number, number, number, number]>;
}

const DISTRICT_LAYOUT: District3DLayout[] = [
  {
    id: 'watson_industrial',
    pos: [-6.2, -4.6],
    palette: ['#FF9E00', '#00F0FF', '#FCEE0A'],
    towers: [
      [-0.8, -0.5, 0.78, 1.9],
      [0.6, -0.4, 0.92, 1.5],
      [-0.2, 0.7, 0.85, 2.3],
      [0.9, 0.6, 0.72, 1.3],
    ],
  },
  {
    id: 'kabuki_market',
    pos: [0.0, -5.8],
    palette: ['#FF2A85', '#00F0FF', '#FCEE0A'],
    towers: [
      [-0.7, -0.6, 0.72, 2.5],
      [0.4, -0.5, 0.68, 3.1],
      [-0.3, 0.5, 0.76, 2.2],
      [0.8, 0.4, 0.62, 2.7],
      [0.0, 0.0, 0.58, 3.5],
    ],
  },
  {
    id: 'westbrook',
    pos: [6.4, -4.2],
    palette: ['#FF2A85', '#9D4EDD', '#FCEE0A'],
    towers: [
      [-0.6, -0.4, 0.82, 2.9],
      [0.7, -0.5, 0.76, 3.4],
      [-0.2, 0.7, 0.72, 2.3],
      [0.8, 0.6, 0.68, 2.6],
    ],
  },
  {
    id: 'corpo_plaza',
    pos: [4.2, 1.8],
    palette: ['#00F0FF', '#FCEE0A', '#00FF9D'],
    towers: [
      [0.0, 0.0, 0.98, 4.8],
      [-1.0, -0.6, 0.78, 3.7],
      [1.0, -0.5, 0.82, 4.0],
      [-0.7, 0.9, 0.72, 3.3],
      [0.8, 0.8, 0.72, 3.5],
    ],
  },
  {
    id: 'heywood_glen',
    pos: [-5.6, 4.2],
    palette: ['#FCEE0A', '#FF9E00', '#00FF9D'],
    towers: [
      [-0.8, -0.4, 0.82, 2.4],
      [0.5, -0.5, 0.86, 2.8],
      [-0.1, 0.7, 0.76, 2.1],
      [0.9, 0.6, 0.72, 2.0],
    ],
  },
  {
    id: 'pacifica_edge',
    pos: [2.2, 6.2],
    palette: ['#FF003C', '#9D4EDD', '#FF9E00'],
    towers: [
      [-0.9, -0.3, 0.92, 1.6],
      [0.6, -0.4, 0.82, 1.3],
      [0.1, 0.7, 0.86, 1.8],
    ],
  },
];

function CityRadarTicker() {
  useFrame((_, delta) => {
    kinematicsEngine.step(delta, performance.now());
  });
  return null;
}

function SweepingRadarBeam() {
  const beamRef = useRef<THREE.Mesh | null>(null);
  useFrame(({ clock }) => {
    if (beamRef.current) {
      beamRef.current.rotation.z = -clock.getElapsedTime() * 0.75;
    }
  });

  return (
    <mesh ref={beamRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
      <circleGeometry args={[10.8, 48, 0, 0.45]} />
      <meshBasicMaterial
        color="#00F0FF"
        transparent
        opacity={0.18}
        side={THREE.DoubleSide}
        depthWrite={false}
      />
    </mesh>
  );
}

function FlyingCityAv() {
  const avRef = useRef<THREE.Group | null>(null);
  const shadowRef = useRef<THREE.Mesh | null>(null);
  const arcLineObj = useMemo(() => {
    const geom = new THREE.BufferGeometry();
    const mat = new THREE.LineBasicMaterial({ color: '#FCEE0A', transparent: true, opacity: 0.9 });
    return new THREE.Line(geom, mat);
  }, []);

  useFrame(() => {
    const av = kinematicsEngine.av;
    const active = Boolean(av.targetDistrictId && av.state !== 'DOCKED');

    if (avRef.current) avRef.current.visible = active;
    if (shadowRef.current) shadowRef.current.visible = active;
    arcLineObj.visible = active;

    if (!active || !av.targetDistrictId) return;
    const target = DISTRICT_LAYOUT.find((d) => d.id === av.targetDistrictId);
    if (!target) return;

    const p0 = new THREE.Vector3(0, 0.8, 0);
    const p2 = new THREE.Vector3(target.pos[0], 1.2, target.pos[1]);
    const p1 = new THREE.Vector3(target.pos[0] * 0.5, 5.8, target.pos[1] * 0.5);

    const curve = new THREE.QuadraticBezierCurve3(p0, p1, p2);
    arcLineObj.geometry.setFromPoints(curve.getPoints(28));

    const t = Math.max(0, Math.min(1, av.progress));
    const pos = curve.getPoint(t);
    const tangent = curve.getTangent(t);

    if (avRef.current) {
      avRef.current.position.copy(pos);
      const yaw = Math.atan2(tangent.x, tangent.z);
      avRef.current.rotation.set(0, av.state === 'RETURNING' ? yaw + Math.PI : yaw, 0);
    }
    if (shadowRef.current) {
      shadowRef.current.position.set(pos.x, 0.04, pos.z);
    }
  });

  return (
    <group>
      <primitive object={arcLineObj} />
      <mesh ref={shadowRef} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.58, 16]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.55} />
      </mesh>
      <group ref={avRef}>
        <ProceduralMaxTacAv scale={0.28} thrusterIntensity={1} />
      </group>
    </group>
  );
}

function DistrictCluster({
  layout,
  selected,
  onSelect,
}: {
  layout: District3DLayout;
  selected: boolean;
  onSelect: (id: DistrictId) => void;
}) {
  const district = usePrecinctStore((s) => s.districts[layout.id]);
  const domeRef = useRef<THREE.Mesh | null>(null);

  const threatRatio = district.threatIndex / 100;
  const densityScale = 0.55 + (district.civilianDensity / 100) * 0.85;

  useFrame(({ clock }) => {
    if (!domeRef.current) return;
    const pulse = 1 + Math.sin(clock.getElapsedTime() * (2.5 + threatRatio * 4)) * 0.08;
    domeRef.current.scale.set(pulse, pulse, pulse);
  });

  return (
    <group
      position={[layout.pos[0], 0, layout.pos[1]]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(layout.id);
      }}
    >
      {/* District Hex Base Pad */}
      <mesh position={[0, 0.07, 0]} receiveShadow>
        <cylinderGeometry args={[2.28, 2.44, 0.14, 6]} />
        <meshStandardMaterial
          color={selected ? '#232f4a' : '#141e33'}
          metalness={0.78}
          roughness={0.32}
        />
      </mesh>

      {/* Neon Perimeter Ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.15, 0]}>
        <ringGeometry args={[2.18, 2.38, 6]} />
        <meshStandardMaterial
          color={selected ? '#FCEE0A' : threatRatio > 0.5 ? '#FF003C' : layout.palette[0]}
          emissive={selected ? '#FCEE0A' : threatRatio > 0.5 ? '#FF003C' : layout.palette[0]}
          emissiveIntensity={selected ? 2.8 : 1.8}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Pulsing Crimson Threat Dome */}
      <mesh ref={domeRef} position={[0, 0.14, 0]}>
        <sphereGeometry args={[1.65 + threatRatio * 0.6, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
        <meshBasicMaterial
          color="#FF003C"
          transparent
          opacity={0.07 + threatRatio * 0.18}
          wireframe
        />
      </mesh>

      {/* Procedural Multi-Color Illuminated Megablocks */}
      {layout.towers.map(([ox, oz, w, baseH], idx) => {
        const h = baseH * densityScale;
        const accent = layout.palette[idx % layout.palette.length];
        return (
          <group key={idx} position={[ox, 0.14 + h * 0.5, oz]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[w, h, w]} />
              <meshStandardMaterial color="#18243d" metalness={0.8} roughness={0.26} />
            </mesh>
            {/* Glowing Vertical Neon Strip */}
            <mesh position={[0, 0, w * 0.51]}>
              <boxGeometry args={[0.1, h * 0.84, 0.025]} />
              <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={2.4} />
            </mesh>
            {/* Glowing Rooftop Cap */}
            <mesh position={[0, h * 0.51, 0]}>
              <boxGeometry args={[w * 0.85, 0.04, w * 0.85]} />
              <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.5} />
            </mesh>
          </group>
        );
      })}

      {/* Floating District Telemetry Tag */}
      <Html
        position={[0, 3.8, 0]}
        center
        zIndexRange={[5, 0]}
        style={{ pointerEvents: 'none', userSelect: 'none' }}
      >
        <div
          className="cyber-clip-sm whitespace-nowrap border bg-[#070B16]/94 px-2.5 py-0.5 text-center shadow-lg"
          style={{ borderColor: selected ? '#FCEE0A' : `${layout.palette[0]}88` }}
        >
          <div className="text-[9px] font-bold tracking-wider text-[#FCEE0A]">
            {district.name.toUpperCase()}
          </div>
          <div className="text-[8px] font-semibold text-[#00F0FF]">
            THR {district.threatIndex}% • HEAT {district.corporateHeat}%
          </div>
        </div>
      </Html>
    </group>
  );
}

export function CityRadarScene() {
  const districts = usePrecinctStore((s) => s.districts);
  const activeIncident = usePrecinctStore((s) => s.activeIncident);
  const [selectedDistrict, setSelectedDistrict] = useState<DistrictId>('kabuki_market');
  const [preferRadarDuringOp, setPreferRadarDuringOp] = useState(false);

  const activeDistrict = districts[selectedDistrict];
  const showSatLink =
    Boolean(activeIncident && activeIncident.stage === 'FIELD_ENGAGEMENT') &&
    !preferRadarDuringOp;

  if (showSatLink && activeIncident) {
    return (
      <div className="relative h-full w-full">
        <TacticalSatLinkScene incident={activeIncident} />
        <button
          type="button"
          onClick={() => setPreferRadarDuringOp(true)}
          className="cyber-clip-sm absolute right-4 bottom-14 z-30 flex items-center gap-1.5 border border-[#00F0FF] bg-[#070B16]/92 px-3 py-1.5 text-[10px] font-bold tracking-wider text-[#00F0FF] transition hover:bg-[#00F0FF] hover:text-[#070B16]"
        >
          <Eye className="h-3.5 w-3.5" />
          VIEW FULL CITY RADAR
        </button>
      </div>
    );
  }

  return (
    <div className="relative z-0 isolate h-full w-full overflow-hidden bg-[#070b18]">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0, 15.5, 17.5], fov: 36, near: 0.5, far: 120 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={['#080d1d']} />
        <fog attach="fog" args={['#080d1d', 26, 58]} />

        <ambientLight intensity={0.85} color="#9bb8eb" />
        <hemisphereLight args={['#52d1ff', '#2c1147', 0.6]} />
        <directionalLight position={[12, 18, 10]} intensity={1.5} color="#e2f0ff" castShadow />
        <pointLight position={[0, 4.5, 0]} color="#00F0FF" intensity={2.8} distance={20} />
        <pointLight position={[-8, 3, -6]} color="#FF2A85" intensity={1.8} distance={16} />

        <CityRadarTicker />

        {/* Night City Circular Tactical Base */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
          <circleGeometry args={[11.4, 64]} />
          <meshStandardMaterial color="#0f182c" metalness={0.74} roughness={0.36} />
        </mesh>

        {/* Concentric Holo-Rings */}
        {[3.8, 7.4, 11.1].map((r, i) => (
          <mesh key={r} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
            <ringGeometry args={[r - 0.06, r, 64]} />
            <meshBasicMaterial
              color={i === 2 ? '#FCEE0A' : '#00F0FF'}
              transparent
              opacity={i === 2 ? 0.45 : 0.34}
            />
          </mesh>
        ))}

        <SweepingRadarBeam />

        {/* Central MaxTac HQ Golden Beacon */}
        <group position={[0, 0.1, 0]}>
          <mesh position={[0, 0.48, 0]}>
            <octahedronGeometry args={[0.38, 0]} />
            <meshStandardMaterial color="#FCEE0A" emissive="#FCEE0A" emissiveIntensity={3.0} />
          </mesh>
          <Html position={[0, 1.4, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
            <div className="cyber-clip-sm border border-[#FCEE0A] bg-[#070B16]/94 px-2 py-0.5 text-[8px] font-bold tracking-widest text-[#FCEE0A]">
              MAXTAC HQ
            </div>
          </Html>
        </group>

        {/* 6 Clickable 2.5D Night City Districts */}
        {DISTRICT_LAYOUT.map((layout) => (
          <DistrictCluster
            key={layout.id}
            layout={layout}
            selected={selectedDistrict === layout.id}
            onSelect={setSelectedDistrict}
          />
        ))}

        <FlyingCityAv />

        <OrbitControls
          makeDefault
          enableDamping
          dampingFactor={0.08}
          target={[0, 0.5, 0]}
          minDistance={11}
          maxDistance={30}
          minPolarAngle={Math.PI * 0.16}
          maxPolarAngle={Math.PI * 0.42}
        />
      </Canvas>

      {/* Selected District Floating Tactical Card */}
      <div className="cyber-clip absolute right-4 bottom-4 z-20 w-80 border border-[#FCEE0A]/65 bg-[#070B16]/95 p-4 shadow-[0_0_32px_rgba(0,240,255,0.18)]">
        <div className="mb-1 flex items-center justify-between">
          <span className="text-xs font-bold tracking-wider text-[#FCEE0A]">
            {activeDistrict.name.toUpperCase()}
          </span>
          <span className="border border-[#00F0FF]/50 bg-[#00F0FF]/15 px-1.5 py-0.5 text-[9px] font-bold text-[#00F0FF]">
            {activeDistrict.code}
          </span>
        </div>
        <p className="mb-3 text-[11px] leading-snug text-[#9bb0d4]">
          {activeDistrict.signatureTrait}
        </p>
        <div className="mb-3 grid grid-cols-3 gap-1.5 text-center text-[10px]">
          <div className="border border-[#FF003C]/40 bg-[#FF003C]/10 py-1.5">
            <div className="text-[9px] text-[#9bb0d4]">THREAT</div>
            <div className="font-bold text-[#FF003C]">{activeDistrict.threatIndex}%</div>
          </div>
          <div className="border border-[#FF9E00]/40 bg-[#FF9E00]/10 py-1.5">
            <div className="text-[9px] text-[#9bb0d4]">HEAT</div>
            <div className="font-bold text-[#FF9E00]">{activeDistrict.corporateHeat}%</div>
          </div>
          <div className="border border-[#00F0FF]/40 bg-[#00F0FF]/10 py-1.5">
            <div className="text-[9px] text-[#9bb0d4]">CIVILIANS</div>
            <div className="font-bold text-[#00F0FF]">{activeDistrict.civilianDensity}%</div>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          {activeIncident && activeIncident.stage === 'FIELD_ENGAGEMENT' && (
            <button
              type="button"
              onClick={() => setPreferRadarDuringOp(false)}
              className="cyber-clip-sm flex w-full items-center justify-center gap-1.5 border border-[#FF003C] bg-[#FF003C]/20 py-2 text-[11px] font-bold tracking-wider text-[#FF003C] transition hover:bg-[#FF003C] hover:text-white"
            >
              <Eye className="h-3.5 w-3.5" />
              RETURN TO 3D SAT-LINK FEED
            </button>
          )}
          <button
            type="button"
            disabled={Boolean(activeIncident)}
            onClick={() => cognitiveEngine.spawnCityIncident(selectedDistrict, 82)}
            className="cyber-clip-sm flex w-full items-center justify-center gap-1.5 border border-[#FF003C] bg-[#FF003C]/20 py-2 text-[11px] font-bold tracking-wider text-[#FF003C] transition hover:bg-[#FF003C] hover:text-white disabled:opacity-40"
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            {activeIncident ? 'INCIDENT IN PROGRESS' : 'SPAWN CITY INCIDENT'}
          </button>
          <button
            type="button"
            disabled={Boolean(activeIncident)}
            onClick={() => kinematicsEngine.launchTestAvSortie(selectedDistrict)}
            className="cyber-clip-sm flex w-full items-center justify-center gap-1.5 border border-[#00F0FF] bg-[#00F0FF]/15 py-1.5 text-[10px] font-bold tracking-wider text-[#00F0FF] transition hover:bg-[#00F0FF] hover:text-[#070B16] disabled:opacity-40"
          >
            <Navigation className="h-3.5 w-3.5" />
            LAUNCH AV RECON SORTIE
          </button>
        </div>
      </div>
    </div>
  );
}
