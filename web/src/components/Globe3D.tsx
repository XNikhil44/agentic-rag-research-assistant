import { useEffect, useRef } from "react";
import * as THREE from "three";

/** A slowly turning 3D "knowledge sphere" behind the page. It speeds up while agents work. */
export default function Globe3D({ busy }: { busy: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const busyRef = useRef(busy);
  busyRef.current = busy;

  useEffect(() => {
    const box = host.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      return; // no WebGL: the page works without the sphere
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    box.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 100);
    camera.position.z = 7;
    const group = new THREE.Group();
    scene.add(group);

    // Points spread evenly over a sphere (golden angle spiral).
    const count = 1100;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const y = 1 - (i / (count - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const angle = i * 2.39996;
      positions.set([Math.cos(angle) * r * 3, y * 3, Math.sin(angle) * r * 3], i * 3);
    }
    const points = new THREE.BufferGeometry();
    points.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const dots = new THREE.PointsMaterial({ color: 0x8b7bff, size: 0.035, transparent: true, opacity: 0.75 });
    group.add(new THREE.Points(points, dots));

    const ringGeometry = new THREE.TorusGeometry(3.7, 0.008, 8, 160);
    const ringMaterial = new THREE.MeshBasicMaterial({ color: 0x38e1ff, transparent: true, opacity: 0.35 });
    const rings = [0.4, -0.9].map((tilt) => {
      const ring = new THREE.Mesh(ringGeometry, ringMaterial);
      ring.rotation.set(Math.PI / 2 + tilt, tilt, 0);
      group.add(ring);
      return ring;
    });

    const pointer = { x: 0, y: 0 };
    const onMove = (e: PointerEvent) => {
      pointer.x = e.clientX / window.innerWidth - 0.5;
      pointer.y = e.clientY / window.innerHeight - 0.5;
    };
    const resize = () => {
      renderer.setSize(window.innerWidth, window.innerHeight);
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("resize", resize);
    resize();

    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let speed = 0.1;
    let last = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      speed += ((busyRef.current ? 0.9 : 0.1) - speed) * 0.04;
      group.rotation.y += speed * dt;
      group.rotation.x += (pointer.y * 0.6 - group.rotation.x) * 0.04;
      group.position.x += (pointer.x * 0.8 - group.position.x) * 0.04;
      rings[0].rotation.z += speed * dt * 1.4;
      rings[1].rotation.z -= speed * dt;
      renderer.render(scene, camera);
      raf = requestAnimationFrame(frame);
    };
    if (!still) raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", resize);
      points.dispose();
      dots.dispose();
      ringGeometry.dispose();
      ringMaterial.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={host} className="globe" aria-hidden="true" />;
}
