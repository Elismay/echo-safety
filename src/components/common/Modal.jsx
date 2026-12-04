import { useEffect, useRef, useId } from 'react';
import { useTranslation } from 'react-i18next';

const Modal = ({
  isOpen,
  onClose,
  title,
  children,
  footer,
  className = '',
  showCloseButton = true,
  ...props
}) => {
  const { t } = useTranslation('common');
  const modalRef = useRef(null);
  const previousActiveElement = useRef(null);
  const originalOverflow = useRef('');
  const onCloseRef = useRef(onClose);
  const titleId = useId();

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const getFocusableElements = () => {
    const modal = modalRef.current;
    if (!modal) return [];

    const candidates = modal.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );

    return Array.from(candidates).filter((el) => {
      if (el.disabled) return false;
      if (el.hasAttribute('aria-hidden') && el.getAttribute('aria-hidden') === 'true') return false;
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') return false;
      if (el.offsetWidth === 0 && el.offsetHeight === 0) return false;
      return true;
    });
  };

  useEffect(() => {
    if (!isOpen) return;

    previousActiveElement.current = document.activeElement;
    originalOverflow.current = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onCloseRef.current?.();
        return;
      }

      if (event.key === 'Tab') {
        const focusableElements = getFocusableElements();

        if (!focusableElements.length) {
          event.preventDefault();
          return;
        }

        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];

        if (event.shiftKey) {
          if (document.activeElement === firstElement || !modalRef.current?.contains(document.activeElement)) {
            event.preventDefault();
            lastElement.focus();
          }
        } else {
          if (document.activeElement === lastElement || !modalRef.current?.contains(document.activeElement)) {
            event.preventDefault();
            firstElement.focus();
          }
        }
      }
    };

    const handleFocusIn = (event) => {
      if (modalRef.current && !modalRef.current.contains(event.target)) {
        const focusableElements = getFocusableElements();
        if (focusableElements.length > 0) {
          focusableElements[0].focus();
        } else {
          modalRef.current.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('focusin', handleFocusIn);

    const modalElement = modalRef.current;
    if (modalElement) {
      modalElement.focus();
    }

    return () => {
      document.body.style.overflow = originalOverflow.current;
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('focusin', handleFocusIn);

      if (previousActiveElement.current) {
        previousActiveElement.current.focus();
      }
    };
  }, [isOpen]);

  const handleBackdropClick = (event) => {
    if (event.target === event.currentTarget) {
      onClose?.();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? titleId : undefined}
      {...props}
    >
      <div
        className="fixed inset-0 bg-storm-navy/70 backdrop-blur-sm transition-opacity"
        onClick={handleBackdropClick}
        aria-hidden="true"
      />
      <div
        ref={modalRef}
        tabIndex={-1}
        className={`relative w-full max-w-lg max-h-[90vh] overflow-hidden glass-surface-strong rounded-2xl shadow-2xl ${footer ? 'flex flex-col' : ''} ${className}`.trim()}
        role="document"
      >
        {(title || showCloseButton) && (
          <div className="flex shrink-0 items-center justify-between p-4 border-b border-rain-mist/30">
            {title && (
              <h2 id={titleId} className="text-lg font-semibold text-fog-silver">
                {title}
              </h2>
            )}
            {showCloseButton && (
              <button
                type="button"
                onClick={onClose}
                className="flex-shrink-0 p-1 rounded-lg text-cloud-grey hover:text-fog-silver hover:bg-white/5 transition-colors"
                aria-label={t('actions.close')}
                title={t('actions.close')}
              >
                ✕
              </button>
            )}
          </div>
        )}
        <div className={`scroll-area p-4 overflow-y-auto ${footer ? 'min-h-0 flex-1 max-h-[calc(90vh-144px)]' : 'max-h-[calc(90vh-80px)]'}`}>
          {children}
        </div>
        {footer && (
          <div className="shrink-0 border-t border-rain-mist/25">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export default Modal;