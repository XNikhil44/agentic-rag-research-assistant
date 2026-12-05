import { motion, useMotionValue, useSpring, useReducedMotion } from "framer-motion";
import { PointerEvent, ReactNode } from "react";

/** Tilts its content in 3D towards the pointer. */
export default function Tilt({ children, max = 10 }: { children: ReactNode; max?: number }) {
  const reduced = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotateX = useSpring(x, { stiffness: 180, damping: 18 });
  const rotateY = useSpring(y, { stiffness: 180, damping: 18 });

  function move(e: PointerEvent<HTMLDivElement>) {
    if (reduced || e.pointerType !== "mouse") return;
    const box = e.currentTarget.getBoundingClientRect();
    x.set(-((e.clientY - box.top) / box.height - 0.5) * max);
    y.set(((e.clientX - box.left) / box.width - 0.5) * max);
  }

  return (
    <div className="tilt" onPointerMove={move} onPointerLeave={() => { x.set(0); y.set(0); }}>
      <motion.div className="tilt-inner" style={{ rotateX, rotateY }}>{children}</motion.div>
    </div>
  );
}
