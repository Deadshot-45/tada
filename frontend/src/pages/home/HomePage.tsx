import { useEffect, useMemo, useState } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { fetchEventsPage, fetchFeaturedEvents } from "../../api/events";
import { LazyRenderSection } from "../../components/LazyRenderSection";
import { EventCardSkeleton } from "./EventCardSkeleton";
import { EventFiltersBar } from "../../components/events/EventFiltersBar";
import { EventPosterCard } from "../../components/events/EventPosterCard";
import { SpotlightHero } from "../../components/events/SpotlightHero";
import { Input } from "../../components/ui/input";
import { useAuth } from "../../context/AuthContext";
import { useUserLocation } from "../../context/LocationContext";
import { useDebounce } from "../../hooks/useDebounce";
import { useIntersectionObserver } from "../../hooks/useIntersectionObserver";
import { filterEventsByCity } from "../../lib/location";
import type { EventItem, EventSearchFilters } from "../../types/api";

const QUICK_CATEGORIES = [
  "MOVIE",
  "CONCERT",
  "TECH",
  "SPORTS",
  "THEATRE",
  "CONFERENCE",
];

export function HomePage() {
  const { user } = useAuth();
  const { location } = useUserLocation();
  const navigate = useNavigate();

  const selectedCity = location?.filterByCity ? location.city.trim() : "";

  const [heroIndex, setHeroIndex] = useState(0);
  const [searchText, setSearchText] = useState("");
  const debouncedSearchText = useDebounce(searchText, 300);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [underFifty, setUnderFifty] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const activeFilters = useMemo<EventSearchFilters>(() => {
    const next: EventSearchFilters = {};
    if (debouncedSearchText.trim()) next.name = debouncedSearchText.trim();
    if (selectedCategory) next.category = selectedCategory;
    if (selectedDate) next.startDate = selectedDate.toLocaleDateString("en-CA");
    if (underFifty) next.maxPrice = "50";
    if (selectedCity) next.venue = selectedCity;
    return next;
  }, [debouncedSearchText, selectedCategory, selectedDate, underFifty, selectedCity]);

  const { data: featuredEvents = [], isLoading: isSpotlightLoading } = useQuery({
    queryKey: ["events", "spotlight", selectedCity],
    queryFn: () =>
      selectedCity ? fetchFeaturedEvents(5, selectedCity) : fetchFeaturedEvents(5),
  });

  const {
    data: paginatedEvents,
    isLoading,
    error,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useInfiniteQuery({
    queryKey: ["events", "paginated", activeFilters],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      fetchEventsPage(activeFilters, { page: pageParam, limit: 15 }),
    getNextPageParam: (lastPage) =>
      lastPage.pagination.hasMore ? lastPage.pagination.page + 1 : undefined,
  });

  const events = useMemo(() => {
    const raw = paginatedEvents?.pages.flatMap((page) => page.events) ?? [];
    return selectedCity ? filterEventsByCity(raw, selectedCity) : raw;
  }, [paginatedEvents, selectedCity]);
  const totalEvents =
    paginatedEvents?.pages[0]?.pagination.total ?? events.length;

  const { ref: loadMoreRef, isIntersecting: isLoadMoreVisible } =
    useIntersectionObserver<HTMLDivElement>({
      rootMargin: "200px 0px",
      triggerOnce: false,
      enabled: Boolean(hasNextPage) && !isFetchingNextPage,
    });

  useEffect(() => {
    if (isLoadMoreVisible && hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [isLoadMoreVisible, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const spotlightEvents = useMemo(
    () => featuredEvents.filter((ev) => ev.seatsAvailable > 0),
    [featuredEvents],
  );

  const categories = useMemo(() => {
    const fromEvents = spotlightEvents.map((ev) => ev.category.toUpperCase());
    return Array.from(new Set([...QUICK_CATEGORIES, ...fromEvents]));
  }, [spotlightEvents]);

  function handleBookClick(event: EventItem): void {
    if (!user) {
      navigate("/login");
      return;
    }
    navigate(`/events/${event.id}/book`);
  }

  function resetFilters(): void {
    setSearchText("");
    setSelectedCategory("");
    setSelectedDate(undefined);
    setUnderFifty(false);
  }

  const hasActiveFilters = Boolean(
    searchText || selectedCategory || selectedDate || underFifty,
  );

  return (
    <div className="space-y-12 pb-16">
      <SpotlightHero
        isLoading={isSpotlightLoading}
        events={spotlightEvents}
        activeIndex={heroIndex}
        onSelectIndex={setHeroIndex}
        onBook={handleBookClick}
      />

      <section className="mx-auto w-full max-w-[1600px] space-y-6 px-4 sm:px-6 lg:px-10 xl:max-w-none xl:px-12">

        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">
            All events
          </h2>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search events by name..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="rounded-full pl-9"
            />
          </div>
        </div>
        <EventFiltersBar
          categories={categories}
          selectedCategory={selectedCategory}
          selectedDate={selectedDate}
          underFifty={underFifty}
          filtersOpen={filtersOpen}
          hasActiveFilters={hasActiveFilters}
          onFiltersOpenChange={setFiltersOpen}
          onSelectCategory={setSelectedCategory}
          onSelectDate={setSelectedDate}
          onToggleUnderFifty={() => setUnderFifty((prev) => !prev)}
          onReset={resetFilters}
        />
        {isLoading && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <EventCardSkeleton key={n} />
            ))}
          </div>
        )}
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
          >
            Failed to load events. Please refresh and try again.
          </div>
        )}
        {!isLoading && !error && events.length === 0 && (
          <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
            {selectedCity
              ? `No events available in ${selectedCity}.`
              : "No events match your selected filters."}{" "}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="font-medium text-foreground underline underline-offset-4"
              >
                Reset filters
              </button>
            )}
          </div>
        )}
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
          {events.map((event, idx) => (
            <LazyRenderSection
              key={event.id}
              eager={idx < 10}
              minHeightClass="min-h-[320px]"
            >
              <EventPosterCard event={event} index={idx} />
            </LazyRenderSection>
          ))}
        </div>

        {(hasNextPage || isFetchingNextPage) && (
          <div
            ref={loadMoreRef}
            aria-label="Loading more events"
            className="flex items-center justify-center py-6 text-xs font-medium text-muted-foreground"
          >
            {isFetchingNextPage
              ? "Loading more events..."
              : `Showing ${events.length} of ${totalEvents} events`}
          </div>
        )}
      </section>
    </div>
  );
}
