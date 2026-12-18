import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export type SimVehicleKind = 'motor' | 'mobil';

export interface VehicleRig {
  root: THREE.Group;
  wheels: THREE.Object3D[];
  riderHead?: THREE.Object3D;
  headlightGlow?: THREE.MeshStandardMaterial;
  dispose: () => void;
}

/**
 * Probes WebGL2 renderer string so headless / software renderers
 * get safe pixelRatio & antialias defaults without stalling.
 */
export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (!dbg) return false;
    const renderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|Software|Apple Software/i.test(renderer);
  } catch {
    return false;
  }
}

function createProceduralEnv(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new RoomEnvironment();
  const envTex = pmrem.fromScene(envScene, 0.04).texture;
  envScene.dispose();
  pmrem.dispose();
  return envTex;
}

/**
 * Builds a composite procedural 3D Vehicle + Driver group.
 * Local orientation:
 * - Ground contact at y = 0
 * - Forward direction along -Z (compass North 0 deg)
 * - Right side along +X
 */
export function createVehicleWithDriver(kind: SimVehicleKind): VehicleRig {
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const wheels: THREE.Object3D[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const matTire = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.84,
      metalness: 0.08,
    })
  );
  const matAlloy = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.28,
      metalness: 0.85,
    })
  );
  const matRimCyan = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.6,
    })
  );
  const matRimPink = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0xdb2777,
      emissiveIntensity: 0.4,
      roughness: 0.25,
      metalness: 0.6,
    })
  );
  const matBodyViolet = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6d28d9,
      roughness: 0.22,
      metalness: 0.72,
    })
  );
  const matAccentPink = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xec4899,
      roughness: 0.28,
      metalness: 0.55,
    })
  );
  const matAccentBlue = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      roughness: 0.24,
      metalness: 0.68,
    })
  );
  const matDarkFrame = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.58,
      metalness: 0.52,
    })
  );
  const matSeat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.78,
      metalness: 0.05,
    })
  );
  const matHeadlight = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 2.0,
      roughness: 0.15,
      metalness: 0.1,
    })
  );
  const matTaillight = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfbcfe8,
      emissive: 0xec4899,
      emissiveIntensity: 1.7,
      roughness: 0.2,
      metalness: 0.1,
    })
  );
  const matVisor = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.35,
      roughness: 0.08,
      metalness: 0.9,
    })
  );
  const matGlass = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x7dd3fc,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.52,
    })
  );
  const matShadowDisc = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x050816,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );

  let riderHead: THREE.Object3D | undefined;

  const makeWheel = (radius: number, width: number, isFront: boolean): THREE.Group => {
    const wheelGroup = new THREE.Group();

    const tireGeo = trackGeo(new THREE.CylinderGeometry(radius, radius, width, 24));
    tireGeo.rotateZ(Math.PI / 2);
    const tire = new THREE.Mesh(tireGeo, matTire);
    wheelGroup.add(tire);

    const hubGeo = trackGeo(new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width * 1.04, 18));
    hubGeo.rotateZ(Math.PI / 2);
    const hub = new THREE.Mesh(hubGeo, matAlloy);
    wheelGroup.add(hub);

    const ringGeo = trackGeo(new THREE.TorusGeometry(radius * 0.68, radius * 0.075, 10, 24));
    ringGeo.rotateY(Math.PI / 2);
    const ringL = new THREE.Mesh(ringGeo, isFront ? matRimCyan : matRimPink);
    ringL.position.x = -width * 0.51;
    const ringR = ringL.clone();
    ringR.position.x = width * 0.51;
    wheelGroup.add(ringL, ringR);

    const spokeGeo = trackGeo(new THREE.BoxGeometry(width * 1.06, radius * 1.15, radius * 0.14));
    const spoke1 = new THREE.Mesh(spokeGeo, matDarkFrame);
    const spoke2 = new THREE.Mesh(spokeGeo, matDarkFrame);
    spoke2.rotation.x = Math.PI / 2;
    wheelGroup.add(spoke1, spoke2);

    return wheelGroup;
  };

  if (kind === 'motor') {
    const wheelR = 0.28;

    const shadowGeo = trackGeo(new THREE.CircleGeometry(0.95, 24));
    shadowGeo.rotateX(-Math.PI / 2);
    const shadow = new THREE.Mesh(shadowGeo, matShadowDisc);
    shadow.scale.set(0.55, 1, 1.12);
    shadow.position.y = 0.01;
    root.add(shadow);

    const frontWheel = makeWheel(wheelR, 0.15, true);
    frontWheel.position.set(0, wheelR, -0.68);
    const rearWheel = makeWheel(wheelR, 0.19, false);
    rearWheel.position.set(0, wheelR, 0.64);
    wheels.push(frontWheel, rearWheel);
    root.add(frontWheel, rearWheel);

    const lowerChassis = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.32, 0.34, 1.04)),
      matDarkFrame
    );
    lowerChassis.position.set(0, 0.42, 0.04);
    root.add(lowerChassis);

    const swingArm = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.24, 0.09, 0.58)),
      matAlloy
    );
    swingArm.position.set(0, 0.31, 0.42);
    root.add(swingArm);

    const fairing = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.4, 0.32, 0.92)),
      matBodyViolet
    );
    fairing.position.set(0, 0.64, -0.08);
    root.add(fairing);

    const sideTrim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.43, 0.07, 0.72)),
      matAccentPink
    );
    sideTrim.position.set(0, 0.63, -0.04);
    root.add(sideTrim);

    const frontCowl = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.34, 0.38, 0.36)),
      matAccentBlue
    );
    frontCowl.position.set(0, 0.76, -0.46);
    frontCowl.rotation.x = -0.35;
    root.add(frontCowl);

    const forkGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.56, 12));
    const forkL = new THREE.Mesh(forkGeo, matAlloy);
    forkL.position.set(-0.1, 0.53, -0.58);
    forkL.rotation.x = -0.34;
    const forkR = forkL.clone();
    forkR.position.x = 0.1;
    root.add(forkL, forkR);

    const visorScreen = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, 0.22, 0.04)),
      matGlass
    );
    visorScreen.position.set(0, 0.97, -0.49);
    visorScreen.rotation.x = -0.62;
    root.add(visorScreen);

    const headlight = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.22, 0.09, 0.07)),
      matHeadlight
    );
    headlight.position.set(0, 0.74, -0.64);
    root.add(headlight);

    const tailBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.26, 0.16, 0.44)),
      matBodyViolet
    );
    tailBody.position.set(0, 0.72, 0.55);
    tailBody.rotation.x = 0.22;
    root.add(tailBody);

    const taillight = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.22, 0.07, 0.06)),
      matTaillight
    );
    taillight.position.set(0, 0.77, 0.77);
    root.add(taillight);

    const seat = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.32, 0.11, 0.56)),
      matSeat
    );
    seat.position.set(0, 0.79, 0.18);
    root.add(seat);

    const handlebar = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.64, 12)),
      matAlloy
    );
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 0.94, -0.36);
    root.add(handlebar);

    const gripGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.12, 10));
    gripGeo.rotateZ(Math.PI / 2);
    const gripL = new THREE.Mesh(gripGeo, matAccentPink);
    gripL.position.set(-0.29, 0.94, -0.36);
    const gripR = new THREE.Mesh(gripGeo, matRimCyan);
    gripR.position.set(0.29, 0.94, -0.36);
    root.add(gripL, gripR);

    // Seated 3D Driver
    const riderGroup = new THREE.Group();
    const matJacket = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e1b4b,
        roughness: 0.62,
        metalness: 0.22,
      })
    );
    const matHelmetShell = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.18,
        metalness: 0.45,
      })
    );

    const pelvis = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, 0.16, 0.24)),
      matSeat
    );
    pelvis.position.set(0, 0.88, 0.16);
    riderGroup.add(pelvis);

    const legGeo = trackGeo(new THREE.CylinderGeometry(0.068, 0.055, 0.42, 12));
    const legL = new THREE.Mesh(legGeo, matSeat);
    legL.position.set(-0.18, 0.66, 0.06);
    legL.rotation.x = 0.55;
    legL.rotation.z = 0.14;
    const legR = new THREE.Mesh(legGeo, matSeat);
    legR.position.set(0.18, 0.66, 0.06);
    legR.rotation.x = 0.55;
    legR.rotation.z = -0.14;
    riderGroup.add(legL, legR);

    const torso = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.36, 0.44, 0.22)),
      matJacket
    );
    torso.position.set(0, 1.12, 0.08);
    torso.rotation.x = -0.32;
    riderGroup.add(torso);

    const jacketStripe = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.38, 0.08, 0.23)),
      matAccentPink
    );
    jacketStripe.position.set(0, 1.19, 0.06);
    jacketStripe.rotation.x = -0.32;
    riderGroup.add(jacketStripe);

    const armGeo = trackGeo(new THREE.CylinderGeometry(0.052, 0.044, 0.44, 12));
    const armL = new THREE.Mesh(armGeo, matJacket);
    armL.position.set(-0.24, 1.09, -0.14);
    armL.rotation.x = 1.05;
    armL.rotation.z = -0.16;
    const armR = new THREE.Mesh(armGeo, matJacket);
    armR.position.set(0.24, 1.09, -0.14);
    armR.rotation.x = 1.05;
    armR.rotation.z = 0.16;
    riderGroup.add(armL, armR);

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 1.44, -0.02);

    const helmet = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.185, 22, 18)),
      matHelmetShell
    );
    helmet.scale.set(0.95, 1.0, 1.12);
    headPivot.add(helmet);

    const helmetCrest = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.055, 0.05, 0.26)),
      matAccentPink
    );
    helmetCrest.position.set(0, 0.175, 0.02);
    headPivot.add(helmetCrest);

    const visor = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.27, 0.11, 0.13)),
      matVisor
    );
    visor.position.set(0, 0.02, -0.145);
    headPivot.add(visor);

    riderHead = headPivot;
    riderGroup.add(headPivot);
    root.add(riderGroup);
  } else {
    const wheelR = 0.25;

    const shadowGeo = trackGeo(new THREE.CircleGeometry(1.35, 24));
    shadowGeo.rotateX(-Math.PI / 2);
    const shadow = new THREE.Mesh(shadowGeo, matShadowDisc);
    shadow.scale.set(0.75, 1, 1.2);
    shadow.position.y = 0.01;
    root.add(shadow);

    const flWheel = makeWheel(wheelR, 0.18, true);
    flWheel.position.set(-0.56, wheelR, -0.68);
    const frWheel = makeWheel(wheelR, 0.18, true);
    frWheel.position.set(0.56, wheelR, -0.68);
    const rlWheel = makeWheel(wheelR, 0.2, false);
    rlWheel.position.set(-0.56, wheelR, 0.68);
    const rrWheel = makeWheel(wheelR, 0.2, false);
    rrWheel.position.set(0.56, wheelR, 0.68);
    wheels.push(flWheel, frWheel, rlWheel, rrWheel);
    root.add(flWheel, frWheel, rlWheel, rrWheel);

    const chassisBase = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.1, 0.18, 2.02)),
      matDarkFrame
    );
    chassisBase.position.set(0, 0.24, 0);
    root.add(chassisBase);

    const mainBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.16, 0.34, 2.08)),
      matBodyViolet
    );
    mainBody.position.set(0, 0.45, 0);
    root.add(mainBody);

    const hood = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.06, 0.14, 0.66)),
      matAccentBlue
    );
    hood.position.set(0, 0.62, -0.62);
    hood.rotation.x = 0.14;
    root.add(hood);

    const sideStrip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.19, 0.06, 1.76)),
      matAccentPink
    );
    sideStrip.position.set(0, 0.43, 0);
    root.add(sideStrip);

    const frontLightL = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, 0.08, 0.06)),
      matHeadlight
    );
    frontLightL.position.set(-0.36, 0.48, -1.04);
    const frontLightR = frontLightL.clone();
    frontLightR.position.x = 0.36;
    root.add(frontLightL, frontLightR);

    const rearLightBar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.98, 0.08, 0.06)),
      matTaillight
    );
    rearLightBar.position.set(0, 0.5, 1.04);
    root.add(rearLightBar);

    const cabinGlass = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.94, 0.34, 1.02)),
      matGlass
    );
    cabinGlass.position.set(0, 0.78, 0.06);
    root.add(cabinGlass);

    const roofCap = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.88, 0.06, 0.86)),
      matBodyViolet
    );
    roofCap.position.set(0, 0.96, 0.08);
    root.add(roofCap);

    const mirrorGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.08, 0.1));
    const mirrorL = new THREE.Mesh(mirrorGeo, matRimCyan);
    mirrorL.position.set(-0.63, 0.66, -0.32);
    const mirrorR = mirrorL.clone();
    mirrorR.position.x = 0.63;
    root.add(mirrorL, mirrorR);

    const driverGroup = new THREE.Group();
    const driverTorso = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.26, 0.24, 0.18)),
      matDarkFrame
    );
    driverTorso.position.set(0.21, 0.66, 0.04);
    const driverHead = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.12, 16, 14)),
      matAlloy
    );
    driverHead.position.set(0.21, 0.84, 0.02);
    const driverVisor = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.18, 0.06, 0.08)),
      matVisor
    );
    driverVisor.position.set(0.21, 0.84, -0.07);
    riderHead = driverHead;
    driverGroup.add(driverTorso, driverHead, driverVisor);
    root.add(driverGroup);
  }

  return {
    root,
    wheels,
    riderHead,
    headlightGlow: matHeadlight,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

/* ============================================================================
 * 1. Landing Page 3D Showroom Preview Canvas (Interactive Turntable)
 * ============================================================================ */
interface ThreeVehiclePreviewCanvasProps {
  vehicleKind: SimVehicleKind;
  className?: string;
}

export const ThreeVehiclePreviewCanvas: React.FC<ThreeVehiclePreviewCanvasProps> = ({
  vehicleKind,
  className = '',
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const yawOffsetRef = useRef<number>(0);
  const isDraggingRef = useRef<boolean>(false);
  const lastXRef = useRef<number>(0);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const isSw = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSw,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSw ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = false;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const envTex = createProceduralEnv(renderer);
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(
      40,
      Math.max(1, host.clientWidth) / Math.max(1, host.clientHeight),
      0.1,
      50
    );
    camera.position.set(2.35, 1.55, 2.55);
    camera.lookAt(0, 0.58, 0);

    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x311042, 0.8);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xe0f2fe, 2.1);
    keyLight.position.set(3.2, 4.8, 3.0);
    scene.add(keyLight);

    const rimPink = new THREE.DirectionalLight(0xf472b6, 1.6);
    rimPink.position.set(-3.5, 2.4, -2.8);
    scene.add(rimPink);

    const baseGeo = new THREE.CylinderGeometry(1.38, 1.48, 0.08, 48);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x0b1026,
      roughness: 0.35,
      metalness: 0.72,
    });
    const platform = new THREE.Mesh(baseGeo, baseMat);
    platform.position.y = -0.04;
    scene.add(platform);

    const ringGeo = new THREE.TorusGeometry(1.39, 0.022, 12, 64);
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0xec4899,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.005;
    scene.add(ring);

    const rig = createVehicleWithDriver(vehicleKind);
    rig.root.scale.setScalar(vehicleKind === 'mobil' ? 0.92 : 1.06);
    scene.add(rig.root);

    const handleResize = () => {
      if (!host) return;
      const w = Math.max(1, host.clientWidth);
      const h = Math.max(1, host.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    handleResize();

    const ro = new ResizeObserver(handleResize);
    ro.observe(host);

    let rafId = 0;
    let lastTime = performance.now();
    let autoAngle = 0.55;
    let disposed = false;

    const animate = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!isDraggingRef.current) {
        autoAngle += dt * 0.55;
      }
      rig.root.rotation.y = autoAngle + yawOffsetRef.current;

      for (const w of rig.wheels) {
        w.rotation.x -= dt * 3.6;
      }

      renderer.render(scene, camera);

      if (isSw) {
        window.setTimeout(() => {
          if (!disposed) rafId = requestAnimationFrame(animate);
        }, 28);
      } else {
        rafId = requestAnimationFrame(animate);
      }
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      rig.dispose();
      baseGeo.dispose();
      baseMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [vehicleKind]);

  return (
    <div
      ref={hostRef}
      className={`relative select-none touch-none cursor-grab active:cursor-grabbing ${className}`}
      onPointerDown={(e) => {
        isDraggingRef.current = true;
        lastXRef.current = e.clientX;
      }}
      onPointerMove={(e) => {
        if (!isDraggingRef.current) return;
        const dx = e.clientX - lastXRef.current;
        lastXRef.current = e.clientX;
        yawOffsetRef.current += dx * 0.012;
      }}
      onPointerUp={() => {
        isDraggingRef.current = false;
      }}
      onPointerCancel={() => {
        isDraggingRef.current = false;
      }}
    />
  );
};

/* ============================================================================
 * 2. Live 3D Map Overlay synced directly to OpenStreetMap (Leaflet) pixels
 * ============================================================================ */
export interface MapVehicleLiveState {
  screenX: number;
  screenY: number;
  bearingDeg: number;
  isMoving: boolean;
  zoom: number;
}

interface ThreeMapVehicleOverlayProps {
  vehicleKind: SimVehicleKind;
  liveStateRef: React.MutableRefObject<MapVehicleLiveState>;
}

const CAM_Y = 120;
const CAM_Z = 78;
const CAM_DIST = Math.sqrt(CAM_Y * CAM_Y + CAM_Z * CAM_Z);
const Z_COMPENSATION = CAM_DIST / CAM_Y;

export const ThreeMapVehicleOverlay: React.FC<ThreeMapVehicleOverlayProps> = ({
  vehicleKind,
  liveStateRef,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const isSw = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSw,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSw ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = false;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.pointerEvents = 'none';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const envTex = createProceduralEnv(renderer);
    scene.environment = envTex;

    const width = Math.max(1, host.clientWidth);
    const height = Math.max(1, host.clientHeight);

    const camera = new THREE.OrthographicCamera(
      -width / 2,
      width / 2,
      height / 2,
      -height / 2,
      1,
      1000
    );
    camera.position.set(0, CAM_Y, CAM_Z);
    camera.lookAt(0, 0, 0);

    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x3b0764, 0.95);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(40, 120, 45);
    scene.add(sun);

    const auroraRim = new THREE.DirectionalLight(0xf472b6, 1.35);
    auroraRim.position.set(-50, 40, -60);
    scene.add(auroraRim);

    const rig = createVehicleWithDriver(vehicleKind);
    scene.add(rig.root);

    const haloGeo = new THREE.RingGeometry(0.95, 1.18, 36);
    haloGeo.rotateX(-Math.PI / 2);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.position.y = 0.02;
    rig.root.add(halo);

    let viewW = width;
    let viewH = height;

    const handleResize = () => {
      if (!host) return;
      viewW = Math.max(1, host.clientWidth);
      viewH = Math.max(1, host.clientHeight);
      camera.left = -viewW / 2;
      camera.right = viewW / 2;
      camera.top = viewH / 2;
      camera.bottom = -viewH / 2;
      camera.updateProjectionMatrix();
      renderer.setSize(viewW, viewH, false);
    };
    handleResize();

    const ro = new ResizeObserver(handleResize);
    ro.observe(host);

    let currentYaw = THREE.MathUtils.degToRad(liveStateRef.current.bearingDeg);
    let currentBank = 0;
    let lastTime = performance.now();
    let rafId = 0;
    let disposed = false;

    const animate = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const state = liveStateRef.current;

      const worldX = state.screenX - viewW / 2;
      const worldZ = (state.screenY - viewH / 2) * Z_COMPENSATION;
      rig.root.position.set(worldX, 0, worldZ);

      const zoomFactor = THREE.MathUtils.clamp(0.85 + (state.zoom - 13) * 0.14, 0.72, 1.45);
      const basePxScale = vehicleKind === 'mobil' ? 24 : 26;
      rig.root.scale.setScalar(basePxScale * zoomFactor);

      const targetYaw = THREE.MathUtils.degToRad(state.bearingDeg);
      let deltaYaw = targetYaw - currentYaw;
      while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
      while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;

      const lerpAlpha = Math.min(1, dt * 12);
      currentYaw += deltaYaw * lerpAlpha;
      rig.root.rotation.y = -currentYaw;

      if (vehicleKind === 'motor' && state.isMoving) {
        const targetBank = THREE.MathUtils.clamp(-deltaYaw * 1.4, -0.26, 0.26);
        currentBank += (targetBank - currentBank) * Math.min(1, dt * 8);
        rig.root.rotation.z = currentBank;
      } else {
        currentBank += (0 - currentBank) * Math.min(1, dt * 8);
        rig.root.rotation.z = currentBank;
      }

      if (state.isMoving) {
        const spinSpeed = 14;
        for (const w of rig.wheels) {
          w.rotation.x -= dt * spinSpeed;
        }
      }

      renderer.render(scene, camera);

      if (isSw) {
        window.setTimeout(() => {
          if (!disposed) rafId = requestAnimationFrame(animate);
        }, 28);
      } else {
        rafId = requestAnimationFrame(animate);
      }
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      rig.dispose();
      haloGeo.dispose();
      haloMat.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [vehicleKind, liveStateRef]);

  return (
    <div
      ref={hostRef}
      className="absolute inset-0 z-[415] pointer-events-none overflow-hidden"
    />
  );
};
