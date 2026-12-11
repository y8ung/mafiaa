import { useEffect, useState } from 'react';
import { useReducedMotion, useSpring } from 'motion/react';

interface AnimatedCounterProps {
  value: number;
  format?: (val: number) => string;
}

export function AnimatedCounter({ value, format }: AnimatedCounterProps) {
  const prefersReducedMotion = useReducedMotion();
  const spring = useSpring(value, { stiffness: 150, damping: 24, mass: 0.7 });
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    if (prefersReducedMotion) {
      setDisplayValue(value);
      return;
    }
    spring.set(value);
  }, [value, spring, prefersReducedMotion]);

  useEffect(() => {
    if (prefersReducedMotion) return;
    const unsub = spring.on('change', (latest) => {
      setDisplayValue(Math.round(latest));
    });
    return () => unsub();
  }, [spring, prefersReducedMotion]);

  const formatted = format ? format(displayValue) : displayValue.toLocaleString();
  return <span className="tabular-nums">{formatted}</span>;
}
