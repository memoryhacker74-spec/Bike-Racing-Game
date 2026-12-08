export type RoadId = 'sunny' | 'cloudy' | 'desert';

export type GraphicsQuality = 'low' | 'high';

export type ScreenState =
  | 'menu'
  | 'bikes'
  | 'garage'
  | 'roads'
  | 'settings'
  | 'racing'
  | 'paused'
  | 'gameover'
  | 'exited';

export interface BikeBaseStats {
  topSpeedKmh: number;     // Realistic highway top speed (e.g. 225 - 315 km/h)
  acceleration: number;    // 0 - 100 scale
  handling: number;        // 0 - 100 scale
  braking: number;         // 0 - 100 scale
}

export interface BikeSpec {
  id: string;
  name: string;
  category: string;
  displacement: string;
  description: string;
  unlockCost: number;
  primaryColor: number;
  secondaryColor: number;
  accentColor: number;
  rimColor: number;
  forkColor: number;
  exhaustToneHz: number;
  baseStats: BikeBaseStats;
}

export interface BikeUpgrades {
  tyres: number;   // Level 1..5
  engine: number;  // Level 1..5
}

export interface GameSettings {
  audioEnabled: boolean;
  graphicsQuality: GraphicsQuality;
  mobileControls: boolean;
  tiltSteering: boolean;
  tiltSensitivity: number; // 0.5 .. 2.5
}

export interface SaveData {
  coins: number;
  highScore: number;
  bestDistanceMeters: number;
  unlockedBikes: string[];
  selectedBikeId: string;
  selectedRoadId: RoadId;
  upgrades: Record<string, BikeUpgrades>;
  settings: GameSettings;
}

export interface RoadConfig {
  id: RoadId;
  name: string;
  subtitle: string;
  description: string;
  weatherLabel: string;
  roadGripLabel: string;
  skyTopColor: string;
  skyHorizonColor: string;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  hemiSkyColor: number;
  hemiGroundColor: number;
  hemiIntensity: number;
  terrainColor: number;
  shoulderColor: number;
  asphaltTint: string;
  asphaltWetness: number; // 0 = dry, 1 = damp sheen
  ambientDustColor: number;
}

export interface RaceTelemetry {
  score: number;
  distanceMeters: number;
  speedKmh: number;
  coinsEarned: number;
  overtakes: number;
  closeOvertakes: number;
  isBraking: boolean;
  isNearMissFlash: boolean;
  nearMissText: string;
}

export interface InputState {
  accelerate: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  tiltValue: number; // -1 .. 1 normalized lateral steering rate
}
