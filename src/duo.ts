import { drawSleeve, holdTwig, restGrip, type SeatedPose } from './twigArm';
import { brush, drawPetEye, type Pen } from './illustration';

// 两只并肩的全身图。保留原图的视角，分层的头和围巾也供键盘场景使用。
const ink = '#200e0c';
const skin = '#d1a18b';
const white = '#fffefd';
const black = '#030103';
const horn = '#664844';
const silver = '#d6c9c7';
const coat = '#261b19';
const red = '#cf443b';
const gold = '#f8df93';
const headScale = 0.68;

function oxOutline(x = 0, y = 0): Path2D {
  return new Path2D(`M90 1401 C107 1334 141 1262 205 1210 C285 1144 483 1147 559 1220 C615 1275 637 1367 632 1437
    C653 1460 652 1510 633 1537 C611 1572 583 1583 549 1594 C504 1591 467 1606 421 1603 C358 1598 275 1621 203 1616
    C137 1604 ${93+x} ${1560+y} ${84+x} ${1496+y} Q76 1447 90 1401 Z`);
}
const relaxedOx = oxOutline();

export function oxHead(ctx: Pen, expression = true, pull?: SeatedPose['cheek'], glint = 0): void {
  const { shape, line, dot } = brush(ctx, ink, 14);
  // 远侧耳朵与额头
  shape('M548 1223 Q589 1241 626 1245 C663 1248 642 1306 609 1313 Z', white, 11);
  shape('M608 1284 Q633 1280 641 1256 Q646 1290 612 1306 Z', '#d7eeef', 0);
  const dx = (pull?.x ?? 0)/headScale, dy = (pull?.y ?? 0)/headScale;
  const face = pull ? oxOutline(dx,dy) : relaxedOx;
  ctx.fillStyle = white;
  ctx.fill(face);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 14;
  ctx.stroke(face);
  ctx.save();
  ctx.clip(face);
  shape('M255 1427 C245 1386 283 1369 325 1381 C340 1356 377 1379 354 1397 L345 1396 C400 1465 336 1523 275 1496 C173 1518 176 1432 255 1427 Z', '#d7eff1', 0);
  shape('M547 1373 Q513 1375 526 1349 Q539 1338 557 1352 C602 1332 625 1373 643 1387 L645 1445 C605 1495 500 1457 547 1373 Z', '#d7eff1', 0);
  dot(260+dx*0.68,1539+dy*0.68,58,55,'#f3c2bf',-0.08);
  dot(625,1490,41,50,'#f3c2bf',0.15);
  ctx.restore();
  ctx.stroke(face);
  // 单独起笔，保留耳尖开口。
  dot(133,1266,62,59,ink,-0.36);
  shape('M179 1249 Q139 1317 69 1325 C36 1330 45 1378 69 1395 Q112 1422 151 1392', white, 13);
  shape('M149 1286 L169 1264 L207 1252 L205 1316 L134 1327 L142 1302 Z',white,0);
  shape('M54 1342 C78 1367 127 1367 158 1346 Q180 1338 156 1382 C117 1418 56 1397 54 1342 Z', '#d7eeef', 0);
  shape('M180 1267 C128 1229 148 1164 203 1125 C226 1106 246 1108 226 1142 C202 1189 232 1209 273 1222 C306 1235 273 1306 221 1295 Q201 1289 180 1267 Z', horn, 12.5);
  line('M166 1212 Q191 1215 215 1190 M178 1261 Q228 1254 237 1206 M211 1290 Q261 1274 265 1221', 5.4);
  shape('M489 1178 C550 1127 452 1124 482 1086 Q486 1080 528 1098 C576 1118 613 1166 572 1234 Q537 1197 489 1178 Z', horn, 12.8);
  line('M520 1155 Q545 1143 564 1154 M499 1178 Q532 1160 583 1202', 5.5);
  dot(565,1162,4,9,'#aa8980',-0.5);
  const crown = shape('M309 1192 Q305 1192 300 1149 Q297 1132 312 1139 L334 1149 L358 1116 Q362 1110 368 1116 L398 1142 Q427 1115 426 1135 L425 1179 Q365 1174 309 1192 Z', gold, 10.5);
  if (glint > 0 && glint < 1) {
    ctx.save();
    ctx.clip(crown);
    ctx.translate(270+196*glint,1152);
    ctx.globalAlpha *= 0.91*Math.sin(Math.PI*glint);
    line('M-29 53 L18 -51',23,'#fffdf1');
    line('M-6 53 L41 -51',7,'#fffdf1');
    ctx.restore();
    ctx.lineWidth = 10.5;
    ctx.strokeStyle = ink;
    ctx.stroke(crown);
  }
  line('M307 1176 Q359 1159 425 1162', 7.5);
  if (expression) {
    line('M306 1463 C316 1438 346 1434 360 1454 M547 1430 C556 1407 579 1406 589 1427', 18.5);
    oxSmile(ctx);
  }
}

function oxSmile(ctx: Pen, focus = 0): void {
  const { shape, line } = brush(ctx, ink, 11);
  ctx.save();
  ctx.translate(459,1440);
  ctx.scale(1,1-0.98*focus);
  ctx.translate(-459,-1440);
  shape('M438 1451 C431 1536 494 1523 478 1445 Q466 1445 459 1439 Q449 1453 438 1451 Z','#f28f90',11.5);
  ctx.restore();
  line('M430 1441 Q435 1463 459 1439 Q480 1456 484 1434',10.5);
}

export function armor(ctx: Pen, boots = true): void {
  const { shape, line } = brush(ctx, ink, 12);
  // 短靴和下摆
  if (boots) shape('M211 1837 Q211 1904 241 1908 C309 1921 313 1899 329 1860 M424 1855 C435 1897 445 1913 492 1907 Q530 1907 543 1844', ink, 12);
  if (boots) shape('M224 1860 L316 1870 L311 1888 Q252 1889 225 1880 Z M437 1866 L528 1861 L524 1879 Q484 1889 443 1882 Z',white,0);
  shape('M204 1740 L191 1826 L213 1830 L214 1856 C266 1883 354 1863 416 1869 Q508 1870 538 1857 L561 1793 L573 1780 C652 1747 633 1638 544 1590 L213 1584 C177 1611 140 1692 122 1754 Q113 1772 198 1789 Z',coat,14);
  line('M123 1759 Q170 1752 202 1732 M218 1768 L211 1835',10);
  shape('M217 1764 L222 1823 Q224 1846 269 1846 Q340 1860 349 1830 L369 1780 L365 1834 C363 1860 395 1853 448 1854 Q497 1856 495 1833 L496 1779 Q504 1849 538 1844 Q577 1846 574 1826 L572 1755 Z',silver,11);
  const plates = shape('M235 1772 Q232 1821 255 1826 Q319 1841 333 1819 L351 1777 Z M514 1773 Q523 1823 541 1823 L569 1822 L570 1764 Z', '#e4d8d2',7);
  ctx.save();
  ctx.clip(plates);
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  for (let x=162; x<660; x+=25) {
    ctx.moveTo(x,1760); ctx.lineTo(x+77,1840);
    ctx.moveTo(x,1760); ctx.lineTo(x-92,1840);
  }
  ctx.stroke();
  ctx.restore();
  shape('M382 1772 L385 1825 Q383 1840 425 1836 Q479 1838 478 1825 L480 1776 Z','#e9dbd4',6);
  line('M389 1827 Q406 1820 416 1826 T445 1824 Q454 1810 461 1810 T478 1796 M390 1801 Q406 1809 416 1821 M391 1794 Q396 1790 409 1800 Q421 1793 431 1812 Q438 1797 454 1806 Q464 1792 475 1791',4);
  // 云肩与胸甲
  shape('M160 1693 Q185 1586 261 1603 L331 1627 L267 1703 Q222 1735 160 1712 Z M544 1590 Q585 1584 642 1618 L567 1689 Z',silver,10);
  line('M170 1694 Q229 1718 262 1676 Q305 1615 315 1632 M561 1658 Q585 1614 620 1603',7);
  line('M181 1646 C161 1699 197 1693 201 1664 Q235 1672 229 1637 Q254 1625 239 1612 C215 1606 203 1634 214 1639 M194 1629 Q186 1658 207 1656 T224 1635 Q220 1616 236 1623 M247 1609 C279 1625 252 1649 245 1637 Q266 1660 248 1672 Q220 1676 235 1651 Q251 1639 253 1659 M166 1681 Q180 1714 207 1683 Q229 1669 229 1695 M261 1618 C281 1613 290 1639 270 1642 M558 1622 Q550 1603 567 1609 Q573 1588 579 1600 T570 1624 Q578 1632 594 1601 M581 1619 Q594 1621 589 1632',5.5);
  shape('M393 1721 Q416 1688 432 1714 V1662 Q410 1645 393 1651 Z M443 1726 Q435 1683 475 1684 Q511 1688 505 1656 C491 1621 549 1602 552 1652 C554 1719 495 1692 480 1690 Q452 1692 450 1728 Z M500 1744 Q501 1688 567 1698 L569 1719 Q521 1709 518 1745 Z',silver,5);
  line('M497 1667 C516 1701 553 1673 542 1645 Q529 1621 514 1637 C503 1646 518 1681 528 1658 Q529 1650 522 1648 M392 1684 Q416 1684 430 1696 M445 1690 Q457 1669 478 1674',5);
  shape('M201 1742 Q412 1762 573 1742 L574 1773 Q410 1793 201 1773 Z',gold,10);
  shape('M381 1764 Q379 1753 394 1745 Q398 1720 438 1725 Q465 1724 476 1744 Q501 1763 475 1781 Q467 1798 426 1797 Q387 1794 381 1764 Z',gold,9);
  line('M402 1763 Q403 1750 413 1753 C426 1739 445 1739 455 1751 Q482 1758 458 1774 C449 1784 422 1786 416 1777 Q400 1778 402 1763 Z',5);
}

export function oxBow(ctx: Pen, tilt = 0): void {
  const { shape, line } = brush(ctx, ink, 10);
  shape('M277 1609 Q335 1596 417 1600 C440 1596 553 1576 557 1603 C559 1638 375 1648 322 1633 Z', red);
  line('M366 1618 L413 1616 M483 1611 L515 1605', 5.4, '#731c18');
  // 领口随头部移动，只有两片结尾能绕着结心摆动。
  ctx.save();
  ctx.translate(443,1604);
  ctx.rotate(tilt);
  ctx.translate(-443,-1604);
  shape('M443 1599 C464 1582 502 1620 505 1654 C506 1695 454 1685 445 1636 C428 1708 379 1680 390 1647 C394 1629 418 1581 443 1599 Z', red);
  line('M443 1599 Q449 1618 445 1636',8);
  ctx.restore();
}

export const oxArm = { ink, fur: white, sleeve: coat };

export function drawOxBoot(ctx: Pen, x: number, y: number, angle: number): void {
  const { shape, line } = brush(ctx, ink, 9);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  shape('M-31 -12 C-29 -43 23 -49 34 -16 Q46 14 29 29 C10 43 -30 38 -34 18 Q-38 4 -31 -12 Z', coat);
  shape('M-29 -15 Q-2 -5 29 -16 L32 -5 Q2 8 -32 -4 Z', white, 0);
  line('M-19 20 Q-7 26 10 23', 4, '#59413b');
  ctx.restore();
}

export const oxLip = { x: 332+(459-378)*headScale, y: 205+(1443-1350)*headScale };
export const oxCheeks = [{x:252,y:334},{x:500,y:300}];

interface OxMood {
  glint?: number;
  bowTilt?: number;
  opening: number;
  smallMouth: boolean;
  blush: number;
  smile: number;
  chew: number;
}

function oxExpression(ctx: Pen, pose: SeatedPose, mood?: OxMood): void {
  const focus = pose.focus ?? 0;
  const blink = pose.blink ?? 0;
  // 接近键盘时张开眼睛看向枝尖，收枝时恢复并肩立绘的弯眼笑。
  for (const side of [-1, 1]) {
    const closed = Math.max(blink, side > 0 ? (pose.wink ?? 0) : 0);
    ctx.save();
    ctx.translate((side < 0 ? 333 : 568) + (pose.lookX ?? 0)/headScale,
      (side < 0 ? 1454 : 1424) + (pose.lookY ?? 0)/headScale);
    ctx.rotate(-0.092);
    ctx.scale(side < 0 ? 4 : 3.75, 4);
    ctx.fillStyle = ctx.strokeStyle = ink;
    drawPetEye(ctx, 0, 0, 1-focus, closed);
    ctx.restore();
  }
  if (!mood) return oxSmile(ctx, focus);
  const { line, shape, dot } = brush(ctx,ink,7);
  if (mood.blush>0) {
    ctx.save();
    ctx.globalAlpha *= mood.blush;
    for (const [x,y] of [[260,1539],[612,1490]]) {
      dot(x,y,31,22,'#ff918a');
      ctx.save();
      ctx.translate(x,y);
      line('M-19 5 L-12 -8 M-4 6 L2 -8 M11 6 L17 -7',5,'#e2776c');
      ctx.restore();
    }
    ctx.restore();
  }
  ctx.save();
  ctx.translate(459,1443+4*mood.chew);
  ctx.scale(1-0.16*mood.chew,1);
  ctx.save();
  ctx.globalAlpha *= 1-mood.opening;
  ctx.translate(-459,-1443);
  oxSmile(ctx,1-mood.smile);
  ctx.restore();
  if (mood.opening>0) {
    ctx.globalAlpha *= mood.opening;
    ctx.scale(mood.smallMouth ? 0.74 : 1.16,0.44+mood.opening*(mood.smallMouth ? 0.37 : 0.82));
    shape('M-19 0 C-21 -27 20 -29 20 -1 Q20 23 0 23 Q-19 23 -19 0 Z',ink,7);
    dot(0,11,13,7,'#ff9386');
  }
  ctx.restore();
}

export function drawSeatedArmor(ctx: Pen): void {
  // 保持原画的胸甲、云肩和金腰带，落座时靴尖朝前露在甲裙外。
  ctx.save();
  ctx.translate(331, 358);
  ctx.scale(0.565, 0.53);
  ctx.translate(-380,-1596);
  armor(ctx, false);
  ctx.restore();
}

export function drawOxBody(ctx: Pen, reach = 0): void {
  const { shape } = brush(ctx, ink, 9);
  drawSeatedArmor(ctx);
  drawOxBoot(ctx, 239, 477, -0.42);
  drawOxBoot(ctx, 445, 489, 0.35);
  ctx.save();
  ctx.translate(-20*reach,-7*reach);
  shape('M458 379 C496 362 525 397 509 425 Q493 454 451 436 L432 399 Z',coat);
  ctx.restore();
}

// 从待机到捧杯一直使用同一只圆爪，手腕在举起时略微内旋。
export const oxRestPaw = { x:458, y:414 };
export function drawOxPaw(ctx: Pen, p = oxRestPaw, reach = 0): void {
  const { shape, line } = brush(ctx, ink, 9);
  ctx.save();
  ctx.translate(p.x,p.y);
  ctx.rotate(0.38*reach);
  ctx.translate(-oxRestPaw.x,-oxRestPaw.y);
  shape('M454 395 C476 378 499 400 489 423 Q485 442 456 441 Q431 441 430 423 Q427 403 444 402 Z',white);
  line('M443 404 Q443 397 453 394', 7);
  ctx.restore();
}

export function drawOxFace(ctx: Pen, pose: SeatedPose, mood?: OxMood): void {
  ctx.save();
  const m = pose.head;
  ctx.transform(m.a,m.b,m.c,m.d,m.e,m.f);
  ctx.translate(332, 205);
  ctx.scale(headScale, headScale);
  ctx.translate(-378, -1350);
  oxHead(ctx, false, pose.cheek, mood?.glint);
  oxExpression(ctx, pose, mood);
  oxBow(ctx, mood?.bowTilt);
  ctx.restore();
}

export function drawSeatedOx(ctx: Pen, pose: SeatedPose): void {
  const grip = pose.grip ?? restGrip;
  drawOxBody(ctx);
  drawOxPaw(ctx);
  drawSleeve(ctx, grip, oxArm);
  drawOxFace(ctx, pose);
  holdTwig(ctx, grip, oxArm);
}

function pigBody(ctx: Pen): void {
  const { shape, line, dot } = brush(ctx, ink, 14);
  shape('M705 1573 Q650 1636 653 1751 Q651 1770 710 1782 L885 1647 Z',black);
  shape('M716 1615 C680 1667 682 1790 719 1830 C725 1882 733 1905 772 1904 Q813 1907 822 1869 Q893 1877 939 1870 C949 1904 959 1919 1005 1912 Q1039 1908 1043 1852 Q1100 1807 1074 1716 L988 1604 Z',skin);
  line('M783 1857 Q800 1865 822 1869 M939 1870 L938 1865',11);
  dot(832,1799,6.9,6.6);
  shape('M957 1632 L908 1640 Q918 1663 885 1661 Q926 1659 910 1767 L949 1765 Q1027 1836 1110 1799 Q1124 1792 1121 1777 C1112 1701 1062 1634 1036 1615 Z',black,15);
  line('M952 1762 Q977 1755 993 1738 M973 1764 Q1015 1794 1053 1784 M1057 1787 Q1067 1787 1063 1807',12);
  shape('M730 1608 Q775 1630 814 1635 L779 1668 Q760 1634 730 1608 Z',black,10);
  shape('M696 1727 C679 1686 708 1611 744 1634 Q755 1640 748 1657 C790 1689 758 1743 696 1727 Z',skin,14);
  line('M737 1652 L749 1658 M696 1739 Q713 1743 727 1731',12);
  shape('M865 1663 C874 1637 924 1657 921 1728 Q919 1752 910 1764 C835 1755 810 1686 865 1663 Z',skin,15);
  line('M866 1664 L857 1667 M865 1662 L837 1631 L827 1644 L814 1630',12);
}

function pigHead(ctx: Pen): void {
  const { shape, line, dot } = brush(ctx, ink, 15);
  shape('M616 1263 Q640 1223 687 1226 L667 1311 L607 1329 Z','#f1bdbf',12);
  const face = shape('M637 1467 C620 1279 719 1153 907 1163 C1104 1172 1233 1399 1172 1547 C1117 1667 884 1634 738 1606 C643 1588 617 1540 637 1467 Z',skin);
  ctx.save();
  ctx.clip(face);
  dot(674,1508,44,49,'#f7ce9f',0.12);
  dot(1031,1545,51,52,'#f7ce9f',0.36);
  ctx.restore();
  ctx.stroke(face);
  shape('M637 1459 C621 1265 724 1106 907 1121 C1081 1132 1188 1221 1200 1392 Q1208 1485 1173 1532 Q1140 1527 1137 1474 C1131 1353 1084 1287 981 1255 L909 1230 L796 1234 C696 1249 614 1324 637 1459 Z', black,13);
  line('M1133 1545 Q1092 1641 922 1630',14);
  shape('M638 1455 C614 1324 696 1249 797 1234 C781 1189 846 1157 890 1221 C935 1172 1007 1192 981 1255 C1084 1287 1131 1353 1137 1474 Q1140 1527 1178 1510 C1158 1575 1090 1552 1093 1481 C1088 1366 1007 1306 900 1294 C738 1272 664 1341 647 1461 Z',gold,15);
  shape('M1131 1310 C1154 1269 1245 1301 1251 1380 C1254 1423 1240 1453 1221 1425 C1202 1398 1173 1411 1142 1372 Q1113 1336 1131 1310 Z','#f2bcbf',14);
  dot(743,1449,23.5,26.8,ink,0.32);
  line('M943 1469 C955 1455 979 1458 988 1474',16.5);
  shape('M834 1464 C807 1550 887 1562 870 1465 Q855 1469 846 1457 Q839 1464 834 1464 Z','#f49392',12);
  line('M823 1452 Q825 1474 846 1457 Q866 1478 877 1458',10.5);
}

export function drawPair(ctx: Pen): void {
  pigBody(ctx);
  pigHead(ctx);
  armor(ctx);
  oxHead(ctx);
  oxBow(ctx);
  const { shape, line } = brush(ctx, ink, 12);
  shape('M264 1728 C248 1706 303 1637 336 1628 Q370 1616 366 1648 C408 1632 426 1678 391 1716 C362 1740 294 1743 264 1728 Z',white);
  shape('M569 1706 Q557 1670 605 1624 Q633 1602 646 1633 C656 1605 697 1615 694 1651 C688 1708 630 1715 569 1706 Z',white,11);
  line('M603 1653 Q604 1628 622 1617',6);
}
