import { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'framer-motion';

const AnimatedNumber = ({
  value,
  locale,
  prefix = '',
  suffix = '',
  minimumFractionDigits = 0,
  maximumFractionDigits = minimumFractionDigits,
  duration = 0.7,
  delay = 0,
  once = false,
  fallback = '—',
  className,
}) => {
  const ref = useRef(null);
  const isInView = useInView(ref, { once, amount: 0.2 });
  const shouldReduceMotion = useReducedMotion();
  const number = Number(value);
  const normalizedNumber = Object.is(number, -0) ? 0 : number;
  const isValidNumber =
    value !== null &&
    value !== undefined &&
    value !== '' &&
    Number.isFinite(number);
  const count = useMotionValue(0);
  const formatter = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        minimumFractionDigits,
        maximumFractionDigits,
      }),
    [locale, maximumFractionDigits, minimumFractionDigits],
  );
  const format = useCallback(
    (current) => {
      const zeroThreshold = 0.5 * 10 ** -maximumFractionDigits;
      const displayValue = Math.abs(current) < zeroThreshold ? 0 : current;
      return `${prefix}${formatter.format(displayValue)}${suffix}`;
    },
    [formatter, maximumFractionDigits, prefix, suffix],
  );
  const formattedCount = useTransform(count, format);

  useEffect(() => {
    if (!isValidNumber) {
      count.set(0);
      return undefined;
    }

    if (shouldReduceMotion) {
      count.set(normalizedNumber);
      return undefined;
    }

    if (!isInView) {
      count.set(0);
      return undefined;
    }

    count.set(0);
    const controls = animate(count, normalizedNumber, {
      duration,
      delay: delay / 1000,
      ease: 'easeOut',
    });

    return () => controls.stop();
  }, [
    count,
    delay,
    duration,
    isInView,
    isValidNumber,
    normalizedNumber,
    once,
    shouldReduceMotion,
  ]);

  if (!isValidNumber) {
    return <span className={className}>{fallback}</span>;
  }

  return (
    <motion.span
      ref={ref}
      className={className}
      aria-label={`${prefix}${formatter.format(normalizedNumber)}${suffix}`}
    >
      {formattedCount}
    </motion.span>
  );
};

export default AnimatedNumber;
