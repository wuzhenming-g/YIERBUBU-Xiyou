import './style.css';
import { gestureHandoffMs } from './seatedGesture';
import { CursorGaze, TwigMotion, type Tip } from './twigDesk';
import {
  defaultKeyboardLayout, isKeyboardLayout, isMainTypingKey, keyAtPoint, keyForCode, keyHand, keyPoint, keyPosition,
  type KeyboardLayout, type KeyPlacement,
} from './keyboard';
import {
  addMouseClickEffect, drawMouseClickEffects, emptyMouseButtonDepths, mouseGripPoint, mouseHomeFor,
  type MouseButton, type MouseClickEffect, type MousePosition,
} from './mouse';
import { drawBearScene, scene, type Character, type HeadHitArea, type HeadRubMotion, type PawMotion } from './bearScene';
import { idleEntryMs } from './seatedIdle';
import type { Expression } from './roundPose';
import { smoothStep, bell, plateau, mix } from './drawUtils';
import {
  bobaDurationMs, deskIdleExitPoseAt, deskIdleFrameMs, deskIdlePoseAt, idleSchedule,
  playExitMs, shortIdleCooldownMs, teaDurationMs, shortIdleMaxMs, shortIdleMinMs, shortIdleTriggerChance, type DeskIdlePose,
  type IdleKind,
} from './idleActions';
import { characterSwitchMs, drawCharacterSwitch } from './characterSwitch';
import { drawEntrance, twigEntranceMs } from './entrance';
import { drawExit, exitMs, type ExitStart } from './exit';
import { stretchDurationMs } from './stretchMotion';
import { whistleDurationMs } from './whistle';
import { makeupDurationMs } from './makeupMotion';
import { noWorkDurationMs } from './noWork';
import { nosePickDurationMs } from './nosePick';
import { noodleDurationMs } from './noodle';
import { drumstickDurationMs } from './drumstick';
import { cheekRubDurationMs } from './cheekRubMotion';
import { drawCheekPinchFrame, type CheekPinchMotion } from './cheekPinch';
import {
  addCanvasKeyProjection, clearCanvasKeyProjections, clearDomKeyProjections, drawCanvasKeyProjections,
  showKeyProjection, type CanvasKeyProjection,
} from './keyProjection';
import { defaultRestReminder, tauri, type PassThroughCursor, type PetPreferences, type PetSettings } from './desktopApi';
import {
  drawRestReminderButton, drawRestReminderTitle, positionRestReminderButton, restReminderButtonDelayMs,
  restReminderResponseMs, restReminderSceneOffset, restReminderTitleFrameMs,
} from './restReminder';

const contactProgress = 0.75;
const minTapProgress = 0.94;
const changeKeySeconds = 0.06;
const mouseIdleDelayMs = 350;
const manualMouseGraceMs = 3_000;
const gazeHoldMs = 2_000;
const typingIdleDelayMs = 450;
const keyReleaseForMouse = 0.38;
const headRubRadius = 78;
const windowDragThreshold = 4;
const rapidKeyGapMs = 300;
const sweatDelayMs = 3_000;
const sweatFadeMs = 240;
const passThroughHoverOpacity = 50;
const passThroughHoverRecheckMs = 100;
const restReminderAnnouncement = '休息时间到';

type PetAction =
  | { kind: 'key' | 'backgroundKey'; code: string; down: boolean }
  | { kind: 'mouse'; dx: number; dy: number; cursor?: [number, number] | null }
  | { kind: 'mouseButton'; button: MouseButton; down: boolean }
  | { kind: 'activity' }
  | { kind: 'reset' };

const petWindow = tauri?.window.getCurrentWindow();
if (petWindow) document.documentElement.classList.add('desktop-pet');

interface KeyMotion {
  key: KeyPlacement;
  holds: number;
  progress: number;
  completingTap: boolean;
  expandedMousePaw: boolean;
}

interface MouseButtonMotion {
  held: boolean;
  progress: number;
  completingTap: boolean;
}

const mouseButtonOrder: readonly MouseButton[] = ['left', 'right', 'middle'];
const mouseButtonLabels: Record<MouseButton, string> = {
  left: '左键',
  right: '右键',
  middle: '滚轮键',
};

function mouseButtonFromDom(button: number): MouseButton | undefined {
  if (button === 0) return 'left';
  if (button === 1) return 'middle';
  if (button === 2) return 'right';
  return undefined;
}

interface HandTarget {
  id: KeyPlacement | 'mouse';
  pose: PawMotion;
}

interface HandMotion {
  target: HandTarget['id'] | null;
  pose: PawMotion | null;
  from: PawMotion | null;
  travel: number;
}

interface HeadRubGesture {
  pointerId: number;
  start: MousePosition;
  offset: MousePosition;
}

interface PendingKeyTap {
  pointerId: number;
  start: MousePosition;
  key: KeyPlacement;
}

type LongIdleKind = 'fishing' | 'phone';
type RestReminder =
  | { phase: 'rubbing'; respondBy: number | null }
  | { phase: 'closing'; rubbingElapsedMs: number; stretch: boolean }
  | { phase: 'stretching' };

const shortIdleActions = {
  tea: { durationMs: teaDurationMs, weight: 2 },
  boba: { durationMs: bobaDurationMs, weight: 2 },
  noodle: { durationMs: noodleDurationMs, weight: 0 },
  drumstick: { durationMs: drumstickDurationMs, weight: 0 },
  cheekRub: { durationMs: cheekRubDurationMs, weight: 2 },
  stretch: { durationMs: stretchDurationMs, weight: 2 },
  whistle: { durationMs: whistleDurationMs, weight: 1 },
  makeup: {
    durationMs: makeupDurationMs, weight: 2,
    ready: (character: Character) => character === '一二',
  },
  noWork: {
    durationMs: noWorkDurationMs, weight: 0,
    ready: (character: Character) => character === '布布',
  },
  nosePick: {
    durationMs: nosePickDurationMs, weight: 2,
    ready: (character: Character) => character === '布布',
  },
};
type ShortIdleKind = keyof typeof shortIdleActions;
const shortIdleKinds = Object.keys(shortIdleActions) as ShortIdleKind[];

function isShortIdle(kind: string): kind is ShortIdleKind {
  return Object.hasOwn(shortIdleActions, kind);
}

function pickShortIdle(character: Character): ShortIdleKind {
  const available = shortIdleKinds.filter(kind => {
    const action = shortIdleActions[kind];
    return action.weight > 0 && (!('ready' in action) || action.ready(character));
  });
  let draw = Math.random() * available.reduce((total, kind) => total + shortIdleActions[kind].weight, 0);
  for (const kind of available) {
    draw -= shortIdleActions[kind].weight;
    if (draw < 0) return kind;
  }
  return available[available.length - 1];
}

function randomShortIdleDelay(): number {
  return shortIdleMinMs + Math.random() * (shortIdleMaxMs - shortIdleMinMs);
}

type IdleExit = { at: number; from: DeskIdlePose; manual?: boolean; nextAction?: IdleKind };

const idleDescriptions: Record<IdleKind, string> = {
  fishing: '正在摸鱼',
  phone: '正在偷偷玩手机',
  tea: '正在喝热茶',
  boba: '正在喝珍珠奶茶',
  noodle: '正在吃泡面',
  drumstick: '正在吃鸡腿',
  cheekRub: '正在揉脸',
  stretch: '正在伸懒腰',
  whistle: '正在吹口哨',
  makeup: '正在补妆',
  nosePick: '正在抠鼻屎',
  noWork: '在地上打滚，不想上班',
  sleep: '正在打瞌睡',
};

// 短互动的脸、手和道具按同一帧时间连续运动。
function continuousMotionMs(kind: IdleKind): number {
  if (isShortIdle(kind)) return shortIdleActions[kind].durationMs;
  return idleEntryMs[kind];
}

const canvas = document.querySelector<HTMLCanvasElement>('#bear-scene');
const status = document.querySelector<HTMLParagraphElement>('#press-status');
const characters = document.querySelector<HTMLFieldSetElement>('#characters');
const context = canvas?.getContext('2d');

if (!canvas || !status || !context || !characters) {
  throw new Error('一二和布布的画面需要 Canvas 2D、角色选择和按键状态提示。');
}

void startBearScene(canvas, context, status, characters);

function pressDepthAt(progress: number): number {
  return Math.max(0, (progress - contactProgress) / (1 - contactProgress));
}

function keyTarget(motion: KeyMotion | null, devicesFacePet: boolean, keyboardLayout: KeyboardLayout): HandTarget | null {
  if (!motion) return null;
  const depth = pressDepthAt(motion.progress);
  return {
    id: motion.key,
    pose: {
      aim: keyPoint(motion.key, depth, devicesFacePet, keyboardLayout),
      swing: Math.min(1, motion.progress / contactProgress),
      pressDepth: depth,
    },
  };
}

function updateHand(hand: HandMotion, target: HandTarget | null, seconds: number): boolean {
  if (!target) {
    hand.target = null;
    hand.pose = null;
    hand.from = null;
    return false;
  }

  const next = target.pose;
  if (hand.target !== target.id) {
    hand.target = target.id;
    hand.from = hand.pose;
    hand.travel = 0;
  }

  // 同一只爪换键或在键盘和鼠标之间切换时，从当前画面接着走。
  hand.travel = Math.min(1, hand.travel + seconds / changeKeySeconds);
  if (hand.from && hand.travel < 1) {
    const mix = hand.travel * hand.travel * (3 - 2 * hand.travel);
    const from = hand.from;
    hand.pose = {
      aim: { x: from.aim.x + (next.aim.x - from.aim.x) * mix, y: from.aim.y + (next.aim.y - from.aim.y) * mix },
      swing: Math.max(0, from.swing + (next.swing - from.swing) * mix - 0.26 * Math.sin(Math.PI * mix)),
      pressDepth: from.pressDepth + (next.pressDepth - from.pressDepth) * mix,
      mouseGrip: (from.mouseGrip ?? 0) * (1 - mix) + (next.mouseGrip ?? 0) * mix,
    };
    return true;
  }

  hand.pose = next;
  hand.from = null;
  return false;
}

function approach(value: number, target: number, blend: number, tolerance: number): number {
  const next = value + (target - value) * blend;
  return Math.abs(next - target) < tolerance ? target : next;
}

async function startBearScene(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  status: HTMLParagraphElement,
  characters: HTMLFieldSetElement,
): Promise<void> {
  const header = characters.closest('header')!;
  const stage = canvas.closest<HTMLDivElement>('.scene-stage')!;
  const projectionControl = document.querySelector<HTMLInputElement>('#pet-key-projection')!;
  const layoutControl = document.querySelector<HTMLSelectElement>('#pet-keyboard-layout');
  const projectionLayer = document.querySelector<HTMLDivElement>('#key-projections')!;
  // The native button owns input and focus. The canvas also paints it for X11's native presentation.
  const restButton = document.querySelector<HTMLButtonElement>('#rest-reminder-acknowledge')!;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  positionRestReminderButton(restButton);
  const canvasProjections: CanvasKeyProjection[] = [];
  let inputEnabled = true;
  const displayContext = ctx;
  let frameBuffer: HTMLCanvasElement | undefined;
  let baseOpacity = 100;
  let sceneOpacity = 100;
  let passThroughCursor: PassThroughCursor | null = null;
  let passThroughHovered = false;
  let lastHoverCheckAt = -Infinity;
  let exitStartedAt: number | null = null;
  let exitStart: ExitStart | undefined;
  let nativeFrameEnabled = true;
  let nativeFrameVisible = false;
  let nativeFrameTimer: number | undefined;
  let nativeFramePending = false;
  let nativeFrameDirty = false;
  let projectionEnabled = projectionControl.checked;
  let restPreferences = defaultRestReminder;
  const depths = new Map<KeyPlacement, number>();
  const initialLayout: KeyboardLayout = layoutControl && isKeyboardLayout(layoutControl.value)
    ? layoutControl.value : defaultKeyboardLayout;
  const mouse = { ...mouseHomeFor(initialLayout) };
  const twig = new TwigMotion();
  const workstation = {
    twig: twig.tip,
    pressDepths: depths,
    mouse,
    mouseButtons: { ...emptyMouseButtonDepths },
    devicesFacePet: false,
    keyboardLayout: initialLayout,
  };
  let character = syncCharacter();

  function applySceneOpacity(): void {
    const percentage = passThroughHovered && exitStartedAt === null
      ? Math.min(baseOpacity, passThroughHoverOpacity)
      : baseOpacity;
    if (sceneOpacity !== percentage) {
      sceneOpacity = percentage;
      queueNativeFrame();
    }
    const opacity = String(percentage / 100);
    if (stage.style.opacity !== opacity) stage.style.opacity = opacity;
  }

  function setBaseOpacity(percentage: number): void {
    baseOpacity = percentage;
    applySceneOpacity();
  }

  function startPetDragging(): void {
    if (!tauri) return;
    void tauri.core.invoke('start_pet_dragging').catch((error: unknown) => {
      console.error('拖动桌宠窗口失败', error);
    });
  }

  function isCursorOnCharacter(cursor: PassThroughCursor): boolean {
    if (canvas.width <= 0 || canvas.height <= 0) return false;
    const x = Math.min(canvas.width - 1, Math.max(0, Math.floor(cursor.x * canvas.width)));
    const y = Math.min(canvas.height - 1, Math.max(0, Math.floor(cursor.y * canvas.height)));
    return ctx.getImageData(x, y, 1, 1).data[3] > 0;
  }

  function syncPassThroughHover(force = false): void {
    if (!passThroughCursor || exitStartedAt !== null) {
      lastHoverCheckAt = -Infinity;
      if (!passThroughHovered) return;
      passThroughHovered = false;
      applySceneOpacity();
      return;
    }
    const now = performance.now();
    if (!force && now - lastHoverCheckAt < passThroughHoverRecheckMs) return;
    lastHoverCheckAt = now;
    const hovered = isCursorOnCharacter(passThroughCursor);
    if (passThroughHovered === hovered) return;
    passThroughHovered = hovered;
    applySceneOpacity();
  }

  if (tauri) {
    const { core } = tauri;
    try {
      const settings = await core.invoke<PetSettings>('get_pet_settings');
      inputEnabled = settings.inputEnabled;
      if (settings.linuxInput !== undefined && settings.linuxInput !== 'wayland') {
        const buffer = document.createElement('canvas');
        const drawingContext = buffer.getContext('2d');
        if (drawingContext) {
          frameBuffer = buffer;
          ctx = drawingContext;
          displayContext.globalCompositeOperation = 'copy';
        }
      }
      character = settings.preferences.character;
      projectionEnabled = settings.preferences.keyProjection;
      restPreferences = settings.preferences.restReminder ?? defaultRestReminder;
      workstation.devicesFacePet = settings.preferences.devicesFacePet;
      passThroughCursor = settings.passThroughCursor ?? null;
      if (isKeyboardLayout(settings.preferences.keyboardLayout)) {
        workstation.keyboardLayout = settings.preferences.keyboardLayout;
        Object.assign(mouse, mouseHomeFor(workstation.keyboardLayout));
      }
      setBaseOpacity(settings.preferences.opacity);
    } catch (error) {
      console.error('读取桌宠设置失败', error);
    }
    canvas.tabIndex = 0;
    canvas.title = '移动鼠标让它看向光标，按住头顶揉一揉，按住左脸颊捏一捏，拖动身体或键盘移动桌宠，右键打开桌宠菜单';
    canvas.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      resetMouseButtons();
      clearMouseClickEffects(80);
      void core.invoke('open_pet_menu', { x: event.clientX, y: event.clientY }).catch((error: unknown) => {
        console.error('打开桌宠菜单失败', error);
        status.textContent = '打开桌宠菜单失败';
      });
    });
  } else {
    projectionControl.addEventListener('change', () => setProjectionEnabled(projectionControl.checked));
    layoutControl?.addEventListener('change', () => {
      if (isKeyboardLayout(layoutControl.value)) setKeyboardLayout(layoutControl.value);
    });
    characters.addEventListener('change', () => selectCharacter(syncCharacter()));
    // 鼠标选角后把方向键交回敲键预览。Tab 进入的单选组仍支持键盘切换。
    characters.addEventListener('click', event => {
      if (event.detail > 0 && event.target instanceof HTMLInputElement) event.target.blur();
    });
  }

  let selectedCharacter = character;
  let characterSwitch: { to: Character; startedAt: number; start: Tip } | null = null;
  let gazeKey: KeyPlacement | undefined;
  let windowVisible = true;
  function isHidden(): boolean {
    return document.hidden || !windowVisible;
  }

  let entranceStartedAt: number | null = isHidden() ? null : performance.now();
  const inputs = new Map<string, KeyMotion>();
  const motions = new Map<KeyPlacement, KeyMotion>();
  const mouseButtons: Record<MouseButton, MouseButtonMotion> = {
    left: { held: false, progress: 0, completingTap: false },
    right: { held: false, progress: 0, completingTap: false },
    middle: { held: false, progress: 0, completingTap: false },
  };
  const mouseClickEffects: MouseClickEffect[] = [];
  const left: HandMotion = { target: null, pose: null, from: null, travel: 1 };
  const right: HandMotion = { ...left };
  const headRub: HeadRubMotion = { x: 0, y: 0, amount: 0 };
  const cheekPinch: CheekPinchMotion = { x: 0, y: 0, amount: 0, returning: false };
  let headHitArea: HeadHitArea | null = null;
  let headRubGesture: HeadRubGesture | null = null;
  let cheekPinchGesture: HeadRubGesture | null = null;
  let pendingKeyTap: PendingKeyTap | null = null;
  const gaze = new CursorGaze();
  let gazeTarget: MousePosition | null = null;
  let gazeTimer: number | undefined;
  let pointer: MousePosition | null = null;
  let nativeMouse = false;
  let mouseIdleTimer: number | undefined;
  let leftMainUntil = -Infinity;
  let rightMainUntil = -Infinity;
  let typingIdleTimer: number | undefined;
  let typingLean = 0;
  let frameId: number | null = null;
  let previousTime = 0;
  let typingStartedAt = -Infinity;
  let lastKeyPressAt = -Infinity;
  let sweat: { startedAt: number; lastPressAt: number } | null = null;
  let sweatIdleTimer: number | undefined;
  let lastActivityAt = performance.now();
  let manualMouseWakeAt = 0;
  let activeIdle: { kind: IdleKind; startedAt: number; manual?: boolean } | null = null;
  let idleExit: IdleExit | null = null;
  let pendingSleep = false;
  let lastLongIdle: LongIdleKind | null = null;
  let lastShortIdleEndedAt = -Infinity;
  let shortIdleAttemptedForAt = -1;
  let shortIdleDelayMs = randomShortIdleDelay();
  let idleTimer: number | undefined;
  let idleTimerAt = Infinity;
  let restReminder: RestReminder | null = null;
  let restDueAt = Infinity;
  let restTimer: number | undefined;

  function clearRestTimer(): void {
    window.clearTimeout(restTimer);
    restTimer = undefined;
  }

  function armRestTimer(at: number): void {
    clearRestTimer();
    if (!Number.isFinite(at) || isHidden() || exitStartedAt !== null) return;
    const delay = Math.min(2_147_483_647, Math.max(1, Math.ceil(at - performance.now())));
    restTimer = window.setTimeout(() => {
      restTimer = undefined;
      if (performance.now() < at) armRestTimer(at);
      else render();
    }, delay);
  }

  function restartRestTimer(now: number): void {
    restDueAt = restPreferences.enabled ? now + restPreferences.minutes * 60_000 : Infinity;
    armRestTimer(restDueAt);
  }

  function finishRestReminder(now: number): void {
    if (!restReminder) return;
    restReminder = null;
    restButton.hidden = true;
    restartRestTimer(now);
  }

  function dismissRestReminder(now: number, stretch: boolean): void {
    if (restReminder?.phase !== 'rubbing' || activeIdle?.kind !== 'cheekRub') return;
    restReminder = { phase: 'closing', rubbingElapsedMs: now - activeIdle.startedAt, stretch };
    restButton.hidden = true;
    clearRestTimer();
    beginIdleExit(now);
    scheduleMotion();
  }

  function advanceRestReminder(now: number): boolean {
    if (isHidden() || exitStartedAt !== null || entranceStartedAt !== null) return false;
    if (restReminder?.phase === 'rubbing' && activeIdle?.kind === 'cheekRub') {
      if (restReminder.respondBy === null) {
        if (now - activeIdle.startedAt >= restReminderButtonDelayMs) {
          restReminder.respondBy = now + restReminderResponseMs;
          restButton.hidden = false;
          armRestTimer(restReminder.respondBy);
        }
      } else if (now >= restReminder.respondBy) {
        dismissRestReminder(now, false);
        return true;
      }
      return false;
    }
    if (restReminder) {
      if (activeIdle || idleExit) return false;
      if (restReminder.phase === 'closing' && restReminder.stretch) {
        restReminder = { phase: 'stretching' };
        startIdle('stretch', now, true);
        scheduleIdleTick(now);
        scheduleMotion();
        return true;
      }
      finishRestReminder(now);
      return false;
    }
    if (now < restDueAt || characterSwitch || selectedCharacter !== character || idleExit
      || isManualInteractionActive() || headRubGesture || cheekPinchGesture || pendingKeyTap) return false;
    if (activeIdle) {
      beginIdleExit(now);
    } else {
      restDueAt = Infinity;
      restReminder = { phase: 'rubbing', respondBy: null };
      stopCheekPinch(true);
      clearInput(true, true);
      startIdle('cheekRub', now, true);
      armRestTimer(now + restReminderButtonDelayMs);
      scheduleIdleTick(now);
    }
    scheduleMotion();
    return true;
  }

  function setRestPreferences(next = defaultRestReminder): void {
    if (restPreferences.enabled === next.enabled && restPreferences.minutes === next.minutes
      && restPreferences.condition === next.condition) return;
    restPreferences = next;
    const now = performance.now();
    if (!restReminder) restartRestTimer(now);
    else if (!next.enabled && restReminder.phase === 'rubbing') dismissRestReminder(now, false);
    else if (!next.enabled && restReminder.phase === 'closing') restReminder.stretch = false;
  }

  restButton.addEventListener('click', () => {
    if (restReminder?.phase !== 'rubbing' || restReminder.respondBy === null) return;
    const now = performance.now();
    dismissRestReminder(now, now < restReminder.respondBy);
    render();
  });
  for (const event of ['pointerenter', 'pointerleave', 'pointerdown', 'pointerup', 'focus', 'blur']) {
    restButton.addEventListener(event, () => {
      if (!restButton.hidden) scheduleMotion();
    });
  }

  function clearKeyProjections(): void {
    if (canvasProjections.length) {
      clearCanvasKeyProjections(canvasProjections);
      if (!isHidden()) queueMicrotask(render);
    }
    clearDomKeyProjections(projectionLayer);
  }

  function clearMouseClickEffects(recentMs?: number): void {
    if (!mouseClickEffects.length) return;
    if (recentMs === undefined) {
      mouseClickEffects.length = 0;
      return;
    }
    const cutoff = performance.now() - recentMs;
    for (let index = mouseClickEffects.length - 1; index >= 0; index--) {
      if (mouseClickEffects[index].startedAt >= cutoff) mouseClickEffects.splice(index, 1);
    }
  }

  function hasHeldMouseButton(): boolean {
    return mouseButtons.left.held || mouseButtons.right.held || mouseButtons.middle.held;
  }

  function resetMouseButtons(immediate = false): void {
    for (const button of mouseButtonOrder) {
      const motion = mouseButtons[button];
      motion.held = false;
      motion.completingTap = false;
      if (immediate) {
        motion.progress = 0;
        workstation.mouseButtons[button] = 0;
      }
    }
  }

  function setProjectionEnabled(enabled: boolean): void {
    projectionEnabled = enabled;
    if (!enabled) clearKeyProjections();
  }

  function setKeyboardLayout(next: KeyboardLayout): void {
    if (workstation.keyboardLayout === next) return;
    const prevHome = mouseHomeFor(workstation.keyboardLayout);
    const nextHome = mouseHomeFor(next);
    workstation.keyboardLayout = next;
    mouse.x = Math.max(nextHome.x - 10, Math.min(nextHome.x + 10, mouse.x + (nextHome.x - prevHome.x)));
    inputs.clear();
    motions.clear();
    twig.reset();
    depths.clear();
    gazeKey = undefined;
    finishKeyTap(false);
    clearKeyProjections();
    clearMouseClickEffects();
    if (left.target === 'mouse') left.from = null;
    else updateHand(left, null, 0);
    updateHand(right, null, 0);
    clearTypingIdle();
    scheduleMotion();
  }

  function currentDeskIdleAt(now: number): DeskIdlePose | null {
    if (activeIdle) {
      return deskIdlePoseAt(activeIdle.kind, now - activeIdle.startedAt, character);
    }
    if (idleExit) {
      const pose = deskIdleExitPoseAt(idleExit.from, now - idleExit.at);
      // 从摸鱼、玩手机直接接到入睡，避免中间闪回打字坐姿。
      const requested = idleExit.nextAction;
      const next = requested ?? (pendingSleep ? 'sleep' : undefined);
      if (next && selectedCharacter === character) {
        const offset = pose ? gestureHandoffMs(pose.pose) : 0;
        if (offset !== null) {
          idleExit = null;
          startIdle(next, now-offset, requested !== undefined);
          scheduleIdleTick(now);
          return deskIdlePoseAt(next, offset, character);
        }
      }
      if (!pose) {
        idleExit = null;
        // 从收手完成时重新计时，避免返回第一帧正好落在待机歪头的中段。
        settledAt = now;
      }
      return pose;
    }
    return null;
  }

  function pickLongIdle(): LongIdleKind {
    const next: LongIdleKind = lastLongIdle
      ? (lastLongIdle === 'fishing' ? 'phone' : 'fishing')
      : (Math.random() < 0.5 ? 'fishing' : 'phone');
    lastLongIdle = next;
    return next;
  }

  function nextShortIdleAt(): number {
    if (shortIdleAttemptedForAt === lastActivityAt) return Infinity;
    return Math.max(lastActivityAt + shortIdleDelayMs, lastShortIdleEndedAt + shortIdleCooldownMs);
  }

  function nextIdleWaitMs(now: number): number {
    const clock = new Date();
    const wait = Math.min(lastActivityAt + idleSchedule(clock).startMs, nextShortIdleAt()) - now;
    // 若等待跨过清晨 5 点，按常规时段重新判断，不重置已累计的空闲时间。
    if (clock.getHours() === 4) {
      const wallTimeMs = clock.getTime();
      return Math.min(wait, clock.setHours(5, 0, 0, 0) - wallTimeMs);
    }
    return wait;
  }

  function startIdle(kind: IdleKind, now: number, manual = false): void {
    activeIdle = manual ? { kind, startedAt: now, manual: true } : { kind, startedAt: now };
    if ((kind === 'fishing' || kind === 'phone') && restPreferences.enabled && restPreferences.condition === 'noFishing') {
      restartRestTimer(now);
    }
    pendingSleep = false;
    clearKeyProjections();
    clearMouseClickEffects();
    updateSceneLabel();
    status.textContent = restReminder?.phase === 'rubbing' ? restReminderAnnouncement : `${character}${idleDescriptions[kind]}`;
  }

  function beginIdleExit(now: number, queueSleep = false, keepManual = true): void {
    if (!activeIdle) return;
    const elapsedMs = now - activeIdle.startedAt;
    const manual = keepManual && Boolean(activeIdle.manual);
    if (isShortIdle(activeIdle.kind)) lastShortIdleEndedAt = now;
    const from = deskIdlePoseAt(activeIdle.kind, elapsedMs, character);
    if (from && queueSleep) from.pose.handoff = true;
    idleExit = from ? { at: now, from, manual } : null;
    const previousText = `${character}${idleDescriptions[activeIdle.kind]}`;
    activeIdle = null;
    pendingSleep = queueSleep;
    if (status.textContent === previousText || status.textContent === restReminderAnnouncement) status.textContent = '';
    updateSceneLabel();
  }

  function armIdleTimer(now: number, waitMs: number): void {
    const delay = Math.max(1, Math.ceil(waitMs));
    idleTimerAt = now + delay;
    idleTimer = window.setTimeout(updateIdleScene, delay);
  }

  function scheduleIdleTick(now: number): void {
    window.clearTimeout(idleTimer);
    idleTimer = undefined;
    idleTimerAt = Infinity;
    if (isHidden() || entranceStartedAt !== null || exitStartedAt !== null) return;

    if (!activeIdle) {
      if (pendingSleep || idleExit) return;
      armIdleTimer(now, nextIdleWaitMs(now));
      return;
    }

    if (restReminder?.phase === 'rubbing') {
      const elapsed = now - activeIdle.startedAt;
      const titleWait = reducedMotion.matches ? Infinity : restReminderTitleFrameMs - elapsed % restReminderTitleFrameMs;
      const nextFrameAt = now + Math.min(deskIdleFrameMs, titleWait);
      const time = performance.now();
      armIdleTimer(time, nextFrameAt - time);
      return;
    }

    if (isShortIdle(activeIdle.kind)) {
      const action = shortIdleActions[activeIdle.kind];
      const elapsed = now - activeIdle.startedAt;
      const remaining = action.durationMs - elapsed;
      if (remaining <= 0) {
        beginIdleExit(now);
        scheduleMotion();
        return;
      }
      scheduleMotion();
      armIdleTimer(now, remaining);
      return;
    }

    const elapsed = now - activeIdle.startedAt;
    // 手动选择的长动作持续循环，只有自动待机才会按空闲时间转入睡眠。
    const remaining = activeIdle.manual || activeIdle.kind === 'sleep'
      ? Infinity : lastActivityAt + idleSchedule().sleepMs - now;
    if (remaining <= 0) {
      beginIdleExit(now, true);
      scheduleMotion();
      return;
    }

    const enterMs = continuousMotionMs(activeIdle.kind);
    if (elapsed < enterMs) scheduleMotion();
    const wait = elapsed < enterMs ? enterMs - elapsed : deskIdleFrameMs;
    armIdleTimer(now, Math.min(wait, remaining));
  }

  function render(): void {
    drawFrame();
    syncPassThroughHover();
    if (frameBuffer) {
      if (canvasProjections.length) {
        ctx.save();
        ctx.setTransform(canvas.width / scene.width, 0, 0, canvas.height / scene.height, 0, 0);
        drawCanvasKeyProjections(ctx, canvasProjections, performance.now());
        ctx.restore();
      }
      // Replace the entire visible bitmap, including transparent pixels.
      displayContext.drawImage(frameBuffer, 0, 0);
      queueNativeFrame();
    }
  }

  function queueNativeFrame(): void {
    if (!tauri || !frameBuffer || !nativeFrameEnabled || isHidden()) return;
    nativeFrameDirty = true;
    if (nativeFrameTimer !== undefined || nativeFramePending) return;

    nativeFrameTimer = window.setTimeout(() => {
      nativeFrameTimer = undefined;
      void sendNativeFrame();
    }, 1000 / 30);
  }

  async function sendNativeFrame(): Promise<void> {
    if (!tauri || !frameBuffer || !nativeFrameDirty) return;
    nativeFrameDirty = false;
    nativeFramePending = true;
    try {
      const { width, height } = frameBuffer;
      const rgba = ctx.getImageData(0, 0, width, height).data;
      const packet = new Uint8Array(9 + rgba.length);
      const header = new DataView(packet.buffer);
      header.setUint32(0, width, true);
      header.setUint32(4, height, true);
      header.setUint8(8, sceneOpacity);
      packet.set(rgba, 9);
      await tauri.core.invoke('present_pet_frame', packet.buffer);
      nativeFrameVisible = true;
    } catch (error) {
      nativeFrameEnabled = false;
      console.error('呈现桌宠帧失败', error);
      if (nativeFrameVisible) {
        void tauri.core.invoke('present_pet_frame', new ArrayBuffer(0)).catch(console.error);
      }
    } finally {
      nativeFramePending = false;
      if (nativeFrameDirty) queueNativeFrame();
    }
  }

  // 间歇抬眼，在静止期用一个定时器唤醒。隐藏、输入或进入其他动作时停止。
  let glanceTimer: number | undefined;
  let settledAt = performance.now();
  function deskExpression(now: number) {
    if (reducedMotion.matches || isHidden()) return;
    const cycle = (now - settledAt) % 6900;
    const elapsed = cycle - 4780;
    glanceTimer = window.setTimeout(() => {
      glanceTimer = undefined;
      if (!isHidden() && frameId === null) render();
    }, elapsed < 0 ? -elapsed + 2 : character === '布布' && elapsed >= 195 ? 6902 - elapsed : 50);
    if (elapsed < 0) return;
    if (character === '布布') return { blink: bell(elapsed, 0, 85, 195) };
    const peek = plateau(elapsed, 0, 300, 1520, 2040);
    return {
      joy: 1 - peek,
      open: 1 - 0.80*peek + 0.67*bell(elapsed,940,1360,1750),
      wink: bell(elapsed, 850, 1010, 1230),
      tilt: 0.061*bell(elapsed, 40, 970, 2080),
      lift: 2.1*bell(elapsed,0,650,1690) - 1.5*bell(elapsed,1480,1780,2060),
    };
  }

  // 鼠标打断一二的歪头或布布的眨眼时，从刚刚画出的表情过渡到追看。
  let glance: Expression | undefined;
  let glanceAt = 0;
  function deskPose(now: number, tracking: Expression | undefined, relaxed: boolean) {
    if (relaxed) {
      glanceAt = now;
      glance = deskExpression(now);
      return glance;
    }
    if (!tracking || !glance || now - glanceAt >= 200 || reducedMotion.matches) {
      glance = undefined;
      return tracking;
    }
    const t = smoothStep((now - glanceAt)/200);
    return {
      ...tracking,
      tilt: mix(glance.tilt ?? 0, tracking.tilt ?? 0, t),
      lift: mix(glance.lift ?? 0, tracking.lift ?? 0, t),
      joy: mix(glance.joy ?? 1, tracking.joy ?? 1, t),
      wink: (glance.wink ?? 0)*(1-t),
      blink: mix(glance.blink ?? 0, tracking.blink ?? 0, t),
    };
  }

  function drawFrame(): void {
    window.clearTimeout(glanceTimer);
    const now = performance.now();
    if (frameBuffer) ctx.reset?.();
    ctx.setTransform(canvas.width / scene.width, 0, 0, canvas.height / scene.height, 0, 0);
    ctx.clearRect(0, 0, scene.width, scene.height);
    if (exitStartedAt !== null) {
      const elapsed = Math.min(now - exitStartedAt, exitMs);
      headHitArea = null;
      drawExit(ctx, elapsed, character, workstation, exitStart);
      return;
    }
    if (entranceStartedAt !== null) {
      const elapsed = now - entranceStartedAt;
      if (elapsed < twigEntranceMs) {
        headHitArea = null;
        drawEntrance(ctx, elapsed, character, workstation);
        return;
      }
      endEntrance(now);
    }
    updateCharacterSwitch(now);
    const sweatMotion = sweat && {
      elapsedMs: now - sweat.startedAt,
      opacity: 1 - Math.min(1, Math.max(0, (now - sweat.lastPressAt - rapidKeyGapMs) / sweatFadeMs)),
    };
    let deskIdle = currentDeskIdleAt(now);
    if (advanceRestReminder(now)) deskIdle = currentDeskIdleAt(now);
    if (!deskIdle && !activeIdle && pendingSleep && !characterSwitch && !isHidden()) {
      startIdle('sleep', now);
      deskIdle = currentDeskIdleAt(now);
      scheduleIdleTick(now);
    }
    const facing = gazeKey ? keyPosition(gazeKey, workstation.devicesFacePet).facing : 'left';
    if (characterSwitch) {
      headHitArea = null;
      drawCharacterSwitch(ctx, now - characterSwitch.startedAt, character, characterSwitch.to, workstation,
        characterSwitch.start);
      return;
    }
    if (cheekPinch.amount > 0) {
      headHitArea = drawCheekPinchFrame(ctx, workstation, character, cheekPinch, gaze.expression);
      return;
    }
    if (deskIdle?.kind === 'seatedPlay' && deskIdle.pose.action === 'cheekRub') {
      const reminder = restReminder;
      const exit = reminder?.phase === 'closing' && idleExit
        ? { elapsed: now - idleExit.at, duration: playExitMs }
        : null;
      const offset = reminder?.phase === 'rubbing' ? restReminderSceneOffset
        : exit ? restReminderSceneOffset * (1 - smoothStep(exit.elapsed / exit.duration)) : 0;
      ctx.save();
      ctx.translate(0, offset);
      headHitArea = drawBearScene(ctx,null,null,workstation,character,facing,headRub,null,undefined,1,deskIdle);
      ctx.restore();
      if (reminder?.phase === 'rubbing' && activeIdle) {
        drawRestReminderTitle(ctx, now - activeIdle.startedAt, reducedMotion.matches);
        if (reminder.respondBy !== null) {
          const bubbleElapsed = now - reminder.respondBy + restReminderResponseMs;
          drawRestReminderButton(ctx, restButton, reducedMotion.matches, bubbleElapsed);
        }
      } else if (reminder?.phase === 'closing' && exit) {
        drawRestReminderTitle(ctx, reminder.rubbingElapsedMs + exit.elapsed, reducedMotion.matches, exit.elapsed);
      }
      return;
    }
    const tracking = !deskIdle ? gaze.expression : undefined;
    const relaxed = !tracking && !deskIdle && !left.pose && !right.pose && !headRub.amount && !sweatMotion;
    if (!relaxed) settledAt = now;
    headHitArea = drawBearScene(ctx, left.pose, right.pose, workstation, character, facing, headRub, sweatMotion,
      undefined, 1, deskIdle, false, undefined, typingLean, deskPose(now, tracking, relaxed));
    drawMouseClickEffects(ctx, mouseClickEffects, character === '一二', now, scene.width);
  }

  function syncCharacter(): Character {
    return characters.querySelector<HTMLInputElement>('input:checked')?.value === '布布' ? '布布' : '一二';
  }

  function updateSceneLabel(): void {
    const label = exitStartedAt !== null ? `${character}正在蹬桌下班`
      : entranceStartedAt !== null ? `${character}正在从键盘后粗现`
      : characterSwitch ? `${character}正在交接给${characterSwitch.to}`
      : cheekPinchGesture ? `${character}正在被捏脸`
      : activeIdle === null ? `${character}坐在键盘上，用树枝敲键` : `${character}${idleDescriptions[activeIdle.kind]}`;
    canvas.setAttribute('aria-label', label);
  }

  // 出场动画只在这里结束：播完、切换角色或窗口隐藏时。
  function endEntrance(now = performance.now()): void {
    if (entranceStartedAt === null) return;
    entranceStartedAt = null;
    settledAt = now;
    lastActivityAt = now;
    updateSceneLabel();
  }

  function updateCharacterSwitch(now: number): void {
    if (!characterSwitch && selectedCharacter === character) return;

    if (reducedMotion.matches) {
      twig.reset();
      characterSwitch = null;
      idleExit = null;
      character = selectedCharacter;
      updateSceneLabel();
      status.textContent = `已选择${character}`;
      return;
    }

    if (characterSwitch && now - characterSwitch.startedAt >= characterSwitchMs) {
      character = characterSwitch.to;
      settledAt = now;
      characterSwitch = null;
      updateSceneLabel();
      status.textContent = `已选择${character}`;
    }
    // 快速切回时先完成当前交接，再按最后一次选择继续。
    if (!characterSwitch && selectedCharacter !== character && !currentDeskIdleAt(now)) {
      characterSwitch = { to: selectedCharacter, startedAt: now, start: { ...twig.tip } };
      twig.reset();
      updateSceneLabel();
      status.textContent = `正在切换到${selectedCharacter}`;
    }
  }

  function updateIdleScene(): void {
    window.clearTimeout(idleTimer);
    idleTimer = undefined;
    idleTimerAt = Infinity;
    if (isHidden() || entranceStartedAt !== null || exitStartedAt !== null) return;

    const now = performance.now();
    if (activeIdle === null) {
      if (pendingSleep || idleExit) {
        scheduleMotion();
        return;
      }
      if (advanceRestReminder(now)) {
        render();
        return;
      }
      // 移动鼠标时只记录时间，等到原来的定时器到期再按最新活动时间计算下一步。
      const { startMs, sleepMs } = idleSchedule();
      const idleMs = now - lastActivityAt;
      if (idleMs >= startMs) {
        startIdle(idleMs >= sleepMs ? 'sleep' : pickLongIdle(), now);
      } else if (now >= nextShortIdleAt()) {
        shortIdleAttemptedForAt = lastActivityAt;
        shortIdleDelayMs = randomShortIdleDelay();
        if (Math.random() < shortIdleTriggerChance) {
          startIdle(pickShortIdle(character), now);
        } else {
          scheduleIdleTick(now);
          return;
        }
      } else {
        scheduleIdleTick(now);
        return;
      }
    }
    render();
    scheduleIdleTick(now);
  }

  function isManualInteractionActive(): boolean {
    return Boolean(activeIdle?.manual || idleExit?.manual);
  }

  function triggerInteraction(kind: IdleKind): void {
    if (exitStartedAt !== null || isHidden() || characterSwitch) return;
    if (isShortIdle(kind)) {
      const action = shortIdleActions[kind];
      if ('ready' in action && !action.ready(character)) return;
    }
    const now = performance.now();
    endEntrance(now);
    finishRestReminder(now);
    stopCheekPinch(true);
    resetInput(true, true);
    lastActivityAt = now;
    // 从最后一次点选开始计时，收手和切换动画也计入缓冲时间。
    manualMouseWakeAt = isShortIdle(kind) ? 0 : now + manualMouseGraceMs;
    if (activeIdle) beginIdleExit(now);
    if (idleExit) {
      // 收手后直接衔接最后点选的动作，期间不重复捡起树枝。
      idleExit.nextAction = kind;
      idleExit.from.pose.handoff = true;
      idleExit.manual = true;
      scheduleIdleTick(now);
      scheduleMotion();
      return;
    }
    startIdle(kind, now, true);
    render();
    scheduleIdleTick(now);
    scheduleMotion();
  }

  function recordActivity(): void {
    if (inputEnabled) wakeFromIdle();
  }

  function wakeFromIdle(source: 'activity' | 'mouseMove' | 'keyDown' | 'force' = 'activity'): void {
    const now = performance.now();
    if (source === 'mouseMove' && now < manualMouseWakeAt && isManualInteractionActive()) return;
    lastActivityAt = now;
    if (isManualInteractionActive() && source !== 'force') {
      // 只接受真实移动和按键按下，忽略菜单关闭时的松键、松鼠标和零位移事件。
      const manualKind = activeIdle?.kind ?? idleExit?.nextAction;
      if (source === 'activity' || !manualKind || isShortIdle(manualKind)) return;
    }
    if (idleExit?.nextAction) {
      // 接续动作还在排队时收到唤醒输入，沿当前收手动画直接回到键盘。
      idleExit.nextAction = undefined;
      idleExit.manual = false;
      idleExit.from.pose.handoff = false;
    }
    if (pendingSleep && idleExit) idleExit.from.pose.handoff = false;
    pendingSleep = false;
    if (activeIdle !== null) {
      beginIdleExit(now, false, false);
      scheduleIdleTick(now);
      scheduleMotion();
      return;
    }
    if (!idleExit && idleTimer !== undefined && idleTimerAt > now + nextIdleWaitMs(now)) {
      scheduleIdleTick(now);
    }
  }

  function selectCharacter(next: Character): void {
    if (selectedCharacter === next) return;
    endEntrance();
    finishRestReminder(performance.now());
    wakeFromIdle('force');
    if (stopHeadRub()) scheduleMotion();
    if (stopCheekPinch(true)) scheduleMotion();
    finishKeyTap(false);
    canvas.classList.remove('head-rub-hover');
    clearGaze();
    selectedCharacter = next;
    clearKeyProjections();
    clearMouseClickEffects();
    render();
    if (characterSwitch) scheduleMotion();
  }

  function resizeCanvas(): void {
    const box = canvas.getBoundingClientRect();
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(box.width * scale));
    const height = Math.max(1, Math.round(box.height * scale));
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    if (frameBuffer) {
      if (frameBuffer.width !== width) frameBuffer.width = width;
      if (frameBuffer.height !== height) frameBuffer.height = height;
      // Assigning canvas width or height resets the display context state.
      displayContext.globalCompositeOperation = 'copy';
    }
    lastHoverCheckAt = -Infinity;
    render();
  }

  function keyForMousePaw(mouseActive: boolean): KeyMotion | null {
    let target: KeyMotion | null = null;
    // 右爪在画面左侧。交给鼠标后，按键剩余的回弹不再抢回这只爪。
    for (const motion of motions.values()) {
      if (keyHand(motion.key, workstation.devicesFacePet, motion.expandedMousePaw) !== 'left') continue;
      const finishingRelease = !mouseActive && left.target === motion.key;
      if (motion.holds > 0 || motion.completingTap || motion.progress > keyReleaseForMouse || finishingRelease) {
        target = motion;
      }
    }
    return target;
  }

  function updateScene(seconds: number, immediate = false): boolean {
    const { devicesFacePet, keyboardLayout } = workstation;
    const mouseActive = mouseIdleTimer !== undefined || hasHeldMouseButton();
    workstation.mouseButtons.left = mouseButtons.left.progress;
    workstation.mouseButtons.right = mouseButtons.right.progress;
    workstation.mouseButtons.middle = mouseButtons.middle.progress;
    const leftKeyMotion = keyForMousePaw(mouseActive);
    let leftTarget = keyTarget(leftKeyMotion, devicesFacePet, keyboardLayout);
    let rightTarget: KeyMotion | null = null;
    let activeKey: KeyPlacement | undefined;
    depths.clear();
    for (const [key, motion] of motions) {
      // 顺序按最近一次按下更新。每只爪优先照顾自己这侧最后按的键。
      if (keyHand(key, devicesFacePet, motion.expandedMousePaw) === 'right') rightTarget = motion;
      if (motion.holds > 0 || motion.completingTap) activeKey = key;
      const depth = pressDepthAt(motion.progress);
      if (depth > 0) depths.set(key, depth);
    }
    // 松键回弹时保持原朝向，避免在连续敲键之间闪回左侧。
    if (activeKey || motions.size === 0) gazeKey = activeKey;

    let mouseMoving = false;
    if (!leftTarget && (mouseActive || left.target === 'mouse')) {
      const goal = mouseActive ? 1 : 0;
      const swing = approach(left.pose?.swing ?? 0, goal, immediate ? 1 : 1 - Math.exp(-18 * seconds), 0.004);
      mouseMoving = swing !== goal;
      if (swing > 0) {
        const clickPress = Math.max(
          workstation.mouseButtons.left,
          workstation.mouseButtons.right,
          workstation.mouseButtons.middle,
        );
        leftTarget = {
          id: 'mouse',
          pose: {
            aim: mouseGripPoint(mouse, devicesFacePet, workstation.mouseButtons),
            swing,
            pressDepth: clickPress * 0.25,
            mouseGrip: 1,
          },
        };
      }
    }
    const leftMoving = updateHand(left, leftTarget, seconds);
    const rightMoving = updateHand(right, keyTarget(rightTarget, devicesFacePet, keyboardLayout), seconds);
    let typingGoal = 0;
    if (!mouseActive && !headRubGesture && !cheekPinchGesture) {
      const now = performance.now();
      const leftMain = leftKeyMotion ? isMainTypingKey(leftKeyMotion.key) : leftMainUntil > now;
      const rightMain = rightTarget ? isMainTypingKey(rightTarget.key) : rightMainUntil > now;
      if (leftMain && rightMain) typingGoal = 1;
    }
    const typingBlend = immediate ? 1 : 1 - Math.exp(-(typingGoal > typingLean ? 12 : 8) * seconds);
    typingLean = approach(typingLean, typingGoal, typingBlend, 0.004);
    const typingMoving = typingLean !== typingGoal;
    const rubX = headRubGesture?.offset.x ?? 0;
    const rubY = headRubGesture?.offset.y ?? 0;
    const rubAmount = headRubGesture ? 1 : 0;
    const rubBlend = immediate ? 1 : 1 - Math.exp(-(headRubGesture ? 24 : 16) * seconds);
    headRub.x = approach(headRub.x, rubX, rubBlend, 0.1);
    headRub.y = approach(headRub.y, rubY, rubBlend, 0.1);
    headRub.amount = approach(headRub.amount, rubAmount, rubBlend, 0.006);
    const headMoving = headRub.x !== rubX || headRub.y !== rubY || headRub.amount !== rubAmount;
    const pinchX = cheekPinchGesture?.offset.x ?? 0;
    const pinchY = cheekPinchGesture?.offset.y ?? 0;
    const pinchAmount = cheekPinchGesture ? 1 : 0;
    if (cheekPinchGesture) cheekPinch.returning = false;
    const pinchDragBlend = immediate ? 1 : 1 - Math.exp(-(cheekPinchGesture ? 24 : 20) * seconds);
    cheekPinch.x = approach(cheekPinch.x, pinchX, pinchDragBlend, 0.1);
    cheekPinch.y = approach(cheekPinch.y, pinchY, pinchDragBlend, 0.1);
    // 松手时先让脸颊顺着回弹落回第 0 帧，再平滑收回待机姿态。
    const settledToRest = cheekPinchGesture !== null || Math.hypot(cheekPinch.x, cheekPinch.y) < 10;
    const pinchAmountBlend = immediate ? 1 : 1 - Math.exp(-(cheekPinchGesture ? 14 : 13) * seconds);
    if (settledToRest) cheekPinch.amount = approach(cheekPinch.amount, pinchAmount, pinchAmountBlend, 0.005);
    if (cheekPinch.amount === 0) cheekPinch.returning = false;
    const pinchMoving = cheekPinch.x !== pinchX || cheekPinch.y !== pinchY || cheekPinch.amount !== pinchAmount;
    const twigMoving = !characterSwitch && !activeIdle && !idleExit
      && twig.advance(seconds, workstation, key => (motions.get(key)?.holds ?? 0) > 0, depths);
    // 收好道具后再起步追看鼠标，避免唤醒末帧突然扭头。
    const waking = idleExit !== null;
    const gazeMoving = gaze.advance(seconds, character, waking ? null : gazeTarget, immediate || reducedMotion.matches);
    render();
    // 唤醒的最后一帧才释放树枝，下一帧处理唤醒期间已经松开的短按。
    return (waking && !idleExit) || gazeMoving || twigMoving || leftMoving || rightMoving || mouseMoving || typingMoving || headMoving || pinchMoving;
  }

  function animate(time: number): void {
    frameId = null;
    if (isHidden() && exitStartedAt === null) {
      previousTime = 0;
      return;
    }
    const seconds = previousTime === 0 ? 1 / 60 : Math.min((time - previousTime) / 1_000, 0.05);
    previousTime = time;
    let keysMoving = false;

    for (const [key, motion] of motions) {
      const held = motion.holds > 0 ? 1 : 0;
      // 即使在首帧前松手，短敲也会先碰一次键帽，再开始回弹。
      const target = motion.completingTap ? 1 : held;
      const speed = target > motion.progress ? 19 : 17;
      motion.progress += (target - motion.progress) * (1 - Math.exp(-speed * seconds));
      if (motion.completingTap && motion.progress >= minTapProgress) motion.completingTap = false;
      if (!motion.completingTap && Math.abs(held - motion.progress) < 0.005) motion.progress = held;
      if (motion.progress === 0 && !motion.completingTap && !held) motions.delete(key);
      keysMoving ||= motion.completingTap || motion.progress !== held;
    }

    let mouseButtonsMoving = false;
    for (const button of mouseButtonOrder) {
      const motion = mouseButtons[button];
      const held = motion.held ? 1 : 0;
      const target = motion.completingTap ? 1 : held;
      const speed = target > motion.progress ? 26 : 18;
      motion.progress += (target - motion.progress) * (1 - Math.exp(-speed * seconds));
      if (motion.completingTap && motion.progress >= 0.92) motion.completingTap = false;
      if (!motion.completingTap && Math.abs(held - motion.progress) < 0.005) motion.progress = held;
      mouseButtonsMoving ||= motion.completingTap || motion.progress !== held;
    }

    const handsMoving = updateScene(seconds);
    const idleAnimating = !isHidden() && activeIdle !== null
      && time - activeIdle.startedAt < continuousMotionMs(activeIdle.kind);
    if (!isHidden() && (canvasProjections.length || mouseClickEffects.length || keysMoving || mouseButtonsMoving || handsMoving || sweat || idleExit || idleAnimating || pendingSleep || characterSwitch || entranceStartedAt !== null)
      || (exitStartedAt !== null && performance.now() - exitStartedAt < exitMs)) {
      scheduleMotion();
    }
    else {
      previousTime = 0;
      if (!isHidden() && !activeIdle && !idleExit && !pendingSleep) scheduleIdleTick(performance.now());
    }
  }

  function finishMotion(): void {
    if (frameId !== null) cancelAnimationFrame(frameId);
    frameId = null;
    previousTime = 0;
    updateScene(0, true);
    const idleAnimating = !isHidden() && activeIdle !== null
      && performance.now() - activeIdle.startedAt < continuousMotionMs(activeIdle.kind);
    if ((!isHidden() && (canvasProjections.length || mouseClickEffects.length || idleExit || idleAnimating || pendingSleep || characterSwitch || entranceStartedAt !== null))
      || exitStartedAt !== null) {
      scheduleMotion();
    }
  }

  function scheduleMotion(): void {
    if (isHidden() && exitStartedAt === null) return;
    if (frameId === null) frameId = requestAnimationFrame(animate);
  }

  function updateInput(motion: KeyMotion): void {
    status.textContent = `${character}${motion.holds > 0 ? '按下' : '松开'} ${motion.key.label} 键`;
    scheduleMotion();
  }

  function clearTypingIdle(): void {
    window.clearTimeout(typingIdleTimer);
    typingIdleTimer = undefined;
    leftMainUntil = -Infinity;
    rightMainUntil = -Infinity;
  }

  function noteHandKey(key: KeyPlacement, expandedMousePaw: boolean): void {
    const now = performance.now();
    const until = isMainTypingKey(key) && mouseIdleTimer === undefined && !hasHeldMouseButton() ? now + typingIdleDelayMs : -Infinity;
    if (keyHand(key, workstation.devicesFacePet, expandedMousePaw) === 'left') leftMainUntil = until;
    else rightMainUntil = until;
    window.clearTimeout(typingIdleTimer);
    typingIdleTimer = undefined;
    const nextExpiry = Math.min(
      leftMainUntil > now ? leftMainUntil : Infinity,
      rightMainUntil > now ? rightMainUntil : Infinity,
    );
    if (Number.isFinite(nextExpiry)) {
      typingIdleTimer = window.setTimeout(() => {
        typingIdleTimer = undefined;
        scheduleMotion();
      }, Math.ceil(nextExpiry - now));
    }
  }

  function clearSweat(): void {
    window.clearTimeout(sweatIdleTimer);
    sweatIdleTimer = undefined;
    sweat = null;
  }

  function recordKeyPress(): void {
    const now = performance.now();
    if (now - lastKeyPressAt > rapidKeyGapMs) typingStartedAt = now;
    lastKeyPressAt = now;
    if (now - typingStartedAt <= sweatDelayMs) return;

    sweat = { startedAt: sweat?.startedAt ?? now, lastPressAt: now };
    window.clearTimeout(sweatIdleTimer);
    sweatIdleTimer = window.setTimeout(() => {
      clearSweat();
      scheduleMotion();
    }, rapidKeyGapMs + sweatFadeMs);
  }

  function hold(source: string, key: KeyPlacement, fromKeyboard = false): void {
    if (inputs.has(source)) return;
    if (fromKeyboard) recordKeyPress();
    const motion = motions.get(key) ?? { key, holds: 0, progress: 0, completingTap: false, expandedMousePaw: false };
    inputs.set(source, motion);
    if (motion.holds++ > 0) {
      if (fromKeyboard) scheduleMotion();
      return;
    }
    if (!characterSwitch) {
      endEntrance();
      twig.strike(key);
    }
    motion.expandedMousePaw = mouseIdleTimer === undefined && !hasHeldMouseButton();
    motion.completingTap = true;
    noteHandKey(key, motion.expandedMousePaw);
    motions.delete(key);
    motions.set(key, motion);
    if (projectionEnabled && !characterSwitch && entranceStartedAt === null) {
      if (frameBuffer && nativeFrameEnabled) {
        addCanvasKeyProjection(canvasProjections, key, character, workstation.devicesFacePet, workstation.keyboardLayout);
      } else {
        showKeyProjection(projectionLayer, key, character, workstation.devicesFacePet, workstation.keyboardLayout);
      }
    }
    updateInput(motion);
  }

  function release(source: string): void {
    const motion = inputs.get(source);
    if (!motion) return;
    inputs.delete(source);
    if (--motion.holds === 0) {
      noteHandKey(motion.key, motion.expandedMousePaw);
      updateInput(motion);
    }
  }

  function preserveBrowserShortcut(event: KeyboardEvent): boolean {
    return event.code === 'Tab' || event.code === 'Escape' || event.metaKey || event.ctrlKey || event.altKey;
  }

  window.addEventListener('keydown', (event) => {
    if (!inputEnabled || exitStartedAt !== null) return;
    wakeFromIdle(event.repeat ? 'activity' : 'keyDown');
    if (isManualInteractionActive()) return;
    if (event.target instanceof Element && header.contains(event.target)
      && (event.code === 'Space' || event.code === 'Enter' || event.code.startsWith('Arrow'))) return;
    const key = keyForCode(event.code, workstation.keyboardLayout);
    if (!key) return;
    if (!preserveBrowserShortcut(event)) event.preventDefault();
    if (!event.repeat) hold(`key:${event.code}`, key, true);
  });

  window.addEventListener('keyup', (event) => {
    if (!inputEnabled || exitStartedAt !== null) return;
    recordActivity();
    const source = `key:${event.code}`;
    if (!inputs.has(source)) return;
    if (!preserveBrowserShortcut(event)) event.preventDefault();
    release(source);
  });

  function clearGaze(): void {
    window.clearTimeout(gazeTimer);
    gazeTimer = undefined;
    gazeTarget = null;
  }

  function trackCursor(point: MousePosition): void {
    if (headRubGesture || cheekPinchGesture || pendingKeyTap || characterSwitch || exitStartedAt !== null) return;
    if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return;
    gazeTarget = point;
    window.clearTimeout(gazeTimer);
    gazeTimer = window.setTimeout(() => {
      clearGaze();
      scheduleMotion();
    }, gazeHoldMs);
    scheduleMotion();
  }

  function resetPointer(): void {
    clearGaze();
    pointer = null;
    window.clearTimeout(mouseIdleTimer);
    mouseIdleTimer = undefined;
  }

  function refreshMouseIdleTimer(): void {
    window.clearTimeout(mouseIdleTimer);
    mouseIdleTimer = window.setTimeout(() => {
      mouseIdleTimer = undefined;
      scheduleMotion();
    }, mouseIdleDelayMs);
  }

  function setMouseButton(button: MouseButton, down: boolean): void {
    const motion = mouseButtons[button];
    if (down) {
      if (headRubGesture || cheekPinchGesture) return;
      clearTypingIdle();
      refreshMouseIdleTimer();
      if (!motion.held) {
        motion.held = true;
        motion.completingTap = true;
        if (!characterSwitch && entranceStartedAt === null && exitStartedAt === null) {
          addMouseClickEffect(mouseClickEffects, button, mouse, workstation.devicesFacePet, performance.now());
        }
        status.textContent = `${character}点击鼠标${mouseButtonLabels[button]}`;
      }
      scheduleMotion();
      return;
    }
    if (!motion.held) return;
    motion.held = false;
    refreshMouseIdleTimer();
    scheduleMotion();
  }

  function moveMouse(deltaX: number, deltaY: number): void {
    if (headRubGesture || cheekPinchGesture) return;
    clearTypingIdle();
    if (!keyForMousePaw(true)) {
      // 换算桌面上的相对位移，在键盘左侧给鼠标留一小块活动范围；键鼠反向时轨迹同步旋转 180°。
      const home = mouseHomeFor(workstation.keyboardLayout);
      const direction = workstation.devicesFacePet ? -1 : 1;
      const dx = direction * deltaX * scene.width / Math.max(1, canvas.clientWidth) * 0.18;
      const dy = direction * deltaY * scene.height / Math.max(1, canvas.clientHeight) * 0.18;
      mouse.x = Math.max(home.x - 10, Math.min(home.x + 10, mouse.x + dx));
      mouse.y = Math.max(home.y - 12, Math.min(home.y + 12, mouse.y + dy));
    }
    refreshMouseIdleTimer();
    scheduleMotion();
  }

  window.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || !inputEnabled) return;
    wakeFromIdle(event.movementX || event.movementY ? 'mouseMove' : 'activity');
    if (isManualInteractionActive()) return;
    if (cheekPinchGesture?.pointerId === event.pointerId) {
      if ((event.buttons & 1) === 0) {
        if (stopCheekPinch()) scheduleMotion();
        return;
      }
      if (!canvas.hasPointerCapture(event.pointerId)) canvas.setPointerCapture(event.pointerId);
      const point = scenePoint(event);
      const dx = point.x - cheekPinchGesture.start.x;
      const dy = point.y - cheekPinchGesture.start.y;
      const scale = Math.max(1, Math.hypot(dx, dy) / headRubRadius);
      cheekPinchGesture.offset = { x: dx / scale, y: dy / scale };
      scheduleMotion();
      return;
    }
    if (headRubGesture?.pointerId === event.pointerId) {
      if ((event.buttons & 1) === 0) {
        if (stopHeadRub()) scheduleMotion();
        return;
      }
      if (!canvas.hasPointerCapture(event.pointerId)) canvas.setPointerCapture(event.pointerId);
      const point = scenePoint(event);
      const dx = point.x - headRubGesture.start.x;
      const dy = point.y - headRubGesture.start.y;
      // 保留鼠标移动方向，限制拖出头部后颈部的摆幅。
      const scale = Math.max(1, Math.hypot(dx, dy) / headRubRadius);
      headRubGesture.offset = { x: dx / scale, y: dy / scale };
      scheduleMotion();
      return;
    }
    if (pendingKeyTap?.pointerId === event.pointerId) {
      if ((event.buttons & 1) === 0) {
        finishKeyTap(false);
      } else if (movedPastTap(event, pendingKeyTap.start)) {
        finishKeyTap(false);
        startPetDragging();
      }
      return;
    }
    const point = scenePoint(event);
    if (!petWindow && event.target === canvas) {
      canvas.classList.toggle('head-rub-hover', isOnHead(point) || isOnCheek(point));
    }
    trackCursor(point);
    if (nativeMouse) return;
    const next = { x: event.clientX, y: event.clientY };
    if (pointer && next.x === pointer.x && next.y === pointer.y) return;
    moveMouse(pointer ? next.x - pointer.x : 0, pointer ? next.y - pointer.y : 0);
    pointer = next;
  });

  document.documentElement.addEventListener('pointerleave', (event) => {
    if (event.pointerType !== 'mouse') return;
    recordActivity();
    if (nativeMouse || !pointer) return;
    resetPointer();
    scheduleMotion();
  });

  function scenePoint(event: PointerEvent): MousePosition {
    const box = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - box.left) * scene.width / box.width,
      y: (event.clientY - box.top) * scene.height / box.height,
    };
  }

  function hitTestHead(path: Path2D | undefined, point: MousePosition): boolean {
    if (!headHitArea || !path) return false;
    ctx.save();
    ctx.setTransform(headHitArea.transform);
    const hit = ctx.isPointInPath(path, point.x * canvas.width / scene.width, point.y * canvas.height / scene.height);
    ctx.restore();
    return hit;
  }

  function isOnHead(point: MousePosition): boolean {
    return hitTestHead(headHitArea?.path, point);
  }

  function isOnCheek(point: MousePosition): boolean {
    return hitTestHead(headHitArea?.cheek, point);
  }

  function stopHeadRub(): boolean {
    if (!headRubGesture) return false;
    const { pointerId } = headRubGesture;
    headRubGesture = null;
    if (canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId);
    canvas.classList.remove('head-rubbing');
    status.textContent = '';
    return true;
  }

  function stopCheekPinch(immediate = false): boolean {
    const hadGesture = cheekPinchGesture !== null;
    if (cheekPinchGesture) {
      const { pointerId } = cheekPinchGesture;
      cheekPinchGesture = null;
      if (canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId);
      canvas.classList.remove('head-rubbing');
      if (status.textContent === `正在捏${character}的脸`) status.textContent = '';
    }
    if (immediate) {
      const wasActive = cheekPinch.amount > 0;
      cheekPinch.x = 0;
      cheekPinch.y = 0;
      cheekPinch.amount = 0;
      cheekPinch.returning = false;
      if (wasActive || hadGesture) updateSceneLabel();
      return wasActive || hadGesture;
    }
    if (hadGesture) {
      cheekPinch.returning = true;
      updateSceneLabel();
    }
    return hadGesture;
  }

  function movedPastTap(event: MouseEvent, start: MousePosition): boolean {
    return Math.hypot(event.clientX - start.x, event.clientY - start.y) >= windowDragThreshold;
  }

  function finishKeyTap(tapped: boolean): void {
    if (!pendingKeyTap) return;
    const { pointerId, key } = pendingKeyTap;
    pendingKeyTap = null;
    if (canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId);
    if (tapped) {
      const source = `pointer:${pointerId}`;
      hold(source, key);
      release(source);
    }
  }

  if (!petWindow) canvas.addEventListener('pointerleave', () => canvas.classList.remove('head-rub-hover'));

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || (event.ctrlKey && navigator.platform.startsWith('Mac')) || exitStartedAt !== null) return;
    if (!inputEnabled || isManualInteractionActive()) {
      if (event.isPrimary) startPetDragging();
      return;
    }
    const point = scenePoint(event);
    const key = characterSwitch || entranceStartedAt !== null
      ? undefined : keyAtPoint(point.x, point.y, workstation.devicesFacePet, workstation.keyboardLayout);
    if (!key) {
      if (event.isPrimary && event.pointerType === 'mouse' && !activeIdle && !idleExit && isOnCheek(point)) {
        canvas.setPointerCapture(event.pointerId);
        cheekPinchGesture = { pointerId: event.pointerId, start: point, offset: { x: 0, y: 0 } };
        cheekPinch.returning = false;
        resetPointer();
        resetMouseButtons();
        clearMouseClickEffects(80);
        canvas.classList.remove('head-rub-hover');
        canvas.classList.add('head-rubbing');
        status.textContent = `正在捏${character}的脸`;
        updateSceneLabel();
        scheduleMotion();
      } else if (event.isPrimary && event.pointerType === 'mouse' && isOnHead(point)) {
        canvas.setPointerCapture(event.pointerId);
        headRubGesture = { pointerId: event.pointerId, start: point, offset: { x: 0, y: 0 } };
        resetPointer();
        resetMouseButtons();
        clearMouseClickEffects(80);
        canvas.classList.remove('head-rub-hover');
        canvas.classList.add('head-rubbing');
        status.textContent = `正在揉${character}的头`;
        scheduleMotion();
      } else if (event.isPrimary) {
        resetMouseButtons();
        clearMouseClickEffects(80);
        startPetDragging();
      }
      return;
    }
    clearMouseClickEffects(80);
    canvas.setPointerCapture(event.pointerId);
    if (petWindow && event.isPrimary && event.pointerType === 'mouse') {
      pendingKeyTap = { pointerId: event.pointerId, start: { x: event.clientX, y: event.clientY }, key };
    } else {
      hold(`pointer:${event.pointerId}`, key);
    }
  });
  const endPointer = (event: PointerEvent) => {
    if (cheekPinchGesture?.pointerId === event.pointerId && stopCheekPinch()) scheduleMotion();
    if (headRubGesture?.pointerId === event.pointerId && stopHeadRub()) scheduleMotion();
    if (pendingKeyTap?.pointerId === event.pointerId) {
      finishKeyTap(event.type === 'pointerup' && event.button === 0 && !movedPastTap(event, pendingKeyTap.start));
    }
    release(`pointer:${event.pointerId}`);
    if (!nativeMouse && event.pointerType === 'mouse') {
      const button = mouseButtonFromDom(event.button);
      if (button) setMouseButton(button, false);
    }
  };
  window.addEventListener('pointerup', endPointer);
  window.addEventListener('pointercancel', endPointer);
  window.addEventListener('pointerdown', (event) => {
    recordActivity();
    if (nativeMouse || event.pointerType !== 'mouse' || !inputEnabled || exitStartedAt !== null || isManualInteractionActive()) return;
    if (event.target instanceof Element && header.contains(event.target)) return;
    if (cheekPinchGesture || headRubGesture || pendingKeyTap || inputs.has(`pointer:${event.pointerId}`)) return;
    if (petWindow && event.button === 0 && event.target === canvas) return;
    const button = mouseButtonFromDom(event.button);
    if (!button) return;
    if (button === 'middle' && event.target === canvas) event.preventDefault();
    setMouseButton(button, true);
  });
  window.addEventListener('pointerup', recordActivity);
  window.addEventListener('wheel', recordActivity, { passive: true });
  canvas.addEventListener('lostpointercapture', (event) => {
    const isGesture = cheekPinchGesture?.pointerId === event.pointerId || headRubGesture?.pointerId === event.pointerId || pendingKeyTap?.pointerId === event.pointerId;
    if (!isGesture || (event.buttons & 1) === 0) endPointer(event);
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button !== 0) return;
    if (stopCheekPinch()) scheduleMotion();
    if (stopHeadRub()) scheduleMotion();
    if (pendingKeyTap) finishKeyTap(!movedPastTap(event, pendingKeyTap.start));
  });

  function clearInput(cancelGestures: boolean, resetNativeMouse: boolean): void {
    // 失焦或进入独占动作时清空输入来源，避免按键一直停在按下的状态。
    inputs.clear();
    motions.clear();
    twig.reset();
    typingStartedAt = -Infinity;
    lastKeyPressAt = -Infinity;
    clearSweat();
    clearTypingIdle();
    if (cancelGestures) {
      stopCheekPinch();
      stopHeadRub();
      finishKeyTap(false);
    }
    canvas.classList.remove('head-rub-hover');
    if (!nativeMouse || resetNativeMouse) {
      resetPointer();
      resetMouseButtons(true);
    }
  }

  function resetInput(cancelGestures = true, resetNativeMouse = false): void {
    clearInput(cancelGestures, resetNativeMouse);
    if (headRubGesture || cheekPinchGesture || cheekPinch.amount > 0) {
      scheduleMotion();
    } else {
      if (activeIdle === null) status.textContent = '';
      finishMotion();
    }
  }

  window.addEventListener('blur', () => resetInput());
  if (petWindow) {
    void petWindow.listen<boolean>('pet-input-enabled', ({ payload }) => {
      if (inputEnabled === payload) return;
      inputEnabled = payload;
      resetInput(true, true);
      clearKeyProjections();
      clearMouseClickEffects();
    });
    void petWindow.listen<PetPreferences>('pet-preferences', ({ payload }) => {
      setBaseOpacity(payload.opacity);
      if (workstation.devicesFacePet !== payload.devicesFacePet) {
        workstation.devicesFacePet = payload.devicesFacePet;
        const home = mouseHomeFor(workstation.keyboardLayout);
        mouse.x = 2 * home.x - mouse.x;
        mouse.y = 2 * home.y - mouse.y;
        finishKeyTap(false);
        clearKeyProjections();
        clearMouseClickEffects();
        if (left.target === 'mouse') left.from = null;
        else updateHand(left, null, 0);
        updateHand(right, null, 0);
        clearTypingIdle();
        scheduleMotion();
      }
      if (isKeyboardLayout(payload.keyboardLayout)) {
        setKeyboardLayout(payload.keyboardLayout);
      }
      setProjectionEnabled(payload.keyProjection);
      selectCharacter(payload.character);
      setRestPreferences(payload.restReminder);
    });
    void petWindow.listen<PassThroughCursor | null>('pet-pass-through-cursor', ({ payload }) => {
      passThroughCursor = payload;
      syncPassThroughHover(true);
    });
    void petWindow.listen<boolean>('pet-visible', ({ payload }) => {
      if (windowVisible === payload) return;
      windowVisible = payload;
      syncVisibility();
    });
    void petWindow.listen<PetAction>('pet-input', ({ payload }) => {
      if (payload.kind === 'reset') nativeMouse = false;
      if (!inputEnabled || isHidden() || exitStartedAt !== null) return;
      if (payload.kind === 'mouse' && (payload.dx || payload.dy)) wakeFromIdle('mouseMove');
      else if ((payload.kind === 'key' || payload.kind === 'backgroundKey') && payload.down) wakeFromIdle('keyDown');
      else if (payload.kind !== 'reset') recordActivity();
      if (isManualInteractionActive()) return;
      if (payload.kind === 'mouse') {
        nativeMouse = true;
        // Windows 端传入相对桌宠窗口的坐标，保留窗口外的负值和大于 1 的值。
        if (payload.cursor && (payload.dx || payload.dy)) {
          const [x, y] = payload.cursor;
          trackCursor({ x: x*scene.width, y: y*scene.height });
        }
        moveMouse(payload.dx, payload.dy);
      } else if (payload.kind === 'mouseButton') {
        nativeMouse = true;
        setMouseButton(payload.button, payload.down);
      } else if (payload.kind === 'reset') {
        resetInput(true, true);
      } else if (payload.kind === 'key' || payload.kind === 'backgroundKey') {
        const source = `background:${payload.code}`;
        if (!payload.down) {
          // 松开前可能已经把焦点切回桌宠。
          release(source);
        } else if (payload.kind === 'backgroundKey' || !document.hasFocus()) {
          const key = keyForCode(payload.code, workstation.keyboardLayout);
          if (key) hold(source, key, true);
        }
      }
    });
    void petWindow.listen<IdleKind>('pet-interact', ({ payload }) => {
      if (Object.hasOwn(idleDescriptions, payload)) triggerInteraction(payload);
    });
    void petWindow.listen('pet-exit', () => {
      if (exitStartedAt !== null) return;
      windowVisible = true;
      endEntrance();
      finishRestReminder(performance.now());
      wakeFromIdle('force');
      // 清空输入之前记住收手进度、枝尖和视线，让第一帧接上当前姿势。
      const now = performance.now();
      exitStart = {
        idle: idleExit && deskIdleExitPoseAt(idleExit.from, now - idleExit.at),
        tip: { ...twig.tip },
        gaze: gaze.expression ?? glance,
      };
      idleExit = null;
      exitStartedAt = now;
      stopCheekPinch(true);
      resetInput(true, true);
      clearKeyProjections();
      clearMouseClickEffects();
      clearRestTimer();
      syncPassThroughHover();
      updateSceneLabel();
      scheduleMotion();
    });
    window.addEventListener('focus', () => resetInput(false));
  }
  function syncVisibility(): void {
    if (isHidden()) {
      window.clearTimeout(glanceTimer);
      if (frameId !== null) {
        cancelAnimationFrame(frameId);
        frameId = null;
      }
      previousTime = 0;
      if (restReminder) {
        const now = performance.now();
        beginIdleExit(now);
        idleExit = null;
        finishRestReminder(now);
      }
      clearRestTimer();
      window.clearTimeout(idleTimer);
      idleTimer = undefined;
      idleTimerAt = Infinity;
      window.clearTimeout(nativeFrameTimer);
      nativeFrameTimer = undefined;
      nativeFrameDirty = false;
      endEntrance();
      stopCheekPinch(true);
      resetInput(true, true);
      clearKeyProjections();
      clearMouseClickEffects();
      return;
    }
    armRestTimer(restDueAt);
    render();
    updateIdleScene();
    if (characterSwitch || idleExit || pendingSleep || exitStartedAt !== null) scheduleMotion();
  }
  document.addEventListener('visibilitychange', syncVisibility);
  new ResizeObserver(resizeCanvas).observe(canvas);
  window.addEventListener('resize', resizeCanvas);
  restartRestTimer(performance.now());
  updateSceneLabel();
  resizeCanvas();
  if (entranceStartedAt !== null) scheduleMotion();
  updateIdleScene();
}
