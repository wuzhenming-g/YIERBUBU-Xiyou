import type { Character } from './bearScene';
import { bell, mix, plateau } from './drawUtils';
import { oxCheeks, oxLip } from './duo';
import { brush, type Pen } from './illustration';
import { between, drawGesture, lip, parkTime, ramp, released, type ExpressionPose, type Gesture, type GestureTiming, type Point } from './seatedGesture';

export type PlayKind = 'cheekRub' | 'stretch' | 'whistle' | 'nosePick' | 'makeup';
export interface PlayPose extends GestureTiming {
  action: PlayKind;
}

const ink = '#341312';
const tau = 2*Math.PI;
const wave = (t: number) => 0.5 - 0.5*Math.cos(t*tau);
const headAt = (x: number, y: number, tilt: number) =>
  new DOMMatrix().translate(316+x,374+y).rotate(tilt).translate(-316,-374);

function spark(ctx: Pen, x: number, y: number, size: number, color = '#ffdc63'): void {
  if (size < 0.3) return;
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(size/18,size/18);
  const { shape } = brush(ctx,ink,4);
  shape('M0 -23 Q3 -3 17 0 Q3 4 0 23 Q-3 4 -17 0 Q-3 -4 0 -23 Z',color);
  ctx.restore();
}

// 手心从脸颊的局部坐标求出。轻轻往内压，再沿小椭圆揉动。
function rub(ctx: Pen, m: ExpressionPose, t: number, ox: boolean): Gesture {
  const p = (t-1)/0.86;
  const a = m.reach;
  const rub = ramp(t,1,1.3)*a;
  const press = wave(p)*rub;
  const roll = Math.sin(tau*p)*rub;
  const rest = bell(t,4.5,4.98,5.47)*a;
  const bob = 3.6*Math.sin(Math.PI*p)*rub;
  m.head = headAt(-5*a+bob, 5*m.park+5*press-6*rest, 2.4*m.park-2.1*a+1.1*roll+0.95*bob);
  m.happy = Math.max(plateau(t,0.84,1.13,4.33,4.76),0.65*rest)*a;
  m.puff = (0.28+0.52*press)*a;
  m.chew = 0.42*press;
  m.blink = Math.max(m.blink, bell(t,4.33,4.46,4.7)*a);
  m.delight = rest;
  m.heartRise = ramp(t,4.42,5.56);
  const cheek = (x: number, y: number, side: number) => m.head.transformPoint({
    x: x-side*12*press + 4*roll, y: y+side*9*roll-10*press+12*rest,
  });
  const left = cheek(ox ? 239 : 179, ox ? 348 : 354,-1);
  const right = cheek(ox ? 503 : 428, ox ? 311 : 345,1);
  return { left, right, draw: () => {}, finish(l,r) {
    const {line} = brush(ctx,ink,5);
    for (const [paw,side] of [[l,-1],[r,1]] as const) {
      ctx.save();
      ctx.globalAlpha *= 0.76*press;
      ctx.translate(paw.x+side*42,paw.y-4);
      ctx.scale(side,1);
      line('M0 -17 Q9 -6 7 7 M13 -22 Q23 -14 23 -3');
      ctx.restore();
    }
  }};
}

function stretch(ctx: Pen, m: ExpressionPose, t: number, ox: boolean): Gesture {
  const a = m.reach;
  const windup = bell(t,0.58,1.14,1.82)*a;
  const extend = plateau(t,1.1,1.95,3.3,4.33)*a;
  const yawn = plateau(t,1.12,1.75,2.89,3.85)*a;
  const lean = Math.sin((t-1.65)*3.05)*extend;
  const relax = bell(t,3.75,4.3,4.85)*a;
  m.stretch = extend;
  m.head = headAt(10*lean, 5*m.park-2*a+13*windup-16*extend+6*relax, 2.4*m.park-2.4*a+4.6*lean);
  m.opening = yawn;
  m.happy = Math.max(0.83*windup,0.96*extend,relax);
  m.blink = Math.max(m.blink,plateau(t,0.97,1.29,3.76,4.21)*a);
  m.eyeY += 5*windup;
  m.puff = 0.42*yawn;
  const hand = (side: number) => {
    const start = ox ? (side<0 ? 212 : 470) : (side<0 ? 198 : 476);
    const end = side<0 ? (ox ? 89 : 113) : (ox ? 549 : 544);
    return {
      x: mix(start,end,extend) + side*(50*Math.sin(Math.PI*extend)-23*windup),
      y: 408-32*windup-143*extend + side*17*lean+7*relax,
    };
  };
  return { left: hand(-1), right: hand(1), draw: () => {}, finish(l,r) {
    const twinkle = bell(t,1.62,2.02,2.68)*extend;
    spark(ctx,l.x-42,l.y-47,18*twinkle);
    spark(ctx,r.x+48,r.y-45,15*twinkle);
    spark(ctx,r.x+70,r.y-13,8*twinkle,'#fff2ba');
  }};
}

// 音符按吹气的节拍依次离嘴，发出后沿自己的轨迹飘动。
function whistle(ctx: Pen, m: ExpressionPose, t: number, ox: boolean): Gesture {
  const a = m.reach;
  const beat = (t-0.82)/0.53;
  const sway = Math.sin(Math.PI*beat*0.64);
  const melody = plateau(t,0.64,1.05,3.45,3.94)*a;
  const breath = wave(beat)*melody;
  const side = ox ? 1 : -1;
  m.head = headAt(6*sway*a,5*m.park-a-8*melody-6*breath,2.4*m.park-2.1*a+4.1*sway*melody);
  m.eyeX += (side*8+sway*6)*melody;
  m.eyeY -= 12*melody;
  m.opening = 0.62*melody+0.38*breath;
  m.smallMouth = true;
  m.puff = 0.24*melody+0.6*breath;
  m.happy = Math.max(bell(t,1.43,1.81,2.24),bell(t,3.01,3.5,3.96))*a;
  const mouth = m.head.transformPoint(ox ? oxLip : lip);
  const {shape,dot} = brush(ctx,ink,4.8);
  return {
    left: { x:205+5*sway, y:414+8*breath },
    right: { x:455+8*breath, y:413-18*breath },
    draw() {
      for (let i=0; i<5; i++) {
        const v = (t-0.98-i*0.53)/1.06;
        if (v<=0 || v>=1) continue;
        const q = 1-(1-v)**2;
        const drift = ramp(v,0,0.38);
        const x = mix(mouth.x+side*18,ox ? 457 : 211,drift)+side*(201*q+12*Math.sin(v*tau));
        const y = mix(mouth.y+4,(ox ? 330 : 352)-178*v-46*q,drift);
        const size = plateau(v,0,0.23,0.66,1)*a;
        ctx.save();
        ctx.translate(x,y);
        ctx.rotate(0.17+0.25*Math.sin(v*tau));
        ctx.scale(size,size);
        const color = ['#ffc654','#ff9288','#77cec9'][i%3];
        shape('M-6 5 V-36 L21 -43 V-14 Q21 1 5 -2 Q-5 -9 13 -17 V-29 L2 -26 V4 Q-1 19 -17 15 Q-24 5 -6 5 Z',color);
        dot(-12,9,3,2,'#fff6bf');
        ctx.restore();
      }
    },
  };
}

function scratch(ctx: Pen, m: ExpressionPose, t: number): Gesture {
  const a = m.reach;
  const touch = plateau(t,0.94,1.46,3.35,3.94)*a;
  const cycle = (t-1.46)*2.12;
  const wiggle = Math.sin(tau*cycle)*touch;
  const inspect = plateau(t,3.36,3.97,4.65,5.23)*a;
  const shy = bell(t,4.34,4.85,5.58)*a;
  m.head = headAt(-7*touch-8*inspect,5*m.park-2*a+5*touch+10*inspect+2*wiggle,
    2.4*m.park-4.9*touch-7*inspect+1.1*wiggle);
  m.eyeX -= 14*inspect+6*touch;
  m.eyeY += 8*inspect-9*touch;
  m.wink = plateau(t,1.63,1.94,2.64,3.03)*a;
  m.blink = Math.max(m.blink,bell(t,3.23,3.36,3.53)*a);
  m.happy = shy;
  m.puff = 0.5*shy;
  const tip = m.head.transformPoint({x:lip.x-12+wiggle*3,y:lip.y-11+wiggle*4});
  const left = between({x:213-24*inspect,y:400-14*inspect},{x:tip.x-29,y:tip.y+40},touch);
  const right = {x:471-11*shy,y:424-7*shy};
  return {left,right,draw(l) {
    ctx.save();
    ctx.translate(l.x,l.y);
    ctx.rotate(-0.28*inspect);
    ctx.scale(0.25+0.75* Math.max(touch,inspect),0.25+0.75*Math.max(touch,inspect));
    const {shape} = brush(ctx,ink,8.5);
    shape('M-9 -15 Q-3 -34 20 -47 C35 -58 49 -38 32 -27 L17 -11 Z','#e2a58e');
    ctx.restore();
    spark(ctx,l.x-50,l.y-46,12*bell(t,3.9,4.16,4.58)*a,'#ffdc83');
  }};
}

// 镜柄和粉扑均从握点绘制。头部偏向镜子时，落粉的位置跟着左脸颊走。
function makeup(ctx: Pen, m: ExpressionPose, t: number): Gesture {
  const a = m.reach;
  const taps = [1.28,1.79,2.33];
  const pat = Math.max(...taps.map(time => bell(t,time-0.23,time,time+0.26)))*a;
  const admire = plateau(t,2.45,2.93,3.37,3.94)*a;
  const tilt = Math.sin((t-1)*3.6)*a;
  m.head = headAt(10*a+4*pat,5*m.park-a+3*pat-8*admire,2.4*m.park+1.7*a+1.1*tilt-6*admire);
  m.eyeX += 11*a;
  m.eyeY += 2*a;
  m.blink = Math.max(m.blink,0.92*pat);
  m.wink = bell(t,2.73,3.09,3.55)*a;
  m.happy = 0.42*pat+0.26*admire;
  m.puff = 0.25*pat;
  m.blush = ramp(t,1.12,2.45)*a;
  const cheek = m.head.transformPoint(oxCheeks[0]);
  const left = {
    x: cheek.x-61+37*pat-12*admire,
    y: cheek.y+44-27*pat+38*admire+5*tilt,
  };
  const right = { x: 550-12*admire, y: 405+5*tilt-19*admire };
  return {left,right,draw(l,r) {
    const {shape,dot,line} = brush(ctx,ink,6);
    ctx.save();
    ctx.translate(r.x,r.y);
    ctx.rotate(0.31+0.04*tilt-0.14*admire);
    shape('M-11 35 V-66 H11 V35 Q0 49 -11 35Z','#ffadac');
    dot(0,-98,55,63,ink);
    dot(0,-98,48,56,'#ffc770');
    dot(0,-98,41,49,ink);
    dot(0,-98,36,44,'#aee0ed');
    line('M-25 -95 L-2 -130 M-15 -79 L16 -124',8,'#fffefa');
    line('M6 -67 Q24 -74 25 -99',5,'#e8fafa');
    shape('M0 -148 Q-31 -171 -27 -147 Q-28 -127 0 -143 Q26 -127 27 -147 Q32 -171 0 -148Z','#ff9097',4.5);
    dot(0,-146,10,10,ink);
    dot(0,-146,6,6,'#fff7ab');
    ctx.restore();
    ctx.save();
    ctx.translate(l.x+25,l.y-18);
    ctx.rotate(-0.5+0.15*tilt);
    ctx.scale(1-0.16*pat,1+0.08*pat);
    dot(0,0,50,44,ink);
    dot(0,0,43,37,'#ffd3c0');
    dot(4,-4,39,32,'#fff5db');
    shape('M-38 -13 Q-11 0 37 -15 L40 3 Q3 21 -38 8Z','#ff98a4',4);
    ctx.restore();
    for(const time of taps) {
      const drift = (t-time)/0.51;
      if (drift<=0 || drift>=1) continue;
      const size = Math.sin(Math.PI*drift)*a;
      dot(l.x-29-15*drift,l.y-40-25*drift,8*size,8*size,'#f59b9e');
      dot(l.x-9,l.y-67-15*drift,5*size,5*size,'#ffbd9c');
    }
    spark(ctx,r.x+76,r.y-132,19*admire);
    spark(ctx,r.x+88,r.y-100,9*admire,'#fff1be');
    spark(ctx,cheek.x-76,cheek.y-39,14*admire);
  }};
}

export function drawPlay(ctx: Pen, character: Character, pose: PlayPose): DOMMatrix {
  const t = pose.elapsedMs/1000;
  const park = ramp(t,0,parkTime)*(1-ramp(pose.exit,released,1));
  const reach = ramp(t,parkTime,1.02)*(1-ramp(pose.exit,0.03,released));
  const m: ExpressionPose = {
    park, reach, head: headAt(0,5*park,2.4*park),
    eyeX: -10*park+12*reach, eyeY: 8*park-5*reach,
    happy: 0, blink: bell(t,0.33,0.418,0.51)*park, puff: 0,
    opening: 0, smallMouth: false, chew: 0, delight: 0, heartRise: 0,
  };
  const ox = character === '一二';
  const gesture = pose.action === 'cheekRub' ? rub(ctx,m,t,ox)
    : pose.action === 'stretch' ? stretch(ctx,m,t,ox)
    : pose.action === 'whistle' ? whistle(ctx,m,t,ox)
    : pose.action === 'makeup' ? makeup(ctx,m,t)
    : scratch(ctx,m,t);
  return drawGesture(ctx,m,gesture,ox,pose);
}
