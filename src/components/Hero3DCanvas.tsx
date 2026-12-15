import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { ChevronDown, ChevronUp, Layers, Maximize2, RotateCcw } from 'lucide-react';

type StudioMode = 'assembled' | 'exploded' | 'wireframe';

// Pre-allocated math helpers (zero GC inside animation loop)
const _targetScale = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createBrushedMetalTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#9ca3af';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) {
      const shade = 130 + Math.floor(Math.sin(y * 0.35) * 18 + (y % 5) * 4);
      ctx.fillStyle = `rgb(${shade},${shade},${shade + 4})`;
      ctx.fillRect(0, y, 256, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    grad.addColorStop(0.5, 'rgba(5, 10, 24, 0.32)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAngleBracketGeometry(mirror = false): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const dir = mirror ? -1 : 1;
  shape.moveTo(0.22 * dir, 0.42);
  shape.lineTo(-0.18 * dir, 0);
  shape.lineTo(0.22 * dir, -0.42);
  shape.lineTo(0.34 * dir, -0.3);
  shape.lineTo(0.05 * dir, 0);
  shape.lineTo(0.34 * dir, 0.3);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.1,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 3,
  });
  geo.center();
  return geo;
}

export function Hero3DCanvas() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const modeRef = useRef<StudioMode>('assembled');
  const resetCameraTriggerRef = useRef(0);

  const [mode, setMode] = useState<StudioMode>('assembled');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isSoftwareGl = detectSoftwareWebGL();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = container.clientWidth || 560;
    const height = container.clientHeight || 480;

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.setAttribute('aria-label', 'lenzy_dev interactive 3D engineering artifact');

    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050507, 0.045);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 0.65, 6.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minPolarAngle = Math.PI * 0.28;
    controls.maxPolarAngle = Math.PI * 0.72;

    // 3-point Studio Lighting + RectAreaLight softboxes on GPU
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x09090b, 0.75);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e6, 2.2);
    keyLight.position.set(4.5, 6, 5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 20;
    const d = 4;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x3b82f6, 1.85);
    rimLight.position.set(-4.5, 2.5, -4);
    scene.add(rimLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const topSoftbox = new THREE.RectAreaLight(0xe0f2fe, 4.2, 4, 2);
      topSoftbox.position.set(0, 4.2, 2.2);
      topSoftbox.lookAt(0, 0, 0);
      scene.add(topSoftbox);
    }

    // Procedural textures & PBR material library
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const brushedTexture = createBrushedMetalTexture(maxAnisotropy);
    const contactShadowTex = createContactShadowTexture();

    const disposableGeos: THREE.BufferGeometry[] = [];
    const disposableMats: THREE.Material[] = [];

    const obsidianCarbonMat = new THREE.MeshStandardMaterial({
      color: 0x11131a,
      metalness: 0.78,
      roughness: 0.42,
    });
    const brushedTitaniumMat = new THREE.MeshPhysicalMaterial({
      color: 0xd4d8e1,
      map: brushedTexture,
      metalness: 0.94,
      roughness: 0.16,
      anisotropy: 0.85,
      anisotropyRotation: Math.PI / 4,
      clearcoat: 0.35,
      clearcoatRoughness: 0.2,
    });
    const cobaltCoreMat = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      emissive: 0x1d4ed8,
      emissiveIntensity: 1.35,
      metalness: 0.4,
      roughness: 0.2,
    });
    const sapphireGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      metalness: 0.05,
      roughness: 0.06,
      transmission: isSoftwareGl ? 0 : 0.92,
      transparent: true,
      opacity: isSoftwareGl ? 0.32 : 1,
      ior: 1.62,
      thickness: 1.4,
      attenuationColor: new THREE.Color(0x60a5fa),
      attenuationDistance: 2.2,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      depthWrite: false,
    });
    const wireframeAccentMat = new THREE.MeshBasicMaterial({
      color: 0x60a5fa,
      wireframe: true,
      transparent: true,
      opacity: 0.28,
    });

    disposableMats.push(
      obsidianCarbonMat,
      brushedTitaniumMat,
      cobaltCoreMat,
      sapphireGlassMat,
      wireframeAccentMat,
    );

    // Master Group
    const artifactGroup = new THREE.Group();
    scene.add(artifactGroup);

    // 1. Grounding Contact Shadow & Studio Plinth (bottom-grounded)
    const shadowPlaneGeo = new THREE.PlaneGeometry(4.4, 4.4);
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -1.72;
    scene.add(shadowPlane);

    const plinthGeo = new THREE.CylinderGeometry(1.55, 1.72, 0.14, 48);
    const plinthMesh = new THREE.Mesh(plinthGeo, obsidianCarbonMat);
    plinthMesh.position.y = -1.64;
    plinthMesh.receiveShadow = true;
    scene.add(plinthMesh);

    const plinthTrimGeo = new THREE.TorusGeometry(1.56, 0.018, 12, 64);
    const plinthTrim = new THREE.Mesh(plinthTrimGeo, brushedTitaniumMat);
    plinthTrim.rotation.x = Math.PI / 2;
    plinthTrim.position.y = -1.56;
    scene.add(plinthTrim);

    disposableGeos.push(shadowPlaneGeo, plinthGeo, plinthTrimGeo);
    disposableMats.push(shadowPlaneMat);

    // 2. Primary Silhouette: Core Cobalt Reactor + Machined Chassis
    const coreGeo = new THREE.OctahedronGeometry(0.56, 1);
    const coreMesh = new THREE.Mesh(coreGeo, cobaltCoreMat);
    coreMesh.castShadow = !isSoftwareGl;
    artifactGroup.add(coreMesh);

    const chassisGeo = new THREE.IcosahedronGeometry(0.92, 0);
    const chassisMesh = new THREE.Mesh(chassisGeo, obsidianCarbonMat);
    chassisMesh.castShadow = !isSoftwareGl;
    chassisMesh.receiveShadow = true;
    artifactGroup.add(chassisMesh);

    const chassisWire = new THREE.Mesh(chassisGeo, wireframeAccentMat);
    chassisWire.scale.setScalar(1.03);
    chassisWire.visible = false;
    artifactGroup.add(chassisWire);

    // 3. Optical Glass Prism Outer Shell
    const glassShellGeo = new THREE.OctahedronGeometry(1.24, 0);
    const glassShellMesh = new THREE.Mesh(glassShellGeo, sapphireGlassMat);
    glassShellMesh.renderOrder = 2;
    artifactGroup.add(glassShellMesh);

    disposableGeos.push(coreGeo, chassisGeo, glassShellGeo);

    // 4. Secondary Read: Twin Brushed Titanium Gyroscope Gimbal Rings
    const outerRingGeo = new THREE.TorusGeometry(1.58, 0.036, 20, 96);
    const outerRing = new THREE.Mesh(outerRingGeo, brushedTitaniumMat);
    outerRing.rotation.x = Math.PI * 0.35;
    outerRing.castShadow = !isSoftwareGl;
    artifactGroup.add(outerRing);

    const innerRingGeo = new THREE.TorusGeometry(1.36, 0.026, 16, 84);
    const innerRing = new THREE.Mesh(innerRingGeo, obsidianCarbonMat);
    innerRing.rotation.y = Math.PI * 0.3;
    innerRing.rotation.x = -Math.PI * 0.22;
    artifactGroup.add(innerRing);

    disposableGeos.push(outerRingGeo, innerRingGeo);

    // 5. Accent Detail: Beveled Developer Brackets (< >) & Roblox Stud Voxel Satellites
    const leftBracketGeo = createAngleBracketGeometry(false);
    const rightBracketGeo = createAngleBracketGeometry(true);
    const leftBracket = new THREE.Mesh(leftBracketGeo, brushedTitaniumMat);
    const rightBracket = new THREE.Mesh(rightBracketGeo, brushedTitaniumMat);
    leftBracket.position.set(-1.95, 0, 0);
    rightBracket.position.set(1.95, 0, 0);
    leftBracket.castShadow = !isSoftwareGl;
    rightBracket.castShadow = !isSoftwareGl;
    artifactGroup.add(leftBracket, rightBracket);

    // Roblox-inspired precision metallic stud voxel cluster (3-part composite each)
    const voxelBlockGeo = new THREE.BoxGeometry(0.28, 0.16, 0.28);
    const voxelStudGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.045, 20);
    const voxelGroupTop = new THREE.Group();
    const voxelGroupBottom = new THREE.Group();

    const makeRobloxModule = (target: THREE.Group, isAccent: boolean) => {
      const base = new THREE.Mesh(voxelBlockGeo, obsidianCarbonMat);
      const stud1 = new THREE.Mesh(voxelStudGeo, isAccent ? cobaltCoreMat : brushedTitaniumMat);
      const stud2 = new THREE.Mesh(voxelStudGeo, isAccent ? cobaltCoreMat : brushedTitaniumMat);
      stud1.position.set(-0.065, 0.095, 0);
      stud2.position.set(0.065, 0.095, 0);
      base.castShadow = !isSoftwareGl;
      target.add(base, stud1, stud2);
    };
    makeRobloxModule(voxelGroupTop, false);
    makeRobloxModule(voxelGroupBottom, true);
    voxelGroupTop.position.set(0, 1.65, 0.25);
    voxelGroupBottom.position.set(0, -1.18, -0.3);
    artifactGroup.add(voxelGroupTop, voxelGroupBottom);

    disposableGeos.push(leftBracketGeo, rightBracketGeo, voxelBlockGeo, voxelStudGeo);

    // Subtle ambient particle field
    const particleCount = 64;
    const particlePositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const angle = (i / particleCount) * Math.PI * 2;
      const radius = 2.2 + (i % 5) * 0.35;
      particlePositions[i * 3] = Math.cos(angle) * radius;
      particlePositions[i * 3 + 1] = ((i % 7) - 3) * 0.45;
      particlePositions[i * 3 + 2] = Math.sin(angle) * radius;
    }
    const particlesGeo = new THREE.BufferGeometry();
    particlesGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    const particlesMat = new THREE.PointsMaterial({
      color: 0x93c5fd,
      size: 0.032,
      transparent: true,
      opacity: 0.55,
    });
    const particles = new THREE.Points(particlesGeo, particlesMat);
    scene.add(particles);
    disposableGeos.push(particlesGeo);
    disposableMats.push(particlesMat);

    // Pre-warm shaders on GPU
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Pointer parallax state
    let pointerX = 0;
    let pointerY = 0;
    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointerX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointerY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    renderer.domElement.addEventListener('pointermove', onPointerMove, { passive: true });

    // Handle Resize cleanly via rAF to prevent ResizeObserver feedback loops
    let resizeRafId = 0;
    let lastObservedW = width;
    let lastObservedH = height;
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.round(entry.contentRect.width);
      const h = Math.round(entry.contentRect.height);
      if (w <= 0 || h <= 0 || (w === lastObservedW && h === lastObservedH)) return;
      lastObservedW = w;
      lastObservedH = h;
      cancelAnimationFrame(resizeRafId);
      resizeRafId = requestAnimationFrame(() => {
        if (disposed) return;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      });
    });
    resizeObserver.observe(container);

    // Context Loss Handling
    const onContextLost = (event: Event) => {
      event.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    // Animation & software-WebGL pacing
    let frameId = 0;
    let disposed = false;
    let explodeFactor = 0;
    let lastResetSignal = resetCameraTriggerRef.current;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();
      const currentMode = modeRef.current;

      // Reset camera smoothly if requested
      if (resetCameraTriggerRef.current !== lastResetSignal) {
        lastResetSignal = resetCameraTriggerRef.current;
        camera.position.set(0, 0.65, 6.2);
        controls.target.set(0, 0, 0);
        controls.update();
      }

      // Exponential damping for exploded vs assembled state
      const targetExplode = currentMode === 'exploded' ? 1 : 0;
      explodeFactor = THREE.MathUtils.damp(explodeFactor, targetExplode, 5.5, delta);

      const isWire = currentMode === 'wireframe';
      chassisWire.visible = isWire;
      chassisMesh.visible = !isWire;

      // Kinematic animation
      if (!prefersReducedMotion) {
        artifactGroup.rotation.y = elapsed * 0.24 + pointerX * 0.28;
        artifactGroup.rotation.x = THREE.MathUtils.damp(
          artifactGroup.rotation.x,
          pointerY * 0.18,
          4.5,
          delta,
        );
        artifactGroup.position.y = Math.sin(elapsed * 1.35) * 0.08;

        coreMesh.rotation.y = -elapsed * 0.6;
        coreMesh.rotation.z = elapsed * 0.35;

        outerRing.rotation.z = elapsed * 0.42;
        innerRing.rotation.z = -elapsed * 0.55;
        particles.rotation.y = elapsed * 0.08;
      }

      // Exploded separation offsets
      const shellScale = 1 + explodeFactor * 0.32;
      _targetScale.set(shellScale, shellScale, shellScale);
      glassShellMesh.scale.copy(_targetScale);

      leftBracket.position.x = -1.95 - explodeFactor * 0.55;
      rightBracket.position.x = 1.95 + explodeFactor * 0.55;
      voxelGroupTop.position.y = 1.65 + explodeFactor * 0.45;
      voxelGroupBottom.position.y = -1.18 - explodeFactor * 0.42;

      controls.update();
      renderer.render(scene, camera);

      if (prefersReducedMotion) {
        return;
      }
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      cancelAnimationFrame(resizeRafId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      brushedTexture.dispose();
      contactShadowTex.dispose();
      envTarget.dispose();
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const handleResetView = () => {
    resetCameraTriggerRef.current += 1;
    setMode('assembled');
  };

  if (webglFailed) {
    return (
      <div className="relative w-full h-full min-h-[380px] sm:min-h-[460px] rounded-2xl border border-white/10 bg-[#0A0B10] flex flex-col items-center justify-center p-8 text-center">
        <img
          src="/assets/aistudio/IMG_20261109_114247_503_e7ccbfff.jpg"
          alt="lenzy_dev logo"
          referrerPolicy="no-referrer"
          className="w-28 h-28 rounded-2xl object-cover border border-white/15 mb-4 shadow-2xl"
        />
        <p className="text-sm font-medium text-zinc-200">lenzy_dev Interactive Studio</p>
        <p className="text-xs text-zinc-400 mt-1">WebGL apparatingizda faol emas, soddalashtirilgan ko‘rinish yoqildi.</p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full min-h-[380px] sm:min-h-[460px] lg:min-h-[540px] rounded-2xl border border-white/[0.09] bg-[#07080C] overflow-hidden shadow-[0_24px_70px_-15px_rgba(0,0,0,0.85)]">
      {/* Subtle architectural radial glow behind 3D subject */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(59,130,246,0.14)_0%,rgba(15,23,42,0.06)_45%,transparent_72%)]"
      />

      {/* Isolated WebGL canvas mount */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Top-Left minimalist spec label (no pulsing dots, solid rgba surface) */}
      <div className="pointer-events-none absolute top-4 left-4 px-3 py-1.5 rounded-lg bg-[#0B0C10]/85 border border-white/10 text-xs text-zinc-300 flex items-center gap-2">
        <span className="font-mono text-blue-400">3D</span>
        <span aria-hidden="true" className="text-zinc-600">·</span>
        <span>Aylantirish uchun torting</span>
      </div>

      {/* Collapsible Unified Bottom Control Dock (no backdrop-blur over WebGL) */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center max-w-[94%]">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="mb-1.5 px-3 py-1 rounded-md bg-[#0B0C10]/90 border border-white/10 text-[11px] font-medium text-zinc-300 hover:text-white flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          aria-expanded={!dockCollapsed}
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Boshqaruv</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Yashirish</span>
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="flex items-center gap-1.5 p-1.5 rounded-xl bg-[#0B0C10]/92 border border-white/12 shadow-xl">
            <button
              type="button"
              onClick={() => setMode('assembled')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                mode === 'assembled'
                  ? 'bg-blue-600 text-white'
                  : 'text-zinc-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Standart</span>
            </button>

            <button
              type="button"
              onClick={() => setMode('exploded')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                mode === 'exploded'
                  ? 'bg-blue-600 text-white'
                  : 'text-zinc-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Qismlar</span>
            </button>

            <button
              type="button"
              onClick={() => setMode('wireframe')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                mode === 'wireframe'
                  ? 'bg-blue-600 text-white'
                  : 'text-zinc-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <span>Karkas</span>
            </button>

            <div className="w-px h-5 bg-white/10 mx-0.5" aria-hidden="true" />

            <button
              type="button"
              onClick={handleResetView}
              aria-label="Kamerani tiklash"
              title="Kamerani tiklash"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 transition-colors shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
