import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Coins,
  Lock,
  Play,
  Settings,
  Sliders,
  Trophy,
  Wrench,
  LogOut,
  Volume2,
  VolumeX,
  Check,
  Sun,
  Cloud,
  Flame,
} from 'lucide-react';
import {
  BIKES,
  getEffectiveBikeStats,
  getUpgradeCost,
  MAX_UPGRADE_LEVEL,
  ROADS,
} from '../data/catalog';
import {
  BikeSpec,
  GameSettings,
  RoadId,
  SaveData,
} from '../types/game';
import { StatBar } from './StatBar';

interface MainMenuProps {
  save: SaveData;
  onPlay: () => void;
  onOpenGarage: () => void;
  onOpenSettings: () => void;
  onExit: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  save,
  onPlay,
  onOpenGarage,
  onOpenSettings,
  onExit,
}) => {
  const activeBike = BIKES.find((b) => b.id === save.selectedBikeId) || BIKES[0];

  return (
    <div className="absolute inset-0 z-10 flex flex-col justify-between p-4 sm:p-8 pointer-events-none">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pointer-events-auto">
        <div>
          <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-white drop-shadow">
            Highway Bike Rush
          </h1>
          <div className="mt-1 flex items-center gap-2 text-xs sm:text-sm text-slate-300">
            <span>{activeBike.name}</span>
            <span aria-hidden="true">·</span>
            <span>{ROADS[save.selectedRoadId].name}</span>
          </div>
        </div>

        <div className="flex items-center gap-5 bg-[#0d1016]/90 border border-white/12 px-4 py-2.5 rounded-md">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="text-xs">
              <div className="text-slate-400">Best Score</div>
              <div className="font-display font-bold text-sm text-white tabular-nums">
                {save.highScore.toLocaleString()}
              </div>
            </div>
          </div>
          <div className="h-6 w-px bg-white/12" />
          <div className="flex items-center gap-2">
            <Coins className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="text-xs">
              <div className="text-slate-400">Coins</div>
              <div className="font-display font-bold text-sm text-amber-400 tabular-nums">
                {save.coins.toLocaleString()}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom / Side Action Menu */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pointer-events-auto">
        <div className="w-full sm:w-80 bg-[#0d1016]/90 border border-white/12 rounded-md p-4 space-y-2.5">
          <button
            type="button"
            onClick={onPlay}
            className="w-full flex items-center justify-between px-4 py-3 bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-display font-bold text-base rounded transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Play Race</span>
            <Play className="w-5 h-5 fill-current" />
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenGarage}
              className="flex items-center justify-center gap-2 px-3 py-2.5 bg-white/10 hover:bg-white/15 text-white font-medium text-sm rounded border border-white/10 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Wrench className="w-4 h-4" />
              <span>Garage</span>
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="flex items-center justify-center gap-2 px-3 py-2.5 bg-white/10 hover:bg-white/15 text-white font-medium text-sm rounded border border-white/10 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Settings className="w-4 h-4" />
              <span>Settings</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onExit}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-slate-300 hover:text-white hover:bg-white/8 text-sm font-medium rounded border border-white/8 transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            <span>Exit</span>
          </button>
        </div>

        <div className="hidden md:block bg-[#0d1016]/85 border border-white/10 rounded-md px-4 py-3 text-xs text-slate-300 max-w-sm">
          <div className="font-semibold text-white mb-1">Controls Overview</div>
          <p className="leading-relaxed">
            Accelerate with W or Up Arrow, brake with S, Down Arrow, or Space, and switch lanes with Left/Right Arrows. On mobile, use touch buttons or enable tilt steering in Settings.
          </p>
        </div>
      </div>
    </div>
  );
};

interface BikeSelectPanelProps {
  save: SaveData;
  viewingBikeId: string;
  onViewBike: (bikeId: string) => void;
  onUnlockBike: (bike: BikeSpec) => void;
  onSelectBike: (bikeId: string) => void;
  onOpenGarage: (bikeId: string) => void;
  onContinueToRoads: () => void;
  onBack: () => void;
}

export const BikeSelectPanel: React.FC<BikeSelectPanelProps> = ({
  save,
  viewingBikeId,
  onViewBike,
  onUnlockBike,
  onSelectBike,
  onOpenGarage,
  onContinueToRoads,
  onBack,
}) => {
  const index = Math.max(0, BIKES.findIndex((b) => b.id === viewingBikeId));
  const bike = BIKES[index];
  const isUnlocked = save.unlockedBikes.includes(bike.id);
  const isSelected = save.selectedBikeId === bike.id;
  const upgrades = save.upgrades[bike.id] || { tyres: 1, engine: 1 };
  const stats = getEffectiveBikeStats(bike, upgrades);
  const canAfford = save.coins >= bike.unlockCost;

  const prevBike = () => onViewBike(BIKES[(index - 1 + BIKES.length) % BIKES.length].id);
  const nextBike = () => onViewBike(BIKES[(index + 1) % BIKES.length].id);

  return (
    <div className="absolute inset-0 z-10 flex flex-col justify-between p-4 sm:p-6 pointer-events-none">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 pointer-events-auto">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-[#0d1016]/90 hover:bg-[#161b24] border border-white/12 text-white text-sm font-medium rounded cursor-pointer whitespace-nowrap"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <h2 className="font-display text-lg sm:text-2xl font-bold text-white">
          Select Motorcycle
        </h2>

        <div className="flex items-center gap-2 bg-[#0d1016]/90 border border-white/12 px-3.5 py-2 rounded text-sm">
          <Coins className="w-4 h-4 text-amber-400" />
          <span className="font-display font-bold text-amber-400 tabular-nums">
            {save.coins.toLocaleString()}
          </span>
        </div>
      </div>

      {/* Bottom Docked Selector */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pointer-events-auto">
        {/* Bike Info & Stats Card */}
        <div className="w-full md:w-[440px] bg-[#0d1016]/92 border border-white/12 rounded-md p-4 space-y-3 panel-scroll max-h-[62vh] overflow-y-auto">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs text-slate-400">
                {bike.category} · {bike.displacement}
              </div>
              <h3 className="font-display text-xl font-bold text-white">{bike.name}</h3>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={prevBike}
                aria-label="Previous motorcycle"
                className="p-2 bg-white/10 hover:bg-white/18 text-white rounded border border-white/10 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs text-slate-300 tabular-nums px-1.5">
                {index + 1} / {BIKES.length}
              </span>
              <button
                type="button"
                onClick={nextBike}
                aria-label="Next motorcycle"
                className="p-2 bg-white/10 hover:bg-white/18 text-white rounded border border-white/10 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">{bike.description}</p>

          <div className="space-y-2 pt-1">
            <StatBar
              label="Top Speed"
              value={stats.topSpeedKmh}
              maxValue={360}
              displayValue={`${stats.topSpeedKmh} km/h`}
            />
            <StatBar
              label="Acceleration"
              value={stats.acceleration}
              maxValue={100}
              displayValue={`${stats.acceleration} / 100`}
            />
            <StatBar
              label="Handling"
              value={stats.handling}
              maxValue={100}
              displayValue={`${stats.handling} / 100`}
            />
            <StatBar
              label="Braking"
              value={stats.braking}
              maxValue={100}
              displayValue={`${stats.braking} / 100`}
            />
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-2.5">
            {!isUnlocked ? (
              <button
                type="button"
                disabled={!canAfford}
                onClick={() => onUnlockBike(bike)}
                className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded font-display font-bold text-sm transition-colors whitespace-nowrap ${
                  canAfford
                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                    : 'bg-white/10 text-slate-400 cursor-not-allowed'
                }`}
              >
                <Lock className="w-4 h-4" />
                <span>Unlock · {bike.unlockCost.toLocaleString()} Coins</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onOpenGarage(bike.id)}
                  className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-white/10 hover:bg-white/18 text-white text-sm font-medium rounded border border-white/10 cursor-pointer whitespace-nowrap"
                >
                  <Wrench className="w-4 h-4" />
                  <span>Upgrade</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!isSelected) onSelectBike(bike.id);
                    onContinueToRoads();
                  }}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm rounded transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>{isSelected ? 'Choose Road' : 'Select & Choose Road'}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Bike Quick Strip */}
        <div className="hidden lg:flex items-center gap-2 bg-[#0d1016]/90 border border-white/12 rounded-md p-2">
          {BIKES.map((b) => {
            const unlocked = save.unlockedBikes.includes(b.id);
            const active = b.id === bike.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => onViewBike(b.id)}
                className={`px-3 py-2 rounded text-left transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-white/15 text-white border border-white/25'
                    : 'text-slate-300 hover:bg-white/8 border border-transparent'
                }`}
              >
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  <span>{b.name}</span>
                  {!unlocked && <Lock className="w-3 h-3 text-slate-400" />}
                </div>
                <div className="text-[11px] text-slate-400 tabular-nums">
                  {unlocked ? `${b.baseStats.topSpeedKmh} km/h` : `${b.unlockCost} coins`}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface GaragePanelProps {
  save: SaveData;
  bikeId: string;
  onChangeBike: (bikeId: string) => void;
  onUpgrade: (bikeId: string, type: 'tyres' | 'engine') => void;
  onBack: () => void;
}

export const GaragePanel: React.FC<GaragePanelProps> = ({
  save,
  bikeId,
  onChangeBike,
  onUpgrade,
  onBack,
}) => {
  const bike = BIKES.find((b) => b.id === bikeId) || BIKES[0];
  const isUnlocked = save.unlockedBikes.includes(bike.id);
  const upgrades = save.upgrades[bike.id] || { tyres: 1, engine: 1 };
  const stats = getEffectiveBikeStats(bike, upgrades);

  const tyreCost = getUpgradeCost('tyres', upgrades.tyres);
  const engineCost = getUpgradeCost('engine', upgrades.engine);
  const tyreMaxed = upgrades.tyres >= MAX_UPGRADE_LEVEL;
  const engineMaxed = upgrades.engine >= MAX_UPGRADE_LEVEL;

  return (
    <div className="absolute inset-0 z-10 flex flex-col justify-between p-4 sm:p-6 pointer-events-none">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 pointer-events-auto">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-[#0d1016]/90 hover:bg-[#161b24] border border-white/12 text-white text-sm font-medium rounded cursor-pointer whitespace-nowrap"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <h2 className="font-display text-lg sm:text-2xl font-bold text-white">
          Performance Garage
        </h2>

        <div className="flex items-center gap-2 bg-[#0d1016]/90 border border-white/12 px-3.5 py-2 rounded text-sm">
          <Coins className="w-4 h-4 text-amber-400" />
          <span className="font-display font-bold text-amber-400 tabular-nums">
            {save.coins.toLocaleString()}
          </span>
        </div>
      </div>

      {/* Bottom Garage Workbench */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pointer-events-auto">
        <div className="w-full md:w-[500px] bg-[#0d1016]/92 border border-white/12 rounded-md p-4 space-y-4 panel-scroll max-h-[68vh] overflow-y-auto">
          {/* Unlocked Bike Switcher */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {BIKES.filter((b) => save.unlockedBikes.includes(b.id)).map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => onChangeBike(b.id)}
                className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  b.id === bike.id
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-white/10 text-slate-200 hover:bg-white/15'
                }`}
              >
                {b.name}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            <StatBar
              label="Top Speed"
              value={stats.topSpeedKmh}
              maxValue={360}
              displayValue={`${stats.topSpeedKmh} km/h`}
              deltaLabel={!engineMaxed ? '+10 km/h next' : undefined}
              previewBonus={!engineMaxed ? 10 : 0}
            />
            <StatBar
              label="Acceleration"
              value={stats.acceleration}
              maxValue={100}
              displayValue={`${stats.acceleration} / 100`}
              deltaLabel={!engineMaxed ? '+4 next' : undefined}
              previewBonus={!engineMaxed ? 4 : 0}
            />
            <StatBar
              label="Handling (Tyres)"
              value={stats.handling}
              maxValue={100}
              displayValue={`${stats.handling} / 100`}
              deltaLabel={!tyreMaxed ? '+5 next' : undefined}
              previewBonus={!tyreMaxed ? 5 : 0}
            />
            <StatBar
              label="Braking (Tyres)"
              value={stats.braking}
              maxValue={100}
              displayValue={`${stats.braking} / 100`}
              deltaLabel={!tyreMaxed ? '+2 next' : undefined}
              previewBonus={!tyreMaxed ? 2 : 0}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {/* Tyres Upgrade Card */}
            <div className="bg-white/5 border border-white/10 rounded p-3 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-sm text-white">Sport Tyres</span>
                  <span className="text-xs text-slate-400 tabular-nums">
                    Lv {upgrades.tyres} / {MAX_UPGRADE_LEVEL}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-300">
                  +5 Handling &amp; +2 Braking grip per level.
                </p>
              </div>
              <button
                type="button"
                disabled={!isUnlocked || tyreMaxed || save.coins < tyreCost}
                onClick={() => onUpgrade(bike.id, 'tyres')}
                className={`w-full py-2 px-3 rounded text-xs font-display font-bold transition-colors whitespace-nowrap ${
                  tyreMaxed
                    ? 'bg-white/10 text-slate-400 cursor-default'
                    : save.coins >= tyreCost && isUnlocked
                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                    : 'bg-white/10 text-slate-400 cursor-not-allowed'
                }`}
              >
                {tyreMaxed ? 'Max Level' : `Upgrade · ${tyreCost} Coins`}
              </button>
            </div>

            {/* Engine Upgrade Card */}
            <div className="bg-white/5 border border-white/10 rounded p-3 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-sm text-white">Engine Tune</span>
                  <span className="text-xs text-slate-400 tabular-nums">
                    Lv {upgrades.engine} / {MAX_UPGRADE_LEVEL}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-300">
                  +10 km/h Top Speed &amp; +4 Acceleration per level.
                </p>
              </div>
              <button
                type="button"
                disabled={!isUnlocked || engineMaxed || save.coins < engineCost}
                onClick={() => onUpgrade(bike.id, 'engine')}
                className={`w-full py-2 px-3 rounded text-xs font-display font-bold transition-colors whitespace-nowrap ${
                  engineMaxed
                    ? 'bg-white/10 text-slate-400 cursor-default'
                    : save.coins >= engineCost && isUnlocked
                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                    : 'bg-white/10 text-slate-400 cursor-not-allowed'
                }`}
              >
                {engineMaxed ? 'Max Level' : `Upgrade · ${engineCost} Coins`}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface RoadSelectPanelProps {
  selectedRoadId: RoadId;
  selectedBikeName: string;
  onSelectRoad: (roadId: RoadId) => void;
  onStartRace: () => void;
  onBack: () => void;
}

export const RoadSelectPanel: React.FC<RoadSelectPanelProps> = ({
  selectedRoadId,
  selectedBikeName,
  onSelectRoad,
  onStartRace,
  onBack,
}) => {
  const roadList = [ROADS.sunny, ROADS.cloudy, ROADS.desert];
  const currentRoad = ROADS[selectedRoadId];

  const getIcon = (id: RoadId) => {
    if (id === 'sunny') return <Sun className="w-4 h-4 text-amber-400" />;
    if (id === 'cloudy') return <Cloud className="w-4 h-4 text-sky-300" />;
    return <Flame className="w-4 h-4 text-orange-400" />;
  };

  return (
    <div className="absolute inset-0 z-10 flex flex-col justify-between p-4 sm:p-6 pointer-events-none">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 pointer-events-auto">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-[#0d1016]/90 hover:bg-[#161b24] border border-white/12 text-white text-sm font-medium rounded cursor-pointer whitespace-nowrap"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Bikes</span>
        </button>

        <h2 className="font-display text-lg sm:text-2xl font-bold text-white">
          Select Highway Route
        </h2>

        <div className="text-xs sm:text-sm text-slate-200 bg-[#0d1016]/90 border border-white/12 px-3.5 py-2 rounded whitespace-nowrap">
          {selectedBikeName}
        </div>
      </div>

      {/* Bottom Road Picker */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pointer-events-auto">
        <div className="w-full md:w-[560px] bg-[#0d1016]/92 border border-white/12 rounded-md p-4 space-y-4 panel-scroll max-h-[65vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {roadList.map((r) => {
              const active = r.id === selectedRoadId;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => onSelectRoad(r.id)}
                  className={`p-3 rounded text-left border transition-colors cursor-pointer ${
                    active
                      ? 'bg-white/14 border-amber-400 text-white'
                      : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    {getIcon(r.id)}
                    {active && <Check className="w-3.5 h-3.5 text-amber-400" />}
                  </div>
                  <div className="mt-2 font-display font-bold text-sm">{r.name}</div>
                  <div className="text-[11px] text-slate-400">{r.weatherLabel}</div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 border-t border-white/10">
            <div className="space-y-1">
              <div className="text-xs text-slate-400">
                {currentRoad.subtitle} · {currentRoad.roadGripLabel}
              </div>
              <p className="text-xs text-slate-200 leading-relaxed max-w-sm">
                {currentRoad.description}
              </p>
            </div>
            <button
              type="button"
              onClick={onStartRace}
              className="flex items-center justify-center gap-2 px-6 py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm rounded transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Start Race</span>
              <Play className="w-4 h-4 fill-current" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface SettingsPanelProps {
  settings: GameSettings;
  tiltStatusMessage: string | null;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onRequestTiltPermission: () => void;
  onBack: () => void;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  settings,
  tiltStatusMessage,
  onUpdateSettings,
  onRequestTiltPermission,
  onBack,
}) => {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-black/55">
      <div className="w-full max-w-md bg-[#0d1016] border border-white/14 rounded-md p-5 space-y-5 panel-scroll max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-amber-400" />
            <h2 className="font-display text-lg font-bold text-white">Settings</h2>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="px-3 py-1.5 text-xs font-semibold bg-white/10 hover:bg-white/15 text-white rounded cursor-pointer whitespace-nowrap"
          >
            Done
          </button>
        </div>

        <div className="space-y-4 text-sm">
          {/* Audio */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="font-medium text-white">Audio &amp; Engine Sound</div>
              <div className="text-xs text-slate-400">Engine, braking, coin, and crash sound effects</div>
            </div>
            <button
              type="button"
              onClick={() => onUpdateSettings({ audioEnabled: !settings.audioEnabled })}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                settings.audioEnabled
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-white/8 text-slate-300 border-white/12'
              }`}
            >
              {settings.audioEnabled ? (
                <>
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>On</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-3.5 h-3.5" />
                  <span>Off</span>
                </>
              )}
            </button>
          </div>

          {/* Graphics Quality */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="font-medium text-white">Graphics Quality</div>
              <div className="text-xs text-slate-400">Adjust shadows, reflections, and roadside detail</div>
            </div>
            <div className="flex items-center gap-1 bg-white/8 p-1 rounded border border-white/10">
              {(['low', 'high'] as const).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onUpdateSettings({ graphicsQuality: q })}
                  className={`px-3 py-1.5 text-xs font-semibold rounded capitalize cursor-pointer whitespace-nowrap ${
                    settings.graphicsQuality === q
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Mobile Controls */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="font-medium text-white">On-Screen Controls</div>
              <div className="text-xs text-slate-400">Large Race, Brake, Left, and Right buttons</div>
            </div>
            <button
              type="button"
              onClick={() => onUpdateSettings({ mobileControls: !settings.mobileControls })}
              className={`px-3.5 py-2 rounded text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                settings.mobileControls
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-white/8 text-slate-300 border-white/12'
              }`}
            >
              {settings.mobileControls ? 'On' : 'Off'}
            </button>
          </div>

          {/* Tilt Steering */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="font-medium text-white">Tilt Steering (Gyroscope)</div>
              <div className="text-xs text-slate-400">Lean your phone left or right to steer across lanes</div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!settings.tiltSteering) {
                  onRequestTiltPermission();
                } else {
                  onUpdateSettings({ tiltSteering: false });
                }
              }}
              className={`px-3.5 py-2 rounded text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                settings.tiltSteering
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-white/8 text-slate-300 border-white/12'
              }`}
            >
              {settings.tiltSteering ? 'On' : 'Off'}
            </button>
          </div>

          {tiltStatusMessage && (
            <div className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded px-3 py-2">
              {tiltStatusMessage}
            </div>
          )}

          {/* Tilt Sensitivity */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-200">Tilt Sensitivity</span>
              <span className="tabular-nums font-semibold text-amber-400">
                {settings.tiltSensitivity.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min={0.5}
              max={2.5}
              step={0.05}
              value={settings.tiltSensitivity}
              onChange={(e) =>
                onUpdateSettings({ tiltSensitivity: parseFloat(e.target.value) })
              }
              className="w-full accent-amber-500 cursor-pointer"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
