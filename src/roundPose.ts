import { drawPetEye } from './illustration';
import { mix, smoothStep, oval } from './drawUtils';
import { armor, oxHead, oxBow } from './duo';
import { bubuFace } from './bubu';
import type { Character } from './bearScene';

type Pen = CanvasRenderingContext2D;

// 轮廓也用于鼓腮、捏脸和鼠标命中。最后两段曲线是下巴。
export const roundCheeks = [
  [69, 130], [45, 127, 38, 116, 47, 99],
  [45, 77, 55, 53, 71, 39], [92, 22, 108, 21, 122, 21],
  [155, 20, 175, 38, 184, 54], [194, 71, 196, 90, 191, 103],
  [187, 119, 175, 127, 156, 130],
  [141, 133, 126, 133, 111, 133], [93, 133, 82, 132, 69, 130],
];
export const softCheeks = [
  [64, 132], [43, 128, 36, 114, 40, 96],
  [36, 78, 44, 55, 62, 41], [77, 28, 99, 23, 120, 23],
  [153, 22, 171, 31, 185, 50], [198, 66, 201, 85, 199, 97],
  [205, 120, 188, 133, 167, 135],
  [151, 137, 128, 138, 111, 137], [93, 137, 76, 135, 64, 132],
];

const body = new Path2D('M 95 113 C61 120 47 149 61 173 C76 194 148 197 171 177 C197 153 174 116 145 111 Z');
const cloak = new Path2D('M96 116 Q63 105 51 144 Q42 162 69 163 Q71 139 94 125 Z M153 111 Q140 144 157 157 Q179 171 190 155 Q188 123 153 111 Z');
const cuff = new Path2D('M 150 143 Q 170 144 181 132 M 56 136 Q 63 136 74 144');
const scarf = new Path2D('M 62 130 Q 107 161 177 132 L 167 123 L 79 121 Z');
const scarfBow = new Path2D('M 112 138 C 108 132 96 140 96 153 Q 94 161 102 158 Q 111 155 112 142 C 113 156 129 164 128 153 Q 130 136 112 138 Z');
export function drawRoundBody(ctx: Pen, who: Character): void {
  ctx.save();
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.strokeStyle = '#341312';
  ctx.lineWidth = 3.7;
  if (who === '布布') {
    const belly = ctx.createRadialGradient(102, 162, 10, 117, 150, 66);
    belly.addColorStop(0, '#f2b69b');
    belly.addColorStop(1, '#df9b82');
    ctx.fillStyle = belly;
    ctx.fill(body);
    ctx.stroke(body);
    ctx.fillStyle = '#0b0609';
    ctx.fill(cloak);
    ctx.stroke(cloak);
    ctx.stroke(cuff);
    ctx.fillStyle = '#401615';
    oval(ctx, 107, 155, 1.8, 2);
  } else {
    ctx.translate(120, 121);
    ctx.scale(0.253, 0.253);
    ctx.translate(-380, -1596);
    armor(ctx, false);
  }
  ctx.restore();
}

export function drawScarf(ctx: Pen): void {
  ctx.save();
  ctx.fillStyle = '#e9363b';
  ctx.strokeStyle = '#351615';
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.lineWidth = 3.2;
  ctx.fill(scarf);
  ctx.stroke(scarf);
  ctx.restore();
}

export function drawBow(ctx: Pen): void {
  ctx.save();
  ctx.fillStyle = '#ed4143';
  ctx.strokeStyle = '#351615';
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.lineWidth = 3;
  ctx.fill(scarfBow);
  ctx.stroke(scarfBow);
  ctx.restore();
}

// 坐姿与交班都以肩关节为起点，指尖始终跟随同一侧手腕。
export function drawMitten(
  ctx: Pen, who: Character, side: number, x: number, y: number, twist: number, shoulderX?: number,
): void {
  const pig = who === '布布';
  const sx = shoulderX ?? (119 + side * (pig ? 48 : 43));
  const sy = 144;
  const distance = Math.hypot(x - sx, y - sy);
  ctx.save();
  ctx.fillStyle = pig ? '#e7a88e' : '#fffefd';
  ctx.strokeStyle = '#341312';
  ctx.lineWidth = 3.65;
  ctx.lineCap = ctx.lineJoin = 'round';
  const angle = Math.atan2(y - sy, x - sx);
  // 沿肩到掌心的方向直接画完整的短臂，腕部没有拼缝。
  ctx.translate(sx, sy);
  ctx.rotate(angle);
  const d = Math.max(2, distance);
  const relaxed = shoulderX === undefined ? 0 : 1 - smoothStep((d-5)/11);
  const bend = side * Math.min(d*0.32,7.6) * (1-relaxed);
  const tip = 1.8 * Math.sin(twist);
  ctx.beginPath();
  ctx.moveTo(0, -10.4 - 1.6*relaxed);
  ctx.bezierCurveTo(d*0.32, -12+bend, d*0.64, -13.4, d, -13.4);
  ctx.bezierCurveTo(d+16, -13.4, d+18, 11.5+tip, d+1, 13.4);
  ctx.bezierCurveTo(d*0.62, 14.6, d*0.25, 12.4+bend, 0, 10.8 + 1.2*relaxed);
  ctx.bezierCurveTo(-12, 7.6, -12, -8, 0, -10.4 - 1.6*relaxed);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (pig && d > 8) {
    ctx.save();
    ctx.clip();
    const seam = mix(-13,5,smoothStep((d-8)/11));
    ctx.fillStyle = '#0b0609';
    ctx.beginPath();
    ctx.moveTo(-14, -16);
    ctx.lineTo(seam-1, -16);
    ctx.quadraticCurveTo(seam+2, 0, seam-1, 16);
    ctx.lineTo(-14, 16);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

export function pawHome(who: Character, side: number) {
  const pig = who === '布布';
  return { x: 118 + side * (pig ? 36 : 37), y: 162 + 2.1 * side, tilt: -side * 0.12 };
}

export function drawRestPaws(ctx: Pen, who: Character, left: number, right: number): void {
  for (const side of [-1, 1]) {
    const weight = side < 0 ? left : right;
    if (weight <= 0.001) continue;
    ctx.save();
    ctx.globalAlpha *= weight;
    const pos = pawHome(who, side);
    drawMitten(ctx, who, side, pos.x, pos.y - 5 * (1 - weight), pos.tilt);
    ctx.restore();
  }
}

export function drawRosyCheek(ctx: Pen, x: number, y: number, rx = 13.7): void {
  oval(ctx, x, y, rx, 13.6);
}

// 只做等比投影。敲键、揉头和出场共用头型，眼睛和嘴由动作控制。
export function drawDeskHead(ctx: Pen, character: Character): void {
  ctx.save();
  if (character === '布布') {
    ctx.translate(119, 69);
    ctx.scale(0.353, 0.353);
    ctx.translate(-330, -205);
    bubuFace(ctx, 'none');
  } else {
    ctx.translate(120, 72);
    ctx.scale(-0.244, 0.244);
    ctx.rotate(0.117);
    ctx.translate(-379, -1350);
    oxHead(ctx, false);
    oxBow(ctx);
  }
  ctx.restore();
}

export interface Expression {
  // joy 为弯眼笑的程度，open 为嘴巴张开的程度。
  joy?: number;
  open?: number;
  blink?: number;
  wink?: number;
  lookX?: number;
  lookY?: number;
  tilt?: number;
  lift?: number;
  squeeze?: number;
}

const lip = new Path2D('M-6.7 -1 C-6.7 2.6 -3.2 3.7 0 0.6 Q6 5.5 6.7 -1');
const laugh = new Path2D('M-4.8 1 C-12.3 16.7 12.3 16.7 4.8 1 Q2.7 2.8 0 0.6 Q-2 2.7 -4.8 1 Z');

// 帽子、角、腮红和五官都在以颈部为原点的同一个坐标系内。
export function drawPetHead(ctx: Pen, who: Character, options: Expression = {}): void {
  const pig = who === '布布';
  const { joy = 1, open = 1, blink = 0, wink = 0, lookX = 0, lookY = 0, tilt = 0, lift = 0, squeeze = 0 } = options;
  ctx.save();
  ctx.translate(119, 126 - lift);
  ctx.rotate((pig ? 0.116 : -0.047) * joy + tilt);
  ctx.scale(1 + 0.022 * squeeze, 1 - 0.035 * squeeze);
  ctx.translate(-119, -126);
  ctx.save();
  if (pig) {
    ctx.translate(119, 63.8);
    ctx.scale(0.36, 0.36);
    ctx.translate(-330, -205);
    bubuFace(ctx, 'play');
  } else {
    ctx.translate(120, 65.7);
    ctx.scale(0.245, 0.245);
    ctx.translate(-378, -1350);
    oxHead(ctx, false);
    oxBow(ctx);
  }
  ctx.restore();
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.fillStyle = ctx.strokeStyle = '#321214';
  ctx.translate((pig ? 102 : 138) + lookX, (pig ? 94 : 87) + lookY);
  if (!pig) ctx.rotate(-0.111);
  drawPetEye(ctx, -25.6, 0.5, joy, blink);
  drawPetEye(ctx, 25.6, -0.3, joy, Math.max(wink, blink));
  ctx.translate(0, 2);
  if (open > 0.04) {
    ctx.save();
    ctx.scale(1, open);
    ctx.fillStyle = '#bd4046';
    ctx.fill(laugh);
    ctx.save();
    ctx.clip(laugh);
    ctx.fillStyle = '#ff8b95';
    oval(ctx, 0.4, 11, 6.5, 5.2);
    ctx.restore();
    ctx.lineWidth = 3;
    ctx.stroke(laugh);
    ctx.restore();
  }
  ctx.lineWidth = 3;
  ctx.stroke(lip);
  ctx.restore();
}
