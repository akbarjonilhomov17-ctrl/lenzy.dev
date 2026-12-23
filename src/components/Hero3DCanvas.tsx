import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, Layers, Maximize2, RotateCcw } from 'lucide-react';

type StudioMode = 'assembled' | 'exploded' | 'wireframe';

// Pre-allocated math helpers (zero GC inside animation loop)
const _vec3 = new THREE.Vector3();
const _targetScale = new THREE.Vector3();
const _boltMatrix = new THREE.Matrix4();
const _boltPos = new THREE.Vector3();
const _boltQuat = new THREE.Quaternion();
const _boltScale = new THREE.Vector3(1, 1, 1);
const _boltEuler = new THREE.Euler();

const BASE_CAMERA_POS = new THREE.Vector3(0, 0.85, 6.2);

function getCameraDistanceForAspect(aspect: number): number {
  if (aspect < 0.85) return 8.2;
  if (aspect < 1.05) return 7.1;
  if (aspect < 1.25) return 6.5;
  return 6.2;
}

function isSoftwareRenderer(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function createBrushedMetalMaps(maxAnisotropy: number): {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  if (cCtx && bCtx) {
    cCtx.fillStyle = '#cfd6e2';
    cCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    for (let y = 0; y < size; y++) {
      const wave = Math.sin(y * 0.42) * 14 + Math.cos(y * 1.15) * 7 + ((y * 37) % 13) - 6;
      const shade = Math.max(150, Math.min(235, Math.round(196 + wave)));
      cCtx.fillStyle = `rgb(${shade},${shade + 3},${Math.min(255, shade + 10)})`;
      cCtx.fillRect(0, y, size, 1);

      const bumpShade = Math.max(70, Math.min(185, Math.round(128 + wave * 1.4)));
      bCtx.fillStyle = `rgb(${bumpShade},${bumpShade},${bumpShade})`;
      bCtx.fillRect(0, y, size, 1);
    }
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(2, 2);
  colorMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);
  bumpMap.anisotropy = maxAnisotropy;

  return { colorMap, bumpMap };
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 14, 128, 128, 124);
    grad.addColorStop(0, 'rgba(37, 99, 235, 0.34)');
    grad.addColorStop(0.38, 'rgba(15, 23, 42, 0.48)');
    grad.addColorStop(0.7, 'rgba(0, 0, 0, 0.28)');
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
  shape.moveTo(0.26 * dir, 0.54);
  shape.lineTo(-0.24 * dir, 0);
  shape.lineTo(0.26 * dir, -0.54);
  shape.lineTo(0.41 * dir, -0.39);
  shape.lineTo(0.05 * dir, 0);
  shape.lineTo(0.41 * dir, 0.39);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.025,
    bevelSegments: 3,
  });
  geo.center();
  return geo;
}

function createPrecisionGearGeometry(
  teeth = 12,
  outerRadius = 1.12,
  rootRadius = 0.96,
  holeRadius = 0.72,
  depth = 0.11,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;

  for (let i = 0; i < teeth; i++) {
    const base = i * step;
    const a1 = base;
    const a2 = base + step * 0.16;
    const a3 = base + step * 0.34;
    const a4 = base + step * 0.5;

    const p1x = Math.cos(a1) * rootRadius;
    const p1y = Math.sin(a1) * rootRadius;
    if (i === 0) shape.moveTo(p1x, p1y);
    else shape.lineTo(p1x, p1y);

    shape.lineTo(Math.cos(a2) * outerRadius, Math.sin(a2) * outerRadius);
    shape.lineTo(Math.cos(a3) * outerRadius, Math.sin(a3) * outerRadius);
    shape.lineTo(Math.cos(a4) * rootRadius, Math.sin(a4) * rootRadius);
  }
  shape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, 0, holeRadius, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.015,
    bevelSegments: 2,
    curveSegments: 32,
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

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'default',
        failIfMajorPerformanceCaveat: false,
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const glContext = renderer.getContext();
    if (!glContext) {
      renderer.dispose();
      setWebglFailed(true);
      return;
    }

    const isSoftwareGl = isSoftwareRenderer(glContext);

    const width = Math.max(container.clientWidth || 560, 200);
    const height = Math.max(container.clientHeight || 460, 200);
    const initialAspect = width / height;

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.setAttribute('aria-label', 'lenzy_dev interactive 3D engineering artifact');

    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Procedural Studio Environment Reflection (safe fallback if PMREM unavailable)
    let envTarget: THREE.WebGLRenderTarget | null = null;
    try {
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
      scene.environment = envTarget.texture;
      roomEnv.dispose();
      pmremGenerator.dispose();
    } catch {
      envTarget = null;
    }

    const initialDistance = getCameraDistanceForAspect(initialAspect);
    const camera = new THREE.PerspectiveCamera(40, initialAspect, 0.1, 100);
    camera.position.set(0, BASE_CAMERA_POS.y, initialDistance);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.minPolarAngle = Math.PI * 0.25;
    controls.maxPolarAngle = Math.PI * 0.72;

    // 3-Point + Internal Core Lighting (compatible with 100% of WebGL2/mobile browsers)
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff6ea, 2.5);
    keyLight.position.set(4.8, 6.2, 5.2);
    keyLight.castShadow = !isSoftwareGl;
    if (!isSoftwareGl) {
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 20;
      const d = 3.8;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x3b82f6, 2.4);
    rimLight.position.set(-5, 2.6, -4.2);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.95);
    fillLight.position.set(3.2, -2.5, -3.5);
    scene.add(fillLight);

    const coreGlowLight = new THREE.PointLight(0x3b82f6, 4.2, 6.5, 1.4);
    coreGlowLight.position.set(0, 0.08, 0);
    scene.add(coreGlowLight);

    // Procedural textures & PBR material library
    const maxAnisotropy = Math.min(renderer.capabilities.getMaxAnisotropy() || 1, 8);
    const { colorMap: brushedColor, bumpMap: brushedBump } = createBrushedMetalMaps(maxAnisotropy);
    const contactShadowTex = createContactShadowTexture();

    const disposableGeos: THREE.BufferGeometry[] = [];
    const disposableMats: THREE.Material[] = [];

    const anodizedSlateMat = new THREE.MeshStandardMaterial({
      color: 0x1e2536,
      metalness: 0.72,
      roughness: 0.36,
      envMapIntensity: 1.35,
    });
    const brushedTitaniumMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      map: brushedColor,
      bumpMap: brushedBump,
      bumpScale: 0.015,
      metalness: 0.88,
      roughness: 0.22,
      envMapIntensity: 1.5,
    });
    const darkChromeMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      metalness: 0.9,
      roughness: 0.18,
      envMapIntensity: 1.65,
    });
    const cobaltCoreMat = new THREE.MeshStandardMaterial({
      color: 0x60a5fa,
      emissive: 0x2563eb,
      emissiveIntensity: 1.9,
      metalness: 0.28,
      roughness: 0.14,
    });
    const cyanHaloMat = new THREE.MeshBasicMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.85,
    });
    // Cross-browser optical glass (no unstable transmission extra pass)
    const sapphireGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x93c5fd,
      metalness: 0.12,
      roughness: 0.08,
      transparent: true,
      opacity: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 2.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const edgeWireMat = new THREE.LineBasicMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.55,
    });
    const cageWireMat = new THREE.LineBasicMaterial({
      color: 0x60a5fa,
      transparent: true,
      opacity: 0.42,
    });
    const blueprintMat = new THREE.MeshBasicMaterial({
      color: 0x3b82f6,
      wireframe: true,
      transparent: true,
      opacity: 0.6,
    });

    disposableMats.push(
      anodizedSlateMat,
      brushedTitaniumMat,
      darkChromeMat,
      cobaltCoreMat,
      cyanHaloMat,
      sapphireGlassMat,
      edgeWireMat,
      cageWireMat,
      blueprintMat,
    );

    // Master Group
    const artifactGroup = new THREE.Group();
    artifactGroup.position.y = 0.08;
    scene.add(artifactGroup);

    // 1. Grounded Studio Plinth & Radial Contact Shadow
    const shadowPlaneGeo = new THREE.PlaneGeometry(4.8, 4.8);
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.9,
    });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -1.78;
    scene.add(shadowPlane);

    const plinthBaseGeo = new THREE.CylinderGeometry(1.52, 1.72, 0.16, 48);
    const plinthBase = new THREE.Mesh(plinthBaseGeo, anodizedSlateMat);
    plinthBase.position.y = -1.68;
    plinthBase.receiveShadow = !isSoftwareGl;
    scene.add(plinthBase);

    const plinthUpperGeo = new THREE.CylinderGeometry(1.24, 1.38, 0.07, 48);
    const plinthUpper = new THREE.Mesh(plinthUpperGeo, darkChromeMat);
    plinthUpper.position.y = -1.56;
    plinthUpper.receiveShadow = !isSoftwareGl;
    scene.add(plinthUpper);

    const plinthTrimGeo = new THREE.TorusGeometry(1.52, 0.018, 12, 72);
    const plinthTrim = new THREE.Mesh(plinthTrimGeo, brushedTitaniumMat);
    plinthTrim.rotation.x = Math.PI / 2;
    plinthTrim.position.y = -1.6;
    scene.add(plinthTrim);

    const plinthGlowGeo = new THREE.TorusGeometry(1.24, 0.012, 10, 64);
    const plinthGlow = new THREE.Mesh(plinthGlowGeo, cyanHaloMat);
    plinthGlow.rotation.x = Math.PI / 2;
    plinthGlow.position.y = -1.52;
    scene.add(plinthGlow);

    disposableGeos.push(shadowPlaneGeo, plinthBaseGeo, plinthUpperGeo, plinthTrimGeo, plinthGlowGeo);
    disposableMats.push(shadowPlaneMat);

    // 2. Visible Glowing Cobalt Reactor Core + Inner Halo Ring
    const coreGeo = new THREE.OctahedronGeometry(0.48, 0);
    const coreMesh = new THREE.Mesh(coreGeo, cobaltCoreMat);
    coreMesh.castShadow = !isSoftwareGl;
    artifactGroup.add(coreMesh);

    const coreEdgesGeo = new THREE.EdgesGeometry(coreGeo);
    const coreEdges = new THREE.LineSegments(coreEdgesGeo, new THREE.LineBasicMaterial({ color: 0xe0f2fe }));
    coreEdges.scale.setScalar(1.015);
    coreMesh.add(coreEdges);
    disposableMats.push(coreEdges.material as THREE.Material);

    const coreHaloGeo = new THREE.TorusGeometry(0.68, 0.014, 12, 64);
    const coreHalo = new THREE.Mesh(coreHaloGeo, cyanHaloMat);
    coreHalo.rotation.x = Math.PI * 0.42;
    artifactGroup.add(coreHalo);

    // 3. Open Geodesic Cage (so the glowing core is 100% visible!)
    const cageBaseGeo = new THREE.IcosahedronGeometry(0.86, 0);
    const cageEdgesGeo = new THREE.EdgesGeometry(cageBaseGeo);
    const cageWire = new THREE.LineSegments(cageEdgesGeo, cageWireMat);
    artifactGroup.add(cageWire);

    const cageBlueprint = new THREE.Mesh(cageBaseGeo, blueprintMat);
    cageBlueprint.visible = false;
    artifactGroup.add(cageBlueprint);

    // 4. Precision Sculpted Mechanical Gear (echoing lenzy_dev logo gear)
    const gearGeo = createPrecisionGearGeometry(12, 1.08, 0.94, 0.72, 0.11);
    const gearMesh = new THREE.Mesh(gearGeo, brushedTitaniumMat);
    gearMesh.rotation.x = Math.PI * 0.5;
    gearMesh.castShadow = !isSoftwareGl;
    artifactGroup.add(gearMesh);

    // 5. Optical Sapphire Prism Shell + Facet Wireframe Edges
    const glassShellGeo = new THREE.OctahedronGeometry(1.22, 0);
    const glassShellMesh = new THREE.Mesh(glassShellGeo, sapphireGlassMat);
    glassShellMesh.renderOrder = 3;
    artifactGroup.add(glassShellMesh);

    const glassEdgesGeo = new THREE.EdgesGeometry(glassShellGeo);
    const glassEdges = new THREE.LineSegments(glassEdgesGeo, edgeWireMat);
    glassShellMesh.add(glassEdges);

    disposableGeos.push(
      coreGeo,
      coreEdgesGeo,
      coreHaloGeo,
      cageBaseGeo,
      cageEdgesGeo,
      gearGeo,
      glassShellGeo,
      glassEdgesGeo,
    );

    // 6. Twin Counter-Rotating Brushed Titanium Gimbal Rings + Instanced Bolts
    const outerRingGeo = new THREE.TorusGeometry(1.56, 0.044, 20, 96);
    const outerRing = new THREE.Mesh(outerRingGeo, brushedTitaniumMat);
    outerRing.rotation.x = Math.PI * 0.34;
    outerRing.castShadow = !isSoftwareGl;
    artifactGroup.add(outerRing);

    const innerRingGeo = new THREE.TorusGeometry(1.36, 0.032, 16, 84);
    const innerRing = new THREE.Mesh(innerRingGeo, darkChromeMat);
    innerRing.rotation.y = Math.PI * 0.3;
    innerRing.rotation.x = -Math.PI * 0.24;
    artifactGroup.add(innerRing);

    const boltGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.055, 8);
    const boltCount = 12;
    const outerBolts = new THREE.InstancedMesh(boltGeo, cobaltCoreMat, boltCount);
    for (let i = 0; i < boltCount; i++) {
      const a = (i / boltCount) * Math.PI * 2;
      _boltPos.set(Math.cos(a) * 1.56, Math.sin(a) * 1.56, 0.042);
      _boltEuler.set(Math.PI / 2, 0, 0);
      _boltQuat.setFromEuler(_boltEuler);
      _boltMatrix.compose(_boltPos, _boltQuat, _boltScale);
      outerBolts.setMatrixAt(i, _boltMatrix);
    }
    outerBolts.instanceMatrix.needsUpdate = true;
    outerBolts.computeBoundingSphere();
    outerRing.add(outerBolts);

    disposableGeos.push(outerRingGeo, innerRingGeo, boltGeo);

    // 7. Sculpted Beveled Developer Brackets (< >)
    const leftBracketGeo = createAngleBracketGeometry(false);
    const rightBracketGeo = createAngleBracketGeometry(true);
    const leftBracket = new THREE.Mesh(leftBracketGeo, brushedTitaniumMat);
    const rightBracket = new THREE.Mesh(rightBracketGeo, brushedTitaniumMat);
    leftBracket.position.set(-1.96, 0, 0);
    rightBracket.position.set(1.96, 0, 0);
    leftBracket.castShadow = !isSoftwareGl;
    rightBracket.castShadow = !isSoftwareGl;
    artifactGroup.add(leftBracket, rightBracket);

    // 8. Roblox Stud Voxel Satellites (3-part composite modules)
    const voxelBlockGeo = new THREE.BoxGeometry(0.32, 0.16, 0.32);
    const voxelStudGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.05, 18);
    const voxelGroupTop = new THREE.Group();
    const voxelGroupBottom = new THREE.Group();

    const makeRobloxModule = (target: THREE.Group, isCobaltStuds: boolean) => {
      const base = new THREE.Mesh(voxelBlockGeo, anodizedSlateMat);
      const studMat = isCobaltStuds ? cobaltCoreMat : brushedTitaniumMat;
      const stud1 = new THREE.Mesh(voxelStudGeo, studMat);
      const stud2 = new THREE.Mesh(voxelStudGeo, studMat);
      stud1.position.set(-0.072, 0.102, 0);
      stud2.position.set(0.072, 0.102, 0);
      base.castShadow = !isSoftwareGl;
      target.add(base, stud1, stud2);
    };
    makeRobloxModule(voxelGroupTop, true);
    makeRobloxModule(voxelGroupBottom, false);
    voxelGroupTop.position.set(0, 1.56, 0.2);
    voxelGroupBottom.position.set(0, -1.16, -0.22);
    artifactGroup.add(voxelGroupTop, voxelGroupBottom);

    disposableGeos.push(leftBracketGeo, rightBracketGeo, voxelBlockGeo, voxelStudGeo);

    // 9. Orbital Particle Dust
    const particleCount = 72;
    const particlePositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const angle = (i / particleCount) * Math.PI * 2;
      const radius = 2.05 + (i % 5) * 0.32;
      particlePositions[i * 3] = Math.cos(angle) * radius;
      particlePositions[i * 3 + 1] = ((i % 7) - 3) * 0.42;
      particlePositions[i * 3 + 2] = Math.sin(angle) * radius;
    }
    const particlesGeo = new THREE.BufferGeometry();
    particlesGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    const particlesMat = new THREE.PointsMaterial({
      color: 0x93c5fd,
      size: 0.036,
      transparent: true,
      opacity: 0.65,
    });
    const particles = new THREE.Points(particlesGeo, particlesMat);
    scene.add(particles);
    disposableGeos.push(particlesGeo);
    disposableMats.push(particlesMat);

    // Smooth camera reset state (cancels immediately on user orbit drag)
    let isResettingCamera = false;
    let lastResetSignal = resetCameraTriggerRef.current;
    const onControlStart = () => {
      isResettingCamera = false;
    };
    controls.addEventListener('start', onControlStart);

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

    // Responsive ResizeObserver scheduled inside rAF (prevents ResizeObserver loop errors)
    let resizeRafId = 0;
    let currentAspect = initialAspect;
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
        currentAspect = w / h;
        camera.aspect = currentAspect;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        if (prefersReducedMotion) {
          renderer.render(scene, camera);
        }
      });
    });
    resizeObserver.observe(container);

    // Animation & resilient context-loss lifecycle
    let frameId = 0;
    let disposed = false;
    let contextLost = false;
    let explodeFactor = 0;
    const clock = new THREE.Clock();

    // Pre-warm shaders safely on GPU
    if (!isSoftwareGl) {
      try {
        renderer.compile(scene, camera);
      } catch {
        // Proceed gracefully to first draw
      }
    }

    function afterDraw(cb: () => void) {
      if (disposed || contextLost) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function' || typeof gl.getSyncParameter !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      let polls = 0;
      const poll = () => {
        if (disposed || contextLost) {
          gl.deleteSync(sync);
          return;
        }
        polls += 1;
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED && polls < 40) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    let lastWireMode = false;
    const updateMaterialWireframe = (wire: boolean) => {
      if (wire === lastWireMode) return;
      lastWireMode = wire;
      const nextTitanium: THREE.Material = wire ? blueprintMat : brushedTitaniumMat;
      const nextDark: THREE.Material = wire ? blueprintMat : darkChromeMat;
      (gearMesh as THREE.Mesh<THREE.BufferGeometry, THREE.Material>).material = nextTitanium;
      (outerRing as THREE.Mesh<THREE.BufferGeometry, THREE.Material>).material = nextTitanium;
      (innerRing as THREE.Mesh<THREE.BufferGeometry, THREE.Material>).material = nextDark;
      (leftBracket as THREE.Mesh<THREE.BufferGeometry, THREE.Material>).material = nextTitanium;
      (rightBracket as THREE.Mesh<THREE.BufferGeometry, THREE.Material>).material = nextTitanium;
      cageBlueprint.visible = wire;
      glassShellMesh.visible = !wire;
    };

    function tick() {
      if (disposed || contextLost) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();
      const currentMode = modeRef.current;

      // Trigger smooth camera reset when user clicks Reset
      if (resetCameraTriggerRef.current !== lastResetSignal) {
        lastResetSignal = resetCameraTriggerRef.current;
        isResettingCamera = true;
      }

      if (isResettingCamera) {
        const targetDist = getCameraDistanceForAspect(currentAspect);
        _vec3.set(0, BASE_CAMERA_POS.y, targetDist);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _vec3.x, 6, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _vec3.y, 6, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _vec3.z, 6, delta);
        controls.target.set(0, 0, 0);
        if (camera.position.distanceTo(_vec3) < 0.02) {
          isResettingCamera = false;
        }
      }

      // Smoothly damp exploded view separation
      const targetExplode = currentMode === 'exploded' ? 1 : 0;
      explodeFactor = THREE.MathUtils.damp(explodeFactor, targetExplode, 5.5, delta);

      updateMaterialWireframe(currentMode === 'wireframe');

      // Continuous alive studio motion
      if (!prefersReducedMotion) {
        artifactGroup.rotation.y = elapsed * 0.28 + pointerX * 0.24;
        artifactGroup.rotation.x = THREE.MathUtils.damp(
          artifactGroup.rotation.x,
          pointerY * 0.16,
          4.5,
          delta,
        );
        artifactGroup.position.y = 0.08 + Math.sin(elapsed * 1.45) * 0.075;

        coreMesh.rotation.y = -elapsed * 0.68;
        coreMesh.rotation.z = elapsed * 0.4;
        coreHalo.rotation.z = -elapsed * 0.9;
        gearMesh.rotation.z = elapsed * 0.35;

        outerRing.rotation.z = elapsed * 0.42;
        innerRing.rotation.z = -elapsed * 0.56;
        particles.rotation.y = elapsed * 0.08;

        // Subtle reactor breathing glow
        coreGlowLight.intensity = 3.8 + Math.sin(elapsed * 2.2) * 0.7;
      }

      // Exploded engineering layer separations
      const shellScale = 1 + explodeFactor * 0.36;
      _targetScale.set(shellScale, shellScale, shellScale);
      glassShellMesh.scale.copy(_targetScale);

      const gearScale = 1 + explodeFactor * 0.25;
      gearMesh.scale.set(gearScale, gearScale, 1 + explodeFactor * 0.1);
      gearMesh.position.y = -explodeFactor * 0.48;

      leftBracket.position.x = -1.96 - explodeFactor * 0.62;
      rightBracket.position.x = 1.96 + explodeFactor * 0.62;
      voxelGroupTop.position.y = 1.56 + explodeFactor * 0.48;
      voxelGroupBottom.position.y = -1.16 - explodeFactor * 0.46;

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

    const onContextLost = (event: Event) => {
      event.preventDefault();
      contextLost = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
    };

    const onContextRestored = () => {
      contextLost = false;
      clock.getDelta();
      tick();
    };

    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    try {
      tick();
    } catch {
      setWebglFailed(true);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      cancelAnimationFrame(resizeRafId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      brushedColor.dispose();
      brushedBump.dispose();
      contactShadowTex.dispose();
      envTarget?.dispose();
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
      <div className="relative w-full h-[380px] sm:h-[460px] lg:h-[540px] rounded-2xl border border-white/10 bg-[#0A0B10] flex flex-col items-center justify-center p-8 text-center">
        <img
          src="/assets/aistudio/IMG_20261109_114247_503_e7ccbfff.jpg"
          alt="lenzy_dev logo"
          referrerPolicy="no-referrer"
          className="w-28 h-28 rounded-2xl object-cover border border-white/15 mb-4 shadow-2xl"
        />
        <p className="text-sm font-medium text-zinc-200">lenzy_dev Interactive Studio</p>
        <p className="text-xs text-zinc-400 mt-1">
          Brauzeringizda WebGL o‘chirilgan — soddalashtirilgan ko‘rinish faol.
        </p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-[380px] sm:h-[460px] lg:h-[540px] rounded-2xl border border-white/[0.09] bg-[#07080C] overflow-hidden shadow-[0_24px_70px_-15px_rgba(0,0,0,0.85)]">
      {/* Subtle architectural radial glow behind 3D subject */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_46%,rgba(59,130,246,0.22)_0%,rgba(15,23,42,0.12)_42%,transparent_72%)]"
      />

      {/* Isolated WebGL canvas mount */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Top-Left minimalist spec label (no pulsing dots, solid rgba surface) */}
      <div className="pointer-events-none absolute top-4 left-4 px-3 py-1.5 rounded-lg bg-[#0B0C10]/88 border border-white/10 text-xs text-zinc-300 flex items-center gap-2">
        <span className="font-mono text-blue-400">3D</span>
        <span aria-hidden="true" className="text-zinc-600">·</span>
        <span>Aylantirish uchun torting</span>
      </div>

      {/* Collapsible Unified Bottom Control Dock (no backdrop-blur over WebGL) */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center max-w-[94%]">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="mb-1.5 px-3 py-1 rounded-md bg-[#0B0C10]/92 border border-white/10 text-[11px] font-medium text-zinc-300 hover:text-white flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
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
          <div className="flex items-center gap-1.5 p-1.5 rounded-xl bg-[#0B0C10]/94 border border-white/12 shadow-xl">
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
