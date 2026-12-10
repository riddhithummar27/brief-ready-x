"use client";

import React, { useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, RoundedBox, Sparkles } from "@react-three/drei";
import { SceneEnvironment } from "./SceneEnvironment";
import { WebGLErrorBoundary, useWebGLSupport } from "./WebGLGuard";

function GlowingMonolithRig() {
  const groupRef = useRef<THREE.Group>(null);
  const haloRef = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    if (groupRef.current) {
      const targetY = Math.sin(t * 0.45) * 0.25 + state.pointer.x * 0.45;
      const targetX = 0.08 - state.pointer.y * 0.24;
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetY, 1 - Math.exp(-5 * dt));
      groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetX, 1 - Math.exp(-5 * dt));
    }
    if (haloRef.current) {
      haloRef.current.rotation.z = t * 0.35;
    }
  });

  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight position={[5, 7, 6]} intensity={2.0} color="#FFFFFF" />
      <pointLight position={[-4, 1, 4]} intensity={3.2} color="#425CFF" distance={14} />
      <pointLight position={[4, -1, 4]} intensity={2.5} color="#65DCD0" distance={14} />
      <pointLight position={[0, 3, -3]} intensity={2.0} color="#D2F36B" distance={12} />
      <SceneEnvironment dark />

      <group ref={groupRef}>
        <Float speed={1.8} floatIntensity={0.25}>
          {/* Outer Glowing Glass Brief Plates */}
          <RoundedBox args={[2.55, 3.25, 0.08]} radius={0.14} position={[0, 0, -0.3]}>
            <meshPhysicalMaterial
              color="#425CFF"
              transmission={0.55}
              thickness={0.45}
              roughness={0.14}
              ior={1.48}
              transparent
              opacity={0.75}
              clearcoat={1}
            />
          </RoundedBox>
          <RoundedBox args={[2.45, 3.12, 0.09]} radius={0.13} position={[0, 0, 0]}>
            <meshPhysicalMaterial
              color="#1A2240"
              roughness={0.18}
              metalness={0.35}
              clearcoat={1}
            />
          </RoundedBox>
          <RoundedBox args={[2.5, 3.2, 0.06]} radius={0.14} position={[0, 0, 0.32]}>
            <meshPhysicalMaterial
              color="#E8E5FF"
              transmission={0.82}
              thickness={0.35}
              roughness={0.08}
              ior={1.5}
              transparent
              opacity={0.52}
              clearcoat={1}
            />
          </RoundedBox>

          {/* 4 Glowing Structured Strata Bars */}
          <RoundedBox args={[1.8, 0.24, 0.14]} radius={0.05} position={[0, 0.85, 0.14]}>
            <meshStandardMaterial color="#65DCD0" emissive="#65DCD0" emissiveIntensity={0.9} />
          </RoundedBox>
          <RoundedBox args={[1.8, 0.24, 0.14]} radius={0.05} position={[0, 0.3, 0.14]}>
            <meshStandardMaterial color="#C9BFFF" emissive="#C9BFFF" emissiveIntensity={0.75} />
          </RoundedBox>
          <RoundedBox args={[1.8, 0.24, 0.14]} radius={0.05} position={[0, -0.25, 0.14]}>
            <meshStandardMaterial color="#D2F36B" emissive="#D2F36B" emissiveIntensity={0.95} />
          </RoundedBox>
          <RoundedBox args={[1.8, 0.24, 0.14]} radius={0.05} position={[0, -0.8, 0.14]}>
            <meshStandardMaterial color="#FF7058" emissive="#FF7058" emissiveIntensity={0.85} />
          </RoundedBox>
        </Float>

        <mesh ref={haloRef} rotation={[1.18, 0.25, 0]}>
          <torusGeometry args={[2.45, 0.022, 16, 120]} />
          <meshStandardMaterial color="#65DCD0" emissive="#65DCD0" emissiveIntensity={1.1} />
        </mesh>
        <mesh rotation={[0.75, -0.45, 0.2]}>
          <torusGeometry args={[2.1, 0.015, 16, 100]} />
          <meshStandardMaterial color="#425CFF" emissive="#425CFF" emissiveIntensity={0.95} />
        </mesh>

        <Sparkles count={45} scale={[6, 5, 4]} size={2.6} speed={0.45} color="#D2F36B" opacity={0.75} />
      </group>
    </>
  );
}

function FinalCtaFallback() {
  return (
    <div className="w-full h-full flex items-center justify-center">
      <div className="w-64 h-80 rounded-3xl border border-[#65DCD0]/40 bg-[#1A2240]/90 p-6 shadow-glow flex flex-col justify-between">
        <div className="h-3 w-28 rounded-full bg-[#425CFF]" />
        <div className="space-y-3">
          <div className="h-6 rounded-xl bg-[#65DCD0]/85" />
          <div className="h-6 rounded-xl bg-[#C9BFFF]/85" />
          <div className="h-6 rounded-xl bg-[#D2F36B]/90" />
          <div className="h-6 rounded-xl bg-[#FF7058]/85" />
        </div>
        <div className="h-2.5 w-36 rounded-full bg-white/25" />
      </div>
    </div>
  );
}

export function FinalCtaScene3D() {
  const hasWebGL = useWebGLSupport();

  if (hasWebGL === false) {
    return <FinalCtaFallback />;
  }

  return (
    <WebGLErrorBoundary fallback={<FinalCtaFallback />}>
      <div className="w-full h-[380px] sm:h-[440px]" aria-label="Glowing 3D Structured Brief Object">
        {hasWebGL === true && (
          <Canvas dpr={[1, 2]} camera={{ position: [0, 0.1, 6.4], fov: 42 }} gl={{ antialias: true, alpha: true }}>
            <GlowingMonolithRig />
          </Canvas>
        )}
      </div>
    </WebGLErrorBoundary>
  );
}
