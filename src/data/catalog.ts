import { BikeSpec, BikeUpgrades, RoadConfig, RoadId } from '../types/game';

export const MAX_UPGRADE_LEVEL = 5;

export const BIKES: BikeSpec[] = [
  {
    id: 'apex-r600',
    name: 'Apex R600',
    category: 'Middleweight Supersport',
    displacement: '599 cc Inline-4',
    description: 'Agile chassis with predictable mid-range delivery and crisp turn-in.',
    unlockCost: 0,
    primaryColor: 0x1a1e24,
    secondaryColor: 0xb91c1c,
    accentColor: 0xd1d5db,
    rimColor: 0x1f242c,
    forkColor: 0x9ca3af,
    exhaustToneHz: 68,
    baseStats: {
      topSpeedKmh: 235,
      acceleration: 62,
      handling: 74,
      braking: 72,
    },
  },
  {
    id: 'veloce-750rr',
    name: 'Veloce 750RR',
    category: 'Track Homologation',
    displacement: '749 cc Triple',
    description: 'High-revving three-cylinder torque paired with stiff inverted forks.',
    unlockCost: 350,
    primaryColor: 0xe5e7eb,
    secondaryColor: 0x1d4ed8,
    accentColor: 0x38bdf8,
    rimColor: 0x111827,
    forkColor: 0xd97706,
    exhaustToneHz: 62,
    baseStats: {
      topSpeedKmh: 262,
      acceleration: 74,
      handling: 82,
      braking: 78,
    },
  },
  {
    id: 'titan-1000s',
    name: 'Titan 1000S',
    category: 'Liter Superbike',
    displacement: '998 cc Crossplane',
    description: 'Brutal highway roll-on power with deep titanium exhaust note.',
    unlockCost: 850,
    primaryColor: 0x374151,
    secondaryColor: 0xd97706,
    accentColor: 0xf59e0b,
    rimColor: 0x18181b,
    forkColor: 0xcbd5e1,
    exhaustToneHz: 52,
    baseStats: {
      topSpeedKmh: 292,
      acceleration: 86,
      handling: 76,
      braking: 84,
    },
  },
  {
    id: 'phantom-v4r',
    name: 'Phantom V4-R',
    category: 'Factory Carbon Spec',
    displacement: '1103 cc Desmo V4',
    description: 'Full carbon fairing, aero winglets, and race-grade Brembo stopping power.',
    unlockCost: 1500,
    primaryColor: 0x111317,
    secondaryColor: 0xdc2626,
    accentColor: 0xfbbf24,
    rimColor: 0xb45309,
    forkColor: 0xf59e0b,
    exhaustToneHz: 56,
    baseStats: {
      topSpeedKmh: 318,
      acceleration: 94,
      handling: 90,
      braking: 92,
    },
  },
];

export const ROADS: Record<RoadId, RoadConfig> = {
  sunny: {
    id: 'sunny',
    name: 'Sunny Highway',
    subtitle: 'Coastal Alpine Expressway',
    description: 'Crisp midday sunlight, high-grip dry asphalt, pine-lined ridges, and clear visibility.',
    weatherLabel: 'Clear Daylight',
    roadGripLabel: 'High Dry Grip',
    skyTopColor: '#2563ab',
    skyHorizonColor: '#bfd9f2',
    fogColor: 0xb9d3ec,
    fogDensity: 0.0042,
    sunColor: 0xfff3dc,
    sunIntensity: 2.8,
    hemiSkyColor: 0x90c4f8,
    hemiGroundColor: 0x4b5c43,
    hemiIntensity: 0.85,
    terrainColor: 0x45583a,
    shoulderColor: 0x5c5b55,
    asphaltTint: '#2b2e33',
    asphaltWetness: 0.08,
    ambientDustColor: 0xd6d3c9,
  },
  cloudy: {
    id: 'cloudy',
    name: 'Cloudy Highway',
    subtitle: 'Northern Overcast Corridor',
    description: 'Diffused overcast sky, damp reflective asphalt surface, coastal mist, and evergreen hills.',
    weatherLabel: 'Overcast Mist',
    roadGripLabel: 'Damp Sheen',
    skyTopColor: '#4c5c6e',
    skyHorizonColor: '#98a6b4',
    fogColor: 0x94a3b1,
    fogDensity: 0.0068,
    sunColor: 0xdbe5f0,
    sunIntensity: 1.5,
    hemiSkyColor: 0xaab8c6,
    hemiGroundColor: 0x3b4246,
    hemiIntensity: 1.05,
    terrainColor: 0x38453d,
    shoulderColor: 0x45494d,
    asphaltTint: '#1f2328',
    asphaltWetness: 0.65,
    ambientDustColor: 0x9aa7b4,
  },
  desert: {
    id: 'desert',
    name: 'Desert Road',
    subtitle: 'Mojave Sandstone Straightaway',
    description: 'Blistering desert sun, red-rock mesas, bleached asphalt, and drifting sand haze.',
    weatherLabel: 'Arid Heat Haze',
    roadGripLabel: 'Dusty Shoulder',
    skyTopColor: '#3a79b8',
    skyHorizonColor: '#e8c79b',
    fogColor: 0xe3c297,
    fogDensity: 0.005,
    sunColor: 0xffe4bd,
    sunIntensity: 3.1,
    hemiSkyColor: 0x9fd0f5,
    hemiGroundColor: 0x9c764f,
    hemiIntensity: 0.9,
    terrainColor: 0xb68b5d,
    shoulderColor: 0x9d7c59,
    asphaltTint: '#363432',
    asphaltWetness: 0.03,
    ambientDustColor: 0xd9b382,
  },
};

export function getEffectiveBikeStats(bike: BikeSpec, upgrades: BikeUpgrades) {
  const tyreBonus = upgrades.tyres - 1;     // 0..4
  const engineBonus = upgrades.engine - 1;  // 0..4

  return {
    topSpeedKmh: Math.round(bike.baseStats.topSpeedKmh + engineBonus * 10),
    acceleration: Math.min(100, bike.baseStats.acceleration + engineBonus * 4),
    handling: Math.min(100, bike.baseStats.handling + tyreBonus * 5),
    braking: Math.min(100, bike.baseStats.braking + tyreBonus * 2),
  };
}

export function getUpgradeCost(type: 'tyres' | 'engine', currentLevel: number): number {
  if (currentLevel >= MAX_UPGRADE_LEVEL) return 0;
  const base = type === 'tyres' ? 140 : 180;
  return Math.round(base * Math.pow(1.65, currentLevel - 1) / 10) * 10;
}
