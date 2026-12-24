import type { Character } from './bearScene';
import { oval } from './drawUtils';

type Pen = CanvasRenderingContext2D;
const ink = '#351615';
const black = '#090609';
const gold = '#ffe27d';
const white = '#fffdfa';
const ear = '#ffbcb4';

function patch(data: string, fill?: string, width = 3.7, stroke = ink) {
  const path = new Path2D(data);
  return (ctx: Pen) => {
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(path);
    }
    if (width) {
      ctx.lineWidth = width;
      ctx.strokeStyle = stroke;
      ctx.stroke(path);
    }
  };
}

// 帽沿的下边界就是脸部的上边界。留出右侧鬓角处的弧形翻边。
const opening = 'C 174 111 169 102 165 89 C 160 66 141 52 106 51 C 72 50 48 69 46 103';
const farEar = patch('M 61 34 Q 43 32 33 50 Q 28 58 35 58 Q 44 59 50 56 Z', ear);
const hood = patch('M 46 103 C 38 76 42 43 60 24 C 77 6 100 0 129 3 C 175 6 203 37 199 79 Q 198 98 191 99 Q 187 105 183 106 ' + opening + ' Z', black);
const band = patch('M 46 103 C 43 81 54 51 82 40 C 79 28 91 21 100 30 L 104 33 C 111 21 129 23 127 38 C 159 43 173 62 178 84 Q 181 98 193 93 Q 191 103 183 106 ' + opening + ' Z', gold, 3.6);
const curl = patch('M 184 106 Q 178 121 155 130', undefined, 2.5);
const nearEar = patch('M 171 40 C 178 26 207 34 211 56 Q 212 61 206 59 C 197 55 188 59 179 55 Q 166 49 171 40 Z', ear);
const tie = patch('M 104 132 Q 117 124 122 129 Q 126 133 120 136 L 104 132 Q 109 147 119 136', undefined, 3.25);

// 牛角上两三道短弧跟随弯曲方向。两侧牛耳的厚度与头部外轮廓保持一致。
const horn = patch('M 72 57 C 51 54 49 30 65 16 Q 73 8 80 7 C 85 7 85 10 81 16 C 73 29 76 34 88 38 C 95 42 84 56 72 57 Z', '#704c48', 3.9);
const ribs = patch('M 57 32 Q 66 32 75 24 M 59 44 Q 72 41 78 32 M 66 52 Q 79 46 82 36', undefined, 2.35);
const hornLight = patch('M 63 24 Q 66 20 69 19', undefined, 2.3, '#a67a70');
const oxEar = patch('M 55 38 Q 44 52 25 53 C 15 52 19 67 29 73 Q 44 80 54 68', white, 3.7);
const oxShade = patch('M 22 59 Q 34 68 48 62 Q 45 73 36 73 Q 25 72 22 59', '#d0edef', 0);
const crown = patch('M 96 31 L 94 15 Q 94 12 97 13 L 105 17 L 113 8 Q 114 6 116 8 L 125 17 L 133 12 Q 136 11 135 15 L 134 30 Q 114 27 96 31 Z', gold, 3.35);
const base = patch('M 96 24 Q 116 20 134 23', undefined, 2.6);
const cloud = patch('M -4 9 C -15 9 -16 -5 -7 -6 C -6 -14 5 -15 8 -9 C 18 -10 18 2 12 4 Q 11 10 3 9 Z', '#d7f0f0', 0);

function pig(ctx: Pen): void {
  farEar(ctx);
  hood(ctx);
  band(ctx);
  curl(ctx);
  nearEar(ctx);
}

function ox(ctx: Pen): void {
  for (const far of [false, true]) {
    ctx.save();
    if (far) {
      ctx.translate(235, -3);
      ctx.scale(-0.89, 0.91);
    }
    ctx.fillStyle = ink;
    oval(ctx, 46, 46, 15.8, 15.3);
    oxEar(ctx);
    oxShade(ctx);
    horn(ctx);
    ribs(ctx);
    hornLight(ctx);
    ctx.restore();
  }
  crown(ctx);
  base(ctx);
}

// 日常立绘和动作图集共用相同的局部坐标。预绘帧在这里根据双耳定位。
export function drawHeadwear(ctx: Pen, who: Character, lx = 67, ly = 40, rx = 173, ry = 40): void {
  const scale = Math.hypot(rx - lx, ry - ly) / 106;
  ctx.save();
  ctx.translate((lx + rx) / 2, (ly + ry) / 2);
  ctx.rotate(Math.atan2(ry - ly, rx - lx));
  ctx.scale(scale, scale);
  ctx.translate(-120, -40);
  ctx.lineCap = ctx.lineJoin = 'round';
  if (who === '布布') pig(ctx);
  else ox(ctx);
  ctx.restore();
}

export function drawTie(ctx: Pen, x = 0, y = 0): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = ctx.lineCap = 'round';
  tie(ctx);
  ctx.restore();
}

export function drawClouds(ctx: Pen, x: number, y: number, size = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.save();
  ctx.translate(-33, -3);
  ctx.scale(1.23, 1);
  cloud(ctx);
  ctx.restore();
  ctx.translate(30, -7);
  ctx.scale(0.85, 1.12);
  cloud(ctx);
  ctx.restore();
}

export function drawEye(ctx: Pen, x: number, y: number, rx = 6.65, ry = 6.9, angle = 0): void {
  ctx.save();
  ctx.fillStyle = ink;
  oval(ctx, x, y, rx, ry, angle);
  ctx.restore();
}
