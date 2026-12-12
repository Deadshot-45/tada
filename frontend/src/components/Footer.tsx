import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="border-t border-zinc-800 bg-zinc-950 text-zinc-300">
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-2">
            <p className="font-display text-lg font-bold text-white">Tada Tickets</p>
            <p className="text-xs leading-relaxed text-zinc-400">
              Instant event and showtime ticketing with atomic seat reservations.
            </p>
          </div>

          <div className="space-y-2 text-xs">
            <p className="font-semibold text-white">Explore</p>
            <ul className="space-y-1.5 text-zinc-400">
              <li>
                <Link to="/" className="hover:text-white">
                  Upcoming Events
                </Link>
              </li>
              <li>
                <Link to="/events" className="hover:text-white">
                  Advanced Search
                </Link>
              </li>
              <li>
                <Link to="/bookings" className="hover:text-white">
                  My Bookings
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2 text-xs">
            <p className="font-semibold text-white">Account</p>
            <ul className="space-y-1.5 text-zinc-400">
              <li>
                <Link to="/login" className="hover:text-white">
                  Sign in
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-white">
                  Create account
                </Link>
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 text-xs">
            <p className="font-semibold text-white">Guaranteed Seat Lock</p>
            <p className="mt-1 text-zinc-400">
              Every booking runs inside a PostgreSQL transaction to prevent overbooking.
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-zinc-800 pt-6 text-xs text-zinc-500">
          <span>© {new Date().getFullYear()} Tada Tickets. All rights reserved.</span>
          <div className="flex gap-4">
            <span>Terms &amp; Conditions</span>
            <span>Privacy Policy</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
