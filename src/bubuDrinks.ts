import { bubuArm } from './bubu';
import { bell, mix, plateau, smoothStep } from './drawUtils';
import { brush, type Pen } from './illustration';

type Drink = 'tea' | 'boba';
type Point = { x: number; y: number };
type Pickup = { t: number; park: number; reach: number; lift: number };
const { ink } = bubuArm;
const ramp = (t: number, start: number, end: number) => smoothStep((t-start)/(end-start));
const teaRim = { x: 0, y: -19 };
const strawTip = { x: -18, y: -62 };

// 每口的间隔稍有变化。珍珠到达吸管口后，才开始鼓腮、吞咽。
const pulls = [1.58, 2.87, 4.29];

export function drinkMotion(kind: Drink, pickup: Pickup, lip: Point, ox = false) {
  const { t, park, reach, lift } = pickup;
  const tea = kind === 'tea';
  const blow = tea ? (bell(t,1.27,1.66,2.07) + bell(t,2.1,2.42,2.86))*lift : 0;
  const touch = (tea ? plateau(t,2.87,3.51,4.65,5.21) : plateau(t,1.12,1.58,5.05,5.58))*lift;
  let suck = 0, pop = 0, gulp = 0, level = 0, pearl = 0;
  if (tea) {
    gulp = (bell(t,3.53,3.82,4.06) + bell(t,4.1,4.38,4.68))*lift;
  } else {
    for (const start of pulls) {
      const u = t-start;
      suck += plateau(u,0,0.22,0.47,0.65)*lift;
      pop += bell(u,0.52,0.67,0.89)*lift;
      gulp += bell(u,0.71,0.91,1.15)*lift;
      const progress = ramp(u,0.05,0.6);
      level += progress;
      if (progress>0 && progress<1) pearl = progress;
    }
  }
  const finish = (tea ? plateau(t,5.03,5.49,6.04,6.51) : plateau(t,5.4,5.76,6.06,6.49))*lift;
  const delight = (tea ? bell(t,5.16,5.77,6.42) : bell(t,5.49,5.9,6.49))*lift;
  const blink = Math.max(bell(t,0.33,0.418,0.51)*park, lift*(tea
    ? bell(t,2.74,2.84,2.97)
    : bell(t,1.05,1.14,1.25) + bell(t,3.96,4.05,4.16)));
  const happy = Math.max(finish, tea
    ? plateau(t,3.08,3.38,4.74,5.12)*lift
    : 0.76*gulp + 0.2*suck);
  const puff = 0.88*blow + 0.82*pop + 0.32*suck + 0.48*happy;
  const breath = Math.sin((t-1.08)*3.7)*lift;
  const lean = tea ? 0.8*blow + 0.61*touch : 0.75*touch + 0.23*suck;
  const sway = tea ? 0 : 1.65*Math.sin((t-1.55)*2.8)*touch;
  const tilt = 2.4*park - 4.2*reach - 1.6*lean + 0.82*breath + 1.9*gulp + 4.3*finish + sway;
  const head = new DOMMatrix()
    .translate(316 - 5*reach - 5*lean + 3*gulp,
      374 + 5*park - 6*reach + 9*lean - 9*gulp - 7*finish + 2.3*breath - 3*pop)
    .rotate(tilt).translate(-316,-374);
  const mouth = head.transformPoint(lip);

  // 杯子、两处握点、杯沿或吸管共用刚体变换。贴嘴后围绕接触点转动。
  const pivot = tea ? teaRim : strawTip;
  const angle = tea ? -2.2*lift + 1.8*blow - 0.9*touch - 3.1*gulp + 2*finish :
    4*lift + 1.5*breath - 3*touch - 2*suck + 2*pop;
  const side = ox ? -1 : 1;
  const restX = (ox ? 354 : 307) + 8*breath + side*(tea ? -14*blow : 9*finish);
  const restY = (tea ? 461 - 83*lift - 9*blow : 427 - 39*lift) - (ox ? 21*lift : 0);
  const x = mix(restX+side*pivot.x,mouth.x,touch);
  const y = mix(restY+pivot.y+2*breath,mouth.y+2,touch) - (tea ? 6 : 3)*Math.sin(Math.PI*touch);
  const cup = new DOMMatrix().translate(x,y).scale(side,1).rotate(angle).translate(-pivot.x,-pivot.y);
  return {
    ...pickup, head, mouth, blink, happy, puff, delight, heartRise: ramp(t,5.15,6.5),
    eyeX: -10*park + 14*reach - 4*touch, eyeY: 8*park - 3*reach - (tea ? 8 : 4)*touch - 4*pop,
    opening: Math.max(blow, ramp(touch,0.77,0.98)), smallMouth: true, chew: 0,
    drink: { kind, ox, cup, angle, t, blow, touch, gulp, level, pearl, suck, lift, mouth },
  };
}

type Cup = ReturnType<typeof drinkMotion>['drink'];

// 杯身上的牛大王一二，保留小角和金冠。
function oxBadge(ctx: Pen): void {
  const { shape, line, dot } = brush(ctx,ink,3.6);
  ctx.save();
  ctx.translate(0,58);
  shape('M-29 -9 Q-42 -15 -42 -4 Q-37 4 -28 1 M29 -9 Q42 -15 42 -4 Q37 4 28 1','#fff4df');
  shape('M-30 -1 C-32 -33 32 -33 30 -1 Q39 22 0 22 Q-39 22 -30 -1 Z','#fffaf1');
  shape('M-17 -19 Q-29 -26 -25 -34 Q-46 -12 -26 -9 Q-19 -10 -17 -19 Z M17 -19 Q29 -26 25 -34 Q46 -12 26 -9 Q19 -10 17 -19 Z','#855144');
  shape('M-12 -23 L-12 -34 L-6 -31 L0 -39 L6 -31 L12 -34 L12 -23 Z','#ffcb55',3);
  for (const x of [-1,1]) {
    dot(19*x,9,7,5,'#ffb9a7');
    dot(13*x,1,3.8,4.5);
  }
  line('M-5 5 Q-3 10 0 6 Q3 10 5 5',2.7);
  ctx.restore();
}

// 两只杯子互相印着对方，图案随杯壁一起转动。
function pigBadge(ctx: Pen): void {
  const {shape,line,dot}=brush(ctx,ink,3.6);
  ctx.save();
  ctx.translate(0,55);
  shape('M-26 -4 Q-48 -6 -36 -17 Q-27 -24 -18 -15 M25 -4 Q48 -7 36 -17 Q26 -23 16 -17','#ffb5a8');
  shape('M-30 4 C-40 -40 40 -40 30 4 Z','#201313');
  shape('M-30 8 C-30 -22 28 -23 30 6 Q31 22 0 21 Q-34 21 -30 8 Z','#e2a58e');
  line('M-30 2 Q-22 -12 -6 -13 Q-5 -19 0 -15 Q5 -19 7 -13 Q23 -11 30 2',5,'#ffdc6c');
  for(const x of [-1,1]) {
    dot(12*x,5,3.5,3.8);
    dot(20*x,11,5,5,'#ffcf7a');
  }
  line('M-4 7 Q-2 11 0 7 Q2 11 4 7',2.6);
  ctx.restore();
}

function teaCup(ctx: Pen, m: Cup): void {
  const {shape,line,dot,fade} = brush(ctx,ink,8.5);
  shape('M63 19 C136 -10 117 85 62 79 L64 61 C98 63 110 20 67 39 Z','#80c5ba');
  shape('M-45 89 L-42 109 Q0 119 42 109 L45 89 Z','#589e99');
  const body='M-79 0 C-79 63 -66 100 -26 103 Q4 109 35 101 Q78 92 79 0 Z';
  const clip=shape(body,fade(-14,4,18,96,'#d8f4d7','#65b9b3'));
  ctx.save();
  ctx.clip(clip);
  shape('M-91 76 Q0 111 91 76 L90 128 L-90 128 Z','#4b9f9d',0);
  line('M-79 13 Q0 42 79 13 M-74 78 Q0 110 74 78',5,'#ffefaf');
  line('M-62 29 L-57 48',7,'#f7ffec');
  if (m.ox) pigBadge(ctx);
  else oxBadge(ctx);
  ctx.restore();
  line(body);
  dot(0,0,84,20,ink);
  dot(0,0,76,13,'#fff2bf');
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0,0,70,11,0,0,Math.PI*2);
  ctx.clip();
  ctx.rotate(-m.angle*Math.PI/180);
  ctx.translate(0,2+3*m.gulp);
  dot(0,5,81,14,fade(0,-9,0,16,'#c5642c','#ffb734'));
  line('M-50 1 Q-37 6 -21 5 M28 3 L37 2',3.8,'#ffe79d');
  ctx.translate(9-12*m.blow,0);
  shape('M0 3 Q0 -12 17 -6 Q13 3 0 3 M0 3 Q-2 -8 -15 -4 Q-11 4 0 3','#8aaf48',2,'#70491f');
  ctx.restore();
}

function vapor(ctx: Pen, m: Cup): void {
  const {line} = brush(ctx,ink,5);
  ctx.save();
  ctx.globalAlpha *= (1-ramp(m.touch,0.22,0.86))*m.lift;
  for (let i=0; i<3; i++) {
    const p=(m.t*0.86+i/3)%1;
    const drift = -m.blow*(29+53*p);
    ctx.save();
    ctx.globalAlpha *= Math.sin(Math.PI*p)*0.87;
    ctx.translate(-43+32*i+drift,-17-22*p+8*m.blow);
    ctx.rotate(-1.04*m.blow+0.14*Math.sin(p*7));
    ctx.scale(0.85,0.7);
    line('M0 0 C-17 -14 16 -20 0 -39',9,'#c2745038');
    line('M0 0 C-17 -14 16 -20 0 -39',5.5,'#fff8e0');
    ctx.restore();
  }
  ctx.restore();
  if (!m.blow) return;
  // 吹气从嘴边开始，朝向液面，升起的茶雾顺势偏移。
  const origin = m.cup.inverse().transformPoint(m.mouth);
  ctx.save();
  ctx.translate(origin.x,origin.y);
  ctx.globalAlpha *= m.blow;
  ctx.translate(-m.blow*7,m.blow*8);
  line('M-5 14 Q-15 26 -30 25 M6 15 Q6 31 -6 37',4.7,'#fff6de');
  ctx.restore();
}

function pearl(ctx: Pen, x: number, y: number, r: number): void {
  const {dot} = brush(ctx,ink,4);
  dot(x,y,r,r,'#4e2125');
  dot(x-0.25*r,y-0.32*r,0.33*r,0.22*r,'#b36a57',-0.45);
}

// 吸管穿过杯盖延伸到杯底。珍珠和高光都用管子的局部坐标。
function straw(ctx: Pen, m: Cup): void {
  const {shape,line} = brush(ctx,ink,6);
  ctx.save();
  ctx.translate(strawTip.x,strawTip.y);
  ctx.rotate(-0.205);
  shape('M-11 0 Q0 -4 11 0 L11 177 Q0 182 -11 177 Z','#ff9eab');
  line('M-4 6 L-4 169',4,'#ffe3d8');
  for (const y of [17,43,69,95,121,147]) {
    line(`M-8 ${y} l16 -9`,4,'#fff0d2');
  }
  if (m.pearl>0) {
    const r=8.4*(1-ramp(m.pearl,0.93,1));
    pearl(ctx,0,170-169*m.pearl,r);
  }
  ctx.restore();
}

const cupBody = 'M-68 0 L-56 121 Q-55 136 -39 138 Q0 145 39 138 Q55 136 56 121 L68 0 Z';

function milkTea(ctx: Pen, m: Cup): void {
  const {shape, line, dot, fade} = brush(ctx,ink,8);
  const body=shape(cupBody,'#ffeddb');
  ctx.save();
  ctx.clip(body);
  // 杯子歪过去时，茶面仍接近水平，冰块随之轻轻浮动。
  ctx.save();
  const level=17+11*m.level+1.8*Math.sin(m.t*6);
  ctx.translate(0,level);
  ctx.rotate((-m.angle+2*m.suck)*Math.PI/180);
  shape('M-82 0 Q-44 -8 0 0 T82 0 V174 H-82 Z',fade(0,3,0,111,'#ffdfa7','#ce7740'),0);
  line('M-80 0 Q-44 -8 0 0 T80 0',5,'#efa452');
  for (const [x,y,r] of [[-31,5,0.29],[35,10,-0.38]]){
    ctx.save();
    ctx.translate(x,y+2.6*Math.sin(x+m.t*4));
    ctx.rotate(r);
    shape('M-15 -6 Q-15 -13 -8 -13 H9 Q15 -13 15 -7 V8 Q15 13 8 13 H-8 Q-15 13 -15 7 Z','#fffdfa78',3,'#fff8e0');
    ctx.restore();
  }
  ctx.restore();
  straw(ctx,m);
  shape('M-75 15 H75 V146 H-75 Z','#ffdda660',0);
  shape('M-65 103 Q-37 117 0 112 T65 106 L65 155 H-65 Z','#a3542d99',0);
  for (const [i,x] of [-43,-20,3,26,48,-34,-10,14,36].entries()) {
    const y=(i<5 ? 126 : 105) - 0.0026*x*x + 2*Math.sin(4*m.t+i) - m.suck*(i%3)*3;
    pearl(ctx,x,y,10+(i%2));
  }
  line('M-53 24 L-51 43 M-50 55 L-49 66',6,'#fffbedca');
  ctx.restore();
  line(cupBody);
  ctx.save();
  ctx.beginPath();
  ctx.rect(-60,-90,120,91);
  ctx.clip();
  straw(ctx,m);
  ctx.restore();
  // 奶油色杯盖和蜜桃心形贴纸。
  shape('M-69 8 L-63 -10 Q0 -19 63 -10 L69 8 Z','#ffeae0');
  shape('M-71 -3 Q0 -10 71 -3 C81 -1 81 13 71 15 Q0 21 -71 15 C-81 13 -81 -1 -71 -3 Z','#ffa99f');
  line('M-57 5 Q-48 3 -32 4',4,'#ffefd0');
  dot(0,69,26,25,'#fff4d5');
  shape('M0 83 C-35 60 -8 48 0 60 C11 46 33 63 0 83 Z','#fc8072',3.5,'#c05440');
  dot(-9,63,3,2,'#fff8ca',-0.6);
}

export function drinkServing(ctx: Pen, m: Cup) {
  const { cup, kind } = m;
  const tea = kind === 'tea';
  const body = tea ? {x:-71,y:59} : {x:-60,y:79};
  const handle = tea ? {x:89,y:57} : {x:61,y:76};
  return {
    left: cup.transformPoint(m.ox ? handle : body),
    right: cup.transformPoint(m.ox ? body : handle),
    draw() {
      ctx.save();
      ctx.transform(cup.a,cup.b,cup.c,cup.d,cup.e,cup.f);
      if (tea) {
        teaCup(ctx,m);
        vapor(ctx,m);
      } else {
        milkTea(ctx,m);
      }
      ctx.restore();
    },
  };
}
