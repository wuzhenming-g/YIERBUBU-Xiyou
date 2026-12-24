import { drawOxBody, drawOxFace, drawOxPaw, drawSeatedOx, oxArm, oxRestPaw } from './duo';
import type { ArmColors } from './twigArm';
import { bubuArm, bubuFace, drawBranch, drawBubuBody, drawSeated } from './bubu';
import { bell, mix, smoothStep } from './drawUtils';
import { brush, type Pen } from './illustration';
import { drawSleeve, drawThumb, fist, restGrip } from './twigArm';

export type Point = { x: number; y: number };
export interface ExpressionPose {
  head: DOMMatrix;
  park: number;
  reach: number;
  eyeX: number;
  eyeY: number;
  happy: number;
  puff: number;
  blink: number;
  opening: number;
  smallMouth: boolean;
  chew: number;
  delight: number;
  heartRise: number;
  wink?: number;
  stretch?: number;
  blush?: number;
  sleep?: number;
  protest?: number;
}
export interface Gesture {
  left: Point;
  right: Point;
  draw: (left: Point, right: Point) => void;
  cradle?: boolean;
  kick?: { left: number; right: number };
  twigOnDesk?: boolean;
  finish?: (left: Point, right: Point) => void;
}

const { ink, fur, sleeve } = bubuArm;
export const lip = { x: 280, y: 298 };
export const between = (a: Point, b: Point, t: number) => ({ x: mix(a.x,b.x,t), y: mix(a.y,b.y,t) });
export const ramp = (v: number, a: number, b: number) => smoothStep((v-a)/(b-a));

export interface GestureTiming {
  elapsedMs: number;
  exit: number;
  handoff?: boolean;
}

export const parkTime = 0.43;
export const released = 0.62;

// 在放好道具、收回双手后切换动作。若已开始拾枝，从对应的握枝位置继续。
export function gestureHandoffMs(pose: GestureTiming): number | null {
  if (pose.exit < released) return null;
  const progress = (1-pose.exit)/(1-released);
  return Math.min(parkTime*1000,pose.elapsedMs)*progress;
}

// 帽子、头箍、耳朵、腮红和表情都在坐姿原画的头部坐标内。
export function drawBubuExpression(ctx: Pen, m: Pick<ExpressionPose,
  'head' | 'eyeX' | 'eyeY' | 'happy' | 'blink' | 'wink' | 'puff' | 'opening' | 'smallMouth' | 'chew' | 'sleep' | 'protest'> & { cheer?: boolean }): void {
  const { line, dot, shape } = brush(ctx,ink,7.8);
  const { head, happy, puff, blink, opening, smallMouth, chew, protest = 0 } = m;
  ctx.save();
  ctx.transform(head.a,head.b,head.c,head.d,head.e,head.f);
  bubuFace(ctx,'none',puff > 0 ? { head, cheek: { x: -10*puff, y: 5*puff } } : undefined);
  ctx.save();
  ctx.globalAlpha *= Math.min(1,happy + 0.5*puff);
  for (const x of [184,410]) {
    ctx.save();
    ctx.translate(x,333);
    line('M-13 4 L-8 -6 M0 5 L5 -5 M12 6 L17 -4',4.4,'#e57957');
    ctx.restore();
  }
  ctx.restore();

  for (const [x,y,w,h,angle] of [[212.6,292.7,16.5,17.8,-0.23],[352.9,289.2,18.3,18.5,-0.2]]) {
    ctx.save();
    const closed = Math.max(happy,blink,ramp(protest,0,0.5),x < 280 ? (m.wink ?? 0) : 0);
    ctx.translate(x+m.eyeX,y+m.eyeY);
    ctx.rotate(angle*(1-closed));
    // 先眯眼，再把同一条眼线折成「> <」，不叠画第二双眼睛。
    if (protest > 0.5) {
      const fold = ramp(protest,0.5,1);
      if (x > 280) ctx.scale(-1,1);
      ctx.beginPath();
      ctx.moveTo(4-w,-12*fold);
      ctx.lineTo(w-4,0);
      ctx.lineTo(4-w,12*fold);
      ctx.lineWidth = 8+1.5*fold;
      ctx.strokeStyle = ink;
      ctx.stroke();
      ctx.restore();
      continue;
    }
    const arch = -17*happy+7*(m.sleep ?? 0), radius = (h-4)*(1-closed);
    ctx.beginPath();
    ctx.moveTo(-w+4,0);
    ctx.bezierCurveTo(-w+4,arch-radius*1.36,w-4,arch-radius*1.36,w-4,0);
    ctx.bezierCurveTo(w-4,arch+radius*1.36,-w+4,arch+radius*1.36,-w+4,0);
    ctx.fillStyle=ctx.strokeStyle=ink;
    ctx.lineWidth=8+2*happy;
    ctx.fill();ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  ctx.translate(lip.x,lip.y+chew*3);
  ctx.scale(1-0.23*chew,1-0.11*chew);
  if(opening < 1) {
    ctx.save();
    ctx.globalAlpha *= 1-ramp(opening,0,0.36);
    line('M-16.5 -4.6 C-15.6 4 -7.8 5.3 -1.3 -2.5 C5.4 4.9 15.1 4.5 16.4 -4.9');
    ctx.restore();
  }
  if(opening > 0) {
    ctx.save();
    ctx.globalAlpha *= ramp(opening,0,0.36);
    ctx.scale(smallMouth ? 0.72 : 1.12,0.28+opening*(smallMouth ? 0.5 : 0.9));
    if (m.cheer) {
      shape('M-17 -5 Q-6 1 0 -6 Q8 0 17 -5 C18 21 -16 21 -17 -5 Z','#a64444',6);
      dot(0,7,9,4,'#ff9683');
    } else {
      shape('M-16 -4 C-17 -21 18 -21 16 -3 Q15 15 0 15 Q-15 14 -16 -4 Z',ink,4);
      dot(0,6,10,5,'#ff9986');
    }
    ctx.restore();
  }
  ctx.restore();
  ctx.restore();
}

function paw(ctx: Pen, p: Point, right: boolean, reach: number, {ink,fur}: ArmColors): void {
  const {shape,line}=brush(ctx,ink,10);
  ctx.save();
  ctx.translate(p.x,p.y);
  if(right) {
    // 从原画的斜袖口逐渐露出掌心。
    ctx.beginPath();
    ctx.moveTo(-28,11-8*reach);
    ctx.quadraticCurveTo(-11-20*reach,-18-12*reach,10-9*reach,-29);
    ctx.bezierCurveTo(36,-5-24*reach,20+20*reach,41,-28+11*reach,18+8*reach);
    ctx.closePath();
    ctx.fillStyle=fur;
    ctx.strokeStyle=ink;
    ctx.lineWidth=10;
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.rotate(-0.36*reach);
    ctx.translate(-161,-404);
    shape(fist,fur);
  }
  if(reach>0){
    ctx.globalAlpha*=reach;
    line(right ? 'M-25 -8 Q-15 -15 -10 -8' : 'M189 399 Q183 394 176 398',5.6);
  }
  ctx.restore();
}

function strokeSleeve(ctx: Pen, width: number, {ink,sleeve}: ArmColors): void {
  ctx.lineCap='round';
  ctx.strokeStyle=ink;
  ctx.lineWidth=width;
  ctx.stroke();
  ctx.strokeStyle=sleeve;
  ctx.lineWidth=width-19;
  ctx.stroke();
}

// 肩部藏在下巴后面，小臂从袖内伸出，末端收进爪心。
function frontSleeve(ctx: Pen, elbow: Point, wrist: Point, amount: number, stretch: number, colors: ArmColors): void {
  if (amount<=0) return;
  const end=between(wrist,elbow,Math.min(0.7,18/Math.max(1,Math.hypot(wrist.x-elbow.x,wrist.y-elbow.y))));
  ctx.save();
  ctx.globalAlpha*=amount;
  ctx.beginPath();
  ctx.moveTo(elbow.x,elbow.y);
  const bow = (end.x < elbow.x ? -1 : 1)*42*stretch;
  ctx.quadraticCurveTo(mix(elbow.x,end.x,0.5)+bow,mix(elbow.y,end.y,0.5)+9,end.x,end.y);
  strokeSleeve(ctx,70+8*stretch,colors);
  // 袖口两侧勾线，靠肩的一端与衣服连为一体。
  ctx.fillStyle=colors.sleeve;
  ctx.beginPath();
  ctx.ellipse(elbow.x,elbow.y-10,30,28,0,0,Math.PI*2);
  ctx.fill();
  ctx.restore();
}

function delight(ctx: Pen, m: ExpressionPose): void {
  if(!m.delight) return;
  const q=m.delight;
  ctx.save();
  ctx.translate(546,297-65*m.heartRise);
  ctx.rotate(0.22);
  ctx.scale(q,q);
  const {shape,line}=brush(ctx,ink,6.5);
  shape('M0 21 C-54 -10 -13 -40 0 -14 C18 -38 50 -5 0 21 Z','#ff887c');
  line('M-15 -7 Q-15 -11 -11 -12',4,'#ffe4cb');
  ctx.restore();
}

function pigTorso(ctx: Pen, reach: number, kick?: Gesture['kick']): void {
  const {line}=brush(ctx,ink,10.5);
  drawBubuBody(ctx,false,'meal',kick);
  ctx.beginPath();
  ctx.moveTo(416,364);
  ctx.quadraticCurveTo(403,418,436,443);
  ctx.quadraticCurveTo(463,465,505,455);
  ctx.quadraticCurveTo(516+32*reach,419,526-16*reach,384);
  ctx.quadraticCurveTo(494,353,464,346);
  ctx.closePath();
  ctx.fillStyle=sleeve;
  ctx.strokeStyle=ink;
  ctx.lineWidth=11;
  ctx.fill();
  ctx.stroke();
  line('M511 438 Q506 458 520 465 Q535 466 541 451',8);
  if (reach<1) {
    ctx.save();
    ctx.globalAlpha*=1-reach;
    line('M455 412 L489 434',8);
    ctx.restore();
  }
}

function oxFace(ctx: Pen, m: ExpressionPose): void {
  const attentive = m.park*(1-m.happy);
  drawOxFace(ctx, {
    head: m.head, lookX: m.eyeX-8*m.reach, lookY: m.eyeY,
    focus: attentive, blink: m.blink, wink: m.wink,
    cheek: m.puff>0 ? { x:-8*m.puff, y:4*m.puff } : undefined,
  }, {
    opening: m.opening, smallMouth: m.smallMouth, chew: m.chew,
    blush: Math.min(1,(m.blush ?? 0)+m.puff*0.58+m.happy*0.3),
    smile: 1-m.park + 0.63*m.happy*m.park*(1-m.opening),
  });
}

// 放下的树枝能跟键盘一起移走，角色离座后不再跟着手腕。
export function drawGestureTwig(ctx: Pen, park: number): void {
  const branch = between(restGrip,{x:139,y:520},park);
  ctx.save();
  ctx.translate(branch.x,branch.y);
  ctx.rotate(park*1.09);
  ctx.translate(-restGrip.x,-restGrip.y);
  drawBranch(ctx);
  ctx.restore();
}

export function drawGesture(ctx: Pen, m: ExpressionPose, gesture: Gesture, ox: boolean, timing: GestureTiming): DOMMatrix {
  // 下一段动作从收好树枝的眨眼帧开始。提前合眼，避免交接帧突然眨眼。
  if (timing.handoff) {
    const blink = bell(Math.min(parkTime,timing.elapsedMs/1000),0.33,0.418,0.51);
    m.blink = Math.max(m.blink,blink*ramp(timing.exit,0.49,released));
  }
  const colors = ox ? oxArm : bubuArm;
  const {reach,park,head}=m;
  if(!park) {
    if (ox) drawSeatedOx(ctx,{head});
    else drawSeated(ctx);
    return head;
  }
  const branch=between(restGrip,{x:139,y:520},park);
  const left=between(branch,gesture.left,reach);
  const right=between(ox ? oxRestPaw : {x:514,y:415},gesture.right,reach);
  left.y-=22*Math.sin(Math.PI*reach) + 14*park*(1-reach);
  right.y+=14*Math.sin(Math.PI*reach);
  ctx.lineCap=ctx.lineJoin='round';
  if (ox) {
    drawOxBody(ctx,reach);
    const elbow = between(left,{x:193,y:418},ramp(reach,0.52,0.93));
    drawSleeve(ctx,{...restGrip,...elbow},oxArm);
  } else {
    ctx.beginPath();
    ctx.moveTo(231,366);
    ctx.quadraticCurveTo(193,412+85*park-62*reach,left.x+18,left.y-2);
    strokeSleeve(ctx,77,colors);
    pigTorso(ctx,reach,gesture.kick);
  }
  // 趴枕头时脸颊压在臂弯上，枕头与爪子仍在最上层。
  const drawForearms = () => {
    const stretch = m.stretch ?? 0;
    const tuck = m.sleep ?? 0;
    frontSleeve(ctx,{x:461+17*stretch+20*tuck,y:417-26*stretch+27*tuck},right,ramp(reach,0.1,0.5),stretch,colors);
    frontSleeve(ctx,{x:193-11*stretch-21*tuck,y:418-26*stretch+28*tuck},left,ramp(reach,0.52,0.93),stretch,colors);
  };
  if (gesture.cradle) drawForearms();
  if (ox) oxFace(ctx,m);
  else drawBubuExpression(ctx,m);
  if(reach>0) {
    if (!gesture.cradle) drawForearms();
    ctx.save();
    ctx.globalAlpha*=ramp(reach,0.72,1);
    gesture.draw(left,right);
    ctx.restore();
  }
  if (ox) drawOxPaw(ctx,right,reach);
  else paw(ctx,right,true,reach,colors);
  if (!gesture.twigOnDesk) drawGestureTwig(ctx,park);
  paw(ctx,left,false,reach,colors);
  if (park<1) {
    ctx.save();
    ctx.globalAlpha*=1-ramp(park,0.66,1);
    drawGestureTwig(ctx,park);
    ctx.restore();
  }
  if(park<1){
    ctx.save();
    ctx.globalAlpha*=1-ramp(park,0.6,1);
    ctx.translate(left.x-restGrip.x,left.y-restGrip.y);
    drawThumb(ctx,colors);
    ctx.restore();
  }
  gesture.finish?.(left,right);
  delight(ctx,m);
  return head;
}
