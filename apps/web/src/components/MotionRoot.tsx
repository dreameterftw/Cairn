import { LazyMotion, MotionConfig } from "motion/react";
import type { ReactNode } from "react";

const full = () => import("../lib/motion").then((m) => m.default);
const light = () => import("../lib/motionLight").then((m) => m.default);

/** Animation settings for one surface. Follows the device's reduced-motion setting. */
export function MotionRoot({ children, lite = false }: { children: ReactNode; lite?: boolean }) {
  return <LazyMotion features={lite ? light : full} strict><MotionConfig reducedMotion="user">{children}</MotionConfig></LazyMotion>;
}
