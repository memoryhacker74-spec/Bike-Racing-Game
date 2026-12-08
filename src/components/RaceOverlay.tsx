import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Coins,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Trophy,
  Wrench,
  Home,
} from 'lucide-react';
import { GameSettings, InputState, RaceTelemetry, ScreenState } from '../types/game';

interface RaceOverlayProps {
  screen: ScreenState;
  telemetry: RaceTelemetry;
  settings: GameSettings;
  highScore: number;
  isNewHighScore: boolean;
  confirmExitOpen: boolean;
  onPause: () => void;
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onRequestExitToMenu: () => void;
  onConfirmExitToMenu: () => void;
  onCancelExitToMenu: () => void;
  onOpenGarageFromGameOver: () => void;
  onTouchInput: (partial: Partial<InputState>) => void;
  onSteerTap: (delta: -1 | 1) => void;
}

export const RaceOverlay: React.FC<RaceOverlayProps> = ({
  screen,
  telemetry,
  settings,
  highScore,
  isNewHighScore,
  confirmExitOpen,
  onPause,
  onResume,
  onRestart,
  onOpenSettings,
  onRequestExitToMenu,
  onConfirmExitToMenu,
  onCancelExitToMenu,
  onOpenGarageFromGameOver,
  onTouchInput,
  onSteerTap,
}) => {
  const formatDistance = (meters: number) => {
    if (meters >= 1000) {
      return `${(meters / 1000).toFixed(2)} km`;
    }
    return `${meters} m`;
  };

  return (
    <div className="absolute inset-0 z-20 pointer-events-none select-none flex flex-col justify-between p-3 sm:p-5">
      {/* Top HUD Bar */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Score, Distance, Coins */}
        <div className="flex items-center gap-3 sm:gap-5 bg-[#0d1016]/88 border border-white/12 px-3.5 py-2 rounded-md">
          <div>
            <div className="text-[11px] text-slate-400">Score</div>
            <div className="font-display text-base sm:text-xl font-bold text-white tabular-nums">
              {telemetry.score.toLocaleString()}
            </div>
          </div>
          <div className="h-7 w-px bg-white/12" />
          <div>
            <div className="text-[11px] text-slate-400">Distance</div>
            <div className="font-display text-base sm:text-xl font-bold text-slate-100 tabular-nums">
              {formatDistance(telemetry.distanceMeters)}
            </div>
          </div>
          <div className="h-7 w-px bg-white/12" />
          <div className="flex items-center gap-1.5">
            <Coins className="w-4 h-4 text-amber-400 shrink-0" />
            <div>
              <div className="text-[11px] text-slate-400">Coins</div>
              <div className="font-display text-base sm:text-xl font-bold text-amber-400 tabular-nums">
                +{telemetry.coinsEarned.toLocaleString()}
              </div>
            </div>
          </div>
        </div>

        {/* Top-Right: Speedometer + Pause */}
        <div className="flex items-center gap-2.5 pointer-events-auto">
          <div className="bg-[#0d1016]/88 border border-white/12 px-3.5 py-2 rounded-md text-right">
            <div className="text-[11px] text-slate-400">Speed</div>
            <div className="font-display text-lg sm:text-2xl font-bold text-white tabular-nums leading-none">
              {telemetry.speedKmh}{' '}
              <span className="text-xs font-medium text-slate-400">km/h</span>
            </div>
          </div>

          {screen === 'racing' && (
            <button
              type="button"
              onClick={onPause}
              aria-label="Pause Race"
              className="h-12 w-12 sm:h-13 sm:w-13 flex items-center justify-center bg-[#0d1016]/88 hover:bg-[#1a1f2b] border border-white/15 text-white rounded-md cursor-pointer"
            >
              <Pause className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Transient Close Overtake Callout */}
      {screen === 'racing' && telemetry.isNearMissFlash && (
        <div className="self-center -mt-4 bg-[#0d1016]/90 border border-amber-400/60 px-4 py-1.5 rounded text-xs sm:text-sm font-display font-bold text-amber-400 tracking-wide">
          {telemetry.nearMissText}
        </div>
      )}

      {/* Bottom Controls Area */}
      {screen === 'racing' && (
        <div className="w-full">
          {settings.mobileControls ? (
            <div className="flex items-end justify-between gap-3 pointer-events-auto touch-none">
              {/* Left / Right Steering Buttons */}
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  aria-label="Steer Left"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    onSteerTap(-1);
                    onTouchInput({ left: true });
                  }}
                  onPointerUp={() => onTouchInput({ left: false })}
                  onPointerCancel={() => onTouchInput({ left: false })}
                  onPointerLeave={() => onTouchInput({ left: false })}
                  className="w-16 h-16 sm:w-20 sm:h-20 flex flex-col items-center justify-center bg-[#0d1016]/82 active:bg-amber-500 active:text-slate-950 border border-white/20 text-white rounded-md cursor-pointer touch-none"
                >
                  <ArrowLeft className="w-7 h-7" />
                  <span className="text-[11px] font-semibold mt-0.5">Left</span>
                </button>
                <button
                  type="button"
                  aria-label="Steer Right"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    onSteerTap(1);
                    onTouchInput({ right: true });
                  }}
                  onPointerUp={() => onTouchInput({ right: false })}
                  onPointerCancel={() => onTouchInput({ right: false })}
                  onPointerLeave={() => onTouchInput({ right: false })}
                  className="w-16 h-16 sm:w-20 sm:h-20 flex flex-col items-center justify-center bg-[#0d1016]/82 active:bg-amber-500 active:text-slate-950 border border-white/20 text-white rounded-md cursor-pointer touch-none"
                >
                  <ArrowRight className="w-7 h-7" />
                  <span className="text-[11px] font-semibold mt-0.5">Right</span>
                </button>
              </div>

              {/* Brake & Race/Accelerate Buttons */}
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  aria-label="Brake"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    onTouchInput({ brake: true });
                  }}
                  onPointerUp={() => onTouchInput({ brake: false })}
                  onPointerCancel={() => onTouchInput({ brake: false })}
                  onPointerLeave={() => onTouchInput({ brake: false })}
                  className="w-20 h-16 sm:w-24 sm:h-20 flex flex-col items-center justify-center bg-[#181214]/88 active:bg-red-600 border border-red-500/45 text-red-100 rounded-md font-display font-bold text-sm cursor-pointer touch-none"
                >
                  Brake
                </button>
                <button
                  type="button"
                  aria-label="Accelerate"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    onTouchInput({ accelerate: true });
                  }}
                  onPointerUp={() => onTouchInput({ accelerate: false })}
                  onPointerCancel={() => onTouchInput({ accelerate: false })}
                  onPointerLeave={() => onTouchInput({ accelerate: false })}
                  className="w-24 h-20 sm:w-28 sm:h-24 flex flex-col items-center justify-center bg-amber-500/92 active:bg-amber-400 border border-amber-300/60 text-slate-950 rounded-md font-display font-bold text-base cursor-pointer touch-none"
                >
                  Race
                </button>
              </div>
            </div>
          ) : (
            <div className="flex justify-center">
              <div className="bg-[#0d1016]/80 border border-white/10 px-3.5 py-1.5 rounded text-xs text-slate-300">
                W / Up: Accelerate · S / Down / Space: Brake · Left / Right: Lane · P: Pause
              </div>
            </div>
          )}
        </div>
      )}

      {/* Pause Modal */}
      {screen === 'paused' && !confirmExitOpen && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/65 pointer-events-auto">
          <div className="w-full max-w-sm bg-[#0d1016] border border-white/14 rounded-md p-5 space-y-4">
            <div className="border-b border-white/10 pb-3">
              <h2 className="font-display text-xl font-bold text-white">Race Paused</h2>
              <div className="mt-1 text-xs text-slate-400 tabular-nums">
                Score {telemetry.score.toLocaleString()} · {formatDistance(telemetry.distanceMeters)}
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={onResume}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm rounded cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Resume</span>
              </button>

              <button
                type="button"
                onClick={onRestart}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-white/10 hover:bg-white/15 text-white text-sm font-medium rounded border border-white/10 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Restart</span>
              </button>

              <button
                type="button"
                onClick={onOpenSettings}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-white/10 hover:bg-white/15 text-white text-sm font-medium rounded border border-white/10 cursor-pointer whitespace-nowrap"
              >
                <Settings className="w-4 h-4" />
                <span>Settings</span>
              </button>

              <button
                type="button"
                onClick={onRequestExitToMenu}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-red-500/15 hover:bg-red-500/25 text-red-200 text-sm font-medium rounded border border-red-500/30 cursor-pointer whitespace-nowrap"
              >
                <Home className="w-4 h-4" />
                <span>Exit to Menu</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Exit Confirmation Modal */}
      {confirmExitOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/75 pointer-events-auto">
          <div className="w-full max-w-sm bg-[#0d1016] border border-white/16 rounded-md p-5 space-y-4">
            <h3 className="font-display text-lg font-bold text-white">Exit Active Race?</h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              Returning to the main menu will end your current run. Coins earned so far (+{telemetry.coinsEarned}) will still be saved.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={onCancelExitToMenu}
                className="px-4 py-2 bg-white/10 hover:bg-white/16 text-white text-sm font-medium rounded cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onConfirmExitToMenu}
                className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-sm font-semibold rounded cursor-pointer whitespace-nowrap"
              >
                Exit Race
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Game Over / Crash Summary Modal */}
      {screen === 'gameover' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/70 pointer-events-auto">
          <div className="w-full max-w-md bg-[#0d1016] border border-white/14 rounded-md p-5 space-y-4 panel-scroll max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">Race Finished</h2>
                <div className="text-xs text-slate-400">
                  {isNewHighScore ? 'New High Score Set' : `Best Score: ${highScore.toLocaleString()}`}
                </div>
              </div>
              {isNewHighScore && <Trophy className="w-6 h-6 text-amber-400" />}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-white/5 border border-white/8 rounded p-3">
                <div className="text-xs text-slate-400">Final Score</div>
                <div className="font-display text-xl font-bold text-white tabular-nums mt-0.5">
                  {telemetry.score.toLocaleString()}
                </div>
              </div>
              <div className="bg-white/5 border border-white/8 rounded p-3">
                <div className="text-xs text-slate-400">Distance</div>
                <div className="font-display text-xl font-bold text-white tabular-nums mt-0.5">
                  {formatDistance(telemetry.distanceMeters)}
                </div>
              </div>
              <div className="bg-white/5 border border-white/8 rounded p-3">
                <div className="text-xs text-slate-400">Overtakes</div>
                <div className="font-display text-lg font-bold text-slate-100 tabular-nums mt-0.5">
                  {telemetry.overtakes}{' '}
                  <span className="text-xs text-amber-400 font-medium">
                    ({telemetry.closeOvertakes} close)
                  </span>
                </div>
              </div>
              <div className="bg-white/5 border border-white/8 rounded p-3">
                <div className="text-xs text-slate-400">Coins Earned</div>
                <div className="font-display text-xl font-bold text-amber-400 tabular-nums mt-0.5">
                  +{telemetry.coinsEarned.toLocaleString()}
                </div>
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={onRestart}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm rounded cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Race Again</span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onOpenGarageFromGameOver}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 bg-white/10 hover:bg-white/15 text-white text-sm font-medium rounded border border-white/10 cursor-pointer whitespace-nowrap"
                >
                  <Wrench className="w-4 h-4" />
                  <span>Garage</span>
                </button>
                <button
                  type="button"
                  onClick={onConfirmExitToMenu}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 bg-white/10 hover:bg-white/15 text-white text-sm font-medium rounded border border-white/10 cursor-pointer whitespace-nowrap"
                >
                  <Home className="w-4 h-4" />
                  <span>Main Menu</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
