import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { fetchEvents } from '../../api/events';
import { AdminBookingsPanel } from '../../components/admin/AdminBookingsPanel';
import { AdminEventAnalyticsModal } from '../../components/admin/AdminEventAnalyticsModal';
import { AdminEventFormPanel } from '../../components/admin/AdminEventFormPanel';
import { AdminEventsListPanel } from '../../components/admin/AdminEventsListPanel';
import { AdminOverviewPanel } from '../../components/admin/AdminOverviewPanel';
import { AdminReportsPanel } from '../../components/admin/AdminReportsPanel';
import { AdminTransactionsPanel } from '../../components/admin/AdminTransactionsPanel';
import { AdminVenuesPanel } from '../../components/admin/AdminVenuesPanel';
import { FALLBACK_CATEGORIES } from '../../components/admin/eventFormHelpers';
import type { EventItem } from '../../types/api';

type AdminTab =
  | 'dashboard'
  | 'create'
  | 'events'
  | 'venues'
  | 'bookings'
  | 'transactions'
  | 'reports';

const VALID_TABS = new Set<string>([
  'dashboard',
  'create',
  'events',
  'venues',
  'bookings',
  'transactions',
  'reports',
]);

export function AdminEventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab: AdminTab =
    rawTab && VALID_TABS.has(rawTab) ? (rawTab as AdminTab) : 'dashboard';

  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [analyticsEventId, setAnalyticsEventId] = useState<string | null>(null);
  const [bookingFilterEventId, setBookingFilterEventId] = useState<string | undefined>(undefined);

  useEffect(() => {
    setActionError(null);
    setActionSuccess(null);
  }, [activeTab]);

  const { data: events = [] } = useQuery({
    queryKey: ['events'],
    queryFn: () => fetchEvents(),
  });

  const existingCategories = useMemo(() => {
    const fromDb = Array.from(
      new Set(events.map((ev) => ev.category.trim().toUpperCase())),
    ).filter(Boolean);
    return Array.from(new Set([...fromDb, ...FALLBACK_CATEGORIES]));
  }, [events]);

  const setActiveTab = (tab: AdminTab): void => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('tab', tab);
      return next;
    });
  };

  const handleFeedback = (type: 'error' | 'success', message: string): void => {
    setActionError(type === 'error' ? message : null);
    setActionSuccess(type === 'success' ? message : null);
  };

  const handleEditEvent = (event: EventItem): void => {
    setActionError(null);
    setActionSuccess(null);
    setEditingEvent(event);
    setActiveTab('create');
  };

  return (
    <div className="space-y-6 pb-8">
      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
          <span>{actionError}</span>
        </div>
      )}

      {actionSuccess && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
          <span>{actionSuccess}</span>
        </div>
      )}

      {activeTab === 'dashboard' && (
        <AdminOverviewPanel
          onOpenBookings={() => setActiveTab('bookings')}
          onOpenEvents={() => setActiveTab('events')}
          onOpenCreate={() => {
            setEditingEvent(null);
            setActiveTab('create');
          }}
        />
      )}

      {activeTab === 'create' && (
        <AdminEventFormPanel
          editingEvent={editingEvent}
          existingCategories={existingCategories}
          onCancelEdit={() => setEditingEvent(null)}
          onFeedback={handleFeedback}
        />
      )}

      {activeTab === 'events' && (
        <AdminEventsListPanel
          existingCategories={existingCategories}
          onEditEvent={handleEditEvent}
          onOpenAnalytics={(id) => setAnalyticsEventId(id)}
          onDeletedEvent={(deletedId) => {
            if (editingEvent?.id === deletedId) setEditingEvent(null);
          }}
          onFeedback={handleFeedback}
        />
      )}

      {activeTab === 'venues' && <AdminVenuesPanel />}
      {activeTab === 'bookings' && <AdminBookingsPanel initialEventId={bookingFilterEventId} />}
      {activeTab === 'transactions' && <AdminTransactionsPanel />}
      {activeTab === 'reports' && <AdminReportsPanel />}

      <AdminEventAnalyticsModal
        eventId={analyticsEventId}
        onClose={() => setAnalyticsEventId(null)}
        onViewBookings={(id) => {
          setBookingFilterEventId(id);
          setActiveTab('bookings');
        }}
      />
    </div>
  );
}
