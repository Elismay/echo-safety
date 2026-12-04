import { useEffect, useRef, useState } from 'react';

const ChartViewport = ({
  children,
  className = '',
  style,
  shouldReduceMotion = false,
}) => {
  const ref = useRef(null);
  const [isInViewport, setIsInViewport] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;

    if (typeof IntersectionObserver === 'undefined') {
      const fallbackTimer = globalThis.setTimeout(
        () => setIsInViewport(true),
        0,
      );
      return () => globalThis.clearTimeout(fallbackTimer);
    }

    const root = element.closest('#main-content');
    const observer = new IntersectionObserver(([entry]) => {
      setIsInViewport(entry.isIntersecting);
    }, { root, threshold: 0.01 });
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  const isAnimationActive = isInViewport && !shouldReduceMotion;

  return (
    <div
      ref={ref}
      className={`chart-viewport ${className}`.trim()}
      style={style}
    >
      {typeof children === 'function'
        ? children(isAnimationActive)
        : children}
    </div>
  );
};

export default ChartViewport;
