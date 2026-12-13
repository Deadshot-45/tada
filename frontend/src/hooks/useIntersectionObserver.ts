import { useEffect, useRef, useState } from 'react';

export interface UseIntersectionObserverOptions {
  rootMargin?: string;
  threshold?: number | number[];
  triggerOnce?: boolean;
  enabled?: boolean;
}

/**
 * Observes whether the attached element is within (or near) the viewport
 * using the browser's native IntersectionObserver API.
 */
export function useIntersectionObserver<T extends Element = HTMLDivElement>({
  rootMargin = '120px 0px',
  threshold = 0,
  triggerOnce = true,
  enabled = true,
}: UseIntersectionObserverOptions = {}) {
  const ref = useRef<T | null>(null);
  const [isIntersecting, setIsIntersecting] = useState<boolean>(
    () => typeof IntersectionObserver === 'undefined',
  );

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') {
      setIsIntersecting(true);
      return;
    }
    if (!enabled) {
      setIsIntersecting(false);
      return;
    }

    const node = ref.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting) {
          setIsIntersecting(true);
          if (triggerOnce) {
            observer.disconnect();
          }
        } else if (!triggerOnce) {
          setIsIntersecting(false);
        }
      },
      { rootMargin, threshold },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [enabled, rootMargin, threshold, triggerOnce]);

  return { ref, isIntersecting };
}
