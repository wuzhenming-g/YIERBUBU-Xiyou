import { bubuArm, drawBranch, drawBubuBody } from './bubu';
import { bell, plateau } from './drawUtils';
import { brush, type Pen } from './illustration';
import { drawBubuExpression, ramp } from './seatedGesture';
import { drawThumb, fist, restGrip } from './twigArm';

const { ink, fur, sleeve } = bubuArm;

// 虎口、树枝和拇指绕手腕同步转动。起跳时枝梢慢半拍，腾空后顺势摆回。
function twigArm(ctx: Pen, t: number, sail: number, drawHand: boolean): void {
  const raise = ramp(t,285,675);
  const lift = bell(t,665,1010,1460);
  const angle = 0.34*raise + 0.50*lift - 0.22*bell(t,1320,1535,1730) - 0.48*sail;
  ctx.save();
  ctx.translate(234-14*raise-20*lift,368);
  ctx.rotate(angle);
  ctx.translate(-234,-368);
  const { shape } = brush(ctx,ink,10.5);
  if (!drawHand) {
    ctx.beginPath();
    ctx.moveTo(275,354);
    ctx.bezierCurveTo(300,411,237,447,174,442);
    ctx.quadraticCurveTo(149,413,182,365);
    ctx.quadraticCurveTo(229,359-60*lift,275,354);
    ctx.closePath();
    ctx.fillStyle = sleeve;
    ctx.lineWidth = 10.5;
    ctx.strokeStyle = ink;
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.translate(restGrip.x,restGrip.y);
    ctx.rotate(-0.22*raise - 1.18*bell(t,675,995,1440) + 0.21*bell(t,1020,1320,1620) + 0.54*sail);
    ctx.translate(-restGrip.x,-restGrip.y);
    shape(fist,fur,10);
    drawBranch(ctx);
    drawThumb(ctx,bubuArm);
  }
  ctx.restore();
}

function wave(ctx: Pen, t: number, crouch: number): void {
  const lift = ramp(t,635,1000);
  const flap = Math.sin((t-990)*Math.PI/196)*plateau(t,865,1080,1760,1990);
  const x = 514 + 45*lift + 19*flap - 7*crouch;
  const y = 415 - 106*lift + 25*flap + 16*crouch;
  // 袖口和小爪共用腕点与转角，翻掌时袖边也随之转过来。
  const angle = -1.37*lift+0.45*flap;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const { line } = brush(ctx,ink,10.5);
  ctx.beginPath();
  ctx.moveTo(416,364);
  ctx.quadraticCurveTo(403,418,436,443);
  ctx.bezierCurveTo(465+44*lift,465,493+42*lift,456-37*lift,x-9*cos-36*sin,y-9*sin+36*cos);
  ctx.bezierCurveTo(x+6*cos-37*sin,y+6*sin+37*cos,x+9*cos+26*sin,y+9*sin-26*cos,
    x+12*cos+31*sin,y+12*sin-31*cos);
  ctx.quadraticCurveTo(494,353,464,346);
  ctx.closePath();
  ctx.fillStyle = sleeve;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 11;
  ctx.fill();
  ctx.stroke();
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(-28,11-12*lift);
  ctx.quadraticCurveTo(-11-23*lift,-18-17*lift,10-14*lift,-29);
  ctx.bezierCurveTo(36,-5-35*lift,20+24*lift,41-10*lift,-28+11*lift,18+12*lift);
  ctx.closePath();
  ctx.fillStyle = fur;
  ctx.lineWidth = 10.5;
  ctx.fill();
  ctx.stroke();
  ctx.globalAlpha *= 1-lift;
  line('M-59 -3 L-25 19',8);
  ctx.restore();
}

export function drawBubuRider(ctx: Pen, t: number, crouch: number, squash: number, sail: number): void {
  const spring = bell(t,680,961,1260);
  const joy = plateau(t,695,875,1240,1430) + ramp(t,1610,1800);
  const down = bell(t,225,462,714);
  const glance = bell(t,1250,1520,1750);
  const fly = ramp(t,1840,2180);
  const head = new DOMMatrix()
    .translate(316-9*down+8*fly,374+12*crouch-9*spring+7*squash)
    .rotate(-4.6*down+5*spring-5*glance-6*fly)
    .translate(-316,-374);
  twigArm(ctx,t,sail,false);
  drawBubuBody(ctx,false,'meal',{
    left: bell(t,600,785,1130)+0.35*bell(t,1150,1290,1420),
    right: bell(t,655,810,1180)+0.22*bell(t,1160,1340,1440),
  });
  wave(ctx,t,crouch);
  drawBubuExpression(ctx,{
    head, eyeX: -10*down-9*glance, eyeY: 8*down+3*glance,
    blink: plateau(t,479,608,707,836), happy: joy, puff: 0.65*crouch,
    opening: 0.92*plateau(t,700,865,1210,1430) + 0.68*plateau(t,1640,1800,1960,2210),
    smallMouth: false, cheer: true, chew: 0,
  });
  twigArm(ctx,t,sail,true);
}
