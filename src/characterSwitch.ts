import { drawSeatedPet, drawTwigPet, retractTwig, seat, type Tip } from './twigDesk';
import { bearToScene, drawWorkstation, type Character, type Workstation } from './bearScene';
import { bell, clamp, mix, oval, plateau, smoothStep } from './drawUtils';
import { drawMitten, drawPetHead, type Expression } from './roundPose';
import { brush, type Pen } from './illustration';

// 交班用桌前的同一套角色。所有位移按时间计算，脚掌为落地点，颈部为头和头饰共用的转轴。
export const characterSwitchMs = 4_540;
const base = bearToScene.transformPoint({x: 120, y: 199});
const floor = 421;
const stageScale = 1.44;
const middle = 300;
const contact = 1_900;
const tapY = 326;
const standPhase = 0.62;
const headDrop = 3;
const heart = new Path2D('M0 14 C-5 10 -21 0 -14 -10 C-10 -16 -3 -13 0 -8 C4 -14 11 -16 15 -9 C21 1 5 11 0 14 Z');
const shine = new Path2D('M0 -9 Q1 -1 7 0 Q1 1 0 9 Q-1 1 -7 0 Q-1 -1 0 -9');

function sparkle(ctx: Pen, x: number, y: number, scale: number, angle: number): void {
  if (scale < 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#ffdf66';
  ctx.strokeStyle = '#a74521';
  ctx.lineWidth = 1.8;
  ctx.stroke(shine);
  ctx.fill(shine);
  ctx.restore();
}

function accents(ctx: Pen, t: number): void {
  const flash = bell(t, contact-38, contact+58, contact+354);
  if (flash > 0) {
    const r = 18 + 43 * smoothStep((t-contact+38)/310);
    for (const direction of [-1, 1]) {
      sparkle(ctx, middle + direction*r*0.67, tapY-r*0.98, 1.5*flash, direction*0.19);
      sparkle(ctx, middle + direction*r*0.76, tapY+r*0.65, 0.79*flash, -direction*0.36);
    }
  }
  const rise = clamp((t-2140)/1010);
  if (rise <= 0 || rise >= 1) return;
  const scale = plateau(rise, 0, 0.21, 0.64, 1) * (1 + 0.2*bell(rise,0.1,0.25,0.41));
  const y = 124 - rise*85;
  ctx.save();
  ctx.translate(middle + 5*Math.sin(2*Math.PI*rise), y);
  ctx.rotate(0.11*Math.sin(3*Math.PI*rise));
  ctx.scale(scale*1.65, scale*1.65);
  ctx.lineWidth = 2.35;
  ctx.lineJoin = 'round';
  ctx.fillStyle = '#ff7077';
  ctx.strokeStyle = '#64232b';
  ctx.fill(heart);
  ctx.stroke(heart);
  ctx.fillStyle = '#ffe2ce';
  oval(ctx,-8,-7,3.5,1.6,-0.68);
  ctx.restore();
  sparkle(ctx, middle-43, y-1, scale*0.89, 0.21);
  sparkle(ctx, middle+43, y+7, scale*0.68, -0.23);
}

interface Step {
  x: number;
  lift: number;
  compression: number;
  stride: number;
  lean: number;
}

// 起跳前屈膝、离地后脚尖向后、落地时回弹。即使浏览器掉帧也按同一时刻求位置。
function jump(step: Step, t: number, from: number, to: number, distance: number, height: number): void {
  const u = clamp((t-from)/(to-from));
  const air = 4*u*(1-u);
  step.x += distance * mix(u, smoothStep(u), 0.38);
  step.lift += height * air;
  step.stride += Math.sign(distance) * Math.sin(2*Math.PI*u) * air;
  step.lean += Math.sign(distance) * (0.05 * air + 0.064 * Math.sin(Math.PI*2*u));
  step.compression += 0.86*bell(t,from-152,from-40,from+68) - 0.23*air
    + bell(t,to-63,to+32,to+159) - 0.12*bell(t,to+87,to+170,to+254);
}

function steps(t: number, dir: number, leaving: boolean): Step {
  const stand = middle + dir*146;
  const p = { x: leaving ? base.x : middle + dir*440, lift:0, stride:0, lean:0, compression:0 };
  if (leaving) {
    jump(p,t,302,866,stand-base.x,38);
  } else {
    jump(p,t,278,808,-dir*182,44);
    jump(p,t,900,1340,-dir*112,36);
  }
  // 靠拢碰爪，然后短暂贴脸。
  p.x -= dir * (32*plateau(t,1570,1870,2800,3140) + 20.5*plateau(t,2050,2320,2750,3060));
  p.lift += 13 * bell(t,1580,1790,1970) + 13 * bell(t,2800,2950,3140);
  p.compression += 0.57*bell(t,1410,1560,1640) + 0.6*bell(t,1880,1990,2140)
    + 0.32*bell(t,2250,2390,2540) + 0.47*bell(t,3080,3150,3280);
  if (leaving) {
    jump(p,t,3240,3620,dir*112,33);
    jump(p,t,3690,4110,dir*186,42);
  } else {
    jump(p,t,3340,4030,base.x-stand,37);
  }
  return p;
}

// 交班时肩部收在脸颊下，腰腹最宽处放在小爪下方，衣摆和肚子沿脚背收圆。
function drawWalkingBody(ctx: Pen, who: Character): void {
  if (who === '一二') {
    const { shape, line } = brush(ctx, '#291311', 3.4);
    shape('M97 119 Q76 121 66 146 L62 158 Q61 164 74 167 C80 185 105 188 121 188 C153 188 173 178 174 154 Q173 129 145 117 Z', '#291c1a');
    shape('M69 144 Q73 126 93 124 L108 132 Q92 149 69 144 Z M145 122 Q162 120 176 129 L161 145 Z', '#d6c9c7', 2.6);
    line('M74 140 Q89 142 96 129 M158 138 L169 127', 1.8);
    // 扇形甲片与腰带共用弧度，金扣保留在正面。
    shape('M77 154 Q75 173 88 178 Q104 184 115 181 L119 164 Q114 186 125 185 L140 184 Q148 184 149 178 Q167 176 168 155 Z', '#dececa', 2.5);
    line('M84 163 L98 177 M95 165 L108 177 M108 166 L95 177 M97 165 L88 173 M148 179 L149 163 M153 175 L162 165 M153 165 L161 172', 1.35);
    line('M123 174 Q126 171 130 175 Q137 168 142 172 M122 178 Q132 182 142 177', 1.4);
    shape('M74 151 Q119 166 168 152 L167 161 Q118 175 75 160 Z', '#f9df92', 2.5);
    shape('M118 163 Q115 158 122 156 C124 152 136 151 139 156 Q146 159 141 166 Q139 172 126 171 Q119 171 118 163 Z', '#ffe594', 2.35);
    line('M122 163 C124 155 140 157 138 163 Q131 171 122 163 Z', 1.45);
    return;
  }
  const { shape, dot, line, fade } = brush(ctx, '#341312', 3.65);
  shape('M94 117 C78 123 63 141 66 160 C69 180 94 188 117 188 C144 188 168 181 173 162 C178 143 162 124 145 117 Z',
    fade(100, 144, 20, 45, '#eab098', '#e1a18a'));
  shape('M102 118 C91 130 83 146 80 160 Q58 163 60 150 Q63 131 84 118 Z M139 118 C148 130 147 153 160 158 Q180 165 179 152 C178 135 164 120 150 118 Z', '#0b0609');
  line('M62 148 Q73 147 82 141 M157 145 Q168 152 177 145', 2.3);
  dot(111, 165, 1.95, 2.1, '#401615');
}

function shoe(ctx: Pen, a: Actor, side: number): void {
  const pig = a.who === '布布';
  const { stride, lift } = a.step;
  const height = lift/44;
  const { tucked } = a;
  ctx.save();
  const forward = stride * side;
  const spread = mix(pig ? 27 : 25, 30, tucked);
  ctx.translate(120 + side*spread + 5*forward, 185 - 4*Math.abs(forward) + height - 5*tucked);
  ctx.scale(0.97,1);
  ctx.rotate(0.34*forward - side*(0.08+height*0.22-0.5*tucked));
  ctx.fillStyle = pig ? '#e2a38a' : '#2c1818';
  ctx.strokeStyle = '#331312';
  ctx.lineWidth = 3.7;
  ctx.beginPath();
  ctx.moveTo(-14,-6);
  ctx.bezierCurveTo(-16,6,-12,12,0,12);
  ctx.bezierCurveTo(12,12,16,5,14,-6);
  ctx.bezierCurveTo(13,-24,-13,-24,-14,-6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (!pig) {
    ctx.strokeStyle = '#fff7e5';
    ctx.lineWidth = 2.6;
    ctx.beginPath();ctx.moveTo(-11,5);ctx.quadraticCurveTo(0,7,11,5);ctx.stroke();
  }
  ctx.restore();
}

interface Actor {
  who: Character;
  dir: number;
  phase: number;
  tucked: number;
  step: Step;
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  face: Expression;
  wave: number;
  tap: number;
  snuggle: number;
}

function actor(t: number, who: Character, leaving: boolean): Actor {
  const dir = who === '布布' ? 1 : -1;
  const phase = leaving ? smoothStep((t-145)/729) : 1-smoothStep((t-3470)/776);
  const step = steps(t,dir,leaving);
  const size = mix(bearToScene.a, stageScale, phase);
  const look = plateau(t, 80, 280, 1520, 1850);
  const tap = plateau(t,1540,1890,1995,2220);
  const snuggle = plateau(t,2050,2320,2750,3060);
  const wave = plateau(t,3020,3310,leaving ? 3880 : 3510,leaving ? 4090 : 3870);
  // 换到站姿后，肩膀和小脚同步展开。回座时沿相反的轨迹收拢。
  const tucked = 1 - smoothStep((phase-standPhase)/0.26);
  const greet = who === '布布' ? 1-tucked : 1;
  const c = step.compression;
  const bounce = Math.sin((t-2250)*0.013);
  const rest = Math.sin((t+dir*70)*0.006) * phase;
  const face = {
    tilt: -step.lean*0.93 + dir*(0.042*look - 0.107*tap + 0.058*snuggle + 0.05*wave) + rest*0.026,
    joy: greet*(1 - look - 0.93*bell(t,2970,3170,3440)),
    open: greet*(1 - 0.82*look + 0.52*bell(t,945,1170,1410)),
    lookX: -dir*2.4*look, lookY: -2.3*look,
    blink: bell(t,leaving ? 810 : 1285,leaving ? 884 : 1340,leaving ? 967 : 1420),
    wink: bell(t,3020,3180,3410),
    lift: -3.1*c + rest*1.45 + 1.9*snuggle*bounce,
    squeeze: c + 0.63*snuggle,
  };
  return { who, dir, phase, tucked, step, x: step.x, y: mix(base.y,floor,phase)-step.lift,
    scaleX: size*(1+0.047*c), scaleY: size*(1-0.063*c),
    face, wave, tap, snuggle };
}

function project(ctx: Pen, a: Actor): void {
  ctx.translate(a.x, a.y);
  ctx.scale(a.scaleX,a.scaleY);
  ctx.translate(-120,-199);
}

// 以头部中心对齐坐姿和起跳姿势。蹬腿时只伸展下半身，帽子和耳朵跟头一起动。
function onSeat(a: Actor): boolean {
  return a.phase < standPhase;
}

function hopFromSeat(ctx: Pen, a: Actor): void {
  const p = smoothStep(a.phase / standPhase);
  const sx = mix(seat.scale/bearToScene.a, 0.36, p)*a.scaleX;
  const sy = mix(seat.scale/bearToScene.d, 0.36, p)*a.scaleY;
  const x = a.x + mix(seat.x + 330*seat.scale - base.x, -a.scaleX, p);
  const isOx = a.who === '一二';
  const y = a.y - mix((base.y-seat.y-205*seat.scale)/bearToScene.d, (isOx ? 133.3 : 135.2) - headDrop, p)*a.scaleY;
  const stretch = 1 + 0.165*p;
  const tuck = 1 - 0.045*p;
  ctx.translate(x, y);
  ctx.scale(sx, sy);
  ctx.translate(-330, -205);
  ctx.translate(316, 374);
  ctx.scale(tuck, stretch);
  ctx.translate(-316, -374);
  const tilt = (a.face.tilt ?? 0) - (isOx ? 0.047*(a.face.joy ?? 0) : 0);
  const head = new DOMMatrix().translate(316,374).scale(1/tuck,1/stretch)
    .rotate(tilt*p*180/Math.PI).translate(-316,-374);
  drawSeatedPet(ctx, a.who, {
    head, blink: a.face.blink, lookX: -7*a.dir*p,
    focus: p*(1 - (a.face.joy ?? 1)),
  });
}

function drawActor(ctx: Pen, a: Actor): void {
  if (a.phase > 0) {
    ctx.save();
    ctx.globalAlpha *= 0.14 * a.phase * (1-a.step.lift/74);
    ctx.fillStyle = '#693522';
    oval(ctx,a.x,floor+1,73-a.step.lift*0.6,8.5);
    ctx.restore();
  }
  ctx.save();
  if (onSeat(a)) {
    hopFromSeat(ctx, a);
    ctx.restore();
    return;
  }
  project(ctx,a);
  for (const side of [-1, 1]) shoe(ctx,a,side);
  drawWalkingBody(ctx, a.who);
  ctx.translate(0, headDrop);
  drawPetHead(ctx, a.who, a.face);
  ctx.restore();
}

function drawArms(ctx: Pen, a: Actor, t: number): void {
  if (onSeat(a)) return;
  const { who, tap, wave, dir, snuggle, tucked } = a;
  ctx.save();
  project(ctx,a);
  for (const side of [-1,1]) {
    const inward = side === -dir;
    const shoulderX = 120 + side*(who === '布布' ? 40 : 37);
    let x = 120 + side*mix(35-3*snuggle, 47, tucked) + 3*a.step.stride;
    let y = 150 - 4*a.step.stride*side - 4*snuggle - 5*tucked;
    if (inward) {
      // 转到各自的局部空间，碰爪时两边掌尖相交在同一世界坐标。
      x = mix(x,120+(middle-a.x)/a.scaleX-side*12.4,tap);
      y = mix(y,199+(tapY-a.y)/a.scaleY,tap);
    } else {
      const sway = Math.sin((t-3210)*0.023);
      const hello = wave*(1-tucked);
      x = mix(x,120+side*(60+4*sway),hello);
      y = mix(y,127-7*sway,hello);
    }
    drawMitten(ctx, who, side, x, y, side*(inward ? tap : wave), shoulderX);
  }
  ctx.restore();
}

export function drawCharacterSwitch(
  ctx: Pen, time: number, from: Character, to: Character, workstation: Workstation,
  start?: Tip,
): void {
  const t = clamp(time,0,characterSwitchMs);
  const away = plateau(t,165,794,3500,4270);
  const who = t < contact ? from : to;
  const outgoing = actor(t,from,true);
  const incoming = actor(t,to,false);
  if (away < 1) {
    ctx.save();
    ctx.translate(0,away*188);
    drawWorkstation(ctx,workstation,who);
    ctx.restore();
  }
  // 在起跳前收回树枝，避免从远处键帽瞬移到脸旁。
  if (t <= 145 || t >= 4270) {
    drawTwigPet(ctx, who, t <= 145 && start ? retractTwig(start, t/145) : workstation.twig);
    return;
  }
  const actors = from === '一二' ? [outgoing,incoming] : [incoming,outgoing];
  for (const a of actors) drawActor(ctx,a);
  for (const a of actors) drawArms(ctx,a,t);
  accents(ctx,t);
}
