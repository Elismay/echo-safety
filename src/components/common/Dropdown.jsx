import { useState, useRef, useEffect, useId, cloneElement, isValidElement } from 'react';

const Dropdown = ({
  trigger,
  children,
  position = 'bottom-end',
  className = '',
  ...props
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);
  const triggerRef = useRef(null);
  const dropdownId = useId();
  const triggerId = useId();

  const positionStyles = {
    'bottom-start': { top: '100%', left: 0, marginTop: '4px' },
    'bottom-end': { top: '100%', right: 0, marginTop: '4px' },
    'top-start': { bottom: '100%', left: 0, marginBottom: '4px' },
    'top-end': { bottom: '100%', right: 0, marginBottom: '4px' },
  };

  const validPositions = Object.keys(positionStyles);
  const safePosition = validPositions.includes(position) ? position : 'bottom-end';

  const openDropdown = () => {
    setIsOpen(true);
  };

  const closeDropdown = () => {
    setIsOpen(false);
  };

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        closeDropdown();
        triggerRef.current?.focus();
      }
    };

    const handleClickOutside = (event) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target) &&
        triggerRef.current &&
        !triggerRef.current.contains(event.target)
      ) {
        closeDropdown();
      }
    };

    document.addEventListener('pointerdown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const triggerElement = isValidElement(trigger) ? trigger : null;

  if (!triggerElement) {
    return null;
  }

  const originalTriggerProps = triggerElement.props || {};
  const originalTriggerRef = originalTriggerProps.ref;

  const triggerCallbackRef = (el) => {
    triggerRef.current = el;

    if (typeof originalTriggerRef === 'function') {
      originalTriggerRef(el);
    } else if (originalTriggerRef && typeof originalTriggerRef === 'object') {
      originalTriggerRef.current = el;
    }
  };

  const handleTriggerClick = (event) => {
    event.stopPropagation();
    if (isOpen) {
      closeDropdown();
    } else {
      openDropdown();
    }
    originalTriggerProps.onClick?.(event);
  };

  const mergedTriggerProps = {
    ...originalTriggerProps,
    ref: triggerCallbackRef,
    onClick: handleTriggerClick,
    'aria-expanded': isOpen,
    'aria-controls': dropdownId,
    id: triggerId,
  };

  const dropdownStyles = positionStyles[safePosition];

  return (
    <div
      style={{ position: 'relative', display: 'inline-block' }}
      {...props}
    >
      {cloneElement(triggerElement, mergedTriggerProps)}

      {isOpen && (
        <div
          ref={dropdownRef}
          id={dropdownId}
          className={`
            absolute z-50 min-w-[160px] py-1.5
            glass-surface-strong rounded-lg shadow-xl border border-rain-mist/30
            ${className}
          `.trim()}
          style={dropdownStyles}
        >
          {children}
        </div>
      )}
    </div>
  );
};

export default Dropdown;