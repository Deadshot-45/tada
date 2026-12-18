export type MainTabParamList = {
  Events: undefined;
  MyBookings: undefined;
  Profile: undefined;
};

export type AppStackParamList = {
  MainTabs: { screen?: keyof MainTabParamList } | undefined;
  EventDetail: { eventId: string; title?: string };
  CinemaHalls: { eventId: string; title?: string };
  EventBooking: {
    eventId: string;
    title?: string;
    initialShowtimeId?: string;
    initialDateKey?: string;
    language?: string;
    hallName?: string;
  };
  Checkout: {
    eventId: string;
    showtimeId: string;
    hallName?: string;
    language?: string;
    dateTime: string;
    seatingMode: 'SEAT_MAP' | 'TIER_ONLY';
    selectedSeatIds?: string[];
    selectedSeatLabels?: string[];
    holdExpiresAt?: string | null;
    tierId?: string;
    tierName?: string;
    tickets?: number;
    unitPrice?: number;
    totalAmount: number;
  };
  BookingDetail: { bookingId: string };
  Login: undefined;
  Register: undefined;
};
