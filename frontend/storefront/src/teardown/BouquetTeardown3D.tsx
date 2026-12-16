import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { formatVnd } from "@flowerchain/shared";
import {
  BESPOKE_STEM_TIERS,
  BOUQUET_LAYERS,
  computeBouquetPose,
  estimateBespokePriceVnd,
  paletteForSku,
  RIBBON_SWATCHES,
  WRAP_SWATCHES,
  type BespokeStemTier,
  type CameraPreset,
  type LayerId,
} from "./bouquetModel";
import "./teardown-studio.css";

interface BouquetTeardown3DProps {
  sku?: string;
  title?: string;
  compact?: boolean;
  onOrderBespoke?: () => void;
}

const CAMERA_PRESETS: Record<CameraPreset, { label: string; theta: number; phi: number; radius: number; targetY: number }> = {
  THREE_QUARTER: { label: "3/4", theta: 0.65, phi: 1.18, radius: 7.4, targetY: 0.35 },
  TOP: { label: "Trên", theta: 0.4, phi: 0.32, radius: 6.9, targetY: 0.85 },
  SIDE: { label: "Ngang", theta: 1.55, phi: 1.48, radius: 7.8, targetY: 0.25 },
  DETAIL: { label: "Cận cảnh", theta: 0.5, phi: 0.92, radius: 4.9, targetY: 1.15 },
};

type LightingMood = "STUDIO" | "SUNSET" | "GALA";

const LIGHTING_MOODS: Record<
  LightingMood,
  { label: string; hemiSky: number; hemiGround: number; hemiInt: number; keyColor: number; keyInt: number; rimColor: number; rimInt: number; exposure: number; bgClass: string }
> = {
  STUDIO: { label: "Studio", hemiSky: 0xfffdf8, hemiGround: 0xd8d1c7, hemiInt: 1.15, keyColor: 0xfff7ea, keyInt: 1.35, rimColor: 0xeef3fa, rimInt: 0.65, exposure: 1.05, bgClass: "" },
  SUNSET: { label: "Hoàng hôn", hemiSky: 0xffd7b0, hemiGround: 0x7c5848, hemiInt: 1.05, keyColor: 0xffa65c, keyInt: 1.55, rimColor: 0xffd1a9, rimInt: 0.85, exposure: 1.08, bgClass: "td-stage--sunset" },
  GALA: { label: "Dạ tiệc", hemiSky: 0xbec8e8, hemiGround: 0x262130, hemiInt: 0.9, keyColor: 0xffe4c4, keyInt: 1.45, rimColor: 0x8ea7ff, rimInt: 1.1, exposure: 1.12, bgClass: "td-stage--gala" },
};

export function BouquetTeardown3D({ sku, title, compact = false, onOrderBespoke }: BouquetTeardown3DProps) {
  const palette = useMemo(() => paletteForSku(sku), [sku]);
  const [consoleMode, setConsoleMode] = useState<"INSPECT" | "BESPOKE">("INSPECT");
  const [stemTier, setStemTier] = useState<BespokeStemTier>(12);
  const [wrapId, setWrapId] = useState(WRAP_SWATCHES[0].id);
  const [ribbonId, setRibbonId] = useState(RIBBON_SWATCHES[0].id);
  const [explode, setExplode] = useState(0.35);
  const [activeLayer, setActiveLayer] = useState<LayerId>("ALL");
  const [xray, setXray] = useState(false);
  const [cadWireframe, setCadWireframe] = useState(false);
  const [crossSection, setCrossSection] = useState(false);
  const [particlesOn, setParticlesOn] = useState(true);
  const [lightingMood, setLightingMood] = useState<LightingMood>("STUDIO");
  const [autoTour, setAutoTour] = useState(true);
  const [camPreset, setCamPreset] = useState<CameraPreset>("THREE_QUARTER");
  const [webglReady, setWebglReady] = useState(true);

  const selectedWrap = useMemo(() => WRAP_SWATCHES.find((w) => w.id === wrapId) ?? WRAP_SWATCHES[0], [wrapId]);
  const selectedRibbon = useMemo(() => RIBBON_SWATCHES.find((r) => r.id === ribbonId) ?? RIBBON_SWATCHES[0], [ribbonId]);
  const bespokePriceVnd = useMemo(
    () => estimateBespokePriceVnd(stemTier, selectedWrap, selectedRibbon),
    [stemTier, selectedWrap, selectedRibbon],
  );

  const hostRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({
    explode: 0.35,
    activeLayer: "ALL" as LayerId,
    xray: false,
    cadWireframe: false,
    crossSection: false,
    particlesOn: true,
    lightingMood: "STUDIO" as LightingMood,
    wrapHex: WRAP_SWATCHES[0].hex,
    ribbonHex: RIBBON_SWATCHES[0].hex,
    stemScale: 1.0,
    autoTour: true,
    camPreset: "THREE_QUARTER" as CameraPreset,
    theta: CAMERA_PRESETS.THREE_QUARTER.theta,
    phi: CAMERA_PRESETS.THREE_QUARTER.phi,
    radius: CAMERA_PRESETS.THREE_QUARTER.radius,
    targetY: CAMERA_PRESETS.THREE_QUARTER.targetY,
    targetTheta: CAMERA_PRESETS.THREE_QUARTER.theta,
    targetPhi: CAMERA_PRESETS.THREE_QUARTER.phi,
    targetRadius: CAMERA_PRESETS.THREE_QUARTER.radius,
    targetLookY: CAMERA_PRESETS.THREE_QUARTER.targetY,
  });

  stateRef.current.explode = explode;
  stateRef.current.activeLayer = activeLayer;
  stateRef.current.xray = xray;
  stateRef.current.cadWireframe = cadWireframe;
  stateRef.current.crossSection = crossSection;
  stateRef.current.particlesOn = particlesOn;
  stateRef.current.lightingMood = lightingMood;
  stateRef.current.wrapHex = consoleMode === "BESPOKE" ? selectedWrap.hex : palette.wrapHex;
  stateRef.current.ribbonHex = consoleMode === "BESPOKE" ? selectedRibbon.hex : palette.ribbonHex;
  stateRef.current.stemScale = consoleMode === "BESPOKE" ? (stemTier === 24 ? 1.18 : stemTier === 18 ? 1.09 : 1.0) : 1.0;
  stateRef.current.autoTour = autoTour;

  const telemetry = useMemo(() => computeBouquetPose(explode, palette), [explode, palette]);

  function handControlToUser() {
    if (stateRef.current.autoTour) {
      stateRef.current.autoTour = false;
      setAutoTour(false);
    }
  }

  function selectCamera(preset: CameraPreset) {
    handControlToUser();
    setCamPreset(preset);
    const p = CAMERA_PRESETS[preset];
    stateRef.current.targetTheta = p.theta;
    stateRef.current.targetPhi = p.phi;
    stateRef.current.targetRadius = p.radius;
    stateRef.current.targetLookY = p.targetY;
  }

  function selectLayer(id: LayerId) {
    handControlToUser();
    setActiveLayer((prev) => (prev === id ? "ALL" : id));
    if (id !== "ALL" && explode < 0.45) {
      setExplode(0.62);
    }
  }

  useEffect(() => {
    const container = hostRef.current;
    if (!container || typeof window === "undefined") return;

    let disposed = false;
    let rafId = 0;
    let cleanupListeners: (() => void) | null = null;
    let rendererDispose: (() => void) | null = null;

    import("three")
      .then((THREE) => {
        if (disposed || !container) return;

        let renderer: InstanceType<typeof THREE.WebGLRenderer>;
        try {
          renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
        } catch {
          setWebglReady(false);
          return;
        }

        const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        renderer.setPixelRatio(dpr);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.05;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.localClippingEnabled = true;

        const clipPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0.06);

        const width = Math.max(container.clientWidth, 320);
        const height = Math.max(container.clientHeight, 360);
        renderer.setSize(width, height, false);
        container.innerHTML = "";
        container.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 80);

        // Light studio lighting (elvarofficial/teardown rule #5: pale studio, soft contrast)
        const hemi = new THREE.HemisphereLight(0xfffdf8, 0xd8d1c7, 1.15);
        scene.add(hemi);

        const keyLight = new THREE.DirectionalLight(0xfff7ea, 1.35);
        keyLight.position.set(4.5, 7.5, 5.2);
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.set(1024, 1024);
        keyLight.shadow.bias = -0.0005;
        scene.add(keyLight);

        const rimLight = new THREE.DirectionalLight(0xeef3fa, 0.65);
        rimLight.position.set(-5.0, 3.8, -4.5);
        scene.add(rimLight);

        // Soft studio floor shadow receiver (with polygonOffset per teardown rules)
        const floor = new THREE.Mesh(
          new THREE.CircleGeometry(3.6, 48),
          new THREE.ShadowMaterial({ opacity: 0.13, polygonOffset: true, polygonOffsetFactor: 1 }),
        );
        floor.rotation.x = -Math.PI / 2;
        floor.position.y = -2.45;
        floor.receiveShadow = true;
        scene.add(floor);

        // Architectural polar measurement ring for CAD mode
        const cadGrid = new THREE.PolarGridHelper(2.65, 12, 5, 48, 0x8b7e74, 0xc7beb4);
        cadGrid.position.y = -2.44;
        cadGrid.visible = false;
        scene.add(cadGrid);

        // Floating ambient botanical pollen / shimmer particles
        const particleCount = 48;
        const particlePositions = new Float32Array(particleCount * 3);
        const particleSeeds: Array<{ angle: number; radius: number; yBase: number; speed: number }> = [];
        for (let i = 0; i < particleCount; i++) {
          const angle = (i / particleCount) * Math.PI * 2;
          const radius = 1.15 + ((i * 37) % 100) * 0.015;
          const yBase = -1.2 + ((i * 53) % 100) * 0.032;
          const speed = 0.25 + ((i * 19) % 100) * 0.004;
          particleSeeds.push({ angle, radius, yBase, speed });
          particlePositions[i * 3] = Math.cos(angle) * radius;
          particlePositions[i * 3 + 1] = yBase;
          particlePositions[i * 3 + 2] = Math.sin(angle) * radius;
        }
        const particleGeo = new THREE.BufferGeometry();
        particleGeo.setAttribute("position", new THREE.BufferAttribute(particlePositions, 3));
        const particleMat = new THREE.PointsMaterial({
          color: palette.secondaryHex,
          size: 0.065,
          transparent: true,
          opacity: 0.65,
          depthWrite: false,
        });
        const particleCloud = new THREE.Points(particleGeo, particleMat);
        scene.add(particleCloud);

        // Root bouquet assembly
        const root = new THREE.Group();
        scene.add(root);

        type LayerKey = Exclude<LayerId, "ALL">;
        const groups: Record<LayerKey, InstanceType<typeof THREE.Group>> = {
          BLOOMS: new THREE.Group(),
          FOLIAGE: new THREE.Group(),
          WRAP: new THREE.Group(),
          RIBBON: new THREE.Group(),
          STEMS: new THREE.Group(),
        };
        (Object.values(groups) as Array<InstanceType<typeof THREE.Group>>).forEach((g) => root.add(g));

        const layerMaterials: Record<LayerKey, Array<InstanceType<typeof THREE.MeshStandardMaterial>>> = {
          BLOOMS: [],
          FOLIAGE: [],
          WRAP: [],
          RIBBON: [],
          STEMS: [],
        };

        const registerMat = (key: LayerKey, params: ConstructorParameters<typeof THREE.MeshStandardMaterial>[0]) => {
          const mat = new THREE.MeshStandardMaterial({ ...params, transparent: true, opacity: 1 });
          layerMaterials[key].push(mat);
          return mat;
        };

        // 1. BLOOMS: 12 sculpted layered floral blossoms arranged in a phyllotaxis crown
        const primaryPetalMat = registerMat("BLOOMS", { color: palette.primaryHex, roughness: 0.62, metalness: 0.02, side: THREE.DoubleSide });
        const secondaryPetalMat = registerMat("BLOOMS", { color: palette.secondaryHex, roughness: 0.58, metalness: 0.02, side: THREE.DoubleSide });
        const budCenterMat = registerMat("BLOOMS", { color: 0xf4d892, roughness: 0.7, metalness: 0.0 });

        const bloomPositions: Array<{ x: number; y: number; z: number; tiltX: number; tiltZ: number; scale: number }> = [];
        const goldenAngle = 2.3999632;
        const bloomCount = 12;
        for (let i = 0; i < bloomCount; i++) {
          const r = i === 0 ? 0.0 : 0.38 + Math.sqrt(i / bloomCount) * 0.78;
          const angle = i * goldenAngle;
          const x = Math.cos(angle) * r;
          const z = Math.sin(angle) * r;
          const y = 0.28 - r * r * 0.26;
          const bloomGroup = new THREE.Group();
          bloomGroup.position.set(x, y, z);
          bloomGroup.rotation.set(z * 0.42, angle, -x * 0.42);
          const scale = i === 0 ? 1.08 : 0.86 + ((i % 3) * 0.08);
          bloomGroup.scale.setScalar(scale);

          // Center bud
          const core = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), budCenterMat);
          core.castShadow = true;
          bloomGroup.add(core);

          // Inner petal ring (6 petals)
          const petalGeo = new THREE.SphereGeometry(0.16, 14, 10, 0, Math.PI * 1.1, 0, Math.PI * 0.72);
          for (let p = 0; p < 6; p++) {
            const a = (p / 6) * Math.PI * 2;
            const petal = new THREE.Mesh(petalGeo, i % 3 === 0 ? secondaryPetalMat : primaryPetalMat);
            petal.position.set(Math.cos(a) * 0.11, 0.02, Math.sin(a) * 0.11);
            petal.rotation.set(0.45, -a, 0.25);
            petal.castShadow = true;
            bloomGroup.add(petal);
          }

          // Outer petal ring (8 petals)
          for (let p = 0; p < 8; p++) {
            const a = (p / 8) * Math.PI * 2 + 0.35;
            const petal = new THREE.Mesh(petalGeo, primaryPetalMat);
            petal.scale.set(1.22, 1.15, 0.9);
            petal.position.set(Math.cos(a) * 0.2, -0.02, Math.sin(a) * 0.2);
            petal.rotation.set(0.88, -a, 0.2);
            petal.castShadow = true;
            bloomGroup.add(petal);
          }

          groups.BLOOMS.add(bloomGroup);
          bloomPositions.push({ x, y, z, tiltX: z * 0.42, tiltZ: -x * 0.42, scale });
        }

        // 2. FOLIAGE: 10 arched eucalyptus branches around the crown
        const leafMat = registerMat("FOLIAGE", { color: 0x5c775c, roughness: 0.68, metalness: 0.02, side: THREE.DoubleSide });
        const leafLightMat = registerMat("FOLIAGE", { color: 0x7b987a, roughness: 0.65, metalness: 0.02, side: THREE.DoubleSide });
        const leafGeo = new THREE.CircleGeometry(0.18, 12);
        leafGeo.scale(0.62, 1.35, 1);

        const foliageItems: Array<{ mesh: InstanceType<typeof THREE.Group>; baseX: number; baseZ: number }> = [];
        for (let i = 0; i < 10; i++) {
          const angle = (i / 10) * Math.PI * 2 + 0.2;
          const branch = new THREE.Group();
          const r = 1.05;
          const bx = Math.cos(angle) * r;
          const bz = Math.sin(angle) * r;
          branch.position.set(bx, 0, bz);
          branch.rotation.set(0.32, -angle, 0.22);

          for (let k = 0; k < 4; k++) {
            const leaf = new THREE.Mesh(leafGeo, k % 2 === 0 ? leafMat : leafLightMat);
            leaf.position.set((k % 2 === 0 ? -1 : 1) * 0.14, k * 0.18 - 0.18, k * 0.06);
            leaf.rotation.set(0.5 - k * 0.1, (k % 2 === 0 ? 0.5 : -0.5), 0.3);
            leaf.castShadow = true;
            branch.add(leaf);
          }
          groups.FOLIAGE.add(branch);
          foliageItems.push({ mesh: branch, baseX: bx, baseZ: bz });
        }

        // 3. WRAP: Dual-layer pleated craft linen wrapper cones
        const wrapOuterMat = registerMat("WRAP", { color: palette.wrapHex, roughness: 0.88, metalness: 0.0, side: THREE.DoubleSide });
        const wrapInnerMat = registerMat("WRAP", { color: 0xf7f2e8, roughness: 0.9, metalness: 0.0, side: THREE.DoubleSide });

        const outerCone = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 0.34, 2.05, 18, 1, true), wrapOuterMat);
        outerCone.position.y = 0.25;
        outerCone.castShadow = true;
        outerCone.receiveShadow = true;
        groups.WRAP.add(outerCone);

        const innerCone = new THREE.Mesh(new THREE.CylinderGeometry(1.24, 0.3, 1.95, 16, 1, true), wrapInnerMat);
        innerCone.position.y = 0.34;
        innerCone.rotation.y = 0.28;
        groups.WRAP.add(innerCone);

        // 4. RIBBON: Satin waist collar + bow loops + tails
        const ribbonMat = registerMat("RIBBON", { color: palette.ribbonHex, roughness: 0.48, metalness: 0.08, side: THREE.DoubleSide });
        const collar = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.07, 14, 36), ribbonMat);
        collar.rotation.x = Math.PI / 2;
        collar.castShadow = true;
        groups.RIBBON.add(collar);

        for (const side of [-1, 1]) {
          const loop = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.048, 10, 24), ribbonMat);
          loop.position.set(side * 0.24, 0.02, 0.42);
          loop.rotation.set(0.2, side * 0.35, side * 0.4);
          groups.RIBBON.add(loop);

          const tail = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.82), ribbonMat);
          tail.position.set(side * 0.14, -0.44, 0.45);
          tail.rotation.set(-0.18, 0, side * 0.22);
          groups.RIBBON.add(tail);
        }

        // 5. STEMS: Bundled floral stems + hydration sleeve at base
        const stemMat = registerMat("STEMS", { color: 0x456144, roughness: 0.72, metalness: 0.0 });
        const hydrationMat = registerMat("STEMS", { color: 0xd9d2c5, roughness: 0.86, metalness: 0.0 });

        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          const rad = i === 0 ? 0 : 0.14 + (i % 2) * 0.07;
          const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 1.55, 8), stemMat);
          stem.position.set(Math.cos(a) * rad, 0.15, Math.sin(a) * rad);
          stem.rotation.set(Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12);
          stem.castShadow = true;
          groups.STEMS.add(stem);
        }

        const hydrationCore = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.27, 0.42, 20), hydrationMat);
        hydrationCore.position.y = -0.48;
        groups.STEMS.add(hydrationCore);

        // Pointer drag orbit + wheel zoom
        let dragging = false;
        let lastX = 0;
        let lastY = 0;

        const onPointerDown = (ev: PointerEvent) => {
          dragging = true;
          lastX = ev.clientX;
          lastY = ev.clientY;
          handControlToUser();
          container.setPointerCapture?.(ev.pointerId);
        };
        const onPointerMove = (ev: PointerEvent) => {
          if (!dragging) return;
          const dx = ev.clientX - lastX;
          const dy = ev.clientY - lastY;
          lastX = ev.clientX;
          lastY = ev.clientY;
          stateRef.current.targetTheta -= dx * 0.009;
          stateRef.current.targetPhi = Math.max(0.28, Math.min(2.15, stateRef.current.targetPhi - dy * 0.008));
        };
        const onPointerUp = (ev: PointerEvent) => {
          dragging = false;
          container.releasePointerCapture?.(ev.pointerId);
        };
        const onWheel = (ev: WheelEvent) => {
          ev.preventDefault();
          handControlToUser();
          stateRef.current.targetRadius = Math.max(4.2, Math.min(11.5, stateRef.current.targetRadius + ev.deltaY * 0.004));
        };

        container.addEventListener("pointerdown", onPointerDown);
        container.addEventListener("pointermove", onPointerMove);
        container.addEventListener("pointerup", onPointerUp);
        container.addEventListener("pointercancel", onPointerUp);
        container.addEventListener("wheel", onWheel, { passive: false });

        const onResize = () => {
          if (!container || disposed) return;
          const w = Math.max(container.clientWidth, 280);
          const h = Math.max(container.clientHeight, 320);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h, false);
        };
        window.addEventListener("resize", onResize);

        cleanupListeners = () => {
          container.removeEventListener("pointerdown", onPointerDown);
          container.removeEventListener("pointermove", onPointerMove);
          container.removeEventListener("pointerup", onPointerUp);
          container.removeEventListener("pointercancel", onPointerUp);
          container.removeEventListener("wheel", onWheel);
          window.removeEventListener("resize", onResize);
        };
        rendererDispose = () => {
          renderer.dispose();
        };

        const startTime = performance.now();
        const renderFrame = (nowMs: number) => {
          if (disposed) return;
          rafId = window.requestAnimationFrame(renderFrame);

          const elapsed = (nowMs - startTime) * 0.001;
          const s = stateRef.current;

          // Gentle auto-tour when visitor hasn't taken control
          if (s.autoTour && !reducedMotion) {
            s.targetTheta += 0.0045;
          }

          // Smooth camera damping
          s.theta += (s.targetTheta - s.theta) * 0.1;
          s.phi += (s.targetPhi - s.phi) * 0.1;
          s.radius += (s.targetRadius - s.radius) * 0.1;
          s.targetY += (s.targetLookY - s.targetY) * 0.1;

          camera.position.set(
            s.radius * Math.sin(s.phi) * Math.sin(s.theta),
            s.targetY + s.radius * Math.cos(s.phi),
            s.radius * Math.sin(s.phi) * Math.cos(s.theta),
          );
          camera.lookAt(0, s.targetY, 0);

          // Pose every subsystem strictly from computeBouquetPose()
          const pose = computeBouquetPose(s.explode, palette);
          (Object.keys(groups) as LayerKey[]).forEach((key) => {
            const lp = pose.poses[key];
            groups[key].position.y = lp.y;
          });

          // Radial bloom & foliage expansion during teardown
          groups.BLOOMS.children.forEach((child, idx) => {
            const bp = bloomPositions[idx];
            if (!bp) return;
            const spread = pose.poses.BLOOMS.spread;
            child.position.set(bp.x * spread, bp.y, bp.z * spread);
          });
          foliageItems.forEach(({ mesh, baseX, baseZ }) => {
            const spread = pose.poses.FOLIAGE.spread;
            mesh.position.x = baseX * spread;
            mesh.position.z = baseZ * spread;
          });

          // Subtle living sway on blooms (teardown rule: nothing dead-still)
          if (!reducedMotion) {
            groups.BLOOMS.rotation.y = Math.sin(elapsed * 0.7) * 0.04;
          }

          // Real-time Bespoke wrap, ribbon & canopy scale update
          wrapOuterMat.color.setHex(s.wrapHex);
          ribbonMat.color.setHex(s.ribbonHex);
          const curScale = groups.BLOOMS.scale.x;
          const nextScale = curScale + (s.stemScale - curScale) * 0.14;
          groups.BLOOMS.scale.setScalar(nextScale);
          groups.FOLIAGE.scale.setScalar(nextScale);

          // Real-time lighting mood model
          const mood = LIGHTING_MOODS[s.lightingMood];
          hemi.color.setHex(mood.hemiSky);
          hemi.groundColor.setHex(mood.hemiGround);
          hemi.intensity = mood.hemiInt;
          keyLight.color.setHex(mood.keyColor);
          keyLight.intensity = mood.keyInt;
          rimLight.color.setHex(mood.rimColor);
          rimLight.intensity = mood.rimInt;
          renderer.toneMappingExposure = mood.exposure;

          // CAD polar reference grid & floating botanical particle aura
          cadGrid.visible = s.cadWireframe;
          particleCloud.visible = s.particlesOn;
          if (s.particlesOn && !reducedMotion) {
            const posAttr = particleGeo.getAttribute("position") as InstanceType<typeof THREE.BufferAttribute>;
            for (let i = 0; i < particleCount; i++) {
              const seed = particleSeeds[i];
              const a = seed.angle + elapsed * seed.speed;
              const y = seed.yBase + Math.sin(elapsed * 0.9 + i) * 0.16;
              posAttr.setXYZ(i, Math.cos(a) * seed.radius, y, Math.sin(a) * seed.radius);
            }
            posAttr.needsUpdate = true;
          }

          // Subsystem isolation, X-Ray cutaway, CAD wireframe & vertical cross-section plane
          const activeClips = s.crossSection ? [clipPlane] : [];
          (Object.keys(layerMaterials) as LayerKey[]).forEach((key) => {
            const isSelected = s.activeLayer === "ALL" || s.activeLayer === key;
            let targetOpacity = isSelected ? 1.0 : 0.16;
            if (key === "WRAP" && s.xray) {
              targetOpacity = Math.min(targetOpacity, 0.24);
            }
            for (const mat of layerMaterials[key]) {
              mat.opacity += (targetOpacity - mat.opacity) * 0.18;
              mat.depthWrite = mat.opacity > 0.7;
              mat.wireframe = s.cadWireframe;
              mat.clippingPlanes = activeClips;
            }
          });

          renderer.render(scene, camera);
        };

        rafId = window.requestAnimationFrame(renderFrame);
      })
      .catch(() => {
        if (!disposed) setWebglReady(false);
      });

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      cleanupListeners?.();
      rendererDispose?.();
    };
  }, [palette]);

  const activeSpec = activeLayer === "ALL" ? null : BOUQUET_LAYERS.find((l) => l.id === activeLayer) ?? null;

  return (
    <div
      className={compact ? "td-shell td-shell--compact" : "td-shell"}
      style={{ "--td-accent": palette.accentHex } as CSSProperties}
      data-testid="bouquet-teardown-3d"
    >
      <div className={`td-stage-card ${LIGHTING_MOODS[lightingMood].bgClass}`}>
        <div className="td-hud-top">
          <div className="td-badge-row">
            <span className="td-kicker">
              <i className="td-kicker-dot" aria-hidden="true" />
              3D Teardown · {title ?? palette.name}
            </span>
          </div>
          <div className="td-cam-bar" role="group" aria-label="Góc máy 3D">
            {(Object.keys(CAMERA_PRESETS) as CameraPreset[]).map((key) => (
              <button
                key={key}
                type="button"
                className="td-mini-btn"
                aria-pressed={camPreset === key && !autoTour}
                onClick={() => selectCamera(key)}
              >
                {CAMERA_PRESETS[key].label}
              </button>
            ))}
            <button
              type="button"
              className="td-mini-btn"
              aria-pressed={xray}
              onClick={() => {
                handControlToUser();
                setXray((v) => !v);
              }}
            >
              X-Ray
            </button>
            <button
              type="button"
              className="td-mini-btn"
              aria-pressed={cadWireframe}
              onClick={() => {
                handControlToUser();
                setCadWireframe((v) => !v);
              }}
            >
              CAD
            </button>
            <button
              type="button"
              className="td-mini-btn"
              aria-pressed={crossSection}
              onClick={() => {
                handControlToUser();
                setCrossSection((v) => !v);
              }}
            >
              Mặt cắt
            </button>
            <button
              type="button"
              className="td-mini-btn"
              aria-pressed={autoTour}
              onClick={() => setAutoTour((v) => !v)}
            >
              Auto Tour
            </button>
          </div>
        </div>

        {webglReady ? (
          <div
            ref={hostRef}
            className="td-canvas-host"
            aria-label={`Mô hình 3D tách lớp của ${title ?? palette.name}. Kéo chuột để xoay, cuộn để phóng to.`}
          />
        ) : (
          <div className="td-fallback">
            <p>Mô phỏng 3D tương tác (yêu cầu WebGL trên trình duyệt). Dùng thanh trượt bên dưới để xem thông số tách lớp.</p>
          </div>
        )}

        <div className="td-mood-strip" role="group" aria-label="Mô hình ánh sáng & hiệu ứng 3D">
          {(Object.keys(LIGHTING_MOODS) as LightingMood[]).map((m) => (
            <button
              key={m}
              type="button"
              className="td-mood-chip"
              aria-pressed={lightingMood === m}
              onClick={() => setLightingMood(m)}
            >
              {LIGHTING_MOODS[m].label}
            </button>
          ))}
          <button
            type="button"
            className="td-mood-chip"
            aria-pressed={particlesOn}
            onClick={() => setParticlesOn((v) => !v)}
          >
            {particlesOn ? "Hạt phấn: Bật" : "Hạt phấn: Tắt"}
          </button>
        </div>

        <div className="td-hud-bottom">
          <div className="td-slider-group">
            <label htmlFor={`td-explode-${sku ?? "home"}`}>Tách lớp</label>
            <input
              id={`td-explode-${sku ?? "home"}`}
              type="range"
              min={0}
              max={100}
              step={1}
              value={Math.round(explode * 100)}
              onChange={(e) => {
                handControlToUser();
                setExplode(Number(e.target.value) / 100);
              }}
            />
            <span className="td-slider-val">{telemetry.explodePct}%</span>
          </div>
          <div style={{ display: "flex", gap: "0.4rem" }}>
            <button
              type="button"
              className="td-mini-btn"
              onClick={() => {
                handControlToUser();
                setExplode(0);
                setActiveLayer("ALL");
                setXray(false);
                setCadWireframe(false);
                setCrossSection(false);
              }}
            >
              Thu gọn
            </button>
            <button
              type="button"
              className="td-mini-btn"
              onClick={() => {
                handControlToUser();
                setExplode(0.85);
              }}
            >
              Tách toàn bộ
            </button>
          </div>
        </div>
      </div>

      <aside className="td-console" aria-label="Bảng thông số và các lớp cấu tạo bó hoa">
        <div className="td-console-head">
          <h3>{consoleMode === "INSPECT" ? <>Cấu tạo <em>5 lớp</em></> : <>Tự phối <em>Bespoke 3D</em></>}</h3>
          <div className="td-mode-tabs" role="tablist" aria-label="Chế độ bảng điều khiển 3D">
            <button
              type="button"
              role="tab"
              aria-selected={consoleMode === "INSPECT"}
              className="td-mode-tab"
              onClick={() => setConsoleMode("INSPECT")}
            >
              5 lớp
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={consoleMode === "BESPOKE"}
              className="td-mode-tab"
              onClick={() => {
                handControlToUser();
                setConsoleMode("BESPOKE");
                setExplode(0.18);
                setActiveLayer("ALL");
              }}
            >
              Tự phối
            </button>
          </div>
        </div>

        {consoleMode === "INSPECT" ? (
          <>
            <div className="td-telemetry-grid">
              <div className="td-stat">
                <span>Chiều cao</span>
                <strong>{telemetry.totalHeightMm} mm</strong>
              </div>
              <div className="td-stat">
                <span>Đường kính tán</span>
                <strong>{telemetry.crownDiameterMm} mm</strong>
              </div>
              <div className="td-stat">
                <span>Khoảng tách lớp</span>
                <strong>+{telemetry.layerGapMm} mm</strong>
              </div>
              <div className="td-stat">
                <span>Khối lượng ước tính</span>
                <strong>{telemetry.weightGrams} g</strong>
              </div>
            </div>

            <div className="td-layer-list" role="group" aria-label="Chọn lớp để tách và soi riêng">
              {BOUQUET_LAYERS.map((layer) => (
                <button
                  key={layer.id}
                  type="button"
                  className="td-layer-btn"
                  aria-pressed={activeLayer === layer.id}
                  onClick={() => selectLayer(layer.id)}
                >
                  <span className="td-layer-code">{layer.code}</span>
                  <span className="td-layer-meta">
                    <strong>{layer.label}</strong>
                    <small>{layer.countLabel}</small>
                  </span>
                  <span className="td-layer-offset">+{telemetry.poses[layer.id].offsetMm}mm</span>
                </button>
              ))}
            </div>

            <p className="td-layer-note">
              {activeSpec
                ? <><strong>{activeSpec.label} ({activeSpec.material}):</strong> {activeSpec.description}</>
                : "Nhấn vào từng lớp L-01 → L-05 để soi riêng từng phần, bật X-Ray để nhìn xuyên lớp giấy gói linen, hoặc kéo chuột xoay 360°."}
            </p>
          </>
        ) : (
          <div className="td-bespoke-panel" data-testid="bespoke-3d-composer">
            <div className="td-bespoke-group">
              <span className="td-bespoke-label">Số lượng cành hoa</span>
              <div className="td-bespoke-row">
                {BESPOKE_STEM_TIERS.map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    className="td-mini-btn"
                    aria-pressed={stemTier === tier}
                    onClick={() => setStemTier(tier)}
                  >
                    {tier} cành
                  </button>
                ))}
              </div>
            </div>

            <div className="td-bespoke-group">
              <span className="td-bespoke-label">Giấy gói linen 140gsm</span>
              <div className="td-bespoke-row">
                {WRAP_SWATCHES.map((sw) => (
                  <button
                    key={sw.id}
                    type="button"
                    className="td-swatch-btn"
                    aria-pressed={wrapId === sw.id}
                    onClick={() => setWrapId(sw.id)}
                  >
                    <i className="td-swatch-dot" style={{ backgroundColor: sw.cssHex }} aria-hidden="true" />
                    {sw.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="td-bespoke-group">
              <span className="td-bespoke-label">Ruy băng lụa satin</span>
              <div className="td-bespoke-row">
                {RIBBON_SWATCHES.map((sw) => (
                  <button
                    key={sw.id}
                    type="button"
                    className="td-swatch-btn"
                    aria-pressed={ribbonId === sw.id}
                    onClick={() => setRibbonId(sw.id)}
                  >
                    <i className="td-swatch-dot" style={{ backgroundColor: sw.cssHex }} aria-hidden="true" />
                    {sw.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="td-bespoke-summary">
              <div>
                <span>Giá thiết kế ước tính</span>
                <strong data-testid="bespoke-3d-price">{formatVnd(bespokePriceVnd)}</strong>
              </div>
              {onOrderBespoke && (
                <button type="button" className="fc-btn fc-btn-primary" onClick={onOrderBespoke}>
                  Đặt thiết kế này →
                </button>
              )}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
