import { bell, easeOutBack, mix } from './drawUtils';
import { brush, type Pen } from './illustration';
import {
  drawGesture, drawGestureTwig, parkTime, ramp, released, type ExpressionPose, type GestureTiming,
} from './seatedGesture';
import { drawOnKeyboard, seat } from './twigDesk';

// 手动点播，翻身结束后从仰卧姿势起身。
export const noWorkDurationMs = 6600;
export const noWorkReturnMs = 1420;
const ink = '#341312';
const floor = 449;
const pivot = { x: 334, y: 290 };
// 第一拍先躺稳，第二次换向前稍微停顿一下。
const turns = [
  { start:1.78, end:2.32 }, { start:2.41, end:3.14 }, { start:3.37, end:4.13 },
  { start:4.22, end:5.0 }, { start:5.09, end:5.93 },
];

const caption = [
  'M3 6 Q23 5 45 5 M28 6 Q21 25 3 32 M24 17 L24 45 M32 22 Q41 27 46 33',
  'M2 12 L22 11 M12 2 L12 30 M11 14 L2 26 M14 16 L21 22 M27 29 L26 4 L44 3 L44 28 Z M27 12 L43 11 M27 20 L43 19 M7 35 L3 43 M14 34 Q13 46 21 45 L31 44 Q36 43 36 39 M23 33 L27 38 M40 34 L46 41',
  'M22 3 L21 42 M23 20 Q31 18 40 18 M2 43 Q24 42 46 42',
  'M2 7 L16 6 M3 21 L15 20 M10 8 L9 36 M2 39 L15 34 M20 14 L21 21 M27 3 Q28 35 19 44 M32 7 L46 6 M33 22 L45 21 M39 8 L38 40 M29 42 L47 41',
  'M12 1 L10 28 M9 41 L9 43',
].map(path => new Path2D(path));

function complain(ctx: Pen, t: number, intensity: number, bump: number): void {
  if (intensity <= 0) return;
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.globalAlpha *= intensity;
  ctx.translate(300,61-5*bump);
  const size = (0.69+0.29*intensity)*(1+0.045*bump);
  ctx.scale(size,size);
  for (const [i,stroke] of caption.entries()) {
    const appear = easeOutBack((t-1.22-i*0.073)/0.31,1.6);
    if (appear <= 0) continue;
    ctx.save();
    ctx.translate(-103+i*61,4*Math.sin(t*6.3-i*1.35)+12*(1-appear));
    ctx.rotate(-0.055+0.074*Math.sin(t*5.3+i*1.52));
    ctx.scale(appear,appear);
    ctx.translate(i === 4 ? -10 : -24,-24);
    ctx.lineWidth = 16;
    ctx.strokeStyle = '#fffaf1';
    ctx.stroke(stroke);
    ctx.lineWidth = i === 4 ? 9 : 6.7;
    ctx.strokeStyle = i === 0 || i === 4 ? '#e56349' : ink;
    ctx.stroke(stroke);
    ctx.restore();
  }
  const shout = ramp(t,1.55,1.82);
  if (shout > 0) {
    for (const side of [-1,1]) {
      ctx.save();
      ctx.translate(154*side,0);
      const size = shout*(0.88+0.18*bump+0.1*Math.cos(9*t));
      ctx.scale(side*size,size);
      const { line } = brush(ctx,ink,6);
      const marks = 'M4 -14 L14 -23 M8 1 L23 -1 M4 15 L14 23';
      line(marks,12,'#fffaf1');
      line(marks,5,'#f5a44e');
      ctx.restore();
    }
  }
  ctx.restore();
}

// 先仰躺，再绕肩膀到脚的轴来回翻身。肩膀领着转，髋部和膝盖稍后跟上。
function rollAt(t: number): number {
  let side = 0;
  for (const [i,{start,end}] of turns.entries()) {
    const sign = i%2 ? -1 : 1;
    side += sign*(i ? 2 : 1)*ramp(t,start,end);
  }
  return side*(1-ramp(t,6.1,6.53));
}

// 计算坐姿转到当前角度时最贴地的一点。肘部、左脚、脸颊和耳朵会依次承重。
function support(angle: number, head: DOMMatrix, kick: number): number {
  const sin = Math.sin(angle), cos = Math.cos(angle);
  const height = (x: number, y: number) => (x-pivot.x)*sin+(y-pivot.y)*cos;
  const rim = (x: number, y: number) => height(head.a*x+head.c*y+head.e,head.b*x+head.d*y+head.f);
  return Math.max(height(455,529),height(193,418)+35,
    height(205-32*kick,468+19*kick)+5,height(215-30*kick,488+26*kick)+5,height(239-23*kick,502+26*kick)+5,
    rim(106,166),rim(140,328),rim(148,349),rim(166,364));
}

export function drawNoWork(ctx: Pen, pose: GestureTiming, drawDesk: () => void) {
  const { exit } = pose;
  const t = Math.min(noWorkDurationMs,pose.elapsedMs)/1000;
  const park = ramp(t,0,parkTime)*(1-ramp(exit,released,1));
  const reach = ramp(t,parkTime,0.84)*(1-ramp(exit,0.42,released));
  const back = ramp(exit,0.06,0.5);
  const fall = ramp(t,0.83,1.47);
  const down = fall*(1-back);
  const desk = ramp(t,0.76,1.34)*(1-ramp(exit,0.09,0.44));
  const twigOnDesk = park === 1 && t >= 0.76;
  const release = 1-ramp(exit,0,0.27);
  const side = rollAt(t)*release;
  const shoulder = rollAt(t+0.07)*release;
  const hip = rollAt(t-0.07)*release;
  const land = bell(t,1.345,1.47,1.72)*release;
  let bump = land;
  for (const {end} of turns) bump += bell(t,end-0.12,end+0.025,end+0.24)*release;

  // 先把小手收向胸口，仰倒后才开始蹬腿。两只脚错开一拍。
  const gather = bell(t,0.49,0.79,1.12)*(1-back);
  const fuss = ramp(t,1.52,1.93)*(1-ramp(t,6.05,6.55))*release;
  const phase = 11.7*t+0.65*Math.sin(5*t);
  const flail = Math.sin(phase)*fuss;
  const kick = Math.sin(phase-0.76)*fuss;
  const wiggle = Math.sin(phase*0.5)*fuss;
  const squeeze = Math.max(bell(t,1.17,1.46,1.77),bell(t,2.74,3.16,3.53),bell(t,4.53,4.99,5.43))*release;
  const legs = { left: 0.19*(fuss-kick), right: 0.49*(fuss+kick) };
  const head = new DOMMatrix()
    .translate(316-21*down-7*shoulder,374+5*park+11*gather+2*down+5*bump)
    .rotate(2.4*park*(1-down)-3*gather+6.1*shoulder+1.9*wiggle-4.5*land)
    .translate(-316,-374);
  const m: ExpressionPose = {
    head,park,reach,eyeX: -10*park+9*reach+10*shoulder,eyeY: 8*park-8*reach-5*down,
    blink: Math.max(bell(t,0.33,0.418,0.51)*park,bell(t,5.91,6.02,6.15)*release,bell(exit,0.3,0.42,0.55)),
    protest: squeeze, happy: 0, puff: 0.65*squeeze,
    opening: 0,smallMouth: false,chew:0,delight:0,heartRise:0,
  };
  if (desk < 1) {
    ctx.save();
    ctx.translate(300,402+50*desk);
    ctx.scale(1-0.21*desk,1-0.21*desk);
    ctx.translate(-300,-402);
    ctx.globalAlpha *= 1-ramp(desk,0.1,0.93);
    drawDesk();
    if (twigOnDesk) {
      ctx.translate(seat.x,seat.y);
      ctx.scale(seat.scale,seat.scale);
      drawGestureTwig(ctx,1);
    }
    ctx.restore();
  }

  // 从坐姿向后仰，翻到两侧时头始终在左、脚在右。头、身体和短腿沿用坐姿轮廓。
  const angle = (-64*down+9*hip-3*land+1.7*wiggle)*Math.PI/180;
  const scale = seat.scale;
  const x = mix(seat.x+scale*pivot.x,313+72*side,down);
  const ground = floor-scale*support(angle,head,legs.left);
  const y = mix(seat.y+scale*pivot.y,ground,down)+9*gather-14*Math.sin(Math.PI*back)*fall;
  if (down > 0) {
    ctx.save();
    ctx.globalAlpha *= down;
    const { dot } = brush(ctx,ink,1);
    dot(x-32+22*hip,floor-5,149+10*bump,16,'#70381f20');
    dot(x-34+28*hip,floor-6,112+9*bump,10,'#70381f18');
    complain(ctx,t,ramp(t,1.22,1.44)*(1-ramp(exit,0,0.21)),bump);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle);
  ctx.translate(-pivot.x*scale,-pivot.y*scale);
  const hit = drawOnKeyboard(ctx,0,0,() => drawGesture(ctx,m,{
    left: { x: 219+17*shoulder+11*wiggle, y: 410-22*gather-12*down-26*flail-8*shoulder },
    right: { x: 442+29*shoulder-16*wiggle, y: 416-21*gather-39*down+29*flail-9*shoulder },
    kick: legs,
    twigOnDesk,
    draw() {},
  },false,pose),1-ramp(desk,0,0.35));
  ctx.restore();
  return hit;
}
