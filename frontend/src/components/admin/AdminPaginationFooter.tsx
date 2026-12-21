import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { PaginationMeta } from '../../types/api';
import { Button } from '../ui/button';

interface AdminPaginationFooterProps {
  pagination: PaginationMeta;
  label: string;
  onPageChange: (nextPage: number) => void;
}

export function AdminPaginationFooter({
  pagination,
  label,
  onPageChange,
}: AdminPaginationFooterProps) {
  const totalPages = Math.max(1, pagination.totalPages);

  return (
    <nav
      aria-label={`${label} pagination`}
      className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3 text-xs text-muted-foreground"
    >
      <span className="font-mono tabular-nums">
        Page {pagination.page} of {totalPages} ({pagination.total} {label.toLowerCase()})
      </span>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={pagination.page <= 1}
          onClick={() => onPageChange(Math.max(1, pagination.page - 1))}
          className="gap-1"
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          Prev
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!pagination.hasMore && pagination.page >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, pagination.page + 1))}
          className="gap-1"
        >
          Next
          <ChevronRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}
