'use client';

import { useEffect, useRef, useState } from 'react';
import { Box, ShieldCheck } from 'lucide-react';

export interface CivicDioramaThreeProps {
  mode:
    | 'hero-mobile'
    | 'hero-desktop'
    | 'hero-wide'
    | 'hero-mobile-pure'
    | 'privacy-desktop';
  activeLayer?: 1 | 2 | 3;
  shieldActive?: boolean;
  simulating?: boolean;
  className?: string;
}

const EXACT_POS = { x: 0.42, z: 1.05 } as const;
const DOME_POS = { x: -0.45, z: 0.25 } as const;

export function CivicDioramaThree({
  mode,
  activeLayer = 2,
  shieldActive = true,
  simulating = false,
  className = '',
}: CivicDioramaThreeProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);

  const stateRef = useRef({ mode, activeLayer, shieldActive, simulating });
  useEffect(() => {
    stateRef.current = { mode, activeLayer, shieldActive, simulating };
  }, [mode, activeLayer, shieldActive, simulating]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let rafId = 0;
    let resizeObserver: ResizeObserver | null = null;
    let cleanupPointers: (() => void) | null = null;
    let disposeThree: (() => void) | null = null;

    async function init() {
      const THREE = await import('three');
      if (disposed || !containerRef.current) return;

      const host = containerRef.current;
      let renderer: import('three').WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
        });
      } catch {
        if (!disposed) setWebglError(true);
        return;
      }

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setClearColor(0x000000, 0);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;

      const canvas = renderer.domElement;
      canvas.style.position = 'absolute';
      canvas.style.inset = '0';
      canvas.style.display = 'block';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.touchAction =
        stateRef.current.mode === 'hero-mobile' ||
        stateRef.current.mode === 'hero-wide' ||
        stateRef.current.mode === 'hero-mobile-pure'
          ? 'pan-y'
          : 'none';
      canvas.style.cursor = 'grab';
      host.innerHTML = '';
      host.appendChild(canvas);

      const getIsDark = () =>
        typeof document !== 'undefined' &&
        document.documentElement.classList.contains('dark');

      const scene = new THREE.Scene();
      scene.background = null;

      const initRect = host.getBoundingClientRect();
      const width = Math.max(host.clientWidth || initRect.width, 320);
      const height = Math.max(host.clientHeight || initRect.height, 230);
      renderer.setSize(width, height, false);

      const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 100);

      // Soft matte architectural studio lighting (warm key + hemisphere + cool rim)
      const hemiLight = new THREE.HemisphereLight(0xffffff, 0x94a3b8, 1.05);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.5);
      keyLight.position.set(7.5, 11.5, 6.5);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 26;
      const d = 6;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0008;
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x5eead4, 0.42);
      rimLight.position.set(-7, 5, -6);
      scene.add(rimLight);

      // Root group strictly holding physical city meshes (keeps wide shadow plane outside bounding box!)
      const cityGroup = new THREE.Group();
      scene.add(cityGroup);

      // Shared matte architectural materials tuned for pure white Light & slate Dark modes
      const stoneMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.86,
        metalness: 0.02,
      });
      const plinthLowerMat = new THREE.MeshStandardMaterial({
        color: getIsDark() ? 0x1e293b : 0x475569,
        roughness: 0.78,
        metalness: 0.08,
      });
      const plinthTrimMat = new THREE.MeshStandardMaterial({
        color: 0x0d9488,
        roughness: 0.45,
        metalness: 0.15,
      });
      const roadMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.92,
        metalness: 0.02,
      });
      const dashMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.8,
      });
      const bldgWhiteMat = new THREE.MeshStandardMaterial({
        color: 0xeef2f6,
        roughness: 0.78,
        metalness: 0.03,
      });
      const bldgWarmMat = new THREE.MeshStandardMaterial({
        color: 0xdde4ee,
        roughness: 0.8,
        metalness: 0.03,
      });
      const bldgSlateMat = new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        roughness: 0.76,
        metalness: 0.05,
      });
      const roofNavyMat = new THREE.MeshStandardMaterial({
        color: 0x1e3a5f,
        roughness: 0.68,
        metalness: 0.1,
      });
      const awningTealMat = new THREE.MeshStandardMaterial({
        color: 0x0d9488,
        roughness: 0.6,
        metalness: 0.08,
      });
      const trunkMat = new THREE.MeshStandardMaterial({
        color: 0x6b4f3a,
        roughness: 0.92,
      });
      const treeLightMat = new THREE.MeshStandardMaterial({
        color: 0x10b981,
        roughness: 0.75,
      });
      const treeDarkMat = new THREE.MeshStandardMaterial({
        color: 0x059669,
        roughness: 0.78,
      });
      const poleMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.5,
        metalness: 0.45,
      });
      const lampMat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xd97706,
        emissiveIntensity: 1.5,
        roughness: 0.3,
      });

      // 1. Base Plinth + Stepped Lower Skirt + Teal Trim
      const baseTop = new THREE.Mesh(
        new THREE.BoxGeometry(7.2, 0.34, 7.2),
        stoneMat
      );
      baseTop.position.y = -0.17;
      baseTop.receiveShadow = true;
      baseTop.castShadow = true;
      cityGroup.add(baseTop);

      const baseTrim = new THREE.Mesh(
        new THREE.BoxGeometry(7.32, 0.06, 7.32),
        plinthTrimMat
      );
      baseTrim.position.y = -0.35;
      cityGroup.add(baseTrim);

      const baseSkirt = new THREE.Mesh(
        new THREE.BoxGeometry(7.52, 0.28, 7.52),
        plinthLowerMat
      );
      baseSkirt.position.y = -0.52;
      baseSkirt.receiveShadow = true;
      baseSkirt.castShadow = true;
      cityGroup.add(baseSkirt);

      // Subtle neutral ground shadow plane catching soft shadow on pure white Light Mode
      const shadowPlaneMat = new THREE.ShadowMaterial({
        opacity: getIsDark() ? 0.28 : 0.14,
      });
      const shadowPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(18, 18),
        shadowPlaneMat
      );
      shadowPlane.rotation.x = -Math.PI / 2;
      shadowPlane.position.y = -0.68;
      shadowPlane.receiveShadow = true;
      scene.add(shadowPlane);

      // 2. Intersecting Crossroads + Crisp White Center Dashes
      const roadNS = new THREE.Mesh(
        new THREE.BoxGeometry(1.18, 0.025, 7.12),
        roadMat
      );
      roadNS.position.y = 0.012;
      roadNS.receiveShadow = true;
      cityGroup.add(roadNS);

      const roadEW = new THREE.Mesh(
        new THREE.BoxGeometry(7.12, 0.025, 1.18),
        roadMat
      );
      roadEW.position.y = 0.012;
      roadEW.receiveShadow = true;
      cityGroup.add(roadEW);

      const dashGeoNS = new THREE.BoxGeometry(0.06, 0.014, 0.38);
      const dashGeoEW = new THREE.BoxGeometry(0.38, 0.014, 0.06);
      for (const offset of [-2.8, -2.0, -1.2, 1.2, 2.0, 2.8]) {
        const dNS = new THREE.Mesh(dashGeoNS, dashMat);
        dNS.position.set(0, 0.029, offset);
        cityGroup.add(dNS);

        const dEW = new THREE.Mesh(dashGeoEW, dashMat);
        dEW.position.set(offset, 0.029, 0);
        cityGroup.add(dEW);
      }

      // Helper to spawn a crisp matte architectural building with optional parapet roof
      const addBuilding = (
        x: number,
        z: number,
        w: number,
        h: number,
        dLen: number,
        mat: import('three').Material,
        roofAccent?: import('three').Material
      ) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, dLen), mat);
        mesh.position.set(x, h / 2, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        cityGroup.add(mesh);

        if (roofAccent) {
          const cap = new THREE.Mesh(
            new THREE.BoxGeometry(w + 0.06, 0.09, dLen + 0.06),
            roofAccent
          );
          cap.position.set(x, h + 0.045, z);
          cap.castShadow = true;
          cap.receiveShadow = true;
          cityGroup.add(cap);
        }
      };

      // 3. 14 Procedural Low-Poly Buildings framing the intersection
      // NW Quadrant (School / Civic Hall)
      addBuilding(-2.05, -2.05, 1.75, 1.05, 1.3, bldgWhiteMat, roofNavyMat);
      addBuilding(-2.35, -1.05, 0.9, 0.72, 0.75, bldgWarmMat);
      addBuilding(-1.25, -2.75, 0.85, 1.35, 0.75, bldgSlateMat, roofNavyMat);

      // NE Quadrant (Residential blocks)
      addBuilding(1.85, -1.75, 1.05, 1.62, 1.0, bldgWhiteMat, roofNavyMat);
      addBuilding(2.75, -2.45, 0.88, 1.15, 0.88, bldgWarmMat);
      addBuilding(1.15, -2.78, 0.82, 0.85, 0.72, bldgSlateMat);

      // SW Quadrant (Neighborhood blocks + teal civic awning)
      addBuilding(-1.65, 1.65, 1.1, 1.28, 0.95, bldgWhiteMat, awningTealMat);
      addBuilding(-2.68, 1.95, 0.78, 0.88, 0.9, bldgWarmMat);
      addBuilding(-1.45, 2.75, 1.2, 0.7, 0.74, bldgSlateMat);
      addBuilding(-2.62, 2.88, 0.74, 0.95, 0.72, bldgWhiteMat);

      // SE Quadrant (Framing hazard corner)
      addBuilding(2.05, 1.85, 1.15, 0.92, 1.05, bldgWarmMat, roofNavyMat);
      addBuilding(2.75, 1.12, 0.72, 0.68, 0.72, bldgWhiteMat);
      addBuilding(1.65, 2.85, 0.95, 1.18, 0.72, bldgSlateMat);
      addBuilding(2.75, 2.8, 0.75, 0.8, 0.75, bldgWhiteMat);

      // 4. Stylized Low-Poly Trees
      const addTree = (x: number, z: number, scale = 1, alt = false) => {
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.05 * scale, 0.065 * scale, 0.34 * scale, 7),
          trunkMat
        );
        trunk.position.set(x, 0.17 * scale, z);
        trunk.castShadow = true;
        cityGroup.add(trunk);

        const canopy = new THREE.Mesh(
          alt
            ? new THREE.ConeGeometry(0.26 * scale, 0.6 * scale, 7)
            : new THREE.IcosahedronGeometry(0.25 * scale, 0),
          alt ? treeDarkMat : treeLightMat
        );
        canopy.position.set(x, (alt ? 0.56 : 0.48) * scale, z);
        canopy.castShadow = true;
        canopy.receiveShadow = true;
        cityGroup.add(canopy);
      };

      addTree(-0.98, -1.08, 1.05, false);
      addTree(-2.98, -1.95, 0.92, true);
      addTree(0.98, -1.12, 0.95, true);
      addTree(2.88, -1.1, 1.02, false);
      addTree(-2.92, 1.02, 0.88, false);
      addTree(1.06, 2.25, 0.92, true);

      // 5. Two Miniature Streetlight Poles with Amber Emissive Lamps
      const addStreetlight = (x: number, z: number, armDirX: number) => {
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.025, 0.035, 0.98, 6),
          poleMat
        );
        pole.position.set(x, 0.49, z);
        pole.castShadow = true;
        cityGroup.add(pole);

        const arm = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.025, 0.025),
          poleMat
        );
        arm.position.set(x + armDirX * 0.11, 0.97, z);
        cityGroup.add(arm);

        const bulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.06, 10, 8),
          lampMat
        );
        bulb.position.set(x + armDirX * 0.21, 0.94, z);
        cityGroup.add(bulb);
      };

      addStreetlight(-0.74, -0.74, 1);
      addStreetlight(0.74, 0.74, -1);

      // 6. Subtle Damaged-Road Hazard Patch + Amber Safety Cone
      const pothole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.24, 0.018, 12),
        new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.95 })
      );
      pothole.position.set(EXACT_POS.x, 0.028, EXACT_POS.z);
      cityGroup.add(pothole);

      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.075, 0.2, 8),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55 })
      );
      cone.position.set(EXACT_POS.x + 0.18, 0.12, EXACT_POS.z - 0.14);
      cone.castShadow = true;
      cityGroup.add(cone);

      // 7. Interactive Exact Doorstep Pin (#DC2626)
      const exactPinGroup = new THREE.Group();
      exactPinGroup.position.set(EXACT_POS.x, 0.56, EXACT_POS.z);
      const pinMat = new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        emissive: 0x7f1d1d,
        emissiveIntensity: 0.35,
        roughness: 0.32,
      });
      const pinCone = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 0.44, 16),
        pinMat
      );
      pinCone.rotation.x = Math.PI;
      pinCone.position.y = -0.14;
      pinCone.castShadow = true;
      exactPinGroup.add(pinCone);

      const pinHead = new THREE.Mesh(
        new THREE.SphereGeometry(0.21, 18, 14),
        pinMat
      );
      pinHead.position.y = 0.14;
      pinHead.castShadow = true;
      exactPinGroup.add(pinHead);

      const pinCollar = new THREE.Mesh(
        new THREE.TorusGeometry(0.1, 0.026, 8, 20),
        dashMat
      );
      pinCollar.position.set(0, 0.14, 0.17);
      exactPinGroup.add(pinCollar);
      cityGroup.add(exactPinGroup);

      // 8. Three Orbiting Crimson EXIF Metadata Cubes
      const exifGroup = new THREE.Group();
      exifGroup.position.set(EXACT_POS.x, 1.15, EXACT_POS.z);
      const exifCubeMat = new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        emissive: 0x991b1b,
        emissiveIntensity: 0.3,
        roughness: 0.35,
      });
      const exifCubes: import('three').Mesh[] = [];
      for (let i = 0; i < 3; i += 1) {
        const cube = new THREE.Mesh(
          new THREE.BoxGeometry(0.19, 0.19, 0.19),
          exifCubeMat
        );
        cube.castShadow = true;
        exifGroup.add(cube);
        exifCubes.push(cube);
      }
      cityGroup.add(exifGroup);

      // 9. Horizontal Translucent Teal 3D EXIF Scanner Plane
      const scannerMat = new THREE.MeshStandardMaterial({
        color: 0x14b8a6,
        emissive: 0x0d9488,
        emissiveIntensity: 0.8,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const scannerPlane = new THREE.Mesh(
        new THREE.BoxGeometry(1.45, 0.035, 1.45),
        scannerMat
      );
      scannerPlane.position.set(EXACT_POS.x, 0.85, EXACT_POS.z);
      cityGroup.add(scannerPlane);

      // 10. Offset 3D ~200m Privacy Shield Dome (#0D9488)
      const domeGroup = new THREE.Group();
      domeGroup.position.set(DOME_POS.x, 0.025, DOME_POS.z);

      const domeMat = new THREE.MeshStandardMaterial({
        color: 0x0d9488,
        emissive: 0x0f766e,
        emissiveIntensity: 0.28,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
        roughness: 0.25,
      });
      const domeShell = new THREE.Mesh(
        new THREE.SphereGeometry(1.52, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2),
        domeMat
      );
      domeGroup.add(domeShell);

      const archMat = new THREE.MeshStandardMaterial({
        color: 0x2dd4bf,
        emissive: 0x0d9488,
        emissiveIntensity: 0.45,
        roughness: 0.3,
      });
      const archA = new THREE.Mesh(
        new THREE.TorusGeometry(1.53, 0.022, 8, 48, Math.PI),
        archMat
      );
      domeGroup.add(archA);

      const archB = new THREE.Mesh(
        new THREE.TorusGeometry(1.53, 0.022, 8, 48, Math.PI),
        archMat
      );
      archB.rotation.y = Math.PI / 2;
      domeGroup.add(archB);

      const radarRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.53, 0.04, 10, 56),
        archMat
      );
      radarRing.rotation.x = Math.PI / 2;
      radarRing.position.y = 0.03;
      domeGroup.add(radarRing);

      const innerRing = new THREE.Mesh(
        new THREE.RingGeometry(1.36, 1.49, 48),
        new THREE.MeshBasicMaterial({
          color: 0x0d9488,
          transparent: true,
          opacity: 0.38,
          side: THREE.DoubleSide,
        })
      );
      innerRing.rotation.x = -Math.PI / 2;
      innerRing.position.y = 0.02;
      domeGroup.add(innerRing);

      cityGroup.add(domeGroup);

      // 11. Verified Emerald Beacon (#059669) above Dome Center
      const beaconGroup = new THREE.Group();
      beaconGroup.position.set(DOME_POS.x, 1.92, DOME_POS.z);

      const emeraldMat = new THREE.MeshStandardMaterial({
        color: 0x059669,
        emissive: 0x047857,
        emissiveIntensity: 0.55,
        roughness: 0.25,
        metalness: 0.15,
      });
      const diamond = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.24, 0),
        emeraldMat
      );
      diamond.castShadow = true;
      beaconGroup.add(diamond);

      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.38, 0.028, 8, 32),
        new THREE.MeshStandardMaterial({
          color: 0x34d399,
          emissive: 0x059669,
          emissiveIntensity: 0.5,
          roughness: 0.3,
        })
      );
      halo.rotation.x = Math.PI / 2;
      beaconGroup.add(halo);

      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 0.5, 8),
        emeraldMat
      );
      stem.position.y = -0.35;
      beaconGroup.add(stem);

      cityGroup.add(beaconGroup);

      // Compute bounding box strictly from cityGroup at rest (excluding wide shadow plane)
      const box = new THREE.Box3().setFromObject(cityGroup);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const rHoriz = Math.hypot(size.x, size.z) / 2;
      const rVert = size.y / 2;

      const dir = new THREE.Vector3(1, 0.78, 1).normalize();
      const sinA = dir.y;
      const cosA = Math.hypot(dir.x, dir.z);
      // Perspective front-corner shift keeps the nearest rotating plinth corner inside the bottom margin
      const frontShift = Math.max(0, rHoriz * cosA - rVert * sinA);

      let currentDist = 20;
      const updateCameraSize = (w: number, h: number) => {
        camera.aspect = w / h;
        const vFov = THREE.MathUtils.degToRad(camera.fov);
        const tanV = Math.tan(vFov / 2);
        const tanH = tanV * (w / h);
        const projectedVert = rHoriz * sinA + rVert * cosA;
        const isPureMobile = stateRef.current.mode === 'hero-mobile-pure';
        const isNarrow = w < 640;
        const distH =
          (rHoriz / tanH) *
          (isPureMobile
            ? 0.96
            : isNarrow
              ? 0.92
              : stateRef.current.mode === 'hero-wide'
                ? 1.1
                : stateRef.current.mode === 'hero-mobile'
                  ? 1.08
                  : 1.12);
        const distV =
          (projectedVert / tanV) *
            (isPureMobile
              ? 1.05
              : isNarrow
                ? 1.04
                : stateRef.current.mode === 'hero-wide'
                  ? 1.18
                  : stateRef.current.mode === 'hero-mobile'
                    ? 1.18
                    : 1.24) +
          frontShift;
        const dist = Math.max(distH, distV);
        currentDist = dist;
        camera.near = 0.1;
        camera.far = dist * 4;
        camera.position.copy(center).addScaledVector(dir, dist);
        camera.lookAt(center);
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      };

      updateCameraSize(width, height);

      // Pointer & Touch Orbit State (horizontal-only on mobile for scroll safety!)
      let targetYaw = Math.PI * 0.25;
      let currentYaw = targetYaw;
      let targetPitch = Math.atan2(dir.y, cosA);
      let currentPitch = targetPitch;
      let dragging = false;
      let lastX = 0;
      let lastY = 0;

      const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
      let reducedMotion = motionMq.matches;
      const onMotionChange = (e: MediaQueryListEvent) => {
        reducedMotion = e.matches;
      };
      motionMq.addEventListener('change', onMotionChange);

      const onPointerDown = (e: PointerEvent) => {
        dragging = true;
        lastX = e.clientX;
        lastY = e.clientY;
        canvas.style.cursor = 'grabbing';
      };

      const onPointerMove = (e: PointerEvent) => {
        if (!dragging) return;
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;

        targetYaw += dx * 0.0085;
        if (
          stateRef.current.mode !== 'hero-mobile' &&
          stateRef.current.mode !== 'hero-mobile-pure' &&
          e.pointerType !== 'touch'
        ) {
          targetPitch = Math.max(0.42, Math.min(0.95, targetPitch + dy * 0.0045));
        }
      };

      const onPointerUp = () => {
        dragging = false;
        canvas.style.cursor = 'grab';
      };

      canvas.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);

      cleanupPointers = () => {
        motionMq.removeEventListener('change', onMotionChange);
        canvas.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
      };

      // Responsive ResizeObserver ignoring collapsed <10px frames
      resizeObserver = new ResizeObserver(() => {
        const rect = host.getBoundingClientRect();
        const w = rect.width;
        const h = rect.height;
        if (w < 10 || h < 10) return;
        updateCameraSize(w, h);
      });
      resizeObserver.observe(host);

      // Sync plinth skirt & ground shadow opacity with Light/Dark mode toggle
      const themeObserver = new MutationObserver(() => {
        const dark = getIsDark();
        plinthLowerMat.color.setHex(dark ? 0x1e293b : 0x475569);
        shadowPlaneMat.opacity = dark ? 0.28 : 0.14;
      });
      themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['class'],
      });

      // Smooth frame-interpolated animation loop
      let pinScale = 0.1;
      let exifScale = 0.01;
      let domeScale = 1.0;
      let beaconScale = 1.0;
      let scanOpacity = 0;
      let elapsed = 0;
      let prevTime = performance.now();

      const animate = (now: number) => {
        if (disposed) return;
        const dt = Math.min((now - prevTime) / 1000, 0.05);
        prevTime = now;
        elapsed += dt;

        const { mode: m, activeLayer: layer, shieldActive: shield, simulating: sim } =
          stateRef.current;

        // Smooth idle slow orbit when not dragging & not reduced motion
        if (!dragging && !reducedMotion) {
          targetYaw += 0.0025;
        }

        currentYaw += (targetYaw - currentYaw) * 0.09;
        currentPitch += (targetPitch - currentPitch) * 0.09;

        camera.position.set(
          center.x + Math.sin(currentYaw) * Math.cos(currentPitch) * currentDist,
          center.y + Math.sin(currentPitch) * currentDist,
          center.z + Math.cos(currentYaw) * Math.cos(currentPitch) * currentDist
        );
        camera.lookAt(center);

        // Compute target object states per mode
        const showExactPin = m === 'hero-mobile' ? !shield : layer === 1;
        const showExifCubes = m === 'hero-mobile' ? !shield : layer === 1;
        const showScanner = m !== 'hero-mobile' && (layer === 1 || sim);
        const showDome = m === 'hero-mobile' ? shield : layer >= 2;
        const showBeacon = m === 'hero-mobile' ? shield : layer === 3;

        const lerpFactor = reducedMotion ? 1 : 0.1;

        pinScale += ((showExactPin ? 1 : 0.01) - pinScale) * lerpFactor;
        exactPinGroup.visible = pinScale > 0.05;
        exactPinGroup.scale.setScalar(pinScale);
        exactPinGroup.position.y =
          (showExactPin ? 0.56 : 0.08) +
          (reducedMotion ? 0 : Math.sin(elapsed * 2.8) * 0.06 * pinScale);

        exifScale += ((showExifCubes ? 1 : 0.01) - exifScale) * lerpFactor;
        exifGroup.visible = exifScale > 0.05;
        exifGroup.scale.setScalar(exifScale);
        for (let i = 0; i < exifCubes.length; i += 1) {
          const cube = exifCubes[i]!;
          const angle = elapsed * (reducedMotion ? 0 : 1.1) + (i * Math.PI * 2) / 3;
          cube.position.set(
            Math.cos(angle) * 0.62,
            Math.sin(angle * 1.4 + i) * 0.14,
            Math.sin(angle) * 0.62
          );
          if (!reducedMotion) {
            cube.rotation.x += dt * 1.2;
            cube.rotation.y += dt * 0.9;
          }
        }

        scanOpacity += ((showScanner ? 0.38 : 0) - scanOpacity) * lerpFactor;
        scannerPlane.visible = scanOpacity > 0.02;
        scannerMat.opacity = scanOpacity;
        scannerPlane.position.y = 0.88 + (reducedMotion ? 0 : Math.sin(elapsed * 3.1) * 0.56);

        domeScale += ((showDome ? 1 : 0.001) - domeScale) * lerpFactor;
        domeGroup.visible = domeScale > 0.03;
        domeGroup.scale.setScalar(domeScale);
        if (!reducedMotion) {
          radarRing.rotation.z += dt * 0.45;
          domeGroup.rotation.y += dt * 0.12;
        }

        beaconScale += ((showBeacon ? 1 : 0.001) - beaconScale) * lerpFactor;
        beaconGroup.visible = beaconScale > 0.03;
        beaconGroup.scale.setScalar(beaconScale);
        beaconGroup.position.y =
          1.55 +
          beaconScale * 0.45 +
          (reducedMotion ? 0 : Math.sin(elapsed * 2.4) * 0.07);
        if (!reducedMotion) {
          diamond.rotation.y += dt * 1.1;
          halo.rotation.z -= dt * 0.8;
        }

        renderer.render(scene, camera);
        rafId = requestAnimationFrame(animate);
      };

      rafId = requestAnimationFrame(animate);

      disposeThree = () => {
        themeObserver.disconnect();
        scene.traverse((obj) => {
          const mesh = obj as import('three').Mesh;
          if (mesh.geometry) {
            mesh.geometry.dispose();
          }
          if (mesh.material) {
            if (Array.isArray(mesh.material)) {
              for (const m of mesh.material) m.dispose();
            } else {
              mesh.material.dispose();
            }
          }
        });
        renderer.dispose();
        if (canvas.parentNode === host) {
          host.removeChild(canvas);
        }
      };
    }

    void init();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      cleanupPointers?.();
      disposeThree?.();
    };
  }, []);

  if (webglError) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-transparent px-6 text-center text-slate-800 dark:text-white ${className}`}
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-600/15 text-teal-700 dark:text-teal-300">
          {shieldActive ? (
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          ) : (
            <Box className="h-6 w-6" aria-hidden="true" />
          )}
        </div>
        <p className="text-sm font-bold">3D Neighborhood Privacy Model</p>
        <p className="max-w-xs text-xs text-slate-600 dark:text-slate-300">
          WebGL is unavailable on this browser — CivicLens EXIF stripping and
          ~200m coordinate protection remain active.
        </p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label="Interactive Three.js 3D miniature civic neighborhood diorama demonstrating EXIF metadata stripping, ~200m privacy shield dome, and human verification beacon"
      className={`relative h-full min-h-[220px] w-full select-none bg-transparent ${className}`}
    />
  );
}
