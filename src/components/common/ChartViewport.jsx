import { useEffect, useRef, useState } from 'react';

const ChartViewport = ({
  children,
  className = '',
  style,
  shouldReduceMotion = false,
  // Opt-in "scroll reveal" mode: the chart is mounted only while enough of it
  // is visible, so its animation starts from zero every time it scrolls into
  // view. Add `once` to play it a single time and keep it mounted afterwards.
  mountInView = false,
  once = false,
  threshold = 0.01,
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
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!mountInView) {
          setIsInViewport(entry.isIntersecting);
          return;
        }

        // Enter once `threshold` of the chart is visible; leave only when it
        // is fully out of view, so partial scrolling never flickers it.
        if (entry.intersectionRatio >= threshold) {
          setIsInViewport(true);
          if (once) observer.disconnect();
        } else if (!entry.isIntersecting) {
          setIsInViewport(false);
        }
      },
      { root, threshold: mountInView ? [0, threshold] : threshold },
    );
    observer.observe(element);

    return () => observer.disconnect();
  }, [mountInView, once, threshold]);

  const isAnimationActive = isInViewport && !shouldReduceMotion;
  // Without this, the chart would first paint in its final state and then
  // restart its animation when it scrolls into view.
  const shouldRenderChart = !mountInView || isInViewport || shouldReduceMotion;

  return (
    <div
      ref={ref}
      className={`chart-viewport ${className}`.trim()}
      style={style}
    >
      {shouldRenderChart &&
        (typeof children === 'function'
          ? children(isAnimationActive)
          : children)}
    </div>
  );
};

export default ChartViewport;
