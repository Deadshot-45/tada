import { MapPin, Ticket } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Link, useNavigate } from "react-router-dom";
import {
  formatOnwardsPrice,
  formatShortEventDate,
  getCategoryVisual,
} from "../../lib/eventVisuals";
import type { EventItem } from "../../types/api";
import { ImageWithTicketLoader } from "../ImageWithTicketLoader";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { SpotlightTagBadge } from "./SpotlightTagBadge";

interface EventPosterCardProps {
  event: EventItem;
  index?: number;
}

export function EventPosterCard({ event, index = 0 }: EventPosterCardProps) {
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const visual = getCategoryVisual(event.category);
  const isPast = new Date(event.dateTime) <= new Date();
  const soldOut = event.seatsAvailable <= 0;
  let statusLabel = `${event.seatsAvailable} left`;
  if (isPast) statusLabel = "Ended";
  else if (soldOut) statusLabel = "Sold out";

  return (
    <motion.article
      layout={!shouldReduceMotion}
      initial={shouldReduceMotion ? false : { opacity: 0, y: 20, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        duration: 0.42,
        delay: Math.min(index * 0.05, 0.35),
        ease: [0.22, 1, 0.36, 1],
      }}
      whileHover={shouldReduceMotion ? undefined : { y: -6, scale: 1.015 }}
      whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
      className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xs transition-shadow hover:shadow-xl"
    >
      <Link
        to={`/events/${event.id}`}
        className={`relative flex aspect-[4/5] flex-col justify-between overflow-hidden bg-gradient-to-br ${visual.gradient} p-4 text-white`}
      >
        <ImageWithTicketLoader
          src={event.imageUrl}
          alt={event.name}
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        {event.imageUrl && (
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/45" />
        )}

        <div className="relative flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge className="border-0 bg-black/40 text-[10px] font-semibold text-white backdrop-blur">
              {event.category}
            </Badge>
            {!isPast && !soldOut && (
              <SpotlightTagBadge tag={event.spotlightTag} />
            )}
          </div>
          <span className="rounded-full bg-black/40 px-2 py-0.5 text-[10px] font-medium backdrop-blur">
            {statusLabel}
          </span>
        </div>

        <div className="relative space-y-1.5">
          <p
            className={`text-[10px] font-semibold tracking-widest uppercase ${visual.accentText}`}
          >
            {visual.eyebrow}
          </p>
          <h3 className="font-display line-clamp-2 text-xl leading-snug font-bold">
            {event.name}
          </h3>
        </div>
      </Link>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
            {formatShortEventDate(event.releaseDate || "N/A")}
          </p>
          <Link
            to={`/events/${event.id}`}
            className="line-clamp-1 block font-semibold text-foreground group-hover:text-indigo-600 dark:group-hover:text-indigo-400"
          >
            {event.name}
          </Link>
          <p className="line-clamp-1 flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="h-3 w-3 shrink-0" />
            {event.venue}
          </p>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3">
          <span className="text-xs font-semibold text-foreground">
            {formatOnwardsPrice(event.ticketPrice)}
          </span>
          <Button
            size="sm"
            disabled={isPast || soldOut}
            onClick={() => navigate(`/events/${event.id}/book`)}
            className="h-8 rounded-full px-3.5 text-xs"
          >
            <Ticket className="mr-1 h-3 w-3" />
            {isPast ? "Ended" : soldOut ? "Sold out" : "Book"}
          </Button>
        </div>
      </div>
    </motion.article>
  );
}
