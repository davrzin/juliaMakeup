import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';

const ADMIN_MODAL_ANIMATION_MS = 280;

interface AdminModalOverlayProps {
  children: (controls: { requestClose: () => void }) => ReactNode;
  onClose: () => void;
  zIndex?: string;
}

interface AdminSidePanelOverlayProps {
  children: (controls: { requestClose: () => void; panelClassName: string }) => ReactNode;
  onClose: () => void;
  zIndex?: string;
}

function findScrollableParentInsideModal(
  target: EventTarget | null,
  modalElement: HTMLElement | null,
) {
  if (!target || !modalElement || !(target instanceof HTMLElement)) {
    return null;
  }

  let element: HTMLElement | null = target;

  while (element && modalElement.contains(element)) {
    const style = window.getComputedStyle(element);
    const canScrollY =
      (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
      element.scrollHeight > element.clientHeight;

    if (canScrollY) {
      return element;
    }

    if (element === modalElement) break;

    element = element.parentElement;
  }

  return null;
}

function shouldAllowWheelInsideModal(
  event: WheelEvent,
  modalElement: HTMLElement | null,
) {
  const scrollableElement = findScrollableParentInsideModal(event.target, modalElement);

  if (!scrollableElement) {
    return false;
  }

  const maxScrollTop = scrollableElement.scrollHeight - scrollableElement.clientHeight;
  const currentScrollTop = scrollableElement.scrollTop;

  if (event.deltaY > 0) {
    return currentScrollTop < maxScrollTop;
  }

  if (event.deltaY < 0) {
    return currentScrollTop > 0;
  }

  return true;
}

function useBlockBackgroundWheel(modalRef: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const handleWheel = (event: WheelEvent) => {
      const modalElement = modalRef.current;
      const target = event.target;

      if (!modalElement || !(target instanceof Node)) {
        event.preventDefault();
        return;
      }

      const isInsideModal = modalElement.contains(target);

      if (!isInsideModal) {
        event.preventDefault();
        return;
      }

      if (!shouldAllowWheelInsideModal(event, modalElement)) {
        event.preventDefault();
      }
    };

    window.addEventListener('wheel', handleWheel, {
      passive: false,
      capture: true,
    });

    return () => {
      window.removeEventListener('wheel', handleWheel, {
        capture: true,
      });
    };
  }, [modalRef]);
}

export function AdminModalOverlay({
  children,
  onClose,
  zIndex = 'z-[9999]',
}: AdminModalOverlayProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [mounted, setMounted] = useState(false);
  const closeStartedRef = useRef(false);
  const modalRef = useRef<HTMLDivElement | null>(null);

  useBlockBackgroundWheel(modalRef);

  useEffect(() => {
    setMounted(true);

    let frameId2 = 0;
    const frameId = requestAnimationFrame(() => {
      frameId2 = requestAnimationFrame(() => setIsVisible(true));
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        requestClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      cancelAnimationFrame(frameId);
      cancelAnimationFrame(frameId2);
      window.removeEventListener('keydown', handleKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const requestClose = () => {
    if (closeStartedRef.current) return;

    closeStartedRef.current = true;
    setIsVisible(false);

    window.setTimeout(() => {
      onClose();
    }, ADMIN_MODAL_ANIMATION_MS);
  };

  if (!mounted) return null;

  return createPortal(
    <div
      className={`fixed inset-0 ${zIndex} flex items-center justify-center p-4 bg-[#1A0D12]/42 backdrop-blur-[2px] transition-opacity duration-[280ms] ease-out overflow-hidden overscroll-none ${
        isVisible ? 'opacity-100' : 'opacity-0'
      }`}
      onClick={requestClose}
    >
      <div
        ref={modalRef}
        className={`w-full flex justify-center transform-gpu transition-all duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isVisible
            ? 'opacity-100 scale-100 translate-y-0'
            : 'opacity-0 scale-[0.92] translate-y-8'
        }`}
        onClick={(event) => event.stopPropagation()}
      >
        {children({ requestClose })}
      </div>
    </div>,
    document.body,
  );
}

export function AdminSidePanelOverlay({
  children,
  onClose,
  zIndex = 'z-[9998]',
}: AdminSidePanelOverlayProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [mounted, setMounted] = useState(false);
  const closeStartedRef = useRef(false);
  const modalRef = useRef<HTMLDivElement | null>(null);

  useBlockBackgroundWheel(modalRef);

  useEffect(() => {
    setMounted(true);

    let frameId2 = 0;
    const frameId = requestAnimationFrame(() => {
      frameId2 = requestAnimationFrame(() => setIsVisible(true));
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        requestClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      cancelAnimationFrame(frameId);
      cancelAnimationFrame(frameId2);
      window.removeEventListener('keydown', handleKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const requestClose = () => {
    if (closeStartedRef.current) return;

    closeStartedRef.current = true;
    setIsVisible(false);

    window.setTimeout(() => {
      onClose();
    }, ADMIN_MODAL_ANIMATION_MS);
  };

  const panelClassName = `transform-gpu transition-all duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
    isVisible ? 'translate-x-0 opacity-100' : 'translate-x-12 opacity-0'
  }`;

  if (!mounted) return null;

  return createPortal(
    <div
      className={`fixed inset-0 ${zIndex} flex justify-end bg-[#1A0D12]/35 backdrop-blur-[2px] transition-opacity duration-[280ms] ease-out overflow-hidden overscroll-none ${
        isVisible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <div ref={modalRef} className="h-full">
        {children({ requestClose, panelClassName })}
      </div>
    </div>,
    document.body,
  );
}
