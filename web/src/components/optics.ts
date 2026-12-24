type Brush = CanvasRenderingContext2D;
type Paint = (ctx: Brush, time: number, x: number, y: number) => void;
const { PI, sin, cos, exp, pow, abs } = Math;
const tau = PI * 2;
const wave = (x: number) => .5 + .5 * cos(x);
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const rand = (i: number) => {
  const v = sin(123.78 * i) * 4671.339;
  return v - Math.floor(v);
};
const dust = Array.from({ length: 850 }, (_, i) => ({
  phase: rand(i + 5), angle: tau * rand(i + 229), radius: rand(i + 134),
  size: .002 + .006 * rand(i + 671) ** 3,
}));

function haze(ctx: Brush, x: number, y: number, r: number, tone: string, alpha: number) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
  gradient.addColorStop(0, tone);
  gradient.addColorStop(.32, tone + "64");
  gradient.addColorStop(1, tone + "00");
  ctx.globalAlpha = alpha;
  ctx.fillStyle = gradient;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
}

function flare(ctx: Brush, x: number, y: number, r: number, color = "#ff9237") {
  haze(ctx, x, y, r, color, .72);
  haze(ctx, x, y, r * .25, "#fff1cb", .9);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, .045);
  haze(ctx, 0, 0, r * 1.6, color, .55);
  ctx.restore();
}

// Project successive cross sections of a twisting passage. Constant forward
// velocity in depth produces accelerating motion near the viewer.
const segments = 160;
const stride = 2 * (segments + 1);
const slices = 86;
const coords = new Float32Array((slices + 1) * stride);
const profile = Array.from({ length: segments + 1 }, (_, i) => {
  const a = tau * i / segments;
  return { c: cos(a), s: sin(a), radius: .88 + .097 * cos(a * 5) + .021 * sin(10 * a) };
});

const wormhole: Paint = (ctx, t, mx, my) => {
  ctx.rotate(-.14 + mx * .07);
  ctx.scale(1.56, .9);
  ctx.globalCompositeOperation = "lighter";
  const bend = .26 * sin(t * .51 + .7) + mx * .44;
  const rise = .22 * cos(t * .38) - my * .38;
  const rotation = t * .28;
  const ink = ctx.createLinearGradient(-1, -.35, .88, .35);
  ink.addColorStop(0, "#ff7143");
  ink.addColorStop(.24, "#ffb470");
  ink.addColorStop(.5, "#f37a52");
  ink.addColorStop(.79, "#b992ff");
  ink.addColorStop(1, "#66b9ff");
  haze(ctx, -.58, -.02, .65, "#f86323", .24);
  haze(ctx, .57, .05, .62, "#5764ff", .24);
  ctx.strokeStyle = ink;
  // The bright ridges move outwards while the walls rotate.
  for (let i = 0; i <= slices; i++) {
    const z = i / slices;
    const r = 1.02 * exp(-3.3 * z);
    const cx = (1 - r) * (bend + .12 * sin(5 * z + t * .43));
    const cy = (1 - r) * (rise + .11 * cos(4 * z + t * .52));
    const twist = rotation + 3.45 * z;
    const ca = cos(twist), sa = sin(twist);
    ctx.beginPath();
    for (let j = 0; j <= segments; j++) {
      const { c, s, radius } = profile[j];
      const x = cx + r * radius * (c * ca - s * sa);
      const y = cy + r * radius * (s * ca + c * sa);
      const k = i * stride + 2 * j;
      coords[k] = x;
      coords[k + 1] = y;
      ctx.lineTo(x, y);
    }
    const ridge = pow(wave(42 * z + t * 2.15), 9);
    ctx.lineWidth = .002 + r * (.002 + .007 * ridge);
    ctx.globalAlpha = clamp(1.3 - z) * (.19 + .76 * ridge);
    ctx.stroke();
    if (ridge > .2) {
      ctx.lineWidth *= 4;
      ctx.globalAlpha = .13 * ridge;
      ctx.stroke();
    }
  }
  for (let j = 0; j < segments; j += 2) {
    ctx.beginPath();
    for (let i = 0; i <= slices; i++) {
      const k = i * stride + 2 * j;
      ctx.lineTo(coords[k], coords[k + 1]);
    }
    ctx.lineWidth = j % 32 === 0 ? .009 : .003;
    ctx.globalAlpha = j % 32 === 0 ? .88 : .12 + .24 * pow(wave(j * .2 + t), 4);
    ctx.stroke();
  }
  for (const d of dust) {
    const age = (d.phase + t * .13) % 1;
    const radius = .065 / (1.06 - age);
    const a = d.angle - 1.2 * age + rotation;
    const x = bend * (1 - radius) + radius * cos(a) * (1 + .45 * d.radius);
    const y = rise * (1 - radius) + radius * sin(a);
    ctx.fillStyle = x > .36 ? "#bdd9ff" : "#ffbe86";
    ctx.globalAlpha = .76 * sin(age * PI);
    const size = d.size * (.6 + 1.6 * radius);
    ctx.fillRect(x, y, size, size);
  }
  for (let i = 0; i < 5; i++) {
    const j = i * 32;
    const k = 2 * j + 3 * stride;
    flare(ctx, coords[k], coords[k + 1], .11 + .11 * wave(i * 2 + t), coords[k] < .15 ? "#ff7934" : "#8cafff");
  }
};

// The far side of the tilted accretion disk appears above the shadow.
// A fainter inverted image below it gives the impression of bent light.
const gravityLens: Paint = (ctx, t, mx, my) => {
  ctx.rotate(-.16 + .14 * mx + .04 * sin(.52 * t));
  const tilt = .133 + .046 * cos(.42 * t) + .046 * my;
  const shadow = .509;
  ctx.globalCompositeOperation = "lighter";
  haze(ctx, 0, 0, 1.02, "#ea5926", .72);
  ctx.save();
  ctx.scale(1, .265);
  haze(ctx, -.69, 0, 1.34, "#ff7042", .85);
  haze(ctx, .69, 0, 1.29, "#ea543a", .59);
  ctx.restore();
  const gas = ctx.createLinearGradient(-1.88, 0, 1.88, 0);
  gas.addColorStop(0, "#74346a00");
  gas.addColorStop(.2, "#ff5d2f");
  gas.addColorStop(.34, "#ffdc94");
  gas.addColorStop(.56, "#ff9156");
  gas.addColorStop(.78, "#df6844");
  gas.addColorStop(1, "#99457500");
  ctx.strokeStyle = gas;
  for (let i = 0; i < 120; i++) {
    const u = i / 120, r = .68 + 1.22 * u;
    const intensity = .17 + .83 * pow(wave(72 * u + .7 * sin(156 * u) - t * 1.7), 2);
    ctx.lineWidth = .004 + .006 * intensity;
    for (const direction of [-1, 1]) {
      ctx.beginPath();
      for (let k = 0; k <= 96; k++) {
        const a = k * PI / 96;
        const x = r * cos(a);
        const bend = exp(-pow(abs(x) / (.51 + u * .13), 2.55));
        const y = sin(a) * (r * tilt + (.506 + u * .09) * bend);
        ctx.lineTo(x, direction * y);
      }
      ctx.globalAlpha = intensity * (1 - u) * (direction === -1 ? .72 : .26);
      ctx.stroke();
    }
  }
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#05050a";
  ctx.beginPath();
  ctx.arc(0, 0, shadow, 0, tau);
  ctx.fill();
  ctx.globalCompositeOperation = "lighter";
  for (const width of [.06, .022, .006]) {
    ctx.lineWidth = width;
    ctx.globalAlpha = .005 / width;
    ctx.stroke();
  }
  for (let i = 0; i < 122; i++) {
    const r = .62 + .011 * i;
    const spin = t / r ** 1.5;
    const scatter = .87 + .13 * sin(spin + i * 2);
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * tilt * scatter, 0, 0, PI);
    ctx.lineWidth = .006;
    ctx.globalAlpha = (.10 + .38 * wave(1.35 * i + spin)) * (1 - i / 122);
    ctx.stroke();
  }
  for (const d of dust) {
    const r = .63 + d.radius * 1.34;
    const a = d.angle + t * .79 / r ** 1.5;
    const x = cos(a) * r, y = r * sin(a) * (tilt + .23 * (d.phase - .5));
    if (y < 0 && abs(x) < shadow) continue;
    ctx.globalAlpha = .8 * (1 - d.radius);
    ctx.fillStyle = "#ffce94";
    ctx.fillRect(x, y, d.size, d.size);
  }
  flare(ctx, -.55, .028, .29 + .07 * cos(t));
  flare(ctx, .54, .04, .17);
};

// Orthographic projection and equally bright front/back edges make both
// depth readings possible. The smaller nested frames rotate independently.
const cubeDust = dust.slice(0, 260);
const necker: Paint = (ctx, t, mx, my) => {
  ctx.globalCompositeOperation = "lighter";
  haze(ctx, 0, 0, .98, "#745dff", .37);
  const gradient = ctx.createLinearGradient(-.69, -.3, .8, .3);
  gradient.addColorStop(0, "#66edff");
  gradient.addColorStop(.5, "#aca4ff");
  gradient.addColorStop(1, "#ffad6f");
  ctx.strokeStyle = gradient;
  for (let layer = 0; layer < 7; layer++) {
    const yaw = .72 + mx * .63 + t * .37 - layer * .14;
    const pitch = .57 + my * .41 + .31 * sin(.58 * t + layer * .24);
    const r = .5 * pow(.72, layer);
    const vertices = Array.from({ length: 8 }, (_, i) => {
      const x = i & 1 ? r : -r, y = i & 2 ? r : -r, z = i & 4 ? r : -r;
      const depth = z * cos(yaw) - x * sin(yaw);
      return { x: x * cos(yaw) + z * sin(yaw), y: y * cos(pitch) - depth * sin(pitch) };
    });
    ctx.beginPath();
    vertices.forEach((v, i) => {
      for (const bit of [1, 2, 4]) {
        if (i & bit) continue;
        const next = vertices[i | bit];
        ctx.moveTo(v.x, v.y);
        ctx.lineTo(next.x, next.y);
      }
    });
    const intensity = .38 + .58 * pow(wave(layer * 1.1 + t * 1.6), 2);
    for (const width of [.051, .018, .005]) {
      ctx.globalAlpha = intensity * (.005 / width);
      ctx.lineWidth = width * (.55 + r);
      ctx.stroke();
    }
    if (layer < 2) for (const v of vertices) flare(ctx, v.x, v.y, layer ? .05 : .093, "#91beff");
  }
  for (const d of cubeDust) {
    const angle = d.angle + .17 * t;
    ctx.fillStyle = "#91caff";
    ctx.globalAlpha = .66 * wave(t + d.angle * 7);
    ctx.fillRect((1 + .55 * d.radius) * cos(angle), .73 * sin(angle) + .26 * (d.phase - .5), d.size, d.size);
  }
};

export const scenes = [
  { name: "Wormhole", paint: wormhole },
  { name: "Gravity lens", paint: gravityLens },
  { name: "Necker cube", paint: necker },
];
