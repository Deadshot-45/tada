
import { Card } from "../../components/ui/card";

interface Props {
    isLoading: boolean;
}

const BookingLoading = ({ isLoading }: Props) => {
  return (
    <div>
      {isLoading && (
        <div
          role="status"
          aria-label="Loading bookings"
          className="grid gap-4 lg:grid-cols-2"
        >
          {[0, 1, 2, 3].map((i) => (
            <Card key={i} className="overflow-hidden shadow-sm">
              <div className="flex items-start justify-between gap-4 border-b border-border p-5">
                <div className="w-full space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="h-5 w-44 animate-pulse rounded bg-muted" />
                    <div className="h-5 w-20 animate-pulse rounded-md bg-muted" />
                  </div>
                  <div className="h-4 w-32 animate-pulse rounded bg-muted" />
                </div>
                <div className="h-5 w-5 shrink-0 animate-pulse rounded bg-muted" />
              </div>
              <div className="space-y-3 p-5">
                <div className="h-4 w-48 animate-pulse rounded bg-muted" />
                <div className="h-4 w-40 animate-pulse rounded bg-muted" />
                <div className="h-4 w-44 animate-pulse rounded bg-muted" />
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                  <div className="h-4 w-36 animate-pulse rounded bg-muted" />
                  <div className="flex gap-2">
                    <div className="h-9 w-32 animate-pulse rounded-lg bg-muted" />
                    <div className="h-9 w-28 animate-pulse rounded-lg bg-muted" />
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default BookingLoading;
