import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { motion, useReducedMotion } from 'motion/react';

interface PageTransitionProps {
  children: ReactNode;
  transitionKey?: string;
}

const TRANSITION_MS = 860;
const TRANSITION_SECONDS = TRANSITION_MS / 1000;
const DEFAULT_PANEL_BACKGROUND = '#fff7fb';

const routeOrder = [
  '/admin/dashboard',
  '/admin/agendamentos',
  '/admin/bookings',
  '/admin/agenda',
  '/admin/schedule',
  '/admin/clientes',
  '/admin/clients',
  '/admin/configuracoes/usuarios',
  '/admin/settings/users',
  '/admin/users',
  '/admin/servicos',
  '/admin/services',
  '/admin/site/portfolio',
  '/admin/portfolio',
  '/admin/site/depoimentos',
  '/admin/testimonials',
  '/admin/site/aparencia',
  '/admin/settings',
  '/admin/seguranca/sessoes',
  '/admin/security/sessions',
  '/admin/sessions',
];

function normalizePath(path: string) {
  return path.split('?')[0]?.split('#')[0] || path;
}

function getRouteRank(path: string) {
  const normalized = normalizePath(path);
  const exactIndex = routeOrder.indexOf(normalized);

  if (exactIndex >= 0) {
    return exactIndex;
  }

  const prefixIndex = routeOrder.findIndex((route) => normalized.startsWith(`${route}/`));
  return prefixIndex >= 0 ? prefixIndex : routeOrder.length;
}

function getSafeViewportHeight() {
  if (typeof window === 'undefined') {
    return 720;
  }

  return Math.max(520, window.innerHeight - 132);
}

function getNaturalHeight(element: HTMLElement | null) {
  if (!element) {
    return getSafeViewportHeight();
  }

  const rectHeight = element.getBoundingClientRect().height;
  const scrollHeight = element.scrollHeight;

  return Math.ceil(Math.max(getSafeViewportHeight(), rectHeight, scrollHeight));
}

function isTransparentColor(color: string) {
  const normalized = color.trim().toLowerCase();

  return (
    !normalized ||
    normalized === 'transparent' ||
    normalized === 'rgba(0, 0, 0, 0)' ||
    normalized === 'rgba(0,0,0,0)' ||
    normalized.endsWith(', 0)') ||
    normalized.endsWith(',0)')
  );
}

function getPageBackgroundColor(element: HTMLElement | null) {
  if (typeof window === 'undefined') {
    return DEFAULT_PANEL_BACKGROUND;
  }

  let current: HTMLElement | null = element;

  while (current) {
    const computed = window.getComputedStyle(current);
    const color = computed.backgroundColor;

    if (!isTransparentColor(color)) {
      return color;
    }

    current = current.parentElement;
  }

  return DEFAULT_PANEL_BACKGROUND;
}

type TransitionState = {
  from: ReactNode;
  to: ReactNode;
  fromKey: string;
  toKey: string;
  direction: 1 | -1;
  height: number;
  backgroundColor: string;
};

/**
 * Transição vertical sincronizada para o painel admin.
 *
 * A página nova fica montada por baixo desde o começo da troca. A camada
 * animada usa exatamente a cor de fundo calculada do painel. As bordas são
 * suavizadas com mask-image, sem gradiente branco visível, para evitar a
 * piscada no final da transição.
 */
export function PageTransition({ children, transitionKey = 'admin-page' }: PageTransitionProps) {
  const reduceMotion = useReducedMotion();
  const frameRef = useRef<HTMLDivElement | null>(null);
  const liveRef = useRef<HTMLDivElement | null>(null);
  const fromMeasureRef = useRef<HTMLDivElement | null>(null);
  const toMeasureRef = useRef<HTMLDivElement | null>(null);
  const finishTimeoutRef = useRef<number | null>(null);

  const visibleKeyRef = useRef(transitionKey);
  const visibleChildrenRef = useRef<ReactNode>(children);
  const transitionIdRef = useRef(0);

  const [transition, setTransition] = useState<TransitionState | null>(null);

  const finishTransition = (id: number) => {
    if (transitionIdRef.current !== id) {
      return;
    }

    if (finishTimeoutRef.current) {
      window.clearTimeout(finishTimeoutRef.current);
      finishTimeoutRef.current = null;
    }

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        if (transitionIdRef.current === id) {
          setTransition(null);
        }
      });
    });
  };

  useLayoutEffect(() => {
    const currentVisibleKey = visibleKeyRef.current;

    if (currentVisibleKey === transitionKey) {
      visibleChildrenRef.current = children;
      return;
    }

    if (finishTimeoutRef.current) {
      window.clearTimeout(finishTimeoutRef.current);
      finishTimeoutRef.current = null;
    }

    const previousRank = getRouteRank(currentVisibleKey);
    const nextRank = getRouteRank(transitionKey);
    const direction: 1 | -1 = nextRank >= previousRank ? 1 : -1;
    const currentHeight = Math.max(
      getNaturalHeight(frameRef.current),
      getNaturalHeight(liveRef.current),
    );
    const backgroundColor = getPageBackgroundColor(frameRef.current);

    transitionIdRef.current += 1;
    const transitionId = transitionIdRef.current;

    setTransition({
      from: visibleChildrenRef.current,
      to: children,
      fromKey: currentVisibleKey,
      toKey: transitionKey,
      direction,
      height: currentHeight,
      backgroundColor,
    });

    visibleKeyRef.current = transitionKey;
    visibleChildrenRef.current = children;

    finishTimeoutRef.current = window.setTimeout(() => {
      finishTransition(transitionId);
    }, TRANSITION_MS + 120);
  }, [children, transitionKey]);

  useLayoutEffect(() => {
    if (!transition) {
      return;
    }

    const fromHeight = getNaturalHeight(fromMeasureRef.current);
    const toHeight = getNaturalHeight(toMeasureRef.current);
    const liveHeight = getNaturalHeight(liveRef.current);
    const nextHeight = Math.max(fromHeight, toHeight, liveHeight);

    if (Math.abs(nextHeight - transition.height) > 2) {
      setTransition((current) => (current ? { ...current, height: nextHeight } : current));
    }
  }, [transition]);

  useEffect(() => () => {
    if (finishTimeoutRef.current) {
      window.clearTimeout(finishTimeoutRef.current);
    }
  }, []);

  if (reduceMotion) {
    return <div className="min-w-0">{children}</div>;
  }

  const activeTransitionId = transitionIdRef.current;
  const height = transition?.height ?? getSafeViewportHeight();
  const movingForward = transition?.direction !== -1;

  const firstPane = transition ? (movingForward ? transition.from : transition.to) : null;
  const secondPane = transition ? (movingForward ? transition.to : transition.from) : null;
  const initialY = transition ? (movingForward ? 0 : -height) : 0;
  const animateY = transition ? (movingForward ? -height : 0) : 0;

  const firstPaneMeasureRef = transition
    ? (movingForward ? fromMeasureRef : toMeasureRef)
    : fromMeasureRef;
  const secondPaneMeasureRef = transition
    ? (movingForward ? toMeasureRef : fromMeasureRef)
    : toMeasureRef;

  const backgroundColor = transition?.backgroundColor ?? DEFAULT_PANEL_BACKGROUND;

  return (
    <div
      ref={frameRef}
      className="admin-page-transition-frame relative isolate min-w-0"
      style={
        transition
          ? {
              minHeight: height,
              backgroundColor,
            }
          : undefined
      }
    >
      <div ref={liveRef} className="relative z-0 min-w-0">
        {children}
      </div>

      {transition ? (
        <div
          className="pointer-events-none absolute inset-x-0 top-0 z-20 min-w-0 overflow-hidden"
          style={{
            height,
            minHeight: height,
            backgroundColor,
            contain: 'layout paint',
            WebkitMaskImage:
              'linear-gradient(to bottom, transparent 0px, #000 30px, #000 calc(100% - 34px), transparent 100%)',
            maskImage:
              'linear-gradient(to bottom, transparent 0px, #000 30px, #000 calc(100% - 34px), transparent 100%)',
          }}
          aria-hidden="true"
        >
          <motion.div
            key={`${transition.fromKey}->${transition.toKey}`}
            className="absolute inset-x-0 top-0 min-w-0"
            initial={{ y: initialY }}
            animate={{ y: animateY }}
            transition={{ duration: TRANSITION_SECONDS, ease: [0.22, 1, 0.36, 1] }}
            style={{ willChange: 'transform' }}
            onAnimationComplete={() => finishTransition(activeTransitionId)}
          >
            <section
              className="min-w-0 overflow-hidden"
              style={{ height, minHeight: height, backgroundColor }}
            >
              <div ref={firstPaneMeasureRef} className="min-w-0">
                {firstPane}
              </div>
            </section>

            <section
              className="min-w-0 overflow-hidden"
              style={{ height, minHeight: height, backgroundColor }}
            >
              <div ref={secondPaneMeasureRef} className="min-w-0">
                {secondPane}
              </div>
            </section>
          </motion.div>
        </div>
      ) : null}
    </div>
  );
}
