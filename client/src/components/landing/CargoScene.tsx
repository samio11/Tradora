"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/**
 * Cargo centerpiece — a yard block of stacked shipping containers.
 *
 * A tidy stack (3 wide · 2 deep · 3 high) of painted-steel containers in a warm
 * Cargo Amber ramp with two teal accents. Each unit has corner posts, top and
 * bottom rails, corrugated ribs and door panels, and its trim is tinted from
 * its own body colour so every container reads as one solid piece.
 *
 * Beauty comes from restraint: the ground is painted exactly the page colour so
 * it disappears and only a soft contact shadow grounds the block, a studio
 * environment map keeps the paint bright instead of muddy, and one warm key
 * light does all the modelling. The camera auto-frames the block with generous
 * breathing room so it never crops. A slow sway and gentle bob keep it alive;
 * it stills under reduced motion, degrades safely without WebGL, and disposes
 * everything on teardown.
 */
export function CargoScene({ className }: { className?: string }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      // WebGL unavailable — the CSS glow behind the canvas remains as a fallback.
      return;
    }

    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1.5, 0.1, 300);

    // Studio environment — gives the painted steel something to reflect so the
    // colour stays vivid rather than sinking into black.
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    /* ----------------------------- theme tokens ---------------------------- */
    const fallbackBg = new THREE.Color(0xf6f1ea);

    const parseHex = (value: string): THREE.Color | null => {
      const v = value.trim();
      if (/^#[0-9a-f]{6}$/i.test(v)) return new THREE.Color(v);
      if (/^#[0-9a-f]{3}$/i.test(v)) {
        const [r, g, b] = [v[1], v[2], v[3]];
        return new THREE.Color(`#${r}${r}${g}${g}${b}${b}`);
      }
      return null;
    };

    const fog = new THREE.Fog(fallbackBg.clone(), 34, 110);
    scene.fog = fog;

    /* -------------------------------- ground ------------------------------- */
    // Shadow-only plane: fully transparent except where the key light is blocked,
    // so the live page background (and its glows) show straight through.
    const groundMat = new THREE.ShadowMaterial({ opacity: 0.22 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(320, 320), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    /* -------------------------------- lighting ----------------------------- */
    const ambient = new THREE.AmbientLight(0xfff1de, 0.32);
    scene.add(ambient);

    const hemi = new THREE.HemisphereLight(0xffe8cd, 0x261c14, 0.5);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff3e0, 2.5);
    key.position.set(9, 14, 8);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 64;
    key.shadow.camera.left = -13;
    key.shadow.camera.right = 13;
    key.shadow.camera.top = 13;
    key.shadow.camera.bottom = -13;
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.024;
    key.shadow.radius = 4;
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x14b8a6, 0.55);
    rim.position.set(-9, 6, -9);
    scene.add(rim);

    const fill = new THREE.DirectionalLight(0xffb27a, 0.45);
    fill.position.set(-6, 5, 10);
    scene.add(fill);

    /* ------------------------------- containers ---------------------------- */
    // 20ft-ish proportions, plus a tight yard layout.
    const L = 2.6; // length along x
    const H = 1.12; // height
    const D = 1.1; // depth along z
    const COLS = 3; // across x
    const ROWS = 2; // across z
    const LAYERS = 3; // stacked

    const GX = L + 0.08;
    const GZ = D + 0.08;
    const GY = H + 0.05;

    // One set of shared geometry, reused by every container.
    const bodyGeo = new THREE.BoxGeometry(L, H, D);
    const railGeo = new THREE.BoxGeometry(L + 0.04, 0.07, D + 0.04);
    const postGeo = new THREE.BoxGeometry(0.09, H, 0.09);
    const ribGeo = new THREE.BoxGeometry(0.045, H * 0.84, 0.04);
    const doorGeo = new THREE.BoxGeometry(0.04, H - 0.2, D * 0.45);

    const meshAt = (
      parent: THREE.Object3D,
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number
    ) => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    };

    // A curated warm ramp with a rare teal accent — no muddy darks, no clash.
    const WARMS = [0xea580c, 0xf59e0b, 0xd97706, 0xfb923c, 0xc2410c, 0xfbbf24];
    const TEAL = 0x0d9488;
    const colorFor = (i: number): number => (i % 7 === 4 ? TEAL : WARMS[i % WARMS.length]);

    const buildContainer = (bodyColor: THREE.Color): THREE.Group => {
      const group = new THREE.Group();

      // Matte painted steel for the body; muted, slightly metallic trim.
      const bodyMat = new THREE.MeshStandardMaterial({
        color: bodyColor,
        roughness: 0.55,
        metalness: 0.08,
      });
      bodyMat.envMapIntensity = 0.55;
      const frameMat = new THREE.MeshStandardMaterial({
        color: bodyColor.clone().multiplyScalar(0.6),
        roughness: 0.46,
        metalness: 0.3,
      });
      const ribMat = new THREE.MeshStandardMaterial({
        color: bodyColor.clone().multiplyScalar(0.86),
        roughness: 0.6,
        metalness: 0.06,
      });
      const doorMat = new THREE.MeshStandardMaterial({
        color: bodyColor.clone().multiplyScalar(0.72),
        roughness: 0.52,
        metalness: 0.14,
      });

      // Body + top/bottom rails.
      meshAt(group, bodyGeo, bodyMat, 0, 0, 0);
      meshAt(group, railGeo, frameMat, 0, H / 2, 0);
      meshAt(group, railGeo, frameMat, 0, -H / 2, 0);

      // Corner posts.
      [
        [L / 2, D / 2],
        [L / 2, -D / 2],
        [-L / 2, D / 2],
        [-L / 2, -D / 2],
      ].forEach(([x, z]) => meshAt(group, postGeo, frameMat, x, 0, z));

      // Corrugated ribs along both long faces.
      const RIBS = 7;
      for (let i = 0; i < RIBS; i++) {
        const x = -L / 2 + 0.24 + (i / (RIBS - 1)) * (L - 0.48);
        meshAt(group, ribGeo, ribMat, x, 0, D / 2 + 0.014);
        meshAt(group, ribGeo, ribMat, x, 0, -D / 2 - 0.014);
      }

      // Door panels on both ends.
      meshAt(group, doorGeo, doorMat, L / 2 + 0.015, 0, D * 0.235);
      meshAt(group, doorGeo, doorMat, L / 2 + 0.015, 0, -D * 0.235);
      meshAt(group, doorGeo, doorMat, -L / 2 - 0.015, 0, D * 0.235);
      meshAt(group, doorGeo, doorMat, -L / 2 - 0.015, 0, -D * 0.235);

      return group;
    };

    const block = new THREE.Group();
    scene.add(block);

    let index = 0;
    for (let layer = 0; layer < LAYERS; layer++) {
      for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {
          const container = buildContainer(new THREE.Color(colorFor(index)));
          container.position.set(
            (col - (COLS - 1) / 2) * GX,
            H / 2 + layer * GY,
            (row - (ROWS - 1) / 2) * GZ
          );
          block.add(container);
          index++;
        }
      }
    }

    // A gentle three-quarter view so the long face, roof and door end all read.
    const BASE_ROT = -0.55;
    block.rotation.y = BASE_ROT;

    block.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });

    // Rest the block on the ground, then measure it for auto-framing.
    block.updateMatrixWorld(true);
    let bbox = new THREE.Box3().setFromObject(block);
    block.position.y -= bbox.min.y;
    block.updateMatrixWorld(true);
    bbox = new THREE.Box3().setFromObject(block);

    const size = bbox.getSize(new THREE.Vector3());
    const center = bbox.getCenter(new THREE.Vector3());
    const blockBaseY = block.position.y;

    /* ------------------------------- theme sync ---------------------------- */
    const applyTheme = () => {
      const cs = getComputedStyle(document.documentElement);
      const bg = parseHex(cs.getPropertyValue("--background")) ?? fallbackBg.clone();
      const isDark = document.documentElement.classList.contains("dark");
      fog.color.copy(bg);
      // A touch more shadow in dark mode so the block still reads as grounded.
      groundMat.opacity = isDark ? 0.3 : 0.22;
      ambient.intensity = isDark ? 0.26 : 0.32;
      hemi.intensity = isDark ? 0.42 : 0.5;
      key.intensity = isDark ? 2.2 : 2.5;
      if (reduceMotion) renderer.render(scene, camera);
    };
    applyTheme();

    /* ------------------------------ interaction ---------------------------- */
    let targetPointerX = 0;
    let pointerX = 0;
    let targetPointerY = 0;
    let pointerY = 0;
    let targetScroll = 0;
    let scrollP = 0;

    const onPointerMove = (event: PointerEvent) => {
      targetPointerX = (event.clientX / (window.innerWidth || 1)) * 2 - 1;
      targetPointerY = (event.clientY / (window.innerHeight || 1)) * 2 - 1;
    };

    // The scene reads its own scroll offset so the camera drifts forward as the
    // hero leaves the viewport — a cinematic dolly with no library involved.
    const onScroll = () => {
      const vh = window.innerHeight || 1;
      const rect = wrap.getBoundingClientRect();
      targetScroll = Math.min(Math.max(-rect.top / vh, 0), 1);
    };

    /* --------------------------------- fit --------------------------------- */
    const baseCamPos = new THREE.Vector3();
    const baseLookAt = new THREE.Vector3();

    const applyCamera = () => {
      const vFov = (camera.fov * Math.PI) / 180;
      const distV = size.y / 2 / Math.tan(vFov / 2);
      const distH = size.x / 2 / (Math.tan(vFov / 2) * camera.aspect);
      const dist = Math.max(distV, distH) * 1.34;
      baseCamPos.set(center.x, center.y + size.y * 0.7, center.z + dist);
      baseLookAt.set(center.x, center.y * 0.9, center.z);
      camera.position.copy(baseCamPos);
      camera.lookAt(baseLookAt);
    };

    /* -------------------------------- dust --------------------------------- */
    // A faint field of warm motes adds atmospheric depth — small, slow and
    // low-opacity so it never reads as decoration.
    const DUST = 130;
    const dustPos = new Float32Array(DUST * 3);
    const dustSpeed = new Float32Array(DUST);
    const dustSpanX = size.x * 1.7 + 6;
    const dustSpanZ = size.z * 1.7 + 6;
    const dustTop = size.y * 1.7;
    for (let i = 0; i < DUST; i++) {
      dustPos[i * 3] = (Math.random() - 0.5) * dustSpanX;
      dustPos[i * 3 + 1] = Math.random() * dustTop;
      dustPos[i * 3 + 2] = (Math.random() - 0.5) * dustSpanZ;
      dustSpeed[i] = 0.1 + Math.random() * 0.25;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    const dustMat = new THREE.PointsMaterial({
      color: 0xffd7a3,
      size: 0.06,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const dust = new THREE.Points(dustGeo, dustMat);
    scene.add(dust);

    /* -------------------------------- render ------------------------------- */
    let rafId = 0;
    let elapsed = 0;
    let prevTime = performance.now();
    let pageVisible = true;
    let inView = true;

    const resize = () => {
      const w = Math.max(1, wrap.clientWidth);
      const h = Math.max(1, wrap.clientHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      applyCamera();
    };

    const frame = () => {
      const now = performance.now();
      const dt = Math.min((now - prevTime) / 1000, 0.05);
      prevTime = now;
      elapsed += dt;
      const t = elapsed;

      pointerX += (targetPointerX - pointerX) * 0.06;
      pointerY += (targetPointerY - pointerY) * 0.06;
      scrollP += (targetScroll - scrollP) * 0.08;

      // A slow continuous orbit keeps the block alive, the pointer leans it
      // toward the cursor and the scroll turns it as the hero departs.
      const orbit = Math.sin(t * 0.22);
      block.rotation.y = BASE_ROT + orbit * 0.06 + pointerX * 0.14 + scrollP * 0.7;
      block.position.y = blockBaseY + Math.sin(t * 0.7) * 0.035;

      // Cinematic dolly: the camera drifts forward and lifts on scroll while
      // answering the pointer for a subtle parallax.
      camera.position.set(
        baseCamPos.x + pointerX * 0.7 + orbit * 0.35,
        baseCamPos.y + scrollP * size.y * 0.55 - pointerY * 0.5,
        baseCamPos.z - scrollP * size.y * 0.7
      );
      camera.lookAt(baseLookAt.x, baseLookAt.y + scrollP * size.y * 0.18, baseLookAt.z);

      // Dust: motes rise slowly and wrap back to the ground.
      const arr = dustGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < DUST; i++) {
        arr[i * 3 + 1] += dustSpeed[i] * dt;
        if (arr[i * 3 + 1] > dustTop) arr[i * 3 + 1] = 0;
      }
      dustGeo.attributes.position.needsUpdate = true;
      dust.rotation.y = t * 0.015;

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(frame);
    };

    const stop = () => {
      cancelAnimationFrame(rafId);
      rafId = 0;
    };

    const play = () => {
      stop();
      if (reduceMotion) {
        renderer.render(scene, camera);
        return;
      }
      // Reset the frame delta so a pause/resume never produces a time jump.
      prevTime = performance.now();
      rafId = requestAnimationFrame(frame);
    };

    const sync = () => {
      if (pageVisible && inView) play();
      else stop();
    };

    const onVisibility = () => {
      pageVisible = !document.hidden;
      sync();
    };

    const onContextLost = (event: Event) => {
      event.preventDefault();
      stop();
    };

    const resizeObserver = new ResizeObserver(() => {
      resize();
      if (reduceMotion) renderer.render(scene, camera);
    });

    const intersectionObserver = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        sync();
      },
      { threshold: 0 }
    );

    const themeObserver = new MutationObserver(() => applyTheme());

    resize();
    onScroll();
    play();

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    canvas.addEventListener("webglcontextlost", onContextLost);
    resizeObserver.observe(wrap);
    intersectionObserver.observe(wrap);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    return () => {
      stop();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      themeObserver.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("webglcontextlost", onContextLost);

      envRT.dispose();
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const material = mesh.material;
        if (Array.isArray(material)) material.forEach((m) => m.dispose());
        else if (material) (material as THREE.Material).dispose();
      });
      renderer.dispose();
    };
  }, []);

  return (
    <div ref={wrapRef} className={className}>
      <canvas
        ref={canvasRef}
        aria-hidden
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
    </div>
  );
}
