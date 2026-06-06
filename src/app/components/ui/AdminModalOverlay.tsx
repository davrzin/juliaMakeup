import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';

const ADMIN_MODAL_ANIMATION_MS = 180;

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

interface AdminModalOverlayProps {
  children: (controls: { requestClose: () => void }) => ReactNode;
  onClose: () => void;
  zIndex?: string;
  labelledBy?: string;
}

interface AdminSidePanelOverlayProps {
  children: (controls: { requestClose: () => void; panelClassName: string }) => ReactNode;
  onClose: () => void;
  zIndex?: string;
  labelledBy?: string;
}

function usePrefersReducedMotion() {
  return useMemo(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);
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

function getFocusableElements(container: HTMLElement | null) {
  if (!container) return [];

  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((element) => {
    const rect = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);

    return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden';
  });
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

function useLockBodyScroll() {
  useEffect(() => {
    const body = document.body;
    const html = document.documentElement;

    const originalBodyOverscroll = body.style.overscrollBehavior;
    const originalHtmlOverscroll = html.style.overscrollBehavior;
    const originalHtmlScrollbarGutter = html.style.scrollbarGutter;
    const originalBodyScrollbarGutter = body.style.scrollbarGutter;

    /*
      Não escondemos a scrollbar do documento.
      Quando a scrollbar desaparece, o navegador aumenta a largura útil da página
      e o painel parece "expandir" ao abrir o modal. Mantendo a scrollbar/gutter
      estável e bloqueando o scroll por eventos, o fundo não pula e o overlay
      continua cobrindo toda a tela.
    */
    body.style.overscrollBehavior = 'none';
    html.style.overscrollBehavior = 'none';
    html.style.scrollbarGutter = 'stable';
    body.style.scrollbarGutter = 'stable';

    return () => {
      body.style.overscrollBehavior = originalBodyOverscroll;
      html.style.overscrollBehavior = originalHtmlOverscroll;
      html.style.scrollbarGutter = originalHtmlScrollbarGutter;
      body.style.scrollbarGutter = originalBodyScrollbarGutter;
    };
  }, []);
}

function useFocusTrap(
  modalRef: RefObject<HTMLDivElement | null>,
  requestClose: () => void,
) {
  useEffect(() => {
    const previouslyFocusedElement = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;

    /*
      O foco precisa ser aplicado apenas uma vez, quando o modal abre.
      Antes, o primeiro elemento focável era selecionado automaticamente; como
      normalmente esse primeiro elemento é o botão de fechar, qualquer re-render
      do modal podia roubar o cursor de inputs/textareas.
    */
    const focusTimer = window.setTimeout(() => {
      const modalElement = modalRef.current;
      const activeElement = document.activeElement;

      if (!modalElement) return;

      if (activeElement instanceof HTMLElement && modalElement.contains(activeElement)) {
        return;
      }

      const preferredFocusElement = modalElement.querySelector<HTMLElement>('[data-modal-autofocus]');

      (preferredFocusElement ?? modalElement).focus({ preventScroll: true });
    }, 0);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        requestClose();
        return;
      }

      if (event.key !== 'Tab') return;

      const focusableElements = getFocusableElements(modalRef.current);

      if (focusableElements.length === 0) {
        event.preventDefault();
        modalRef.current?.focus({ preventScroll: true });
        return;
      }

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];

      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus({ preventScroll: true });
        return;
      }

      if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus({ preventScroll: true });
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);

      if (
        previouslyFocusedElement &&
        document.contains(previouslyFocusedElement) &&
        !modalRef.current?.contains(previouslyFocusedElement)
      ) {
        previouslyFocusedElement.focus({ preventScroll: true });
      }
    };
  }, [modalRef, requestClose]);
}

export function AdminModalOverlay({
  children,
  onClose,
  zIndex = 'z-[9999]',
  labelledBy,
}: AdminModalOverlayProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [mounted, setMounted] = useState(false);
  const closeStartedRef = useRef(false);
  const modalRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  const prefersReducedMotionRef = useRef(false);
  const prefersReducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    prefersReducedMotionRef.current = prefersReducedMotion;
  }, [prefersReducedMotion]);

  const requestClose = useCallback(() => {
    if (closeStartedRef.current) return;

    closeStartedRef.current = true;
    setIsVisible(false);

    window.setTimeout(
      () => onCloseRef.current(),
      prefersReducedMotionRef.current ? 0 : ADMIN_MODAL_ANIMATION_MS,
    );
  }, []);

  useLockBodyScroll();
  useBlockBackgroundWheel(modalRef);
  useFocusTrap(modalRef, requestClose);

  useEffect(() => {
    setMounted(true);

    if (prefersReducedMotion) {
      setIsVisible(true);
      return;
    }

    let secondFrame = 0;
    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => setIsVisible(true));
    });

    return () => {
      cancelAnimationFrame(firstFrame);
      cancelAnimationFrame(secondFrame);
    };
  }, [prefersReducedMotion]);

  if (!mounted) return null;

  return createPortal(
    <div
      className={`fixed left-0 top-0 ${zIndex} flex h-[100dvh] w-[100vw] max-w-none items-center justify-center overflow-hidden overscroll-none bg-[#1A0D12]/42 p-3 backdrop-blur-[2px] transition-opacity duration-200 ease-out sm:p-4 ${
        isVisible ? 'opacity-100' : 'opacity-0'
      }`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          requestClose();
        }
      }}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className={`min-h-0 max-h-full w-full transform-gpu outline-none transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          isVisible
            ? 'translate-y-0 scale-100 opacity-100'
            : 'translate-y-3 scale-[0.98] opacity-0'
        }`}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex min-h-0 max-h-full w-full justify-center">
          {children({ requestClose })}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function AdminSidePanelOverlay({
  children,
  onClose,
  zIndex = 'z-[9998]',
  labelledBy,
}: AdminSidePanelOverlayProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [mounted, setMounted] = useState(false);
  const closeStartedRef = useRef(false);
  const modalRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  const prefersReducedMotionRef = useRef(false);
  const prefersReducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    prefersReducedMotionRef.current = prefersReducedMotion;
  }, [prefersReducedMotion]);

  const requestClose = useCallback(() => {
    if (closeStartedRef.current) return;

    closeStartedRef.current = true;
    setIsVisible(false);

    window.setTimeout(
      () => onCloseRef.current(),
      prefersReducedMotionRef.current ? 0 : ADMIN_MODAL_ANIMATION_MS,
    );
  }, []);

  useLockBodyScroll();
  useBlockBackgroundWheel(modalRef);
  useFocusTrap(modalRef, requestClose);

  useEffect(() => {
    setMounted(true);

    if (prefersReducedMotion) {
      setIsVisible(true);
      return;
    }

    let secondFrame = 0;
    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => setIsVisible(true));
    });

    return () => {
      cancelAnimationFrame(firstFrame);
      cancelAnimationFrame(secondFrame);
    };
  }, [prefersReducedMotion]);

  const panelClassName = `h-full transform-gpu outline-none transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
    isVisible ? 'translate-x-0 opacity-100' : 'translate-x-6 opacity-0'
  }`;

  if (!mounted) return null;

  return createPortal(
    <div
      className={`fixed left-0 top-0 ${zIndex} flex h-[100dvh] w-[100vw] max-w-none justify-end overflow-hidden overscroll-none bg-[#1A0D12]/35 backdrop-blur-[2px] transition-opacity duration-200 ease-out ${
        isVisible ? 'opacity-100' : 'opacity-0'
      }`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          requestClose();
        }
      }}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className="h-full outline-none"
        onMouseDown={(event) => event.stopPropagation()}
      >
        {children({ requestClose, panelClassName })}
      </div>
    </div>,
    document.body,
  );
}
