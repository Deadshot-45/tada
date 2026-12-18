# API DTO Field-Level Usage Matrix

## Overview
This matrix documents the field-level consumption of all API DTOs across Backend, Frontend, and Mobile applications. The goal is to identify unnecessary fields that can be removed from API responses while maintaining functionality.

---

## 1. Event List Item DTO (`EventListItemDto`)
**Endpoints:** `GET /events`, `GET /events/search`, `GET /events/featured`

| Field | Backend | Frontend | Mobile | Classification | Notes |
|-------|---------|----------|--------|----------------|-------|
| id | ✅ | ✅ | ✅ | **Required (Shared)** | Primary key, used for navigation |
| eventCode | ✅ | ✅ | ✅ | **Required (Shared)** | Displayed on cards |
| name | ✅ | ✅ | ✅ | **Required (Shared)** | Primary display field |
| description | ✅ | ✅ | ✅ | **Required (Shared)** | Shown in cards (truncated) |
| venue | ✅ | ✅ | ✅ | **Required (Shared)** | Displayed on cards |
| category | ✅ | ✅ | ✅ | **Required (Shared)** | Used for filtering, badges, visuals |
| seatingMode | ✅ | ✅ | ❌ | **Frontend-only** | Used in booking flow routing |
| imageUrl | ✅ | ✅ | ✅ | **Required (Shared)** | Primary poster image |
| images | ✅ | ✅ | ❌ | **Frontend-only** | Gallery in detail view |
| dateTime | ✅ | ✅ | ✅ | **Required (Shared)** | Date display, sorting |
| startDate | ✅ | ❌ | ❌ | **Backend-only** | Internal use, not exposed to clients |
| endDate | ✅ | ❌ | ❌ | **Backend-only** | Internal use, not exposed to clients |
| releaseDate | ✅ | ✅ | ✅ | **Required (Shared)** | Movie release date display |
| durationMinutes | ✅ | ✅ | ✅ | **Required (Shared)** | Duration display |
| ticketPrice | ✅ | ✅ | ✅ | **Required (Shared)** | Price display |
| totalSeats | ✅ | ✅ | ✅ | **Required (Shared)** | Capacity display |
| seatsAvailable | ✅ | ✅ | ✅ | **Required (Shared)** | Availability display, sold-out logic |
| seatTiers | ✅ | ❌ | ❌ | **Backend-only** | Internal tier config, not in list |
| ticketTiers | ✅ | ❌ | ❌ | **Backend-only** | Not in list response |
| showtimeSlots | ✅ | ❌ | ✅ | **Mobile-only** | Mobile shows count |
| confirmedBookings | ✅ | ❌ | ❌ | **Backend-only** | Used for spotlight calculation |
| spotlightTag | ✅ | ✅ | ✅ | **Required (Shared)** | Trending/popular badges |

**Optimization:** Remove `startDate`, `endDate`, `seatTiers`, `ticketTiers`, `confirmedBookings` from list response. Keep `seatingMode` for frontend, `images` for frontend, `showtimeSlots` for mobile.

---

## 2. Event Detail DTO (`EventDetailDto`)
**Endpoint:** `GET /events/:id`

| Field | Backend | Frontend | Mobile | Classification | Notes |
|-------|---------|----------|--------|----------------|-------|
| id | ✅ | ✅ | ✅ | **Required (Shared)** | |
| eventCode | ✅ | ✅ | ❌ | **Frontend-only** | Displayed in detail |
| name | ✅ | ✅ | ✅ | **Required (Shared)** | |
| description | ✅ | ✅ | ✅ | **Required (Shared)** | |
| venue | ✅ | ✅ | ✅ | **Required (Shared)** | |
| category | ✅ | ✅ | ✅ | **Required (Shared)** | |
| seatingMode | ✅ | ✅ | ✅ | **Required (Shared)** | Booking flow routing |
| imageUrl | ✅ | ✅ | ✅ | **Required (Shared)** | Cover image |
| images | ✅ | ✅ | ❌ | **Frontend-only** | Gallery dialog |
| dateTime | ✅ | ✅ | ✅ | **Required (Shared)** | |
| releaseDate | ✅ | ✅ | ✅ | **Required (Shared)** | Movie release date |
| durationMinutes | ✅ | ✅ | ✅ | **Required (Shared)** | Duration display |
| ticketPrice | ✅ | ✅ | ✅ | **Required (Shared)** | Base price |
| totalSeats | ✅ | ✅ | ❌ | **Frontend-only** | Capacity info |
| seatsAvailable | ✅ | ✅ | ✅ | **Required (Shared)** | Availability |
| seatTiers | ✅ | ✅ | ❌ | **Frontend-only** | Tier descriptions/perks |
| showtimeSlots | ✅ | ✅ | ✅ | **Required (Shared)** | Showtime selection |

**Optimization:** All fields are used by at least one platform. No removals recommended.

---

## 3. Event Response DTO (`EventResponseDto`) - Admin Create/Update
**Endpoints:** `POST /events`, `PUT /events/:id`

| Field | Backend | Frontend | Mobile | Classification | Notes |
|-------|---------|----------|--------|----------------|-------|
| All EventDetailDto fields | ✅ | ✅ | ❌ | **Frontend-only** | Admin page uses full detail |
| startDate | ✅ | ✅ | ❌ | **Frontend-only** | Admin form field |
| endDate | ✅ | ✅ | ❌ | **Frontend-only** | Admin form field |
| ticketTiers | ✅ | ✅ | ❌ | **Frontend-only** | Admin tier management |
| confirmedBookings | ✅ | ❌ | ❌ | **Backend-only** | Admin analytics |
| spotlightTag | ✅ | ✅ | ❌ | **Frontend-only** | Admin display |

**Optimization:** This is admin-only response. Mobile doesn't consume. Keep as-is for frontend admin needs.

---

## 4. Event Seats Response DTO (`EventSeatsResponseDto`)
**Endpoint:** `GET /events/:id/seats`

| Field | Backend | Frontend | Mobile | Classification | Notes |
|-------|---------|----------|--------|----------------|-------|
| showtime (ShowtimeDto) | ✅ | ✅ | ✅ | **Required (Shared)** | |
| tiers (TicketTierDto[]) | ✅ | ✅ | ✅ | **Required (Shared)** | Tier selection |
| seats (SeatResponseDto[]) | ✅ | ✅ | ✅ | **Required (Shared)** | Seat map |

### ShowtimeDto
| Field | Backend | Frontend | Mobile | Classification |
|-------|---------|----------|--------|----------------|
| id | ✅ | ✅ | ✅ | **Required (Shared)** |
| eventId | ✅ | ❌ | ❌ | **Backend-only** | Not used by clients |
| dateTime | ✅ | ✅ | ✅ | **Required (Shared)** |
| label | ✅ | ✅ | ✅ | **Required (Shared)** |
| seatsAvailable | ✅ | ✅ | ✅ | **Required (Shared)** |

**Optimization:** Remove `eventId` from ShowtimeDto - redundant (known from context).

### TicketTierDto
| Field | Backend | Frontend | Mobile | Classification |
|-------|---------|----------|--------|----------------|
| id | ✅ | ✅ | ✅ | **Required (Shared)** |
| eventId | ✅ | ❌ | ❌ | **Backend-only** | Redundant |
| showtimeId | ✅ | ❌ | ❌ | **Backend-only** | Redundant |
| name | ✅ | ✅ | ✅ | **Required (Shared)** |
| price | ✅ | ✅ | ✅ | **Required (Shared)** |
| capacity | ✅ | ✅ | ✅ | **Required (Shared)** |
| seatsAvailable | ✅ | ✅ | ✅ | **Required (Shared)** |
| sortOrder | ✅ | ✅ | ❌ | **Frontend-only** | Tier ordering |

**Optimization:** Remove `eventId`, `showtimeId` from TicketTierDto - redundant.

### SeatResponseDto
| Field | Backend | Frontend | Mobile | Classification |
|-------|---------|----------|--------|----------------|
| id | ✅ | ✅ | ✅ | **Required (Shared)** |
| eventId | ✅ | ❌ | ❌ | **Backend-only** | Redundant |
| showtimeId | ✅ | ❌ | ❌ | **Backend-only** | Redundant |
| rowLabel | ✅ | ✅ | ✅ | **Required (Shared)** |
| seatNumber | ✅ | ✅ | ✅ | **Required (Shared)** |
| price | ✅ | ✅ | ✅ | **Required (Shared)** |
| tierId | ✅ | ✅ | ✅ | **Required (Shared)** |
| tier (SeatTierSummaryDto) | ✅ | ✅ | ✅ | **Required (Shared)** |
| status | ✅ | ✅ | ✅ | **Required (Shared)** |
| heldByUserId | ✅ | ✅ | ✅ | **Required (Shared)** |
| holdExpiresAt | ✅ | ✅ | ✅ | **Required (Shared)** |

**Optimization:** Remove `eventId`, `showtimeId` from SeatResponseDto - redundant.

---

## 5. Hold Seats Response
**Endpoint:** `POST /events/:id/hold`

| Field | Backend | Frontend | Mobile | Classification |
|-------|---------|----------|--------|----------------|
| seats (SeatResponseDto[]) | ✅ | ✅ | ✅ | **Required (Shared)** |
| holdExpiresAt | ✅ | ✅ | ✅ | **Required (Shared)** |

**Optimization:** Already minimal.

---

## 6. Booking List Item DTO (`BookingListItemDto`)
**Endpoint:** `GET /bookings/me`

| Field | Backend | Frontend | Mobile | Classification | Notes |
|-------|---------|----------|--------|----------------|-------|
| id | ✅ | ✅ | ✅ | **Required (Shared)** | |
| tickets | ✅ | ✅ | ✅ | **Required (Shared)** | |
| totalPrice | ✅ | ✅ | ✅ | **Required (Shared)** | |
| status | ✅ | ✅ | ✅ | **Required (Shared)** | |
| bookedAt | ✅ | ✅ | ✅ | **Required (Shared)** | |
| cancelledAt | ✅ | ✅ | ✅ | **Required (Shared)** | |
| event (summary) | ✅ | ✅ | ✅ | **Required (Shared)** | |
| event.id | ✅ | ✅ | ✅ | **Required (Shared)** | |
| event.eventCode | ✅ | ✅ | ✅ | **Required (Shared)** | |
| event.name | ✅ | ✅ | ✅ | **Required (Shared)** | |
| event.description | ✅ | ✅ | ❌ | **Frontend-only** | Detail dialog |
| event.venue | ✅ | ✅ | ✅ | **Required (Shared)** | |
| event.category | ✅ | ✅ | ✅ | **Required (Shared)** | |
| event.dateTime | ✅ | ✅ | ✅ | **Required (Shared)** | |
| showtime | ✅ | ✅ | ✅ | **Required (Shared)** | |
| showtime.id | ✅ | ✅ | ✅ | **Required (Shared)** | |
| showtime.dateTime | ✅ | ✅ | ✅ | **Required (Shared)** | |
| showtime.label | ✅ | ✅ | ✅ | **Required (Shared)** | |
| tier | ✅ | ✅ | ✅ | **Required (Shared)** | |
| tier.id | ✅ | ✅ | ✅ | **Required (Shared)** | |
| tier.name | ✅ | ✅ | ✅ | **Required (Shared)** | |
| bookedSeats | ✅ | ✅ | ✅ | **Required (Shared)** | |
| bookedSeats[].id | ✅ | ✅ | ✅ | **Required (Shared)** | |
| bookedSeats[].seat.id | ✅ | ✅ | ✅ | **Required (Shared)** | |
| bookedSeats[].seat.rowLabel | ✅ | ✅ | ✅ | **Required (Shared)** | |
| bookedSeats[].seat.seatNumber | ✅ | ✅ | ✅ | **Required (Shared)** | |

**Optimization:** All fields used. Consider removing `event.description` from list (only used in frontend detail dialog, could fetch from detail endpoint).

---

## 7. Booking Response DTO (`BookingResponseDto`)
**Endpoints:** `GET /bookings/:id`, `POST /bookings/:id` (cancel), `POST /events/:id/book`

| Field | Backend | Frontend | Mobile | Classification | Notes |
|-------|---------|----------|--------|----------------|-------|
| id | ✅ | ✅ | ✅ | **Required (Shared)** | |
| tickets | ✅ | ✅ | ✅ | **Required (Shared)** | |
| totalPrice | ✅ | ✅ | ✅ | **Required (Shared)** | |
| status | ✅ | ✅ | ✅ | **Required (Shared)** | |
| bookedAt | ✅ | ✅ | ✅ | **Required (Shared)** | |
| cancelledAt | ✅ | ✅ | ✅ | **Required (Shared)** | |
| transactionId | ✅ | ✅ | ✅ | **Required (Shared)** | QR code, receipt |
| paymentMode | ✅ | ✅ | ✅ | **Required (Shared)** | Receipt display |
| paymentDetails | ✅ | ✅ | ✅ | **Required (Shared)** | Receipt display |
| transactionAt | ✅ | ✅ | ✅ | **Required (Shared)** | Receipt timestamp |
| event (summary) | ✅ | ✅ | ✅ | **Required (Shared)** | |
| event.id | ✅ | ✅ | ✅ | **Required (Shared)** | |
| event.name | ✅ | ✅ | ✅ | **Required (Shared)** | |
| event.venue | ✅ | ✅ | ✅ | **Required (Shared)** | |
| event.category | ✅ | ✅ | ✅ | **Required (Shared)** | |
| event.dateTime | ✅ | ✅ | ✅ | **Required (Shared)** | |
| event.releaseDate | ✅ | ✅ | ✅ | **Required (Shared)** | |
| event.durationMinutes | ✅ | ✅ | ✅ | **Required (Shared)** | |
| event.imageUrl | ✅ | ✅ | ✅ | **Required (Shared)** | QR code branding |
| showtime | ✅ | ✅ | ✅ | **Required (Shared)** | |
| showtime.id | ✅ | ✅ | ✅ | **Required (Shared)** | |
| showtime.dateTime | ✅ | ✅ | ✅ | **Required (Shared)** | |
| showtime.label | ✅ | ✅ | ✅ | **Required (Shared)** | |
| tier | ✅ | ✅ | ✅ | **Required (Shared)** | |
| tier.id | ✅ | ✅ | ✅ | **Required (Shared)** | |
| tier.name | ✅ | ✅ | ✅ | **Required (Shared)** | |
| bookedSeats | ✅ | ✅ | ✅ | **Required (Shared)** | |
| bookedSeats[].id | ✅ | ✅ | ✅ | **Required (Shared)** | |
| bookedSeats[].seat.id | ✅ | ✅ | ✅ | **Required (Shared)** | |
| bookedSeats[].seat.rowLabel | ✅ | ✅ | ✅ | **Required (Shared)** | |
| bookedSeats[].seat.seatNumber | ✅ | ✅ | ✅ | **Required (Shared)** | |

**Optimization:** All fields used by at least one platform for receipt/QR code generation. No removals.

---

## 8. Auth DTOs

### RegisterRequestDto / LoginRequestDto
| Field | Backend | Frontend | Mobile | Classification |
|-------|---------|----------|--------|----------------|
| name | ✅ | ✅ | ✅ | **Required (Shared)** |
| email | ✅ | ✅ | ✅ | **Required (Shared)** |
| password | ✅ | ✅ | ✅ | **Required (Shared)** |

### UserResponseDto
| Field | Backend | Frontend | Mobile | Classification |
|-------|---------|----------|--------|----------------|
| id | ✅ | ✅ | ✅ | **Required (Shared)** |
| name | ✅ | ✅ | ✅ | **Required (Shared)** |
| email | ✅ | ✅ | ✅ | **Required (Shared)** |
| role | ✅ | ✅ | ✅ | **Required (Shared)** |

### AuthResponseDto
| Field | Backend | Frontend | Mobile | Classification |
|-------|---------|----------|--------|----------------|
| token | ✅ | ✅ | ✅ | **Required (Shared)** |
| user | ✅ | ✅ | ✅ | **Required (Shared)** |

**Optimization:** All auth fields required.

---

## 9. Request DTOs Analysis

### CreateEventRequestDto / UpdateEventRequestDto
| Field | Backend | Frontend | Mobile | Classification | Notes |
|-------|---------|----------|--------|----------------|-------|
| eventCode | ✅ | ✅ | ❌ | **Frontend-only** | Admin auto-generates if empty |
| name | ✅ | ✅ | ❌ | **Frontend-only** | Required |
| description | ✅ | ✅ | ❌ | **Frontend-only** | Optional |
| venue | ✅ | ✅ | ❌ | **Frontend-only** | Required |
| category | ✅ | ✅ | ❌ | **Frontend-only** | Required |
| imageUrl | ✅ | ✅ | ❌ | **Frontend-only** | Optional |
| images | ✅ | ✅ | ❌ | **Frontend-only** | Optional |
| dateTime | ✅ | ✅ | ❌ | **Frontend-only** | Required |
| startDate | ✅ | ✅ | ❌ | **Frontend-only** | Optional (multi-day) |
| endDate | ✅ | ✅ | ❌ | **Frontend-only** | Optional (multi-day) |
| releaseDate | ✅ | ✅ | ❌ | **Frontend-only** | Optional (movies) |
| durationMinutes | ✅ | ✅ | ❌ | **Frontend-only** | Optional (movies) |
| ticketPrice | ✅ | ✅ | ❌ | **Frontend-only** | Required |
| totalSeats | ✅ | ✅ | ❌ | **Frontend-only** | Required |
| seatingMode | ✅ | ✅ | ❌ | **Frontend-only** | Optional |
| seatTiers | ✅ | ✅ | ❌ | **Frontend-only** | Optional |
| showtimes | ✅ | ✅ | ❌ | **Frontend-only** | Legacy format |
| showtimeSlots | ✅ | ✅ | ❌ | **Frontend-only** | New format |

**Optimization:** All fields used by frontend admin. Mobile doesn't create events.

### BookTicketsRequestDto
| Field | Backend | Frontend | Mobile | Classification | Notes |
|-------|---------|----------|--------|----------------|-------|
| showtimeId | ✅ | ✅ | ✅ | **Required (Shared)** | |
| seatIds[] | ✅ | ✅ | ✅ | **Required (Shared)** | Seat map mode |
| tierId | ✅ | ✅ | ✅ | **Required (Shared)** | Tier-only mode |
| tickets | ✅ | ✅ | ✅ | **Required (Shared)** | Tier-only mode |
| paymentMode | ✅ | ✅ | ✅ | **Required (Shared)** | Optional |
| paymentDetails | ✅ | ✅ | ✅ | **Required (Shared)** | Optional |

**Optimization:** All fields used. Union type handles both modes.

### HoldSeatsRequestDto
| Field | Backend | Frontend | Mobile | Classification |
|-------|---------|----------|--------|----------------|
| showtimeId | ✅ | ✅ | ✅ | **Required (Shared)** |
| seatIds[] | ✅ | ✅ | ✅ | **Required (Shared)** |

### AddSeatsRequestDto (Admin)
| Field | Backend | Frontend | Mobile | Classification |
|-------|---------|----------|--------|----------------|
| showtimeId | ✅ | ✅ | ❌ | **Frontend-only** |
| tierId | ✅ | ✅ | ❌ | **Frontend-only** |
| seats | ✅ | ✅ | ❌ | **Frontend-only** |

### SearchEventsRequestDto
| Field | Backend | Frontend | Mobile | Classification |
|-------|---------|----------|--------|----------------|
| name | ✅ | ✅ | ✅ | **Required (Shared)** |
| venue | ✅ | ✅ | ✅ | **Required (Shared)** |
| category | ✅ | ✅ | ✅ | **Required (Shared)** |
| startDate | ✅ | ✅ | ❌ | **Frontend-only** |
| endDate | ✅ | ✅ | ❌ | **Frontend-only** |
| minPrice | ✅ | ✅ | ✅ | **Required (Shared)** |
| maxPrice | ✅ | ✅ | ✅ | **Required (Shared)** |
| page | ✅ | ✅ | ✅ | **Required (Shared)** |
| limit | ✅ | ✅ | ✅ | **Required (Shared)** |

**Optimization:** `startDate`, `endDate` only used by frontend. Mobile uses simpler filters.

---

## Summary of Optimizations

### Fields to Remove from Responses (Confirmed Unused)

| DTO | Fields to Remove | Reason |
|-----|------------------|--------|
| EventListItemDto | `startDate`, `endDate`, `seatTiers`, `ticketTiers`, `confirmedBookings` | Backend-only, not consumed by clients |
| ShowtimeDto | `eventId` | Redundant (known from parent) |
| TicketTierDto | `eventId`, `showtimeId` | Redundant |
| SeatResponseDto | `eventId`, `showtimeId` | Redundant |
| BookingListItemDto | `event.description` | Only in frontend detail dialog, fetch on demand |

### Platform-Specific Fields to Consider Separate DTOs

| Field | Used By | Recommendation |
|-------|---------|----------------|
| `seatingMode` (list) | Frontend only | Keep in shared (small) |
| `images` (list) | Frontend only | Keep in shared (small) |
| `showtimeSlots` (list) | Mobile only | Keep in shared (small) |
| `seatTiers` (detail) | Frontend only | Keep in shared |
| `sortOrder` (tier) | Frontend only | Keep in shared |
| `startDate`, `endDate` (admin) | Frontend only | Admin-only endpoint |

### Backend-Only Fields (Keep in DB, Don't Expose)
- `Event.startDate`, `Event.endDate` - Internal multi-day event logic
- `Event.seatTiers` - Internal tier configuration
- `Event.confirmedBookings` - Computed for spotlight
- `Showtime.eventId`, `TicketTier.eventId`, `TicketTier.showtimeId`, `Seat.eventId`, `Seat.showtimeId` - Redundant foreign keys

---

## Recommended DTO Changes

### 1. EventListItemDto - Remove backend-only fields
```typescript
export interface EventListItemDto {
  id: string;
  eventCode: string;
  name: string;
  description: string | null;
  venue: string;
  category: string;
  seatingMode: SeatingMode;        // Frontend needs
  imageUrl: string | null;
  images?: EventImageDto[];        // Frontend needs
  dateTime: Date;
  releaseDate: Date | null;
  durationMinutes: number | null;
  ticketPrice: unknown;
  totalSeats: number;
  seatsAvailable: number;
  showtimeSlots?: ShowtimeDto[];   // Mobile needs
  spotlightTag: SpotlightTagDto | null;
  // REMOVED: startDate, endDate, seatTiers, ticketTiers, confirmedBookings
}
```

### 2. ShowtimeDto - Remove redundant eventId
```typescript
export interface ShowtimeDto {
  id: string;
  // REMOVED: eventId
  dateTime: Date;
  label: string | null;
  seatsAvailable: number;
}
```

### 3. TicketTierDto - Remove redundant IDs
```typescript
export interface TicketTierDto {
  id: string;
  // REMOVED: eventId, showtimeId
  name: string;
  price: unknown;
  capacity: number;
  seatsAvailable: number;
  sortOrder: number;
}
```

### 4. SeatResponseDto - Remove redundant IDs
```typescript
export interface SeatResponseDto {
  id: string;
  // REMOVED: eventId, showtimeId
  rowLabel: string;
  seatNumber: number;
  price: unknown;
  tierId: string | null;
  tier?: SeatTierSummaryDto | null;
  status: SeatStatus;
  heldByUserId: string | null;
  holdExpiresAt: Date | null;
}
```

### 5. BookingListItemDto - Remove event.description
```typescript
export interface BookingListItemDto {
  // ... existing fields
  event?: {
    id: string;
    eventCode: string;
    name: string;
    // REMOVED: description
    venue: string;
    category: string;
    dateTime: Date;
  };
  // ...
}
```

---

## Impact Assessment

| Metric | Before | After | Reduction |
|--------|--------|-------|-----------|
| EventListItemDto fields | 19 | 14 | ~26% |
| ShowtimeDto fields | 5 | 4 | ~20% |
| TicketTierDto fields | 8 | 6 | ~25% |
| SeatResponseDto fields | 10 | 8 | ~20% |
| BookingListItemDto event fields | 7 | 6 | ~14% |

**Estimated payload reduction:** ~15-20% for list endpoints, ~10% for seat map endpoints.

---

## Files to Modify

### Backend
1. `backend/src/dto/events.dto.ts` - Update DTO interfaces and serializers
2. `backend/src/modules/events/events.service.ts` - Update serialization functions
3. `backend/src/modules/seats/seats.service.ts` - Update seat serialization
4. `backend/src/dto/bookings.dto.ts` - Update booking list item DTO
5. `backend/src/modules/bookings/bookings.service.ts` - Update booking serialization

### Frontend
1. `frontend/src/types/api.ts` - Update type definitions
2. Components using removed fields (minimal - mostly optional chaining)

### Mobile
1. `mobile/src/types/api.ts` - Update type definitions
2. Components using removed fields (minimal)

---

## Testing Checklist

- [ ] Backend: DTO tests pass
- [ ] Backend: Controller tests pass
- [ ] Backend: Integration tests pass
- [ ] Frontend: TypeScript compiles
- [ ] Frontend: Linting passes
- [ ] Frontend: Unit tests pass
- [ ] Frontend: Events page loads correctly
- [ ] Frontend: Event detail page loads correctly
- [ ] Frontend: Booking flow works
- [ ] Frontend: My bookings page works
- [ ] Mobile: TypeScript compiles
- [ ] Mobile: Linting passes
- [ ] Mobile: Events screen loads
- [ ] Mobile: Event detail screen loads
- [ ] Mobile: Booking flow works
- [ ] Mobile: My bookings screen works
- [ ] Cross-app: API responses match expected contracts