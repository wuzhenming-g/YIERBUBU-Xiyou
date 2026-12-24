import { mix, oval } from './drawUtils';

// 各姿势以对应参考画面的像素为单位，绘制时只做等比缩放。
export type Pen = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;
const paths = new Map<string, Path2D>();

function outline(d: string): Path2D {
  let path = paths.get(d);
  if (!path) {
    path = new Path2D(d);
    paths.set(d, path);
  }
  return path;
}

export function brush(ctx: Pen, ink: string, width: number) {
  ctx.lineCap = ctx.lineJoin = 'round';
  const shape = (d: string, fill?: Paint, weight = width, color = ink) => {
    const path = outline(d);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(path);
    }
    if (weight) {
      ctx.strokeStyle = color;
      ctx.lineWidth = weight;
      ctx.stroke(path);
    }
    return path;
  };
  const line = (d: string, weight = width, color = ink) => shape(d, undefined, weight, color);
  const dot = (x: number, y: number, rx: number, ry = rx, paint: Paint = ink, angle = 0) => {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angle, 0, 2 * Math.PI);
    ctx.fillStyle = paint;
    ctx.fill();
  };
  const fade = (x: number, y: number, dx: number, dy: number, start: string, end: string) => {
    const grad = ctx.createLinearGradient(x, y, x + dx, y + dy);
    grad.addColorStop(0, start);
    grad.addColorStop(1, end);
    return grad;
  };
  return { shape, line, dot, fade };
}

export function fit(ctx: Pen, bounds: readonly [number, number, number, number], draw: (ctx: Pen) => void): void {
  const [x, y, width, height] = bounds;
  const w = ctx.canvas.width, h = ctx.canvas.height;
  const scale = Math.min(w / width, h / height);
  ctx.save();
  ctx.translate((w - width * scale) / 2, (h - height * scale) / 2);
  ctx.scale(scale, scale);
  ctx.translate(-x, -y);
  draw(ctx);
  ctx.restore();
}

export function drawPetEye(ctx: Pen, x: number, y: number, joy: number, closed: number): void {
  ctx.save();
  ctx.translate(x, y);
  const smile = Math.max(joy, closed);
  // 上下眼睑同一条轮廓收拢，眨眼中途不会同时出现黑点和弧线。
  const arch = -joy*4.3 + closed*2.1;
  const half = 5.35 + 1.2*smile;
  const aperture = (1-smile)*7;
  ctx.lineWidth = mix(1.55, 3.6, smile);
  ctx.beginPath();
  ctx.moveTo(-half,joy);
  ctx.bezierCurveTo(-half*0.8,arch*1.35-aperture,half*0.78,arch*1.35-aperture,half,joy);
  ctx.bezierCurveTo(half*0.9,arch*1.35+aperture,-half*0.9,arch*1.35+aperture,-half,joy);
  ctx.fill();
  ctx.stroke();
  if (smile < 0.51) {
    ctx.fillStyle = '#fff3dc';
    ctx.globalAlpha *= 0.95*(1-smile/0.51);
    oval(ctx,-1.7,arch-2,1.65,1.65);
  }
  ctx.restore();
}
