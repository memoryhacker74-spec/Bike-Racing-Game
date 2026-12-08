import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/SoundEngine';
import {
  BikeSelectPanel,
  GaragePanel,
  MainMenu,
  RoadSelectPanel,
  SettingsPanel,
} from './components/MenuPanels';
import { RaceOverlay } from './components/RaceOverlay';
import { BIKES, getUpgradeCost, MAX_UPGRADE_LEVEL } from './data/catalog';
import { HighwayEngine } from './three/HighwayEngine';
import {
  BikeSpec,
  GameSettings,
  InputState,
  RaceTelemetry,
  RoadId,
  SaveData,
  ScreenState,
} from './types/game';
import { loadSaveData, persistSaveData } from './utils/storage';

const INITIAL_TELEMETRY: RaceTelemetry = {
  score: 0,
  distanceMeters: 0,
  speedKmh: 0,
  coinsEarned: 0,
  overtakes: 0,
  closeOvertakes: 0,
  isBraking: false,
  isNearMissFlash: false,
  nearMissText: '',
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<HighwayEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const [screen, setScreen] = useState<ScreenState>('menu');
  const [previousScreen, setPreviousScreen] = useState<ScreenState>('menu');
  const [viewingBikeId, setViewingBikeId] = useState<string>(() => loadSaveData().selectedBikeId);
  const [telemetry, setTelemetry] = useState<RaceTelemetry>(INITIAL_TELEMETRY);
  const [isNewHighScore, setIsNewHighScore] = useState(false);
  const [confirmExitOpen, setConfirmExitOpen] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [tiltStatusMessage, setTiltStatusMessage] = useState<string | null>(null);

  const screenRef = useRef<ScreenState>(screen);
  screenRef.current = screen;
  const saveRef = useRef<SaveData>(save);
  saveRef.current = save;

  // Persist save changes to localStorage
  useEffect(() => {
    persistSaveData(save);
    soundEngine.setEnabled(save.settings.audioEnabled);
    engineRef.current?.applyGraphicsQuality(save.settings.graphicsQuality);
    engineRef.current?.setTiltConfig(
      save.settings.tiltSteering,
      save.settings.tiltSensitivity
    );
  }, [save]);

  const commitRaceRewards = useCallback((finalTel: RaceTelemetry) => {
    setSave((prev) => {
      const beatHigh = finalTel.score > prev.highScore;
      setIsNewHighScore(beatHigh);
      return {
        ...prev,
        coins: prev.coins + finalTel.coinsEarned,
        highScore: Math.max(prev.highScore, finalTel.score),
        bestDistanceMeters: Math.max(prev.bestDistanceMeters, finalTel.distanceMeters),
      };
    });
  }, []);

  // Initialize Three.js Engine once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new HighwayEngine(mount, {
      onTelemetry: (tel) => {
        setTelemetry(tel);
      },
      onCrash: (finalTel) => {
        setTelemetry(finalTel);
        commitRaceRewards(finalTel);
        setScreen('gameover');
      },
      onWebGLError: (reason) => {
        setWebglError(reason);
      },
    });
    engineRef.current = engine;

    // Apply initial saved bike, road, and settings
    const initSave = saveRef.current;
    const initBike = BIKES.find((b) => b.id === initSave.selectedBikeId) || BIKES[0];
    engine.applyRoadEnvironment(initSave.selectedRoadId);
    engine.applyBike(initBike, initSave.upgrades[initBike.id] || { tyres: 1, engine: 1 });
    engine.applyGraphicsQuality(initSave.settings.graphicsQuality);
    engine.setTiltConfig(initSave.settings.tiltSteering, initSave.settings.tiltSensitivity);
    soundEngine.setEnabled(initSave.settings.audioEnabled);

    const handleResize = () => {
      engine.resize();
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
      engine.dispose();
      engineRef.current = null;
    };
  }, [commitRaceRewards]);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      soundEngine.unlock();
      const current = screenRef.current;

      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (current === 'racing') {
          e.preventDefault();
          engineRef.current?.pauseRace();
          setScreen('paused');
        } else if (current === 'paused') {
          e.preventDefault();
          if (confirmExitOpen) {
            setConfirmExitOpen(false);
          } else {
            engineRef.current?.resumeRace();
            setScreen('racing');
          }
        }
        return;
      }

      if (current !== 'racing') return;

      if (e.code === 'KeyW' || e.code === 'ArrowUp') {
        e.preventDefault();
        engineRef.current?.setInput({ accelerate: true });
      } else if (e.code === 'KeyS' || e.code === 'ArrowDown' || e.code === 'Space') {
        e.preventDefault();
        engineRef.current?.setInput({ brake: true });
      } else if ((e.code === 'ArrowLeft' || e.code === 'KeyA') && !e.repeat) {
        e.preventDefault();
        engineRef.current?.shiftLane(-1);
        engineRef.current?.setInput({ left: true });
      } else if ((e.code === 'ArrowRight' || e.code === 'KeyD') && !e.repeat) {
        e.preventDefault();
        engineRef.current?.shiftLane(1);
        engineRef.current?.setInput({ right: true });
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'KeyW' || e.code === 'ArrowUp') {
        engineRef.current?.setInput({ accelerate: false });
      } else if (e.code === 'KeyS' || e.code === 'ArrowDown' || e.code === 'Space') {
        engineRef.current?.setInput({ brake: false });
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        engineRef.current?.setInput({ left: false });
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        engineRef.current?.setInput({ right: false });
      }
    };

    const onBlur = () => {
      engineRef.current?.setInput({
        accelerate: false,
        brake: false,
        left: false,
        right: false,
      });
      if (screenRef.current === 'racing') {
        engineRef.current?.pauseRace();
        setScreen('paused');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [confirmExitOpen]);

  // Gyroscope tilt steering listener (portrait + landscape orientation aware)
  useEffect(() => {
    if (!save.settings.tiltSteering) {
      engineRef.current?.setInput({ tiltValue: 0 });
      return;
    }

    const onOrientation = (event: DeviceOrientationEvent) => {
      if (screenRef.current !== 'racing') return;
      const angle = window.screen.orientation?.angle ?? (window.innerWidth > window.innerHeight ? 90 : 0);
      let rawDeg = 0;

      if (angle === 90) {
        rawDeg = event.beta ?? 0;
      } else if (angle === -90 || angle === 270) {
        rawDeg = -(event.beta ?? 0);
      } else if (angle === 180) {
        rawDeg = -(event.gamma ?? 0);
      } else {
        rawDeg = event.gamma ?? 0;
      }

      // Deadzone of 3 degrees, saturate at 26 degrees
      const deadzone = 3;
      let normalized = 0;
      if (Math.abs(rawDeg) > deadzone) {
        const sign = rawDeg > 0 ? 1 : -1;
        normalized = sign * Math.min(1, (Math.abs(rawDeg) - deadzone) / 23);
      }
      engineRef.current?.setInput({ tiltValue: normalized });
    };

    window.addEventListener('deviceorientation', onOrientation);
    return () => {
      window.removeEventListener('deviceorientation', onOrientation);
      engineRef.current?.setInput({ tiltValue: 0 });
    };
  }, [save.settings.tiltSteering]);

  const handleRequestTiltPermission = async () => {
    soundEngine.playClick();
    type DeviceOrientationWithPermission = typeof DeviceOrientationEvent & {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    const devOrient = DeviceOrientationEvent as DeviceOrientationWithPermission;
    if (typeof devOrient?.requestPermission === 'function') {
      try {
        const res = await devOrient.requestPermission();
        if (res === 'granted') {
          setTiltStatusMessage(null);
          setSave((prev) => ({
            ...prev,
            settings: { ...prev.settings, tiltSteering: true },
          }));
        } else {
          setTiltStatusMessage('Motion sensor permission was denied by the browser.');
        }
      } catch {
        setTiltStatusMessage('Unable to access motion sensors on this device.');
      }
    } else if ('DeviceOrientationEvent' in window) {
      setTiltStatusMessage(null);
      setSave((prev) => ({
        ...prev,
        settings: { ...prev.settings, tiltSteering: true },
      }));
    } else {
      setTiltStatusMessage('Gyroscope sensor is not supported in this browser.');
    }
  };

  // Preview bike changes in showroom
  const handleViewBike = (bikeId: string) => {
    soundEngine.playClick();
    setViewingBikeId(bikeId);
    const spec = BIKES.find((b) => b.id === bikeId) || BIKES[0];
    engineRef.current?.applyBike(spec, save.upgrades[spec.id] || { tyres: 1, engine: 1 });
  };

  const handleUnlockBike = (bike: BikeSpec) => {
    if (save.coins < bike.unlockCost || save.unlockedBikes.includes(bike.id)) return;
    soundEngine.playCoin();
    setSave((prev) => ({
      ...prev,
      coins: prev.coins - bike.unlockCost,
      unlockedBikes: [...prev.unlockedBikes, bike.id],
      selectedBikeId: bike.id,
    }));
  };

  const handleSelectBike = (bikeId: string) => {
    soundEngine.playClick();
    setSave((prev) => ({ ...prev, selectedBikeId: bikeId }));
  };

  const handleUpgradeBike = (bikeId: string, type: 'tyres' | 'engine') => {
    const currentUpgrades = save.upgrades[bikeId] || { tyres: 1, engine: 1 };
    const currentLevel = currentUpgrades[type];
    if (currentLevel >= MAX_UPGRADE_LEVEL) return;
    const cost = getUpgradeCost(type, currentLevel);
    if (save.coins < cost) return;

    soundEngine.playCoin();
    const nextUpgrades = {
      ...currentUpgrades,
      [type]: currentLevel + 1,
    };
    setSave((prev) => ({
      ...prev,
      coins: prev.coins - cost,
      upgrades: {
        ...prev.upgrades,
        [bikeId]: nextUpgrades,
      },
    }));
  };

  const handleSelectRoad = (roadId: RoadId) => {
    soundEngine.playClick();
    setSave((prev) => ({ ...prev, selectedRoadId: roadId }));
    engineRef.current?.applyRoadEnvironment(roadId);
  };

  const startRaceNow = () => {
    soundEngine.unlock();
    soundEngine.playClick();
    const bike = BIKES.find((b) => b.id === save.selectedBikeId) || BIKES[0];
    const upgrades = save.upgrades[bike.id] || { tyres: 1, engine: 1 };
    setIsNewHighScore(false);
    setConfirmExitOpen(false);
    setTelemetry(INITIAL_TELEMETRY);
    setScreen('racing');
    engineRef.current?.startRace(bike, upgrades, save.selectedRoadId);
  };

  const handleExitToMenuConfirmed = () => {
    soundEngine.playClick();
    if (screen === 'paused') {
      commitRaceRewards(telemetry);
    }
    setConfirmExitOpen(false);
    engineRef.current?.setShowroomMode();
    const bike = BIKES.find((b) => b.id === save.selectedBikeId) || BIKES[0];
    engineRef.current?.applyBike(bike, save.upgrades[bike.id] || { tyres: 1, engine: 1 });
    setScreen('menu');
  };

  const handleTouchInput = (partial: Partial<InputState>) => {
    soundEngine.unlock();
    engineRef.current?.setInput(partial);
  };

  const handleSteerTap = (delta: -1 | 1) => {
    soundEngine.unlock();
    engineRef.current?.shiftLane(delta);
  };

  const handleUpdateSettings = (partial: Partial<GameSettings>) => {
    soundEngine.playClick();
    setSave((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...partial },
    }));
  };

  const activeBike = BIKES.find((b) => b.id === save.selectedBikeId) || BIKES[0];

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b0d11]">
      {/* Dedicated WebGL Mount Container */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* WebGL Unavailable Fallback */}
      {webglError && (
        <div className="absolute inset-0 z-50 flex items-center justify-center p-6 bg-[#0b0d11]">
          <div className="max-w-md bg-[#141820] border border-white/14 rounded-md p-6 space-y-3 text-center">
            <h1 className="font-display text-2xl font-bold text-white">Highway Bike Rush</h1>
            <p className="text-sm text-slate-300 leading-relaxed">{webglError}</p>
          </div>
        </div>
      )}

      {!webglError && screen === 'menu' && (
        <MainMenu
          save={save}
          onPlay={() => {
            soundEngine.unlock();
            soundEngine.playClick();
            setViewingBikeId(save.selectedBikeId);
            setScreen('bikes');
          }}
          onOpenGarage={() => {
            soundEngine.unlock();
            soundEngine.playClick();
            setViewingBikeId(save.selectedBikeId);
            setPreviousScreen('menu');
            setScreen('garage');
          }}
          onOpenSettings={() => {
            soundEngine.unlock();
            soundEngine.playClick();
            setPreviousScreen('menu');
            setScreen('settings');
          }}
          onExit={() => {
            soundEngine.playClick();
            setScreen('exited');
          }}
        />
      )}

      {!webglError && screen === 'bikes' && (
        <BikeSelectPanel
          save={save}
          viewingBikeId={viewingBikeId}
          onViewBike={handleViewBike}
          onUnlockBike={handleUnlockBike}
          onSelectBike={handleSelectBike}
          onOpenGarage={(id) => {
            soundEngine.playClick();
            setViewingBikeId(id);
            setPreviousScreen('bikes');
            setScreen('garage');
          }}
          onContinueToRoads={() => {
            soundEngine.playClick();
            setScreen('roads');
          }}
          onBack={() => {
            soundEngine.playClick();
            const bike = BIKES.find((b) => b.id === save.selectedBikeId) || BIKES[0];
            engineRef.current?.applyBike(bike, save.upgrades[bike.id] || { tyres: 1, engine: 1 });
            setScreen('menu');
          }}
        />
      )}

      {!webglError && screen === 'garage' && (
        <GaragePanel
          save={save}
          bikeId={
            save.unlockedBikes.includes(viewingBikeId)
              ? viewingBikeId
              : save.selectedBikeId
          }
          onChangeBike={(id) => {
            handleViewBike(id);
            handleSelectBike(id);
          }}
          onUpgrade={handleUpgradeBike}
          onBack={() => {
            soundEngine.playClick();
            if (previousScreen !== 'bikes') {
              const bike = BIKES.find((b) => b.id === save.selectedBikeId) || BIKES[0];
              engineRef.current?.applyBike(bike, save.upgrades[bike.id] || { tyres: 1, engine: 1 });
            }
            setScreen(previousScreen === 'bikes' ? 'bikes' : 'menu');
          }}
        />
      )}

      {!webglError && screen === 'roads' && (
        <RoadSelectPanel
          selectedRoadId={save.selectedRoadId}
          selectedBikeName={activeBike.name}
          onSelectRoad={handleSelectRoad}
          onStartRace={startRaceNow}
          onBack={() => {
            soundEngine.playClick();
            setViewingBikeId(save.selectedBikeId);
            setScreen('bikes');
          }}
        />
      )}

      {!webglError && screen === 'settings' && (
        <SettingsPanel
          settings={save.settings}
          tiltStatusMessage={tiltStatusMessage}
          onUpdateSettings={handleUpdateSettings}
          onRequestTiltPermission={handleRequestTiltPermission}
          onBack={() => {
            soundEngine.playClick();
            setScreen(previousScreen === 'paused' ? 'paused' : 'menu');
          }}
        />
      )}

      {!webglError &&
        (screen === 'racing' || screen === 'paused' || screen === 'gameover') && (
          <RaceOverlay
            screen={screen}
            telemetry={telemetry}
            settings={save.settings}
            highScore={save.highScore}
            isNewHighScore={isNewHighScore}
            confirmExitOpen={confirmExitOpen}
            onPause={() => {
              soundEngine.playClick();
              engineRef.current?.pauseRace();
              setScreen('paused');
            }}
            onResume={() => {
              soundEngine.playClick();
              engineRef.current?.resumeRace();
              setScreen('racing');
            }}
            onRestart={startRaceNow}
            onOpenSettings={() => {
              soundEngine.playClick();
              setPreviousScreen('paused');
              setScreen('settings');
            }}
            onRequestExitToMenu={() => {
              soundEngine.playClick();
              setConfirmExitOpen(true);
            }}
            onConfirmExitToMenu={handleExitToMenuConfirmed}
            onCancelExitToMenu={() => {
              soundEngine.playClick();
              setConfirmExitOpen(false);
            }}
            onOpenGarageFromGameOver={() => {
              soundEngine.playClick();
              engineRef.current?.setShowroomMode();
              setViewingBikeId(save.selectedBikeId);
              setPreviousScreen('menu');
              setScreen('garage');
            }}
            onTouchInput={handleTouchInput}
            onSteerTap={handleSteerTap}
          />
        )}

      {!webglError && screen === 'exited' && (
        <div className="absolute inset-0 z-40 flex items-center justify-center p-4 bg-[#0b0d11]/95">
          <div className="w-full max-w-sm bg-[#12161f] border border-white/14 rounded-md p-6 text-center space-y-4">
            <h2 className="font-display text-2xl font-bold text-white">Session Ended</h2>
            <p className="text-sm text-slate-300">
              Your coins, upgrades, unlocked motorcycles, and high score are saved locally.
            </p>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setScreen('menu');
              }}
              className="w-full py-2.5 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm rounded cursor-pointer"
            >
              Return to Main Menu
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
