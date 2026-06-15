import {
  Activity,
  ArrowLeft,
  ArrowRight,
  AudioLines,
  BadgeCheck,
  BarChart3,
  Check,
  ChevronRight,
  CircleUserRound,
  Crosshair,
  Dumbbell,
  Gamepad2,
  Gauge,
  LockKeyhole,
  Medal,
  MonitorCog,
  Settings,
  ShieldCheck,
  Shirt,
  Sparkles,
  Swords,
  Target,
  Trophy,
  Volume2,
  VolumeX,
  Wifi,
  Zap,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import type { MatchConfig, Quality } from "./game/types";
import { KeybindingsPanel } from "./settings/KeybindingsPanel";
import {
  loadPlayerSettings,
  savePlayerSettings,
  touchPlayerSettings,
} from "./settings/playerSettings";
import type {
  AimAssistMode,
  PlayerSettingsProfile,
} from "./settings/playerSettings";

const GameView = lazy(async () => {
  const module = await import("./game/GameView");
  return { default: module.GameView };
});

type View = "home" | "play" | "career" | "locker" | "settings";
type SettingsTab = "general" | "display" | "audio" | "controls";
type Icon = LucideIcon;

const navigation: Array<{ id: View; label: string; icon: Icon }> = [
  { id: "home", label: "Home", icon: Crosshair },
  { id: "play", label: "Play", icon: Swords },
  { id: "career", label: "Career", icon: Trophy },
  { id: "locker", label: "Locker", icon: Shirt },
  { id: "settings", label: "Settings", icon: Settings },
];

const rackets = [
  { id: "velocity", name: "Velocity 01", trait: "Fast handling", power: 72, control: 91, color: "#ddff4f" },
  { id: "hammer", name: "Apex Hammer", trait: "Heavy smash", power: 94, control: 68, color: "#ff9f43" },
  { id: "vector", name: "Vector Pro", trait: "Balanced", power: 84, control: 84, color: "#63e6ff" },
];

function loadStored<T>(key: string, fallback: T): T {
  try {
    const stored = window.localStorage.getItem(key);
    return stored ? (JSON.parse(stored) as T) : fallback;
  } catch {
    return fallback;
  }
}

function App() {
  const [view, setView] = useState<View>("home");
  const [settings, setSettings] = useState<PlayerSettingsProfile>(loadPlayerSettings);
  const [equippedRacket, setEquippedRacket] = useState(() =>
    loadStored("shuttle-racket", "velocity"),
  );
  const [match, setMatch] = useState<MatchConfig>(() =>
    loadStored("shuttle-match", {
      mode: "Exhibition",
      difficulty: "Pro",
      format: "Best of 3",
    }),
  );
  const [activeMatch, setActiveMatch] = useState<MatchConfig | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [setupOpen, setSetupOpen] = useState(false);
  const [navIndex, setNavIndex] = useState(0);
  const noticeTimer = useRef<number | null>(null);

  const soundEnabled = settings.audio.menuSounds && settings.audio.masterVolume > 0;
  const motionClass = settings.accessibility.reduceMotion ? "reduce-motion" : "";

  useEffect(() => {
    savePlayerSettings(settings);
  }, [settings]);

  useEffect(() => {
    window.localStorage.setItem("shuttle-racket", JSON.stringify(equippedRacket));
  }, [equippedRacket]);

  useEffect(() => {
    window.localStorage.setItem("shuttle-match", JSON.stringify(match));
  }, [match]);

  useEffect(() => {
    const handleKeyboard = (event: KeyboardEvent) => {
      if (activeMatch) return;
      const tagName = (event.target as HTMLElement).tagName;
      if (tagName === "INPUT" || tagName === "BUTTON") return;

      if (event.key === "ArrowDown") {
        event.preventDefault();
        setNavIndex((current) => (current + 1) % navigation.length);
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setNavIndex((current) => (current - 1 + navigation.length) % navigation.length);
      }
      if (event.key === "Enter") {
        setView(navigation[navIndex].id);
      }
      if (event.key === "Escape") {
        setSetupOpen(false);
        setView("home");
      }
    };

    window.addEventListener("keydown", handleKeyboard);
    return () => window.removeEventListener("keydown", handleKeyboard);
  }, [activeMatch, navIndex]);

  const playSound = (frequency = 220) => {
    if (!soundEnabled) return;
    const AudioContextClass =
      window.AudioContext ??
      (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;

    const context = new AudioContextClass();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(frequency, context.currentTime);
    gain.gain.setValueAtTime(0.035 * (settings.audio.masterVolume / 100), context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.08);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.08);
    oscillator.addEventListener("ended", () => void context.close());
  };

  const showNotice = (message: string) => {
    setNotice(message);
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 2400);
  };

  const navigate = (nextView: View, index?: number) => {
    setView(nextView);
    setSetupOpen(false);
    if (typeof index === "number") setNavIndex(index);
    playSound(nextView === "play" ? 330 : 240);
  };

  if (activeMatch) {
    const selectedRacket = rackets.find((racket) => racket.id === equippedRacket) ?? rackets[0];
    return (
      <Suspense fallback={<GameModuleLoader />}>
        <GameView
          match={activeMatch}
          quality={settings.video.quality}
          racketColor={selectedRacket.color}
          controls={settings.controls}
          audioVolume={settings.audio.masterVolume}
          onExit={() => {
            setActiveMatch(null);
            setView("play");
          }}
        />
      </Suspense>
    );
  }

  return (
    <main className={`game-shell ${motionClass}`}>
      <div className="arena-backdrop" aria-hidden="true" />
      <div className="atmosphere" aria-hidden="true">
        <span className="light-sweep" />
        <span className="grain" />
        <span className="vignette" />
      </div>

      <header className="topbar">
        <button className="brand" onClick={() => navigate("home", 0)} aria-label="Go home">
          <span className="brand-mark">
            <i />
            <i />
            <i />
          </span>
          <span>
            <strong>SHUTTLE</strong>
            <small>PROJECT // 01</small>
          </span>
        </button>

        <div className="topbar-status">
          <span className="live-status"><Wifi size={15} /> ONLINE</span>
          <span className="season-label">PRE-SEASON</span>
          <button className="profile-pill" onClick={() => navigate("career", 2)}>
            <span className="level-badge">07</span>
            <span className="profile-copy">
              <strong>PLAYER ONE</strong>
              <small>1,840 / 2,500 XP</small>
            </span>
            <CircleUserRound size={20} />
          </button>
        </div>
      </header>

      <aside className="rail" aria-label="Main navigation">
        <span className="rail-line" />
        {navigation.map((item, index) => {
          const NavIcon = item.icon;
          const selected = view === item.id;
          return (
            <button
              key={item.id}
              className={`rail-item ${selected ? "selected" : ""} ${navIndex === index ? "keyboard-focus" : ""}`}
              onClick={() => navigate(item.id, index)}
              onMouseEnter={() => {
                setNavIndex(index);
                playSound(180 + index * 20);
              }}
              aria-current={selected ? "page" : undefined}
            >
              <NavIcon size={22} strokeWidth={1.8} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </aside>

      <section className="content-stage" key={view}>
        {view === "home" && (
          <HomeScreen onPlay={() => navigate("play", 1)} onOpenSetup={() => setSetupOpen(true)} />
        )}
        {view === "play" && (
          <PlayScreen
            match={match}
            setMatch={setMatch}
            onConfigure={() => setSetupOpen(true)}
          />
        )}
        {view === "career" && <CareerScreen />}
        {view === "locker" && (
          <LockerScreen
            equipped={equippedRacket}
            onEquip={(id) => {
              setEquippedRacket(id);
              playSound(420);
              showNotice(`${rackets.find((racket) => racket.id === id)?.name} equipped`);
            }}
          />
        )}
        {view === "settings" && <SettingsScreen settings={settings} setSettings={setSettings} />}
      </section>

      <footer className="footer-bar">
        <div className="control-hints">
          <span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span>
          <span><kbd>ENTER</kbd> Select</span>
          <span><kbd>ESC</kbd> Back</span>
        </div>
        <div className="build-info">
          <Activity size={15} />
          <span>BUILD 0.1.0</span>
          <i />
          <span>38 MS</span>
        </div>
      </footer>

      {setupOpen && (
        <MatchSetup
          match={match}
          setMatch={setMatch}
          onClose={() => setSetupOpen(false)}
          onConfirm={() => {
            setSetupOpen(false);
            setActiveMatch({ ...match });
            playSound(520);
          }}
        />
      )}

      {notice && (
        <div className="toast" role="status">
          <BadgeCheck size={18} />
          <span>{notice}</span>
        </div>
      )}
    </main>
  );
}

function GameModuleLoader() {
  return (
    <main className="game-module-loader">
      <span className="loading-mark"><i /><i /><i /></span>
      <small>LOADING 3D ENGINE</small>
      <div className="loading-track"><i /></div>
    </main>
  );
}

function HomeScreen({
  onPlay,
  onOpenSetup,
}: {
  onPlay: () => void;
  onOpenSetup: () => void;
}) {
  return (
    <div className="home-screen screen-enter">
      <div className="eyebrow"><span /> FIRST-PERSON BADMINTON</div>
      <h1>
        OWN THE
        <br />
        <em>RALLY.</em>
      </h1>
      <p className="hero-copy">
        Read the flight. Take the space. Hit with intent.
        <br />
        Every point begins from behind your own eyes.
      </p>
      <div className="hero-actions">
        <button className="primary-action" onClick={onOpenSetup}>
          <span className="action-index">01</span>
          <span>
            <small>JUMP BACK IN</small>
            QUICK MATCH
          </span>
          <ArrowRight size={21} />
        </button>
        <button className="text-action" onClick={onPlay}>
          Browse game modes <ChevronRight size={16} />
        </button>
      </div>

      <article className="event-card">
        <div className="event-topline">
          <span>LIVE EVENT</span>
          <strong>03D : 18H</strong>
        </div>
        <div className="event-body">
          <span className="event-number">01</span>
          <div>
            <small>WEEKLY TRIAL</small>
            <h2>THE PRESSURE TEST</h2>
            <p>Win 3 rallies without conceding the front court.</p>
          </div>
        </div>
        <div className="event-progress"><i /></div>
        <div className="event-footer">
          <span>1 / 3 RALLIES</span>
          <span>+750 XP</span>
        </div>
      </article>
    </div>
  );
}

function PlayScreen({
  match,
  setMatch,
  onConfigure,
}: {
  match: MatchConfig;
  setMatch: (match: MatchConfig) => void;
  onConfigure: () => void;
}) {
  const modes: Array<{
    name: MatchConfig["mode"];
    kicker: string;
    description: string;
    icon: Icon;
    status?: string;
  }> = [
    { name: "Exhibition", kicker: "PLAY NOW", description: "A configurable match against the local AI.", icon: Swords },
    { name: "Training", kicker: "BUILD YOUR GAME", description: "Drills for timing, movement and shot placement.", icon: Target },
    { name: "Challenge", kicker: "BEAT THE CLOCK", description: "Short scenarios with score and time targets.", icon: Zap },
  ];

  return (
    <div className="panel-screen screen-enter">
      <div className="panel-heading">
        <div>
          <div className="eyebrow"><span /> SELECT ACTIVITY</div>
          <h1>PLAY</h1>
        </div>
        <span className="panel-count">01 / 03</span>
      </div>

      <div className="mode-grid">
        {modes.map((mode, index) => {
          const ModeIcon = mode.icon;
          const selected = match.mode === mode.name;
          return (
            <button
              key={mode.name}
              className={`mode-card ${selected ? "selected" : ""}`}
              onClick={() => setMatch({ ...match, mode: mode.name })}
            >
              <div className="mode-card-top">
                <span>0{index + 1}</span>
                <ModeIcon size={24} />
              </div>
              <div className="mode-icon-field"><ModeIcon size={44} strokeWidth={1.2} /></div>
              <small>{mode.kicker}</small>
              <h2>{mode.name}</h2>
              <p>{mode.description}</p>
              <span className="mode-select">
                {selected ? <><Check size={15} /> Selected</> : <>Select <ArrowRight size={15} /></>}
              </span>
            </button>
          );
        })}
      </div>

      <div className="selection-bar">
        <div>
          <small>CURRENT SETUP</small>
          <strong>{match.mode} // {match.difficulty} // {match.format}</strong>
        </div>
        <button className="primary-action compact" onClick={onConfigure}>
          Configure match <ArrowRight size={18} />
        </button>
      </div>
    </div>
  );
}

function CareerScreen() {
  return (
    <div className="panel-screen screen-enter">
      <div className="panel-heading">
        <div>
          <div className="eyebrow"><span /> PLAYER JOURNEY</div>
          <h1>CAREER</h1>
        </div>
        <span className="rank-chip"><Medal size={16} /> ROOKIE II</span>
      </div>

      <div className="career-layout">
        <article className="profile-card">
          <div className="profile-portrait"><span>07</span></div>
          <div className="profile-details">
            <small>ACTIVE ATHLETE</small>
            <h2>PLAYER ONE</h2>
            <p>Right-handed // Attacking style</p>
            <div className="xp-label"><span>LEVEL PROGRESS</span><strong>74%</strong></div>
            <div className="xp-track"><i /></div>
          </div>
        </article>

        <div className="stats-grid">
          <StatCard icon={Trophy} value="12" label="Wins" detail="12 - 4 record" />
          <StatCard icon={Gauge} value="287" label="Fastest smash" detail="km/h" />
          <StatCard icon={Target} value="68%" label="Shot accuracy" detail="+4% this week" />
          <StatCard icon={BarChart3} value="1,240" label="World points" detail="Top 42%" />
        </div>

        <article className="objective-card">
          <div>
            <small>NEXT MILESTONE</small>
            <h3>Break Into The Regional Circuit</h3>
            <p>Complete placement matches and reach Athlete Level 10.</p>
          </div>
          <div className="objective-ring"><strong>2</strong><span>/ 5</span></div>
        </article>
      </div>
    </div>
  );
}

function StatCard({ icon: StatIcon, value, label, detail }: { icon: Icon; value: string; label: string; detail: string }) {
  return (
    <article className="stat-card">
      <StatIcon size={19} />
      <strong>{value}</strong>
      <span>{label}</span>
      <small>{detail}</small>
    </article>
  );
}

function LockerScreen({ equipped, onEquip }: { equipped: string; onEquip: (id: string) => void }) {
  const selectedRacket = useMemo(
    () => rackets.find((racket) => racket.id === equipped) ?? rackets[0],
    [equipped],
  );

  return (
    <div className="panel-screen screen-enter">
      <div className="panel-heading">
        <div>
          <div className="eyebrow"><span /> EQUIPMENT LOADOUT</div>
          <h1>LOCKER</h1>
        </div>
        <span className="panel-count">3 ITEMS</span>
      </div>

      <div className="locker-layout">
        <div className="equipment-preview">
          <div className="racket-visual" style={{ "--racket-color": selectedRacket.color } as CSSProperties}>
            <span className="racket-head" />
            <span className="racket-shaft" />
            <span className="racket-grip" />
          </div>
          <div className="equipment-name">
            <small>EQUIPPED // PRIMARY</small>
            <h2>{selectedRacket.name}</h2>
            <span>{selectedRacket.trait}</span>
          </div>
          <div className="equipment-stats">
            <StatBar label="Power" value={selectedRacket.power} />
            <StatBar label="Control" value={selectedRacket.control} />
          </div>
        </div>

        <div className="inventory-list">
          {rackets.map((racket, index) => (
            <button
              key={racket.id}
              className={`inventory-item ${equipped === racket.id ? "equipped" : ""}`}
              onClick={() => onEquip(racket.id)}
            >
              <span className="inventory-index">0{index + 1}</span>
              <span className="inventory-color" style={{ backgroundColor: racket.color }} />
              <span>
                <strong>{racket.name}</strong>
                <small>{racket.trait}</small>
              </span>
              <span className="equip-status">
                {equipped === racket.id ? <><Check size={14} /> Equipped</> : "Equip"}
              </span>
            </button>
          ))}
          <div className="locked-item">
            <LockKeyhole size={17} />
            <span><strong>Carbon Series</strong><small>Reach Athlete Level 12</small></span>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="stat-bar">
      <span>{label}</span>
      <i><b style={{ width: `${value}%` }} /></i>
      <strong>{value}</strong>
    </div>
  );
}

function SettingsScreen({
  settings,
  setSettings,
}: {
  settings: PlayerSettingsProfile;
  setSettings: (value: PlayerSettingsProfile) => void;
}) {
  const [activeTab, setActiveTab] = useState<SettingsTab>("general");
  const commit = (next: Omit<PlayerSettingsProfile, "updatedAt"> & { updatedAt?: string }) => {
    setSettings(touchPlayerSettings(next));
  };
  const tabs: Array<{ id: SettingsTab; label: string; icon: Icon }> = [
    { id: "general", label: "General", icon: Settings },
    { id: "display", label: "Display", icon: MonitorCog },
    { id: "audio", label: "Audio", icon: AudioLines },
    { id: "controls", label: "Controls", icon: Gamepad2 },
  ];

  return (
    <div className="panel-screen settings-panel-screen screen-enter">
      <div className="panel-heading">
        <div>
          <div className="eyebrow"><span /> SYSTEM PREFERENCES</div>
          <h1>SETTINGS</h1>
        </div>
        <span className="saved-label"><ShieldCheck size={15} /> AUTO-SAVED</span>
      </div>

      <div className="settings-tabs" role="tablist" aria-label="Settings sections">
        {tabs.map(({ id, label, icon: TabIcon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            className={activeTab === id ? "active" : ""}
            onClick={() => setActiveTab(id)}
          >
            <TabIcon size={17} />
            {label}
          </button>
        ))}
      </div>

      <div className="settings-tab-content" role="tabpanel">
        {activeTab === "general" && (
          <section className="settings-group settings-single-group">
            <div className="settings-title">
              <Target size={23} />
              <div>
                <strong>Game settings</strong>
                <small>Assistance and gameplay preferences</small>
              </div>
            </div>
            <div className="setting-row aim-assist-row">
              <span>
                <strong>Aim assistance</strong>
                <small>Guides the racket toward reachable incoming shuttles</small>
              </span>
              <div className="segmented-control">
                {(["Off", "Light", "Standard"] as AimAssistMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={settings.controls.aimAssist === mode ? "active" : ""}
                    onClick={() =>
                      commit({
                        ...settings,
                        controls: { ...settings.controls, aimAssist: mode },
                      })
                    }
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
            <label className="setting-row mouse-sensitivity-row">
              <span>
                <strong>Mouse sensitivity</strong>
                <small>First-person camera speed</small>
              </span>
              <div className="range-control">
                <input
                  aria-label="Mouse sensitivity"
                  type="range"
                  min="0.2"
                  max="1.5"
                  step="0.05"
                  value={settings.controls.mouseSensitivity}
                  onChange={(event) =>
                    commit({
                      ...settings,
                      controls: {
                        ...settings.controls,
                        mouseSensitivity: Number(event.target.value),
                      },
                    })
                  }
                />
                <strong>{settings.controls.mouseSensitivity.toFixed(2)}</strong>
              </div>
            </label>
          </section>
        )}

        {activeTab === "display" && (
          <section className="settings-group settings-single-group">
            <div className="settings-title">
              <MonitorCog size={23} />
              <div><strong>Display</strong><small>Rendering and interface behavior</small></div>
            </div>
            <div className="setting-row">
              <span><strong>Quality preset</strong><small>Applied when the 3D court loads</small></span>
              <div className="segmented-control">
                {(["Performance", "Balanced", "Quality"] as Quality[]).map((quality) => (
                  <button
                    key={quality}
                    className={settings.video.quality === quality ? "active" : ""}
                    onClick={() => commit({ ...settings, video: { ...settings.video, quality } })}
                  >
                    {quality}
                  </button>
                ))}
              </div>
            </div>
            <SettingToggle
              label="Reduce motion"
              description="Minimizes menu sweeps and transitions"
              active={settings.accessibility.reduceMotion}
              onChange={() =>
                commit({
                  ...settings,
                  accessibility: {
                    ...settings.accessibility,
                    reduceMotion: !settings.accessibility.reduceMotion,
                  },
                })
              }
              icon={Sparkles}
            />
          </section>
        )}

        {activeTab === "audio" && (
          <section className="settings-group settings-single-group">
            <div className="settings-title">
              <AudioLines size={23} />
              <div><strong>Audio</strong><small>Mix and interface feedback</small></div>
            </div>
            <label className="setting-row">
              <span><strong>Master volume</strong><small>Overall output level</small></span>
              <div className="range-control">
                <input
                  aria-label="Master volume"
                  type="range"
                  min="0"
                  max="100"
                  value={settings.audio.masterVolume}
                  onChange={(event) =>
                    commit({
                      ...settings,
                      audio: { ...settings.audio, masterVolume: Number(event.target.value) },
                    })
                  }
                />
                <strong>{settings.audio.masterVolume}</strong>
              </div>
            </label>
            <SettingToggle
              label="Menu sounds"
              description="Navigation and confirmation feedback"
              active={settings.audio.menuSounds}
              onChange={() =>
                commit({
                  ...settings,
                  audio: { ...settings.audio, menuSounds: !settings.audio.menuSounds },
                })
              }
              icon={settings.audio.menuSounds ? Volume2 : VolumeX}
            />
          </section>
        )}

        {activeTab === "controls" && (
          <KeybindingsPanel
            controls={settings.controls}
            onChange={(controls) => commit({ ...settings, controls })}
          />
        )}
      </div>
    </div>
  );
}

function SettingToggle({
  label,
  description,
  active,
  onChange,
  icon: ToggleIcon,
}: {
  label: string;
  description: string;
  active: boolean;
  onChange: () => void;
  icon: Icon;
}) {
  return (
    <button className="setting-row toggle-row" onClick={onChange}>
      <span><strong>{label}</strong><small>{description}</small></span>
      <span className={`toggle ${active ? "active" : ""}`}>
        <ToggleIcon size={13} />
        <i />
      </span>
    </button>
  );
}

function MatchSetup({
  match,
  setMatch,
  onClose,
  onConfirm,
}: {
  match: MatchConfig;
  setMatch: (match: MatchConfig) => void;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="modal-layer" role="dialog" aria-modal="true" aria-labelledby="match-setup-title">
      <button className="modal-scrim" onClick={onClose} aria-label="Close match setup" />
      <section className="setup-panel">
        <div className="setup-header">
          <button onClick={onClose}><ArrowLeft size={18} /> Back</button>
          <span>LOCAL // SOLO</span>
        </div>
        <div className="setup-title">
          <small>MATCH CONFIGURATION</small>
          <h2 id="match-setup-title">{match.mode}</h2>
          <p>Set the competitive conditions before entering the court.</p>
        </div>

        <OptionGroup
          label="Opponent"
          value={match.difficulty}
          options={["Rookie", "Pro", "Elite"]}
          onChange={(difficulty) => setMatch({ ...match, difficulty: difficulty as MatchConfig["difficulty"] })}
        />
        <OptionGroup
          label="Match format"
          value={match.format}
          options={["1 Game", "Best of 3"]}
          onChange={(format) => setMatch({ ...match, format: format as MatchConfig["format"] })}
        />

        <div className="court-summary">
          <div className="court-diagram"><span /><i /><b /></div>
          <div>
            <small>VENUE</small>
            <strong>Foundry Arena</strong>
            <span>Indoor // Standard drift</span>
          </div>
          <Dumbbell size={21} />
        </div>

        <button className="confirm-button" onClick={onConfirm}>
          Enter Foundry Arena
          <ArrowRight size={20} />
        </button>
        <p className="setup-note">Your selected difficulty, format, racket, and graphics preset will be loaded.</p>
      </section>
    </div>
  );
}

function OptionGroup({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="option-group">
      <label>{label}</label>
      <div>
        {options.map((option) => (
          <button key={option} className={option === value ? "active" : ""} onClick={() => onChange(option)}>
            {option}
            {option === value && <Check size={14} />}
          </button>
        ))}
      </div>
    </div>
  );
}

export default App;
