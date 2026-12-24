import { bell, plateau } from './drawUtils';
import { drawOxBoot, drawOxFace, drawOxPaw, drawSeatedArmor, oxArm, oxRestPaw } from './duo';
import type { Pen } from './illustration';
import { ramp } from './seatedGesture';
import { drawSleeve, holdTwig, restGrip } from './twigArm';

// 枝梢绕虎口摆动，手腕与袖子共用握点。起跳时上提，落云时晚半拍收回。
function twigGrip(t: number, sail: number) {
  const lift = ramp(t,285,705);
  const jump = bell(t,680,1015,1450);
  const dip = bell(t,1320,1540,1780);
  const x = restGrip.x-28*lift-18*jump+7*dip+13*sail;
  const y = restGrip.y-29*lift-39*jump+11*dip+13*sail;
  const angle = 0.12*lift-0.73*bell(t,715,1070,1420)+0.21*dip+0.37*sail;
  const dx = restGrip.tipX-restGrip.x, dy = restGrip.tipY-restGrip.y;
  return { x,y,tipX: x+dx*Math.cos(angle)-dy*Math.sin(angle), tipY: y+dx*Math.sin(angle)+dy*Math.cos(angle) };
}

// 伸靴时脚跟仍压在甲裙下缘。落座之前左右脚先后收回，靴尖再放平。
function boots(ctx: Pen, t: number, sail: number): void {
  const tuck = bell(t,375,605,751);
  const left = bell(t,601,778,1000);
  const right = bell(t,665,826,1120);
  const swing = bell(t,795,1035,1210)-0.8*bell(t,1070,1275,1450)+0.48*sail;
  drawOxBoot(ctx,239-12*left-11*swing+6*tuck,477+35*left-14*swing-7*tuck,-0.42-0.25*swing+0.19*left);
  drawOxBoot(ctx,445-6*right-9*swing-5*tuck,489+25*right+8*swing-11*tuck,0.35-0.29*swing-0.14*right);
}

// 先抬肘，爪子从胸甲前绕到脸侧。挥手沿弧线摆，避免来回平移。
function salute(ctx: Pen, t: number, sail: number): void {
  const lift = ramp(t,610,1020);
  const tuck = bell(t,280,570,805);
  const wave = Math.sin((t-983)*Math.PI/199)*plateau(t,910,1120,1800,2030);
  const arc = Math.sin(Math.PI*lift);
  const paw = {
    x: oxRestPaw.x+98*lift+21*wave+29*arc-9*tuck+14*sail,
    y: oxRestPaw.y-116*lift+21*wave+22*arc+6*wave*wave+5*tuck+38*sail,
  };
  // 肩膀锚定胸甲，袖口的两边沿同一条弧线移到爪心下方。
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(458,379);
  ctx.bezierCurveTo(496+7*lift,362+20*lift,525+22*lift,397-29*lift,
    paw.x+51-74*lift,paw.y+11-15*lift);
  ctx.quadraticCurveTo(paw.x+35-26*lift,paw.y+40-65*lift,paw.x-7+32*lift,paw.y+22-10*lift);
  ctx.bezierCurveTo(451+137*lift,436-48*lift,451+73*lift,436+5*lift,451,436);
  ctx.lineTo(432,399);
  ctx.closePath();
  ctx.fillStyle = oxArm.sleeve;
  ctx.fill();
  ctx.strokeStyle = oxArm.ink;
  ctx.lineWidth = 9;
  ctx.stroke();
  drawOxPaw(ctx,paw,-1.2*lift+0.85*wave);
}

export function drawOxRider(ctx: Pen, t: number, crouch: number, squash: number, sail: number): void {
  const down = bell(t,225,490,735);
  const leap = bell(t,655,970,1260);
  const glance = bell(t,1170,1495,1800);
  const nod = bell(t,1520,1700,1920);
  const head = new DOMMatrix()
    .translate(316-8*down+7*leap-7*glance,374+10*crouch-9*leap+9*squash-6*nod)
    .rotate(-4*down+4.5*leap-6*glance+4*nod-5*sail)
    .translate(-316,-374);
  const grip = twigGrip(t,sail);
  const focus = plateau(t,235,403,630,820) + plateau(t,1210,1410,1640,1810);
  drawSeatedArmor(ctx);
  boots(ctx,t,sail);
  salute(ctx,t,sail);
  drawSleeve(ctx,grip,oxArm);
  drawOxFace(ctx,{
    head,focus,lookX:-11*down-7*glance,lookY:8*down+2*glance,
    blink:plateau(t,500,600,675,760),wink:plateau(t,1420,1510,1650,1760),
  },{
    smile: 1-plateau(t,245,430,637,846)-0.62*bell(t,1205,1390,1600),
    opening: 0,smallMouth:false,chew:0,
    blush: 0.52*plateau(t,655,900,1190,1400)+0.65*plateau(t,1400,1610,1910,2210),
    glint: ramp(t,795,1180),
    bowTilt: -0.08*down+0.16*bell(t,704,1040,1290)-0.14*bell(t,1120,1370,1590)+0.11*nod+0.28*sail,
  });
  holdTwig(ctx,grip,oxArm);
}
