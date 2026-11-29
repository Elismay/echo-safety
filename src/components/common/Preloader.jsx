import { motion, useReducedMotion } from 'framer-motion';
import Logo from './Logo';

const Preloader = () => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={
        shouldReduceMotion
          ? { opacity: 0 }
          : {
              opacity: 0,
              scale: 1.035,
              filter: 'blur(10px)',
            }
      }
      transition={{ duration: shouldReduceMotion ? 0.15 : 0.55, ease: 'easeInOut' }}
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-[#091827]"
      role="status"
      aria-label="Loading Echo Safety"
    >
      <div className="absolute inset-0 opacity-40">
        <div className="absolute left-[14%] top-[18%] h-56 w-56 rounded-full bg-rain-mist/10 blur-3xl" />
        <div className="absolute bottom-[12%] right-[12%] h-72 w-72 rounded-full bg-sky-400/8 blur-3xl" />
      </div>

      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 18, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: shouldReduceMotion ? 0 : 0.7, ease: [0.22, 1, 0.36, 1] }}
        className="relative mx-5 w-full max-w-md text-center"
      >
        <motion.div
          animate={
            shouldReduceMotion
              ? undefined
              : {
                  boxShadow: [
                    '0 0 0 rgba(169,197,216,0)',
                    '0 18px 60px rgba(169,197,216,0.18)',
                    '0 0 0 rgba(169,197,216,0)',
                  ],
                }
          }
          transition={{ duration: 1.6, repeat: shouldReduceMotion ? 0 : 1 }}
          className="mx-auto flex h-24 w-[280px] max-w-full items-center justify-center rounded-[24px] border border-rain-mist/25 bg-rain-mist/10 backdrop-blur-2xl"
        >
          <Logo className="h-auto w-[220px] max-w-[82%]" />
        </motion.div>

        <motion.p
          initial={shouldReduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: shouldReduceMotion ? 0 : 0.55, duration: 0.45 }}
          className="mt-2 text-sm text-rain-mist"
        >
          Emergency operations
        </motion.p>

        <div className="relative mt-8 h-1 overflow-hidden rounded-full bg-rain-mist/10">
          <motion.div
            initial={{ width: '8%' }}
            animate={{ width: '100%' }}
            transition={{
              duration: shouldReduceMotion ? 0.15 : 1.55,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="absolute inset-y-0 left-0 rounded-full bg-rain-mist"
          />
        </div>
      </motion.div>

      <motion.div
        initial={shouldReduceMotion ? false : { x: '-140%' }}
        animate={{ x: '140%' }}
        transition={{
          delay: shouldReduceMotion ? 0 : 0.65,
          duration: shouldReduceMotion ? 0 : 1.2,
          ease: 'easeInOut',
        }}
        className="pointer-events-none absolute inset-y-0 w-32 rotate-12 bg-rain-mist/8 blur-xl"
      />
    </motion.div>
  );
};

export default Preloader;
