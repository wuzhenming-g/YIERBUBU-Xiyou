import type { Character } from './bearScene';
import { drawHeadwear } from './costumes';

// 退出程序时的原版退场图集。交班已改用完整的矢量角色。
type Pen = CanvasRenderingContext2D;
type Anchor = readonly [x: number, y: number, angle: number];
function dress(ctx: Pen, who: Character, [x, y, tilt]: Anchor, width: number, profile = false): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  if (profile) ctx.scale(0.78, 1);
  drawHeadwear(ctx, who, -width / 2, 0, width / 2, 0);
  ctx.restore();
}

const exit: Anchor[] = [
  [55, 25, 0.08], [53, 24, 0.06], [50, 23, 0.04],
  [48, 22, 0.03], [48, 22, 0.03], [49, 22, 0.03],
  [63, 19, 0.11], [69, 17, 0.09], [73, 13, 0.05],
  [82, 8, 0.12], [88, 7, -0.05], [75, 4, -0.02],
  [82, 5, -0.08], [95, 2, -0.1], [107, 0, -0.12],
  [124, -4, -0.1], [132, -8, -0.1], [141, -10, -0.1],
];

export function dressExitFrame(ctx: Pen, who: Character, index: number): void {
  const anchor = exit[index];
  if (!anchor) return;
  const width = index < 8 ? 55 : index < 12 ? 49 : 39;
  dress(ctx, who, anchor, width, index >= 9 && index <= 12);
}
