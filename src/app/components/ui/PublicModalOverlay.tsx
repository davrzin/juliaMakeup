import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface PublicModalOverlayProps {
  children: (controls: { isVisible: boolean; requestClose: () => void }) => ReactNode;
  labelledBy?: string;
  label?: string;
  onClose: () => void;
  className?: string;
}

const PUBLIC_MODAL_ANIMATION_MS = 320;

export function PublicModalOverlay({
  children,
  labelledBy,
  label,
  onClose,
  className,
}: PublicModalOverlayProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [mounted, setMounted] = useState(false);
  const closeStartedRef = useRef(false);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    setMounted(true);
    let secondFrameId = 0;
    const firstFrameId = requestAnimationFrame(() => {
      secondFrameId = requestAnimationFrame(() => setIsVisible(true));
    });

    return () => {
      cancelAnimationFrame(firstFrameId);
      cancelAnimationFrame(secondFrameId);
    };
  }, []);

  const requestClose = useCallback(() => {
    if (closeStartedRef.current) return;

    closeStartedRef.current = true;
    setIsVisible(false);

    window.setTimeout(() => {
      onCloseRef.current();
    }, PUBLIC_MODAL_ANIMATION_MS);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        requestClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [requestClose]);

  if (!mounted) return null;

  return createPortal(
    <div
      className={`${className ?? ''} transition-opacity duration-[320ms] ease-out ${
        isVisible ? 'opacity-100' : 'opacity-0'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      aria-label={label}
      onClick={requestClose}
      onWheel={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
      onTouchMove={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      {children({ isVisible, requestClose })}
    </div>,
    document.body,
  );
}
