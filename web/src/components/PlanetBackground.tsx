import { useEffect, useRef } from "react";
import {
  DataTexture, LinearFilter, Mesh, OrthographicCamera, PlaneGeometry,
  RedFormat, RepeatWrapping, Scene, ShaderMaterial, Vector2, WebGLRenderer,
} from "three";
import fragmentShader from "./orbit.frag?raw";

interface Props { paused: boolean; progress: number | null; onSupport: (available: boolean) => void }

// A repeatable field lets the GPU interpolate terrain samples in hardware.
function makeField() {
  const bytes = new Uint8Array(512 * 512);
  let seed = 2718;
  for (let i = 0; i < bytes.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    bytes[i] = seed >>> 24;
  }
  const texture = new DataTexture(bytes, 512, 512, RedFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export default function PlanetBackground({ paused, progress, onSupport }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const target = useRef(progress);
  const play = useRef<() => void>();
  const stopped = useRef(paused);

  useEffect(() => {
    target.current = progress;
    stopped.current = paused;
    play.current?.();
  }, [paused, progress]);

  useEffect(() => {
    const canvas = ref.current!;
    const context = canvas.getContext("webgl2", { alpha: false, powerPreference: "low-power" });
    if (!context) { onSupport(false); return; }
    const renderer = new WebGLRenderer({ canvas, context });
    const scene = new Scene();
    const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 2);
    const geometry = new PlaneGeometry(2, 2);
    const field = makeField();
    const pointer = new Vector2();
    const uniforms = {
      field: { value: field }, time: { value: 0 }, energy: { value: 0 },
      phase: { value: 0 }, aim: { value: new Vector2() }, resolution: { value: new Vector2() },
    };
    const shader = new ShaderMaterial({
      uniforms, fragmentShader,
      vertexShader: "void main() { gl_Position = vec4(position.xy,0.,1.); }",
      depthTest: false, depthWrite: false,
    });
    scene.add(new Mesh(geometry, shader));

    let frame = 0, previous = 0, slowFrames = 0, quality = 1;
    function resize() {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      const scale = Math.min(window.devicePixelRatio, 1.75, Math.sqrt(1900000 / (w * h))) * quality;
      renderer.setSize(Math.round(w * scale), Math.round(h * scale), false);
      renderer.getDrawingBufferSize(uniforms.resolution.value);
      refresh();
    }
    function render(now: number) {
      const elapsed = previous ? now - previous : 0;
      if (previous && elapsed < 31) {
        frame = requestAnimationFrame(render);
        return;
      }
      previous = now;
      if (elapsed > 60 && quality > .68 && ++slowFrames > 12) {
        slowFrames = 0;
        quality *= .81;
        resize();
        return;
      }
      const dt = Math.min(elapsed / 1000, .1);
      const ease = 1 - Math.exp(-4 * dt);
      uniforms.aim.value.lerp(pointer, ease);
      uniforms.energy.value += (Number(target.current !== null) - uniforms.energy.value) * ease;
      uniforms.phase.value += ((target.current ?? 0) - uniforms.phase.value) * ease;
      uniforms.time.value += dt * (1 + 1.5 * uniforms.energy.value);
      renderer.render(scene, camera);
      if (canvas.style.visibility !== "visible" && !context!.isContextLost()) {
        canvas.style.visibility = "visible";
        onSupport(true);
      }
      if (!stopped.current) frame = requestAnimationFrame(render);
    }
    function refresh() {
      cancelAnimationFrame(frame);
      previous = 0;
      if (!document.hidden && !context!.isContextLost()) frame = requestAnimationFrame(render);
    }
    function move(event: PointerEvent) {
      if (stopped.current || event.pointerType !== "mouse") return;
      pointer.set(2 * event.clientX / innerWidth - 1, 1 - 2 * event.clientY / innerHeight);
    }
    function lost() {
      cancelAnimationFrame(frame);
      canvas.style.visibility = "hidden";
      onSupport(false);
    }
    play.current = refresh;
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    window.addEventListener("pointermove", move);
    document.addEventListener("visibilitychange", refresh);
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", resize);
    return () => {
      play.current = undefined;
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("pointermove", move);
      document.removeEventListener("visibilitychange", refresh);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", resize);
      geometry.dispose();
      shader.dispose();
      field.dispose();
      renderer.dispose();
    };
  }, [onSupport]);
  return <canvas aria-hidden="true" ref={ref} />;
}
