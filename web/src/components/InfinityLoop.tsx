import { useEffect, useRef } from "react";

const TAU = Math.PI * 2;
const { sin, cos, hypot } = Math;
const sections = 144;
const fibers = 44;

// A Gerono lemniscate lifted along Z. The two passes through the origin
// have opposite depths. Each sample includes a lateral axis for the ribbon.
const spine = Array.from({ length: 2 * sections + 1 }, (_, i) => {
  const t = Math.PI / 2 + i * Math.PI / sections;
  const dx = cos(t), dy = .72 * cos(2 * t);
  const length = hypot(dx, dy);
  return {
    x: sin(t), y: .36 * sin(2 * t), z: .36 * cos(t),
    nx: -dy / length, ny: dx / length, twist: 2 * t,
  };
});

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, intensity: number) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, "rgb(255 220 158 / .98)");
  light.addColorStop(.16, "rgb(255 133 58 / .57)");
  light.addColorStop(.48, "rgb(255 86 27 / .19)");
  light.addColorStop(1, "rgb(243 68 25 / 0)");
  ctx.globalAlpha = intensity;
  ctx.fillStyle = light;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
}

// Project the filaments directly into a small transparent canvas. This
// keeps the illusion available even when the planet falls back to a still.
function createPainter(ctx: CanvasRenderingContext2D) {
  const offsets = Array.from({ length: fibers + 1 }, (_, j) => {
    const a = j / fibers * 2 - 1;
    return { offset: a * (.138 + .065 * a ** 8), thickness: .039 * (1 - a * a) };
  });
  const paths = Array.from({ length: fibers + 1 }, () => new Float32Array(2 * spine.length));
  const halo = document.createElement("canvas");
  halo.width = halo.height = 96;
  const brush = halo.getContext("2d")!;
  const falloff = brush.createRadialGradient(48, 48, 0, 48, 48, 48);
  falloff.addColorStop(0, "#ff5d2c");
  falloff.addColorStop(.45, "#ff49184d");
  falloff.addColorStop(1, "#ff451200");
  brush.fillStyle = falloff;
  brush.fillRect(0, 0, 96, 96);
  return (w: number, h: number, clock: number, mx: number, my: number) => {
    const scale = Math.min(w / 2.86, h / 1.54);
    ctx.setTransform(scale, 0, 0, scale, w / 2, h / 2);
    ctx.clearRect(-w / scale, -h / scale, 2 * w / scale, 2 * h / scale);
    const yaw = .18 * sin(clock * .56) + .32 * mx;
    const pitch = .13 * cos(clock * .74) + .27 * my;
    const roll = -.075 + .07 * sin(clock * .49);
    const cy = cos(yaw), sy = sin(yaw), cp = cos(pitch), sp = sin(pitch);
    const cr = cos(roll), sr = sin(roll);
    // A broad, thin, rotating cross section folds from edge-on to face-on.
    for (let i = 0; i < spine.length; i++) {
      const s = spine[i];
      const spin = s.twist - clock * .78 + .35;
      const c = cos(spin), d = sin(spin);
      for (let j = 0; j <= fibers; j++) {
        const { offset, thickness } = offsets[j];
        const side = offset * c - thickness * d;
        const x = s.x + side * s.nx;
        const y = s.y + side * s.ny;
        const z = s.z + offset * d + thickness * c;
        const rx = x * cy + z * sy, rz = z * cy - x * sy;
        const ry = y * cp - rz * sp;
        const perspective = 4 / (4 - (rz * cp + y * sp));
        paths[j][2 * i] = (rx * cr - ry * sr) * perspective;
        paths[j][2 * i + 1] = (ry * cr + rx * sr) * perspective;
      }
    }
    const middle = paths[fibers / 2];
    function line(path: Float32Array, from: number, to: number) {
      ctx.beginPath();
      ctx.moveTo(path[2 * from], path[2 * from + 1]);
      for (let i = from + 1; i <= to; i++) ctx.lineTo(path[2 * i], path[2 * i + 1]);
      ctx.stroke();
    }

    // Draw the distant arc first, then shadow it where the near arc crosses.
    for (const start of [0, sections]) {
      const end = start + sections;
      if (start) {
        ctx.globalCompositeOperation = "source-over";
        const center = 3 * sections;
        const x = middle[center], y = middle[center + 1];
        const shade = ctx.createRadialGradient(x, y, 0, x, y, .35);
        shade.addColorStop(0, "#080612fa");
        shade.addColorStop(1, "#08061200");
        ctx.globalAlpha = 1;
        ctx.fillStyle = shade;
        ctx.fillRect(x - .35, y - .35, .7, .7);
      }
      ctx.globalCompositeOperation = "lighter";
      const fade = start ? 1 : .64;
      ctx.globalAlpha = .044 * fade;
      for (let i = start; i < end; i += 3) {
        ctx.drawImage(halo, middle[2 * i] - .27, middle[2 * i + 1] - .27, .54, .54);
      }
      const metal = ctx.createLinearGradient(-1.17, 0, 1.17, 0);
      metal.addColorStop(0, "#ff9a66");
      metal.addColorStop(.21, "#ffd3a1");
      metal.addColorStop(.4, "#ff6735");
      metal.addColorStop(.57, start ? "#ffe1b0" : "#a163a2");
      metal.addColorStop(.78, "#ff995f");
      metal.addColorStop(1, "#ff6238");
      for (let j = 0; j <= fibers; j++) {
        const u = j / fibers;
        const ridge = Math.pow(.5 + .5 * cos(u * TAU * 3 - clock * 1.8), 5);
        ctx.strokeStyle = metal;
        ctx.globalAlpha = fade * (.19 + .32 * ridge + (j % 11 === 0 ? .29 : 0));
        ctx.lineWidth = Math.max(.0025, .65 / scale) * (j % 11 === 0 ? 1.55 : 1);
        line(paths[j], start, end);
      }

      // Bright pulses and smaller motes travel around the same closed path.
      for (let i = 0; i < 190; i++) {
        const beacon = i < 2;
        const t = (clock / (beacon ? 7 : 8 + i % 7) + (beacon ? .12 + i * .5 : i * .618034)) % 1;
        const index = t * 2 * sections;
        if (index < start || index >= end) continue;
        const k = Math.floor(index) * 2;
        const f = index % 1;
        const path = beacon ? middle : paths[(i * 13) % paths.length];
        const x = path[k] * (1 - f) + path[k + 2] * f;
        const y = path[k + 1] * (1 - f) + path[k + 3] * f;
        if (beacon) {
          glow(ctx, x, y, .34, .65 * fade);
          glow(ctx, x, y, .105, fade);
        } else {
          const jitter = .08 + .12 * (i % 5) / 5;
          const size = Math.max(.0045, 1 / scale) * (1 + (i % 3) * .35);
          ctx.globalAlpha = fade * (.53 + .43 * sin(clock * 2 + i));
          ctx.fillStyle = "#ffcf93";
          ctx.fillRect(x + jitter * cos(i * 8), y + jitter * sin(i * 4), size, size);
        }
      }
    }
  };
}

export default function InfinityLoop({ paused }: { paused: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const pose = useRef({ t: 0, x: 0, y: 0 });
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const paint = createPainter(ctx);
    const angle = pose.current;
    let frame = 0, previous = 0, mx = angle.x, my = angle.y;
    function draw(now: number) {
      const dt = previous ? Math.min(.1, (now - previous) / 1000) : 0;
      if (!previous || dt >= .025) {
        previous = now;
        const ease = 1 - Math.exp(-5 * dt);
        angle.x += (mx - angle.x) * ease;
        angle.y += (my - angle.y) * ease;
        angle.t += dt;
        paint(canvas.width, canvas.height, angle.t, angle.x, angle.y);
      }
      if (!paused) frame = requestAnimationFrame(draw);
    }
    function refresh() {
      cancelAnimationFrame(frame);
      previous = 0;
      if (!document.hidden) frame = requestAnimationFrame(draw);
    }
    function move(e: PointerEvent) {
      mx = 2 * e.clientX / innerWidth - 1;
      my = 2 * e.clientY / innerHeight - 1;
    }
    const observer = new ResizeObserver(() => {
      const ratio = Math.min(2, devicePixelRatio * 1.5, 2000 / canvas.clientWidth);
      canvas.width = Math.round(canvas.clientWidth * ratio);
      canvas.height = Math.round(canvas.clientHeight * ratio);
      refresh();
    });
    observer.observe(canvas);
    if (!paused) window.addEventListener("pointermove", move);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("pointermove", move);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [paused]);
  return <canvas ref={ref} aria-hidden="true" className="infinity" />;
}
