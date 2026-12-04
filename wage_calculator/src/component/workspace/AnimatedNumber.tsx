import * as React from "react";

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Eases a number from its previous value to the new one, so a changed amount is seen changing. */
export const useAnimatedNumber = (target: number, duration = 350): number => {
  const [shown, setShown] = React.useState(target);
  const from = React.useRef(target);

  React.useEffect(() => {
    if (prefersReducedMotion() || from.current === target) {
      from.current = target;
      setShown(target);
      return;
    }
    const start = from.current;
    const startedAt = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const value = start + (target - start) * eased;
      from.current = value;
      setShown(value);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);

  return shown;
};

interface AnimatedWonProps {
  amount: number;
  className?: string;
}

/** An amount in won that counts to its new value. */
export const AnimatedWon: React.FC<AnimatedWonProps> = ({ amount, className }) => {
  const shown = useAnimatedNumber(amount);
  return <span className={className}>{Math.round(shown).toLocaleString("ko-KR")}원</span>;
};
