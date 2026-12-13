import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from './renderWithProviders';
import { LazyRenderSection } from '../components/LazyRenderSection';
import { EventsPage } from '../pages/events/EventsPage';
import { HomePage } from '../pages/home/HomePage';
import * as eventsApi from '../api/events';
import type { EventItem } from '../types/api';

vi.mock('../api/events', async () => {
  const actual = await vi.importActual<typeof import('../api/events')>('../api/events');
  return {
    ...actual,
    fetchEvents: vi.fn(),
    fetchEventsPage: vi.fn(),
    fetchFeaturedEvents: vi.fn(),
  };
});

interface ObserverRecord {
  callback: IntersectionObserverCallback;
  elements: Set<Element>;
}

function createMockIntersectionObserver() {
  const records: ObserverRecord[] = [];

  class MockIntersectionObserver implements IntersectionObserver {
    readonly root: Element | Document | null = null;
    readonly rootMargin: string;
    readonly thresholds: ReadonlyArray<number>;
    private record: ObserverRecord;

    constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
      this.rootMargin = options?.rootMargin ?? '0px';
      this.thresholds = Array.isArray(options?.threshold)
        ? options.threshold
        : [options?.threshold ?? 0];
      this.record = { callback, elements: new Set() };
      records.push(this.record);
    }

    observe = (target: Element): void => {
      this.record.elements.add(target);
    };

    unobserve = (target: Element): void => {
      this.record.elements.delete(target);
    };

    disconnect = (): void => {
      this.record.elements.clear();
    };

    takeRecords = (): IntersectionObserverEntry[] => [];
  }

  const triggerAll = (isIntersecting: boolean) => {
    act(() => {
      for (const rec of records) {
        if (rec.elements.size === 0) continue;
        const entries = Array.from(rec.elements).map((target) => ({
          target,
          isIntersecting,
          intersectionRatio: isIntersecting ? 1 : 0,
          boundingClientRect: target.getBoundingClientRect(),
          intersectionRect: target.getBoundingClientRect(),
          rootBounds: null,
          time: Date.now(),
        })) as IntersectionObserverEntry[];
        rec.callback(entries, {} as IntersectionObserver);
      }
    });
  };

  return { MockIntersectionObserver, triggerAll };
}

function makeEvents(count: number): EventItem[] {
  const futureIso = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString();
  return Array.from({ length: count }, (_, idx) => ({
    id: `evt-${idx + 1}`,
    eventCode: `EVT-${String(idx + 1).padStart(3, '0')}`,
    name: `Event Item ${idx + 1}`,
    description: 'Live event',
    venue: 'Main Hall',
    category: 'CONCERT',
    imageUrl: null,
    dateTime: futureIso,
    ticketPrice: 50,
    totalSeats: 100,
    seatsAvailable: 40,
  }));
}

describe('IntersectionObserver Lazy Rendering & Long List Loading', () => {
  const originalIO = globalThis.IntersectionObserver;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    globalThis.IntersectionObserver = originalIO;
  });

  it('defers rendering LazyRenderSection children until the section enters the viewport', () => {
    const { MockIntersectionObserver, triggerAll } = createMockIntersectionObserver();
    globalThis.IntersectionObserver = MockIntersectionObserver;

    render(
      <LazyRenderSection minHeightClass="min-h-40">
        <div>Deferred Section Content</div>
      </LazyRenderSection>,
    );

    expect(screen.queryByText('Deferred Section Content')).not.toBeInTheDocument();

    triggerAll(true);

    expect(screen.getByText('Deferred Section Content')).toBeInTheDocument();
  });

  it('progressively loads server-paginated event lists on EventsPage via IntersectionObserver', async () => {
    const { MockIntersectionObserver, triggerAll } = createMockIntersectionObserver();
    globalThis.IntersectionObserver = MockIntersectionObserver;

    const page1 = makeEvents(15);
    const page2 = makeEvents(25).slice(15);
    vi.mocked(eventsApi.fetchEvents).mockResolvedValue(page1);
    vi.mocked(eventsApi.fetchFeaturedEvents).mockResolvedValue(page1.slice(0, 5));
    vi.mocked(eventsApi.fetchEventsPage).mockImplementation(async (_filters, opts) => {
      const page = opts?.page ?? 1;
      return page === 1
        ? {
            events: page1,
            pagination: { page: 1, limit: 15, total: 25, totalPages: 2, hasMore: true },
          }
        : {
            events: page2,
            pagination: { page: 2, limit: 15, total: 25, totalPages: 2, hasMore: false },
          };
    });

    renderWithProviders(<EventsPage />);

    expect(await screen.findByText('Event Item 1')).toBeInTheDocument();
    expect(screen.getByText('Event Item 10')).toBeInTheDocument();
    expect(screen.queryByText('Event Item 16')).not.toBeInTheDocument();

    triggerAll(true);
    await waitFor(() => {
      expect(eventsApi.fetchEventsPage).toHaveBeenCalledTimes(2);
    });
    triggerAll(true);
    expect(await screen.findByText('Event Item 16')).toBeInTheDocument();
    expect(screen.getByText('Event Item 25')).toBeInTheDocument();
  });

  it('progressively loads server-paginated event lists on HomePage via IntersectionObserver', async () => {
    const { MockIntersectionObserver, triggerAll } = createMockIntersectionObserver();
    globalThis.IntersectionObserver = MockIntersectionObserver;

    const page1 = makeEvents(15);
    const page2 = makeEvents(25).slice(15);
    vi.mocked(eventsApi.fetchEvents).mockResolvedValue(page1);
    vi.mocked(eventsApi.fetchFeaturedEvents).mockResolvedValue(page1.slice(0, 5));
    vi.mocked(eventsApi.fetchEventsPage).mockImplementation(async (_filters, opts) => {
      const page = opts?.page ?? 1;
      return page === 1
        ? {
            events: page1,
            pagination: { page: 1, limit: 15, total: 25, totalPages: 2, hasMore: true },
          }
        : {
            events: page2,
            pagination: { page: 2, limit: 15, total: 25, totalPages: 2, hasMore: false },
          };
    });

    renderWithProviders(<HomePage />);

    expect(await screen.findByRole('heading', { level: 3, name: 'Event Item 1' })).toBeInTheDocument();
    expect(eventsApi.fetchEventsPage).toHaveBeenCalledWith(
      expect.any(Object),
      expect.objectContaining({ page: 1, limit: 15 }),
    );

    triggerAll(true);
    await waitFor(() => {
      expect(eventsApi.fetchEventsPage).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({ page: 2, limit: 15 }),
      );
    });
    triggerAll(true);
    expect(await screen.findByRole('heading', { level: 3, name: 'Event Item 16' })).toBeInTheDocument();
  });
});
