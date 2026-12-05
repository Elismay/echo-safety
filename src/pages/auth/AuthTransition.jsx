import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Logo from '../../components/common/Logo';
import Login from './Login';
import Register from './Register';

const AuthTransition = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation('common');
  const shouldReduceMotion = useReducedMotion();
  const [isMobile, setIsMobile] = useState(
    () => globalThis.matchMedia?.('(max-width: 650px)').matches ?? false,
  );
  const isRegister = pathname === '/register';
  const duration = shouldReduceMotion ? 0 : 0.68;
  const transition = { duration, ease: [0.65, 0.05, 0.36, 1] };

  useEffect(() => {
    const mediaQuery = globalThis.matchMedia('(max-width: 650px)');
    const updateViewport = () => setIsMobile(mediaQuery.matches);

    mediaQuery.addEventListener('change', updateViewport);
    return () => mediaQuery.removeEventListener('change', updateViewport);
  }, []);

  const promoDescription = isRegister
    ? t('auth.haveAccount')
    : t('auth.noAccount');
  const promoAction = isRegister ? t('auth.signIn') : t('auth.signUp');

  return (
    <div className="auth-motion-layout">
      <motion.div
        aria-hidden="true"
        className="auth-motion-overlay"
        initial={false}
        animate={{
          x: !isMobile && isRegister ? '100%' : 0,
          y: isMobile && isRegister ? '113.333%' : 0,
        }}
        transition={transition}
      />

      <motion.div
        className="auth-form-stage"
        initial={false}
        animate={{
          x: !isMobile && isRegister ? '-50%' : 0,
          y: isMobile && isRegister ? '-30%' : 0,
        }}
        transition={transition}
      >
        <motion.div
          aria-hidden={isRegister}
          className="auth-transition-form"
          inert={isRegister}
          initial={false}
          animate={
            isRegister
              ? { opacity: 0, x: isMobile ? 0 : -14, y: isMobile ? -8 : 0, visibility: 'hidden' }
              : { opacity: 1, x: 0, y: 0, visibility: 'visible' }
          }
          transition={{ ...transition, duration: shouldReduceMotion ? 0 : 0.3 }}
        >
          <Login />
        </motion.div>

        <motion.div
          aria-hidden={!isRegister}
          className="auth-transition-form"
          inert={!isRegister}
          initial={false}
          animate={
            isRegister
              ? { opacity: 1, x: 0, y: 0, visibility: 'visible' }
              : { opacity: 0, x: isMobile ? 0 : 14, y: isMobile ? 8 : 0, visibility: 'hidden' }
          }
          transition={{ ...transition, duration: shouldReduceMotion ? 0 : 0.3 }}
        >
          <Register />
        </motion.div>
      </motion.div>

      <motion.section
        className="auth-promo-panel"
        initial={false}
        animate={{
          x: !isMobile && isRegister ? '100%' : 0,
          y: isMobile && isRegister ? '233.333%' : 0,
        }}
        transition={transition}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={isRegister ? 'register' : 'login'}
            className="auth-promo-content"
            initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={
              shouldReduceMotion
                ? undefined
                : { opacity: 0, y: -8, pointerEvents: 'none' }
            }
            transition={{ duration: shouldReduceMotion ? 0 : 0.2, ease: 'easeOut' }}
          >
            <Logo
              className="auth-promo-logo"
              highlightSpeed="3.5s"
              highlightOpacity={1}
              animateHighlight={!shouldReduceMotion}
            />
            <p>{promoDescription}</p>
            <button
              type="button"
              className="auth-promo-action"
              onClick={() => navigate(isRegister ? '/login' : '/register')}
            >
              {promoAction}
            </button>
          </motion.div>
        </AnimatePresence>
      </motion.section>
    </div>
  );
};

export default AuthTransition;
