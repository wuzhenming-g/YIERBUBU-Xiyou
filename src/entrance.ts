import { drawTwigPet } from './twigDesk';
import { drawRestPaws, drawPetHead, drawRoundBody } from './roundPose';
import {
  bearToScene, colors, drawSceneChair, ink, outlineWidth,
  drawWorkstation, type Character, type Workstation,
} from './bearScene';
import { bell, clamp, clipAboveKeyboard, easeInCubic, easeOutBack, easeOutCubic, mix, smoothStep } from './drawUtils';

// 还原 681.gif（一二）与 682.gif（布布）的 24 帧「粗现」节奏（0–2300ms），
// 再在 2300–3000ms 平滑过渡到正常 3/4 坐姿待机。
export const entranceMs = 3_000;
export const twigEntranceMs = 830;

// 椅子摇晃时的场景枢轴（对应熊坐标系下的椅座中心）。
const chairPivot = bearToScene.transformPoint({ x: 131, y: 188 });

function drawRimPaws(ctx: CanvasRenderingContext2D, character: Character, pawLift: number, alpha: number): void {
  if (pawLift <= 0.01 || alpha <= 0.005) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.transform(bearToScene.a, bearToScene.b, bearToScene.c, bearToScene.d, bearToScene.e, bearToScene.f);

  ctx.fillStyle = colors[character].fur;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const height = mix(5, 26, pawLift);
  const width = mix(12, 10.4, clamp((pawLift - 0.38) / 0.62));

  // 沿着键盘后沿轻微向右下方倾斜的透视线扒住边缘。
  for (const [x, y, tilt] of [[77, 164.5, -0.05], [165, 168.8, 0.09]] as const) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt * pawLift);
    ctx.beginPath();
    ctx.moveTo(-width, 1);
    ctx.bezierCurveTo(-width - 1, -height * 0.58, -width * 0.85, -height, 0, -height);
    ctx.bezierCurveTo(width * 0.85, -height, width + 1, -height * 0.58, width, 1);
    ctx.quadraticCurveTo(0, 5.5, -width, 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawSparkLines(ctx: CanvasRenderingContext2D): void {
  const lines = [
    [-56, -24, -68, -34],
    [-46, -34, -52, -46],
    [54, -22, 66, -32],
  ] as const;
  for (const [x1, y1, x2, y2] of lines) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
}

function drawCuxianText(
  ctx: CanvasRenderingContext2D,
  popScale: number, alpha: number, wobbleStep: number, sparkAlpha: number,
): void {
  if (alpha <= 0.005) return;
  ctx.save();
  ctx.globalAlpha *= alpha;

  const angle = wobbleStep === 0 ? -0.12 : -0.075;
  const dx = wobbleStep === 0 ? -1.2 : 1.4;
  const dy = wobbleStep === 0 ? -1.0 : 1.2;

  ctx.translate(132 + dx, 84 + dy);
  ctx.rotate(angle);
  ctx.scale(popScale, popScale);

  ctx.font = '900 42px "ZCOOL KuaiLe", "YouYuan", "PingFang SC", "Microsoft YaHei UI", "Hiragino Sans GB", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // 透明桌宠叠在任意深浅壁纸上都需要白色外描边保持清晰。
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#ffffff';
  ctx.strokeText('粗现', 0, 0);

  ctx.lineWidth = 2.2;
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.strokeText('粗现', 0, 0);
  ctx.fillText('粗现', 0, 0);

  if (sparkAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha *= sparkAlpha;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    drawSparkLines(ctx);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;
    drawSparkLines(ctx);
    ctx.restore();
  }
  ctx.restore();
}

type EyeMode = 'squint' | 'open' | 'blink';

interface EntrancePose {
  chairDy: number;
  chairRotDeg: number;
  pawLift: number;
  pawAlpha: number;
  dropY: number;
  scaleX: number;
  scaleY: number;
  earSquish: number;
  earPop: number;
  eyeMode: EyeMode;
  tongueOpen: number;
  sideMix: number;
  torsoAlpha: number;
  clipBehindDesk: boolean;
  textAlpha: number;
  textScale: number;
  textWobble: number;
  sparkAlpha: number;
}

function poseAt(t: number): EntrancePose {
  let chairDy = 0;
  let chairRotDeg = 0;
  let pawLift = 0;
  let pawAlpha = 1;
  let dropY = 148;
  let scaleX = 1;
  let scaleY = 1;
  let earSquish = 0;
  let earPop = 0;
  let eyeMode: EyeMode = 'open';
  let tongueOpen = 0;
  let sideMix = 0;
  let torsoAlpha = 0;

  let textAlpha = 0;
  let textScale = 0.5;
  let textWobble = 0;
  let sparkAlpha = 0;

  if (t < 400) {
    // #0–#3：藏在键盘后轻轻晃动两次，椅背随之窸窣微动。
    const w1 = bell(t, 0, 60, 175);
    const w2 = bell(t, 195, 255, 375);
    chairRotDeg = (w1 - w2) * 2.6;
    chairDy = -(w1 + w2 * 0.95) * 2.5;
  } else if (t < 770) {
    // #4–#6：双爪扒上键盘后沿 -> 高举伸爪 -> 压回边缘蓄力 180ms。
    if (t < 500) {
      pawLift = mix(0, 0.36, easeOutCubic((t - 400) / 100));
    } else if (t < 590) {
      pawLift = mix(0.36, 1.0, easeOutBack((t - 500) / 90, 1.3));
    } else {
      const drop = easeOutCubic((t - 590) / 85);
      pawLift = mix(1.0, 0.38, drop);
      chairDy = 2.0 * drop;
    }
  } else if (t < 950) {
    // #7–#8：头顶探出，接着挤出一半、耳朵压扁、眯起 > < 眼用力顶出。
    pawLift = 0.40;
    earSquish = 1;
    eyeMode = 'squint';
    if (t < 860) {
      const p = easeOutCubic((t - 770) / 90);
      dropY = mix(132, 86, p);
      chairDy = mix(2.0, 0.8, p);
    } else {
      const p = easeOutCubic((t - 860) / 90);
      dropY = mix(86, 40, p);
      scaleX = 1.03;
      scaleY = 0.96;
    }
  } else if (t < 1_220) {
    // #9–#11：弹性冲顶「粗现」+ 吐粉舌 -> 压扁落位睁圆眼 -> 轻回弹站稳。
    pawLift = 0.38;
    earPop = bell(t, 970, 1_020, 1_140);
    if (t < 1_040) {
      const p = easeOutBack((t - 950) / 90, 1.4);
      dropY = mix(40, -10, p);
      scaleX = mix(1.03, 0.96, clamp((t - 950) / 90));
      scaleY = mix(0.96, 1.06, clamp((t - 950) / 90));
      earSquish = 1 - easeOutCubic((t - 950) / 65);
      eyeMode = 'squint';
      tongueOpen = easeOutCubic((t - 950) / 60);
    } else if (t < 1_130) {
      const p = smoothStep((t - 1_040) / 90);
      dropY = mix(-10, 4, p);
      scaleX = mix(0.96, 1.035, p);
      scaleY = mix(1.06, 0.965, p);
      eyeMode = 'open';
      tongueOpen = 1;
    } else {
      const p = smoothStep((t - 1_130) / 90);
      dropY = mix(4, 0, p);
      scaleX = mix(1.035, 1.0, p);
      scaleY = mix(0.965, 1.0, p);
      eyeMode = 'open';
      tongueOpen = 1;
    }
  } else if (t < 2_300) {
    // #12–#23：开心停留并在 #14（1400ms）、#16（1585ms）完成招牌双眨眼。
    pawLift = 0.38;
    const breath = Math.sin((t - 1_220) * 0.0055);
    dropY = breath * 0.9;
    scaleX = 1 + breath * 0.006;
    scaleY = 1 - breath * 0.006;
    tongueOpen = 1;
    const blink1 = t >= 1_400 && t < 1_495;
    const blink2 = t >= 1_585 && t < 1_680;
    eyeMode = blink1 || blink2 ? 'blink' : 'open';
  } else {
    // 收爪，让弯眼笑与桌前的待机姿势自然衔接。
    const p = clamp((t - 2_300) / (entranceMs - 2_300));
    dropY = 0;
    tongueOpen = 1 - 0.43 * Math.sin(Math.PI*p);
    sideMix = smoothStep((p - 0.1) / 0.72);
    pawLift = mix(0.38, 0, easeInCubic(p / 0.42));
    pawAlpha = 1 - smoothStep((p - 0.22) / 0.26);
    torsoAlpha = smoothStep((p - 0.22) / 0.48);
  }

  // 「粗现」在 #9 弹出，随原图节奏轻微手绘抖动，收尾阶段淡出。
  if (t >= 950 && t < 2_620) {
    if (t < 1_100) {
      const p = clamp((t - 950) / 150);
      textScale = easeOutBack(p, 2.2);
      textAlpha = smoothStep(p / 0.35);
    } else if (t < 2_300) {
      textScale = 1;
      textAlpha = 1;
    } else {
      const out = smoothStep((t - 2_300) / 320);
      textScale = mix(1, 0.9, out);
      textAlpha = 1 - out;
    }
    textWobble = Math.floor((t - 950) / 180) % 2;
    sparkAlpha = bell(t, 950, 1_020, 1_220);
  }

  return {
    chairDy, chairRotDeg,
    pawLift, pawAlpha,
    dropY, scaleX, scaleY, earSquish, earPop,
    eyeMode, tongueOpen, sideMix, torsoAlpha,
    clipBehindDesk: t < 2_350,
    textAlpha, textScale, textWobble, sparkAlpha,
  };
}

export function drawEntrance(
  ctx: CanvasRenderingContext2D,
  elapsedMs: number,
  character: Character,
  workstation: Workstation,
): void {
  if (workstation.twig) {
    drawWorkstation(ctx, workstation, character);
    const rise = smoothStep(elapsedMs/560);
    const bounce = bell(elapsedMs, 490, 575, 720) - 0.34*bell(elapsedMs, 720, 767, twigEntranceMs);
    ctx.save();
    clipAboveKeyboard(ctx, 3 + 10*rise);
    ctx.translate(0, 348*(1-rise) - 11*bell(elapsedMs, 228, 436, 571));
    ctx.translate(334, 354);
    ctx.scale(1 + 0.023*bounce, 1 - 0.037*bounce);
    ctx.translate(-334, -354);
    drawTwigPet(ctx, character, undefined, undefined, { blink: bell(elapsedMs, 470, 576, 685) });
    ctx.restore();
    return;
  }
  const pose = poseAt(clamp(elapsedMs, 0, entranceMs));

  // 1. 转椅：开场窸窣晃动时随小熊一起微摆。
  const chairCamera = pose.chairDy !== 0 || pose.chairRotDeg !== 0
    ? new DOMMatrix()
      .translate(chairPivot.x, chairPivot.y + pose.chairDy * 2)
      .rotate(pose.chairRotDeg)
      .translate(-chairPivot.x, -chairPivot.y)
    : undefined;
  drawSceneChair(ctx, character, chairCamera ? { camera: chairCamera } : undefined);

  // 2. 钻出阶段的躯干与项圈（键盘后方图层）。
  ctx.save();
  if (pose.clipBehindDesk) clipAboveKeyboard(ctx, -0.5);
  ctx.transform(bearToScene.a, bearToScene.b, bearToScene.c, bearToScene.d, bearToScene.e, bearToScene.f);
  ctx.fillStyle = colors[character].fur;
  ctx.strokeStyle = ink;
  ctx.lineWidth = outlineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (elapsedMs >= 770) {
    ctx.save();
    ctx.translate(120, 145 + pose.dropY);
    ctx.scale(pose.scaleX, pose.scaleY);
    ctx.translate(-120, -145);
    drawRoundBody(ctx, character);
    ctx.restore();
  }
  ctx.restore();

  // 3. 键盘与鼠标：固定在前景，支持出场期间按键帽仍实时响应。
  drawWorkstation(ctx, workstation, character);

  // 4. 头部：钻出期严格裁在键盘后沿上方，落座后与 bearScene.ts 绘制层级一致。
  ctx.save();
  if (pose.clipBehindDesk) clipAboveKeyboard(ctx, -0.5);
  ctx.transform(bearToScene.a, bearToScene.b, bearToScene.c, bearToScene.d, bearToScene.e, bearToScene.f);
  ctx.strokeStyle = ink;
  ctx.lineWidth = outlineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.fillStyle = colors[character].fur;
  drawRestPaws(ctx, character, pose.torsoAlpha, pose.torsoAlpha);

  const headTransform = new DOMMatrix()
    .translate(120, 145 + pose.dropY)
    .scale(pose.scaleX, pose.scaleY)
    .translate(-120, -145);
  ctx.transform(headTransform.a, headTransform.b, headTransform.c, headTransform.d, headTransform.e, headTransform.f);

  if (elapsedMs >= 770) {
    drawPetHead(ctx, character, {
      joy: pose.eyeMode === 'squint' ? 0.94 : pose.sideMix,
      blink: pose.eyeMode === 'blink' ? 1 : 0,
      open: Math.max(pose.tongueOpen, pose.sideMix),
      lift: pose.earPop * 1.4,
      squeeze: pose.earSquish,
    });
  }
  ctx.restore();

  // 5. 扒在键盘后沿的两只小爪，放在键盘前景上方。
  drawRimPaws(ctx, character, pose.pawLift, pose.pawAlpha);

  // 6. 左上角手绘「粗现」字样。
  drawCuxianText(ctx, pose.textScale, pose.textAlpha, pose.textWobble, pose.sparkAlpha);
}
