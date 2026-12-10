"use client";

import React, { useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, Line, RoundedBox, Sparkles } from "@react-three/drei";
import { SceneEnvironment } from "./SceneEnvironment";
import { WebGLErrorBoundary, useWebGLSupport } from "./WebGLGuard";

interface OrbProps {
  depth?: "rapid" | "standard" | "deep";
  busy?: boolean;
  dark?: boolean;
  heightClass?: string;
}

const SATELLITES: Array<{ color: string; radius: number; speed: number; phase: number; yAmp: number }> = [
  { color: "#65DCD0", radius: 1.55, speed: 0.75, phase: 0.0, yAmp: 0.45 },
  { color: "#C9BFFF", radius: 1.72, speed: 0.62, phase: 1.6, yAmp: 0.55 },
  { color: "#D2F36B", radius: 1.48, speed: 0.88, phase: 3.1, yAmp: 0.4 },
  { color: "#FF7058", radius: 1.68, speed: 0.7, phase: 4.7, yAmp: 0.5 },
];

function OrbRig({
  depth = "standard",
  busy = false,
  dark = true,
}: {
  depth: "rapid" | "standard" | "deep";
  busy: boolean;
  dark: boolean;
}) {
  const rootRef = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Mesh>(null);
  const ringARef = useRef<THREE.Mesh>(null);
  const ringBRef = useRef<THREE.Mesh>(null);
  const satRefs = useRef<Array<THREE.Mesh | null>>([]);

  const speedMult = busy ? 2.4 : depth === "deep" ? 1.45 : depth === "rapid" ? 0.75 : 1.0;
  const ringScale = depth === "deep" ? 1.12 : depth === "rapid" ? 0.92 : 1.0;

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    if (rootRef.current) {
      rootRef.current.rotation.y += dt * 0.35 * speedMult;
      const targetX = 0.12 - state.pointer.y * 0.28;
      const targetZ = state.pointer.x * 0.18;
      rootRef.current.rotation.x = THREE.MathUtils.lerp(rootRef.current.rotation.x, targetX, 1 - Math.exp(-5 * dt));
      rootRef.current.rotation.z = THREE.MathUtils.lerp(rootRef.current.rotation.z, targetZ, 1 - Math.exp(-5 * dt));
    }

    if (coreRef.current) {
      coreRef.current.rotation.y -= dt * 0.6 * speedMult;
      coreRef.current.rotation.x += dt * 0.3 * speedMult;
    }

    if (ringARef.current && ringBRef.current) {
      ringARef.current.scale.setScalar(THREE.MathUtils.lerp(ringARef.current.scale.x, ringScale, 1 - Math.exp(-6 * dt)));
      ringARef.current.rotation.z = t * 0.5 * speedMult;
      ringBRef.current.rotation.z = -t * 0.42 * speedMult;
    }

    SATELLITES.forEach((sat, idx) => {
      const mesh = satRefs.current[idx];
      if (!mesh) return;
      const angle = sat.phase + t * sat.speed * speedMult;
      mesh.position.set(
        Math.cos(angle) * sat.radius,
        Math.sin(angle * 1.3) * sat.yAmp,
        Math.sin(angle) * sat.radius * 0.72
      );
      mesh.rotation.x = t * 0.9 + idx;
      mesh.rotation.y = t * 1.1 + idx;
    });
  });

  return (
    <>
      <ambientLight intensity={dark ? 0.65 : 0.85} />
      <directionalLight position={[5, 6, 5]} intensity={1.9} color="#FFFFFF" />
      <pointLight position={[-4, 2, 4]} intensity={2.4} color="#425CFF" />
      <pointLight position={[4, -2, 3]} intensity={2.0} color="#65DCD0" />
      <SceneEnvironment dark={dark} />

      <group ref={rootRef}>
        <Float speed={2} floatIntensity={0.22}>
          {/* Translucent Outer Crystal */}
          <mesh>
            <icosahedronGeometry args={[0.92, 0]} />
            <meshPhysicalMaterial
              color="#E8E5FF"
              transmission={0.78}
              thickness={0.65}
              roughness={0.1}
              ior={1.52}
              clearcoat={1}
              transparent
              opacity={0.85}
            />
          </mesh>

          {/* Inner Glowing Intelligence Core */}
          <mesh ref={coreRef} scale={0.56}>
            <octahedronGeometry args={[1, 0]} />
            <meshStandardMaterial
              color={busy ? "#D2F36B" : "#425CFF"}
              emissive={busy ? "#D2F36B" : "#425CFF"}
              emissiveIntensity={1.15}
              wireframe
            />
          </mesh>

          {/* Center Layered Sheet Accent */}
          <RoundedBox args={[0.45, 0.58, 0.08]} radius={0.03}>
            <meshStandardMaterial color="#65DCD0" emissive="#65DCD0" emissiveIntensity={0.55} metalness={0.4} roughness={0.2} />
          </RoundedBox>
        </Float>

        <mesh ref={ringARef} rotation={[1.15, 0.25, 0]}>
          <torusGeometry args={[1.45, 0.02, 16, 90]} />
          <meshStandardMaterial color="#65DCD0" emissive="#65DCD0" emissiveIntensity={0.85} />
        </mesh>
        <mesh ref={ringBRef} rotation={[0.55, -0.75, 0.2]}>
          <torusGeometry args={[1.25, 0.015, 16, 80]} />
          <meshStandardMaterial color="#D2F36B" emissive="#D2F36B" emissiveIntensity={0.75} />
        </mesh>

        {SATELLITES.map((sat, idx) => (
          <mesh
            key={sat.color + idx}
            ref={(el) => {
              satRefs.current[idx] = el;
            }}
          >
            <boxGeometry args={[0.2, 0.2, 0.2]} />
            <meshStandardMaterial color={sat.color} emissive={sat.color} emissiveIntensity={0.65} roughness={0.22} metalness={0.3} />
          </mesh>
        ))}

        <Line
          points={[
            [-1.35, 0.3, 0],
            [0, 0, 0],
            [1.35, -0.3, 0],
          ]}
          color="#425CFF"
          lineWidth={1.2}
          transparent
          opacity={0.45}
        />

        <Sparkles count={24} scale={[4.2, 3.6, 3.2]} size={2.2} speed={busy ? 1.2 : 0.45} color="#D2F36B" opacity={0.7} />
      </group>
    </>
  );
}

function OrbFallback() {
  return (
    <div className="w-full h-full flex items-center justify-center">
      <div className="relative w-28 h-28 rounded-3xl bg-gradient-to-br from-[#425CFF] via-[#65DCD0] to-[#D2F36B] p-[2px] shadow-glow">
        <div className="w-full h-full rounded-3xl bg-[#11162B] flex items-center justify-center">
          <div className="w-12 h-12 rotate-45 rounded-xl border-2 border-[#65DCD0] bg-[#425CFF]/30" />
        </div>
      </div>
    </div>
  );
}

export function WorkspaceOrb3D({
  depth = "standard",
  busy = false,
  dark = true,
  heightClass = "h-48",
}: OrbProps) {
  const hasWebGL = useWebGLSupport();

  if (hasWebGL === false) {
    return (
      <div className={`w-full ${heightClass}`}>
        <OrbFallback />
      </div>
    );
  }

  return (
    <WebGLErrorBoundary
      fallback={
        <div className={`w-full ${heightClass}`}>
          <OrbFallback />
        </div>
      }
    >
      <div className={`w-full ${heightClass}`} aria-label="3D Intelligence Engine Core">
        {hasWebGL === true && (
          <Canvas dpr={[1, 2]} camera={{ position: [0, 0, 4.3], fov: 40 }} gl={{ antialias: true, alpha: true }}>
            <OrbRig depth={depth} busy={busy} dark={dark} />
          </Canvas>
        )}
      </div>
    </WebGLErrorBoundary>
  );
}
