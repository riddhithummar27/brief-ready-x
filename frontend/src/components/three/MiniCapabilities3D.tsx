"use client";

import React, { useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, Line, OrbitControls, RoundedBox } from "@react-three/drei";
import { SceneEnvironment } from "./SceneEnvironment";
import { WebGLErrorBoundary, useWebGLSupport } from "./WebGLGuard";

function PrismRig({ hovered }: { hovered: boolean }) {
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    if (groupRef.current) {
      const speed = hovered ? 0.95 : 0.35;
      groupRef.current.rotation.y += dt * speed;
      groupRef.current.rotation.x = THREE.MathUtils.lerp(
        groupRef.current.rotation.x,
        0.25 - state.pointer.y * 0.25,
        1 - Math.exp(-5 * dt)
      );
    }
    if (ringRef.current) {
      ringRef.current.rotation.z = -t * 0.55;
    }
  });

  const nodes: Array<{ pos: [number, number, number]; color: string }> = [
    { pos: [1.35, 0.5, 0.2], color: "#65DCD0" },
    { pos: [-1.35, -0.45, 0.3], color: "#425CFF" },
    { pos: [0.35, -1.15, -0.5], color: "#D2F36B" },
    { pos: [-0.45, 1.15, -0.4], color: "#FF7058" },
  ];

  return (
    <>
      <ambientLight intensity={0.85} />
      <directionalLight position={[4, 6, 5]} intensity={1.7} />
      <pointLight position={[-4, -2, 3]} intensity={1.8} color="#425CFF" />
      <SceneEnvironment />

      <group ref={groupRef}>
        <Float speed={2} floatIntensity={0.2}>
          <mesh>
            <octahedronGeometry args={[1.05, 0]} />
            <meshPhysicalMaterial
              color="#E8E5FF"
              transmission={0.78}
              thickness={0.7}
              roughness={0.1}
              ior={1.52}
              clearcoat={1}
              transparent
              opacity={0.82}
            />
          </mesh>
          <mesh scale={0.52}>
            <octahedronGeometry args={[1, 0]} />
            <meshStandardMaterial color="#425CFF" emissive="#425CFF" emissiveIntensity={0.9} wireframe />
          </mesh>
        </Float>

        <mesh ref={ringRef} rotation={[1.25, 0.3, 0]}>
          <torusGeometry args={[1.5, 0.022, 16, 80]} />
          <meshStandardMaterial color="#65DCD0" emissive="#65DCD0" emissiveIntensity={0.65} />
        </mesh>

        {nodes.map((n, idx) => (
          <group key={idx}>
            <mesh position={n.pos}>
              <sphereGeometry args={[0.11, 16, 16]} />
              <meshStandardMaterial color={n.color} emissive={n.color} emissiveIntensity={0.8} />
            </mesh>
            <Line points={[n.pos, [0, 0, 0]]} color={n.color} lineWidth={1.4} transparent opacity={0.65} />
          </group>
        ))}
      </group>
    </>
  );
}

export function SourcePrism3D() {
  const hasWebGL = useWebGLSupport();
  const [hovered, setHovered] = useState(false);

  if (!hasWebGL) {
    return (
      <div className="w-full h-56 rounded-2xl bg-gradient-to-br from-[#E8E5FF]/70 to-[#65DCD0]/25 border border-[#11162B]/10 flex items-center justify-center">
        <div className="w-20 h-20 rotate-45 rounded-2xl border-2 border-[#425CFF] bg-white/80 shadow-glow" />
      </div>
    );
  }

  return (
    <WebGLErrorBoundary fallback={<div className="w-full h-56 rounded-2xl bg-[#E8E5FF]/50" />}>
      <div
        className="w-full h-60 cursor-grab active:cursor-grabbing"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        <Canvas dpr={[1, 2]} camera={{ position: [0, 0, 4.4], fov: 40 }} gl={{ antialias: true, alpha: true }}>
          <PrismRig hovered={hovered} />
        </Canvas>
      </div>
    </WebGLErrorBoundary>
  );
}

function DependencyRig() {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    if (groupRef.current) {
      groupRef.current.rotation.y += dt * 0.22;
    }
  });

  const nodes: Array<{ pos: [number, number, number]; color: string; size: number }> = [
    { pos: [0, 0.2, 0], color: "#425CFF", size: 0.28 },
    { pos: [-1.35, 0.75, 0.45], color: "#65DCD0", size: 0.2 },
    { pos: [1.3, 0.6, -0.35], color: "#D2F36B", size: 0.22 },
    { pos: [-1.1, -0.85, -0.45], color: "#C9BFFF", size: 0.19 },
    { pos: [1.25, -0.8, 0.5], color: "#FF7058", size: 0.22 },
    { pos: [0.1, 1.35, 0.2], color: "#65DCD0", size: 0.17 },
  ];

  const edges: Array<[number, number, string]> = [
    [0, 1, "#65DCD0"],
    [0, 2, "#D2F36B"],
    [0, 3, "#C9BFFF"],
    [0, 4, "#FF7058"],
    [0, 5, "#425CFF"],
    [1, 5, "#65DCD0"],
    [2, 4, "#FF7058"],
  ];

  return (
    <>
      <ambientLight intensity={0.8} />
      <directionalLight position={[5, 5, 5]} intensity={1.6} />
      <pointLight position={[-4, 2, 4]} intensity={1.6} color="#425CFF" />
      <SceneEnvironment dark />

      <group ref={groupRef}>
        {nodes.map((n, idx) => (
          <Float key={idx} speed={1.8} floatIntensity={0.12}>
            <group position={n.pos}>
              <RoundedBox args={[n.size * 1.6, n.size * 1.6, n.size * 1.6]} radius={0.05}>
                <meshStandardMaterial color={n.color} emissive={n.color} emissiveIntensity={0.55} roughness={0.2} metalness={0.35} />
              </RoundedBox>
            </group>
          </Float>
        ))}

        {edges.map(([a, b, col], idx) => (
          <Line key={idx} points={[nodes[a].pos, nodes[b].pos]} color={col} lineWidth={1.8} transparent opacity={0.75} />
        ))}
      </group>
      <OrbitControls enableZoom={false} enablePan={false} autoRotate autoRotateSpeed={0.8} />
    </>
  );
}

export function DependencyGraph3D() {
  const hasWebGL = useWebGLSupport();

  if (!hasWebGL) {
    return (
      <div className="w-full h-64 rounded-2xl bg-[#11162B] border border-white/10 flex items-center justify-center text-xs font-mono text-[#65DCD0]">
        3D Dependency Intelligence Graph
      </div>
    );
  }

  return (
    <WebGLErrorBoundary fallback={<div className="w-full h-64 rounded-2xl bg-[#11162B]" />}>
      <div className="w-full h-64 cursor-grab active:cursor-grabbing">
        <Canvas dpr={[1, 2]} camera={{ position: [0, 0.2, 4.7], fov: 42 }} gl={{ antialias: true, alpha: true }}>
          <DependencyRig />
        </Canvas>
      </div>
    </WebGLErrorBoundary>
  );
}
