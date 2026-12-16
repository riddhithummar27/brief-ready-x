"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { WebGLErrorBoundary, useWebGLSupport } from "./WebGLGuard";

function Hero3DFallback() {
  return (
    <div className="br-document-fallback" aria-label="Example client brief with confirmed, unclear and conflicting findings">
      <div className="br-document-paper">
        <small>FROM: CLIENT@COMPANY.COM</small>
        <h3>Subject: New E-Commerce Platform</h3>
        <p>Incoming client email · Unstructured requirement brief</p>
        <hr />
        <p>Hi team, we need a modern website that feels <mark className="unclear">similar to Amazon</mark> where customers browse and buy products.</p>
        <p>Users should <mark className="confirmed">log in</mark>, check out with a <mark className="unclear">payment system</mark>, and track orders.</p>
        <p><mark className="conflict">Only administrators</mark> can access reports, though <mark className="conflict">every registered user</mark> should download reports.</p>
        <p>We want the platform launched <mark className="unclear">ASAP!</mark></p>
        <hr />
        <small>X-RAY RESULT · FINDINGS MAPPED</small>
        <div className="br-document-callout unclear">? &nbsp; Amazon · Exact v1 scope?</div>
        <div className="br-document-callout confirmed">✓ &nbsp; Login · Explicitly requested</div>
        <div className="br-document-callout conflict">! &nbsp; Conflict · Report access</div>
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
  finding?: "unclear" | "conflict" | "confirmed";
}

const CANVAS_W = 1140;
const CANVAS_H = 1260;

const PARAGRAPH_LINES: Array<{ y: number; size?: number; segments: TextSegment[] }> = [
  {
    y: 300,
    size: 31,
    segments: [
      { text: "Hi team, we need a " },
      { text: "modern website", finding: "unclear" },
      { text: " that feels" },
    ],
  },
  {
    y: 360,
    size: 31,
    segments: [
      { text: "similar to Amazon", finding: "unclear" },
      { text: " where customers browse and" },
    ],
  },
  {
    y: 420,
    size: 31,
    segments: [{ text: "buy products quickly from desktop or mobile." }],
  },
  {
    y: 515,
    size: 31,
    segments: [
      { text: "Users should " },
      { text: "log in", finding: "confirmed" },
      { text: ", check out with a " },
      { text: "simple", finding: "unclear" },
    ],
  },
  {
    y: 575,
    size: 31,
    segments: [
      { text: "payment system", finding: "unclear" },
      { text: ", and track orders in real time." },
    ],
  },
  {
    y: 635,
    size: 31,
    segments: [
      { text: "Please make the whole flow " },
      { text: "fast & user-friendly.", finding: "unclear" },
    ],
  },
  {
    y: 730,
    size: 31,
    segments: [
      { text: "Only administrators", finding: "conflict" },
      { text: " can access analytics reports," },
    ],
  },
  {
    y: 790,
    size: 31,
    segments: [
      { text: "though " },
      { text: "every registered user", finding: "conflict" },
      { text: " should download reports." },
    ],
  },
  {
    y: 885,
    size: 31,
    segments: [
      { text: "We want the full platform built and launched " },
      { text: "ASAP!", finding: "unclear" },
    ],
  },
  {
    y: 945,
    size: 29,
    segments: [{ text: "Let us know when we can kick off development." }],
  },
];

function createDocumentTexture(highlighted: boolean, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Crisp top header accent bar
    ctx.fillStyle = highlighted ? "#315EF5" : "#172443";
    ctx.fillRect(0, 0, canvas.width, 12);

    // Subtle paper margin rule
    ctx.strokeStyle = "#E2E6F0";
    ctx.lineWidth = 2;
    ctx.strokeRect(44, 44, canvas.width - 88, canvas.height - 88);

    // Header metadata line
    ctx.fillStyle = "#798398";
    ctx.font = "600 20px monospace";
    ctx.fillText("FROM: CLIENT@COMPANY.COM", 82, 98);

    ctx.fillStyle = highlighted ? "#3156C4" : "#555F72";
    ctx.font = "700 19px monospace";
    ctx.fillText(highlighted ? "STATUS: FINDINGS MAPPED" : "STATUS: RAW REQUEST", 698, 98);

    // Document Title
    ctx.fillStyle = "#172443";
    ctx.font = "700 40px Inter, system-ui, sans-serif";
    ctx.fillText("Subject: New E-Commerce Platform", 82, 168);

    ctx.fillStyle = "#798398";
    ctx.font = "500 23px Inter, system-ui, sans-serif";
    ctx.fillText("Incoming client email  •  Unstructured requirement brief", 82, 208);

    ctx.strokeStyle = "#E2E6F0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(82, 240);
    ctx.lineTo(CANVAS_W - 82, 240);
    ctx.stroke();

    // Render Paragraphs cleanly
    PARAGRAPH_LINES.forEach((line) => {
      let cursorX = 82;
      const fontSize = line.size || 31;

      line.segments.forEach((seg) => {
        const finding = highlighted ? seg.finding : undefined;
        ctx.font = `${finding ? "700" : "400"} ${fontSize}px Inter, system-ui, sans-serif`;
        const metrics = ctx.measureText(seg.text);
        const w = metrics.width;

        if (finding) {
          drawRoundedRect(ctx, cursorX - 6, line.y - fontSize - 2, w + 12, fontSize + 12, 8);
          ctx.fillStyle = finding === "confirmed" ? "#E6F7F1" : finding === "unclear" ? "#FFF5E5" : "#FFEDEC";
          ctx.fill();
          ctx.strokeStyle = finding === "confirmed" ? "#27B889" : finding === "unclear" ? "#E6A23C" : "#E45D68";
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.fillStyle = finding === "confirmed" ? "#006C4C" : finding === "unclear" ? "#845400" : "#AA3240";
          ctx.fillText(seg.text, cursorX, line.y);
        } else {
          ctx.fillStyle = "#20283A";
          ctx.fillText(seg.text, cursorX, line.y);
        }

        cursorX += w;
      });
    });

    // Bottom footer (tight proportional spacing, no empty gap at bottom)
    ctx.strokeStyle = "#E2E6F0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(82, 1055);
    ctx.lineTo(CANVAS_W - 82, 1055);
    ctx.stroke();

    ctx.fillStyle = highlighted ? "#3156C4" : "#798398";
    ctx.font = "600 22px monospace";
    ctx.fillText(
      highlighted
        ? "X-RAY RESULT: CONFIRMED, UNCLEAR & CONFLICTING"
        : "READY FOR BRIEFREADY X REQUIREMENT SCAN...",
      82,
      1112
    );

    ctx.fillStyle = "#798398";
    ctx.font = "400 21px Inter, system-ui, sans-serif";
    ctx.fillText("Page 1 of 1  •  Original request preserved verbatim", 82, 1158);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = Math.min(maxAnisotropy || 4, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPopupBadgeTexture(label: string, questionHint: string, maxAnisotropy: number, kind: "unclear" | "conflict" | "confirmed"): THREE.CanvasTexture {
  const palette = kind === "confirmed" ? ["#27B889", "#006C4C"] : kind === "unclear" ? ["#E6A23C", "#845400"] : ["#E45D68", "#AA3240"];
  const canvas = document.createElement("canvas");
  canvas.width = 460;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    drawRoundedRect(ctx, 10, 14, 440, 102, 24);
    ctx.fillStyle = "rgba(23, 36, 67, 0.16)";
    ctx.fill();

    drawRoundedRect(ctx, 6, 8, 440, 102, 24);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = palette[0];
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(58, 59, 30, 0, Math.PI * 2);
    ctx.fillStyle = palette[0];
    ctx.fill();

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 36px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(kind === "confirmed" ? "✓" : kind === "conflict" ? "!" : "?", 58, 61);

    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = palette[1];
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

    const width = canvas.clientWidth || 580;
    const height = canvas.clientHeight || 500;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 0.02, Math.max(5.05, 4.75 / (width / height)));

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setSize(width, height, false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    const ambient = new THREE.AmbientLight(0xffffff, 0.95);
    scene.add(ambient);
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.75);
    dirLight.position.set(3, 5, 6);
    scene.add(dirLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Central 3D Document Group sized to fill the Hero frame cleanly
    const docGroup = new THREE.Group();
    scene.add(docGroup);

    const docW = 3.12;
    const docH = 3.45;
    const docGeo = new THREE.BoxGeometry(docW, docH, 0.09);
    const docMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.25,
      metalness: 0.03,
    });
    const docMesh = new THREE.Mesh(docGeo, docMat);
    docGroup.add(docMesh);

    const edges = new THREE.EdgesGeometry(docGeo);
    const lineMat = new THREE.LineBasicMaterial({ color: 0xc4c5d8, transparent: true, opacity: 0.85 });
    const wireframe = new THREE.LineSegments(edges, lineMat);
    docGroup.add(wireframe);

    // Subtle back page for 3D depth
    const backGeo = new THREE.BoxGeometry(docW, docH, 0.04);
    const backMat = new THREE.MeshStandardMaterial({ color: 0xeaf0ff, roughness: 0.55 });
    const backSheet = new THREE.Mesh(backGeo, backMat);
    backSheet.position.set(0.08, -0.08, -0.12);
    docGroup.add(backSheet);
    const secondSheet = new THREE.Mesh(backGeo, backMat);
    secondSheet.position.set(0.16, -0.16, -0.23);
    docGroup.add(secondSheet);

    // Dual-texture ShaderMaterial face revealing red highlights as laser beam scans down
    const rawTexture = createDocumentTexture(false, maxAniso);
    const scannedTexture = createDocumentTexture(true, maxAniso);
    const faceW = 3.04;
    const faceH = 3.37;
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
    faceMesh.position.z = 0.049;
    docGroup.add(faceMesh);

    // Cyan Scanning Beam strictly matched to exact inner page width (faceW) & flush with paper face
    const beamGeo = new THREE.PlaneGeometry(faceW, 0.032);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x58c8e8,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const scanBeam = new THREE.Mesh(beamGeo, beamMat);
    scanBeam.position.z = 0.054;
    docGroup.add(scanBeam);

    const glowGeo = new THREE.PlaneGeometry(faceW, 0.18);
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0x58c8e8,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    });
    const scanGlow = new THREE.Mesh(glowGeo, glowMat);
    scanGlow.position.z = 0.052;
    docGroup.add(scanGlow);

    // Pop-up "?" Callouts anchored directly over the scanned phrases on the page
    const popupSpecs = [
      {
        kind: "unclear" as const,
        label: "ASAP ?",
        hint: "Target launch date?",
        x: 0.52,
        canvasY: 885,
        uvY: 1 - 885 / CANVAS_H,
        scaleW: 1.3,
        scaleH: 0.36,
      },
      {
        kind: "conflict" as const,
        label: "Conflict !",
        hint: "Admin vs User reports",
        x: -0.44,
        canvasY: 746,
        uvY: 1 - 746 / CANVAS_H,
        scaleW: 1.34,
        scaleH: 0.37,
      },
      {
        kind: "unclear" as const,
        label: "Payment ?",
        hint: "Gateway & refunds?",
        x: 0.38,
        canvasY: 550,
        uvY: 1 - 550 / CANVAS_H,
        scaleW: 1.3,
        scaleH: 0.36,
      },
      {
        kind: "unclear" as const,
        label: "Amazon ?",
        hint: "Exact v1 scope?",
        x: -0.46,
        canvasY: 350,
        uvY: 1 - 350 / CANVAS_H,
        scaleW: 1.26,
        scaleH: 0.35,
      },
      {
        kind: "confirmed" as const,
        label: "Login ✓",
        hint: "Explicitly requested",
        x: -0.75,
        canvasY: 475,
        uvY: 1 - 475 / CANVAS_H,
        scaleW: 1.08,
        scaleH: 0.3,
      },
    ];

    const popups = popupSpecs.map((spec) => {
      const tex = createPopupBadgeTexture(spec.label, spec.hint, maxAniso, spec.kind);
      const geo = new THREE.PlaneGeometry(spec.scaleW, spec.scaleH);
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0,
        depthTest: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      const baseY = (0.5 - spec.canvasY / CANVAS_H) * faceH + 0.15;
      mesh.position.set(spec.x, baseY, 0.08);
      mesh.scale.set(0.72, 0.72, 1);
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
        camera.position.z = Math.max(5.05, 4.75 / camera.aspect);
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        renderer.render(scene, camera);
      }
    };

    canvas.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleResize);

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const clock = new THREE.Clock();
    const CYCLE_DURATION = 6.4;

    const animate = () => {
      if (!reducedMotion) rafId = requestAnimationFrame(animate);
      const t = reducedMotion ? 0 : clock.getElapsedTime();
      const phase = reducedMotion ? 4 : (t + 3.2) % CYCLE_DURATION;

      docGroup.rotation.y = THREE.MathUtils.lerp(
        docGroup.rotation.y,
        reducedMotion ? -0.2 : -0.24 + mouseX * 0.25 + Math.sin(t * 0.65) * 0.08,
        0.06
      );
      docGroup.rotation.x = THREE.MathUtils.lerp(
        docGroup.rotation.x,
        reducedMotion ? 0.09 : 0.1 - mouseY * 0.15 + scrollFactor * 0.18,
        0.06
      );
      docGroup.rotation.z = reducedMotion ? -0.035 : -0.035 + Math.sin(t * 0.55) * 0.018;
      docGroup.position.y = Math.sin(t * 1.1) * 0.035;

      // Scan beam sweeps strictly inside the paper (UV 0.96 -> 0.04)
      let beamUvY = 0.04;
      let beamOpacity = 0.92;
      let resetStage = false;

      if (phase < 2.8) {
        const p = phase / 2.8;
        beamUvY = 0.96 - p * 0.92;
        beamOpacity = 0.92;
      } else if (phase < 5.7) {
        beamUvY = 0.04;
        beamOpacity = 0.18;
      } else {
        resetStage = true;
        beamUvY = 0.97;
        beamOpacity = 0.0;
      }

      faceMat.uniforms.uBeamUvY.value = beamUvY;
      beamMat.opacity = beamOpacity;
      glowMat.opacity = beamOpacity * 0.22;

      const beamWorldY = (beamUvY - 0.5) * faceH;
      scanBeam.position.y = beamWorldY;
      scanGlow.position.y = beamWorldY;

      popups.forEach((item, idx) => {
        const shouldShow = !resetStage && beamUvY <= item.uvY + 0.02;
        const target = shouldShow ? 1 : 0;
        item.pop = reducedMotion ? target : THREE.MathUtils.lerp(item.pop, target, shouldShow ? 0.12 : 0.18);

        item.mat.opacity = item.pop;
        const s = 0.72 + item.pop * 0.28;
        item.mesh.scale.set(s, s, 1);
        item.mesh.position.z = 0.075 + item.pop * (0.24 + idx * 0.03);
        item.mesh.position.y = item.baseY + item.pop * 0.06 + Math.sin(t * 2.2 + idx) * 0.012 * item.pop;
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
      className="w-full h-[500px] block cursor-grab active:cursor-grabbing"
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
