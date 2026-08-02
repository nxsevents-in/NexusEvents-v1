import { forwardRef, type ReactNode } from "react";
import {
  motion,
  useReducedMotion,
  type HTMLMotionProps,
} from "motion/react";
import { useHaptics } from "@/hooks/useHaptics";
import { springSnappy, springDefault } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * Pressable — a button/tile that responds on press, the way a physical control
 * does: it dips toward the finger the instant it's touched (whileTap), fires a
 * light haptic on the same event, and settles on a snappy critically-damped
 * spring. Under reduced motion the scale is dropped; the haptic stays.
 *
 * Use for tiles, chips, and any tap target that isn't a shadcn <Button>.
 */
type PressableProps = HTMLMotionProps<"button"> & {
  /** press-down scale; a hair less for large surfaces than for small chips */
  pressScale?: number;
  /** fire a selection haptic instead of a light tap (for nav/segmented moves) */
  haptic?: "tap" | "selection" | "none";
};

export const Pressable = forwardRef<HTMLButtonElement, PressableProps>(
  ({ className, pressScale = 0.96, haptic = "tap", onPointerDown, children, ...props }, ref) => {
    const reduce = useReducedMotion();
    const h = useHaptics();
    return (
      <motion.button
        ref={ref}
        className={cn("touch-manipulation", className)}
        whileTap={reduce ? undefined : { scale: pressScale }}
        transition={springSnappy}
        onPointerDown={(e) => {
          if (haptic === "tap") h.tap();
          else if (haptic === "selection") h.selection();
          onPointerDown?.(e);
        }}
        {...props}
      >
        {children}
      </motion.button>
    );
  },
);
Pressable.displayName = "Pressable";

/**
 * Reveal — a lightweight scroll-in. Content rises a few px and fades on a
 * critically-damped spring as it enters the viewport, once. Motion telegraphs
 * arrival without ever getting in the way of reading. No-ops under reduced motion.
 */
type RevealProps = HTMLMotionProps<"div"> & {
  /** stagger index → small incremental delay so a row arrives in sequence */
  index?: number;
};

export const Reveal = forwardRef<HTMLDivElement, RevealProps>(
  ({ className, index = 0, children, ...props }, ref) => {
    const reduce = useReducedMotion();
    return (
      <motion.div
        ref={ref}
        className={className}
        initial={reduce ? false : { opacity: 0, y: 14 }}
        whileInView={reduce ? undefined : { opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "0px 0px -10% 0px" }}
        transition={reduce ? { duration: 0 } : { ...springDefault, delay: Math.min(index, 6) * 0.04 }}
        {...props}
      >
        {children as ReactNode}
      </motion.div>
    );
  },
);
Reveal.displayName = "Reveal";
