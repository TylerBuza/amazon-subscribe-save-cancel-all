// One beat = 32 frames. Draw from absolute time so every camera move and
// pointer click is identical regardless of browser or encoder speed.
const canvas = document.createElement("canvas");
canvas.width = 1920;
canvas.height = 1080;
const g = canvas.getContext("2d", {alpha: false, willReadFrequently: true});
const ink = "#24231e", red = "#b63c24", green = "#116d51", cream = "#fffcf7";
const tau = Math.PI * 2;
const mix = (x, y, f) => x + (y - x) * f;
const limit = v => Math.max(0, Math.min(1, v));
const ease = v => v*v*v*(v*(6*v - 15) + 10);
let shots, t;
const ramp = (a, b) => ease(limit((t - a) / (b - a)));
const between = (a, b, d = .7) => ramp(a - d, a + d) * (1 - ramp(b - d, b + d));

async function setup(data) {
  shots = data;
  await Promise.all(Object.values(shots).map(async shot => {
    shot.image = new Image();
    shot.image.src = shot.src;
    await shot.image.decode();
  }));
  await document.fonts.ready;
  g.imageSmoothingQuality = "high";
}

function paint(alpha, fn) {
  if (alpha <= 0) return;
  g.save();
  g.globalAlpha *= alpha;
  fn();
  g.restore();
}
function ellipse(x, y, rx, ry, fill, line, width = 2) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, tau);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (line) { g.lineWidth = width; g.strokeStyle = line; g.stroke(); }
}
function rect(x, y, w, h, r, col) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fillStyle = col;
  g.fill();
}
function type(text, x, y, size, weight = 600, color = ink, tracking = 0, max = 1800) {
  g.font = `${weight} ${size}px "Segoe UI", sans-serif`;
  g.fillStyle = color;
  g.letterSpacing = `${tracking}px`;
  g.fillText(text, x, y, max);
}

// The folded carton, tape and barcode use the search tile's original geometry.
function parcel(x, y, scale, tilt, badge) {
  g.save();
  g.translate(x, y);
  g.rotate(tilt);
  g.scale(scale, scale);
  g.translate(-342, -136);
  const face = (fill, d) => {g.fillStyle = fill; g.fill(new Path2D(d));};
  face("#d9781d", "M267 96L342 119V210L267 183Z");
  face("#eca443", "M342 119L417 84V174L342 210Z");
  face("#ffc469", "M267 96L340 62L417 84L342 119Z");
  face("#ffe0a0", "M293 84L313 75L390 97L370 106Z");
  face("#f8c676", "M370 106L390 97V123H385L381 128L377 127L370 132Z");
  face("#ffedc5", "M267 96L342 118L417 84L342 121Z");
  face("#fff6dd", "M275 129L306 139V162L275 152Z");
  if (scale > .7) {
    g.save();
    g.transform(1, .32, 0, 1, 280, 135);
    for (const i of [0,3,6,10,12,16,20]) rect(i, 0, 1.4, 10, 0, "#78502b");
    g.restore();
  }
  if (badge > .001) {
    g.translate(397, 180);
    g.scale(badge, badge);
    ellipse(0, 0, 26, 26, red, cream, 4);
    rect(-13, -3, 26, 6, 1, "white");
  }
  g.restore();
}
function backdrop() {
  g.fillStyle = cream;
  g.fillRect(0, 0, 1920, 1080);
  const open = between(3, 50, 1.25);
  const cool = between(24, 33.6, 2) + between(43.5, 50, 1.7);
  const x = 1434 + 46 * open + 21 * Math.sin(t*.23);
  const y = 532 - 58 * open + 22 * Math.cos(t*.26);
  const r = 418 + 174 * open + 13 * Math.sin(t*.59);
  function wash(paper, center, ring) {
    ellipse(x, y, r+41, r+41, null, ring);
    ellipse(x, y, r, r, paper);
    ellipse(x + r*.14, y-r*.12, r*.78, r*.78, center);
  }
  wash("#fff1d7", "#fbe4b7", "#f1dfbf");
  paint(cool, () => wash("#e6f0e9", "#cfe5d8", "#d4e6dd"));
}

function brand() {
  parcel(145, 101, .34, 0, 1);
  type("Amazon Subscribe & Save", 190, 113, 36, 700, ink, -.85);
}

function endCard() {
  const enter = ramp(49.8, 51.1);
  const b = limit((t - 50.65) / 1.12);
  const badge = 1 + (b - 1)**2 * (2.8*(b-1) + 1.8);
  const y = 520 + 150*(1-enter) + 9*Math.sin(1.5*t);
  paint(enter, () => {
    ellipse(1410, 791, 219 + 12*Math.sin(t), 19, "#e3ba735c");
    parcel(1400, y, 3.48*(.8+.2*enter), -.14*(1-enter), badge);
    // A short arc of glints punctuates the minus badge as it settles.
    paint(Math.sin(Math.PI*b), () => {
      for (const a of [-.9,-.32,.25]) {
        g.save();
        g.translate(1590, y + 153);
        g.rotate(a);
        rect(92 + b*44, -4, 24, 8, 4, red);
        g.restore();
      }
    });
  });
  paint(ramp(49.84,50.73), () => {
    const offset = 45*(1-enter);
    type("Cancel All", 112, 480+offset, 155, 900, red, -6, 865);
    const sub = ramp(50.05,50.97);
    paint(sub, () => type("& Reminders", 114, 615+offset+45*(1-sub),
      126, 900, ink, -5, 868));
    const show = ramp(50.8, 51.96);
    paint(show, () => {
      g.drawImage(shots.badge.image, 122, 693 + 32*(1-show), 442, 124.8);
      type("Made by Tyler Buza  ·  buza.dev", 123, 954, 29, 600, "#6a6257");
    });
  });
}

function words(start, end, label, line1, line2, color, detail) {
  const out = ramp(end-.84, end-.15);
  const enter = ramp(start-.15, start+.6);
  const offset = 52*(1-enter) - 56*out;
  paint(enter*(1-out), () => {
    type(label, 121, 321+offset, 27, 700, "#87531e", 3.3);
    type(line1, 114, 475+offset, 113, 900, ink, -4.4, 694);
    type(line2, 114, 593+offset, 113, 900, color, -4.4, 690);
    const f = ramp(start-.18, start+.94);
    paint(f, () => detail.forEach((line, i) =>
      type(line, 122, 696+offset+54*i+27*(1-f), 41, 500, "#595348", -.6, 650)));
  });
}

// Positions below are in the captured page's CSS pixels until projected by cam.
function camera(shot, x, y, zoom) {
  const left = x - shot.w*zoom/2, top = y - shot.h*zoom/2;
  return {left, top, zoom, point: (x,y) => [left+x*zoom, top+y*zoom]};
}
function panel(shot, cam, show, extra, drawImage) {
  const {left, top, zoom} = cam;
  paint(show, () => {
    g.translate(left,top);
    g.scale(zoom,zoom);
    const radius = 15;
    paint(.28, () => {
      g.shadowColor = "#31281d";
      g.shadowOffsetY = 33;
      g.shadowBlur = 62;
      rect(3, 4, shot.w-6, shot.h-8, radius, "#211e19");
    });
    g.beginPath();
    g.roundRect(0, 0, shot.w, shot.h, radius);
    g.clip();
    if (drawImage) drawImage();
    else g.drawImage(shot.image, 0, 0, shot.w, shot.h);
    if (extra) extra();
  });
}
function focus(box, amount, color, r = 10) {
  paint(amount, () => {
    g.beginPath();
    g.rect(-5,-5,460,680);
    g.roundRect(box.x-2,box.y-2,box.w+4,box.h+4,r+2);
    g.fillStyle = "#03050835";
    g.fill("evenodd");
    g.strokeStyle = color;
    g.lineWidth = 1.65;
    g.beginPath();
    g.roundRect(box.x-1,box.y-1,box.w+2,box.h+2,r+1);
    g.stroke();
  });
}
function curve(from, to, u, bend) {
  const d = Math.hypot(to[0]-from[0],to[1]-from[1]) || 1;
  const k = Math.sin(u*Math.PI)*bend/d;
  return [mix(from[0],to[0],u)-k*(to[1]-from[1]), mix(from[1],to[1],u)+k*(to[0]-from[0])];
}
function pointer(pt, opacity, clicks) {
  paint(opacity, () => {
    g.translate(...pt);
    let press = 0;
    for (const beat of clicks) {
      const dt = t-beat;
      press += between(beat-.14, beat+.14, .18);
      if (dt < 0 || dt > .95) continue;
      const radius = 13+68*(1-(1-dt/.95)**2);
      paint((1-dt/.95)**1.6, () => ellipse(0,0,radius,radius,"#ffbc493d","#ffb54b",6));
    }
    const size = 1.07-.23*press;
    g.scale(size,size);
    const shape = new Path2D("M0 0 L3 54 Q3 58 6 55 L18 43 L29 65 Q30 67 33 66 L42 61 Q44 60 43 57 L32 36 L49 35 Q53 35 50 32 Z");
    g.lineJoin = "round";
    g.lineWidth = 4.6;
    g.strokeStyle = "#16181e";
    g.shadowColor = "#0007";
    g.shadowBlur = 11;
    g.shadowOffsetY = 5;
    g.stroke(shape);
    g.shadowColor = "transparent";
    g.fillStyle = "#fff";
    g.fill(shape);
  });
}

// Both content scripts anchor their cards 20 CSS pixels from the corner.
// Move the page and the card about the same point until the page dissolves.
function amazonPage(image, scale, opacity, scroll = 0) {
  paint(opacity, () => {
    g.translate(1920, 1080);
    g.scale(scale, scale);
    g.translate(-1920, -1080);
    const ratio = image.width / 1920;
    const nav = 132; // Amazon's two navigation rows stay above the results.
    if (scroll === 0) {
      g.drawImage(image, 0, 0, 1920, image.height/ratio);
    } else {
      g.drawImage(image, 0, 0, image.width, nav*ratio, 0, 0, 1920, nav);
      g.drawImage(image, 0, (nav+scroll)*ratio, image.width, (1080-nav)*ratio,
        0, nav, 1920, 1080-nav);
    }
  });
}

function subscriptions() {
  const shot = shots.banner;
  const slide = ramp(1.1, 2.1), push = ramp(3.04, 6.24);
  const zoom = mix(1.5, 2.51, push), settle = ramp(5, 6.68);
  const x = 1920 - (20+shot.w/2)*zoom - 43*settle;
  const y = 1080 - (20+shot.h/2)*zoom - 64*settle + 610*(1-slide);
  const cam = camera(shot, x, y, zoom);
  amazonPage(shots.subscriptions.image, zoom/1.5, 1-ramp(3.85,5.47));
  paint(ramp(4.78,5.79), brand);
  const title = ramp(4.92,5.91), sub = ramp(5.14,6.19);
  paint(title, () => type("Cancel All", 112, 472+46*(1-title), 149, 900, red, -6, 785));
  paint(sub, () => type("or keep a few.", 114, 600+46*(1-sub), 116, 900, ink, -4.6, 780));
  paint(ramp(5.56,6.43), () => type("With delivery reminders on Amazon.", 122, 711, 41, 500, "#585246", -.65));
  panel(shot, cam, 1, () => focus(shot.rects.cancel, between(6.27,8,.55), "#ffca77"));
  // Lead the eye toward the panel without hovering over it or clicking.
  const from = curve([516,363], [933,408], ramp(.08,2.37), 38);
  const pt = curve(from, [1238,573], ramp(2.05,4.02), -49);
  pointer(pt, 1-ramp(3.34,4.06), []);
}

function shopping(zoom) {
  // Two wheel movements. The second continues behind the stationary notification.
  const scroll = 452*ramp(9.64,12.65) + 157*ramp(12.13,14.7);
  amazonPage(shots.shopping.image, zoom/(4/3), 1-ramp(15.04,16.72), scroll);
  paint(between(9.94,14.95,.53), () => {
    const y = 898 + 47*(1-ramp(9.4,10.45));
    g.shadowColor = "#15130f46";
    g.shadowBlur = 34;
    g.shadowOffsetY = 9;
    rect(74,y,678,106,24,cream);
    g.shadowColor = "transparent";
    parcel(135,y+53,.4,0,1);
    type("While you shop on Amazon…",194,y+67,40,700,ink,-.8);
  });
  paint(between(13.21,15.43,.65), () => rect(0,0,1920,1080,0,"#13171f26"));
}

function reminder() {
  const first = shots.reminder, next = shots.one;
  const enter = ramp(12.44,13.38), exit = ramp(23.12,24.04);
  const push = ramp(14.58,18.37), settle = ramp(16.2,18.64);
  const zoom = mix(4/3,2.7,push) - .34*ramp(20.6,22.55);
  const collapse = ramp(20.18,21.27);
  const h = mix(first.h, next.h, collapse);
  const x = mix(1920-(20+first.w/2)*zoom, 1359, settle);
  const y = mix(1080-(20+first.h/2)*zoom, 538, settle) + 650*(1-enter) - 153*exit;
  const cam = camera({w: first.w, h}, x, y, zoom);
  if (t < 16.72) shopping(zoom);
  // Draw attention to the automatic arrival before moving the mouse to Keep.
  const pulse = limit((t-13.29)/1.44);
  paint(Math.sin(Math.PI*pulse)*(1-pulse), () => {
    const pad = 4 + 24*pulse;
    g.strokeStyle = "#ffad30";
    g.lineWidth = 6;
    g.beginPath();
    g.roundRect(cam.left-pad,cam.top-pad,first.w*zoom+2*pad,h*zoom+2*pad,15*zoom+pad);
    g.stroke();
  });
  const {keep, last} = first.rects;
  panel({w: first.w, h}, cam, 1-exit, () => {
    focus(keep, between(18.1,20.22,.42), "#64deb0", 7);
  }, () => {
    // Collapse only the dismissed row; the remaining item stays legible.
    const top = last.y - 4;
    const part = (s, a, b, y) => g.drawImage(s.image, 0, a*s.image.height/s.h,
      s.image.width, (b-a)*s.image.height/s.h, 0, y, s.w, b-a);
    if (collapse === 1) return part(next, 0, h, 0);
    part(first, 0, h, 0);
    if (collapse) {
      paint(collapse, () => part(next, 0, top, 0));
      part(next, top, next.h, h-next.h+top);
    }
  });
  const browse = curve([704,614], [1029,461], ramp(9.3,12.12), 83);
  const pause = curve(browse, [898,554], ramp(11.81,14.53), 31);
  const target = camera(first,x,y,zoom).point(keep.x+keep.w*.72, keep.y+keep.h*.78);
  const approach = curve(pause, target, ramp(15.56,19.13), -84);
  const click = curve(approach, [1740,948], ramp(20.45,22.94), 70);
  pointer(click, between(9.3,22.24,.74), [20]);
  paint(between(20.95,23.43,.4), () => {
    const y = 843+20*(1-collapse);
    ellipse(144, y-12, 22, 22, green);
    g.translate(144, y-12);
    g.strokeStyle = "white";
    g.lineWidth = 4;
    g.lineCap = "round";
    g.stroke(new Path2D("M-10 0L-3 7L11 -7"));
    type("Swiffer kept", 42, 12, 36, 700, green);
  });
}

function menu() {
  const start = ramp(23.7,25.02), exit = ramp(38.12,38.92);
  const choose = ramp(26.34,28.98), bulk = ramp(33.15,36.3);
  const zoom = 1.82 + .75*choose + .33*bulk;
  const top = 65 - 260*choose - 155*bulk + (1-start)*164 - 245*exit;
  const shot = t >= 30.34 ? shots.kept : shots.menu;
  const cam = camera(shot, 1396-44*choose, top+shot.h*zoom/2, zoom);
  const {row, cancel} = shot.rects;
  panel(shot, cam, start*(1-exit), () => {
    if (t > 30 && t < 30.34) paint(ramp(30,30.34), () => g.drawImage(shots.kept.image,0,0,shot.w,shot.h));
    focus(row, between(28.44,31.13,.68), "#62d6a1");
    focus(cancel, between(36.03,38.24,.55), "#ffca77");
  });
  const rowPt = cam.point(row.x+row.w*.69, row.y+row.h*.66);
  const buttonPt = cam.point(cancel.x+cancel.w*.72, cancel.y+cancel.h*.65);
  buttonPt[1] += 245*exit;
  const hover = curve([1824,854], rowPt, ramp(25.8,29.25), -120);
  const rest = curve(hover, [1744,451], ramp(30.52,32.7), 29);
  const hit = curve(rest, buttonPt, ramp(33.1,37.04), -92);
  const retreat = curve(hit, [1820,1010], ramp(38.24,39.65), 28);
  pointer(retreat, between(26.13,38.64,.63), [30,38]);
}

function progress() {
  const enter = ramp(38.35,39.24), done = ramp(43.4,44.08), exit = ramp(49.05,50.22);
  const shot = t < 40.72 ? shots.busy1 : shots.busy2;
  const zoom = 2.28 + .12*ramp(39,42) - .2*done;
  const x = 1374, y = 540+(1-enter)*94-132*exit;
  function drawStatus(s, a) {
    const cam = camera(s, x, y, zoom);
    panel(s, cam, enter*(1-exit)*a, () => {
      const {bar, spin, mini} = s.rects;
      const amount = (ramp(40.7,41.35) + ramp(43.34,44.18))/2;
      if (amount > 0) {
        const fill = g.createLinearGradient(bar.x,0,bar.x+bar.w*amount,0);
        fill.addColorStop(0,"#ff9900");
        fill.addColorStop(1,"#ffcc66");
        rect(bar.x+1,bar.y+1,(bar.w-2)*amount,bar.h-2,4,fill);
      }
      if (spin) for (const [el,r] of [[spin,6.5],[mini,5.5]]) {
        const x = el.x+el.w/2, y = el.y+el.h/2, angle = t*4.79;
        ellipse(x,y,r,r,null,"#ff990044");
        g.beginPath();
        g.arc(x,y,r,angle,angle+1.58);
        g.strokeStyle = "#ff9900";
        g.stroke();
      }
    });
  }
  drawStatus(shot, 1-done);
  drawStatus(shots.done, done);
}

function draw(beat) {
  t = beat;
  backdrop();
  const lift = ramp(8.15,9.62);
  if (lift < 1) paint(1, () => {
    g.translate(0, -164*lift);
    subscriptions();
  });
  if (lift > 0 && t < 24.25) paint(1, () => {
    if (lift < 1) {
      g.translate(0,1080*(1-lift));
      g.beginPath();
      g.roundRect(0,0,1920,1100,40*(1-lift));
      g.clip();
    }
    reminder();
  });
  paint(ramp(16.22,17.05), brand);
  words(16.62, 24, "01    DELIVERY REMINDERS", "Due in the", "next 7 days?", red,
    ["Reminders pop up automatically", "as you shop on Amazon."]);
  if (t > 23.45 && t < 39) {
    words(24, 33.6, "02    TOOLBAR MENU", "Keep your", "favorites.", green,
      ["On your subscriptions page,", "click a row in the toolbar menu."]);
    menu();
  }
  words(33.6, 43.6, "03    CANCEL ALL", "Cancel", "the rest.", red,
    ["Check the totals. Cancel All", "skips the items you’re keeping."]);
  words(43.6, 50, "03    CANCEL ALL", "2 cancelled.", "2 kept.", green,
    ["Liquid I.V. and Swiffer", "stay on your list."]);
  if (t > 38.34 && t < 50.3) progress();
  // Quiet chapter indicator, separate from the extension's own progress.
  paint(between(16.9,50,.7), () => {
    for (const [i, start, end] of [[0,16.9,24],[1,24,33.6],[2,33.6,50]]) {
      const x = 122+i*125;
      rect(x, 946, 112, 7, 4, "#e9e1d5");
      rect(x, 946, 112*limit((t-start)/(end-start)), 7, 4, i === 1 ? green : red);
    }
  });
  if (t > 49.5) endCard();
  return canvas.toDataURL();
}
