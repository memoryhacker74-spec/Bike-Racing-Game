import { BIKES } from '../data/catalog';
import { BikeUpgrades, GameSettings, SaveData } from '../types/game';

const STORAGE_KEY = 'highway_bike_rush_save_v1';

function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.innerWidth <= 900
  );
}

export function getDefaultSettings(): GameSettings {
  return {
    audioEnabled: true,
    graphicsQuality: 'high',
    mobileControls: isTouchDevice(),
    tiltSteering: false,
    tiltSensitivity: 1.25,
  };
}

export function getDefaultSaveData(): SaveData {
  const upgrades: Record<string, BikeUpgrades> = {};
  for (const bike of BIKES) {
    upgrades[bike.id] = { tyres: 1, engine: 1 };
  }
  return {
    coins: 200,
    highScore: 0,
    bestDistanceMeters: 0,
    unlockedBikes: ['apex-r600'],
    selectedBikeId: 'apex-r600',
    selectedRoadId: 'sunny',
    upgrades,
    settings: getDefaultSettings(),
  };
}

export function loadSaveData(): SaveData {
  const defaults = getDefaultSaveData();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SaveData>;

    const upgrades: Record<string, BikeUpgrades> = { ...defaults.upgrades };
    if (parsed.upgrades) {
      for (const bike of BIKES) {
        const saved = parsed.upgrades[bike.id];
        if (saved) {
          upgrades[bike.id] = {
            tyres: Math.max(1, Math.min(5, Number(saved.tyres) || 1)),
            engine: Math.max(1, Math.min(5, Number(saved.engine) || 1)),
          };
        }
      }
    }

    const unlockedBikes = Array.isArray(parsed.unlockedBikes) && parsed.unlockedBikes.length > 0
      ? Array.from(new Set(['apex-r600', ...parsed.unlockedBikes]))
      : defaults.unlockedBikes;

    const selectedBikeId =
      parsed.selectedBikeId && unlockedBikes.includes(parsed.selectedBikeId)
        ? parsed.selectedBikeId
        : 'apex-r600';

    const selectedRoadId =
      parsed.selectedRoadId === 'sunny' ||
      parsed.selectedRoadId === 'cloudy' ||
      parsed.selectedRoadId === 'desert'
        ? parsed.selectedRoadId
        : 'sunny';

    return {
      coins: Math.max(0, Math.floor(Number(parsed.coins) || 0)),
      highScore: Math.max(0, Math.floor(Number(parsed.highScore) || 0)),
      bestDistanceMeters: Math.max(0, Math.floor(Number(parsed.bestDistanceMeters) || 0)),
      unlockedBikes,
      selectedBikeId,
      selectedRoadId,
      upgrades,
      settings: {
        audioEnabled:
          typeof parsed.settings?.audioEnabled === 'boolean'
            ? parsed.settings.audioEnabled
            : defaults.settings.audioEnabled,
        graphicsQuality:
          parsed.settings?.graphicsQuality === 'low' || parsed.settings?.graphicsQuality === 'high'
            ? parsed.settings.graphicsQuality
            : defaults.settings.graphicsQuality,
        mobileControls:
          typeof parsed.settings?.mobileControls === 'boolean'
            ? parsed.settings.mobileControls
            : defaults.settings.mobileControls,
        tiltSteering:
          typeof parsed.settings?.tiltSteering === 'boolean'
            ? parsed.settings.tiltSteering
            : defaults.settings.tiltSteering,
        tiltSensitivity:
          typeof parsed.settings?.tiltSensitivity === 'number'
            ? Math.max(0.5, Math.min(2.5, parsed.settings.tiltSensitivity))
            : defaults.settings.tiltSensitivity,
      },
    };
  } catch {
    return defaults;
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota/storage errors in restricted environments
  }
}
