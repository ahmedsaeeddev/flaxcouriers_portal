import React, { useRef } from "react";
import {
  motion, useMotionTemplate, useMotionValue, useReducedMotion, useScroll,
  useSpring, useTransform,
} from "framer-motion";
import { Link } from "react-router-dom";

const MotionLink = motion(Link);
export const fieldFocusMotion = {
  borderColor: "#bc8500",
  boxShadow: "0 0 0 3px rgba(188, 133, 0, 0.14)",
};

const listVariants = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.11, delayChildren: 0.04 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 18 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 90, damping: 18 },
  },
};

export function Reveal({ children, className = "", delay = 0, once = true }) {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      className={className}
      initial={reduceMotion ? false : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once, amount: 0.18 }}
      transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 85, damping: 18, delay }}
    >
      {children}
    </motion.div>
  );
}

export function ScrollParallax({ children, className = "", distance = 36 }) {
  const ref = useRef(null);
  const reduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], [distance, -distance]);
  const smoothY = useSpring(y, { stiffness: 70, damping: 24, restDelta: 0.5 });

  return (
    <motion.div ref={ref} className={className} style={reduceMotion ? undefined : { y: smoothY }}>
      {children}
    </motion.div>
  );
}

export function Float({ children, className = "", distance = 7, duration = 4.5, delay = 0 }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      className={className}
      animate={reduceMotion ? undefined : { y: [0, -distance, 0], rotate: [0, 1, 0] }}
      transition={{ duration: reduceMotion ? 0 : duration, delay, repeat: Infinity, ease: "easeInOut" }}
    >
      {children}
    </motion.div>
  );
}

export function TiltCard({ children, className = "", maxTilt = 4 }) {
  const reduceMotion = useReducedMotion();
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const shineX = useMotionValue(0);
  const shineY = useMotionValue(0);
  const glareOpacity = useSpring(0, { stiffness: 180, damping: 26 });
  const rotateX = useSpring(useTransform(pointerY, [-0.5, 0.5], [maxTilt, -maxTilt]), { stiffness: 160, damping: 20 });
  const rotateY = useSpring(useTransform(pointerX, [-0.5, 0.5], [-maxTilt, maxTilt]), { stiffness: 160, damping: 20 });
  const glare = useMotionTemplate`radial-gradient(260px circle at ${shineX}px ${shineY}px, rgba(255,255,255,.17), transparent 72%)`;

  const handlePointerMove = (event) => {
    if (reduceMotion || event.pointerType !== "mouse") return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const relativeX = event.clientX - bounds.left;
    const relativeY = event.clientY - bounds.top;
    pointerX.set(relativeX / bounds.width - 0.5);
    pointerY.set(relativeY / bounds.height - 0.5);
    shineX.set(relativeX);
    shineY.set(relativeY);
    glareOpacity.set(1);
  };

  const resetPointer = () => {
    pointerX.set(0);
    pointerY.set(0);
    glareOpacity.set(0);
  };

  return (
    <motion.div
      className={`relative ${className}`}
      onPointerMove={handlePointerMove}
      onPointerLeave={resetPointer}
      style={reduceMotion ? undefined : { rotateX, rotateY, transformPerspective: 1000 }}
    >
      {children}
      {!reduceMotion && <motion.span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[inherit]" style={{ background: glare, opacity: glareOpacity }} />}
    </motion.div>
  );
}

export function StaggerGroup({ children, className = "", once = true }) {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      className={className}
      initial={reduceMotion ? false : "hidden"}
      whileInView="visible"
      viewport={{ once, amount: 0.12 }}
      variants={reduceMotion ? undefined : listVariants}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, className = "" }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      className={className}
      variants={reduceMotion ? undefined : itemVariants}
      whileHover={reduceMotion ? undefined : { y: -5, scale: 1.01 }}
      whileTap={reduceMotion ? undefined : { scale: 0.99 }}
      transition={{ type: "spring", stiffness: 240, damping: 18 }}
    >
      {children}
    </motion.div>
  );
}

export function Eyebrow({ children, light = false }) {
  return (
    <span className={`inline-flex items-center gap-2 border-b pb-2 text-[11px] font-bold uppercase tracking-[0.16em] ${light ? "border-amber-300/50 text-amber-300" : "border-amber-500/60 text-[#7b5710]"}`}>
      {children}
    </span>
  );
}

export function SectionHeading({ eyebrow, title, description, light = false, centered = false }) {
  return (
    <div className={centered ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      {eyebrow && <Eyebrow light={light}>{eyebrow}</Eyebrow>}
      <h2 className={`mt-4 font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl ${light ? "text-white" : "text-[#102642]"}`}>
        {title}
      </h2>
      {description && <p className={`mt-4 max-w-xl text-[15px] leading-7 ${light ? "text-white/70" : "text-slate-600"}`}>{description}</p>}
    </div>
  );
}

export function PrimaryLink({ to, children, className = "" }) {
  const reduceMotion = useReducedMotion();

  return (
    <MotionLink
      to={to}
      className={`inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-bold text-[#102642] shadow-lg shadow-amber-950/10 transition-colors hover:bg-amber-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500 ${className}`}
      whileHover={reduceMotion ? undefined : { y: -2 }}
      whileTap={reduceMotion ? undefined : { scale: 0.98 }}
    >
      {children}
    </MotionLink>
  );
}
