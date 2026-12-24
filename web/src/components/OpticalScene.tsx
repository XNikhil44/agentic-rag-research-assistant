import { useEffect, useRef } from "react";
import { scenes } from "./optics";

export default function OpticalScene({ paused, index }: { paused: boolean; index: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const pose = useRef({ t: 0, x: 0, y: 0 });
  useEffect(() => {
    const canvas = ref.current!;
    const context = canvas.getContext("2d");
    if (!context) return;
    const ctx = context;
    const { paint } = scenes[index];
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
        const { width, height } = canvas;
        const scale = Math.min(width / 4.2, height / 2.15);
        ctx.clearRect(0, 0, width, height);
        ctx.save();
        ctx.translate(width / 2, height / 2);
        ctx.scale(scale, scale);
        paint(ctx, angle.t, angle.x, angle.y);
        ctx.restore();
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
  }, [paused, index]);
  return <canvas ref={ref} aria-hidden="true" className="optical-scene" />;
}
