import { oxLip } from './duo';
import { drinkMotion, drinkServing } from './bubuDrinks';
import { bell, mix, plateau } from './drawUtils';
import { brush, type Pen } from './illustration';
import { between, drawGesture, lip, parkTime, ramp, released, type GestureTiming, type Point } from './seatedGesture';
import { bubuArm } from './bubu';

export interface MealPose extends GestureTiming {
  food: 'noodle' | 'drumstick' | 'tea' | 'boba';
}

const { ink } = bubuArm;
const tau = 2*Math.PI;
function motion({ food, elapsedMs, exit }: MealPose, ox: boolean) {
  const t = elapsedMs/1000;
  const noodles = food === 'noodle';
  // 收枝、松爪、捧起食物。结束时先放下食物，再拾起原地的树枝。
  const drink = food === 'tea' || food === 'boba';
  const park = ramp(t,0,parkTime)*(1-ramp(exit,released,1));
  const reach = ramp(t,drink ? parkTime : 0.42,0.75)*(1-ramp(exit,0.34,released));
  const lift = ramp(t,0.67,1.14)*(1-ramp(exit,0,0.4));
  if (drink) {
    return drinkMotion(food, { t, park, reach, lift }, ox ? oxLip : lip, ox);
  }
  const serving = noodles ? 2.35 : 2.03;
  const second = t >= serving + 1.07;
  const u = t - 1.07 - (second ? serving : 0);
  const scoop = plateau(u,0,0.48,1.08,1.66)*lift;
  const sip = plateau(u,0.43,0.66,1.37,1.53)*lift;
  const bite = plateau(u,0.05,0.49,0.65,1.13)*lift;
  const open = bell(u,0.18,0.46,0.66)*lift;
  const chewStart = noodles ? 1.41 : 0.67;
  const chewTime = u - chewStart;
  const chewing = plateau(chewTime,0,0.12,serving-chewStart-0.21,serving-chewStart)*lift;
  const chew = chewing*(0.5-0.5*Math.cos(tau*chewTime/(noodles ? 0.38 : 0.43)));
  const savor = second ? plateau(u,serving-0.15,serving+0.12,serving+0.36,serving+0.67)*lift : 0;
  const happy = Math.max(savor, noodles ? plateau(u,0.72,0.84,1.31,1.55) : bell(u,0.42,0.63,0.92))*lift;
  const puff = Math.max(chew,happy*0.67);
  const nod = noodles ? sip*(0.72-0.28*Math.sin(14*u)) : bite;
  const bounce = bell(t,0.68,1.12,1.42)*lift;
  const tilt = 2.4*park - 5.1*reach + (second ? 1.7 : -1.2)*nod + 3.9*savor + 0.8*chew;
  const head = new DOMMatrix()
    .translate(316 - 7*reach + 5*nod,374 + 5*park - 6*reach + 10*nod + 4*chew - 7*savor - 5*bounce)
    .rotate(tilt).translate(-316,-374);
  const mouth = head.transformPoint(ox ? oxLip : lip);
  return { ox,t,u,park,reach,lift,scoop,sip,bite,chew,happy,puff,head,mouth,second,noodles,
    drink: null, eyeX: -10*park + 13*reach - 3*bite, eyeY: 8*park - 4*reach + 2*scoop,
    opening: noodles ? sip : open, smallMouth: noodles, heartRise: ramp(u,1.62,3),
    blink: Math.max(bell(t,0.33,0.418,0.51)*park, bell(u,serving-0.52,serving-0.44,serving-0.35)*lift),
    delight: second ? bell(u,serving-0.35,serving+0.08,serving+0.66)*lift : 0 };
}
type Motion = ReturnType<typeof motion>;
type FoodMotion = Extract<Motion, { drink: null }>;

interface Serving {
  left: Point;
  right: Point;
  draw: () => void;
}

// 汤碗与配料的原点在碗口中央，筷子和面条共用筷尖的位置。
function bowl(ctx: Pen): void {
  const {shape,line,dot,fade}=brush(ctx,ink,8);
  shape('M-100 0 Q-93 66 -47 91 Q0 103 47 91 Q93 66 100 0 Z',fade(0,0,0,94,'#ff9576','#df5549'));
  shape('M-97 7 Q-94 21 -88 32 Q0 61 88 32 Q95 19 97 7 Z','#ffefc7',0);
  line('M-67 55 Q-61 67 -51 73 M51 73 Q61 67 67 55',5,'#ffb47d');
  ctx.save();
  ctx.translate(0,67);
  shape('M-14 3 Q-7 -8 0 -7 Q8 -8 14 3 Q19 13 7 12 Q0 9 -7 12 Q-19 13 -14 3 Z','#fff0ca',0);
  for(const [x,y] of [[-17,-8],[-6,-15],[6,-15],[17,-8]]) dot(x,y,4,5,'#fff0ca');
  ctx.restore();
  dot(0,0,101,26,ink);
  dot(0,0,94,19,'#fff7d7');
  dot(0,3,86,14,'#db692f');
  line('M-75 3 Q-63 -8 -52 2 T-27 2 T-2 1 T24 2 T47 2 T72 2 M-43 10 Q-31 1 -23 7 T0 7 T22 9',6,'#ffda76');
  ctx.save();
  ctx.translate(-43,-5);
  ctx.rotate(-0.28);
  dot(0,0,25,18,'#a94726');
  dot(0,-2,23,16,'#fff7d7');
  dot(3,0,12,10,'#ffa51e');
  dot(0,-4,4,2,'#ffe17c');
  ctx.restore();
  shape('M23 2 Q21 -10 29 -12 L34 -18 L41 -15 Q57 -16 58 -1 L52 7 L32 8 Z','#ffeedc',0);
  line('M29 1 C28 -9 49 -12 49 -2 Q48 5 39 3 Q34 2 39 -2',4,'#f58584');
  for(const [x,y,a] of [[-72,-2,1],[-24,6,0.5],[-9,-6,1.2],[18,8,-0.2],[67,1,0.8]]) {
    dot(x,y,7,4,'#557b37',a);
    dot(x,y,3,2,'#c3df61',a);
  }
}

function steam(ctx: Pen, time: number): void {
  const {line}=brush(ctx,ink,5);
  for(let i=0;i<2;i++){
    const p=(time*0.86+i*0.5)%1;
    ctx.save();
    ctx.translate(-54-i*18 + 4*Math.sin(tau*p),-26-35*p);
    ctx.globalAlpha*=Math.sin(Math.PI*p)*0.66;
    line('M0 0 C-14 -12 16 -15 2 -26',5,'#fff7d9');
    ctx.restore();
  }
}

function chopsticks(ctx: Pen, tip: Point, angle: number, spread: number): void {
  const {shape,line}=brush(ctx,ink,5);
  for(const side of [-1,1]){
    ctx.save();
    ctx.translate(tip.x,tip.y);
    ctx.rotate(angle+side*(0.035+spread*0.05));
    ctx.translate(0,side*5);
    shape('M0 -3 L178 -6 Q184 0 178 6 L0 3 Q-6 0 0 -3 Z','#ffbd69');
    line('M150 -5 L150 5 M160 -5 L160 5',5,'#b6382c');
    ctx.restore();
  }
}

function strands(ctx: Pen, m: FoodMotion, tip: Point, bowlTop: Point): void {
  const {u,mouth}=m;
  const amount = plateau(u,0.08,0.21,1.34,1.48)*m.lift;
  if(!amount) return;
  const start = between(tip,mouth,ramp(u,0.42,0.62));
  const pull = ramp(u,0.89,1.47);
  const end = between({x:bowlTop.x-5,y:bowlTop.y+5},mouth,pull);
  ctx.save();
  ctx.globalAlpha*=amount;
  ctx.lineCap=ctx.lineJoin='round';
  for(const [width,paint] of [[12,ink],[7,'#ffdc74']] as const){
    ctx.lineWidth=width;ctx.strokeStyle=paint;
    for(let i=-1;i<=1;i++){
      ctx.beginPath();
      const length=Math.max(0,end.y-start.y);
      for(let n=0;n<=28;n++){
        const f=n/28;
        const wave=Math.sin((length*f/38+u*3.6)*tau + i*0.32)*4*Math.sin(f*Math.PI);
        const x=mix(start.x,end.x,f) + i*mix(5,12,f) + wave + (tip.x-start.x)*0.38*Math.sin(f*Math.PI);
        const y=mix(start.y,end.y,f);
        if(n===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
}

function ramen(ctx: Pen, m: FoodMotion): Serving {
  const {t,u,lift,scoop,sip}=m;
  const rim={x:(m.ox ? 357 : 302)-5*sip, y:476-(m.ox ? 94 : 78)*lift-9*sip + 2*m.chew};
  const dip = {x:rim.x+12, y:rim.y-9};
  const hold = {x:m.mouth.x+(m.ox ? -3 : 10), y:m.mouth.y+(m.ox ? 26 : 18)};
  const tip=between(dip,hold,scoop);
  tip.x+=26*ramp(u,0.6,1.09)*scoop;
  tip.y+=19*ramp(u,0.61,1.06)*scoop;
  const angle=-0.32+0.62*scoop;
  const right={x:tip.x+121*Math.cos(angle),y:tip.y+121*Math.sin(angle)};
  const left={x:rim.x-89,y:rim.y+40};
  return {left,right,draw:()=>{
    ctx.save();
    ctx.translate(rim.x,rim.y);
    steam(ctx,t);
    bowl(ctx);
    ctx.restore();
    chopsticks(ctx,tip,angle,1-plateau(u,0.02,0.16,0.72,1.06));
    strands(ctx,m,tip,rim);
  }};
}

// 两口分别从鸡腿顶部和左侧咬下，缺口在闭嘴的瞬间出现。
const roastEdges=[
  'M-55 36 C-53 -23 47 -19 56 31',
  'M-55 36 Q-50 -1 -20 0 Q-16 16 -4 11 Q8 24 20 7 Q42 1 56 31',
  'M-55 36 Q-43 45 -36 30 Q-21 33 -23 18 Q-10 20 -8 10 Q8 24 20 7 Q42 1 56 31',
];

function roast(ctx: Pen, bites: number): void {
  const {shape,line,dot,fade}=brush(ctx,ink,8);
  shape('M53 80 L112 131 C132 111 149 147 129 154 C127 177 94 163 100 145 L39 99 Z','#fff0ca');
  line('M111 132 Q108 137 110 142',4,'#d7a171');
  const body=roastEdges[bites]+' C63 50 63 67 80 83 Q88 97 64 111 Q43 124 30 107 C3 99 -39 103 -53 72 Q-62 55 -55 36 Z';
  const meat=shape(body,fade(-25,1,36,106,'#ffd474','#e77827'));
  ctx.save();ctx.clip(meat);
  shape('M-62 28 Q-43 79 14 81 Q55 83 69 65 L99 129 L-62 129 Z','#c65423',0);
  shape('M-44 32 Q-24 17 3 22 Q-25 28 -30 40 Q-41 46 -44 32','#ffe196',0);
  for(const [x,y] of [[-40,54],[-14,75],[30,39],[16,55],[36,87],[55,78]])dot(x,y,5,3,'#b94720',0.52);
  ctx.restore();
  line(body);
  if(bites>0)line(bites===1 ? 'M-14 20 Q-3 18 1 23 Q15 29 22 16':'M-37 41 Q-25 42 -17 27 Q-9 31 0 22 Q11 28 21 18',6,'#fff0b4');
  else line('M-34 27 Q-25 14 -9 15',8,'#fff0b4');
  line('M-37 41 L-35 39',5,'#fff0b4');
}

function chicken(ctx: Pen, m: FoodMotion): Serving {
  const {u,bite,second,mouth}=m;
  const grip={x:(m.ox ? 374 : 268)+4*m.chew,y:420-(m.ox ? 94 : 69)*m.lift+4*m.chew};
  const contact={x:mouth.x+(second ? (m.ox ? -25 : 25) : 0),y:mouth.y+(second ? -6 : 4)};
  const pos=between(grip,contact,bite);
  // 一二朝右，换手握骨头，避免左袖横穿整张脸。
  const transform=new DOMMatrix().translate(pos.x,pos.y).scale(m.ox ? -1 : 1,1)
    .rotate(-8+4*bite+(second ? 23*bite : 0));
  const bone = transform.transformPoint({x:88,y:120});
  const meat = transform.transformPoint({x:-40,y:77});
  const bites=Number(second)+Number(u>=0.57);
  return {
    left:m.ox ? bone : meat, right:m.ox ? meat : bone,
    draw:()=>{
      ctx.save();
      ctx.transform(transform.a,transform.b,transform.c,transform.d,transform.e,transform.f);
      roast(ctx,bites);
      ctx.restore();
      const {dot}=brush(ctx,ink,6);
      for(const [i,dir] of [-1,1,-1,1].entries()){
        const v=ramp(u,0.58+i*0.033,1.18+i*0.035);
        const size=5.8*Math.sin(v*Math.PI);
        if(size>0){
          const x=mouth.x+dir*(15+v*(43+i*11)),y=mouth.y+14+v*v*87-v*(26+5*i);
          dot(x,y,size+1.7,size+1.7,ink);
          dot(x,y,size,size,'#ffaa42');
        }
      }
    },
  };
}

export function drawSeatedMeal(ctx: Pen, meal: MealPose, ox: boolean): DOMMatrix {
  const m=motion(meal,ox);
  const serving = m.drink ? drinkServing(ctx,m.drink) : m.noodles ? ramen(ctx,m) : chicken(ctx,m);
  return drawGesture(ctx,m,serving,ox,meal);
}
