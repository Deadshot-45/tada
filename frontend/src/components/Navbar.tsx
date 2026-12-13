import { useEffect, useState } from 'react';
import { Menu, Moon, Sun, Ticket, X } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Button } from './ui/button';

export function Navbar() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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

  const handleLogout = (): void => {
    setMobileMenuOpen(false);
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
                  {user.name} ({user.role})
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleLogout}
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
                  Signed in as <span className="text-foreground">{user.name}</span> ({user.role})
                </p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleLogout}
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
    </>
  );
}
