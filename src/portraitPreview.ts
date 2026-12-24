import { drawBearScene } from './bearScene';
import { mouseHomeFor } from './mouse';
import { fit, type Pen } from './illustration';
import { drawPair } from './duo';
import { drawGrin, drawNap, drawSeated, drawSulky } from './bubu';
import { drawHuddle } from './portraits';

const canvas = document.querySelector<HTMLCanvasElement>('#portraits')!;
const frame = document.querySelector('figure')!;
const compare = document.querySelector<HTMLButtonElement>('#compare')!;
const original = document.querySelector<HTMLImageElement>('#original')!;
const save = document.querySelector<HTMLButtonElement>('#save')!;
const ctx = canvas.getContext('2d')!;
const controls = document.querySelectorAll<HTMLButtonElement>('button[data-mode]');

function drawDesk(pen: Pen): void {
  for (const [i, who] of (['一二', '布布'] as const).entries()) {
    pen.save();
    pen.translate(i * 900, 115);
    pen.scale(1.5, 1.5);
    drawBearScene(pen, null, null, {
      pressDepths: new Map(), mouse: mouseHomeFor('87'), devicesFacePet: false, keyboardLayout: '87',
    }, who, 'left', { amount: 0, x: 0, y: 0 }, null);
    pen.restore();
  }
}

const poses = {
  rest:  { name: '并肩', bounds: [-8, 1038, 1312, 908], draw: drawPair },
  seat:  { name: '坐着画圈', bounds: [51, -4, 566, 566], draw: drawSeated },
  pout:  { name: '委屈', bounds: [56, 33, 556, 556], draw: drawSulky },
  smile: { name: '笑脸', bounds: [71, 66, 574, 574], draw: drawGrin },
  sleep: { name: '酣睡', bounds: [-44, 115, 894, 740], draw: drawNap },
  happy: { name: '贴贴', bounds: [0, 0, 1440, 1074], draw: drawHuddle },
  desk:  { name: '键盘坐姿', bounds: [0, 0, 1800, 960], draw: drawDesk },
} as const;
type Pose = keyof typeof poses;

function paint(mode: Pose): void {
  const pose = poses[mode];
  const [, , w, h] = pose.bounds;
  canvas.width = 1800;
  canvas.height = Math.round(1800 * h / w);
  frame.style.setProperty('--ratio', String(w / h));
  canvas.setAttribute('aria-label', pose.name);
  fit(ctx, pose.bounds, pose.draw);
  controls.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === mode)));
  canvas.dataset.mode = mode;
  showOriginal(false);
  compare.hidden = true;
  original.removeAttribute('src');
  const source = document.querySelector<HTMLButtonElement>('button[data-mode="' + mode + '"]')?.dataset.ref;
  if (source) original.src = source;
}

// 本地截图始终保留原尺寸，按立绘的视口平移和等比显示。
original.addEventListener('load', () => {
  const [x, y, w, h] = poses[canvas.dataset.mode as Pose].bounds;
  original.style.left = (-100 * x / w) + '%';
  original.style.top = (-100 * y / h) + '%';
  original.style.width = (100 * original.naturalWidth / w) + '%';
  compare.hidden = false;
});

function showOriginal(active: boolean): void {
  original.hidden = !active;
  compare.setAttribute('aria-pressed', String(active));
  compare.textContent = active ? '返回重绘' : '对照原图';
  save.disabled = active;
}
compare.addEventListener('click', () => showOriginal(original.hidden));

for (const button of controls) button.addEventListener('click', () => paint(button.dataset.mode as Pose));
save.addEventListener('click', () => {
  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = '西游搭档-' + poses[canvas.dataset.mode as Pose].name + '.png';
  link.click();
});
paint('rest');
