import { drawBearScene, drawWorkstation, type Character, type Workstation } from './bearScene';
import { drawBubuRider } from './bubuExit';
import { bell, clamp, easeOutBack, mix, plateau } from './drawUtils';
import type { DeskIdlePose } from './idleActions';
import { brush, type Pen } from './illustration';
import { drawKeyboard } from './keyboard';
import { drawMouse } from './mouse';
import { drawOxRider } from './oxExit';
import type { Expression } from './roundPose';
import { ramp } from './seatedGesture';
import { drawTwigPet, retractTwig, seat, type Tip } from './twigDesk';

export const exitMs = 2_700;
const ink = '#341312';

// 矢量「下班」手写笔触（在原始 240×240 GIF 坐标系中定位，避免低清位图白边与闪烁）。
const xiabanStrokes = new Path2D([
  // 下
  'M 14 49 Q 29 48 45 48',
  'M 29.5 49 Q 29.8 65 30.2 80',
  'M 35 59 Q 39.5 61.5 43.5 65',
  // 班：左「王」
  'M 10 101 Q 16.5 100.5 23 100',
  'M 11 113 Q 17 113 23 113',
  'M 17 101 L 17.5 126.5',
  'M 11 128 Q 17.5 127 24.5 125.5',
  // 班：中「丶」与竖撇
  'M 28.5 107.5 L 28.5 115.5',
  'M 35 94 Q 34 114 32 130.5',
  // 班：右「王」
  'M 39.5 101.5 Q 46.5 101 52.5 100.5',
  'M 39 113.5 Q 46.5 113 53.5 113',
  'M 46.5 102 Q 46.2 114 45.5 127',
  'M 38.5 128 Q 47 127.5 55.5 127.5',
].join(' '));

export interface ExitStart {
  idle?: DeskIdlePose | null;
  tip: Tip;
  gaze?: Expression;
}

const gatherAt = 210;
const kickAt = 780;
const landAt = 1490;
const departAt = 1850;

// 退出可能发生在收鱼竿、放杯子或敲键途中，接着原先的动作收手。
function settle(ctx: Pen, character: Character, desk: Workstation, start: ExitStart | undefined, u: number): void {
  const idle = start?.idle;
  if (idle) {
    const exit = mix(idle.pose.exit,1,u);
    const pose = { ...idle };
    pose.pose = { ...idle.pose, exit };
    drawBearScene(ctx,null,null,desk,character,'left',{ x:0,y:0,amount:0 },null,undefined,1,pose);
    return;
  }
  const gaze = start?.gaze;
  const weight = 1-ramp(u,0,1);
  const tip = start?.tip ?? desk.twig;
  drawWorkstation(ctx,desk,character);
  drawTwigPet(ctx,character,tip && retractTwig(tip,u),undefined,{
    joy: mix(1,gaze?.joy ?? 1,weight), wink: (gaze?.wink ?? 0)*weight,
    lookX: (gaze?.lookX ?? 0)*weight, lookY: (gaze?.lookY ?? 0)*weight,
    tilt: (gaze?.tilt ?? 0)*weight, lift: (gaze?.lift ?? 0)*weight, blink: (gaze?.blink ?? 0)*weight,
  });
}

function kickDesk(ctx: Pen, character: Character, desk: Workstation, t: number, press: number): void {
  const { pressDepths, mouse, devicesFacePet, keyboardLayout, mouseButtons } = desk;
  const slide = clamp((t-kickAt)/450);
  if (slide < 1) {
    ctx.save();
    ctx.translate(320-102*slide,390+press+131*slide+166*slide*slide);
    ctx.rotate(-0.31*slide);
    ctx.translate(-320,-390);
    drawKeyboard(ctx,pressDepths,character,devicesFacePet,keyboardLayout);
    ctx.restore();
  }
  const hop = clamp((t-kickAt-45)/435);
  if (hop < 1) {
    ctx.save();
    ctx.translate(mouse.x-123*hop,mouse.y-160*hop+334*hop*hop);
    ctx.rotate(-1.26*hop);
    ctx.translate(-mouse.x,-mouse.y);
    drawMouse(ctx,mouse,character === '一二',devicesFacePet,mouseButtons);
    ctx.restore();
  }
}

function cloud(ctx: Pen, t: number, squash: number, ox: boolean): void {
  if (t <= 1080) return;
  const form = easeOutBack((t-1080)/375,1.25);
  ctx.save();
  ctx.translate(0,2+17*(1-form));
  ctx.scale(form*(1+0.09*squash),form*(1-0.22*squash));
  const { shape, line, fade } = brush(ctx,ink,5.3);
  shape('M-97 10 C-88 -18 -65 -17 -49 -10 C-35 -46 16 -46 32 -22 C53 -42 96 -28 96 -5 C134 -10 136 34 105 36 Q83 41 57 36 C38 63 2 56 -11 43 Q-39 59 -67 37 Q-117 45 -148 13 Q-123 20 -97 10 Z',
    ox ? fade(0,-20,0,73,'#f2ffff','#91d8e9') : fade(0,-20,0,73,'#fff6bd','#ffc352'));
  line('M46 43 C68 21 38 6 27 21 Q20 32 35 31 M97 -3 Q80 -2 82 11 M-71 36 Q-57 23 -74 15',4.4,ox ? '#43879c' : '#b45c2b');
  line('M-88 6 Q-79 -8 -61 -6 M104 6 Q117 8 115 17',5,'#fffbea');
  ctx.restore();
}

function sparkle(ctx: Pen, x: number, y: number, size: number, t: number, at: number): void {
  const p = clamp((t-at)/480);
  if (p === 0 || p === 1) return;
  const radius = size*Math.sin(Math.PI*p);
  ctx.save();
  ctx.translate(x,y-27*p);
  ctx.rotate(p-0.5);
  ctx.scale(radius,radius);
  brush(ctx,ink,0.21).shape('M0 -1.2 Q0 0 1 0 Q0 0 0 1.2 Q0 0 -1 0 Q0 0 0 -1.2 Z','#ffdb66');
  ctx.restore();
}

function title(ctx: Pen, t: number, lettering: Path2D): void {
  const end = ramp(t,2020,2420);
  if (t <= 858 || t >= 2660) return;
  ctx.save();
  ctx.translate(136+116*end,219+5*Math.sin((t-960)/170)-32*end);
  ctx.rotate(-0.105+0.06*end);
  ctx.globalAlpha *= 1-ramp(t,2420,2660);
  ctx.scale(1+0.06*end,1+0.06*end);
  ctx.lineJoin = ctx.lineCap = 'round';
  // 沿用原来的手写笔迹，两个字错开弹出。
  for (const [delay,y] of [[858,64],[990,113]]) {
    if (t <= delay) continue;
    const pop = easeOutBack((t-delay)/286,1.65);
    ctx.save();
    ctx.translate(0,(y-89)*2.48);
    ctx.scale(pop*2.48,pop*2.48);
    ctx.beginPath();
    ctx.rect(-32,-24,64,48);
    ctx.clip();
    ctx.translate(-32,-y);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 7.6;
    ctx.stroke(lettering);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.6;
    ctx.stroke(lettering);
    ctx.restore();
  }
  sparkle(ctx,-62,-91,13,t,948);
  sparkle(ctx,74,67,10,t,1120);
  sparkle(ctx,65,-70,12,t,2060);
  sparkle(ctx,-84,84,10,t,2190);
  ctx.restore();
}

function liftOff(ctx: Pen, t: number, character: Character, desk: Workstation): void {
  const ox = character === '一二';
  const crouch = bell(t,gatherAt,620,834);
  const press = 5*crouch+4*bell(t,690,kickAt,915);
  const squash = bell(t,1380,landAt+50,1680);
  const push = bell(t,650,843,1040);
  const jump = bell(t,710,1115,landAt);
  const land = ramp(t,1080,landAt);
  const takeoff = clamp((t-departAt)/514);
  const travel = takeoff*takeoff;
  const drift = ramp(t,730,1410);
  const scale = 1 - 0.315*ramp(t,645,1130) + 0.095*land - 0.23*travel;
  const x = 334-7*crouch + 61*drift - 16*bell(t,1550,1880,2130) + 362*travel;
  const y = 359+press-90*jump - 39*bell(t,1570,1770,2070) - 19*land - 133*travel;
  const tilt = -0.03*crouch + 0.123*bell(t,723,1120,1490) - 0.08*bell(t,1370,1620,1850) + 0.18*ramp(t,1740,2140);
  if (t < 1240) kickDesk(ctx,character,desk,t,press);
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(scale,scale);
  // 祥云从右下方迎上来，落座后再与身体一起回弹、飞走。
  ctx.save();
  const approach = 1-ramp(t,1080,landAt);
  ctx.translate(78*approach,(340-y)/scale*(1-ramp(t,1440,landAt))+14*approach);
  cloud(ctx,t,squash,ox);
  ctx.restore();
  const contact = 1-ramp(t,726,803);
  if (contact > 0) {
    ctx.save();
    ctx.globalAlpha *= contact;
    ctx.translate(10*seat.scale,-11*seat.scale);
    ctx.rotate(0.047);
    brush(ctx,ink,1).dot(0,0,152*seat.scale,10*seat.scale,'#66312437');
    ctx.restore();
  }
  ctx.rotate(tilt);
  ctx.scale(seat.scale*(1+0.037*crouch+0.042*squash-0.022*push),
    seat.scale*(1-0.106*crouch-0.07*squash+0.027*push));
  ctx.translate(-344,-531);
  const sail = ramp(t,departAt,2230);
  if (ox) drawOxRider(ctx,t,crouch,squash,sail);
  else drawBubuRider(ctx,t,crouch,squash,sail);
  ctx.restore();
  sparkle(ctx,238,389,14,t,772);
  sparkle(ctx,291,414,9,t,813);
  sparkle(ctx,517,403,11,t,795);
  const heart = plateau(t,1460,1660,1810,1960);
  if (heart > 0) {
    ctx.save();
    ctx.translate(533,143-57*ramp(t,1460,1960));
    ctx.rotate(0.21);
    ctx.scale(heart,heart);
    const { shape, line } = brush(ctx,ink,4.6);
    shape('M0 15 C-39 -6 -11 -28 0 -12 C12 -29 40 -7 0 15 Z','#ff8e88');
    line('M-11 -5 Q-11 -9 -8 -9',3,'#fff3ce');
    ctx.restore();
  }
  sparkle(ctx,252,370,10,t,1920);
  sparkle(ctx,324,341,14,t,1990);
  sparkle(ctx,463,305,9,t,2080);
}

// 收道具的剩余时间从同一个退出时段里分配，保持与桌面端关窗时间一致。
export function drawExit(ctx: Pen, elapsedMs: number, character: Character, desk: Workstation, start?: ExitStart): void {
  const elapsed = clamp(elapsedMs,0,exitMs);
  const prepare = start?.idle ? 515*(1-start.idle.pose.exit) : gatherAt;
  if (elapsed < prepare) {
    settle(ctx,character,desk,start,elapsed/prepare);
    return;
  }
  const t = mix(gatherAt,exitMs,(elapsed-prepare)/(exitMs-prepare));
  if (t < 2570) liftOff(ctx,t,character,desk);
  title(ctx,t,xiabanStrokes);
}
