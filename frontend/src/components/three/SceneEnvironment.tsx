"use client";

import React from "react";
import { Environment, Lightformer } from "@react-three/drei";

/**
 * Procedural studio Lightformer environment so translucent glass and metallic materials
 * get crisp physical reflections without fetching external HDR files.
 */
export function SceneEnvironment({ dark = false }: { dark?: boolean }) {
  return (
    <Environment resolution={256}>
      <group rotation={[-Math.PI / 3, 0, 1]}>
        <Lightformer
          form="rect"
          intensity={dark ? 2.6 : 3.2}
          color={dark ? "#E8E5FF" : "#F7F5EF"}
          scale={[12, 6, 1]}
          position={[0, 6, -4]}
        />
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#425CFF"
          scale={[8, 4, 1]}
          position={[-6, 2, 3]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="circle"
          intensity={2.2}
          color="#65DCD0"
          scale={5}
          position={[6, -1, 4]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="ring"
          intensity={1.8}
          color="#FF7058"
          scale={4}
          position={[4, 4, -5]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.5}
          color="#D2F36B"
          scale={[6, 2, 1]}
          position={[0, -5, 2]}
          target={[0, 0, 0]}
        />
      </group>
    </Environment>
  );
}
