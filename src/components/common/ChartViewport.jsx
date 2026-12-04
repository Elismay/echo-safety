import { useRef } from 'react';
import { useInView } from 'framer-motion';

const ChartViewport = ({ children, className = '', style }) => {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: false, amount: 0.12 });

  return (
    <div ref={ref} className={className} style={style}>
      {isInView ? children : null}
    </div>
  );
};

export default ChartViewport;
