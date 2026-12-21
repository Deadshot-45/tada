import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { ApiError } from '../../api/client';
import { addSeatsApi, deleteEventApi, fetchEventsPage } from '../../api/events';
import { useDebounce } from '../../hooks/useDebounce';
import { AdminEventsSkeleton } from '../../pages/admin/AdminEventsSkeleton';
import type { EventItem } from '../../types/api';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { Input } from '../ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import { AdminEventRowCard } from './AdminEventRowCard';
import { AdminPaginationFooter } from './AdminPaginationFooter';

const ADMIN_EVENTS_PAGE_SIZE = 8;

interface AdminEventsListPanelProps {
  existingCategories: string[];
  onEditEvent: (event: EventItem) => void;
  onOpenAnalytics: (eventId: string) => void;
  onDeletedEvent: (deletedId: string) => void;
  onFeedback: (type: 'error' | 'success', message: string) => void;
}

export function AdminEventsListPanel({
  existingCategories,
  onEditEvent,
  onOpenAnalytics,
  onDeletedEvent,
  onFeedback,
}: AdminEventsListPanelProps) {
  const queryClient = useQueryClient();
  const [listSearch, setListSearch] = useState('');
  const [listCategory, setListCategory] = useState('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [seatsToAdd, setSeatsToAdd] = useState<Record<string, number>>({});
  const [eventToDelete, setEventToDelete] = useState<EventItem | null>(null);

  const debouncedSearch = useDebounce(listSearch.trim(), 250);

  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, listCategory]);

  const { data, isLoading, error } = useQuery({
    queryKey: ['events', 'admin-page', currentPage, debouncedSearch, listCategory],
    queryFn: () =>
      fetchEventsPage(
        {
          ...(debouncedSearch ? { name: debouncedSearch } : {}),
          ...(listCategory !== 'ALL' ? { category: listCategory } : {}),
        },
        { page: currentPage, limit: ADMIN_EVENTS_PAGE_SIZE },
      ),
  });

  const events = data?.events ?? [];
  const pagination = data?.pagination;

  const addSeatsMutation = useMutation({
    mutationFn: ({ id, seats }: { id: string; seats: number }) => addSeatsApi(id, seats),
    onSuccess: async (updated) => {
      onFeedback(
        'success',
        `Updated capacity for "${updated.name}" (${updated.seatsAvailable} / ${updated.totalSeats} available).`,
      );
      await queryClient.invalidateQueries({ queryKey: ['events'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteEventApi(id),
    onSuccess: async (_res, deletedId) => {
      const deletedName = eventToDelete?.name;
      setEventToDelete(null);
      onDeletedEvent(deletedId);
      onFeedback('success', deletedName ? `Deleted "${deletedName}".` : 'Event deleted.');
      await queryClient.invalidateQueries({ queryKey: ['events'] });
    },
  });

  const handleAddSeats = async (eventId: string): Promise<void> => {
    const seats = seatsToAdd[eventId] ?? 0;
    if (!Number.isInteger(seats) || seats < 1) {
      onFeedback('error', 'Seats to add must be a positive integer.');
      return;
    }
    try {
      await addSeatsMutation.mutateAsync({ id: eventId, seats });
      setSeatsToAdd((prev) => ({ ...prev, [eventId]: 0 }));
    } catch (err) {
      onFeedback('error', err instanceof ApiError ? err.message : 'Failed to add seats');
    }
  };

  const handleConfirmDelete = async (): Promise<void> => {
    if (!eventToDelete) return;
    try {
      await deleteMutation.mutateAsync(eventToDelete.id);
    } catch (err) {
      setEventToDelete(null);
      onFeedback('error', err instanceof ApiError ? err.message : 'Failed to delete event');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-base font-semibold text-foreground">
          Events Details{' '}
          <span className="font-mono text-sm font-normal tabular-nums text-muted-foreground">
            ({pagination?.total ?? events.length})
          </span>
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-64 sm:flex-initial">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              strokeWidth={1.75}
            />
            <Input
              type="search"
              value={listSearch}
              onChange={(e) => setListSearch(e.target.value)}
              placeholder="Search by event name..."
              className="pl-9"
            />
          </div>
          <Select value={listCategory} onValueChange={setListCategory}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Categories</SelectItem>
              {existingCategories.map((cat) => (
                <SelectItem key={cat} value={cat}>
                  {cat}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {isLoading && <AdminEventsSkeleton />}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
        >
          Failed to load events from the backend.
        </div>
      )}

      {!isLoading && !error && events.length === 0 && (
        <Card className="p-8 text-center">
          <p className="text-sm font-medium text-foreground">No events found</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {pagination?.total === 0 && !debouncedSearch && listCategory === 'ALL'
              ? 'Create your first event using the Event Creation tab.'
              : 'Adjust your search or category filter to see more events.'}
          </p>
        </Card>
      )}

      {events.map((event) => (
        <AdminEventRowCard
          key={event.id}
          event={event}
          seatsToAddValue={seatsToAdd[event.id]}
          isAddingSeats={addSeatsMutation.isPending}
          isDeleting={deleteMutation.isPending}
          onSeatsToAddChange={(value) => setSeatsToAdd((prev) => ({ ...prev, [event.id]: value }))}
          onAddSeats={() => void handleAddSeats(event.id)}
          onOpenAnalytics={() => onOpenAnalytics(event.id)}
          onEdit={() => onEditEvent(event)}
          onDelete={() => setEventToDelete(event)}
        />
      ))}

      {pagination && (
        <AdminPaginationFooter
          pagination={pagination}
          label="Events"
          onPageChange={setCurrentPage}
        />
      )}

      <Dialog open={Boolean(eventToDelete)} onOpenChange={(open) => !open && setEventToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Event</DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete{' '}
              <strong className="text-foreground">{eventToDelete?.name}</strong>? This action cannot
              be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEventToDelete(null)}
              disabled={deleteMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => void handleConfirmDelete()}
              disabled={deleteMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMutation.isPending ? 'Deleting...' : 'Confirm Delete'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
