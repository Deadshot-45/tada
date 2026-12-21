import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  CreditCard,
  Download,
  LayoutDashboard,
  List,
  LogOut,
  MapPin,
  Menu,
  Moon,
  PlusCircle,
  ReceiptText,
  Sun,
  Ticket,
  X,
} from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";

export type AdminSection =
  | "dashboard"
  | "create"
  | "events"
  | "venues"
  | "bookings"
  | "transactions"
  | "reports";

const NAV_ITEMS: ReadonlyArray<{
  id: AdminSection;
  label: string;
  description: string;
  icon: typeof LayoutDashboard;
}> = [
  {
    id: "dashboard",
    label: "Overview",
    description: "Platform KPIs, revenue trends, and live capacity",
    icon: LayoutDashboard,
  },
  {
    id: "create",
    label: "Event Creation",
    description: "Create or edit events, venues, and multi-day schedules",
    icon: PlusCircle,
  },
  {
    id: "events",
    label: "Events Details",
    description: "Paginated catalog, sales performance, and showtime analytics",
    icon: List,
  },
  {
    id: "venues",
    label: "Venues",
    description: "Cross-venue revenue, occupancy, and event performance",
    icon: MapPin,
  },
  {
    id: "bookings",
    label: "Bookings",
    description: "Search, filter, and inspect customer ticket bookings",
    icon: ReceiptText,
  },
  {
    id: "transactions",
    label: "Transactions",
    description: "Payment lifecycle, refunds, and transaction records",
    icon: CreditCard,
  },
  {
    id: "reports",
    label: "Reports",
    description: "Download filtered CSV reports for operations and finance",
    icon: Download,
  },
];

const VALID_SECTIONS = new Set<string>(NAV_ITEMS.map((item) => item.id));

interface AdminLayoutProps {
  children: ReactNode;
}

export function AdminLayout({ children }: AdminLayoutProps) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  useEffect(() => {
    if (!mobileSidebarOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === "Escape") setMobileSidebarOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileSidebarOpen]);

  const rawTab = searchParams.get("tab");
  const activeSection: AdminSection =
    rawTab && VALID_SECTIONS.has(rawTab)
      ? (rawTab as AdminSection)
      : "dashboard";

  const currentMeta =
    NAV_ITEMS.find((item) => item.id === activeSection) ?? NAV_ITEMS[0];

  const selectSection = (section: AdminSection): void => {
    setMobileSidebarOpen(false);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("tab", section);
      return next;
    });
  };

  const openLogoutConfirm = (): void => {
    setMobileSidebarOpen(false);
    setLogoutConfirmOpen(true);
  };

  const handleLogout = (): void => {
    setMobileSidebarOpen(false);
    setLogoutConfirmOpen(false);
    logout();
    navigate("/login");
  };

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-border px-5 py-4">
        <Link
          to="/admin?tab=dashboard"
          className="flex items-center gap-2.5 text-foreground"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Ticket className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="leading-tight">
            <p className="font-display text-base font-bold tracking-tight">
              Tada
            </p>
            <p className="font-mono text-[10px] font-medium tracking-widest text-muted-foreground uppercase">
              Admin
            </p>
          </div>
        </Link>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Close admin menu"
          onClick={() => setMobileSidebarOpen(false)}
          className="lg:hidden"
        >
          <X className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
        </Button>
      </div>

      <nav
        aria-label="Admin sections"
        role="tablist"
        className="flex-1 space-y-0.5 overflow-y-auto overscroll-contain p-3"
      >
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeSection === id;
          return (
            <Button
              key={id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => selectSection(id)}
              className={`flex w-full items-center justify-start gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                isActive
                  ? "text-foreground dark:text-white"
                  : "text-muted-foreground hover:bg-primary/10 bg-transparent hover:text-foreground"
              }`}
            >
              <Icon
                className="h-4 w-4 shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>{label}</span>
            </Button>
          );
        })}
      </nav>

      <div className="space-y-3 border-t border-border p-4">
        <Link
          to="/"
          className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ArrowLeft
            className="h-3.5 w-3.5"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          Back to Storefront
        </Link>

        {user && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-foreground">
                {user.name}
              </p>
              <p className="truncate font-mono text-[10px] text-muted-foreground">
                {user.email}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Sign out"
              onClick={openLogoutConfirm}
              className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
            >
              <LogOut
                className="h-4 w-4"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </Button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-[100dvh] bg-background text-foreground">
      <aside className="sticky top-0 hidden h-[100dvh] w-60 shrink-0 border-r border-border bg-card lg:block">
        {sidebarContent}
      </aside>

      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            onClick={() => setMobileSidebarOpen(false)}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Admin navigation"
            className="relative z-10 h-full w-64 max-w-[82vw] border-r border-border bg-card shadow-xl"
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-border bg-background/95 px-4 py-3 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Open admin menu"
              onClick={() => setMobileSidebarOpen(true)}
              className="lg:hidden"
            >
              <Menu className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </Button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold tracking-tight text-foreground sm:text-lg">
                {currentMeta.label}
              </h1>
              <p className="hidden truncate text-xs text-muted-foreground sm:block">
                {currentMeta.description}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {activeSection !== "create" && (
              <Button
                type="button"
                size="sm"
                onClick={() => selectSection("create")}
                className="gap-1.5 active:scale-[0.98]"
              >
                <PlusCircle
                  className="h-4 w-4"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">New Event</span>
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={toggleTheme}
              aria-label={
                theme === "dark"
                  ? "Switch to light mode"
                  : "Switch to dark mode"
              }
            >
              {theme === "dark" ? (
                <Sun
                  className="h-4 w-4"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              ) : (
                <Moon
                  className="h-4 w-4"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              )}
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>

      <Dialog open={logoutConfirmOpen} onOpenChange={setLogoutConfirmOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader className="space-y-2 text-left">
            <DialogTitle className="flex items-center gap-2 text-lg font-bold tracking-tight">
              <LogOut className="h-5 w-5 text-destructive" aria-hidden="true" />
              Sign out of Tada?
            </DialogTitle>
            <DialogDescription className="text-sm leading-relaxed text-muted-foreground">
              You will need to sign in again to access the admin console.
            </DialogDescription>
          </DialogHeader>
          {user && (
            <div className="rounded-xl border border-border/70 bg-muted/40 px-3.5 py-2.5">
              <p className="truncate text-sm font-medium text-foreground">
                {user.name}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {user.email}
              </p>
            </div>
          )}
          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row">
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
              className="gap-2 sm:flex-1"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Confirm sign out
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
