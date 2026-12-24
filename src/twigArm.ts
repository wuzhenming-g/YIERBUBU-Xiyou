import { brush, type Pen } from './illustration';

export interface ArmColors {
  ink: string;
  fur: string;
  sleeve: string;
}

export function drawThumb(ctx: Pen, { ink, fur }: ArmColors): void {
  const { shape, line } = brush(ctx, ink, 6);
  shape('M185 390 Q178 399 171 398 Q161 404 175 413 L169 422 L188 421',fur,0);
  line('M177 394 Q160 401 175 414',7.7);
}

export interface SeatedPose {
  head: DOMMatrix;
  cheek?: { x: number; y: number };
  focus?: number;
  wink?: number;
  lookX?: number;
  lookY?: number;
  blink?: number;
  grip?: { x: number; y: number; tipX: number; tipY: number };
}

type Grip = NonNullable<SeatedPose['grip']>;
export const restGrip: Grip = { x: 161, y: 404, tipX: 137, tipY: 519 };

export function drawSleeve(ctx: Pen, grip: Grip, { ink, sleeve }: ArmColors): void {
  // 宽度沿手臂的法线展开，越过身体中线时袖子也不会翻折。
  const shoulderX = 226, shoulderY = 362;
  const dx = grip.x - shoulderX, dy = grip.y - shoulderY;
  const inset = 14 / Math.max(34, Math.hypot(dx, dy));
  ctx.beginPath();
  ctx.moveTo(shoulderX, shoulderY);
  ctx.quadraticCurveTo(shoulderX + dx*0.42 - 5, shoulderY + dy*0.67 + 6,
    grip.x - dx*inset, grip.y - dy*inset);
  ctx.lineWidth = 77;
  ctx.strokeStyle = ink;
  ctx.stroke();
  ctx.lineWidth = 56;
  ctx.strokeStyle = sleeve;
  ctx.stroke();
}

export const fist = 'M178 376 C151 376 136 391 140 411 Q144 431 185 433 C200 429 195 392 178 376 Z';

export function holdTwig(ctx: Pen, { x, y, tipX, tipY }: Grip, colors: ArmColors): void {
  const { ink, fur } = colors;
  const { shape } = brush(ctx, ink, 6);
  const dx = tipX-x, dy = tipY-y;
  const angle = Math.atan2(-dx, dy);
  const length = Math.hypot(dx, dy);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.save();
  ctx.rotate(-Math.atan2(24, 115));
  ctx.translate(-161, -404);
  shape(fist, fur, 10);
  ctx.restore();
  // 树枝的局部纵轴从虎口指向键帽。调整握点时保留枝杈和圆头的大小。
  const top = -Math.max(26, 53 - (length - 117)*0.35);
  ctx.beginPath();
  ctx.moveTo(-5, top);
  ctx.quadraticCurveTo(0, top-6, 5, top);
  ctx.lineTo(7, length-3);
  ctx.quadraticCurveTo(2, length+3, -7, length-2);
  ctx.lineTo(-7, length-47);
  ctx.quadraticCurveTo(-19, length-51, -9, length-58);
  ctx.lineTo(-6, length-56);
  ctx.closePath();
  ctx.fillStyle = '#825748';
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.rotate(-Math.atan2(24, 115));
  ctx.translate(-161, -404);
  drawThumb(ctx, colors);
  ctx.restore();
}
