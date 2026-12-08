import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from '../audio/SoundEngine';
import { BIKES, getEffectiveBikeStats, ROADS } from '../data/catalog';
import {
  BikeSpec,
  BikeUpgrades,
  GraphicsQuality,
  InputState,
  RaceTelemetry,
  RoadConfig,
  RoadId,
} from '../types/game';
import {
  BikeModelRig,
  buildMotorcycleModel,
  buildTrafficVehicle,
  TrafficArchetype,
  TrafficModelRig,
} from './models';
import {
  createContactShadowTexture,
  createRoadTextures,
  createSkyDome,
  createTerrainTexture,
  RoadTextures,
} from './textures';

export const LANE_CENTERS = [-3.5, 0, 3.5] as const;
const ROAD_TOTAL_WIDTH = 13.8; // 10.5m playable + 1.65m shoulders each side
const ROAD_LENGTH = 360;
const SCENERY_CHUNKS = 18;
const CHUNK_SPACING = 20;

interface TrafficEntity {
  id: number;
  rig: TrafficModelRig;
  lane: number;
  x: number;
  z: number;
  speedMs: number;
  overtaken: boolean;
  minLateralDist: number;
  wasAlongside: boolean;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface SceneryChunk {
  group: THREE.Group;
  z: number;
}

export interface EngineCallbacks {
  onTelemetry: (telemetry: RaceTelemetry) => void;
  onCrash: (finalTelemetry: RaceTelemetry) => void;
  onWebGLError: (reason: string) => void;
}

const _vec3 = new THREE.Vector3();

export class HighwayEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private isSoftwareGl = false;
  private disposed = false;

  private frameId = 0;
  private lastTime = 0;

  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private skyDome: THREE.Mesh | null = null;
  private contactShadowTex!: THREE.Texture;

  // Road & terrain
  private roadMesh!: THREE.Mesh;
  private roadMat!: THREE.MeshStandardMaterial;
  private roadTextures: RoadTextures | null = null;
  private terrainMesh!: THREE.Mesh;
  private terrainMat!: THREE.MeshStandardMaterial;
  private terrainTex: THREE.CanvasTexture | null = null;

  private sceneryGroup = new THREE.Group();
  private sceneryChunks: SceneryChunk[] = [];

  // Player Bike
  private bikeRig: BikeModelRig | null = null;
  private currentBike: BikeSpec = BIKES[0];
  private currentUpgrades: BikeUpgrades = { tyres: 1, engine: 1 };
  private currentRoad: RoadConfig = ROADS.sunny;
  private graphicsQuality: GraphicsQuality = 'high';

  // Mode & state
  private mode: 'showroom' | 'racing' | 'paused' | 'crashed' = 'showroom';
  private showroomAngle = 0.55;

  // Physics state
  private playerX = 0;
  private targetLane = 1; // 0, 1, 2
  private lateralVel = 0;
  private leanAngle = 0;
  private speedMs = 0;
  private pitchAngle = 0;
  private wheelSpin = 0;

  // Race counters
  private distanceMeters = 0;
  private score = 0;
  private coinsEarned = 0;
  private lastDistanceCoinBucket = 0;
  private overtakes = 0;
  private closeOvertakes = 0;
  private nearMissTimer = 0;
  private nearMissLabel = '';

  // Crash sequence
  private crashTimer = 0;
  private cameraShake = 0;
  private crashTriggered = false;

  // Traffic
  private traffic: TrafficEntity[] = [];
  private nextTrafficId = 1;
  private spawnCooldown = 0;

  // Particles & skid marks
  private particles: Particle[] = [];
  private particleGeo = new THREE.SphereGeometry(0.08, 6, 6);
  private skidMesh: THREE.Mesh | null = null;
  private skidOpacity = 0;

  // Input ref
  private input: InputState = {
    accelerate: false,
    brake: false,
    left: false,
    right: false,
    tiltValue: 0,
  };
  private tiltEnabled = false;
  private tiltSensitivity = 1.25;

  private telemetryTick = 0;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.init();
  }

  private detectSoftwareGl(): boolean {
    try {
      const testCanvas = document.createElement('canvas');
      const gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) || '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return false;
    }
  }

  private init(): void {
    // Check WebGL availability
    const probeCanvas = document.createElement('canvas');
    const hasWebGL = !!(
      probeCanvas.getContext('webgl2') ||
      probeCanvas.getContext('webgl') ||
      probeCanvas.getContext('experimental-webgl')
    );
    if (!hasWebGL) {
      this.callbacks.onWebGLError(
        'WebGL is unavailable or disabled in your browser. Please enable hardware acceleration or use a WebGL-compatible browser to play Highway Bike Rush.'
      );
      return;
    }

    this.isSoftwareGl = this.detectSoftwareGl();

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      this.callbacks.onWebGLError('Unable to initialize the 3D WebGL renderer on this device.');
      return;
    }

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored, false);

    this.scene = new THREE.Scene();

    // Studio/outdoor environment reflection map for PBR metals & clearcoat
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    this.camera = new THREE.PerspectiveCamera(56, w / h, 0.15, 650);
    this.camera.position.set(0, 2.2, 4.6);

    // Lighting rig
    this.hemiLight = new THREE.HemisphereLight(0x90c4f8, 0x4b5c43, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff3dc, 2.6);
    this.sunLight.position.set(28, 46, 18);
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 140;
    const d = 32;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.contactShadowTex = createContactShadowTexture();

    // Road & Terrain Meshes
    const roadGeo = new THREE.PlaneGeometry(ROAD_TOTAL_WIDTH, ROAD_LENGTH);
    roadGeo.rotateX(-Math.PI / 2);
    this.roadMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0.05,
    });
    this.roadMesh = new THREE.Mesh(roadGeo, this.roadMat);
    this.roadMesh.position.set(0, 0, -ROAD_LENGTH / 2 + 45);
    this.roadMesh.receiveShadow = true;
    this.scene.add(this.roadMesh);

    const terrainGeo = new THREE.PlaneGeometry(420, ROAD_LENGTH + 80);
    terrainGeo.rotateX(-Math.PI / 2);
    this.terrainMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.96,
      metalness: 0.0,
    });
    this.terrainMesh = new THREE.Mesh(terrainGeo, this.terrainMat);
    this.terrainMesh.position.set(0, -0.05, -ROAD_LENGTH / 2 + 45);
    this.terrainMesh.receiveShadow = true;
    this.scene.add(this.terrainMesh);

    // Subtle skid mark mesh under rear tire
    const skidGeo = new THREE.PlaneGeometry(0.18, 3.2);
    skidGeo.rotateX(-Math.PI / 2);
    this.skidMesh = new THREE.Mesh(
      skidGeo,
      new THREE.MeshBasicMaterial({
        color: 0x090a0c,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    this.skidMesh.position.set(0, 0.015, 1.9);
    this.scene.add(this.skidMesh);

    this.scene.add(this.sceneryGroup);

    this.applyRoadEnvironment(this.currentRoad.id);
    this.applyBike(this.currentBike, this.currentUpgrades);
    this.applyGraphicsQuality(this.graphicsQuality);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTime = performance.now();
    this.scheduleNextFrame();
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
  };

  private handleContextRestored = (): void => {
    this.lastTime = performance.now();
    this.scheduleNextFrame();
  };

  public resize(): void {
    if (!this.renderer || !this.camera) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;

    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  public applyGraphicsQuality(quality: GraphicsQuality): void {
    this.graphicsQuality = quality;
    if (!this.renderer) return;

    const useShadows = quality === 'high' && !this.isSoftwareGl;
    this.renderer.shadowMap.enabled = useShadows;
    this.sunLight.castShadow = useShadows;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : quality === 'high' ? Math.min(window.devicePixelRatio, 2) : 1
    );

    if (this.scene.environment) {
      this.scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = (obj as THREE.Mesh).material;
          if (m && (m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
            (m as THREE.MeshStandardMaterial).envMapIntensity = quality === 'high' ? 1.0 : 0.45;
          }
        }
      });
    }

    this.rebuildScenery();
  }

  public applyRoadEnvironment(roadId: RoadId): void {
    const road = ROADS[roadId];
    this.currentRoad = road;
    if (!this.scene || !this.renderer) return;

    // Sky & Fog
    if (this.skyDome) {
      this.scene.remove(this.skyDome);
      this.skyDome.geometry.dispose();
      (this.skyDome.material as THREE.Material).dispose();
    }
    this.skyDome = createSkyDome(road);
    this.scene.add(this.skyDome);

    this.scene.background = new THREE.Color(road.fogColor);
    this.scene.fog = new THREE.FogExp2(road.fogColor, road.fogDensity);

    this.sunLight.color.setHex(road.sunColor);
    this.sunLight.intensity = road.sunIntensity;
    this.hemiLight.color.setHex(road.hemiSkyColor);
    this.hemiLight.groundColor.setHex(road.hemiGroundColor);
    this.hemiLight.intensity = road.hemiIntensity;

    // Road Textures
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    if (this.roadTextures) {
      this.roadTextures.map.dispose();
      this.roadTextures.roughnessMap.dispose();
      this.roadTextures.bumpMap.dispose();
    }
    this.roadTextures = createRoadTextures(road, maxAniso);
    const repeatY = ROAD_LENGTH / 18;
    this.roadTextures.map.repeat.set(1, repeatY);
    this.roadTextures.roughnessMap.repeat.set(1, repeatY);
    this.roadTextures.bumpMap.repeat.set(1, repeatY);

    this.roadMat.map = this.roadTextures.map;
    this.roadMat.roughnessMap = this.roadTextures.roughnessMap;
    this.roadMat.bumpMap = this.roadTextures.bumpMap;
    this.roadMat.bumpScale = 0.015;
    this.roadMat.roughness = road.asphaltWetness > 0.4 ? 0.55 : 0.92;
    this.roadMat.metalness = road.asphaltWetness > 0.4 ? 0.16 : 0.04;
    this.roadMat.needsUpdate = true;

    // Terrain Texture
    if (this.terrainTex) this.terrainTex.dispose();
    this.terrainTex = createTerrainTexture(road, maxAniso);
    this.terrainMat.map = this.terrainTex;
    this.terrainMat.needsUpdate = true;

    this.rebuildScenery();
  }

  private rebuildScenery(): void {
    // Clear previous chunks
    for (const chunk of this.sceneryChunks) {
      this.sceneryGroup.remove(chunk.group);
    }
    this.sceneryChunks = [];

    const isHigh = this.graphicsQuality === 'high';
    const road = this.currentRoad;

    const railMat = new THREE.MeshStandardMaterial({
      color: 0x9ca3af,
      metalness: 0.72,
      roughness: 0.36,
    });
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x4b5563,
      metalness: 0.6,
      roughness: 0.5,
    });

    const railGeo = new THREE.BoxGeometry(0.10, 0.28, CHUNK_SPACING + 0.1);
    const postGeo = new THREE.BoxGeometry(0.12, 0.85, 0.12);

    // Environment-specific shared geometries & materials
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.9 });
    const foliageMat = new THREE.MeshStandardMaterial({
      color: road.id === 'cloudy' ? 0x263b2d : 0x2f5233,
      roughness: 0.88,
    });
    const rockMat = new THREE.MeshStandardMaterial({
      color: road.id === 'desert' ? 0x9f6443 : 0x5c6066,
      roughness: 0.92,
    });
    const cactusMat = new THREE.MeshStandardMaterial({ color: 0x496b3d, roughness: 0.82 });

    const poleMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, metalness: 0.75, roughness: 0.32 });
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfef3c7,
      emissiveIntensity: road.id === 'cloudy' ? 1.2 : 0.25,
    });

    for (let i = 0; i < SCENERY_CHUNKS; i++) {
      const z = 30 - i * CHUNK_SPACING;
      const chunk = new THREE.Group();
      chunk.position.z = z;

      // Guardrails along both road edges (x = +-7.15)
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(railGeo, railMat);
        rail.position.set(side * 7.15, 0.62, 0);
        chunk.add(rail);

        const postStep = isHigh ? 5 : 10;
        for (let pz = -CHUNK_SPACING / 2 + 2.5; pz < CHUNK_SPACING / 2; pz += postStep) {
          const post = new THREE.Mesh(postGeo, postMat);
          post.position.set(side * 7.22, 0.42, pz);
          chunk.add(post);
        }
      }

      // Street lights every 2 chunks on Sunny/Cloudy highways
      if (road.id !== 'desert' && i % 2 === 0) {
        const side = i % 4 === 0 ? -1 : 1;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 6.8, 8), poleMat);
        pole.position.set(side * 7.8, 3.4, 0);
        chunk.add(pole);

        const arm = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.1, 0.1), poleMat);
        arm.position.set(side * 6.95, 6.7, 0);
        chunk.add(arm);

        const head = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.1, 0.24), lampMat);
        head.position.set(side * 6.2, 6.62, 0);
        chunk.add(head);
      }

      // Roadside scenery based on road environment
      const propCount = isHigh ? 3 : 1;
      for (let p = 0; p < propCount; p++) {
        const side = (i + p) % 2 === 0 ? -1 : 1;
        const lateralDist = 11.5 + ((i * 7 + p * 13) % 24);
        const zOff = -CHUNK_SPACING * 0.4 + p * (CHUNK_SPACING / propCount);

        if (road.id === 'desert') {
          if ((i + p) % 3 === 0) {
            // Stratified sandstone boulder / mesa outcrop
            const mesaH = 3.5 + ((i * 3 + p * 5) % 8);
            const mesaW = 4.5 + ((i + p) % 5) * 1.4;
            const mesa = new THREE.Mesh(
              new THREE.CylinderGeometry(mesaW * 0.68, mesaW, mesaH, 7),
              rockMat
            );
            mesa.position.set(side * (lateralDist + 10), mesaH * 0.45, zOff);
            mesa.rotation.y = i * 0.7;
            chunk.add(mesa);
          } else {
            // Saguaro / desert cactus cluster
            const cHeight = 2.6 + ((i + p) % 3) * 0.6;
            const cactus = new THREE.Group();
            const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, cHeight, 8), cactusMat);
            trunk.position.y = cHeight / 2;
            cactus.add(trunk);

            const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.9, 6), cactusMat);
            arm1.position.set(0.32, cHeight * 0.62, 0);
            cactus.add(arm1);

            const armBridge = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.2, 0.2), cactusMat);
            armBridge.position.set(0.18, cHeight * 0.46, 0);
            cactus.add(armBridge);

            cactus.position.set(side * lateralDist, 0, zOff);
            cactus.rotation.y = (i + p) * 1.1;
            chunk.add(cactus);
          }
        } else {
          // Realistic multi-tier evergreen conifer pine
          const scale = 0.85 + ((i * 5 + p * 3) % 6) * 0.16;
          const tree = new THREE.Group();

          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 2.2, 7), trunkMat);
          trunk.position.y = 1.1;
          tree.add(trunk);

          const tier1 = new THREE.Mesh(new THREE.ConeGeometry(1.7, 3.2, 8), foliageMat);
          tier1.position.y = 3.2;
          tree.add(tier1);

          const tier2 = new THREE.Mesh(new THREE.ConeGeometry(1.3, 2.7, 8), foliageMat);
          tier2.position.y = 4.7;
          tree.add(tier2);

          if (isHigh) {
            const tier3 = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.1, 8), foliageMat);
            tier3.position.y = 6.0;
            tree.add(tier3);
          }

          tree.scale.setScalar(scale);
          tree.position.set(side * lateralDist, 0, zOff);
          chunk.add(tree);
        }
      }

      // Highway distance / speed limit sign periodically
      if (i % 6 === 2) {
        const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6), postMat);
        signPost.position.set(8.2, 1.3, 0);
        chunk.add(signPost);

        const signBoard = new THREE.Mesh(
          new THREE.BoxGeometry(0.95, 1.15, 0.06),
          new THREE.MeshStandardMaterial({ color: road.id === 'desert' ? 0xd97706 : 0x15803d, roughness: 0.45 })
        );
        signBoard.position.set(8.2, 2.55, 0);
        chunk.add(signBoard);
      }

      this.sceneryGroup.add(chunk);
      this.sceneryChunks.push({ group: chunk, z });
    }
  }

  public applyBike(spec: BikeSpec, upgrades: BikeUpgrades): void {
    this.currentBike = spec;
    this.currentUpgrades = upgrades;
    if (!this.scene) return;

    if (this.bikeRig) {
      this.scene.remove(this.bikeRig.root);
    }
    this.bikeRig = buildMotorcycleModel(spec, this.contactShadowTex);
    this.bikeRig.root.position.set(this.playerX, 0, 0);
    this.scene.add(this.bikeRig.root);
  }

  public setShowroomMode(): void {
    this.mode = 'showroom';
    this.clearTraffic();
    this.clearParticles();
    soundEngine.stopEngine();

    this.playerX = 0;
    this.targetLane = 1;
    this.leanAngle = 0;
    this.pitchAngle = 0;
    this.speedMs = 0;
    if (this.bikeRig) {
      this.bikeRig.root.position.set(0, 0, 0);
      this.bikeRig.leanGroup.rotation.set(0, 0, 0);
      this.bikeRig.riderGroup.position.set(0, 0, 0);
      this.bikeRig.riderGroup.rotation.set(0, 0, 0);
      this.bikeRig.brakeLightMat.emissiveIntensity = 0.85;
    }
    if (this.skidMesh) {
      (this.skidMesh.material as THREE.MeshBasicMaterial).opacity = 0;
    }
  }

  public startRace(
    spec: BikeSpec,
    upgrades: BikeUpgrades,
    roadId: RoadId
  ): void {
    this.applyRoadEnvironment(roadId);
    this.applyBike(spec, upgrades);
    this.clearTraffic();
    this.clearParticles();

    this.mode = 'racing';
    this.playerX = 0;
    this.targetLane = 1;
    this.lateralVel = 0;
    this.leanAngle = 0;
    this.pitchAngle = 0;
    this.speedMs = 22; // Rolling highway launch (~79 km/h)
    this.distanceMeters = 0;
    this.score = 0;
    this.coinsEarned = 0;
    this.lastDistanceCoinBucket = 0;
    this.overtakes = 0;
    this.closeOvertakes = 0;
    this.nearMissTimer = 0;
    this.nearMissLabel = '';
    this.crashTimer = 0;
    this.cameraShake = 0;
    this.crashTriggered = false;
    this.spawnCooldown = 0.4;

    // Seed initial traffic down the highway so road feels alive immediately
    this.seedInitialTraffic();

    soundEngine.startEngine(spec.exhaustToneHz);
    this.emitTelemetry();
  }

  public pauseRace(): void {
    if (this.mode === 'racing') {
      this.mode = 'paused';
      soundEngine.stopEngine();
    }
  }

  public resumeRace(): void {
    if (this.mode === 'paused') {
      this.mode = 'racing';
      this.lastTime = performance.now();
      soundEngine.startEngine(this.currentBike.exhaustToneHz);
    }
  }

  public setInput(partial: Partial<InputState>): void {
    Object.assign(this.input, partial);
  }

  public setTiltConfig(enabled: boolean, sensitivity: number): void {
    this.tiltEnabled = enabled;
    this.tiltSensitivity = sensitivity;
  }

  public shiftLane(delta: -1 | 1): void {
    if (this.mode !== 'racing') return;
    const next = Math.max(0, Math.min(2, this.targetLane + delta));
    if (next !== this.targetLane) {
      this.targetLane = next;
    }
  }

  private clearTraffic(): void {
    for (const t of this.traffic) {
      this.scene.remove(t.rig.root);
    }
    this.traffic = [];
  }

  private clearParticles(): void {
    for (const p of this.particles) {
      this.scene.remove(p.mesh);
      (p.mesh.material as THREE.Material).dispose();
    }
    this.particles = [];
  }

  private seedInitialTraffic(): void {
    const initialSpots: [number, number][] = [
      [-65, 0],
      [-95, 2],
      [-135, 1],
      [-175, 0],
      [-210, 2],
    ];
    for (const [z, lane] of initialSpots) {
      this.spawnTrafficVehicleAt(z, lane);
    }
  }

  private spawnTrafficVehicleAt(z: number, lane: number): void {
    const roll = Math.random();
    let archetype: TrafficArchetype = 'sedan';
    if (roll > 0.78) archetype = 'truck';
    else if (roll > 0.56) archetype = 'pickup';
    else if (roll > 0.34) archetype = 'suv';

    // Keep heavy trucks mostly in right/center lanes, faster cars across all 3
    if (archetype === 'truck' && lane === 0 && Math.random() < 0.7) {
      archetype = 'suv';
    }

    const rig = buildTrafficVehicle(
      archetype,
      this.contactShadowTex,
      Math.floor(Math.random() * 12)
    );

    const x = LANE_CENTERS[lane];
    rig.root.position.set(x, 0, z);
    this.scene.add(rig.root);

    // Speed by lane & vehicle type (realistic highway speeds in m/s)
    const baseLaneSpeed = lane === 0 ? 31 : lane === 1 ? 26 : 21; // ~111, 93, 75 km/h
    const typeMod = archetype === 'truck' ? -5.5 : archetype === 'sedan' ? 2.5 : 0;
    const difficultyBoost = Math.min(8, this.distanceMeters / 600);
    const speedMs = Math.max(14, baseLaneSpeed + typeMod + (Math.random() - 0.5) * 4 + difficultyBoost * 0.35);

    this.traffic.push({
      id: this.nextTrafficId++,
      rig,
      lane,
      x,
      z,
      speedMs,
      overtaken: false,
      minLateralDist: 99,
      wasAlongside: false,
    });
  }

  private spawnTrafficWave(): void {
    const spawnZ = -235;
    const difficulty = Math.min(1, this.distanceMeters / 3200);

    // Check which lanes are free near spawnZ
    const freeLanes: number[] = [];
    for (let lane = 0; lane < 3; lane++) {
      const blocked = this.traffic.some(
        (t) => t.lane === lane && Math.abs(t.z - spawnZ) < 34
      );
      if (!blocked) freeLanes.push(lane);
    }
    if (freeLanes.length === 0) return;

    // Guarantee at least 1 lane remains open in this Z band (never block all 3 lanes!)
    const maxToSpawn = freeLanes.length >= 2 && Math.random() < 0.32 + difficulty * 0.38 ? 2 : 1;

    // Shuffle free lanes
    for (let i = freeLanes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [freeLanes[i], freeLanes[j]] = [freeLanes[j], freeLanes[i]];
    }

    // Ensure if 2 vehicles are already nearby in other lanes, don't fill the 3rd!
    const occupiedNearSpawn = new Set(
      this.traffic.filter((t) => Math.abs(t.z - spawnZ) < 26).map((t) => t.lane)
    );

    let spawned = 0;
    for (const lane of freeLanes) {
      if (spawned >= maxToSpawn) break;
      if (occupiedNearSpawn.size >= 2) break;
      this.spawnTrafficVehicleAt(spawnZ - spawned * (4 + Math.random() * 6), lane);
      occupiedNearSpawn.add(lane);
      spawned++;
    }
  }

  private spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    color: number,
    life: number,
    scale = 1
  ): void {
    if (this.graphicsQuality === 'low' && this.mode === 'racing') return;
    if (this.particles.length > 60) return;

    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.75,
    });
    const mesh = new THREE.Mesh(this.particleGeo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(scale);
    this.scene.add(mesh);
    this.particles.push({ mesh, vx, vy, vz, life, maxLife: life });
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(rawDt, 0.05);

    if (this.mode === 'showroom') {
      this.updateShowroom(dt);
    } else if (this.mode === 'racing') {
      this.updateRace(dt);
    } else if (this.mode === 'crashed') {
      this.updateCrash(dt);
    }
    // Note: in 'paused' mode, nothing advances — scene stays frozen!

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  };

  private updateShowroom(dt: number): void {
    this.showroomAngle += dt * 0.24;
    const radius = 3.45;
    const camX = Math.sin(this.showroomAngle) * radius;
    const camZ = Math.cos(this.showroomAngle) * radius;

    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 44, 6, dt);
    this.camera.updateProjectionMatrix();
    this.camera.position.set(camX, 1.38, camZ);
    this.camera.lookAt(0, 0.72, 0);

    if (this.skyDome) {
      this.skyDome.position.set(0, 0, 0);
    }
  }

  private updateRace(dt: number): void {
    const stats = getEffectiveBikeStats(this.currentBike, this.currentUpgrades);
    const maxSpeedMs = stats.topSpeedKmh / 3.6;
    const minCruiseMs = 15.5; // ~56 km/h minimum rolling speed
    const accelRate = 11 + (stats.acceleration / 100) * 18;
    const brakeRate = 24 + (stats.braking / 100) * 28;

    // 1. Longitudinal Speed
    if (this.input.brake) {
      this.speedMs = Math.max(minCruiseMs, this.speedMs - brakeRate * dt);
    } else if (this.input.accelerate) {
      const topRatio = this.speedMs / maxSpeedMs;
      const effectiveAccel = accelRate * Math.max(0.18, 1 - topRatio * 0.72);
      this.speedMs = Math.min(maxSpeedMs, this.speedMs + effectiveAccel * dt);
    } else {
      // Natural engine braking & aerodynamic drag toward comfortable cruise (~95 km/h)
      const cruiseMs = Math.min(26.5, maxSpeedMs * 0.42);
      this.speedMs = THREE.MathUtils.damp(this.speedMs, cruiseMs, 0.9, dt);
    }

    // 2. Lateral Steering (Lane targets + Tilt Steering)
    const handlingLambda = 7.5 + (stats.handling / 100) * 7.5;
    const prevX = this.playerX;

    if (this.tiltEnabled && Math.abs(this.input.tiltValue) > 0.04) {
      // Analog tilt steering smoothly glides across the 3 lanes
      const maxLateralSpeed = (6.5 + (stats.handling / 100) * 4.5) * this.tiltSensitivity;
      this.playerX += this.input.tiltValue * maxLateralSpeed * dt;
      this.playerX = THREE.MathUtils.clamp(this.playerX, -4.05, 4.05);
      // Sync nearest targetLane so discrete buttons stay coherent
      let nearest = 1;
      let bestDist = 99;
      for (let i = 0; i < 3; i++) {
        const d = Math.abs(this.playerX - LANE_CENTERS[i]);
        if (d < bestDist) {
          bestDist = d;
          nearest = i;
        }
      }
      this.targetLane = nearest;
    } else {
      const targetX = LANE_CENTERS[this.targetLane];
      this.playerX = THREE.MathUtils.damp(this.playerX, targetX, handlingLambda, dt);
    }

    this.lateralVel = (this.playerX - prevX) / Math.max(dt, 0.001);

    // Realistic motorcycle lean into the turn
    const targetLean = THREE.MathUtils.clamp(-this.lateralVel * 0.072, -0.58, 0.58);
    this.leanAngle = THREE.MathUtils.damp(this.leanAngle, targetLean, 11, dt);

    // Suspension squat on throttle / fork dive on brake
    const targetPitch = this.input.brake ? -0.055 : this.input.accelerate ? 0.032 : 0;
    this.pitchAngle = THREE.MathUtils.damp(this.pitchAngle, targetPitch, 9, dt);

    // Apply transforms to bike rig
    if (this.bikeRig) {
      this.bikeRig.root.position.set(this.playerX, 0, 0);
      this.bikeRig.leanGroup.rotation.z = this.leanAngle;
      this.bikeRig.leanGroup.rotation.x = this.pitchAngle;

      // Rider shifts body weight slightly into corners
      this.bikeRig.riderGroup.position.x = -this.leanAngle * 0.12;
      this.bikeRig.riderGroup.rotation.z = this.leanAngle * 0.22;

      this.wheelSpin -= (this.speedMs / 0.37) * dt;
      this.bikeRig.frontWheel.rotation.x = this.wheelSpin;
      this.bikeRig.rearWheel.rotation.x = this.wheelSpin;

      this.bikeRig.brakeLightMat.emissiveIntensity = this.input.brake ? 3.4 : 0.85;
    }

    // Skid mark & brake dust feedback
    if (this.skidMesh) {
      const targetSkid = this.input.brake && this.speedMs > 22 && this.graphicsQuality === 'high' ? 0.52 : 0;
      this.skidOpacity = THREE.MathUtils.damp(this.skidOpacity, targetSkid, 12, dt);
      (this.skidMesh.material as THREE.MeshBasicMaterial).opacity = this.skidOpacity;
      this.skidMesh.position.x = this.playerX;
    }

    if (this.input.brake && this.speedMs > 24 && Math.random() < 0.45) {
      this.spawnParticle(
        this.playerX + (Math.random() - 0.5) * 0.14,
        0.08,
        0.78,
        (Math.random() - 0.5) * 0.6,
        0.5 + Math.random() * 0.5,
        8,
        0x9ca3af,
        0.35,
        1.1
      );
    } else if (this.currentRoad.id === 'desert' && this.speedMs > 42 && Math.random() < 0.25) {
      this.spawnParticle(
        this.playerX + (Math.random() - 0.5) * 0.3,
        0.06,
        0.9,
        (Math.random() - 0.5) * 0.8,
        0.2 + Math.random() * 0.4,
        12,
        this.currentRoad.ambientDustColor,
        0.4,
        0.85
      );
    }

    // 3. Scroll Road Textures & Scenery Chunks
    const distDelta = this.speedMs * dt;
    this.distanceMeters += distDelta;
    this.score += distDelta * 1.4;

    // Award coins every 100 meters
    const currentBucket = Math.floor(this.distanceMeters / 100);
    if (currentBucket > this.lastDistanceCoinBucket) {
      const bucketsGained = currentBucket - this.lastDistanceCoinBucket;
      this.lastDistanceCoinBucket = currentBucket;
      this.coinsEarned += bucketsGained * 10;
    }

    if (this.roadTextures) {
      const uvDelta = distDelta / 18;
      this.roadTextures.map.offset.y = (this.roadTextures.map.offset.y + uvDelta) % 1;
      this.roadTextures.roughnessMap.offset.y = (this.roadTextures.roughnessMap.offset.y + uvDelta) % 1;
      this.roadTextures.bumpMap.offset.y = (this.roadTextures.bumpMap.offset.y + uvDelta) % 1;
    }
    if (this.terrainTex) {
      this.terrainTex.offset.y = (this.terrainTex.offset.y + distDelta / 13.5) % 1;
    }

    const totalChunkSpan = SCENERY_CHUNKS * CHUNK_SPACING;
    for (const chunk of this.sceneryChunks) {
      chunk.z += distDelta;
      if (chunk.z > 40) {
        chunk.z -= totalChunkSpan;
      }
      chunk.group.position.z = chunk.z;
    }

    // 4. Update Traffic & Spawning
    this.spawnCooldown -= dt;
    const difficulty = Math.min(1, this.distanceMeters / 3000);
    if (this.spawnCooldown <= 0) {
      this.spawnTrafficWave();
      // Gradually tighten wave spacing as distance grows
      this.spawnCooldown = THREE.MathUtils.lerp(1.45, 0.62, difficulty) + Math.random() * 0.45;
    }

    const bikeHalfW = 0.34;
    const bikeHalfL = 1.02;

    for (let i = this.traffic.length - 1; i >= 0; i--) {
      const t = this.traffic[i];

      // Prevent traffic cars in the same lane from passing through slower vehicles ahead
      let effectiveSpeed = t.speedMs;
      for (let j = 0; j < this.traffic.length; j++) {
        if (i === j) continue;
        const other = this.traffic[j];
        if (other.lane === t.lane && other.z < t.z) {
          const gap = t.z - t.rig.halfLength - (other.z + other.rig.halfLength);
          if (gap < 9 && other.speedMs < effectiveSpeed) {
            effectiveSpeed = other.speedMs;
          }
        }
      }

      const relSpeed = this.speedMs - effectiveSpeed;
      t.z += relSpeed * dt;
      t.rig.root.position.set(t.x, 0, t.z);

      // Spin traffic wheels
      const wSpin = -(effectiveSpeed / 0.35) * dt;
      for (const w of t.rig.wheels) {
        w.rotation.x += wSpin;
      }

      // Track lateral clearance while alongside traffic
      const longitudinalDist = Math.abs(t.z);
      const overlapZ = t.rig.halfLength + bikeHalfL;
      const lateralDist = Math.abs(this.playerX - t.x);
      const overlapX = t.rig.halfWidth + bikeHalfW;

      if (longitudinalDist < overlapZ + 0.8) {
        t.wasAlongside = true;
        const clearGap = lateralDist - overlapX;
        if (clearGap < t.minLateralDist) {
          t.minLateralDist = clearGap;
        }
      }

      // Collision check (with fair 0.06m grace margin)
      if (longitudinalDist < overlapZ - 0.08 && lateralDist < overlapX - 0.06) {
        this.triggerCrash();
        return;
      }

      // Overtake detection once vehicle passes behind player
      if (!t.overtaken && t.z - t.rig.halfLength > 1.25) {
        t.overtaken = true;
        this.overtakes += 1;

        if (t.wasAlongside && t.minLateralDist < 0.92 && this.speedMs > 28) {
          // Close Overtake!
          this.closeOvertakes += 1;
          this.score += 250;
          this.coinsEarned += 15;
          this.nearMissTimer = 1.45;
          this.nearMissLabel = 'CLOSE OVERTAKE +250';
          soundEngine.playCloseOvertake();
        } else {
          this.score += 100;
          this.coinsEarned += 5;
          soundEngine.playCoin();
        }
      }

      // Despawn far behind or way ahead
      if (t.z > 32 || t.z < -310) {
        this.scene.remove(t.rig.root);
        this.traffic.splice(i, 1);
      }
    }

    // 5. Update Particles
    this.updateParticles(dt);

    if (this.nearMissTimer > 0) {
      this.nearMissTimer = Math.max(0, this.nearMissTimer - dt);
    }

    // 6. Dynamic Chase Camera (FOV + follow damping + lean banking)
    const speedRatio = THREE.MathUtils.clamp((this.speedMs - 15) / (maxSpeedMs - 15), 0, 1);
    const targetFov = 55 + speedRatio * 14;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
    this.camera.updateProjectionMatrix();

    const targetCamX = this.playerX * 0.72;
    const camY = 1.92 - speedRatio * 0.12;
    const camZ = 4.15 - speedRatio * 0.35;

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetCamX, 8, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, camY, 8, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, camZ, 8, dt);

    _vec3.set(this.playerX * 0.88, 1.02, -16);
    this.camera.lookAt(_vec3);
    this.camera.rotation.z = -this.leanAngle * 0.14;

    // Keep shadow frustum centered near player
    this.sunLight.position.set(this.playerX + 26, 46, 12);
    this.sunLight.target.position.set(this.playerX, 0, -24);

    if (this.skyDome) {
      this.skyDome.position.set(this.playerX, 0, -40);
    }

    // 7. Audio & Telemetry
    soundEngine.updateEngine(speedRatio, this.input.accelerate, this.input.brake);

    this.telemetryTick += dt;
    if (this.telemetryTick >= 0.05) {
      this.telemetryTick = 0;
      this.emitTelemetry();
    }
  }

  private triggerCrash(): void {
    this.mode = 'crashed';
    this.crashTimer = 0;
    this.cameraShake = 0.45;
    this.crashTriggered = false;
    soundEngine.playCrash();

    // Burst of sparks & debris
    for (let i = 0; i < 24; i++) {
      this.spawnParticle(
        this.playerX + (Math.random() - 0.5) * 0.5,
        0.6 + Math.random() * 0.6,
        -0.4,
        (Math.random() - 0.5) * 8,
        2 + Math.random() * 6,
        (Math.random() - 0.5) * 8,
        i % 2 === 0 ? 0xf59e0b : 0xfef3c7,
        0.65,
        0.9
      );
    }

    this.emitTelemetry();
  }

  private updateCrash(dt: number): void {
    this.crashTimer += dt;
    this.speedMs = Math.max(0, this.speedMs - 34 * dt);

    if (this.bikeRig) {
      this.bikeRig.leanGroup.rotation.z = THREE.MathUtils.damp(
        this.bikeRig.leanGroup.rotation.z,
        1.15,
        7,
        dt
      );
      this.bikeRig.leanGroup.position.y = Math.max(
        0,
        this.bikeRig.leanGroup.position.y - 0.5 * dt
      );
    }

    this.cameraShake = Math.max(0, this.cameraShake - dt * 0.8);
    this.camera.position.x += (Math.random() - 0.5) * this.cameraShake;
    this.camera.position.y += (Math.random() - 0.5) * this.cameraShake * 0.6;
    this.camera.lookAt(this.playerX, 0.75, -4);

    this.updateParticles(dt);

    if (!this.crashTriggered && this.crashTimer >= 0.85) {
      this.crashTriggered = true;
      this.callbacks.onCrash(this.buildTelemetrySnapshot());
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= 9.8 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.05, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = (p.life / p.maxLife) * 0.8;
    }
  }

  private buildTelemetrySnapshot(): RaceTelemetry {
    return {
      score: Math.floor(this.score),
      distanceMeters: Math.floor(this.distanceMeters),
      speedKmh: Math.round(this.speedMs * 3.6),
      coinsEarned: this.coinsEarned,
      overtakes: this.overtakes,
      closeOvertakes: this.closeOvertakes,
      isBraking: this.input.brake,
      isNearMissFlash: this.nearMissTimer > 0,
      nearMissText: this.nearMissLabel,
    };
  }

  private emitTelemetry(): void {
    this.callbacks.onTelemetry(this.buildTelemetrySnapshot());
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    soundEngine.stopEngine();

    if (this.renderer?.domElement) {
      this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
      this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    }

    this.clearTraffic();
    this.clearParticles();

    if (this.roadTextures) {
      this.roadTextures.map.dispose();
      this.roadTextures.roughnessMap.dispose();
      this.roadTextures.bumpMap.dispose();
    }
    this.terrainTex?.dispose();
    this.contactShadowTex?.dispose();

    this.scene?.traverse((obj) => {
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

    this.renderer?.dispose();
    if (this.renderer?.domElement && this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
