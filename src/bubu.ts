import { drawThumb, drawSleeve, fist, holdTwig, type SeatedPose } from './twigArm';
import { brush, type Pen } from './illustration';

const ink = '#341312';
const fur = '#e2a58e';
const black = '#020103';
const ear = '#ffb8b0';
const gold = '#ffe57e';
const blush = '#ffce88';

function cheekOutline(pullX: number, pullY: number): Path2D {
  return new Path2D(`M154 289 C127 185 204 97 322 104 C485 113 565 253 494 329 Q461 364 393 373
    C330 384 221 390 ${169+pullX*0.7} ${359+pullY*0.8} Q${137+pullX*1.6} ${344+pullY*1.35} 154 289 Z`);
}
const restingFace = cheekOutline(0, 0);

export function bubuFace(ctx: Pen, expression: 'calm' | 'pout' | 'none' | 'play' = 'calm', pose?: SeatedPose): void {
  const { shape, dot, line, fade } = brush(ctx, ink, 10.6);
  shape('M159 112 Q122 114 108 158 Q102 178 141 173 Z', ear, 9.7);
  const pullX = pose?.cheek?.x ?? 0, pullY = pose?.cheek?.y ?? 0;
  const face = pose?.cheek ? cheekOutline(pullX, pullY) : restingFace;
  ctx.fillStyle = fade(273,158,9,220,'#dda089','#e4a890');
  ctx.fill(face);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 10.6;
  ctx.stroke(face);
  ctx.save();
  ctx.clip(face);
  if (expression === 'play') {
    // 桌面的小尺寸下，保留贴贴时的渐变腮红与三笔红晕。
    for (const [x, y] of [[180, 327], [411, 323]]) {
      const halo = ctx.createRadialGradient(x, y-9, 3, x, y-9, 60);
      halo.addColorStop(0, '#ff6f65ab');
      halo.addColorStop(1, '#ff757000');
      dot(x, y-9, 63, 62, halo);
      dot(x, y, 36, 35, fade(x, y-34, 0, 57, '#ff9379', '#ffd28a'));
      ctx.save();
      ctx.translate(x, y);
      line('M-15 -9 L-11 -19 M-2 -8 L2 -20 M11 -10 L15 -19', 4.3, '#cf5d51b0');
      ctx.restore();
    }
  } else {
    dot(176.5+pullX*0.74,338+pullY*0.78,25,36,blush,-0.39);
    dot(411.5,328.5,36,34.4,blush,0.21);
  }
  ctx.restore();
  ctx.stroke(face);
  line('M492 289 Q480 355 398 372',9);
  shape('M151 293 C123 207 136 92 229 47 C307 7 435 19 494 95 Q542 155 534 232 Q530 266 509 281 Q488 274 481 247 C460 174 406 135 344 131 L220 138 C156 161 123 233 151 293 Z',black);
  shape('M152 292 C123 233 156 161 220 138 C205 103 255 84 279 118 C303 79 355 89 344 131 C406 135 460 174 481 247 Q490 276 527 253 C505 318 462 295 452 260 C432 189 373 161 284 165 C200 170 151 217 152 292 Z',gold,10.8);
  line('M477 232 Q483 264 500 268',8);
  shape('M459 119 C474 90 548 95 564 150 Q572 174 555 167 Q539 161 515 165 C479 168 444 148 459 119 Z',ear);
  shape('M294 382 Q320 358 336 366 C348 372 344 393 332 389 L294 382 Q309 426 332 389',undefined,9.8);
  if (expression === 'play') {
    line('M186 88 Q218 55 260 49', 6.4, '#ffffff20');
    line('M466 132 C469 108 508 104 528 118', 5, '#ffded5');
    line('M234 161 Q267 149 302 152', 5, '#fff6c2');
    return;
  }
  if (expression === 'none') return;
  ctx.save();
  if (pose) {
    ctx.translate(pose.lookX ?? 0, 291 + (pose.lookY ?? 0));
    ctx.scale(1, 1 - 0.88*(pose.blink ?? 0));
    ctx.translate(0, -291);
  }
  dot(212.6,292.7,16.5,17.8,ink,-0.23);
  dot(352.9,289.2,18.3,18.5,ink,-0.2);
  ctx.restore();
  line('M263.5 293.4 C264.4 302 272.2 303.3 278.7 295.5 C285.4 302.9 295.1 302.5 296.4 293.1',7.8);
  if (expression === 'pout') line('M266 314 Q280 303 298 315',6.8);
}

export const bubuArm = { ink, fur, sleeve: black };

export function drawBranch(ctx: Pen, tilt = 0): void {
  const { shape } = brush(ctx, ink, 6);
  ctx.save();
  ctx.translate(172,352);
  ctx.rotate(tilt);
  shape('M-5 0 Q-3 -6 5 0 L-28 163 Q-32 171 -42 165 L-33 121 Q-46 120 -37 111 L-30 112 Z','#825748');
  ctx.restore();
}

// 坐姿共用同一套身体、脚掌与尾巴。用餐时双臂分别跟随餐具。
export function drawBubuBody(ctx: Pen, pout: boolean, arms: 'rest' | 'typing' | 'meal',
  kick?: { left: number; right: number }): void {
  const { shape, line, dot } = brush(ctx, ink, 10.5);
  if (pout) ctx.translate(1,29);
  line(pout ? 'M478 464 Q513 471 519 442 Q516 425 504 432 Q501 452 521 438 L534 424'
    : 'M486 460 Q516 475 527 455 C535 438 510 433 510 450 Q521 478 547 451',8);
  if (arms === 'rest') {
    shape('M275 354 C300 411 237 447 174 442 Q149 413 182 365 Z',black);
    shape(fist,fur,10);
  }
  if (pout) ctx.translate(-10,0);
  // 蹬腿时只伸展腿部轮廓，肚子、尾巴和肩膀仍留在原位。
  const l = kick?.left ?? 0, r = kick?.right ?? 0;
  ctx.beginPath();
  ctx.moveTo(219,437);
  ctx.bezierCurveTo(190-52*l,450+8*l,201-38*l,521+58*l,271,501);
  ctx.quadraticCurveTo(323,518,405,508);
  ctx.bezierCurveTo(440-26*r,541+58*r,481-13*r,527+45*r,485,485);
  ctx.bezierCurveTo(515,433,495,372,448,348);
  ctx.lineTo(269,363);
  ctx.quadraticCurveTo(224,394,219,437);
  ctx.closePath();
  ctx.fillStyle = fur;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 10.5;
  ctx.fill();
  ctx.stroke();
  line('M221 435 Q218 464 239 480 M257 489 C286 509 355 520 405 505 M403 501 Q409 514 425 518',7.6);
  dot(312,474.5,4.5,4.9,ink,-0.43);
  if (kick) {
    ctx.save();
    ctx.translate(-16*kick.right,32*kick.right);
  }
  shape('M434 516 C422 489 453 455 474 480 C496 509 452 544 434 516 Z','#df9e8a',10.5);
  if (kick) ctx.restore();
  if (arms === 'meal') return;
  if (!pout) {
    shape('M416 364 Q403 418 436 443 Q463 465 505 455 L526 384 Q494 353 464 346 Z',black,11);
    shape('M486 426 Q503 397 524 386 C550 410 534 456 486 433 Z',fur);
    line('M455 412 L489 434 M511 438 Q506 458 520 465 Q535 466 541 451',8);
  } else {
    shape('M405 362 C387 383 396 413 406 449 Q458 474 519 457 Q514 405 467 355 Z',black,11);
    shape('M398 430 Q421 431 457 449 C439 493 378 479 398 430 Z',fur);
    line('M456 449 Q469 442 463 412 M457 450 L486 451',9);
    ctx.translate(10,0);
  }
}

export function drawSeated(ctx: Pen, pout = false, pose?: SeatedPose): void {
  drawBubuBody(ctx, pout, pose?.grip ? 'typing' : 'rest');
  if (pose?.grip) drawSleeve(ctx, pose.grip, bubuArm);
  ctx.save();
  if (pose) {
    const m = pose.head;
    ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f);
  }
  if (pout) {
    ctx.translate(7,1);
    ctx.translate(275,291);
    ctx.scale(1.004,0.954);
    ctx.translate(-275,-291);
  }
  bubuFace(ctx, pout ? 'pout' : 'calm', pose);
  ctx.restore();
  if (pose?.grip) holdTwig(ctx, pose.grip, bubuArm);
  else {
    drawBranch(ctx, pout ? 0.13 : 0);
    drawThumb(ctx, bubuArm);
  }
}

export function drawSulky(ctx: Pen): void {
  drawSeated(ctx, true);
}

export function drawGrin(ctx: Pen): void {
  const { shape, line, dot, fade } = brush(ctx, '#2e1312', 10.3);
  const peach = '#dba188';
  // 侧身时远侧前爪被圆肚子遮住。
  shape('M207 395 Q110 412 139 477 L174 494 L232 417 Z',peach);
  shape('M227 392 Q139 405 159 459 L198 456 L269 401 Z',black,9);
  shape('M176 552 Q185 613 232 605 Q251 604 262 578 Z',peach);
  shape('M219 396 C132 429 122 516 171 555 Q221 589 325 585 C336 609 359 617 389 607 Q412 599 403 562 Q452 487 409 419 Z',
    fade(199,559,202,-134,'#e2a68d','#d29a82'));
  line('M321 585 L341 577',8);
  dot(220,521.5,4.7,5.3,ink,-0.36);
  shape('M374 415 C341 483 390 581 472 545 Q483 539 461 487 Q447 438 408 423 Z',black);
  shape('M381 490 Q420 494 455 474 C452 530 360 567 381 490 Z',peach);
  line('M386 475 L381 493 M418 532 Q454 531 440 546',8.3);
  shape('M207 146 Q177 152 155 183 Q144 203 182 201 Z',ear,8);
  const face = shape('M158 272 Q180 142 332 151 C500 148 571 419 443 434 C411 441 368 423 287 410 C184 396 104 359 158 272 Z',
    fade(200,267,22,131,'#d8a088','#e0a68d'));
  ctx.save();
  ctx.clip(face);
  dot(169,310,25,34,blush,0.28);
  dot(392,346,36,37,'#f6c084',-0.5);
  ctx.restore();
  ctx.stroke(face);
  line('M484 369 C465 438 391 433 351 422',10);
  shape('M155 279 C150 168 230 91 334 96 C429 100 506 135 536 237 Q564 330 508 378 Q480 357 481 319 C485 238 452 183 383 162 L272 143 C206 150 149 213 155 279 Z',black);
  shape('M155 277 C149 213 206 150 272 143 C269 109 314 100 328 137 C359 106 405 127 383 162 C452 183 485 238 481 319 Q480 357 520 373 C489 397 445 362 451 312 C454 235 403 193 335 179 C236 157 169 207 155 277 Z',gold,10);
  line('M481 301 Q477 341 494 350',7.9);
  shape('M494 224 Q509 196 555 225 Q591 245 585 288 Q581 296 568 286 C554 273 529 282 503 260 Q484 244 494 224 Z',ear);
  shape('M257 402 Q289 387 304 396 Q313 403 302 419 L257 402 Q273 455 300 418',undefined,9);
  line('M197 268 Q213 253 228 274 M331 292 Q352 276 367 297',8.5);
  shape('M264 284 C239 321 298 331 294 296 Q277 286 276 281 Q270 287 264 284 Z','#f08a86',8.7);
  line('M260 276 Q262 290 276 281 Q288 297 293 282',7.6);
}

export function drawNap(ctx: Pen): void {
  const { shape, line, dot, fade } = brush(ctx, '#361414', 13.4);
  const warm = '#e0a48a';
  // 头倒向一侧，耳尖、帽沿和五官分别按睡姿的透视绘制。
  shape('M337 191 Q281 194 253 239 Q247 252 283 255 Z',ear,12);
  const face = shape('M225 348 C262 210 434 190 584 323 Q701 446 663 583 C639 624 548 655 488 636 L208 486 C165 455 175 371 225 348 Z',
    fade(281,326,248,198,'#e5a991','#dda089'));
  ctx.save();
  ctx.clip(face);
  for (const [x,y,rx,ry,a] of [[225,395,36,49,0.59],[509,528,49,53,-0.62]]) {
    const glow = ctx.createRadialGradient(x,y-17,4,x,y-17,ry*1.65);
    glow.addColorStop(0,'#fa6456a1');
    glow.addColorStop(1,'#eb5a6000');
    dot(x,y-17,ry*1.7,ry*1.7,glow);
    dot(x,y,rx,ry,fade(x+15,y-36,-23,65,'#ff8a73','#ffd293'),a);
  }
  ctx.restore();
  ctx.stroke(face);
  shape('M227 345 C272 188 392 120 555 176 Q760 252 752 421 C760 518 706 612 632 611 L586 281 L426 208 Q280 206 227 345 Z',black,13);
  shape('M227 347 C254 264 331 197 430 213 C438 168 503 175 507 227 C560 195 616 239 574 282 C655 328 684 431 645 541 Q641 572 665 587 L630 605 C601 586 589 543 606 498 C635 369 511 277 410 257 Q289 231 227 347 Z',gold,14);
  line('M645 520 Q631 554 650 572',10);
  shape('M687 422 C688 393 728 390 760 416 Q811 460 793 519 Q779 558 767 532 C758 506 692 504 687 422 Z',ear);
  line('M277 351 C283 367 302 371 322 366 M450 423 Q464 455 500 451',10.8);
  const mouth = shape('M365 393 C331 426 316 475 355 485 C385 491 399 439 393 402 Q381 400 379 392 Q374 397 365 393 Z','#df696c',11);
  ctx.save();
  ctx.clip(mouth);
  dot(359,469,25,23,'#ff969d',0.1);
  ctx.restore();
  ctx.stroke(mouth);
  line('M363 380 Q355 400 380 391 Q388 415 403 399',10.7);
  shape('M427 589 C474 594 534 650 514 746 L498 752 Q486 790 383 776 L375 639 Z',black,14);
  shape('M50 650 C31 550 112 474 231 488 Q338 501 433 592 C352 617 361 699 413 749 Q377 788 326 790 Q271 837 214 778 Q171 771 117 746 C30 791 -41 738 50 650 Z',warm,14.5);
  line('M49 646 L56 664 M83 708 Q93 730 122 748 M213 776 Q219 729 249 710 M331 782 L321 792',11.5);
  dot(147.5,581.5,6.4,6.7,ink,0.25);
  shape('M411 687 Q459 701 502 737 C457 801 392 744 411 687 Z',warm);
  line('M418 682 L428 658 M436 700 Q418 724 433 752',12);
  shape('M7 704 Q38 718 49 764 Q4 752 7 704 Z M218 764 Q258 757 280 804 Q233 814 216 777 Z','#421e1e',10);
  line('M297 507 Q368 501 364 529 Q360 550 342 540 L304 510 Q359 548 306 544 Q296 541 297 507',12);
}
