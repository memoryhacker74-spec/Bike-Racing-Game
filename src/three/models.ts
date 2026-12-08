import * as THREE from 'three';
import { BikeSpec } from '../types/game';

export interface BikeModelRig {
  root: THREE.Group;
  leanGroup: THREE.Group;
  riderGroup: THREE.Group;
  frontWheel: THREE.Group;
  rearWheel: THREE.Group;
  brakeLightMat: THREE.MeshStandardMaterial;
}

export type TrafficArchetype = 'sedan' | 'suv' | 'pickup' | 'truck';

export interface TrafficModelRig {
  root: THREE.Group;
  wheels: THREE.Object3D[];
  halfWidth: number;
  halfLength: number;
  height: number;
  archetype: TrafficArchetype;
}

const WHEEL_GEO_SHARED = new THREE.TorusGeometry(0.28, 0.095, 14, 28);

function createSportWheel(rimColor: number, isFront: boolean): THREE.Group {
  const wheel = new THREE.Group();

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x181a1d,
    roughness: 0.85,
    metalness: 0.05,
  });

  const tire = new THREE.Mesh(WHEEL_GEO_SHARED, tireMat);
  tire.rotation.y = Math.PI / 2;
  tire.castShadow = true;
  wheel.add(tire);

  const rimMat = new THREE.MeshStandardMaterial({
    color: rimColor,
    roughness: 0.28,
    metalness: 0.82,
  });

  // Outer rim barrel
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.14, 20, 1, true), rimMat);
  barrel.rotation.z = Math.PI / 2;
  wheel.add(barrel);

  // Hub
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.16, 12), rimMat);
  hub.rotation.z = Math.PI / 2;
  wheel.add(hub);

  // 5 Y-spokes
  const spokeGeo = new THREE.BoxGeometry(0.03, 0.36, 0.025);
  for (let i = 0; i < 5; i++) {
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    spoke.rotation.x = (i * Math.PI) / 5;
    wheel.add(spoke);
  }

  // Stainless brake rotor(s)
  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0xb8bec7,
    roughness: 0.25,
    metalness: 0.9,
  });
  const rotorGeo = new THREE.CylinderGeometry(0.165, 0.165, 0.012, 24);
  if (isFront) {
    const leftRotor = new THREE.Mesh(rotorGeo, rotorMat);
    leftRotor.rotation.z = Math.PI / 2;
    leftRotor.position.x = -0.082;
    wheel.add(leftRotor);

    const rightRotor = new THREE.Mesh(rotorGeo, rotorMat);
    rightRotor.rotation.z = Math.PI / 2;
    rightRotor.position.x = 0.082;
    wheel.add(rightRotor);
  } else {
    const rearRotor = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.012, 20), rotorMat);
    rearRotor.rotation.z = Math.PI / 2;
    rearRotor.position.x = 0.085;
    wheel.add(rearRotor);
  }

  return wheel;
}

export function buildMotorcycleModel(
  spec: BikeSpec,
  contactShadowTex: THREE.Texture
): BikeModelRig {
  const root = new THREE.Group();

  // Ground contact shadow plane (stays flat on asphalt even as bike leans)
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 2.7),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.58,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  root.add(shadowPlane);

  const leanGroup = new THREE.Group();
  root.add(leanGroup);

  // Materials
  const bodyPaintMat = new THREE.MeshPhysicalMaterial({
    color: spec.primaryColor,
    metalness: 0.55,
    roughness: 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  const secondaryPaintMat = new THREE.MeshPhysicalMaterial({
    color: spec.secondaryColor,
    metalness: 0.45,
    roughness: 0.26,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentColor,
    metalness: 0.75,
    roughness: 0.25,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x16181d,
    metalness: 0.2,
    roughness: 0.45,
  });

  const alloyMat = new THREE.MeshStandardMaterial({
    color: 0x6b7280,
    metalness: 0.82,
    roughness: 0.32,
  });

  const forkMat = new THREE.MeshStandardMaterial({
    color: spec.forkColor,
    metalness: 0.9,
    roughness: 0.18,
  });

  const titaniumMat = new THREE.MeshStandardMaterial({
    color: 0x9ca3af,
    metalness: 0.92,
    roughness: 0.22,
  });

  const windscreenMat = new THREE.MeshPhysicalMaterial({
    color: 0x111827,
    metalness: 0.05,
    roughness: 0.06,
    transparent: true,
    opacity: 0.72,
    clearcoat: 1.0,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xfff8e7,
    emissiveIntensity: 1.8,
    roughness: 0.1,
  });

  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xef4444,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });

  // Wheels (Front at z = -0.74, Rear at z = +0.72, tire radius ~0.375)
  const frontWheel = createSportWheel(spec.rimColor, true);
  frontWheel.position.set(0, 0.37, -0.74);
  leanGroup.add(frontWheel);

  const rearWheel = createSportWheel(spec.rimColor, false);
  rearWheel.position.set(0, 0.37, 0.72);
  leanGroup.add(rearWheel);

  // Swingarm
  const swingarmGeo = new THREE.BoxGeometry(0.055, 0.075, 0.62);
  const swingL = new THREE.Mesh(swingarmGeo, alloyMat);
  swingL.position.set(-0.12, 0.39, 0.45);
  swingL.rotation.x = 0.08;
  leanGroup.add(swingL);

  const swingR = new THREE.Mesh(swingarmGeo, alloyMat);
  swingR.position.set(0.12, 0.39, 0.45);
  swingR.rotation.x = 0.08;
  leanGroup.add(swingR);

  // Engine block & radiator
  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.44), carbonMat);
  engineBlock.position.set(0, 0.44, -0.02);
  engineBlock.castShadow = true;
  leanGroup.add(engineBlock);

  const clutchCover = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.36, 16), alloyMat);
  clutchCover.rotation.z = Math.PI / 2;
  clutchCover.position.set(0, 0.36, 0.02);
  leanGroup.add(clutchCover);

  // Twin-spar aluminum frame
  const sparGeo = new THREE.BoxGeometry(0.04, 0.09, 0.72);
  const sparL = new THREE.Mesh(sparGeo, alloyMat);
  sparL.position.set(-0.15, 0.68, -0.06);
  sparL.rotation.x = -0.22;
  leanGroup.add(sparL);

  const sparR = new THREE.Mesh(sparGeo, alloyMat);
  sparR.position.set(0.15, 0.68, -0.06);
  sparR.rotation.x = -0.22;
  leanGroup.add(sparR);

  // Inverted USD front forks (rake ~24 deg)
  const forkTubeGeo = new THREE.CylinderGeometry(0.026, 0.024, 0.78, 12);
  const forkL = new THREE.Mesh(forkTubeGeo, forkMat);
  forkL.position.set(-0.11, 0.66, -0.58);
  forkL.rotation.x = -0.4;
  leanGroup.add(forkL);

  const forkR = new THREE.Mesh(forkTubeGeo, forkMat);
  forkR.position.set(0.11, 0.66, -0.58);
  forkR.rotation.x = -0.4;
  leanGroup.add(forkR);

  // Front mudguard
  const fender = new THREE.Mesh(
    new THREE.CylinderGeometry(0.39, 0.39, 0.16, 16, 1, true, -0.65, 1.3),
    carbonMat
  );
  fender.rotation.z = Math.PI / 2;
  fender.position.set(0, 0.38, -0.74);
  leanGroup.add(fender);

  // Sculpted Fuel Tank
  const tankShape = new THREE.Shape();
  tankShape.moveTo(-0.28, 0);
  tankShape.quadraticCurveTo(-0.18, 0.24, 0.05, 0.22);
  tankShape.quadraticCurveTo(0.24, 0.18, 0.30, 0.02);
  tankShape.lineTo(-0.28, 0);

  const tankGeo = new THREE.ExtrudeGeometry(tankShape, {
    depth: 0.32,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 3,
  });
  tankGeo.center();
  tankGeo.rotateY(Math.PI / 2);

  const tank = new THREE.Mesh(tankGeo, bodyPaintMat);
  tank.position.set(0, 0.88, -0.14);
  tank.castShadow = true;
  leanGroup.add(tank);

  // Fuel tank stripe
  const tankStripe = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.44), secondaryPaintMat);
  tankStripe.position.set(0, 0.99, -0.13);
  tankStripe.rotation.x = 0.08;
  leanGroup.add(tankStripe);

  // Side aerodynamic fairings
  const fairingGeo = new THREE.BoxGeometry(0.42, 0.36, 0.58);
  const sideFairing = new THREE.Mesh(fairingGeo, secondaryPaintMat);
  sideFairing.position.set(0, 0.66, -0.34);
  sideFairing.rotation.x = 0.12;
  sideFairing.castShadow = true;
  leanGroup.add(sideFairing);

  const bellyPan = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.16, 0.62), carbonMat);
  bellyPan.position.set(0, 0.34, -0.18);
  leanGroup.add(bellyPan);

  // Front nose cowl
  const noseCowl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.42), bodyPaintMat);
  noseCowl.position.set(0, 0.87, -0.58);
  noseCowl.rotation.x = 0.35;
  noseCowl.castShadow = true;
  leanGroup.add(noseCowl);

  // Dual LED Headlights
  const headL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.045, 0.04), headlightMat);
  headL.position.set(-0.10, 0.83, -0.77);
  headL.rotation.y = 0.18;
  leanGroup.add(headL);

  const headR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.045, 0.04), headlightMat);
  headR.position.set(0.10, 0.83, -0.77);
  headR.rotation.y = -0.18;
  leanGroup.add(headR);

  // Smoked windscreen
  const windscreen = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.24, 0.025), windscreenMat);
  windscreen.position.set(0, 1.03, -0.54);
  windscreen.rotation.x = -0.72;
  leanGroup.add(windscreen);

  // Clip-on handlebars & mirrors
  const barGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.56, 8);
  const bars = new THREE.Mesh(barGeo, carbonMat);
  bars.rotation.z = Math.PI / 2;
  bars.position.set(0, 0.93, -0.39);
  leanGroup.add(bars);

  const mirrorArmGeo = new THREE.BoxGeometry(0.018, 0.09, 0.018);
  const mirrorGlassGeo = new THREE.BoxGeometry(0.10, 0.055, 0.02);
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(mirrorArmGeo, carbonMat);
    arm.position.set(side * 0.21, 1.01, -0.54);
    arm.rotation.z = -side * 0.45;
    leanGroup.add(arm);

    const pod = new THREE.Mesh(mirrorGlassGeo, carbonMat);
    pod.position.set(side * 0.26, 1.05, -0.53);
    leanGroup.add(pod);
  }

  // Tail cowl & Rider Seat
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.07, 0.42), carbonMat);
  seat.position.set(0, 0.80, 0.26);
  seat.rotation.x = -0.08;
  leanGroup.add(seat);

  const tailCowl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.50), bodyPaintMat);
  tailCowl.position.set(0, 0.86, 0.62);
  tailCowl.rotation.x = -0.22;
  tailCowl.castShadow = true;
  leanGroup.add(tailCowl);

  // Rear LED tail/brake light
  const brakeLight = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.045, 0.04), brakeLightMat);
  brakeLight.position.set(0, 0.89, 0.86);
  leanGroup.add(brakeLight);

  // Rear license bracket
  const plateBracket = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.02), carbonMat);
  plateBracket.position.set(0, 0.72, 0.88);
  plateBracket.rotation.x = 0.35;
  leanGroup.add(plateBracket);

  // Titanium Exhaust Canister (right side)
  const exhaustPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.026, 0.55, 10), titaniumMat);
  exhaustPipe.rotation.x = Math.PI / 2 - 0.24;
  exhaustPipe.position.set(0.17, 0.42, 0.30);
  leanGroup.add(exhaustPipe);

  const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.38, 14), accentMat);
  muffler.rotation.x = Math.PI / 2 - 0.28;
  muffler.position.set(0.18, 0.56, 0.62);
  muffler.castShadow = true;
  leanGroup.add(muffler);

  // --- Articulated Realistic Rider (Tucked Sport Posture) ---
  const riderGroup = new THREE.Group();
  leanGroup.add(riderGroup);

  const suitMat = new THREE.MeshStandardMaterial({
    color: 0x1e2024,
    roughness: 0.62,
    metalness: 0.08,
  });
  const suitAccentMat = new THREE.MeshStandardMaterial({
    color: spec.secondaryColor,
    roughness: 0.5,
    metalness: 0.15,
  });
  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: spec.primaryColor === 0x111317 ? 0xd9dce0 : spec.secondaryColor,
    metalness: 0.4,
    roughness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x090b0f,
    metalness: 0.85,
    roughness: 0.05,
    clearcoat: 1.0,
  });

  // Pelvis
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.24), suitMat);
  pelvis.position.set(0, 0.88, 0.26);
  riderGroup.add(pelvis);

  // Torso (forward sport tuck)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 0.22), suitMat);
  torso.position.set(0, 1.08, 0.04);
  torso.rotation.x = 0.78;
  torso.castShadow = true;
  riderGroup.add(torso);

  // Aero back speed hump
  const hump = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.10), suitAccentMat);
  hump.position.set(0, 1.15, 0.12);
  hump.rotation.x = 0.82;
  riderGroup.add(hump);

  // Full-face Helmet
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.135, 20, 16), helmetMat);
  helmet.scale.set(0.92, 1.02, 1.12);
  helmet.position.set(0, 1.29, -0.22);
  helmet.castShadow = true;
  riderGroup.add(helmet);

  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.137, 16, 12, -Math.PI * 0.35, Math.PI * 0.7, Math.PI * 0.34, Math.PI * 0.26),
    visorMat
  );
  visor.position.copy(helmet.position);
  visor.rotation.y = Math.PI;
  riderGroup.add(visor);

  // Arms reaching to clip-ons
  const upperArmGeo = new THREE.CylinderGeometry(0.055, 0.048, 0.28, 10);
  const forearmGeo = new THREE.CylinderGeometry(0.046, 0.036, 0.26, 10);
  const legUpperGeo = new THREE.CylinderGeometry(0.075, 0.06, 0.34, 10);
  const legLowerGeo = new THREE.CylinderGeometry(0.055, 0.044, 0.36, 10);

  for (const side of [-1, 1]) {
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), suitAccentMat);
    shoulder.position.set(side * 0.18, 1.16, -0.10);
    riderGroup.add(shoulder);

    const uArm = new THREE.Mesh(upperArmGeo, suitMat);
    uArm.position.set(side * 0.22, 1.06, -0.20);
    uArm.rotation.x = 0.95;
    uArm.rotation.z = side * 0.22;
    riderGroup.add(uArm);

    const fArm = new THREE.Mesh(forearmGeo, suitMat);
    fArm.position.set(side * 0.24, 0.97, -0.32);
    fArm.rotation.x = 1.32;
    riderGroup.add(fArm);

    // Thighs & Shins gripping tank/pegs
    const thigh = new THREE.Mesh(legUpperGeo, suitMat);
    thigh.position.set(side * 0.17, 0.75, 0.12);
    thigh.rotation.x = -0.82;
    thigh.rotation.z = side * 0.18;
    riderGroup.add(thigh);

    const shin = new THREE.Mesh(legLowerGeo, suitMat);
    shin.position.set(side * 0.19, 0.53, 0.16);
    shin.rotation.x = 0.55;
    riderGroup.add(shin);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.20), carbonMat);
    boot.position.set(side * 0.18, 0.36, 0.24);
    riderGroup.add(boot);
  }

  return {
    root,
    leanGroup,
    riderGroup,
    frontWheel,
    rearWheel,
    brakeLightMat,
  };
}

const CAR_PAINTS = [
  0xd4d8de, // Silver metallic
  0x262a31, // Graphite charcoal
  0xeaecef, // Pearl white
  0x253b56, // Deep slate blue
  0x6e1f26, // Burgundy metallic
  0x2c4237, // Forest metallic
  0x574d44, // Bronze gray
  0x4b5563, // Gunmetal
];

function createCarWheel(radius: number, width: number): THREE.Group {
  const w = new THREE.Group();
  const tire = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, width, 20),
    new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.88, metalness: 0.05 })
  );
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  w.add(tire);

  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.64, radius * 0.64, width + 0.012, 14),
    new THREE.MeshStandardMaterial({ color: 0xb0b7c2, roughness: 0.28, metalness: 0.82 })
  );
  rim.rotation.z = Math.PI / 2;
  w.add(rim);

  return w;
}

export function buildTrafficVehicle(
  archetype: TrafficArchetype,
  contactShadowTex: THREE.Texture,
  paintIndex: number
): TrafficModelRig {
  const root = new THREE.Group();
  const wheels: THREE.Object3D[] = [];

  const paintColor = CAR_PAINTS[paintIndex % CAR_PAINTS.length];
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: paintColor,
    metalness: 0.55,
    roughness: 0.28,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1c1f24,
    roughness: 0.72,
    metalness: 0.15,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x141b24,
    metalness: 0.15,
    roughness: 0.08,
    clearcoat: 1.0,
  });

  const tailLampMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    emissive: 0xef4444,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });

  const headLampMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xfff5d6,
    emissiveIntensity: 1.1,
    roughness: 0.15,
  });

  if (archetype === 'sedan') {
    const halfWidth = 0.92;
    const halfLength = 2.25;
    const height = 1.44;

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.35, 5.1),
      new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, depthWrite: false, opacity: 0.55 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    root.add(shadow);

    // Lower chassis
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.56, 4.45), paintMat);
    body.position.set(0, 0.54, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    root.add(body);

    // Cabin
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.52, 2.15), paintMat);
    cabin.position.set(0, 1.04, 0.14);
    cabin.castShadow = true;
    root.add(cabin);

    // Front & rear sloped windshields
    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.44, 0.05), glassMat);
    frontGlass.position.set(0, 1.02, -0.94);
    frontGlass.rotation.x = 0.55;
    root.add(frontGlass);

    const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.42, 0.05), glassMat);
    rearGlass.position.set(0, 1.02, 1.22);
    rearGlass.rotation.x = -0.62;
    root.add(rearGlass);

    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.36, 1.82), glassMat);
    sideGlass.position.set(0, 1.04, 0.14);
    root.add(sideGlass);

    // Bumpers & Grille
    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.20, 0.14), darkTrimMat);
    rearBumper.position.set(0, 0.34, 2.22);
    root.add(rearBumper);

    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.20, 0.14), darkTrimMat);
    frontBumper.position.set(0, 0.34, -2.22);
    root.add(frontBumper);

    // Tail lights & Headlights
    for (const side of [-1, 1]) {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.11, 0.05), tailLampMat);
      tail.position.set(side * 0.64, 0.66, 2.23);
      root.add(tail);

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.10, 0.05), headLampMat);
      head.position.set(side * 0.64, 0.60, -2.23);
      root.add(head);

      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.12), paintMat);
      mirror.position.set(side * 0.94, 0.86, -0.68);
      root.add(mirror);
    }

    // 4 Wheels
    const wheelCoords: [number, number][] = [
      [-0.86, -1.36],
      [0.86, -1.36],
      [-0.86, 1.36],
      [0.86, 1.36],
    ];
    for (const [wx, wz] of wheelCoords) {
      const w = createCarWheel(0.32, 0.22);
      w.position.set(wx, 0.32, wz);
      root.add(w);
      wheels.push(w);
    }

    return { root, wheels, halfWidth, halfLength, height, archetype };
  }

  if (archetype === 'suv') {
    const halfWidth = 0.98;
    const halfLength = 2.35;
    const height = 1.76;

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.5, 5.3),
      new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, depthWrite: false, opacity: 0.58 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    root.add(shadow);

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.68, 4.65), paintMat);
    body.position.set(0, 0.66, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    root.add(body);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.66, 2.95), paintMat);
    cabin.position.set(0, 1.28, 0.45);
    cabin.castShadow = true;
    root.add(cabin);

    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.46, 2.55), glassMat);
    sideGlass.position.set(0, 1.28, 0.48);
    root.add(sideGlass);

    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.56, 0.05), glassMat);
    frontGlass.position.set(0, 1.24, -1.04);
    frontGlass.rotation.x = 0.42;
    root.add(frontGlass);

    const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.44, 0.05), glassMat);
    rearGlass.position.set(0, 1.30, 1.94);
    rearGlass.rotation.x = -0.22;
    root.add(rearGlass);

    const cladding = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.22, 4.70), darkTrimMat);
    cladding.position.set(0, 0.38, 0);
    root.add(cladding);

    for (const side of [-1, 1]) {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.06), tailLampMat);
      tail.position.set(side * 0.70, 0.84, 2.33);
      root.add(tail);

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.13, 0.06), headLampMat);
      head.position.set(side * 0.68, 0.78, -2.33);
      root.add(head);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 2.4), darkTrimMat);
      rail.position.set(side * 0.68, 1.64, 0.5);
      root.add(rail);
    }

    const wheelCoords: [number, number][] = [
      [-0.92, -1.42],
      [0.92, -1.42],
      [-0.92, 1.42],
      [0.92, 1.42],
    ];
    for (const [wx, wz] of wheelCoords) {
      const w = createCarWheel(0.38, 0.24);
      w.position.set(wx, 0.38, wz);
      root.add(w);
      wheels.push(w);
    }

    return { root, wheels, halfWidth, halfLength, height, archetype };
  }

  if (archetype === 'pickup') {
    const halfWidth = 1.02;
    const halfLength = 2.65;
    const height = 1.82;

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 5.9),
      new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, depthWrite: false, opacity: 0.58 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    root.add(shadow);

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.66, 5.20), paintMat);
    chassis.position.set(0, 0.68, 0);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    root.add(chassis);

    const bedInterior = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.14, 1.85), darkTrimMat);
    bedInterior.position.set(0, 1.00, 1.52);
    root.add(bedInterior);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.72, 1.85), paintMat);
    cab.position.set(0, 1.32, -0.35);
    cab.castShadow = true;
    root.add(cab);

    const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.48, 1.56), glassMat);
    cabGlass.position.set(0, 1.32, -0.35);
    root.add(cabGlass);

    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.22, 0.16), darkTrimMat);
    bumper.position.set(0, 0.42, 2.60);
    root.add(bumper);

    for (const side of [-1, 1]) {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.06), tailLampMat);
      tail.position.set(side * 0.86, 0.78, 2.61);
      root.add(tail);

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.06), headLampMat);
      head.position.set(side * 0.72, 0.80, -2.61);
      root.add(head);
    }

    const wheelCoords: [number, number][] = [
      [-0.95, -1.62],
      [0.95, -1.62],
      [-0.95, 1.62],
      [0.95, 1.62],
    ];
    for (const [wx, wz] of wheelCoords) {
      const w = createCarWheel(0.41, 0.26);
      w.position.set(wx, 0.41, wz);
      root.add(w);
      wheels.push(w);
    }

    return { root, wheels, halfWidth, halfLength, height, archetype };
  }

  // Heavy Commercial Box / Semi Truck
  const halfWidth = 1.26;
  const halfLength = 4.25;
  const height = 3.35;

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 9.2),
    new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, depthWrite: false, opacity: 0.65 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  const boxMat = new THREE.MeshStandardMaterial({
    color: 0xe2e5e9,
    roughness: 0.55,
    metalness: 0.15,
  });

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1e2126,
    roughness: 0.7,
    metalness: 0.5,
  });

  // Cargo Trailer Box
  const cargoBox = new THREE.Mesh(new THREE.BoxGeometry(2.48, 2.38, 6.15), boxMat);
  cargoBox.position.set(0, 2.08, 1.10);
  cargoBox.castShadow = true;
  cargoBox.receiveShadow = true;
  root.add(cargoBox);

  // Rear roll-up door detail
  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(2.22, 2.12, 0.04), new THREE.MeshStandardMaterial({
    color: 0xcbd0d6,
    roughness: 0.45,
    metalness: 0.25,
  }));
  doorPanel.position.set(0, 2.08, 4.18);
  root.add(doorPanel);

  // Red/white DOT underride bar
  const underride = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.12, 0.12), tailLampMat);
  underride.position.set(0, 0.56, 4.18);
  root.add(underride);

  // Side amber stripe on trailer
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4 });
  const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(2.50, 0.22, 6.0), stripeMat);
  sideStripe.position.set(0, 1.45, 1.10);
  root.add(sideStripe);

  // Tractor Cab (front)
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.26, 2.05, 2.15), paintMat);
  cab.position.set(0, 1.68, -3.05);
  cab.castShadow = true;
  root.add(cab);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.68, 0.06), glassMat);
  windshield.position.set(0, 2.14, -4.13);
  root.add(windshield);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.72, 0.08), new THREE.MeshStandardMaterial({
    color: 0x9ca3af,
    metalness: 0.85,
    roughness: 0.25,
  }));
  grille.position.set(0, 1.24, -4.14);
  root.add(grille);

  // Chassis rails
  const chassisRail = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.28, 8.2), frameMat);
  chassisRail.position.set(0, 0.74, 0);
  root.add(chassisRail);

  for (const side of [-1, 1]) {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.06), tailLampMat);
    tail.position.set(side * 0.92, 0.78, 4.18);
    root.add(tail);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.16, 0.06), headLampMat);
    head.position.set(side * 0.84, 0.84, -4.14);
    root.add(head);

    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.44, 0.14), frameMat);
    mirror.position.set(side * 1.22, 1.98, -3.72);
    root.add(mirror);
  }

  const wheelCoords: [number, number][] = [
    [-1.12, -3.20],
    [1.12, -3.20],
    [-1.12, 1.75],
    [1.12, 1.75],
    [-1.12, 3.05],
    [1.12, 3.05],
  ];
  for (const [wx, wz] of wheelCoords) {
    const w = createCarWheel(0.49, 0.30);
    w.position.set(wx, 0.49, wz);
    root.add(w);
    wheels.push(w);
  }

  return { root, wheels, halfWidth, halfLength, height, archetype };
}
