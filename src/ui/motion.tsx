import { useEffect, useRef } from 'react';
import { animate } from 'motion/react';
import { fmtInt } from '../core/format';

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** número que "corre" até o novo valor */
export function Count({ value, fmt = fmtInt, className }: { value: number; fmt?: (n: number) => string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef(value);
  useEffect(() => {
    const el = ref.current;
    const from = prev.current;
    prev.current = value;
    if (!el) return;
    if (from === value || reduced()) { el.textContent = fmt(value); return; }
    const c = animate(from, value, { duration: 0.75, ease: [0.2, 0.8, 0.2, 1], onUpdate: (v) => { el.textContent = fmt(v); } });
    return () => c.stop();
  }, [value, fmt]);
  return <span ref={ref} className={className}>{fmt(value)}</span>;
}

export async function celebrate(colors: string[]) {
  if (reduced()) return;
  const confetti = (await import('canvas-confetti')).default;
  confetti({ particleCount: 90, spread: 70, origin: { y: 0.65 }, colors, scalar: 0.9 });
  setTimeout(() => confetti({ particleCount: 50, angle: 60, spread: 55, origin: { x: 0, y: 0.7 }, colors }), 180);
  setTimeout(() => confetti({ particleCount: 50, angle: 120, spread: 55, origin: { x: 1, y: 0.7 }, colors }), 180);
}
