import { useEffect, useState } from 'react';
import { LogOut, MapPin, Menu, Moon, Sun, Ticket, X } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useUserLocation } from '../context/LocationContext';
import { useTheme } from '../context/ThemeContext';
import { formatLocationLabel } from '../lib/location';
import { LocationPickerModal } from './LocationPickerModal';
import { Button } from './ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';

export function Navbar() {
  const { user, logout } = useAuth();
  const { location: userLocation } = useUserLocation();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [locationPickerOpen, setLocationPickerOpen] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileMenuOpen]);

  const openLogoutConfirm = (): void => {
    setMobileMenuOpen(false);
    setLogoutConfirmOpen(true);
  };

  const handleLogout = (): void => {
    setMobileMenuOpen(false);
    setLogoutConfirmOpen(false);
    logout();
    navigate('/login');
  };

  const navLinkClass = (active: boolean): string =>
    `text-sm font-medium transition-colors ${
      active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
    }`;

  const mobileLinkClass = (active: boolean): string =>
    `flex items-center rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
      active
        ? 'bg-muted text-foreground font-semibold'
        : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
    }`;

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm">
        <nav
          aria-label="Primary navigation"
          className="mx-auto flex items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8"
        >
          <div className="flex items-center gap-2.5">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </Button>

            <Link
              to="/"
              className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-foreground"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
                <Ticket className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="font-display text-xl tracking-tight text-foreground">
                Tada
              </span>
            </Link>
          </div>

          <div className="hidden items-center gap-7 md:flex">
            <Link to="/" className={navLinkClass(location.pathname === '/')}>
              Home
            </Link>
            <Link
              to="/events"
              className={navLinkClass(location.pathname === '/events')}
            >
              Browse Events
            </Link>
            <Link
              to={user ? '/bookings' : '/login'}
              className={navLinkClass(location.pathname === '/bookings')}
            >
              My Bookings
            </Link>
            {user?.role === 'ADMIN' && (
              <Link
                to="/admin"
                className={navLinkClass(location.pathname === '/admin')}
              >
                Admin
              </Link>
            )}
          </div>

          <div className="flex items-center gap-2.5 text-sm">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setLocationPickerOpen(true)}
              aria-label="Choose location"
              className="hidden max-w-[190px] items-center gap-1.5 sm:inline-flex"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
              <span className="truncate">{formatLocationLabel(userLocation)}</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setLocationPickerOpen(true)}
              aria-label="Choose location"
              className="sm:hidden"
            >
              <MapPin className="h-4 w-4 text-amber-500" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={toggleTheme}
              aria-label={
                theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
              }
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </Button>

            {user ? (
              <div className="flex items-center gap-2.5">
                <span className="hidden text-xs font-medium text-muted-foreground sm:inline">
                  {user.name}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={openLogoutConfirm}
                  className="hidden sm:inline-flex"
                >
                  Sign out
                </Button>
              </div>
            ) : (
              <div className="hidden items-center gap-2 sm:flex">
                <Button asChild variant="ghost" size="sm">
                  <Link to="/login">Sign in</Link>
                </Button>
                <Button asChild size="sm">
                  <Link to="/register">Register</Link>
                </Button>
              </div>
            )}
          </div>
        </nav>
      </header>

      {/* Mobile Slide-Over Navigation Drawer */}
      <div
        aria-hidden={!mobileMenuOpen}
        className={`fixed inset-0 z-50 md:hidden transition-opacity duration-200 ${
          mobileMenuOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 bg-black/50 backdrop-blur-xs"
        />

        <aside
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          className={`fixed inset-y-0 left-0 flex w-72 max-w-[82vw] flex-col overflow-y-auto overscroll-contain border-r border-border bg-background p-5 shadow-2xl transition-transform duration-200 ease-out ${
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex items-center justify-between border-b border-border pb-4">
            <Link
              to="/"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-foreground"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
                <Ticket className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="font-display text-xl tracking-tight text-foreground">
                Tada
              </span>
            </Link>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Close navigation menu"
              onClick={() => setMobileMenuOpen(false)}
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </Button>
          </div>

          <div className="mt-4 flex flex-1 flex-col gap-1">
            <Link
              to="/"
              onClick={() => setMobileMenuOpen(false)}
              className={mobileLinkClass(location.pathname === '/')}
            >
              Home
            </Link>
            <Link
              to="/events"
              onClick={() => setMobileMenuOpen(false)}
              className={mobileLinkClass(location.pathname === '/events')}
            >
              Browse Events
            </Link>
            <Link
              to={user ? '/bookings' : '/login'}
              onClick={() => setMobileMenuOpen(false)}
              className={mobileLinkClass(location.pathname === '/bookings')}
            >
              My Bookings
            </Link>
            {user?.role === 'ADMIN' && (
              <Link
                to="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className={mobileLinkClass(location.pathname === '/admin')}
              >
                Admin
              </Link>
            )}
          </div>

          <div className="border-t border-border pt-4">
            {user ? (
              <div className="space-y-3">
                <p className="px-1 text-xs font-medium text-muted-foreground">
                  Signed in as <span className="text-foreground">{user.name}</span>
                </p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={openLogoutConfirm}
                  className="w-full"
                >
                  Sign out
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <Button asChild variant="outline" className="w-full">
                  <Link to="/login" onClick={() => setMobileMenuOpen(false)}>
                    Sign in
                  </Link>
                </Button>
                <Button asChild className="w-full">
                  <Link to="/register" onClick={() => setMobileMenuOpen(false)}>
                    Register
                  </Link>
                </Button>
              </div>
            )}
          </div>
        </aside>
      </div>

      <LocationPickerModal
        open={locationPickerOpen}
        onOpenChange={setLocationPickerOpen}
      />

      <Dialog open={logoutConfirmOpen} onOpenChange={setLogoutConfirmOpen}>
        <DialogContent className="max-w-sm overflow-hidden border-border/80 bg-card/95 p-0 shadow-2xl backdrop-blur-xl">
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28, mass: 0.8 }}
            className="relative"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-destructive/12 via-destructive/5 to-transparent"
            />
            <div className="relative px-6 pt-6 pb-5">
              <motion.div
                initial={shouldReduceMotion ? false : { scale: 0.72, rotate: -12 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 420, damping: 20, delay: 0.05 }}
                className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive ring-1 ring-destructive/20 shadow-sm"
              >
                <LogOut className="h-5 w-5" />
              </motion.div>

              <DialogHeader className="space-y-2 text-left">
                <DialogTitle className="text-lg font-bold tracking-tight">
                  Sign out of Tada?
                </DialogTitle>
                <DialogDescription className="text-sm leading-relaxed text-muted-foreground">
                  You will need to sign in again to access your bookings or hold seats.
                </DialogDescription>
              </DialogHeader>

              {user ? (
                <motion.div
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, delay: 0.08 }}
                  className="mt-4 flex items-center gap-3 rounded-xl border border-border/70 bg-muted/40 px-3.5 py-2.5"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                    {(user.name || user.email || 'U').charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {user.name}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {user.email}
                    </p>
                  </div>
                </motion.div>
              ) : null}
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-border/60 bg-muted/30 px-6 py-4 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                onClick={() => setLogoutConfirmOpen(false)}
                className="sm:flex-1"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={handleLogout}
                className="gap-2 shadow-sm sm:flex-1"
              >
                <LogOut className="h-4 w-4" />
                Confirm sign out
              </Button>
            </div>
          </motion.div>
        </DialogContent>
      </Dialog>
    </>
  );
}
