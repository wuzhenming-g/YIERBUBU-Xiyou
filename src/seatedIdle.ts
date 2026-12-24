import type { Character } from './bearScene';
import { bell, mix, plateau } from './drawUtils';
import { drawMoyuTitle } from './fishing';
import { brush, type Pen } from './illustration';
import {
  between, drawGesture, parkTime, ramp, released, type ExpressionPose, type Gesture, type GestureTiming, type Point,
} from './seatedGesture';

export type IdleActivity = 'fishing' | 'phone' | 'sleep';
export interface SeatedIdle extends GestureTiming {
  activity: IdleActivity;
}

export const idleEntryMs = { fishing: 1550, phone: 1650, sleep: 3020 };
const wakeMs = { fishing: 810, phone: 720, sleep: 990 };
const ink = '#351918';
const tau = 2*Math.PI;

export function seatedIdleExit(from: SeatedIdle, elapsed: number): SeatedIdle | null {
  // 树枝没放稳就被叫醒时，只走已经完成的行程。
  const putDown = Math.min(from.elapsedMs/(parkTime*1000),1);
  const lifted = ramp(from.elapsedMs,parkTime*1000,1150);
  const duration = wakeMs[from.activity]*((1-released)*putDown+released*lifted);
  if (elapsed >= duration) return null;
  const progress = Math.max(0,elapsed)/duration;
  const exit = lifted === 0 ? released+(1-released)*progress : progress;
  return { ...from, exit };
}

const nod = (x: number,y: number,angle: number) =>
  new DOMMatrix().translate(316+x,374+y).rotate(angle).translate(-316,-374);

// 两只爪子握同一件东西时，从实际的腕点求中心和角度，起手和收手也适用。
function cradle(ctx: Pen, left: Point, right: Point, y: number): void {
  const center = between(left,right,0.5);
  ctx.translate(center.x,center.y);
  ctx.rotate(Math.atan2(right.y-left.y,right.x-left.x));
  ctx.translate(0,y);
}

function fish(ctx: Pen, press: number, flick: number, blink: number): void {
  const {shape,line,dot,fade} = brush(ctx,ink,7);
  // 尾鳍绕根部摆，受力时腹部留在托鱼的掌心。
  ctx.save();
  ctx.translate(0,38);
  ctx.scale(1+0.045*press,1-0.13*press);
  ctx.translate(0,-38);
  ctx.save();
  ctx.translate(76,0);
  ctx.rotate(0.34*flick);
  shape('M-9 -11 C19 -14 46 -58 60 -35 Q67 -24 56 1 C69 29 65 55 32 36 Q7 18 -8 15Z','#5bc6ca');
  line('M13 0 L43 -19 M13 5 L43 21',5,'#b7f6e9');
  ctx.restore();
  shape('M-27 -37 Q-11 -75 11 -57 Q33 -70 45 -26Z','#ffbf59');
  shape('M-105 6 C-111 -62 -4 -74 63 -26 Q106 2 60 29 C-15 78 -99 53 -105 6Z',fade(0,-45,0,87,'#64d7e2','#b4f1eb'));
  shape('M-94 20 Q-65 33 -23 29 Q33 28 73 12 Q49 40 -6 46 Q-78 55 -94 20Z','#fff1cd',0);
  line('M-28 -39 Q-5 -8 -26 26',5.5);
  dot(-76,10,12,6,'#ff9897');
  ctx.save();
  ctx.translate(-62,-12);
  ctx.beginPath();
  ctx.moveTo(-8,0);
  ctx.quadraticCurveTo(0,-20+9*blink,8,0);
  ctx.quadraticCurveTo(0,20-31*blink,-8,0);
  ctx.fillStyle=ctx.strokeStyle=ink;
  ctx.lineWidth=5;
  ctx.fill();
  ctx.stroke();
  ctx.globalAlpha*=1-blink;
  dot(-2,-4,3.5,3.5,'#fff');
  ctx.restore();
  line('M-105 1 Q-94 9 -88 0',4.5);
  ctx.save();
  ctx.rotate(-0.11+0.28*flick);
  shape('M-6 4 Q12 -17 34 -6 Q47 3 31 15 Q11 25 -6 4Z','#ffce70',5);
  line('M6 3 L24 4',4,'#ee9844');
  ctx.restore();
  line('M11 -32 Q20 -24 26 -32 M36 -20 Q46 -12 52 -21',4.5,'#e1fffa');
  dot(-73,-32,10,4,'#c5fffb',-0.34);
  ctx.restore();
}

function fishing(ctx: Pen,m: ExpressionPose,t: number,exit: number,ox: boolean): Gesture {
  const a = m.reach;
  const lift = ramp(t,0.94,1.52)*(1-ramp(exit,0.02,0.38));
  const u = Math.max(0,t-1.48);
  const phase = u%5.8;
  const sway = Math.sin(u*tau/5.8);
  const pat = Math.max(...[0.57,1.48,3.44,4.61].map(p=>bell(phase,p-0.38,p,p+0.47)));
  const pet = pat*lift;
  const wiggle = Math.sin(u*8.7+0.42)*(0.38+0.62*pat)*lift;
  const smile = Math.max(bell(phase,1.44,1.99,2.84),bell(phase,4.63,5.01,5.7))*lift;
  const glance = bell(phase,2.15,2.63,3.18)*lift;
  m.head = nod((ox ? -11 : 6)*a+6*sway*lift,5*m.park+8*pet-7*smile-5*glance,
    2.4*m.park+(ox ? -6 : 1.7)*a+3.4*sway*lift-2.3*pet);
  m.eyeX += (ox ? -2 : 14)*a+10*pet-12*glance;
  m.eyeY += 3*lift-15*glance;
  m.happy = smile;
  m.puff = 0.42*smile;
  m.blink = Math.max(m.blink, bell(phase,3.05,3.15,3.28)*lift);
  m.delight = bell(phase,1.53,2,2.86)*lift;
  m.heartRise = ramp(phase,1.53,2.86);
  const angle = 0.09-0.12*lift+0.055*sway*lift+0.04*pet;
  const body = new DOMMatrix().translate((ox ? 336 : 314)+5*sway*lift,461-43*lift+5*pet-4*smile).rotate(angle*180/Math.PI);
  const left = body.transformPoint({x:-38,y:38});
  const right = body.transformPoint({x:42-36*pat,y:-48+5*pat-24*(1-pat)*lift});
  return {left,right,draw(l) {
    ctx.save();
    ctx.translate(l.x,l.y);
    ctx.rotate(angle);
    ctx.translate(38,-38);
    fish(ctx,pet,wiggle,Math.max(pet,bell(phase,2.82,2.94,3.1)*lift));
    ctx.restore();
    // 水泡从鱼唇起，离开后向外散开。
    const {dot} = brush(ctx,ink,5);
    for (let i=0;i<3;i++) {
      const v = (phase-1.6-i*0.29)/1.3;
      if(v<=0 || v>=1) continue;
      const size = (i===1 ? 13 : 9)*plateau(v,0,0.25,0.65,1)*lift;
      const x = l.x-71-48*v+5*Math.sin(tau*v);
      const y = l.y-38-100*v;
      dot(x,y,size,size,'#4b929e');
      dot(x,y,size*0.7,size*0.7,'#b9f1ed');
      dot(x-size*0.28,y-size*0.26,size*0.24,size*0.24,'white');
    }
    ctx.save();
    ctx.translate(-191,-38+6*sway);
    ctx.scale(1.43,1.43);
    drawMoyuTitle(ctx,lift,0);
    ctx.restore();
  }};
}

function phoneCase(ctx: Pen,ox: boolean,swing: number): void {
  const {shape,line,dot,fade} = brush(ctx,ink,7.5);
  const tint = ox ? '#ffabb2' : '#8ed7ed';
  const edge = ox ? '#df717f' : '#489db8';
  shape('M-80 -55 H80 Q103 -55 103 -31 V34 Q103 58 80 58 H-80 Q-103 58 -103 34 V-31 Q-103 -55 -80 -55Z',edge);
  shape('M-80 -55 H80 Q103 -55 103 -31 V24 Q103 48 80 48 H-80 Q-103 48 -103 24 V-31 Q-103 -55 -80 -55Z',
    fade(0,-55,0,98,ox ? '#ffe1d0' : '#ddfff5',tint),5);
  line('M-23 -44 H48 M57 -44 H67',5,'#ffffff');
  shape('M-84 -25 Q-84 -42 -68 -42 H-44 Q-28 -42 -28 -25 Q-28 -9 -44 -9 H-68 Q-84 -9 -84 -25Z',edge,4);
  for (const x of [-68,-44]) {
    dot(x,-25,10,10);
    dot(x-2,-27,4,4,'#b8dafa');
  }
  // 奶油色爪印贴纸和挂在机壳小孔上的星星。
  shape('M-14 14 Q0 -19 13 4 Q37 29 10 28 Q5 24 -7 28 Q-26 29 -14 14Z','#fff9e7',4.5);
  for(const [x,y] of [[-21,-4],[-5,-17],[13,-15],[27,-1]]) {
    dot(x,y,8,9);
    dot(x,y,4.5,5.5,'#fff9e7');
  }
  ctx.save();
  ctx.translate(76,43);
  ctx.rotate(swing);
  line('M0 0 Q-7 20 5 34',5);
  dot(1,19,7.5,7.5);
  dot(1,19,4,4,'#ff9995');
  ctx.translate(5,40);
  ctx.rotate(-swing*0.54);
  shape('M0 -19 L8 -8 L22 -6 L12 5 L14 19 L0 13 L-14 19 L-12 5 L-22 -6 L-8 -8Z','#ffe27c',5);
  ctx.restore();
}

function phone(ctx: Pen,m: ExpressionPose,t: number,exit: number,ox: boolean,handoff = false): Gesture {
  const a = m.reach;
  const lift = ramp(t,0.9,1.61)*(1-ramp(exit,0.05,0.42));
  const u = Math.max(0,t-1.6);
  const phase = u%7.6;
  const game = plateau(phase,0,0.3,4.98,5.49)+bell(phase,6.68,7.13,7.6);
  const tap = Math.sin(u*tau*1.85)*game*lift;
  const lean = Math.sin(u*tau/3.8)*lift;
  const peek = plateau(phase,5.04,5.59,6.25,6.88)*lift;
  const joy = bell(phase,3.34,3.82,4.67)*lift;
  const jump = bell(phase,3.28,3.53,3.97)*lift;
  const caught = handoff ? 0 : bell(exit,0,0.14,0.44)*a;
  const shift = (ox ? -1 : 1);
  const turn = shift*(Math.sin(u*tau/1.9)*game-1.55*peek)*lift;
  m.head = nod(shift*7*a+6*turn,5*m.park+11*a-16*peek-11*jump-14*caught+2*tap,
    2.4*m.park-2*a+3*lean+2.6*turn+shift*3*caught);
  m.eyeX += (ox ? 3 : 14)*a+10*turn;
  m.eyeY += 3*lift-19*peek-11*caught;
  m.happy = joy;
  m.puff = 0.55*joy;
  m.opening = caught;
  m.smallMouth = true;
  m.blink = Math.max(m.blink,lift*Math.max(bell(phase,1.72,1.81,1.93),bell(phase,6.28,6.36,6.5)));
  m.delight = joy;
  m.heartRise = ramp(phase,3.34,4.67);
  const x = (ox ? 349 : 301)+9*lean;
  const y = 444-(ox ? 46 : 34)*lift+16*peek-8*jump+6*caught;
  const tilt = 0.08*lean+0.03*tap-0.08*peek*shift+0.13*caught;
  const hand = (side: number) => ({
    x:x+side*99-5*tap, y:y+side*tilt*100+15-10*Math.max(0,tap*side),
  });
  return {left:hand(-1),right:hand(1),draw(l,r) {
    ctx.save();
    cradle(ctx,l,r,-14);
    phoneCase(ctx,ox,0.24*Math.sin(4.7*u)*lift+0.15*jump-0.6*caught-1.3*tilt);
    ctx.restore();
    const alert = Math.max(0.7*peek,caught);
    if(alert>0) {
      const p = m.head.transformPoint({x:ox ? 573 : 590,y:211});
      ctx.save();
      ctx.translate(p.x,p.y);
      ctx.rotate(0.26);
      ctx.scale(alert,alert);
      const {shape,dot} = brush(ctx,ink,6);
      shape('M-6 -7 L-14 -48 Q0 -66 14 -48 L6 -7Z','#ffcf62');
      dot(0,10,10);
      dot(0,10,5,5,'#ffcf62');
      ctx.restore();
    }
  }};
}

function pillow(ctx: Pen,ox: boolean,rest: number): void {
  const {shape,line,dot,fade} = brush(ctx,ink,7.8);
  // 脸靠上去时，枕芯向两边鼓，底边仍压在腿上。
  ctx.translate(0,45);
  ctx.scale(1+0.045*rest,1-0.12*rest);
  ctx.translate(0,-45);
  shape('M-141 -22 C-165 -66 -148 -76 -104 -53 Q-49 -39 0 -41 Q60 -40 109 -54 C153 -74 161 -53 143 -23 Q154 3 142 25 C157 62 136 72 103 51 Q8 63 -105 52 C-141 75 -162 54 -144 25 Q-154 5 -141 -22Z',
    fade(0,-54,0,111,ox ? '#ffdecc' : '#e3e2ff',ox ? '#f49899' : '#a196df'));
  line('M-130 22 Q-129 37 -109 38 Q0 51 103 38 Q125 37 132 21',5,'#fff4e2');
  line('M-137 -47 L-119 -34 M138 -45 L120 -34 M129 46 L116 39 M-130 47 L-115 39',4,ox ? '#c87576' : '#8e7ac7');
  shape('M-3 -25 C-18 -5 3 20 24 6 C18 37 -27 34 -28 5 Q-29 -17 -3 -25Z','#ffe493',4.5);
  for (const [x,y,r] of [[-71,3,1],[67,12,0.85],[37,-12,0.55],[-46,19,0.55]]) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(r,r);
    shape('M0 -16 Q3 -2 13 0 Q2 3 0 17 Q-3 3 -13 0 Q-2 -2 0 -16Z','#fff5d7',3.5);
    ctx.restore();
  }
  dot(6,-9,3.8,3.8,'#fffbe2');
}

function snores(ctx: Pen,head: DOMMatrix,t: number,amount: number,ox: boolean): void {
  if (amount<=0) return;
  const {line} = brush(ctx,ink,6);
  const start = head.transformPoint({x:ox ? 545 : 576,y:ox ? 268 : 287});
  for(let i=0;i<3;i++){
    const v = (t/3.7+i/3)%1;
    const scale = 0.53+0.88*v;
    ctx.save();
    ctx.translate(start.x+89*v+9*Math.sin(tau*v),start.y-184*v);
    ctx.rotate(-0.16+0.14*Math.sin(tau*v+i));
    ctx.scale(scale,scale);
    ctx.globalAlpha*=amount*plateau(v,0,0.2,0.65,1);
    const z = 'M-13 -13 H13 L-13 13 H13';
    line(z,13,'#fffaf4');
    line(z,7,ox ? '#8b5054' : '#574575');
    ctx.restore();
  }
}

function sleep(ctx: Pen,m: ExpressionPose,t: number,exit: number,ox: boolean): Gesture {
  const a = m.reach;
  const yawn = plateau(t,0.63,1.24,1.59,2.06)*a*(1-ramp(exit,0,0.25));
  const drop = ramp(t,1.65,2.66)*(1-ramp(exit,0.04,0.49));
  const soft = bell(t,2.36,2.68,3.02)*drop;
  const breath = Math.sin((t-2.66)*tau/3.7)*drop;
  const snuggle = bell((t+2.35)%13.2,9.36,10.15,11.6)*drop;
  const wake = bell(exit,0.13,0.41,0.62)*ramp(t,1.18,2.56);
  const deep = ramp(t,1.92,2.45)*(1-ramp(exit,0.02,0.32));
  const side = ox ? 1 : -1;
  const pillowY = 480-13*a+6*soft+3*breath;
  const tilt = side*(7*drop+3*snuggle-2*yawn)+0.8*breath;
  m.head = nod(side*(9*drop+6*snuggle),5*m.park-14*yawn+61*drop+8*soft+5*breath-13*wake,
    2.4*m.park-2.4*a+tilt);
  m.eyeY += 3*a-6*wake;
  m.eyeX += 10*a;
  m.blink = Math.max(m.blink,0.85*yawn,deep,0.78*bell(exit,0.25,0.33,0.46)*ramp(t,1.6,2.6));
  m.happy = yawn*0.85;
  m.puff = 0.28*yawn+0.24*deep;
  m.sleep = deep;
  m.blush = 0.28*deep;
  m.opening = yawn;
  const hand = (dir: number) => ({
    x: (ox ? 327 : 312)+dir*(135-2*drop-8*snuggle)+side*4*snuggle,
    y: pillowY-12-14*yawn+dir*(tilt*0.63+3*breath),
  });
  return {left:hand(-1),right:hand(1),cradle:true,draw(l,r) {
    ctx.save();
    cradle(ctx,l,r,12);
    pillow(ctx,ox,0.8*drop+0.2*soft);
    ctx.restore();
    snores(ctx,m.head,t,ramp(t,2.63,3.43)*(1-ramp(exit,0,0.32)),ox);
  }};
}

export function drawSeatedIdle(ctx: Pen, character: Character, pose: SeatedIdle): DOMMatrix {
  const { activity,exit } = pose;
  const ox = character==='一二';
  const t = Math.max(0,pose.elapsedMs/1000);
  const park = ramp(t,0,parkTime)*(1-ramp(exit,released,1));
  const reach = ramp(t,parkTime,1.05)*(1-ramp(exit,activity==='sleep' ? 0.28 : 0.22,released));
  const m: ExpressionPose = {
    park, reach, head:nod(0,5*park,2.4*park), eyeX:-10*park, eyeY:8*park,
    happy:0, blink:bell(t,0.33,0.418,0.51)*park, puff:0,
    opening:0, smallMouth:false, chew:0, delight:0, heartRise:0,
  };
  const gesture = activity==='fishing' ? fishing(ctx,m,t,exit,ox)
    : activity==='phone' ? phone(ctx,m,t,exit,ox,pose.handoff)
    : sleep(ctx,m,t,exit,ox);
  return drawGesture(ctx,m,gesture,ox,pose);
}
