import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  computeSeatAngle,
  interpolateSpinAngle,
  normalizeAngle,
} from '../../shared/bottleMath';
import type { Player, SpinState } from '../../shared/types';

export interface BottleStage3DProps {
  mode: 'title' | 'game';
  spin: SpinState;
  players: Player[];
  onTickSound?: (speedRatio: number) => void;
  onSpinVisualComplete?: () => void;
}

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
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

function createTableSurfaceTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size / 2);
  grad.addColorStop(0, '#1a1c2e');
  grad.addColorStop(0.55, '#121320');
  grad.addColorStop(0.92, '#0d0e18');
  grad.addColorStop(1, '#090a12');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Concentric precision compass markings on tabletop
  ctx.strokeStyle = 'rgba(139, 92, 246, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.42, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(59, 130, 246, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.26, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle tick marks around perimeter
  for (let i = 0; i < 48; i++) {
    const a = (i * Math.PI * 2) / 48;
    const r0 = size * (i % 4 === 0 ? 0.43 : 0.445);
    const r1 = size * 0.46;
    ctx.strokeStyle = i % 4 === 0 ? 'rgba(96, 165, 250, 0.45)' : 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = i % 4 === 0 ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(size / 2 + Math.cos(a) * r0, size / 2 + Math.sin(a) * r0);
    ctx.lineTo(size / 2 + Math.cos(a) * r1, size / 2 + Math.sin(a) * r1);
    ctx.stroke();
  }

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    bctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
    bctx.fillRect(x, y, 2, 2);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

function createBottleLabelTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0c0d18';
  ctx.fillRect(0, 0, w, h);

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#1e1b4b');
  grad.addColorStop(0.5, '#0f172a');
  grad.addColorStop(1, '#312e81');
  ctx.fillStyle = grad;
  ctx.fillRect(8, 8, w - 16, h - 16);

  ctx.strokeStyle = '#60a5fa';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, w - 28, h - 28);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 58px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('H0M', w / 2, h / 2 - 22);

  ctx.fillStyle = '#93c5fd';
  ctx.font = '600 24px Outfit, sans-serif';
  ctx.fillText('SPIN & TRUTH', w / 2, h / 2 + 34);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildRealisticGlassBottle(
  isSoftwareGl: boolean,
  maxAnisotropy: number,
): THREE.Group {
  const bottleGroup = new THREE.Group();

  // Lathe profile along +Y, then rotated -PI/2 around Z so bottom is -X and mouth is +X
  const outerProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -1.55),
    new THREE.Vector2(0.46, -1.55),
    new THREE.Vector2(0.52, -1.44),
    new THREE.Vector2(0.54, -0.35),
    new THREE.Vector2(0.50, 0.12),
    new THREE.Vector2(0.28, 0.56),
    new THREE.Vector2(0.18, 0.92),
    new THREE.Vector2(0.18, 1.48),
    new THREE.Vector2(0.225, 1.54),
    new THREE.Vector2(0.225, 1.64),
    new THREE.Vector2(0.15, 1.66),
    new THREE.Vector2(0.13, 1.44),
  ];

  const glassGeo = new THREE.LatheGeometry(outerProfile, 40);
  glassGeo.rotateZ(-Math.PI / 2);
  glassGeo.computeVertexNormals();

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#dbeafe'),
    metalness: 0.02,
    roughness: 0.06,
    transmission: isSoftwareGl ? 0 : 0.92,
    transparent: true,
    opacity: isSoftwareGl ? 0.42 : 1.0,
    ior: 1.52,
    thickness: 0.85,
    attenuationColor: new THREE.Color('#6366f1'),
    attenuationDistance: 2.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.45,
    depthWrite: false,
  });

  const glassMesh = new THREE.Mesh(glassGeo, glassMat);
  glassMesh.renderOrder = 3;
  glassMesh.castShadow = !isSoftwareGl;
  bottleGroup.add(glassMesh);

  // Inner tinted liquid core so refraction and color depth read richly on every device
  const liquidProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -1.42),
    new THREE.Vector2(0.43, -1.42),
    new THREE.Vector2(0.45, -0.35),
    new THREE.Vector2(0.41, 0.08),
    new THREE.Vector2(0.0, 0.12),
  ];
  const liquidGeo = new THREE.LatheGeometry(liquidProfile, 32);
  liquidGeo.rotateZ(-Math.PI / 2);
  const liquidMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#4f46e5'),
    emissive: new THREE.Color('#312e81'),
    emissiveIntensity: 0.32,
    roughness: 0.15,
    metalness: 0.05,
    transparent: true,
    opacity: 0.82,
    clearcoat: 0.8,
  });
  const liquidMesh = new THREE.Mesh(liquidGeo, liquidMat);
  liquidMesh.renderOrder = 1;
  bottleGroup.add(liquidMesh);

  // Label band around mid barrel
  const labelGeo = new THREE.CylinderGeometry(0.546, 0.546, 0.72, 36, 1, true);
  labelGeo.rotateZ(-Math.PI / 2);
  const labelMat = new THREE.MeshStandardMaterial({
    map: createBottleLabelTexture(maxAnisotropy),
    roughness: 0.35,
    metalness: 0.25,
  });
  const labelMesh = new THREE.Mesh(labelGeo, labelMat);
  labelMesh.position.x = -0.68;
  labelMesh.renderOrder = 2;
  bottleGroup.add(labelMesh);

  // Brushed metallic neck collar (distinguishes neck/mouth clearly)
  const collarGeo = new THREE.CylinderGeometry(0.21, 0.22, 0.26, 32);
  collarGeo.rotateZ(-Math.PI / 2);
  const collarMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#93c5fd'),
    metalness: 0.92,
    roughness: 0.18,
  });
  const collarMesh = new THREE.Mesh(collarGeo, collarMat);
  collarMesh.position.x = 1.24;
  collarMesh.castShadow = !isSoftwareGl;
  bottleGroup.add(collarMesh);

  // Electric blue directional tip ring at mouth (+X = Answerer)
  const mouthTipGeo = new THREE.TorusGeometry(0.19, 0.038, 14, 32);
  mouthTipGeo.rotateY(Math.PI / 2);
  const mouthTipMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#3b82f6'),
    emissive: new THREE.Color('#3b82f6'),
    emissiveIntensity: 1.4,
    roughness: 0.2,
    metalness: 0.4,
  });
  const mouthTip = new THREE.Mesh(mouthTipGeo, mouthTipMat);
  mouthTip.position.x = 1.62;
  bottleGroup.add(mouthTip);

  // Royal purple directional ring at bottom (-X = Questioner)
  const baseRingGeo = new THREE.TorusGeometry(0.49, 0.04, 14, 36);
  baseRingGeo.rotateY(Math.PI / 2);
  const baseRingMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#a855f7'),
    emissive: new THREE.Color('#8b5cf6'),
    emissiveIntensity: 1.15,
    roughness: 0.25,
    metalness: 0.5,
  });
  const baseRing = new THREE.Mesh(baseRingGeo, baseRingMat);
  baseRing.position.x = -1.52;
  bottleGroup.add(baseRing);

  // Lift bottle so its widest barrel (radius ~0.54) rests flush on table y = 0
  bottleGroup.position.y = 0.56;
  return bottleGroup;
}

const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();

export function BottleStage3D({
  mode,
  spin,
  players,
  onTickSound,
  onSpinVisualComplete,
}: BottleStage3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef({
    mode,
    spin,
    players,
    onTickSound,
    onSpinVisualComplete,
  });
  propsRef.current = {
    mode,
    spin,
    players,
    onTickSound,
    onSpinVisualComplete,
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const isCompactDevice =
      window.matchMedia('(max-width: 768px)').matches ||
      (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#07070b');
    scene.fog = new THREE.FogExp2('#07070b', 0.045);

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 80);
    camera.position.set(0, 7.2, 6.4);
    camera.lookAt(0, 0.3, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    // A capped DPR prevents a 2x/3x mobile canvas from multiplying fill-rate
    // cost, while retaining the sharper setting on desktop GPUs.
    const pixelRatio = isSoftwareGl
      ? 1
      : Math.min(window.devicePixelRatio, isCompactDevice ? 1.25 : 2);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // Lighting rig: warm key + cool fill + purple/blue rim lights
    const hemiLight = new THREE.HemisphereLight('#93c5fd', '#1e1b4b', 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff5eb', 2.4);
    keyLight.position.set(4.5, 9, 4.5);
    keyLight.castShadow = !isSoftwareGl;
    const shadowMapSize = isCompactDevice ? 512 : 1024;
    keyLight.shadow.mapSize.width = shadowMapSize;
    keyLight.shadow.mapSize.height = shadowMapSize;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 22;
    keyLight.shadow.camera.left = -5;
    keyLight.shadow.camera.right = 5;
    keyLight.shadow.camera.top = 5;
    keyLight.shadow.camera.bottom = -5;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const blueRim = new THREE.PointLight('#3b82f6', 6, 18, 1.5);
    blueRim.position.set(-4.5, 3.2, -3.5);
    scene.add(blueRim);

    const purpleRim = new THREE.PointLight('#8b5cf6', 6, 18, 1.5);
    purpleRim.position.set(4.5, 3.2, 3.5);
    scene.add(purpleRim);

    // Circular luxury table group
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const tableGroup = new THREE.Group();
    const { map: tableMap, bumpMap: tableBump } = createTableSurfaceTextures(maxAniso);

    const tableTopGeo = new THREE.CylinderGeometry(3.45, 3.55, 0.24, 64);
    const tableTopMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tableMap,
      bumpMap: tableBump,
      bumpScale: 0.015,
      roughness: 0.36,
      metalness: 0.25,
    });
    const tableTop = new THREE.Mesh(tableTopGeo, tableTopMat);
    tableTop.position.y = -0.12;
    tableTop.receiveShadow = true;
    tableGroup.add(tableTop);

    const rimGeo = new THREE.TorusGeometry(3.48, 0.14, 18, 64);
    rimGeo.rotateX(Math.PI / 2);
    const rimMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#27293d'),
      metalness: 0.82,
      roughness: 0.24,
    });
    const rimMesh = new THREE.Mesh(rimGeo, rimMat);
    rimMesh.position.y = 0.0;
    tableGroup.add(rimMesh);

    const centerPlateGeo = new THREE.CylinderGeometry(0.68, 0.72, 0.04, 36);
    const centerPlateMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#1f2235'),
      metalness: 0.88,
      roughness: 0.2,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const centerPlate = new THREE.Mesh(centerPlateGeo, centerPlateMat);
    centerPlate.position.y = 0.02;
    tableGroup.add(centerPlate);

    // Directional answerer/questioner ground indicator arcs
    const mouthBeamGeo = new THREE.PlaneGeometry(1.75, 0.16);
    mouthBeamGeo.rotateX(-Math.PI / 2);
    mouthBeamGeo.translate(1.85, 0.03, 0);
    const mouthBeamMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#3b82f6'),
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const mouthBeam = new THREE.Mesh(mouthBeamGeo, mouthBeamMat);
    scene.add(mouthBeam);

    const baseBeamGeo = new THREE.PlaneGeometry(1.45, 0.16);
    baseBeamGeo.rotateX(-Math.PI / 2);
    baseBeamGeo.translate(-1.65, 0.03, 0);
    const baseBeamMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#a855f7'),
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const baseBeam = new THREE.Mesh(baseBeamGeo, baseBeamMat);
    scene.add(baseBeam);

    // Contact shadow plane directly beneath bottle
    const shadowPlaneGeo = new THREE.PlaneGeometry(3.8, 1.45);
    shadowPlaneGeo.rotateX(-Math.PI / 2);
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    const contactShadow = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    contactShadow.position.y = 0.025;
    scene.add(contactShadow);

    scene.add(tableGroup);

    const bottle = buildRealisticGlassBottle(isSoftwareGl, maxAniso);
    scene.add(bottle);

    // Seat marker orbs around rim in 3D space (matching computeSeatAngle 1-to-1)
    const seatMarkersGroup = new THREE.Group();
    scene.add(seatMarkersGroup);
    const markerGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.06, 20);
    const markerMaterials: THREE.MeshStandardMaterial[] = [];
    for (let i = 0; i < 12; i++) {
      const m = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#334155'),
        emissive: new THREE.Color('#1e293b'),
        emissiveIntensity: 0.4,
        metalness: 0.6,
        roughness: 0.3,
      });
      markerMaterials.push(m);
      const mesh = new THREE.Mesh(markerGeo, m);
      mesh.visible = false;
      seatMarkersGroup.add(mesh);
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let disposed = false;
    let lastTickStep = 0;
    let lastCompletedSpinId = '';
    let showcaseAngle = 0.55;
    let lastTime = performance.now();

    function syncSeatMarkers() {
      const { players: list, spin: currentSpin, mode: curMode } = propsRef.current;
      const count = curMode === 'title' ? 0 : list.length;
      const radius = 3.22;
      seatMarkersGroup.children.forEach((child, idx) => {
        if (idx >= count) {
          child.visible = false;
          return;
        }
        const player = list[idx];
        const theta = computeSeatAngle(idx, count);
        child.visible = true;
        child.position.set(Math.cos(theta) * radius, 0.05, Math.sin(theta) * radius);

        const mat = markerMaterials[idx];
        if (!currentSpin.isSpinning && player.id === currentSpin.answererId) {
          mat.color.set('#60a5fa');
          mat.emissive.set('#3b82f6');
          mat.emissiveIntensity = 1.6;
        } else if (!currentSpin.isSpinning && player.id === currentSpin.questionerId) {
          mat.color.set('#c084fc');
          mat.emissive.set('#8b5cf6');
          mat.emissiveIntensity = 1.6;
        } else {
          mat.color.set('#475569');
          mat.emissive.set('#1e293b');
          mat.emissiveIntensity = 0.3;
        }
      });
    }

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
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
      const now = performance.now();
      const rawDt = (now - lastTime) / 1000;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      lastTime = now;

      const { mode: curMode, spin: curSpin, onTickSound: tickCb, onSpinVisualComplete: doneCb } =
        propsRef.current;

      syncSeatMarkers();

      const aspect = camera.aspect || 1;
      const isDesktopWide = aspect >= 1.25;
      const portraitZoom = aspect < 1 ? Math.min(2.05, 1.08 / Math.max(aspect, 0.44)) : 1;

      if (curMode === 'title') {
        showcaseAngle += dt * 0.42;
        bottle.rotation.y = showcaseAngle;
        contactShadow.rotation.y = showcaseAngle;
        mouthBeamMat.opacity = 0;
        baseBeamMat.opacity = 0;

        if (isDesktopWide) {
          const isRtl = document.documentElement.dir !== 'ltr';
          const shiftX = isRtl ? 1.85 : -1.85;
          _camTargetPos.set(shiftX + Math.sin(showcaseAngle * 0.25) * 0.65, 4.9, 7.2);
          _camTargetLook.set(shiftX, 0.25, 0);
        } else {
          _camTargetPos.set(0, 5.4 * portraitZoom, 7.0 * portraitZoom);
          _camTargetLook.set(0, 0.2, 0.4);
        }
        camera.position.lerp(_camTargetPos, 1 - Math.exp(-4 * dt));
        camera.lookAt(_camTargetLook);
      } else {
        const wallNow = Date.now();
        if (curSpin.isSpinning) {
          const res = interpolateSpinAngle(
            curSpin.startAngle,
            curSpin.targetAngle,
            curSpin.startedAt,
            curSpin.durationMs,
            wallNow,
          );
          bottle.rotation.y = res.angle;
          contactShadow.rotation.y = res.angle;
          mouthBeam.rotation.y = res.angle;
          baseBeam.rotation.y = res.angle;
          mouthBeamMat.opacity = 0.18;
          baseBeamMat.opacity = 0.18;

          const tickStep = Math.floor(res.angle / (Math.PI / 3));
          if (tickStep !== lastTickStep) {
            lastTickStep = tickStep;
            tickCb?.(Math.max(0.05, 1 - res.progress));
          }
          if (res.finished && lastCompletedSpinId !== curSpin.spinId) {
            lastCompletedSpinId = curSpin.spinId;
            doneCb?.();
          }
        } else {
          const restAngle = curSpin.targetAngle || Math.PI / 2;
          bottle.rotation.y = restAngle;
          contactShadow.rotation.y = restAngle;
          mouthBeam.rotation.y = restAngle;
          baseBeam.rotation.y = restAngle;
          const showIndicators = Boolean(curSpin.answererId && curSpin.questionerId);
          mouthBeamMat.opacity = showIndicators ? 0.48 : 0.0;
          baseBeamMat.opacity = showIndicators ? 0.48 : 0.0;
        }

        // Elevated top-angled camera framing the circular table cleanly above the bottom dock
        _camTargetPos.set(0, 8.8 * portraitZoom, 5.4 * portraitZoom);
        _camTargetLook.set(0, 0.1, 0.85);
        camera.position.lerp(_camTargetPos, 1 - Math.exp(-5 * dt));
        camera.lookAt(_camTargetLook);
      }

      // Subtle bottle wobble settle when spinning fast
      if (curMode === 'game' && curSpin.isSpinning) {
        const elapsed = (Date.now() - curSpin.startedAt) / Math.max(1, curSpin.durationMs);
        const wobble = (1 - Math.min(1, elapsed)) * Math.sin(elapsed * 32) * 0.025;
        bottle.rotation.z = wobble;
      } else {
        bottle.rotation.z = normalizeAngle(bottle.rotation.z) > 0.001 ? bottle.rotation.z * 0.85 : 0;
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    let lastAspect = camera.aspect;
    const handleResize = () => {
      if (!container || disposed) return;
      const w = Math.max(container.clientWidth, 320);
      const h = Math.max(container.clientHeight, 320);
      const nextAspect = w / h;
      camera.aspect = nextAspect;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (Math.abs(nextAspect - lastAspect) > 0.2) {
        lastAspect = nextAspect;
        const pZoom = nextAspect < 1 ? Math.min(2.05, 1.08 / Math.max(nextAspect, 0.44)) : 1;
        if (propsRef.current.mode === 'game') {
          camera.position.set(0, 8.8 * pZoom, 5.4 * pZoom);
          camera.lookAt(0, 0.1, 0.85);
        }
        renderer.render(scene, camera);
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      envTex.dispose();
      tableMap.dispose();
      tableBump.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      data-testid="bottle-3d-canvas"
      className="absolute inset-0 w-full h-full overflow-hidden select-none"
    />
  );
}
