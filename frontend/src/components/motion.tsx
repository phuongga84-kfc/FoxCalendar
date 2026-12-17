import { motion } from "motion/react";
export const spring = {
  type: "spring" as const,
  stiffness: 425,
  damping: 35,
  mass: 0.75,
};
export function Marker({ id }: { id: string }) {
  return (
    <motion.span
      aria-hidden
      className="marker"
      layoutId={id}
      transition={spring}
    />
  );
}
export function Avatar({ name }: { name: string }) {
  return (
    <span aria-hidden className="avatar">
      {name
        .trim()
        .split(/\s+/)
        .slice(-2)
        .map((s) => s[0])
        .join("")
        .toUpperCase()}
    </span>
  );
}
