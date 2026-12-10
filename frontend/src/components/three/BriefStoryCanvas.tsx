"use client";

import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Float, Line, RoundedBox, Sparkles } from "@react-three/drei";
import { SceneEnvironment } from "./SceneEnvironment";
import { WebGLErrorBoundary, useWebGLSupport } from "./WebGLGuard";

export interface StoryScrollState {
  progress: number;
}

type FragCategory = "confirmed" | "unclear" | "missing" | "contradiction";

interface FragmentSpec {
  id: number;
  category: FragCategory;
  color: string;
  emissive: string;
  orbitAngle: number;
  orbitRadius: number;
  orbitY: number;
  chaosPos: [number, number, number];
  chaosRot: [number, number, number];
  alignedPos: [number, number, number];
  scale: [number, number, number];
  shape: "box" | "octa" | "hex" | "prism";
}

const FRAGMENTS: FragmentSpec[] = [
  // Confirmed (Aqua #65DCD0) -> Top-Left Stratum
  { id: 0, category: "confirmed", color: "#65DCD0", emissive: "#1E8F84", orbitAngle: 0.2, orbitRadius: 2.35, orbitY: 0.9, chaosPos: [-3.4, 1.9, 1.1], chaosRot: [1.2, 0.8, 0.4], alignedPos: [-0.88, 0.68, 0.08], scale: [0.56, 0.22, 0.14], shape: "box" },
  { id: 1, category: "confirmed", color: "#65DCD0", emissive: "#1E8F84", orbitAngle: 1.7, orbitRadius: 2.6, orbitY: -0.4, chaosPos: [-2.8, -1.6, 1.6], chaosRot: [0.5, 1.6, 0.9], alignedPos: [-0.88, 0.34, 0.08], scale: [0.56, 0.22, 0.14], shape: "box" },
  { id: 2, category: "confirmed", color: "#4FD1C5", emissive: "#1E8F84", orbitAngle: 3.1, orbitRadius: 2.25, orbitY: 1.35, chaosPos: [-1.4, 2.35, -0.7], chaosRot: [1.9, 0.4, 1.2], alignedPos: [-0.26, 0.68, 0.08], scale: [0.46, 0.22, 0.14], shape: "box" },
  { id: 3, category: "confirmed", color: "#65DCD0", emissive: "#1E8F84", orbitAngle: 4.5, orbitRadius: 2.5, orbitY: -1.1, chaosPos: [-3.8, 0.3, -0.8], chaosRot: [0.8, 2.1, 0.3], alignedPos: [-0.26, 0.34, 0.08], scale: [0.46, 0.22, 0.14], shape: "box" },

  // Unclear (Soft Lavender/Lilac #C9BFFF) -> Bottom-Left Stratum
  { id: 4, category: "unclear", color: "#C9BFFF", emissive: "#6E5CE6", orbitAngle: 0.9, orbitRadius: 2.7, orbitY: -0.9, chaosPos: [-2.1, -2.1, 0.4], chaosRot: [2.1, 0.7, 1.4], alignedPos: [-0.88, -0.34, 0.08], scale: [0.24, 0.24, 0.24], shape: "octa" },
  { id: 5, category: "unclear", color: "#E8E5FF", emissive: "#7C6AE6", orbitAngle: 2.4, orbitRadius: 2.4, orbitY: 0.6, chaosPos: [-0.9, -2.3, 1.5], chaosRot: [0.9, 1.8, 0.5], alignedPos: [-0.46, -0.34, 0.08], scale: [0.24, 0.24, 0.24], shape: "octa" },
  { id: 6, category: "unclear", color: "#C9BFFF", emissive: "#6E5CE6", orbitAngle: 3.9, orbitRadius: 2.8, orbitY: -0.2, chaosPos: [-3.2, -0.8, -1.2], chaosRot: [1.3, 2.4, 0.8], alignedPos: [-0.88, -0.72, 0.08], scale: [0.24, 0.24, 0.24], shape: "octa" },
  { id: 7, category: "unclear", color: "#B8ACFF", emissive: "#6E5CE6", orbitAngle: 5.3, orbitRadius: 2.3, orbitY: 1.2, chaosPos: [0.4, -2.2, -0.9], chaosRot: [0.4, 1.1, 2.2], alignedPos: [-0.46, -0.72, 0.08], scale: [0.24, 0.24, 0.24], shape: "octa" },

  // Missing (Lime #D2F36B) -> Top-Right Highlighted Beacon Stratum
  { id: 8, category: "missing", color: "#D2F36B", emissive: "#94B823", orbitAngle: 0.5, orbitRadius: 2.55, orbitY: 1.4, chaosPos: [2.5, 2.2, 0.9], chaosRot: [1.5, 1.1, 0.6], alignedPos: [0.42, 0.68, 0.14], scale: [0.23, 0.18, 0.23], shape: "hex" },
  { id: 9, category: "missing", color: "#D2F36B", emissive: "#94B823", orbitAngle: 2.1, orbitRadius: 2.85, orbitY: 0.1, chaosPos: [3.6, 1.1, -0.4], chaosRot: [0.7, 2.2, 1.3], alignedPos: [0.88, 0.68, 0.14], scale: [0.23, 0.18, 0.23], shape: "hex" },
  { id: 10, category: "missing", color: "#D2F36B", emissive: "#94B823", orbitAngle: 3.6, orbitRadius: 2.45, orbitY: -1.2, chaosPos: [1.6, 2.3, -1.3], chaosRot: [2.3, 0.3, 1.7], alignedPos: [0.42, 0.32, 0.14], scale: [0.23, 0.18, 0.23], shape: "hex" },
  { id: 11, category: "missing", color: "#D2F36B", emissive: "#94B823", orbitAngle: 5.0, orbitRadius: 2.65, orbitY: 0.5, chaosPos: [3.2, 0.1, 1.4], chaosRot: [1.1, 1.7, 2.0], alignedPos: [0.88, 0.32, 0.14], scale: [0.23, 0.18, 0.23], shape: "hex" },

  // Contradictions (Vivid Coral #FF7058) -> Bottom-Right Paired Conflict Stratum
  { id: 12, category: "contradiction", color: "#FF7058", emissive: "#C93D26", orbitAngle: 1.2, orbitRadius: 2.5, orbitY: -0.6, chaosPos: [2.9, -1.7, 1.2], chaosRot: [1.8, 0.9, 1.1], alignedPos: [0.36, -0.34, 0.14], scale: [0.42, 0.22, 0.18], shape: "prism" },
  { id: 13, category: "contradiction", color: "#FF7058", emissive: "#C93D26", orbitAngle: 2.8, orbitRadius: 2.75, orbitY: 0.8, chaosPos: [3.8, -0.7, -0.8], chaosRot: [0.6, 2.1, 1.6], alignedPos: [0.96, -0.34, 0.14], scale: [0.42, 0.22, 0.18], shape: "prism" },
  { id: 14, category: "contradiction", color: "#FF7058", emissive: "#C93D26", orbitAngle: 4.1, orbitRadius: 2.35, orbitY: -1.35, chaosPos: [1.9, -2.2, -0.7], chaosRot: [2.2, 1.4, 0.4], alignedPos: [0.36, -0.72, 0.14], scale: [0.42, 0.22, 0.18], shape: "prism" },
  { id: 15, category: "contradiction", color: "#FF7058", emissive: "#C93D26", orbitAngle: 5.7, orbitRadius: 2.6, orbitY: 0.2, chaosPos: [0.9, 1.6, 1.7], chaosRot: [1.0, 0.6, 2.3], alignedPos: [0.96, -0.72, 0.14], scale: [0.42, 0.22, 0.18], shape: "prism" },
];

const CONTRADICTION_PAIRS: Array<{ a: [number, number, number]; b: [number, number, number] }> = [
  { a: [0.36, -0.34, 0.24], b: [0.96, -0.34, 0.24] },
  { a: [0.36, -0.72, 0.24], b: [0.96, -0.72, 0.24] },
];

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function BriefObjectRig({ scrollState }: { scrollState: React.MutableRefObject<StoryScrollState> }) {
  const { viewport } = useThree();
  const rootRef = useRef<THREE.Group>(null);
  const sheetFrontRef = useRef<THREE.Group>(null);
  const sheetMidRef = useRef<THREE.Group>(null);
  const sheetBackRef = useRef<THREE.Group>(null);
  const ringOuterRef = useRef<THREE.Mesh>(null);
  const ringInnerRef = useRef<THREE.Mesh>(null);
  const fragRefs = useRef<Array<THREE.Mesh | null>>([]);
  const missingBeaconRef = useRef<THREE.Mesh>(null);
  const scanBeamRef = useRef<THREE.Mesh>(null);
  const conflictGroupRef = useRef<THREE.Group>(null);
  const conflictBead1Ref = useRef<THREE.Mesh>(null);
  const conflictBead2Ref = useRef<THREE.Mesh>(null);
  const smoothedProgress = useRef(0);

  const isWide = viewport.width > 8.2;

  const nodePositions = useMemo<[number, number, number][]>(
    () => [
      [-1.75, 1.25, 0.55],
      [1.75, 1.15, 0.45],
      [-1.85, -1.1, 0.4],
      [1.8, -1.15, 0.5],
      [0, 1.75, -0.35],
      [0, -1.75, -0.35],
    ],
    []
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const targetP = THREE.MathUtils.clamp(scrollState.current.progress, 0, 1);
    smoothedProgress.current = THREE.MathUtils.lerp(smoothedProgress.current, targetP, 1 - Math.exp(-7 * dt));
    const p = smoothedProgress.current;
    const t = state.clock.elapsedTime;

    // 0.00 - 0.25: Hero object | 0.25 - 0.55: Fracture | 0.55 - 1.00: Classify & Assemble
    const explode = smoothstep(0.20, 0.46, p) * (1 - smoothstep(0.68, 0.94, p));
    const assemble = smoothstep(0.52, 0.86, p);
    const lockIn = smoothstep(0.80, 0.98, p);
    const heroOrbitWeight = 1 - smoothstep(0.18, 0.40, p);
    const chaosWeight = smoothstep(0.20, 0.46, p) * (1 - assemble);

    // Position the stage slightly right during Hero, center for Problem & Transformation
    const targetStageX = isWide ? THREE.MathUtils.lerp(1.25, 0.0, smoothstep(0.12, 0.42, p)) : 0;
    if (rootRef.current) {
      rootRef.current.position.x = THREE.MathUtils.lerp(rootRef.current.position.x, targetStageX, 1 - Math.exp(-5 * dt));
      rootRef.current.position.y = Math.sin(t * 0.9) * 0.07;

      const baseYaw = THREE.MathUtils.lerp(Math.sin(t * 0.35) * 0.22 - 0.28, 0.14, lockIn);
      const pointerYaw = state.pointer.x * 0.28;
      const pointerPitch = -state.pointer.y * 0.18;
      rootRef.current.rotation.y = THREE.MathUtils.lerp(rootRef.current.rotation.y, baseYaw + pointerYaw, 1 - Math.exp(-5 * dt));
      rootRef.current.rotation.x = THREE.MathUtils.lerp(rootRef.current.rotation.x, 0.08 + pointerPitch, 1 - Math.exp(-5 * dt));
    }

    // Layered translucent sheets separate in Section 2 and seal back around the classified strata in Section 3
    if (sheetFrontRef.current && sheetMidRef.current && sheetBackRef.current) {
      sheetFrontRef.current.position.set(explode * 1.15, explode * 0.55, 0.34 + explode * 1.35 - lockIn * 0.04);
      sheetFrontRef.current.rotation.set(explode * 0.35, -explode * 0.45, explode * 0.18);

      sheetMidRef.current.position.set(-explode * 0.85, -explode * 0.35, 0.0);
      sheetMidRef.current.rotation.set(-explode * 0.22, explode * 0.32, -explode * 0.12);

      sheetBackRef.current.position.set(explode * 0.5, -explode * 0.65, -0.34 - explode * 1.25 + lockIn * 0.04);
      sheetBackRef.current.rotation.set(-explode * 0.38, -explode * 0.25, explode * 0.22);
    }

    // Orbital rings expand on fracture and stabilize as verification halos on assembly
    if (ringOuterRef.current && ringInnerRef.current) {
      const ringScale = 1 + explode * 0.42 - lockIn * 0.06;
      ringOuterRef.current.scale.setScalar(ringScale);
      ringOuterRef.current.rotation.z = t * 0.22;
      ringOuterRef.current.rotation.x = 1.12 + explode * 0.35;

      ringInnerRef.current.scale.setScalar(1 + explode * 0.28);
      ringInnerRef.current.rotation.z = -t * 0.3;
      ringInnerRef.current.rotation.y = 0.65 + p * 0.9;
    }

    // Update all 16 colorful requirement fragments
    FRAGMENTS.forEach((frag, idx) => {
      const mesh = fragRefs.current[idx];
      if (!mesh) return;

      const angle = frag.orbitAngle + t * (0.28 + (idx % 3) * 0.06);
      const orbitX = Math.cos(angle) * frag.orbitRadius;
      const orbitZ = Math.sin(angle) * frag.orbitRadius * 0.58;
      const orbitY = frag.orbitY + Math.sin(t * 1.2 + idx) * 0.14;

      const px =
        orbitX * heroOrbitWeight +
        frag.chaosPos[0] * chaosWeight +
        frag.alignedPos[0] * assemble;
      const py =
        orbitY * heroOrbitWeight +
        frag.chaosPos[1] * chaosWeight +
        frag.alignedPos[1] * assemble;
      const pz =
        orbitZ * heroOrbitWeight +
        frag.chaosPos[2] * chaosWeight +
        frag.alignedPos[2] * assemble;

      mesh.position.set(px, py, pz);

      const rx = (Math.sin(t * 0.8 + idx) * 0.35) * heroOrbitWeight + frag.chaosRot[0] * chaosWeight;
      const ry = (t * 0.45 + idx) * heroOrbitWeight + frag.chaosRot[1] * chaosWeight;
      const rz = (Math.cos(t * 0.7 + idx) * 0.25) * heroOrbitWeight + frag.chaosRot[2] * chaosWeight;
      mesh.rotation.set(rx, ry, rz);
    });

    // Animated 3D scanning beam sweeping across incoming requirements
    if (scanBeamRef.current) {
      scanBeamRef.current.position.y = Math.sin(t * 1.45) * 1.38;
      scanBeamRef.current.position.z = 0.42 + explode * 0.45;
    }

    // Missing decisions highlight beacon pulse during Section 3
    if (missingBeaconRef.current) {
      const showBeacon = smoothstep(0.62, 0.82, p);
      const pulse = 1 + Math.sin(t * 3.8) * 0.1;
      missingBeaconRef.current.scale.setScalar(Math.max(0.001, showBeacon * pulse));
      missingBeaconRef.current.rotation.z = t * 0.65;
    }

    // Contradiction animated tension lines + moving beads during Section 3
    if (conflictGroupRef.current) {
      const showConflict = smoothstep(0.66, 0.86, p);
      conflictGroupRef.current.scale.setScalar(Math.max(0.001, showConflict));
      if (conflictBead1Ref.current) {
        const u1 = (Math.sin(t * 3.2) + 1) * 0.5;
        conflictBead1Ref.current.position.set(THREE.MathUtils.lerp(0.36, 0.96, u1), -0.34, 0.26);
      }
      if (conflictBead2Ref.current) {
        const u2 = (Math.cos(t * 3.2) + 1) * 0.5;
        conflictBead2Ref.current.position.set(THREE.MathUtils.lerp(0.36, 0.96, u2), -0.72, 0.26);
      }
    }
  });

  return (
    <>
      <ambientLight intensity={0.75} />
      <directionalLight position={[6, 8, 6]} intensity={1.85} color="#FFFFFF" />
      <pointLight position={[-5, 2, 4]} intensity={2.2} color="#425CFF" distance={14} />
      <pointLight position={[5, -2, 4]} intensity={1.8} color="#65DCD0" distance={14} />
      <pointLight position={[0, 4, -4]} intensity={1.5} color="#FF7058" distance={12} />

      <SceneEnvironment />

      <group ref={rootRef}>
        {/* Precision Orbital Rings */}
        <mesh ref={ringOuterRef} rotation={[1.12, 0.2, 0]}>
          <torusGeometry args={[2.55, 0.016, 16, 120]} />
          <meshStandardMaterial color="#425CFF" emissive="#425CFF" emissiveIntensity={0.45} metalness={0.7} roughness={0.2} />
        </mesh>
        <mesh ref={ringInnerRef} rotation={[0.7, 0.65, 0.2]}>
          <torusGeometry args={[1.95, 0.012, 16, 100]} />
          <meshStandardMaterial color="#C9BFFF" emissive="#65DCD0" emissiveIntensity={0.35} metalness={0.6} roughness={0.25} />
        </mesh>

        {/* Back Translucent Brief Sheet */}
        <group ref={sheetBackRef} position={[0, 0, -0.34]}>
          <RoundedBox args={[2.65, 3.35, 0.08]} radius={0.14} smoothness={4}>
            <meshPhysicalMaterial
              color="#E8E5FF"
              transmission={0.62}
              thickness={0.4}
              roughness={0.18}
              ior={1.45}
              transparent
              opacity={0.78}
              clearcoat={1}
            />
          </RoundedBox>
          <RoundedBox args={[2.2, 0.14, 0.11]} radius={0.05} position={[0, 1.25, 0.03]}>
            <meshStandardMaterial color="#11162B" metalness={0.4} roughness={0.3} />
          </RoundedBox>
        </group>

        {/* Middle Core Structure Sheet */}
        <group ref={sheetMidRef} position={[0, 0, 0]}>
          <RoundedBox args={[2.5, 3.18, 0.07]} radius={0.13} smoothness={4}>
            <meshPhysicalMaterial
              color="#F7F5EF"
              transmission={0.7}
              thickness={0.45}
              roughness={0.12}
              ior={1.48}
              transparent
              opacity={0.82}
              clearcoat={1}
            />
          </RoundedBox>
          {/* Electric Blue Structural Spine */}
          <RoundedBox args={[0.1, 2.7, 0.1]} radius={0.03} position={[-1.06, 0, 0.04]}>
            <meshStandardMaterial color="#425CFF" emissive="#425CFF" emissiveIntensity={0.5} metalness={0.5} roughness={0.2} />
          </RoundedBox>
          {/* Verification Header Seal */}
          <RoundedBox args={[1.65, 0.12, 0.1]} radius={0.04} position={[0.05, 1.18, 0.05]}>
            <meshStandardMaterial color="#425CFF" emissive="#425CFF" emissiveIntensity={0.45} roughness={0.2} />
          </RoundedBox>
        </group>

        {/* Front Glass Cover Sheet */}
        <group ref={sheetFrontRef} position={[0, 0, 0.34]}>
          <RoundedBox args={[2.55, 3.22, 0.06]} radius={0.14} smoothness={4}>
            <meshPhysicalMaterial
              color="#FFFFFF"
              transmission={0.82}
              thickness={0.35}
              roughness={0.08}
              ior={1.5}
              transparent
              opacity={0.56}
              clearcoat={1}
              clearcoatRoughness={0.05}
            />
          </RoundedBox>
          <RoundedBox args={[0.75, 0.1, 0.08]} radius={0.03} position={[-0.65, 1.24, 0.03]}>
            <meshStandardMaterial color="#65DCD0" emissive="#65DCD0" emissiveIntensity={0.6} />
          </RoundedBox>
          <RoundedBox args={[0.55, 0.1, 0.08]} radius={0.03} position={[0.75, 1.24, 0.03]}>
            <meshStandardMaterial color="#D2F36B" emissive="#D2F36B" emissiveIntensity={0.55} />
          </RoundedBox>
        </group>

        {/* Connected Glowing Intelligence Nodes */}
        {nodePositions.map((pos, i) => (
          <group key={i}>
            <Float speed={2} floatIntensity={0.25}>
              <mesh position={pos}>
                <sphereGeometry args={[0.07, 16, 16]} />
                <meshStandardMaterial
                  color={i % 2 === 0 ? "#425CFF" : "#65DCD0"}
                  emissive={i % 2 === 0 ? "#425CFF" : "#65DCD0"}
                  emissiveIntensity={1.2}
                />
              </mesh>
            </Float>
            <Line
              points={[pos, [0, 0, 0]]}
              color={i % 2 === 0 ? "#425CFF" : "#C9BFFF"}
              lineWidth={1}
              transparent
              opacity={0.32}
            />
          </group>
        ))}

        {/* 16 Colorful Requirement Fragments */}
        {FRAGMENTS.map((frag, idx) => (
          <mesh
            key={frag.id}
            ref={(el) => {
              fragRefs.current[idx] = el;
            }}
            scale={frag.scale}
          >
            {frag.shape === "box" && <boxGeometry args={[1, 1, 1]} />}
            {frag.shape === "octa" && <octahedronGeometry args={[0.7, 0]} />}
            {frag.shape === "hex" && <cylinderGeometry args={[0.68, 0.68, 1, 6]} />}
            {frag.shape === "prism" && <boxGeometry args={[1, 1, 1]} />}
            <meshStandardMaterial
              color={frag.color}
              emissive={frag.emissive}
              emissiveIntensity={frag.category === "missing" ? 0.5 : 0.25}
              metalness={0.25}
              roughness={0.22}
            />
          </mesh>
        ))}

        {/* Animated 3D Requirement Scanning Beam */}
        <mesh ref={scanBeamRef} position={[0, 0, 0.42]}>
          <boxGeometry args={[2.85, 0.045, 0.14]} />
          <meshStandardMaterial
            color="#58C8E8"
            emissive="#58C8E8"
            emissiveIntensity={1.65}
            transparent
            opacity={0.82}
          />
        </mesh>

        {/* Missing Decisions Highlight Halo (Act 3) */}
        <mesh ref={missingBeaconRef} position={[0.65, 0.5, 0.22]} scale={0.001}>
          <torusGeometry args={[0.56, 0.025, 16, 64]} />
          <meshStandardMaterial color="#D2F36B" emissive="#D2F36B" emissiveIntensity={1.4} />
        </mesh>

        {/* Contradiction Animated Tension Arcs & Pulse Beads (Act 3) */}
        <group ref={conflictGroupRef} scale={0.001}>
          {CONTRADICTION_PAIRS.map((pair, idx) => (
            <Line
              key={idx}
              points={[pair.a, [0.66, pair.a[1] + 0.08, 0.34], pair.b]}
              color="#FF7058"
              lineWidth={2.2}
            />
          ))}
          <mesh ref={conflictBead1Ref} position={[0.66, -0.34, 0.26]}>
            <sphereGeometry args={[0.055, 16, 16]} />
            <meshStandardMaterial color="#FF7058" emissive="#FF7058" emissiveIntensity={1.8} />
          </mesh>
          <mesh ref={conflictBead2Ref} position={[0.66, -0.72, 0.26]}>
            <sphereGeometry args={[0.055, 16, 16]} />
            <meshStandardMaterial color="#D2F36B" emissive="#D2F36B" emissiveIntensity={1.8} />
          </mesh>
        </group>

        <Sparkles count={28} scale={[6.5, 5.5, 4]} size={2.2} speed={0.35} color="#425CFF" opacity={0.45} />
      </group>
    </>
  );
}

function BriefStoryFallback() {
  return (
    <div className="w-full h-full flex items-center justify-center p-6">
      <div className="relative w-72 sm:w-80 rounded-3xl border border-[#11162B]/15 bg-white/90 p-6 shadow-glow space-y-4">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] uppercase tracking-widest text-[#425CFF]">
            Brief Intelligence Object
          </span>
          <span className="w-2.5 h-2.5 rounded-full bg-[#65DCD0]" />
        </div>
        <div className="grid grid-cols-2 gap-2.5 text-xs font-mono">
          <div className="rounded-xl bg-[#65DCD0]/20 p-3 text-[#11162B]">Confirmed</div>
          <div className="rounded-xl bg-[#E8E5FF] p-3 text-[#11162B]">Unclear</div>
          <div className="rounded-xl bg-[#D2F36B]/45 p-3 text-[#11162B]">Missing</div>
          <div className="rounded-xl bg-[#FF7058]/20 p-3 text-[#11162B]">Contradictions</div>
        </div>
      </div>
    </div>
  );
}

export function BriefStoryCanvas({
  scrollState,
}: {
  scrollState: React.MutableRefObject<StoryScrollState>;
}) {
  const hasWebGL = useWebGLSupport();

  if (hasWebGL === false) {
    return <BriefStoryFallback />;
  }

  return (
    <WebGLErrorBoundary fallback={<BriefStoryFallback />}>
      <div className="w-full h-full" aria-label="Interactive 3D Brief Intelligence Scene">
        {hasWebGL === true && (
          <Canvas
            dpr={[1, 2]}
            camera={{ position: [0, 0.1, 7.6], fov: 42 }}
            gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
          >
            <BriefObjectRig scrollState={scrollState} />
          </Canvas>
        )}
      </div>
    </WebGLErrorBoundary>
  );
}
