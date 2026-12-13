import type { ReactNode } from 'react';
import { useIntersectionObserver } from '../hooks/useIntersectionObserver';

interface LazyRenderSectionProps {
  children: ReactNode;
  eager?: boolean;
  rootMargin?: string;
  minHeightClass?: string;
  className?: string;
}

/**
 * Defers rendering heavy UI children until the container enters (or nears) the viewport.
 */
export function LazyRenderSection({
  children,
  eager = false,
  rootMargin = '120px 0px',
  minHeightClass = 'min-h-48',
  className = '',
}: LazyRenderSectionProps) {
  const { ref, isIntersecting } = useIntersectionObserver<HTMLDivElement>({
    rootMargin,
    triggerOnce: true,
    enabled: !eager,
  });

  const shouldRender = eager || isIntersecting;

  return (
    <div ref={ref} className={className}>
      {shouldRender ? (
        children
      ) : (
        <div
          aria-hidden="true"
          className={`${minHeightClass} w-full animate-pulse rounded-2xl border border-border/40 bg-muted/30`}
        />
      )}
    </div>
  );
}
