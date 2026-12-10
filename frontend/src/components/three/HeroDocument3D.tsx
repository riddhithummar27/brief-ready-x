"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { WebGLErrorBoundary, useWebGLSupport } from "./WebGLGuard";

function Hero3DFallback() {
  return (
    <div className="w-full h-[460px] flex items-center justify-center p-6">
      <div className="relative w-80 rounded-xl bg-white border border-[#E2E6F0] shadow-soft p-6 flex flex-col gap-3">
        <div className="flex items-center justify-between border-b border-[#E2E6F0] pb-2">
          <span className="font-mono text-[10px] font-semibold text-[#798398]">
            CLIENT REQUEST • RAW TEXT
          </span>
          <span className="font-mono text-[10px] font-semibold text-[#E45D68]">SCANNED</span>
        </div>
        <p className="text-xs font-bold text-[#172443]">Subject: New E-Commerce Platform</p>
        <p className="text-xs leading-relaxed text-[#20283A]">
          Hi team, we need a{" "}
          <span className="px-1 rounded bg-[#FFEDEC] text-[#AA3240] font-semibold">modern website</span>{" "}
          <span className="px-1 rounded bg-[#FFEDEC] text-[#AA3240] font-semibold">
            similar to Amazon
          </span>
          . Users should log in, use a{" "}
          <span className="px-1 rounded bg-[#FFEDEC] text-[#AA3240] font-semibold">
            simple payment system
          </span>
          , and track orders.
        </p>
        <p className="text-xs leading-relaxed text-[#20283A]">
          Only admins can view reports, though every registered user can download reports. We need
          the launch ready{" "}
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#E45D68] text-white font-bold">
            ASAP ?
          </span>
        </p>
        <div className="h-1 w-full rounded bg-[#58C8E8]" />
      </div>
    </div>
  );
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

interface TextSegment {
  text: string;
  flagged?: boolean;
}

const PARAGRAPH_LINES: Array<{ y: number; size?: number; weight?: string; segments: TextSegment[] }> = [
  {
    y: 310,
    size: 29,
    segments: [
      { text: "Hi team, we need a " },
      { text: "modern website", flagged: true },
      { text: " that feels" },
    ],
  },
  {
    y: 368,
    size: 29,
    segments: [
      { text: "similar to Amazon", flagged: true },
      { text: " where customers browse and" },
    ],
  },
  {
    y: 426,
    size: 29,
    segments: [{ text: "buy products quickly from desktop or mobile." }],
  },
  {
    y: 526,
    size: 29,
    segments: [
      { text: "Users should log in, check out with a " },
      { text: "simple", flagged: true },
    ],
  },
  {
    y: 584,
    size: 29,
    segments: [
      { text: "payment system", flagged: true },
      { text: ", and track orders in real time." },
    ],
  },
  {
    y: 642,
    size: 29,
    segments: [
      { text: "Please make the whole flow " },
      { text: "fast & user-friendly.", flagged: true },
    ],
  },
  {
    y: 742,
    size: 29,
    segments: [
      { text: "Only administrators", flagged: true },
      { text: " can access analytics reports," },
    ],
  },
  {
    y: 800,
    size: 29,
    segments: [
      { text: "though " },
      { text: "every registered user", flagged: true },
      { text: " should download reports." },
    ],
  },
  {
    y: 900,
    size: 29,
    segments: [
      { text: "We want the full platform built and launched " },
      { text: "ASAP!", flagged: true },
    ],
  },
  {
    y: 960,
    size: 27,
    segments: [{ text: "Let us know when we can kick off development." }],
  },
];

function createDocumentTexture(highlighted: boolean, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1320;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    // Pure crisp paper background (no green/yellow/red blocks)
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle neutral top bar
    ctx.fillStyle = highlighted ? "#E45D68" : "#172443";
    ctx.fillRect(0, 0, canvas.width, 12);

    // Subtle paper margin rule
    ctx.strokeStyle = "#E2E6F0";
    ctx.lineWidth = 2;
    ctx.strokeRect(44, 48, canvas.width - 88, canvas.height - 96);

    // Header metadata line
    ctx.fillStyle = "#798398";
    ctx.font = "600 19px monospace";
    ctx.fillText("FROM: CLIENT@COMPANY.COM", 80, 102);

    ctx.fillStyle = highlighted ? "#AA3240" : "#555F72";
    ctx.font = "700 18px monospace";
    ctx.fillText(highlighted ? "STATUS: AMBIGUITIES DETECTED" : "STATUS: RAW REQUEST", 620, 102);

    // Document Title
    ctx.fillStyle = "#172443";
    ctx.font = "700 38px Inter, system-ui, sans-serif";
    ctx.fillText("Subject: New E-Commerce Platform", 80, 174);

    ctx.fillStyle = "#798398";
    ctx.font = "500 22px Inter, system-ui, sans-serif";
    ctx.fillText("Incoming client email  •  Unstructured requirement brief", 80, 214);

    ctx.strokeStyle = "#E2E6F0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(80, 246);
    ctx.lineTo(944, 246);
    ctx.stroke();

    // Render Paragraphs cleanly
    PARAGRAPH_LINES.forEach((line) => {
      let cursorX = 80;
      const fontSize = line.size || 29;

      line.segments.forEach((seg) => {
        const useRed = highlighted && seg.flagged;
        ctx.font = `${useRed ? "700" : "400"} ${fontSize}px Inter, system-ui, sans-serif`;
        const metrics = ctx.measureText(seg.text);
        const w = metrics.width;

        if (useRed) {
          // Highlight word in crisp red pill + red underline
          drawRoundedRect(ctx, cursorX - 6, line.y - fontSize - 2, w + 12, fontSize + 12, 8);
          ctx.fillStyle = "#FFEDEC";
          ctx.fill();
          ctx.strokeStyle = "#E45D68";
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.fillStyle = "#AA3240";
          ctx.fillText(seg.text, cursorX, line.y);
        } else {
          ctx.fillStyle = "#20283A";
          ctx.fillText(seg.text, cursorX, line.y);
        }

        cursorX += w;
      });
    });

    // Subtle bottom footer
    ctx.strokeStyle = "#E2E6F0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(80, 1120);
    ctx.lineTo(944, 1120);
    ctx.stroke();

    ctx.fillStyle = highlighted ? "#AA3240" : "#798398";
    ctx.font = "600 21px monospace";
    ctx.fillText(
      highlighted
        ? "X-RAY RESULT: 6 VAGUE / CONFLICTING PHRASES FLAGGED (?)"
        : "READY FOR BRIEFREADY X REQUIREMENT SCAN...",
      80,
      1174
    );

    ctx.fillStyle = "#798398";
    ctx.font = "400 20px Inter, system-ui, sans-serif";
    ctx.fillText("Page 1 of 1  •  Original request preserved verbatim", 80, 1218);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = Math.min(maxAnisotropy || 4, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPopupBadgeTexture(label: string, questionHint: string, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 460;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Subtle drop shadow backdrop
    drawRoundedRect(ctx, 10, 14, 440, 102, 24);
    ctx.fillStyle = "rgba(23, 36, 67, 0.16)";
    ctx.fill();

    // Red pill card
    drawRoundedRect(ctx, 6, 8, 440, 102, 24);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "#E45D68";
    ctx.lineWidth = 4;
    ctx.stroke();

    // Red circle with white question mark (?)
    ctx.beginPath();
    ctx.arc(58, 59, 30, 0, Math.PI * 2);
    ctx.fillStyle = "#E45D68";
    ctx.fill();

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 36px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("?", 58, 61);

    // Label + question hint
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#AA3240";
    ctx.font = "800 27px Inter, system-ui, sans-serif";
    ctx.fillText(label, 104, 52);

    ctx.fillStyle = "#555F72";
    ctx.font = "600 21px Inter, system-ui, sans-serif";
    ctx.fillText(questionHint, 104, 86);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = Math.min(maxAnisotropy || 4, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  uniform sampler2D uRawMap;
  uniform sampler2D uScannedMap;
  uniform float uBeamUvY;
  varying vec2 vUv;
  void main() {
    vec4 rawCol = texture2D(uRawMap, vUv);
    vec4 scannedCol = texture2D(uScannedMap, vUv);
    float scannedMask = smoothstep(uBeamUvY - 0.015, uBeamUvY + 0.015, vUv.y);
    gl_FragColor = mix(rawCol, scannedCol, scannedMask);
  }
`;

function Hero3DCanvasInner() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const width = canvas.clientWidth || 560;
    const height = canvas.clientHeight || 460;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 0.05, 5.15);

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setSize(width, height, false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    const ambient = new THREE.AmbientLight(0xffffff, 0.95);
    scene.add(ambient);
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.75);
    dirLight.position.set(3, 5, 6);
    scene.add(dirLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Central 3D Document Group (NO side floating shapes outside page)
    const docGroup = new THREE.Group();
    scene.add(docGroup);

    const docW = 2.65;
    const docH = 3.42;
    const docGeo = new THREE.BoxGeometry(docW, docH, 0.1);
    const docMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.25,
      metalness: 0.03,
    });
    const docMesh = new THREE.Mesh(docGeo, docMat);
    docGroup.add(docMesh);

    const edges = new THREE.EdgesGeometry(docGeo);
    const lineMat = new THREE.LineBasicMaterial({ color: 0xc4c5d8, transparent: true, opacity: 0.75 });
    const wireframe = new THREE.LineSegments(edges, lineMat);
    docGroup.add(wireframe);

    // Subtle back page for 3D depth
    const backGeo = new THREE.BoxGeometry(docW, docH, 0.04);
    const backMat = new THREE.MeshStandardMaterial({ color: 0xf1f4fa, roughness: 0.5 });
    const backSheet = new THREE.Mesh(backGeo, backMat);
    backSheet.position.set(0.11, -0.1, -0.14);
    docGroup.add(backSheet);

    // Dual-texture ShaderMaterial face revealing red highlights as laser beam scans down
    const rawTexture = createDocumentTexture(false, maxAniso);
    const scannedTexture = createDocumentTexture(true, maxAniso);
    const faceW = 2.58;
    const faceH = 3.34;
    const faceGeo = new THREE.PlaneGeometry(faceW, faceH);
    const faceMat = new THREE.ShaderMaterial({
      uniforms: {
        uRawMap: { value: rawTexture },
        uScannedMap: { value: scannedTexture },
        uBeamUvY: { value: 1.0 },
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
    });
    const faceMesh = new THREE.Mesh(faceGeo, faceMat);
    faceMesh.position.z = 0.054;
    docGroup.add(faceMesh);

    // Cyan Scanning Beam
    const beamGeo = new THREE.BoxGeometry(2.74, 0.045, 0.18);
    const beamMat = new THREE.MeshBasicMaterial({ color: 0x58c8e8, transparent: true, opacity: 0.92 });
    const scanBeam = new THREE.Mesh(beamGeo, beamMat);
    scanBeam.position.z = 0.09;
    docGroup.add(scanBeam);

    const glowGeo = new THREE.PlaneGeometry(2.62, 0.26);
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0x58c8e8,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
    });
    const scanGlow = new THREE.Mesh(glowGeo, glowMat);
    scanGlow.position.z = 0.065;
    docGroup.add(scanGlow);

    // Pop-up "?" Callouts anchored directly over the scanned phrases on the page
    const popupSpecs = [
      {
        label: "ASAP ?",
        hint: "Target launch date?",
        x: 0.45,
        canvasY: 900,
        uvY: 1 - 900 / 1320,
        scaleW: 1.24,
        scaleH: 0.345,
      },
      {
        label: "Conflict ?",
        hint: "Admin vs User reports",
        x: -0.35,
        canvasY: 758,
        uvY: 1 - 758 / 1320,
        scaleW: 1.28,
        scaleH: 0.355,
      },
      {
        label: "Payment ?",
        hint: "Gateway & refunds?",
        x: 0.32,
        canvasY: 560,
        uvY: 1 - 560 / 1320,
        scaleW: 1.24,
        scaleH: 0.345,
      },
      {
        label: "Amazon ?",
        hint: "Exact v1 scope?",
        x: -0.38,
        canvasY: 360,
        uvY: 1 - 360 / 1320,
        scaleW: 1.2,
        scaleH: 0.335,
      },
    ];

    const popups = popupSpecs.map((spec) => {
      const tex = createPopupBadgeTexture(spec.label, spec.hint, maxAniso);
      const geo = new THREE.PlaneGeometry(spec.scaleW, spec.scaleH);
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0,
        depthTest: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      const baseY = (0.5 - spec.canvasY / 1320) * faceH + 0.16;
      mesh.position.set(spec.x, baseY, 0.08);
      mesh.scale.set(0.7, 0.7, 0.7);
      mesh.renderOrder = 10;
      docGroup.add(mesh);
      return { mesh, mat, geo, tex, baseY, uvY: spec.uvY, pop: 0 };
    });

    let mouseX = 0;
    let mouseY = 0;
    let scrollFactor = 0;
    let rafId = 0;

    const handlePointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouseX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      mouseY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };

    const handleScroll = () => {
      scrollFactor = Math.min(window.scrollY / 500, 1);
    };

    const handleResize = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w && h) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      }
    };

    canvas.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleResize);

    const clock = new THREE.Clock();
    const CYCLE_DURATION = 6.4;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const phase = t % CYCLE_DURATION;

      docGroup.rotation.y = THREE.MathUtils.lerp(
        docGroup.rotation.y,
        mouseX * 0.28 + Math.sin(t * 0.45) * 0.08,
        0.06
      );
      docGroup.rotation.x = THREE.MathUtils.lerp(
        docGroup.rotation.x,
        -mouseY * 0.16 + scrollFactor * 0.12,
        0.06
      );
      docGroup.position.y = Math.sin(t * 1.1) * 0.05;

      // Scan beam sweeps top -> bottom (0.0s -> 2.8s), holds results (2.8s -> 5.6s), resets (5.6s -> 6.4s)
      let beamUvY = 0.02;
      let beamOpacity = 0.92;
      let resetStage = false;

      if (phase < 2.8) {
        const p = phase / 2.8;
        beamUvY = 0.98 - p * 0.94;
        beamOpacity = 0.92;
      } else if (phase < 5.7) {
        beamUvY = 0.04;
        beamOpacity = 0.18;
      } else {
        resetStage = true;
        beamUvY = 0.99;
        beamOpacity = 0.0;
      }

      faceMat.uniforms.uBeamUvY.value = beamUvY;
      beamMat.opacity = beamOpacity;
      glowMat.opacity = beamOpacity * 0.22;

      const beamWorldY = (beamUvY - 0.5) * faceH;
      scanBeam.position.y = beamWorldY;
      scanGlow.position.y = beamWorldY;

      // Pop up red "?" badges in 3D right after the beam passes each phrase
      popups.forEach((item, idx) => {
        const shouldShow = !resetStage && beamUvY <= item.uvY + 0.02;
        const target = shouldShow ? 1 : 0;
        item.pop = THREE.MathUtils.lerp(item.pop, target, shouldShow ? 0.12 : 0.18);

        item.mat.opacity = item.pop;
        const s = 0.72 + item.pop * 0.28;
        item.mesh.scale.set(s, s, 1);
        item.mesh.position.z = 0.08 + item.pop * (0.28 + idx * 0.03);
        item.mesh.position.y = item.baseY + item.pop * 0.08 + Math.sin(t * 2.2 + idx) * 0.015 * item.pop;
      });

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleResize);
      docGeo.dispose();
      docMat.dispose();
      edges.dispose();
      lineMat.dispose();
      backGeo.dispose();
      backMat.dispose();
      rawTexture.dispose();
      scannedTexture.dispose();
      faceGeo.dispose();
      faceMat.dispose();
      beamGeo.dispose();
      beamMat.dispose();
      glowGeo.dispose();
      glowMat.dispose();
      popups.forEach((p) => {
        p.tex.dispose();
        p.geo.dispose();
        p.mat.dispose();
      });
      renderer.dispose();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      id="hero-3d-canvas"
      className="w-full h-[460px] block cursor-grab active:cursor-grabbing"
      aria-label="Interactive 3D requirement scanning document"
    />
  );
}

export function HeroDocument3D() {
  const hasWebGL = useWebGLSupport();

  if (hasWebGL === false) {
    return <Hero3DFallback />;
  }

  return (
    <WebGLErrorBoundary fallback={<Hero3DFallback />}>
      {hasWebGL === true ? <Hero3DCanvasInner /> : <Hero3DFallback />}
    </WebGLErrorBoundary>
  );
}
