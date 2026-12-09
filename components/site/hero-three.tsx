"use client";

/**
 * Animated hero backdrop (three.js) — a glowing crimson cricket ball with a gold
 * seam, orbited by a drifting field of gold/red/white sparks, with subtle
 * mouse-parallax on the camera. Pure WebGL on a transparent canvas so the navy
 * section colour shows through behind it.
 *
 * Brand: crimson red is the hero (primary), gold the secondary accent — matching
 * the LPL crest. Client-only; three.js is dynamically imported so it never ships
 * in the server bundle. Honours prefers-reduced-motion (renders one static frame,
 * no animation loop) and cleans up all GPU resources on unmount.
 */

import { useEffect, useRef } from "react";
import type * as THREENS from "three";

/** Radial-gradient sprite texture — a soft round dot for the spark particles. */
function makeDotTexture(THREE: typeof THREENS): THREENS.Texture {
  const size = 64;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(255,255,255,0.75)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/** A large additive halo sprite that gives the ball a red glow without postprocessing. */
function makeHalo(THREE: typeof THREENS, color: string): THREENS.Sprite {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, color);
  g.addColorStop(0.5, "rgba(215,25,45,0.25)");
  g.addColorStop(1, "rgba(215,25,45,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  return new THREE.Sprite(mat);
}

export function HeroThree({ className }: { className?: string }) {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let disposed = false;
    let cleanup = () => {};

    (async () => {
      const THREE = await import("three");
      if (disposed || !mountRef.current) return;

      const width = mount.clientWidth || window.innerWidth;
      const height = mount.clientHeight || window.innerHeight;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
      camera.position.set(0, 0, 9);

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height);
      renderer.setClearColor(0x000000, 0);
      renderer.domElement.style.position = "absolute";
      renderer.domElement.style.inset = "0";
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      mount.appendChild(renderer.domElement);

      // --- lights -----------------------------------------------------------
      scene.add(new THREE.AmbientLight(0x2a0a10, 1.4));
      const key = new THREE.DirectionalLight(0xffd9a0, 2.0); // warm key light
      key.position.set(5, 4, 6);
      scene.add(key);
      const redLight = new THREE.PointLight(0xd7192d, 70, 40);
      redLight.position.set(-5, -2, 4);
      scene.add(redLight);
      const goldLight = new THREE.PointLight(0xf5b800, 35, 40);
      goldLight.position.set(5, 3, 3);
      scene.add(goldLight);

      // --- cricket ball -----------------------------------------------------
      const ballGroup = new THREE.Group();
      ballGroup.rotation.z = 0.45;
      scene.add(ballGroup);

      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(1.75, 64, 64),
        new THREE.MeshStandardMaterial({
          color: 0xc8102e,
          emissive: 0x5c0a12,
          emissiveIntensity: 0.55,
          roughness: 0.34,
          metalness: 0.12,
        }),
      );
      ballGroup.add(ball);

      // Gold stitched seam around the equator.
      const seam = new THREE.Mesh(
        new THREE.TorusGeometry(1.76, 0.05, 20, 160),
        new THREE.MeshStandardMaterial({
          color: 0xffe08a,
          emissive: 0xf5b800,
          emissiveIntensity: 0.5,
          roughness: 0.35,
          metalness: 0.4,
        }),
      );
      seam.rotation.x = Math.PI / 2;
      ballGroup.add(seam);

      // Red glow halo behind the ball.
      const halo = makeHalo(THREE, "rgba(215,25,45,0.75)");
      halo.scale.set(10, 10, 1);
      halo.position.set(0, 0, -1.5);
      scene.add(halo);

      // --- spark field ------------------------------------------------------
      const count = 1400;
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const cGold = new THREE.Color(0xf5b800);
      const cRed = new THREE.Color(0xe8414f);
      const cWhite = new THREE.Color(0xffffff);
      for (let i = 0; i < count; i++) {
        const r = 6 + Math.random() * 18;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.55;
        positions[i * 3 + 2] = r * Math.cos(phi) - 6;
        const pick = Math.random();
        const col = pick < 0.5 ? cGold : pick < 0.82 ? cRed : cWhite;
        colors[i * 3] = col.r;
        colors[i * 3 + 1] = col.g;
        colors[i * 3 + 2] = col.b;
      }
      const sparkGeo = new THREE.BufferGeometry();
      sparkGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      sparkGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      const dotTex = makeDotTexture(THREE);
      const sparkMat = new THREE.PointsMaterial({
        size: 0.09,
        map: dotTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const sparks = new THREE.Points(sparkGeo, sparkMat);
      scene.add(sparks);

      // --- interaction + loop ----------------------------------------------
      let targetX = 0;
      let targetY = 0;
      let curX = 0;
      let curY = 0;
      const onPointerMove = (e: PointerEvent) => {
        targetX = e.clientX / window.innerWidth - 0.5;
        targetY = e.clientY / window.innerHeight - 0.5;
      };
      window.addEventListener("pointermove", onPointerMove, { passive: true });

      const clock = new THREE.Clock();
      let frameId = 0;
      const renderFrame = () => {
        const t = clock.getElapsedTime();
        ballGroup.rotation.y = t * 0.25;
        seam.rotation.z = t * 0.12;
        sparks.rotation.y = t * 0.02;
        curX += (targetX - curX) * 0.045;
        curY += (targetY - curY) * 0.045;
        camera.position.x = curX * 1.6;
        camera.position.y = -curY * 1.1;
        camera.lookAt(0, 0, 0);
        renderer.render(scene, camera);
        if (!reduceMotion) frameId = requestAnimationFrame(renderFrame);
      };
      renderFrame();

      const ro = new ResizeObserver(() => {
        const w = mount.clientWidth;
        const h = mount.clientHeight;
        if (!w || !h) return;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        if (reduceMotion) renderFrame();
      });
      ro.observe(mount);

      cleanup = () => {
        cancelAnimationFrame(frameId);
        window.removeEventListener("pointermove", onPointerMove);
        ro.disconnect();
        scene.traverse((obj) => {
          const mesh = obj as THREENS.Mesh;
          if (mesh.geometry) mesh.geometry.dispose();
          const mat = (mesh as unknown as { material?: THREENS.Material | THREENS.Material[] }).material;
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else if (mat) mat.dispose();
        });
        dotTex.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
      };
    })();

    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  return <div ref={mountRef} className={className} aria-hidden />;
}
