import * as THREE from "three";
import { PointerLockControls } from "three/addons/controls/PointerLockControls.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { COURT, createCourtScene } from "./createCourt";
import { createFirstPersonRacket } from "./createRacket";
import { createOpponentPlayer } from "./createOpponent";
import { createShuttlecock } from "./createShuttlecock";
import type { MatchConfig, Quality } from "./types";
import {
  bindingIsPressed,
  bindingMatchesCode,
  mouseButtonCode,
} from "../settings/playerSettings";
import type { ControlsSettings } from "../settings/playerSettings";
import {
  SHUTTLE_PHYSICS,
  createShuttleState,
  holdShuttle,
  launchShuttle,
  predictShuttlePosition,
  predictTimeToZ,
  resetShuttle,
  shuttleSpeed,
  stepShuttle,
  sweptSphereContact,
} from "../simulation/shuttlecock";
import type {
  ContactQuality,
  ShuttleEvent,
  Vec3,
} from "../simulation/shuttlecock";
import {
  DEFAULT_STROKE_INTENT,
  resolveStrokeGesture,
} from "../simulation/strokeGesture";
import type { StrokeIntent } from "../simulation/strokeGesture";
import { StrokeSwipeTracker } from "../simulation/strokeSwipe";
import {
  jumpShotSpeedMultiplier,
  resolveReturnVelocity,
  resolveServeVelocity,
  resolveStrokeSpin,
} from "../simulation/strokeShot";
import {
  createServeStrokeSelection,
  selectStroke,
  swingDurationForStroke,
} from "../simulation/strokeProfiles";
import type {
  StrokeSelection,
  StrokeType,
} from "../simulation/strokeProfiles";
import {
  beginStrokeRecovery,
  createStrokeRecoveryState,
  resetStrokeRecovery,
  stepStrokeRecovery,
  strokeRecoveryMovementMultiplier,
  strokeRecoveryProgress,
} from "../simulation/strokeRecovery";
import { evaluateRacketReach } from "../simulation/racketReach";
import {
  contactRadiusForStroke,
  resolveContactAssistance,
  resolvePlacementAssistance,
} from "../simulation/strokeAssistance";
import {
  createPlayerJumpState,
  resetPlayerJump,
  startPlayerJump,
  stepPlayerJump,
} from "../simulation/playerJump";
import {
  evaluateStrokePose,
} from "./strokePresentation";
import type { GameTelemetry } from "./gameTelemetry";
import { createTrainingFeed } from "./trainingFeeds";
import { GameAudio } from "./GameAudio";
import { createLandingHeatMarker } from "./landingHeatmap";
import {
  OPPONENT_DIFFICULTY,
  chooseOpponentShot,
  predictOpponentIntercept,
  stepOpponentMovement,
} from "../simulation/aiOpponent";
import type {
  OpponentIntercept,
  OpponentPhase,
  OpponentShotDecision,
} from "../simulation/aiOpponent";
import {
  awardRallyPoint,
  createMatchState,
  prepareNextRally,
  resolveRallyWinner,
  serviceCourtSide,
} from "../simulation/matchRules";
import type {
  MatchState,
  RallySide,
} from "../simulation/matchRules";

export type { GameTelemetry } from "./gameTelemetry";

export type GameSceneStatus =
  | "ready"
  | "playing"
  | "cursor-free"
  | "paused"
  | "unsupported"
  | "error";

type SceneOptions = {
  container: HTMLElement;
  match: MatchConfig;
  quality: Quality;
  racketColor: string;
  controls: ControlsSettings;
  audioVolume: number;
  onStatusChange: (status: GameSceneStatus) => void;
  onFpsChange: (fps: number) => void;
  onTelemetryChange: (telemetry: GameTelemetry) => void;
};

const FIXED_STEP = 1 / 120;
const PLAYER_EYE_HEIGHT = 1.68;
const START_POSITION = new THREE.Vector3(0, PLAYER_EYE_HEIGHT, 5.15);
const SERVE_CONTACT_PROGRESS = 0.49;
const RACKET_CONTACT_RADIUS = 0.155;
const AUTO_RESET_DELAY = 1.8;

const qualitySettings: Record<
  Quality,
  { pixelRatio: number; shadows: boolean; shadowMapSize: number; antialias: boolean }
> = {
  Performance: { pixelRatio: 1, shadows: false, shadowMapSize: 512, antialias: false },
  Balanced: { pixelRatio: 1.5, shadows: true, shadowMapSize: 1024, antialias: true },
  Quality: { pixelRatio: 2, shadows: true, shadowMapSize: 2048, antialias: true },
};

export class BadmintonScene {
  private readonly container: HTMLElement;
  private readonly onStatusChange: SceneOptions["onStatusChange"];
  private readonly onFpsChange: SceneOptions["onFpsChange"];
  private readonly onTelemetryChange: SceneOptions["onTelemetryChange"];
  private readonly match: MatchConfig;
  private readonly hasOpponent: boolean;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(72, 1, 0.05, 180);
  private readonly renderer: THREE.WebGLRenderer;
  private readonly controls: PointerLockControls;
  private readonly inputSettings: ControlsSettings;
  private readonly keys = new Set<string>();
  private readonly velocity = new THREE.Vector3();
  private readonly jumpState = createPlayerJumpState();
  private readonly recoveryState = createStrokeRecoveryState();
  private readonly wishDirection = new THREE.Vector3();
  private readonly forward = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly racket: THREE.Group;
  private readonly racketHeadAnchor: THREE.Object3D;
  private readonly racketTargetLocal = new THREE.Vector3();
  private readonly racketAnchorOffset = new THREE.Vector3();
  private readonly actualRacketHead = new THREE.Vector3();
  private readonly opponent: THREE.Group;
  private readonly opponentRacket: THREE.Group;
  private readonly opponentRacketHeadAnchor: THREE.Object3D;
  private readonly opponentRacketTargetLocal = new THREE.Vector3();
  private readonly opponentRacketAnchorOffset = new THREE.Vector3();
  private readonly actualOpponentRacketHead = new THREE.Vector3();
  private readonly opponentPosition = new THREE.Vector3(0, 0, -4.75);
  private readonly opponentVelocity = new THREE.Vector3();
  private readonly opponentHome = new THREE.Vector3(0, 0, -4.75);
  private readonly previousOpponentRacketHead: Vec3 = { x: 0, y: 1.35, z: -4.4 };
  private readonly currentOpponentRacketHead: Vec3 = { x: 0, y: 1.35, z: -4.4 };
  private readonly opponentTargetMarker: THREE.Mesh;
  private readonly audio: GameAudio;
  private readonly shuttle = createShuttlecock();
  private readonly shuttleState = createShuttleState({ x: 0.32, y: 1.26, z: 4.42 });
  private readonly heldPosition: Vec3 = { x: 0.32, y: 1.26, z: 4.42 };
  private readonly previousRacketHead: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly currentRacketHead: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly swingForward = new THREE.Vector3();
  private readonly swingRight = new THREE.Vector3();
  private readonly strokeForward = new THREE.Vector3(0, 0, -1);
  private readonly strokeRight = new THREE.Vector3(1, 0, 0);
  private readonly shuttleDirection = new THREE.Vector3(0, 0, 1);
  private readonly desiredShuttleQuaternion = new THREE.Quaternion();
  private readonly shuttleForwardAxis = new THREE.Vector3(0, 0, 1);
  private readonly trajectoryPoints: THREE.Vector3[] = [];
  private readonly trajectoryPositionAttribute = new THREE.BufferAttribute(
    new Float32Array(220 * 3),
    3,
  );
  private readonly trajectoryGeometry = new THREE.BufferGeometry();
  private readonly trajectoryLine: THREE.Line;
  private readonly velocityArrow = new THREE.ArrowHelper(
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(),
    1,
    0xdbff4d,
    0.18,
    0.08,
  );
  private readonly serveTarget: THREE.Mesh;
  private readonly resizeObserver: ResizeObserver;
  private environmentTexture: THREE.DataTexture | null = null;
  private animationFrame = 0;
  private accumulator = 0;
  private lastFrameTime = 0;
  private fpsFrames = 0;
  private fpsElapsed = 0;
  private movementTime = 0;
  private swingElapsed = 0;
  private swingActive = false;
  private strokeCharging = false;
  private chargeElapsed = 0;
  private readonly swipeTracker = new StrokeSwipeTracker();
  private strokeIntent: StrokeIntent = { ...DEFAULT_STROKE_INTENT };
  private activeStrokeSelection = createServeStrokeSelection();
  private preparedStrokeSelection = createServeStrokeSelection();
  private selectionCameraPitch = 0;
  private selectionAirborne = false;
  private activeSwingDuration = swingDurationForStroke(
    this.activeStrokeSelection,
    DEFAULT_STROKE_INTENT.power,
  );
  private assistActive = false;
  private assistCorrectionM = 0;
  private placementAssistActive = false;
  private serveContactResolved = false;
  private lastContactAirborne = false;
  private lastShotType: StrokeType | "serve" = "serve";
  private lastStrokeSide: StrokeSelection["side"] = "forehand";
  private selectionContactHeightM = 0;
  private selectionContactLateralM = 0;
  private trainingFeedIndex = 0;
  private trainingFeedLabel = "Overhead attack";
  private readonly landingMarkers: THREE.Mesh[] = [];
  private trajectorySampleElapsed = 0;
  private outcomeElapsed = 0;
  private telemetryElapsed = 0;
  private shuttleSpin = 0;
  private debugEnabled = false;
  private hasEnteredCourt = false;
  private temporaryCursorRelease = false;
  private matchState: MatchState = createMatchState();
  private lastHitter: RallySide | null = null;
  private pointResolved = false;
  private serveCountdown = 0;
  private opponentPhase: OpponentPhase = "home";
  private opponentIntercept: OpponentIntercept | null = null;
  private opponentInterceptRemaining: number | null = null;
  private opponentReactionRemaining = 0;
  private opponentSwingElapsed = 0;
  private opponentSwingDuration = 0.4;
  private opponentRecoveryRemaining = 0;
  private opponentRecoveryTotal = 0;
  private opponentHandledCurrentFlight = false;
  private opponentDecision: OpponentShotDecision | null = null;
  private opponentDecisionLabel: StrokeType | "serve" | null = null;
  private opponentSequence = 0;
  private opponentMovementTime = 0;
  private disposed = false;

  constructor(options: SceneOptions) {
    this.container = options.container;
    this.onStatusChange = options.onStatusChange;
    this.onFpsChange = options.onFpsChange;
    this.onTelemetryChange = options.onTelemetryChange;
    this.match = options.match;
    this.hasOpponent = options.match.mode === "Exhibition";
    this.inputSettings = options.controls;
    this.audio = new GameAudio(options.audioVolume);

    const preset = qualitySettings[options.quality];
    this.renderer = new THREE.WebGLRenderer({
      antialias: preset.antialias,
      powerPreference: "high-performance",
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, preset.pixelRatio));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = preset.shadows;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.className = "game-canvas";
    this.renderer.domElement.setAttribute("aria-label", "First-person badminton court");
    this.container.appendChild(this.renderer.domElement);

    this.camera.position.copy(START_POSITION);
    this.camera.rotation.order = "YXZ";
    this.scene.add(this.camera);

    this.controls = new PointerLockControls(this.camera, this.renderer.domElement);
    this.controls.pointerSpeed = options.controls.mouseSensitivity;
    this.controls.minPolarAngle = Math.PI * 0.18;
    this.controls.maxPolarAngle = Math.PI * 0.82;

    this.racket = createFirstPersonRacket(options.racketColor);
    this.racketHeadAnchor = this.racket.userData.headAnchor as THREE.Object3D;
    this.camera.add(this.racket);
    this.opponent = createOpponentPlayer();
    this.opponentRacket = this.opponent.userData.racket as THREE.Group;
    this.opponentRacketHeadAnchor = this.opponent.userData
      .racketHeadAnchor as THREE.Object3D;
    this.opponent.visible = this.hasOpponent;
    this.opponent.position.copy(this.opponentPosition);
    this.scene.add(this.opponent);
    this.scene.add(this.shuttle);

    this.trajectoryPositionAttribute.setUsage(THREE.DynamicDrawUsage);
    this.trajectoryGeometry.setAttribute("position", this.trajectoryPositionAttribute);
    this.trajectoryGeometry.setDrawRange(0, 0);
    this.trajectoryLine = new THREE.Line(
      this.trajectoryGeometry,
      new THREE.LineBasicMaterial({
        color: 0xdbff4d,
        transparent: true,
        opacity: 0.72,
      }),
    );
    this.trajectoryLine.frustumCulled = false;
    this.trajectoryLine.visible = false;
    this.scene.add(this.trajectoryLine);

    this.velocityArrow.visible = false;
    this.scene.add(this.velocityArrow);

    this.serveTarget = new THREE.Mesh(
      new THREE.RingGeometry(0.38, 0.43, 40),
      new THREE.MeshBasicMaterial({
        color: 0xdbff4d,
        transparent: true,
        opacity: 0.52,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.serveTarget.rotation.x = -Math.PI / 2;
    this.serveTarget.position.set(-1.15, 0.091, -3.45);
    this.scene.add(this.serveTarget);

    this.opponentTargetMarker = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.29, 28),
      new THREE.MeshBasicMaterial({
        color: 0xff765f,
        transparent: true,
        opacity: 0.68,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.opponentTargetMarker.rotation.x = -Math.PI / 2;
    this.opponentTargetMarker.visible = false;
    this.scene.add(this.opponentTargetMarker);

    this.scene.background = new THREE.Color(0x080b09);
    this.scene.fog = new THREE.FogExp2(0x080b09, 0.025);
    this.scene.add(createCourtScene());
    this.addLighting(preset);

    this.controls.addEventListener("lock", this.handleLock);
    this.controls.addEventListener("unlock", this.handleUnlock);
    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("keyup", this.handleKeyUp);
    window.addEventListener("mousedown", this.handleMouseDown);
    window.addEventListener("mouseup", this.handleMouseUp);
    window.addEventListener("mousemove", this.handleMouseMove);
    window.addEventListener("contextmenu", this.handleContextMenu);
    window.addEventListener("blur", this.handleWindowBlur);

    this.resizeObserver = new ResizeObserver(this.resize);
    this.resizeObserver.observe(this.container);
    this.resize();
  }

  async initialize() {
    if (!("pointerLockElement" in document)) {
      this.onStatusChange("unsupported");
      return;
    }

    try {
      const texture = await new HDRLoader().loadAsync("/assets/studio-small-08-1k.hdr");
      if (this.disposed) {
        texture.dispose();
        return;
      }
      texture.mapping = THREE.EquirectangularReflectionMapping;
      this.environmentTexture = texture;
      this.scene.environment = texture;
      this.scene.environmentIntensity = 0.52;
    } catch (error) {
      console.warn("HDR environment failed to load; using direct arena lighting.", error);
    }

    if (this.disposed) return;
    this.lastFrameTime = performance.now();
    this.resetRally();
    this.onStatusChange("ready");
    this.animationFrame = window.requestAnimationFrame(this.frame);
  }

  lock() {
    if (this.disposed) return;
    try {
      const request = this.renderer.domElement.requestPointerLock();
      void Promise.resolve(request).catch(() => {
        this.clearInput();
        this.onStatusChange(this.hasEnteredCourt ? "paused" : "ready");
      });
    } catch {
      this.clearInput();
      this.onStatusChange(this.hasEnteredCourt ? "paused" : "ready");
    }
  }

  resetPlayer() {
    this.camera.position.copy(START_POSITION);
    this.camera.rotation.set(0, 0, 0);
    this.velocity.set(0, 0, 0);
    resetPlayerJump(this.jumpState);
    this.camera.position.y = PLAYER_EYE_HEIGHT;
    this.movementTime = 0;
    resetStrokeRecovery(this.recoveryState);
    this.resetRally();
  }

  resetRally() {
    if (this.hasOpponent) {
      this.matchState = prepareNextRally(this.matchState);
      const serverSide = serviceCourtSide(this.matchState);
      this.camera.position.x = serverSide === "right" ? 0.72 : -0.72;
      this.camera.position.z = START_POSITION.z;
      this.camera.position.y = PLAYER_EYE_HEIGHT;
      this.velocity.set(0, 0, 0);
    }
    this.updateHeldPosition();
    this.resetOpponent();
    const heldPosition =
      this.hasOpponent && this.matchState.server === "opponent"
        ? this.getOpponentServePosition()
        : this.heldPosition;
    resetShuttle(this.shuttleState, heldPosition);
    this.outcomeElapsed = 0;
    this.pointResolved = false;
    this.lastHitter = null;
    this.serveCountdown =
      this.hasOpponent && this.matchState.server === "opponent" ? 0.9 : 0;
    this.swingActive = false;
    this.strokeCharging = false;
    this.controls.enabled = true;
    this.swingElapsed = 0;
    this.chargeElapsed = 0;
    this.swipeTracker.reset();
    this.strokeIntent = { ...DEFAULT_STROKE_INTENT };
    this.activeStrokeSelection = createServeStrokeSelection();
    this.preparedStrokeSelection = createServeStrokeSelection();
    resetStrokeRecovery(this.recoveryState);
    this.shuttleSpin = 0;
    this.assistActive = false;
    this.assistCorrectionM = 0;
    this.placementAssistActive = false;
    this.serveContactResolved = false;
    this.lastContactAirborne = false;
    this.lastShotType = "serve";
    this.lastStrokeSide = "forehand";
    this.selectionContactHeightM = 0;
    this.selectionContactLateralM = 0;
    this.selectionCameraPitch = 0;
    this.selectionAirborne = false;
    this.trainingFeedLabel = this.hasOpponent ? "Match rally" : this.trainingFeedLabel;
    if (this.hasOpponent && this.matchState.server === "player") {
      this.serveTarget.position.x =
        serviceCourtSide(this.matchState) === "right" ? -1.15 : 1.15;
    }
    this.clearTrajectory();
    this.emitTelemetry();
  }

  feedShuttle() {
    if (this.hasOpponent) return;
    const feed = createTrainingFeed(
      this.trainingFeedIndex,
      this.camera.position.x,
      this.inputSettings.aimAssist,
    );
    this.trainingFeedIndex += 1;
    this.trainingFeedLabel = feed.label;
    launchShuttle(this.shuttleState, feed.start, feed.velocity);
    this.outcomeElapsed = 0;
    this.clearTrajectory();
    this.recordTrajectoryPoint();
    this.emitTelemetry();
  }

  private resetOpponent() {
    const serviceSide = serviceCourtSide(this.matchState, "opponent");
    this.opponentPosition.set(
      this.matchState.server === "opponent"
        ? serviceSide === "right"
          ? -0.72
          : 0.72
        : 0,
      0,
      -4.75,
    );
    this.opponentVelocity.set(0, 0, 0);
    this.opponent.position.copy(this.opponentPosition);
    this.opponentPhase = "home";
    this.opponentIntercept = null;
    this.opponentInterceptRemaining = null;
    this.opponentReactionRemaining = 0;
    this.opponentSwingElapsed = 0;
    this.opponentRecoveryRemaining = 0;
    this.opponentRecoveryTotal = 0;
    this.opponentHandledCurrentFlight = false;
    this.opponentDecision = null;
    this.opponentDecisionLabel = null;
    this.computeOpponentRacketHead(0, this.currentOpponentRacketHead);
    Object.assign(
      this.previousOpponentRacketHead,
      this.currentOpponentRacketHead,
    );
  }

  private getOpponentServePosition(): Vec3 {
    return {
      x: this.opponentPosition.x,
      y: 1.24,
      z: this.opponentPosition.z + 0.68,
    };
  }

  dispose() {
    this.disposed = true;
    window.cancelAnimationFrame(this.animationFrame);
    this.controls.removeEventListener("lock", this.handleLock);
    this.controls.removeEventListener("unlock", this.handleUnlock);
    this.controls.disconnect();
    window.removeEventListener("keydown", this.handleKeyDown);
    window.removeEventListener("keyup", this.handleKeyUp);
    window.removeEventListener("mousedown", this.handleMouseDown);
    window.removeEventListener("mouseup", this.handleMouseUp);
    window.removeEventListener("mousemove", this.handleMouseMove);
    window.removeEventListener("contextmenu", this.handleContextMenu);
    window.removeEventListener("blur", this.handleWindowBlur);
    this.resizeObserver.disconnect();
    this.environmentTexture?.dispose();
    this.audio.dispose();

    this.scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh || object instanceof THREE.Line)) return;
      object.geometry.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if (material instanceof THREE.MeshBasicMaterial && material.map) {
          material.map.dispose();
        }
        material.dispose();
      }
    });

    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  private addLighting(preset: (typeof qualitySettings)[Quality]) {
    this.scene.add(new THREE.HemisphereLight(0xc8d7cb, 0x11140f, 1.25));

    const key = new THREE.DirectionalLight(0xffe2ad, 2.2);
    key.position.set(-4, 9, 4);
    key.target.position.set(0, 0, -1);
    key.castShadow = preset.shadows;
    key.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
    key.shadow.camera.left = -7;
    key.shadow.camera.right = 7;
    key.shadow.camera.top = 9;
    key.shadow.camera.bottom = -9;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 22;
    key.shadow.bias = -0.0004;
    this.scene.add(key, key.target);

    const fill = new THREE.DirectionalLight(0x89b7a9, 1.15);
    fill.position.set(5, 6, -6);
    fill.target.position.set(0, 0.5, 0);
    this.scene.add(fill, fill.target);

    for (const [x, z] of [
      [-4.7, -4.5],
      [4.7, -4.5],
      [-4.7, 4.5],
      [4.7, 4.5],
    ] as Array<[number, number]>) {
      const light = new THREE.SpotLight(0xffd9a2, 42, 20, Math.PI / 5.2, 0.62, 1.1);
      light.position.set(x, 7.8, z);
      light.target.position.set(0, 0, z * 0.35);
      this.scene.add(light, light.target);
    }
  }

  private readonly handleLock = () => {
    this.controls.enabled = true;
    this.temporaryCursorRelease = false;
    this.hasEnteredCourt = true;
    this.onStatusChange("playing");
  };

  private readonly handleUnlock = () => {
    this.clearInput();
    if (this.temporaryCursorRelease) {
      this.onStatusChange("cursor-free");
      return;
    }
    this.onStatusChange(this.hasEnteredCourt ? "paused" : "ready");
  };

  private readonly handleKeyDown = (event: KeyboardEvent) => {
    this.handleInputDown(event.code, event, event.repeat);
  };

  private readonly handleMouseDown = (event: MouseEvent) => {
    const code = mouseButtonCode(event.button);
    if (this.isBoundInput(code)) event.preventDefault();
    this.handleInputDown(code, event);
  };

  private readonly handleMouseMove = (event: MouseEvent) => {
    if (!this.strokeCharging) return;
    this.swipeTracker.addMovement(event.movementX, event.movementY, event.timeStamp);
    const swipe = this.swipeTracker.getMovement();
    this.strokeIntent = resolveStrokeGesture(
      swipe.x,
      swipe.y,
      this.chargeElapsed,
    );
    this.preparedStrokeSelection = this.selectPreparedStroke(this.strokeIntent);
  };

  private readonly handleInputDown = (
    code: string,
    event: KeyboardEvent | MouseEvent,
    repeat = false,
  ) => {
    const bindings = this.inputSettings.bindings;
    this.audio.resume();

    if (bindingMatchesCode(bindings.temporaryCursor, code)) {
      event.preventDefault();
      if (this.controls.isLocked && !repeat) {
        this.temporaryCursorRelease = true;
        this.clearInput();
        document.exitPointerLock();
      }
      return;
    }

    if (this.temporaryCursorRelease) {
      if (bindingMatchesCode(bindings.pause, code)) {
        event.preventDefault();
        this.temporaryCursorRelease = false;
        this.onStatusChange("paused");
      }
      return;
    }

    if (!this.controls.isLocked) return;

    if (bindingMatchesCode(bindings.primarySwing, code)) {
      event.preventDefault();
      if (!repeat) this.beginStrokeCharge();
      return;
    }

    if (bindingMatchesCode(bindings.jump, code)) {
      event.preventDefault();
      if (!repeat) startPlayerJump(this.jumpState);
      return;
    }

    if (bindingMatchesCode(bindings.serveReset, code)) {
      event.preventDefault();
      if (!repeat) this.resetRally();
      return;
    }

    if (bindingMatchesCode(bindings.trainingFeed, code)) {
      event.preventDefault();
      if (!repeat) this.feedShuttle();
      return;
    }

    if (bindingMatchesCode(bindings.toggleDebug, code)) {
      event.preventDefault();
      if (!repeat) {
        this.debugEnabled = !this.debugEnabled;
        this.updateDebugVisibility();
        this.emitTelemetry();
      }
      return;
    }

    if (bindingMatchesCode(bindings.pause, code)) {
      event.preventDefault();
      document.exitPointerLock();
      return;
    }

    const movementBindings = [
      bindings.moveForward,
      bindings.moveBackward,
      bindings.moveLeft,
      bindings.moveRight,
      bindings.sprint,
    ];
    if (movementBindings.some((binding) => bindingMatchesCode(binding, code))) {
      event.preventDefault();
      this.keys.add(code);
    }
  };

  private readonly handleKeyUp = (event: KeyboardEvent) => {
    this.handleInputUp(event.code);
  };

  private readonly handleMouseUp = (event: MouseEvent) => {
    const code = mouseButtonCode(event.button);
    if (this.isBoundInput(code)) event.preventDefault();
    this.handleInputUp(code);
  };

  private readonly handleInputUp = (code: string) => {
    this.keys.delete(code);
    if (
      this.strokeCharging &&
      bindingMatchesCode(this.inputSettings.bindings.primarySwing, code)
    ) {
      this.releaseStroke();
    }
    if (
      this.temporaryCursorRelease &&
      bindingMatchesCode(this.inputSettings.bindings.temporaryCursor, code)
    ) {
      this.temporaryCursorRelease = false;
      this.lock();
    }
  };

  private readonly handleContextMenu = (event: MouseEvent) => {
    if (this.isBoundInput(mouseButtonCode(2))) event.preventDefault();
  };

  private readonly isBoundInput = (code: string) => {
    return Object.values(this.inputSettings.bindings).some((binding) =>
      bindingMatchesCode(binding, code),
    );
  };

  private readonly clearInput = () => {
    this.keys.clear();
    this.velocity.set(0, 0, 0);
    this.cancelStroke();
  };

  private readonly handleWindowBlur = () => {
    this.clearInput();
    if (this.temporaryCursorRelease) {
      this.temporaryCursorRelease = false;
      this.onStatusChange(this.hasEnteredCourt ? "paused" : "ready");
    }
  };

  private readonly resize = () => {
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  };

  private readonly frame = (time: number) => {
    if (this.disposed) return;

    const frameDelta = Math.min((time - this.lastFrameTime) / 1000, 0.1);
    this.lastFrameTime = time;
    this.accumulator += frameDelta;

    while (this.accumulator >= FIXED_STEP) {
      this.updateFixed(FIXED_STEP);
      this.accumulator -= FIXED_STEP;
    }

    this.updatePresentation(time / 1000, frameDelta);
    this.renderer.render(this.scene, this.camera);
    this.trackFps(frameDelta);
    this.animationFrame = window.requestAnimationFrame(this.frame);
  };

  private updateFixed(delta: number) {
    if (!this.controls.isLocked) return;

    stepStrokeRecovery(this.recoveryState, delta);
    const bindings = this.inputSettings.bindings;
    const forwardInput =
      Number(bindingIsPressed(bindings.moveForward, this.keys)) -
      Number(bindingIsPressed(bindings.moveBackward, this.keys));
    const rightInput =
      Number(bindingIsPressed(bindings.moveRight, this.keys)) -
      Number(bindingIsPressed(bindings.moveLeft, this.keys));
    const sprinting = bindingIsPressed(bindings.sprint, this.keys);
    const recoveryMovement = strokeRecoveryMovementMultiplier(this.recoveryState);
    const maxSpeed = (sprinting ? 5.2 : 3.55) * recoveryMovement;

    this.camera.getWorldDirection(this.forward);
    this.forward.y = 0;
    this.forward.normalize();
    this.right.crossVectors(this.forward, this.camera.up).normalize();
    this.wishDirection.set(0, 0, 0);
    this.wishDirection.addScaledVector(this.forward, forwardInput);
    this.wishDirection.addScaledVector(this.right, rightInput);
    if (this.wishDirection.lengthSq() > 1) this.wishDirection.normalize();

    const targetX = this.wishDirection.x * maxSpeed;
    const targetZ = this.wishDirection.z * maxSpeed;
    const acceleration = this.wishDirection.lengthSq() > 0 ? 15 : 19;
    const blend = 1 - Math.exp(-acceleration * delta);
    this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, targetX, blend);
    this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, targetZ, blend);

    this.camera.position.x += this.velocity.x * delta;
    this.camera.position.z += this.velocity.z * delta;
    this.camera.position.x = THREE.MathUtils.clamp(
      this.camera.position.x,
      -COURT.singlesWidth / 2 + 0.18,
      COURT.singlesWidth / 2 - 0.18,
    );
    this.camera.position.z = THREE.MathUtils.clamp(this.camera.position.z, 0.72, COURT.halfLength - 0.22);
    stepPlayerJump(this.jumpState, delta);
    this.camera.position.y = PLAYER_EYE_HEIGHT + this.jumpState.height;

    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    if (speed > 0.08) this.movementTime += delta * (sprinting ? 11.5 : 8.5);

    this.updateHeldPosition();
    if (this.shuttleState.phase === "held") {
      if (this.hasOpponent && this.matchState.server === "opponent") {
        holdShuttle(this.shuttleState, this.getOpponentServePosition());
        if (this.matchState.phase === "rally") {
          this.serveCountdown = Math.max(0, this.serveCountdown - delta);
          if (this.serveCountdown === 0) this.launchOpponentServe();
        }
      } else {
        holdShuttle(this.shuttleState, this.heldPosition);
      }
    }

    if (this.strokeCharging) {
      this.chargeElapsed += delta;
      const swipe = this.swipeTracker.getMovement();
      this.strokeIntent = resolveStrokeGesture(
        swipe.x,
        swipe.y,
        this.chargeElapsed,
      );
      this.preparedStrokeSelection = this.selectPreparedStroke(this.strokeIntent);
    }

    this.updateSwing(delta);
    this.updateOpponentAI(delta);
    const shuttleEvent = stepShuttle(this.shuttleState, delta);
    if (shuttleEvent) {
      if (shuttleEvent.type === "landed") {
        this.audio.playFloorImpact();
        this.recordLandingMarker(shuttleEvent.position);
      } else {
        this.audio.playNetImpact();
      }
      this.resolveRallyOutcome(shuttleEvent);
      this.outcomeElapsed = 0;
      this.recordTrajectoryPoint();
      this.emitTelemetry();
    }
    this.audio.updateFlight(
      shuttleSpeed(this.shuttleState),
      this.shuttleState.phase === "flight",
    );
    this.detectRacketContact();
    this.detectOpponentContact();

    if (this.shuttleState.phase === "flight") {
      this.trajectorySampleElapsed += delta;
      if (this.trajectorySampleElapsed >= 1 / 30) {
        this.trajectorySampleElapsed = 0;
        this.recordTrajectoryPoint();
      }
    } else if (this.shuttleState.phase === "landed" || this.shuttleState.phase === "net") {
      this.outcomeElapsed += delta;
      if (
        this.outcomeElapsed >= AUTO_RESET_DELAY &&
        (!this.hasOpponent || this.matchState.phase !== "match-over")
      ) {
        this.resetRally();
      }
    }

    this.telemetryElapsed += delta;
    const telemetryInterval = this.strokeCharging ? 1 / 30 : 0.1;
    if (this.telemetryElapsed >= telemetryInterval) {
      this.telemetryElapsed = 0;
      this.emitTelemetry();
    }
  }

  private updatePresentation(time: number, delta: number) {
    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    const movementAmount = THREE.MathUtils.clamp(speed / 5.2, 0, 1);
    const bob = this.controls.isLocked ? Math.sin(this.movementTime * 2) * 0.018 * movementAmount : 0;
    this.camera.position.y = THREE.MathUtils.damp(
      this.camera.position.y,
      PLAYER_EYE_HEIGHT + this.jumpState.height + bob,
      18,
      delta,
    );

    const idle = Math.sin(time * 1.3) * 0.004;
    const stride = Math.sin(this.movementTime) * 0.017 * movementAmount;
    const swingProgress = Math.min(this.swingElapsed / this.activeSwingDuration, 1);
    const pose = evaluateStrokePose(
      swingProgress,
      this.swingActive,
      this.activeStrokeSelection,
    );
    const chargePose = this.strokeCharging ? this.strokeIntent.power : 0;
    const overchargePose = this.strokeCharging
      ? this.strokeIntent.overcharge * (0.6 + Math.sin(time * 32) * 0.4)
      : 0;
    const gestureLateral = this.strokeCharging ? this.strokeIntent.lateral : 0;
    const gestureVertical = this.strokeCharging ? this.strokeIntent.vertical : 0;

    if (!this.swingActive) {
      const preparingBackhand =
        this.strokeCharging && this.preparedStrokeSelection.side === "backhand";
      const sideShift = preparingBackhand ? -0.42 * chargePose : 0;
      this.racket.position.x =
        0.47 +
        stride +
        pose.positionX +
        sideShift +
        gestureLateral * chargePose * 0.05 +
        chargePose * 0.08 +
        overchargePose * 0.012;
      this.racket.position.y =
        -0.4 +
        idle -
        Math.abs(stride) * 0.45 +
        pose.positionY +
        gestureVertical * chargePose * 0.05 -
        chargePose * 0.03 +
        overchargePose * 0.008;
      this.racket.position.z = -0.77 + pose.positionZ + chargePose * 0.12;
      this.racket.rotation.z =
        -0.2 -
        stride * 1.8 +
        pose.rotationZ -
        chargePose * (preparingBackhand ? -0.28 : 0.48);
      this.racket.rotation.y =
        -0.07 +
        pose.rotationY +
        gestureLateral * chargePose * 0.18 +
        (preparingBackhand ? -0.42 * chargePose : 0);
      this.racket.rotation.x =
        -0.08 +
        Math.cos(this.movementTime * 2) * 0.012 * movementAmount +
        pose.rotationX +
        chargePose * 0.32 -
        gestureVertical * chargePose * 0.12 +
        overchargePose * 0.025;
    }

    this.updateOpponentPresentation(time);
    this.updateShuttlePresentation(delta);
    this.updateDebugVisuals();
  }

  private updateHeldPosition() {
    this.camera.getWorldDirection(this.swingForward);
    this.swingForward.normalize();
    this.swingRight.crossVectors(this.swingForward, this.camera.up).normalize();
    this.heldPosition.x =
      this.camera.position.x + this.swingRight.x * 0.32 + this.swingForward.x * 0.72;
    this.heldPosition.y = this.camera.position.y - 0.42 + this.swingForward.y * 0.3;
    this.heldPosition.z =
      this.camera.position.z + this.swingRight.z * 0.32 + this.swingForward.z * 0.72;
  }

  private beginStrokeCharge() {
    if (
      this.swingActive ||
      this.strokeCharging ||
      this.recoveryState.remainingSeconds > 0.04 ||
      (this.hasOpponent &&
        this.shuttleState.phase === "held" &&
        this.matchState.server === "opponent") ||
      (this.hasOpponent && this.matchState.phase !== "rally")
    ) {
      return;
    }
    this.strokeCharging = true;
    this.chargeElapsed = 0;
    this.swipeTracker.reset();
    this.strokeIntent = { ...DEFAULT_STROKE_INTENT };
    this.captureStrokeContext();
    this.preparedStrokeSelection = this.selectPreparedStroke(this.strokeIntent);
    this.emitTelemetry();
  }

  private releaseStroke() {
    if (!this.strokeCharging) return;
    this.strokeCharging = false;
    const swipe = this.swipeTracker.getMovement();
    this.strokeIntent = resolveStrokeGesture(
      swipe.x,
      swipe.y,
      this.chargeElapsed,
    );
    this.camera.getWorldDirection(this.strokeForward).normalize();
    this.strokeRight.crossVectors(this.strokeForward, this.camera.up).normalize();
    this.preparedStrokeSelection = this.selectPreparedStroke(this.strokeIntent);
    this.activeStrokeSelection = this.preparedStrokeSelection;
    this.activeSwingDuration = swingDurationForStroke(
      this.activeStrokeSelection,
      this.strokeIntent.power,
    );
    beginStrokeRecovery(
      this.recoveryState,
      this.activeStrokeSelection,
      this.jumpState.height > 0.08,
    );
    this.swingActive = true;
    this.swingElapsed = 0;
    this.assistActive = false;
    this.assistCorrectionM = 0;
    this.placementAssistActive = false;
    this.serveContactResolved = false;
    this.computeRacketHead(0, this.currentRacketHead);
    Object.assign(this.previousRacketHead, this.currentRacketHead);
    this.emitTelemetry();
  }

  private captureStrokeContext() {
    if (this.shuttleState.phase === "held") {
      this.selectionContactHeightM = -0.42;
      this.selectionContactLateralM = 0.32;
      this.selectionCameraPitch = this.strokeForward.y;
      this.selectionAirborne = this.jumpState.height > 0.08;
      return;
    }

    this.camera.getWorldDirection(this.swingForward).normalize();
    this.swingRight.crossVectors(this.swingForward, this.camera.up).normalize();
    const contactPlaneZ = this.camera.position.z - 1.05;
    const interceptSeconds = predictTimeToZ(
      this.shuttleState.position,
      this.shuttleState.velocity,
      contactPlaneZ,
      2.5,
      this.shuttleState.spinRadPerSecond,
    );
    const predicted = predictShuttlePosition(
      this.shuttleState.position,
      this.shuttleState.velocity,
      interceptSeconds ?? 0.2,
      this.shuttleState.spinRadPerSecond,
    );
    const relativeX = predicted.x - this.camera.position.x;
    const relativeZ = predicted.z - this.camera.position.z;
    const contactLateralM =
      relativeX * this.swingRight.x + relativeZ * this.swingRight.z;
    this.selectionContactHeightM = predicted.y - this.camera.position.y;
    this.selectionContactLateralM = contactLateralM;
    this.selectionCameraPitch = this.swingForward.y;
    this.selectionAirborne = this.jumpState.height > 0.08;
  }

  private selectPreparedStroke(intent: StrokeIntent): StrokeSelection {
    if (this.shuttleState.phase === "held") return createServeStrokeSelection();
    return selectStroke({
      intent,
      relativeContactHeightM: this.selectionContactHeightM,
      contactLateralM: this.selectionContactLateralM,
      cameraPitch: this.selectionCameraPitch,
      airborne: this.selectionAirborne,
    });
  }

  private cancelStroke() {
    this.strokeCharging = false;
    this.swingActive = false;
    this.controls.enabled = true;
    this.chargeElapsed = 0;
    this.swingElapsed = 0;
    this.swipeTracker.reset();
    this.assistActive = false;
    this.assistCorrectionM = 0;
    this.placementAssistActive = false;
  }

  private updateSwing(delta: number) {
    if (!this.swingActive) return;

    Object.assign(this.previousRacketHead, this.currentRacketHead);
    const previousProgress = this.swingElapsed / this.activeSwingDuration;
    this.swingElapsed = Math.min(this.swingElapsed + delta, this.activeSwingDuration);
    const progress = this.swingElapsed / this.activeSwingDuration;
    this.computeRacketHead(progress, this.currentRacketHead);

    if (
      this.shuttleState.phase === "held" &&
      !this.serveContactResolved &&
      previousProgress < SERVE_CONTACT_PROGRESS &&
      progress >= SERVE_CONTACT_PROGRESS
    ) {
      this.serveContactResolved = true;
      this.launchServe();
    }

    if (this.swingElapsed >= this.activeSwingDuration) {
      this.swingActive = false;
      this.swingElapsed = 0;
      this.serveContactResolved = false;
      this.assistActive = false;
      this.emitTelemetry();
    }
  }

  private prepareOpponentForIncoming() {
    if (!this.hasOpponent) return;
    this.opponentHandledCurrentFlight = false;
    this.opponentIntercept = null;
    this.opponentInterceptRemaining = null;
    this.opponentReactionRemaining = 0;
    this.opponentDecision = null;
    this.opponentDecisionLabel = null;
  }

  private updateOpponentAI(delta: number) {
    if (!this.hasOpponent) return;
    Object.assign(
      this.previousOpponentRacketHead,
      this.currentOpponentRacketHead,
    );

    if (this.opponentRecoveryRemaining > 0) {
      this.opponentRecoveryRemaining = Math.max(
        0,
        this.opponentRecoveryRemaining - delta,
      );
      if (
        this.opponentRecoveryRemaining === 0 &&
        this.opponentPhase === "recovering"
      ) {
        this.opponentPhase = "home";
      }
    }

    const incoming =
      this.matchState.phase === "rally" &&
      this.shuttleState.phase === "flight" &&
      this.shuttleState.velocity.z < 0;
    if (
      incoming &&
      !this.opponentHandledCurrentFlight &&
      !this.opponentIntercept
    ) {
      this.opponentSequence += 1;
      this.opponentIntercept = predictOpponentIntercept({
        shuttlePosition: this.shuttleState.position,
        shuttleVelocity: this.shuttleState.velocity,
        shuttleSpin: this.shuttleState.spinRadPerSecond,
        opponentPosition: this.opponentPosition,
        difficulty: this.match.difficulty,
        sequence: this.opponentSequence,
      });
      this.opponentHandledCurrentFlight = true;
      if (this.opponentIntercept) {
        this.opponentInterceptRemaining = this.opponentIntercept.seconds;
        this.opponentReactionRemaining =
          OPPONENT_DIFFICULTY[this.match.difficulty].reactionSeconds;
        this.opponentPhase = "reacting";
      }
    }

    if (this.opponentInterceptRemaining !== null) {
      this.opponentInterceptRemaining = Math.max(
        0,
        this.opponentInterceptRemaining - delta,
      );
    }
    if (this.opponentPhase === "reacting") {
      this.opponentReactionRemaining = Math.max(
        0,
        this.opponentReactionRemaining - delta,
      );
      if (this.opponentReactionRemaining === 0) {
        this.opponentPhase = "tracking";
      }
    }

    const movementTarget =
      this.opponentIntercept &&
      (this.opponentPhase === "tracking" ||
        this.opponentPhase === "swinging")
        ? this.opponentIntercept.bodyTarget
        : this.opponentHome;
    const recoveryScale =
      this.opponentRecoveryTotal > 0 &&
      this.opponentRecoveryRemaining > 0
        ? 0.52 +
          0.48 *
            (1 -
              this.opponentRecoveryRemaining / this.opponentRecoveryTotal)
        : 1;
    const opponentServing =
      this.shuttleState.phase === "held" &&
      this.matchState.server === "opponent";
    if (!opponentServing) {
      stepOpponentMovement({
        position: this.opponentPosition,
        velocity: this.opponentVelocity,
        target: movementTarget,
        difficulty: this.match.difficulty,
        recoveryScale,
        delta,
      });
    }

    if (
      this.opponentPhase === "tracking" &&
      this.opponentInterceptRemaining !== null &&
      this.opponentInterceptRemaining <= this.opponentSwingDuration * 0.52
    ) {
      this.opponentPhase = "swinging";
      this.opponentSwingElapsed = 0;
    }
    if (this.opponentPhase === "swinging") {
      this.opponentSwingElapsed = Math.min(
        this.opponentSwingDuration,
        this.opponentSwingElapsed + delta,
      );
      if (this.opponentSwingElapsed >= this.opponentSwingDuration) {
        this.opponentPhase = "recovering";
        this.opponentRecoveryTotal = 0.34;
        this.opponentRecoveryRemaining = this.opponentRecoveryTotal;
        this.opponentIntercept = null;
        this.opponentInterceptRemaining = null;
      }
    }

    const movementSpeed = Math.hypot(
      this.opponentVelocity.x,
      this.opponentVelocity.z,
    );
    this.opponentMovementTime += movementSpeed * delta * 2.2;
    const swingProgress =
      this.opponentPhase === "swinging"
        ? this.opponentSwingElapsed / this.opponentSwingDuration
        : 0;
    this.opponent.position.copy(this.opponentPosition);
    this.computeOpponentRacketHead(
      swingProgress,
      this.currentOpponentRacketHead,
    );
  }

  private computeOpponentRacketHead(progress: number, target: Vec3) {
    const body = this.opponentPosition;
    const contact = this.opponentIntercept?.position;
    const contactX = contact
      ? THREE.MathUtils.clamp(contact.x, body.x - 0.82, body.x + 0.82)
      : body.x - 0.38;
    const contactY = contact
      ? THREE.MathUtils.clamp(contact.y, 0.72, 2.62)
      : 1.38;
    const contactZ = contact
      ? THREE.MathUtils.clamp(contact.z, body.z + 0.22, body.z + 1.02)
      : body.z + 0.34;
    const windup = {
      x: body.x - 0.48,
      y: Math.max(0.92, contactY - 0.34),
      z: body.z + 0.12,
    };
    const followThrough = {
      x: body.x + 0.34,
      y: Math.max(0.86, contactY - 0.18),
      z: body.z + 0.54,
    };
    const contactProgress = 0.52;
    const beforeContact = progress <= contactProgress;
    const phase = beforeContact
      ? THREE.MathUtils.smoothstep(progress, 0, contactProgress)
      : THREE.MathUtils.smoothstep(progress, contactProgress, 1);
    const from = beforeContact ? windup : { x: contactX, y: contactY, z: contactZ };
    const to = beforeContact
      ? { x: contactX, y: contactY, z: contactZ }
      : followThrough;
    target.x = THREE.MathUtils.lerp(from.x, to.x, phase);
    target.y = THREE.MathUtils.lerp(from.y, to.y, phase);
    target.z = THREE.MathUtils.lerp(from.z, to.z, phase);

    this.opponentRacket.rotation.set(
      -0.28 + progress * 1.1,
      0.18 - progress * 0.42,
      0.46 - progress * 1.65,
    );
    this.opponent.updateMatrixWorld(true);
    this.opponentRacketTargetLocal.set(target.x, target.y, target.z);
    this.opponent.worldToLocal(this.opponentRacketTargetLocal);
    this.opponentRacketAnchorOffset
      .copy(this.opponentRacketHeadAnchor.position)
      .multiply(this.opponentRacket.scale)
      .applyQuaternion(this.opponentRacket.quaternion);
    this.opponentRacket.position
      .copy(this.opponentRacketTargetLocal)
      .sub(this.opponentRacketAnchorOffset);
    this.opponentRacket.updateMatrixWorld(true);
    this.opponentRacketHeadAnchor.getWorldPosition(
      this.actualOpponentRacketHead,
    );
    target.x = this.actualOpponentRacketHead.x;
    target.y = this.actualOpponentRacketHead.y;
    target.z = this.actualOpponentRacketHead.z;
  }

  private detectOpponentContact() {
    if (
      !this.hasOpponent ||
      this.opponentPhase !== "swinging" ||
      this.shuttleState.phase !== "flight" ||
      this.shuttleState.velocity.z >= 0 ||
      this.shuttleState.contactCooldown > 0
    ) {
      return;
    }
    const contact = sweptSphereContact(
      this.shuttleState.previousPosition,
      this.shuttleState.position,
      this.previousOpponentRacketHead,
      this.currentOpponentRacketHead,
      0.18 + SHUTTLE_PHYSICS.collisionRadiusM + 0.055,
    );
    if (!contact.hit) return;

    this.opponentDecision = chooseOpponentShot({
      difficulty: this.match.difficulty,
      contactPosition: this.shuttleState.position,
      opponentPosition: this.opponentPosition,
      playerPosition: this.camera.position,
      sequence: this.opponentSequence,
    });
    this.opponentDecisionLabel = this.opponentDecision.selection.type;
    const quality: ContactQuality =
      this.match.difficulty === "Elite"
        ? "ideal"
        : this.match.difficulty === "Rookie" &&
            this.opponentSequence % 4 === 0
          ? "off-center"
          : "good";
    launchShuttle(
      this.shuttleState,
      { ...this.shuttleState.position },
      this.opponentDecision.velocity,
      null,
      resolveStrokeSpin(
        this.opponentDecision.intent,
        this.opponentDecision.selection,
      ),
    );
    this.audio.playRacketImpact(this.opponentDecision.selection.type, quality);
    this.lastHitter = "opponent";
    this.opponentPhase = "recovering";
    this.opponentRecoveryTotal =
      this.opponentDecision.selection.profile.recoverySeconds;
    this.opponentRecoveryRemaining = this.opponentRecoveryTotal;
    this.opponentIntercept = null;
    this.opponentInterceptRemaining = null;
    this.opponentHandledCurrentFlight = true;
    this.lastShotType = this.opponentDecision.selection.type;
    this.lastStrokeSide = this.opponentDecision.selection.side;
    this.clearTrajectory();
    this.recordTrajectoryPoint();
    this.emitTelemetry();
  }

  private launchOpponentServe() {
    const start = this.getOpponentServePosition();
    const velocity = {
      x: start.x < 0 ? 2.5 : -2.5,
      y: 5.2,
      z: 12.8,
    };
    launchShuttle(this.shuttleState, start, velocity, null);
    this.lastHitter = "opponent";
    this.opponentDecisionLabel = "serve";
    this.opponentPhase = "recovering";
    this.opponentRecoveryTotal = 0.42;
    this.opponentRecoveryRemaining = this.opponentRecoveryTotal;
    this.audio.playRacketImpact("serve", "good");
    this.clearTrajectory();
    this.recordTrajectoryPoint();
    this.emitTelemetry();
  }

  private resolveRallyOutcome(event: ShuttleEvent) {
    if (
      !this.hasOpponent ||
      this.pointResolved ||
      this.matchState.phase !== "rally"
    ) {
      return;
    }
    const winner = resolveRallyWinner({
      result: event.type,
      inBounds: event.type === "landed" ? event.inBounds : undefined,
      landingZ: event.position.z,
      lastHitter: this.lastHitter,
    });
    if (!winner) return;
    this.pointResolved = true;
    this.matchState = awardRallyPoint(
      this.matchState,
      winner,
      this.match.format,
    );
  }

  private updateOpponentPresentation(time: number) {
    if (!this.hasOpponent) return;
    this.opponent.position.copy(this.opponentPosition);
    const speed = Math.hypot(
      this.opponentVelocity.x,
      this.opponentVelocity.z,
    );
    const stride = Math.sin(this.opponentMovementTime * 4.2) *
      Math.min(0.36, speed * 0.08);
    const leftLeg = this.opponent.userData.leftLeg as THREE.Object3D;
    const rightLeg = this.opponent.userData.rightLeg as THREE.Object3D;
    leftLeg.rotation.x = stride;
    rightLeg.rotation.x = -stride;
    this.opponent.rotation.z =
      Math.sin(time * 1.8) * 0.008 +
      THREE.MathUtils.clamp(-this.opponentVelocity.x * 0.025, -0.08, 0.08);
    this.opponent.updateMatrixWorld(true);
  }

  private computeRacketHead(progress: number, target: Vec3) {
    const pose = evaluateStrokePose(
      progress,
      this.swingActive,
      this.activeStrokeSelection,
    );
    const reach = evaluateRacketReach(
      this.activeStrokeSelection,
      this.strokeIntent,
      progress,
      this.selectionContactLateralM,
    );

    target.x =
      this.camera.position.x +
      this.strokeRight.x * reach.lateralM +
      this.strokeForward.x * reach.forwardM;
    target.y =
      this.camera.position.y +
      reach.heightM +
      this.strokeForward.y * reach.forwardM;
    target.z =
      this.camera.position.z +
      this.strokeRight.z * reach.lateralM +
      this.strokeForward.z * reach.forwardM;

    this.applyAimAssist(target, progress);
    this.syncRacketToHead(target, pose, reach.shoulderTurn);
    this.racketHeadAnchor.getWorldPosition(this.actualRacketHead);
    target.x = this.actualRacketHead.x;
    target.y = this.actualRacketHead.y;
    target.z = this.actualRacketHead.z;
  }

  private syncRacketToHead(
    target: Vec3,
    pose: ReturnType<typeof evaluateStrokePose>,
    shoulderTurn: number,
  ) {
    this.racket.rotation.set(
      -0.08 + pose.rotationX + shoulderTurn * 0.16,
      -0.07 + pose.rotationY + shoulderTurn,
      -0.2 + pose.rotationZ + shoulderTurn * 0.3,
    );
    this.camera.updateMatrixWorld(true);
    this.racketTargetLocal
      .set(target.x, target.y, target.z);
    this.camera.worldToLocal(this.racketTargetLocal);
    this.racketAnchorOffset
      .copy(this.racketHeadAnchor.position)
      .multiply(this.racket.scale)
      .applyQuaternion(this.racket.quaternion);
    this.racket.position
      .copy(this.racketTargetLocal)
      .sub(this.racketAnchorOffset);
    this.racket.updateMatrixWorld(true);
  }

  private applyAimAssist(target: Vec3, progress: number) {
    if (
      this.shuttleState.phase !== "flight" ||
      this.shuttleState.velocity.z <= 0
    ) {
      this.assistActive = false;
      this.assistCorrectionM = 0;
      return;
    }

    const assisted = resolveContactAssistance({
      mode: this.inputSettings.aimAssist,
      selection: this.activeStrokeSelection,
      progress,
      target,
      shuttle: this.shuttleState.position,
      right: this.strokeRight,
      forward: this.strokeForward,
    });
    target.x = assisted.position.x;
    target.y = assisted.position.y;
    target.z = assisted.position.z;
    this.assistActive = assisted.active;
    this.assistCorrectionM = assisted.correctionM;
  }

  private launchServe() {
    const start = { ...this.shuttleState.position };
    const velocity = resolveServeVelocity({
      forward: {
        x: this.strokeForward.x,
        y: this.strokeForward.y,
        z: this.strokeForward.z,
      },
      right: {
        x: this.strokeRight.x,
        y: this.strokeRight.y,
        z: this.strokeRight.z,
      },
      intent: this.strokeIntent,
    });
    const jumpMultiplier = jumpShotSpeedMultiplier(this.jumpState.height);
    velocity.x *= jumpMultiplier;
    velocity.y *= jumpMultiplier;
    velocity.z *= jumpMultiplier;
    this.lastContactAirborne = this.jumpState.height > 0.08;
    this.lastShotType = "serve";
    this.lastStrokeSide = "forehand";
    launchShuttle(
      this.shuttleState,
      start,
      velocity,
      "ideal",
      resolveStrokeSpin(this.strokeIntent, this.activeStrokeSelection),
    );
    this.lastHitter = "player";
    this.prepareOpponentForIncoming();
    this.audio.playRacketImpact("serve", "ideal");
    this.clearTrajectory();
    this.recordTrajectoryPoint();
    this.emitTelemetry();
  }

  private detectRacketContact() {
    if (
      !this.swingActive ||
      this.shuttleState.phase !== "flight" ||
      this.shuttleState.contactCooldown > 0
    ) {
      return;
    }

    const contact = sweptSphereContact(
      this.shuttleState.previousPosition,
      this.shuttleState.position,
      this.previousRacketHead,
      this.currentRacketHead,
      RACKET_CONTACT_RADIUS +
        SHUTTLE_PHYSICS.collisionRadiusM +
        contactRadiusForStroke(
          this.inputSettings.aimAssist,
          this.activeStrokeSelection,
        ),
    );
    if (!contact.hit) return;

    const progress = this.swingElapsed / this.activeSwingDuration;
    const timingError = Math.abs(progress - 0.52);
    const quality: ContactQuality =
      timingError <= 0.09 ? "ideal" : timingError <= 0.18 ? "good" : "off-center";
    const qualityMultiplier = quality === "ideal" ? 1 : quality === "good" ? 0.88 : 0.7;

    let velocity = resolveReturnVelocity({
      forward: {
        x: this.strokeForward.x,
        y: this.strokeForward.y,
        z: this.strokeForward.z,
      },
      right: {
        x: this.strokeRight.x,
        y: this.strokeRight.y,
        z: this.strokeRight.z,
      },
      intent: this.strokeIntent,
      qualityMultiplier,
      selection: this.activeStrokeSelection,
    });
    const assistedVelocity = resolvePlacementAssistance({
      mode: this.inputSettings.aimAssist,
      selection: this.activeStrokeSelection,
      intent: this.strokeIntent,
      contactPosition: this.shuttleState.position,
      velocity,
    });
    this.placementAssistActive =
      Math.hypot(
        assistedVelocity.x - velocity.x,
        assistedVelocity.z - velocity.z,
      ) > 0.01;
    velocity = assistedVelocity;
    const jumpMultiplier = jumpShotSpeedMultiplier(this.jumpState.height);
    velocity.x *= jumpMultiplier;
    velocity.y *= jumpMultiplier;
    velocity.z *= jumpMultiplier;
    this.lastContactAirborne = this.jumpState.height > 0.08;
    this.lastShotType = this.activeStrokeSelection.type;
    this.lastStrokeSide = this.activeStrokeSelection.side;
    const contactPosition = { ...this.shuttleState.position };

    launchShuttle(
      this.shuttleState,
      contactPosition,
      velocity,
      quality,
      resolveStrokeSpin(this.strokeIntent, this.activeStrokeSelection),
    );
    this.lastHitter = "player";
    this.prepareOpponentForIncoming();
    this.audio.playRacketImpact(this.activeStrokeSelection.type, quality);
    this.clearTrajectory();
    this.recordTrajectoryPoint();
    this.emitTelemetry();
  }

  private clearTrajectory() {
    this.trajectoryPoints.length = 0;
    this.trajectorySampleElapsed = 0;
    this.trajectoryGeometry.setDrawRange(0, 0);
  }

  private recordLandingMarker(position: Vec3) {
    const marker = createLandingHeatMarker(position, this.lastShotType);
    marker.visible = this.debugEnabled;
    this.landingMarkers.push(marker);
    this.scene.add(marker);

    if (this.landingMarkers.length <= 24) return;
    const oldest = this.landingMarkers.shift();
    if (!oldest) return;
    this.scene.remove(oldest);
    oldest.geometry.dispose();
    const materials = Array.isArray(oldest.material)
      ? oldest.material
      : [oldest.material];
    for (const material of materials) material.dispose();
  }

  private recordTrajectoryPoint() {
    if (this.trajectoryPoints.length >= 220) return;
    const point = new THREE.Vector3(
      this.shuttleState.position.x,
      this.shuttleState.position.y,
      this.shuttleState.position.z,
    );
    this.trajectoryPoints.push(point);
    const index = this.trajectoryPoints.length - 1;
    this.trajectoryPositionAttribute.setXYZ(index, point.x, point.y, point.z);
    this.trajectoryPositionAttribute.needsUpdate = true;
    this.trajectoryGeometry.setDrawRange(0, this.trajectoryPoints.length);
  }

  private updateShuttlePresentation(delta: number) {
    this.shuttle.position.set(
      this.shuttleState.position.x,
      this.shuttleState.position.y,
      this.shuttleState.position.z,
    );

    if (this.shuttleState.phase === "flight" && shuttleSpeed(this.shuttleState) > 0.05) {
      this.shuttleDirection
        .set(
          this.shuttleState.velocity.x,
          this.shuttleState.velocity.y,
          this.shuttleState.velocity.z,
        )
        .normalize();
    } else {
      this.shuttleDirection.set(0, -1, 0);
    }
    this.desiredShuttleQuaternion.setFromUnitVectors(
      this.shuttleForwardAxis,
      this.shuttleDirection,
    );
    const alignment = 1 - Math.exp(-delta / 0.065);
    this.shuttle.quaternion.slerp(this.desiredShuttleQuaternion, alignment);

    this.shuttleSpin += delta * this.shuttleState.spinRadPerSecond;
    const spinRoot = this.shuttle.userData.spinRoot as THREE.Object3D | undefined;
    if (spinRoot) spinRoot.rotation.z = this.shuttleSpin;
    this.serveTarget.visible =
      this.shuttleState.phase === "held" &&
      (!this.hasOpponent || this.matchState.server === "player");
  }

  private updateDebugVisibility() {
    this.trajectoryLine.visible = this.debugEnabled;
    this.velocityArrow.visible =
      this.debugEnabled && this.shuttleState.phase === "flight";
    for (const marker of this.landingMarkers) marker.visible = this.debugEnabled;
    this.opponentTargetMarker.visible =
      this.debugEnabled && this.hasOpponent && this.opponentIntercept !== null;
  }

  private updateDebugVisuals() {
    this.updateDebugVisibility();
    if (this.opponentTargetMarker.visible && this.opponentIntercept) {
      this.opponentTargetMarker.position.set(
        this.opponentIntercept.bodyTarget.x,
        0.09,
        this.opponentIntercept.bodyTarget.z,
      );
    }
    if (!this.velocityArrow.visible) return;

    const speed = shuttleSpeed(this.shuttleState);
    this.shuttleDirection
      .set(
        this.shuttleState.velocity.x,
        this.shuttleState.velocity.y,
        this.shuttleState.velocity.z,
      )
      .normalize();
    this.velocityArrow.position.copy(this.shuttle.position);
    this.velocityArrow.setDirection(this.shuttleDirection);
    this.velocityArrow.setLength(Math.min(2.6, 0.2 + speed * 0.065), 0.18, 0.08);
  }

  private emitTelemetry() {
    const swipe = this.swipeTracker.getMovement();
    const liveIntent = this.strokeCharging
      ? resolveStrokeGesture(swipe.x, swipe.y, this.chargeElapsed)
      : this.strokeIntent;
    const liveSelection = this.strokeCharging
      ? this.selectPreparedStroke(liveIntent)
      : this.activeStrokeSelection;
    const shotType =
      this.shuttleState.phase === "held"
        ? "serve"
        : this.strokeCharging || this.swingActive
          ? liveSelection.type
          : this.lastShotType;
    const strokeSide =
      this.strokeCharging || this.swingActive
        ? liveSelection.side
        : this.lastStrokeSide;
    const contactPlaneZ = this.camera.position.z - 1.05;
    const interceptSeconds =
      this.shuttleState.phase === "flight" && this.shuttleState.velocity.z > 0
        ? predictTimeToZ(
            this.shuttleState.position,
            this.shuttleState.velocity,
            contactPlaneZ,
            2.5,
            this.shuttleState.spinRadPerSecond,
          )
        : null;

    this.onTelemetryChange({
      phase: this.shuttleState.phase,
      outcome: this.shuttleState.outcome,
      speedMps: shuttleSpeed(this.shuttleState),
      contactSpeedMps: this.shuttleState.lastContactSpeedMps,
      flightTime: this.shuttleState.flightTime,
      position: { ...this.shuttleState.position },
      contactQuality: this.shuttleState.lastContactQuality,
      debugEnabled: this.debugEnabled,
      strokePhase: this.strokeCharging
        ? "charging"
        : this.swingActive
          ? "swinging"
          : "idle",
      strokePower: liveIntent.power,
      strokeOvercharge: liveIntent.overcharge,
      strokeLateral: liveIntent.lateral,
      strokeVertical: liveIntent.vertical,
      strokeAccuracy: liveIntent.accuracy,
      strokeSpin: liveIntent.spin,
      jumpHeight: this.jumpState.height,
      grounded: this.jumpState.grounded,
      contactAirborne: this.lastContactAirborne,
      shotType,
      strokeSide,
      strokeContactHeightM: this.selectionContactHeightM,
      strokeContactLateralM: this.selectionContactLateralM,
      recoverySeconds: this.recoveryState.remainingSeconds,
      recoveryProgress: strokeRecoveryProgress(this.recoveryState),
      trainingFeedLabel: this.trainingFeedLabel,
      landingSamples: this.landingMarkers.length,
      aimAssist: this.inputSettings.aimAssist,
      assistActive: this.assistActive,
      assistCorrectionM: this.assistCorrectionM,
      placementAssistActive: this.placementAssistActive,
      interceptSeconds,
      playerPoints: this.matchState.playerPoints,
      opponentPoints: this.matchState.opponentPoints,
      playerGames: this.matchState.playerGames,
      opponentGames: this.matchState.opponentGames,
      gameNumber: this.matchState.gameNumber,
      server: this.matchState.server,
      matchPhase: this.matchState.phase,
      pointWinner: this.matchState.pointWinner,
      matchWinner: this.matchState.matchWinner,
      opponentPhase: this.opponentPhase,
      opponentDecision: this.opponentDecisionLabel,
      opponentInterceptSeconds: this.opponentInterceptRemaining,
      opponentPosition: {
        x: this.opponentPosition.x,
        y: this.opponentPosition.y,
        z: this.opponentPosition.z,
      },
    });
  }

  private trackFps(delta: number) {
    this.fpsFrames += 1;
    this.fpsElapsed += delta;
    if (this.fpsElapsed < 0.75) return;
    this.onFpsChange(Math.round(this.fpsFrames / this.fpsElapsed));
    this.fpsFrames = 0;
    this.fpsElapsed = 0;
  }
}
