import { Moon, Sun, Ticket } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Button } from './ui/button';

export function Navbar() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = (): void => {
    logout();
    navigate('/login');
  };

  const navLinkClass = (active: boolean): string =>
    `text-sm font-medium transition-colors ${
      active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm">
      <nav
        aria-label="Primary navigation"
        className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8"
      >
        <Link to="/" className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-foreground">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Ticket className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="font-display text-xl tracking-tight text-foreground">Tada</span>
        </Link>

        <div className="hidden items-center gap-7 md:flex">
          <Link to="/events" className={navLinkClass(location.pathname === '/events')}>
            Browse Events
          </Link>
          <Link
            to={user ? '/bookings' : '/login'}
            className={navLinkClass(location.pathname === '/bookings')}
          >
            My Bookings
          </Link>
          {user?.role === 'ADMIN' && (
            <Link to="/admin" className={navLinkClass(location.pathname === '/admin')}>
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
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>

          {user ? (
            <div className="flex items-center gap-2.5">
              <span className="hidden text-xs font-medium text-muted-foreground sm:inline">
                {user.name} ({user.role})
              </span>
              <Button type="button" variant="outline" size="sm" onClick={handleLogout}>
                Sign out
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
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
  );
}
