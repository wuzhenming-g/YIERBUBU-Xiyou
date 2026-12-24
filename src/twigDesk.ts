import type { Character, HeadHitArea, HeadRubMotion, Workstation } from './bearScene';
import { drawSeated } from './bubu';
import { drawSeatedOx } from './duo';
import type { Expression } from './roundPose';
import { restGrip, type SeatedPose } from './twigArm';
import { bell, clamp, mix, oval, smoothStep } from './drawUtils';
import type { Pen } from './illustration';
import { keyPoint, type KeyPlacement } from './keyboard';

// 画圈立绘的脚掌、虎口与枝尖都在同一套原画坐标里。
const scale = 0.657;
export const seat = { x: 334 - 344*scale, y: 359 - 531*scale, scale };
const rest = { x: seat.x + restGrip.tipX*scale, y: seat.y + restGrip.tipY*scale, reach: 0, impact: 0 };

// 两眼中点和眼睛的移动范围使用坐姿立绘坐标。头会跟过去，眼睛只需移动一小段。
const eyes = {
  布布: { x: 283, y: 291, spanX: 16, spanY: 10 },
  一二: { x: 381, y: 266, spanX: 12, spanY: 9 },
};

const neckX = 316;
const liftScale = 0.36;

// 临界阻尼的解析解。保留转向时的速度，在不同帧率下都能平滑起步、刹停。
class GazeAxis {
  value = 0;
  private velocity = 0;

  advance(target: number, seconds: number, rate: number, immediate: boolean): boolean {
    const offset = this.value - target;
    const slope = this.velocity + rate*offset;
    const decay = Math.exp(-rate*seconds);
    this.value = target + (offset + slope*seconds)*decay;
    this.velocity = (this.velocity - rate*slope*seconds)*decay;
    if (immediate || (Math.abs(this.value-target) < 0.001 && Math.abs(this.velocity) < 0.012)) {
      this.value = target;
      this.velocity = 0;
      return false;
    }
    return true;
  }
}

export class CursorGaze {
  private readonly lookX = new GazeAxis();
  private readonly lookY = new GazeAxis();
  private readonly turn = new GazeAxis();
  private readonly nod = new GazeAxis();
  private readonly attention = new GazeAxis();
  private trackingTime = 0;
  expression?: Expression;

  advance(seconds: number, character: Character, point: { x: number; y: number } | null, immediate = false): boolean {
    const eye = eyes[character];
    const dx = point ? point.x - (seat.x + eye.x*scale) : 0;
    const dy = point ? point.y - (seat.y + eye.y*scale) : 0;
    const distance = Math.hypot(128, dx, dy);
    const x = dx/distance, y = dy/distance;

    // 眼睛先看，头稍后跟上。减少动态效果时只更新视线。
    const eyeRate = point ? 34 : 17;
    const headRate = point ? 13 : 11;
    const movingX = this.lookX.advance(x, seconds, eyeRate, immediate);
    const movingY = this.lookY.advance(y, seconds, eyeRate, immediate);
    const turning = this.turn.advance(immediate ? 0 : x, seconds, headRate, immediate);
    const nodding = this.nod.advance(immediate ? 0 : y, seconds, headRate, immediate);
    const focusing = this.attention.advance(point ? 1 : 0, seconds, point ? 26 : 13, immediate);
    const moving = movingX || movingY || turning || nodding || focusing;

    // 持续追看时偶尔眨眼。静止后无需为等待下一次眨眼而持续重绘。
    this.trackingTime = point && !immediate ? this.trackingTime + seconds : 0;
    const blink = bell((this.trackingTime + (character === '布布' ? 0 : 0.54)) % 4.2, 2.75, 2.83, 2.95);
    const tilt = this.turn.value * 0.054;
    // 两张脸的朝向不同，补偿绕颈部转动时眼睛中点的高低差。
    const lift = ((eye.x-neckX)*Math.sin(tilt) - 6*this.nod.value)*liftScale;
    this.expression = this.attention.value || moving ? {
      lookX: eye.spanX*this.lookX.value, lookY: eye.spanY*this.lookY.value,
      tilt, lift, blink, joy: 1-this.attention.value,
    } : undefined;
    return moving || blink > 0;
  }
}

export type Tip = typeof rest;

function arc(from: Tip, to: Tip, u: number, rise: number): Tip {
  const p = smoothStep(u);
  return {
    x: mix(from.x, to.x, p),
    y: mix(from.y, to.y, p) - rise*4*u*(1-u),
    reach: mix(from.reach, to.reach, p),
    impact: from.impact*(1-p),
  };
}

export function retractTwig(from: Tip, progress: number): Tip {
  return arc(from, rest, clamp(progress), 42*from.reach);
}
type Stage = 'rest' | 'swing' | 'touch' | 'return';

export class TwigMotion {
  readonly tip = { ...rest };
  private start = { ...rest };
  private pending: KeyPlacement[] = [];
  private target?: KeyPlacement;
  private stage: Stage = 'rest';
  private elapsed = 0;
  private duration = 0;

  reset(): void {
    this.stage = 'rest';
    this.pending.length = 0;
    this.target = undefined;
    Object.assign(this.tip, rest);
  }

  strike(key: KeyPlacement): void {
    // 单枝逐键敲击。极快连打时优先赶上最新的输入，避免停手后仍在补动作。
    if (this.pending.length >= 3) this.pending.shift();
    this.pending.push(key);
  }

  private begin(stage: Stage, duration: number): void {
    this.start = { ...this.tip };
    this.stage = stage;
    this.elapsed = 0;
    this.duration = duration;
  }

  advance(seconds: number, desk: Workstation, held: (key: KeyPlacement) => boolean,
    depths: Map<KeyPlacement, number>): boolean {
    // 避免普通爪子的按压动画比树枝先到，短按时一个键只亮一次。
    if (this.stage === 'swing' && this.target) depths.delete(this.target);
    for (const key of this.pending) depths.delete(key);
    if (this.pending.length && (this.stage === 'rest' || this.stage === 'return'
      || (this.stage === 'touch' && this.elapsed >= 0.032))) {
      this.target = this.pending.shift();
      this.begin('swing', this.tip.reach < 0.5 ? 0.122 : 0.092);
    }
    if (this.stage === 'rest' || !this.target) return false;
    this.elapsed += seconds * (1 + this.pending.length*0.55);
    const key = this.target;
    const { x, y } = keyPoint(key, 1, desk.devicesFacePet, desk.keyboardLayout);
    if (this.stage === 'swing') {
      Object.assign(this.tip, arc(this.start, { x, y, reach: 1, impact: 0 },
        clamp(this.elapsed/this.duration), 24 + 15*(1-this.start.reach)));
      if (this.elapsed < this.duration) return true;
      this.begin('touch', 0.074);
    }
    if (this.stage === 'touch') {
      depths.set(key, 1);
      Object.assign(this.tip, { x, y, reach: 1, impact: 1 - smoothStep(this.elapsed/this.duration) });
      if (this.elapsed < this.duration || this.pending.length) return true;
      if (held(key)) return false;
      this.begin('return', 0.235);
    }
    Object.assign(this.tip, retractTwig(this.start, this.elapsed/this.duration));
    if (this.elapsed < this.duration) return true;
    this.reset();
    return false;
  }
}

const head = new Path2D();
head.ellipse(333, 204, 198, 180, 0, 0, Math.PI*2);
const cheek = new Path2D();
cheek.ellipse(184, 324, 45, 41, 0, 0, Math.PI*2);

function contact(ctx: Pen, { x, y, impact }: Tip): void {
  if (!impact) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha *= impact;
  ctx.strokeStyle = '#e69332';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  for (const angle of [-1.22, -0.55, 0.16]) {
    const r = 16 - impact*6;
    ctx.beginPath();
    ctx.moveTo(r*Math.cos(angle), r*Math.sin(angle));
    ctx.lineTo((r+6)*Math.cos(angle), (r+6)*Math.sin(angle));
    ctx.stroke();
  }
  ctx.restore();
}

export function drawSeatedPet(ctx: Pen, character: Character, pose: SeatedPose): void {
  if (character === '一二') drawSeatedOx(ctx, pose);
  else drawSeated(ctx, false, pose);
}

export function drawTwigPet(
  ctx: Pen, character: Character, tip: Tip = rest, rub?: HeadRubMotion, expression?: Expression,
  pull?: SeatedPose['cheek'],
): HeadHitArea {
  const { reach, impact } = tip;
  const slide = clamp((tip.x-rest.x)*0.135, -14, 49);
  const x = seat.x + slide;
  const y = seat.y + 0.047*slide;
  const lean = (tip.x-316)/260;
  const handX = x + restGrip.x*scale, handY = y + restGrip.y*scale;
  const dx = tip.x-handX, dy = tip.y-handY;
  const distance = Math.hypot(dx, dy);
  const extension = clamp((distance - 77)*0.56, -19, 145) / Math.max(1, distance);
  const tilt = (expression?.tilt ?? 0)*(1-reach)*180/Math.PI;
  const lift = (expression?.lift ?? 0)*(1-reach)/liftScale;
  const pose: SeatedPose = {
    cheek: pull,
    focus: Math.max(reach, 1 - (expression?.joy ?? 1)),
    wink: expression?.wink,
    head: new DOMMatrix()
      .translate(neckX + lean*reach*9 + (rub?.x ?? 0)*0.18, 374 - lift + (rub?.y ?? 0)*0.14 + 6*reach + 5*impact)
      .rotate(tilt + lean*4.3*reach + (rub?.x ?? 0)*0.058)
      .translate(-neckX, -374),
    // 落枝时先看键帽，收枝时再接回鼠标所在方向。
    lookX: mix(expression?.lookX ?? 0, lean*11, reach),
    lookY: mix(expression?.lookY ?? 0, 6, reach),
    blink: Math.max(expression?.blink ?? 0, rub?.amount ?? 0),
    grip: reach > 0 ? {
      x: restGrip.x + dx*extension/scale,
      y: restGrip.y + (dy*extension - 7*reach + 5*impact)/scale,
      tipX: (tip.x-x)/scale, tipY: (tip.y-y)/scale,
    } : undefined,
  };
  const hit = drawOnKeyboard(ctx, x, y, () => {
    drawSeatedPet(ctx, character, pose);
    return pose.head;
  });
  contact(ctx, tip);
  return hit;
}

// 互动沿用打字时的位置、比例、投影和头部命中区域。
export function drawOnKeyboard(ctx: Pen, x: number, y: number, draw: () => DOMMatrix, shadow = 1): HeadHitArea {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.save();
  ctx.globalAlpha *= shadow;
  ctx.translate(354, 520);
  ctx.rotate(0.047);
  ctx.fillStyle = '#66312437';
  oval(ctx, 0, 0, 152, 10);
  ctx.restore();
  const headPose = draw();
  const transform = ctx.getTransform().multiply(headPose);
  ctx.restore();
  return { path: head, cheek, transform };
}
