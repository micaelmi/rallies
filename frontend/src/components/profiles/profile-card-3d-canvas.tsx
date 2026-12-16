"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

type ProfileCard3DCanvasProps = {
  tiltX?: number;
  tiltY?: number;
  className?: string;
};

function createPingPongBallTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") {
    return null;
  }
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return null;
  }

  // Warm competition celluloid/ABS off-white base
  ctx.fillStyle = "#F8F6EE";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle equator seam
  ctx.strokeStyle = "rgba(180, 175, 160, 0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, canvas.height / 2);
  ctx.lineTo(canvas.width, canvas.height / 2);
  ctx.stroke();

  // RALLIES 3-Star competition stamp
  ctx.fillStyle = "#0F1E36";
  ctx.font = "bold 28px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("RALLIES", 256, 114);

  ctx.fillStyle = "#D97706";
  ctx.font = "bold 22px sans-serif";
  ctx.fillText("★ ★ ★", 256, 146);

  ctx.fillStyle = "#2563EB";
  ctx.font = "bold 14px sans-serif";
  ctx.fillText("40+ PRO", 256, 168);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Lightweight Three.js WebGL accent rendering an orbiting 3-star table tennis ball
 * and metallic golden orbital ring beside the collectible player card.
 */
export function ProfileCard3DCanvas({
  tiltX = 0,
  tiltY = 0,
  className
}: ProfileCard3DCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const tiltRef = useRef({ x: tiltX, y: tiltY });
  const [webglFailed, setWebglFailed] = useState(false);

  tiltRef.current.x = tiltX;
  tiltRef.current.y = tiltY;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "high-performance"
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);

    const initialWidth = Math.max(container.clientWidth, 140);
    const initialHeight = Math.max(container.clientHeight, 140);
    renderer.setSize(initialWidth, initialHeight);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      38,
      initialWidth / initialHeight,
      0.1,
      50
    );
    camera.position.set(0, 0.35, 5.2);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.9);
    const keyLight = new THREE.DirectionalLight(0xfff4d6, 2.2);
    keyLight.position.set(3.5, 4.2, 4.8);
    const rimLight = new THREE.PointLight(0x38bdf8, 1.8, 14);
    rimLight.position.set(-3.2, -1.8, 2.8);
    scene.add(ambientLight, keyLight, rimLight);

    const group = new THREE.Group();
    scene.add(group);

    const ballTexture = createPingPongBallTexture();
    const ballGeo = new THREE.SphereGeometry(1.05, 40, 32);
    const ballMat = new THREE.MeshStandardMaterial({
      map: ballTexture,
      roughness: 0.28,
      metalness: 0.05
    });
    const ballMesh = new THREE.Mesh(ballGeo, ballMat);
    ballMesh.rotation.y = -0.35;
    group.add(ballMesh);

    const ringGeo = new THREE.TorusGeometry(1.48, 0.045, 16, 64);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.22,
      metalness: 0.88,
      emissive: 0x78350f,
      emissiveIntensity: 0.25
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = Math.PI / 2.6;
    ringMesh.rotation.y = -0.35;
    group.add(ringMesh);

    // Subtle floating gold dust particles
    const particleCount = 18;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i += 1) {
      const angle = (i / particleCount) * Math.PI * 2;
      const radius = 1.65 + (i % 3) * 0.28;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = Math.sin(angle * 2) * 0.65;
      positions[i * 3 + 2] = Math.sin(angle) * 0.55;
    }
    const particlesGeo = new THREE.BufferGeometry();
    particlesGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(positions, 3)
    );
    const particlesMat = new THREE.PointsMaterial({
      color: 0xfde68a,
      size: 0.06,
      transparent: true,
      opacity: 0.85
    });
    const particles = new THREE.Points(particlesGeo, particlesMat);
    group.add(particles);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(entry.contentRect.width, 1);
      const h = Math.max(entry.contentRect.height, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    const timer = new THREE.Timer();
    timer.connect(document);
    let elapsed = 0;
    let rafId = 0;

    const renderFrame = () => {
      timer.update();
      const delta = Math.min(timer.getDelta(), 0.05);
      elapsed += delta;

      if (!prefersReducedMotion) {
        ballMesh.rotation.y += delta * 0.65;
        ringMesh.rotation.z += delta * 0.45;
        particles.rotation.y -= delta * 0.22;
        group.position.y = Math.sin(elapsed * 1.8) * 0.14;
      }

      const targetX = tiltRef.current.x * 0.035;
      const targetY = tiltRef.current.y * 0.035;
      group.rotation.x += (targetX - group.rotation.x) * 0.1;
      group.rotation.y += (targetY - group.rotation.y) * 0.1;

      renderer.render(scene, camera);

      if (!prefersReducedMotion) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    renderFrame();

    return () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
      timer.disconnect();
      resizeObserver.disconnect();
      ballGeo.dispose();
      ballMat.dispose();
      ballTexture?.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      particlesGeo.dispose();
      particlesMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglFailed) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      data-testid="profile-3d-canvas"
      className={className}
    />
  );
}
