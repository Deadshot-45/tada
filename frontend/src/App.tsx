import { lazy, Suspense } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { Footer } from "./components/Footer";
import { Navbar } from "./components/Navbar";
import { AdminLayout } from "./components/admin/AdminLayout";
import { TicketIconLoader, TicketPageLoader } from "./components/TicketLoader";
import { ProtectedRoute, PublicOnlyRoute } from "./components/auth/RouteGuards";
import { AuthProvider } from "./context/AuthContext";
import { LocationProvider } from "./context/LocationContext";
import { ThemeProvider } from "./context/ThemeContext";
import { NotFoundPage } from "./pages/NotFoundPage";

const HomePage = lazy(() =>
  import("./pages/home/HomePage").then((m) => ({ default: m.HomePage })),
);
const EventsPage = lazy(() =>
  import("./pages/events/EventsPage").then((m) => ({ default: m.EventsPage })),
);
const EventDetailPage = lazy(() =>
  import("./pages/events/details/EventDetailPage").then((m) => ({
    default: m.EventDetailPage,
  })),
);
const EventBookingPage = lazy(() =>
  import("./pages/events/id/EventBookingPage").then((m) => ({
    default: m.EventBookingPage,
  })),
);
const CheckoutPage = lazy(() =>
  import("./pages/CheckoutPage").then((m) => ({ default: m.CheckoutPage })),
);
const LoginPage = lazy(() =>
  import("./pages/LoginPage").then((m) => ({ default: m.LoginPage })),
);
const RegisterPage = lazy(() =>
  import("./pages/RegisterPage").then((m) => ({ default: m.RegisterPage })),
);
const MyBookingsPage = lazy(() =>
  import("./pages/bookings/MyBookingsPage").then((m) => ({
    default: m.MyBookingsPage,
  })),
);
const AdminEventsPage = lazy(() =>
  import("./pages/admin/AdminEventsPage").then((m) => ({
    default: m.AdminEventsPage,
  })),
);

function InnerLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-[calc(100vh-61px)] flex-col bg-background text-foreground">
      <div className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col space-y-6 px-4 sm:px-6 lg:px-10 py-6 xl:max-w-none xl:px-12">
        <Suspense
          fallback={<TicketIconLoader className="min-h-[40vh] rounded-2xl" />}
        >
          {children}
        </Suspense>
      </div>
    </main>
  );
}

function AppRoutes() {
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();

  return (
    <ErrorBoundary resetKey={location.pathname}>
      <Suspense fallback={<TicketPageLoader />}>
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="flex min-h-[calc(100vh-61px)] flex-col"
          >
            <Routes location={location}>
              <Route
                path="/"
                element={
                  <main className="min-h-[calc(100vh-61px)] bg-background text-foreground">
                    <HomePage />
                  </main>
                }
              />
              <Route
                path="/events"
                element={
                  <InnerLayout>
                    <EventsPage />
                  </InnerLayout>
                }
              />
              <Route
                path="/events/:id"
                element={
                  <InnerLayout>
                    <EventDetailPage />
                  </InnerLayout>
                }
              />
              <Route
                path="/events/:id/book"
                element={
                  <InnerLayout>
                    <EventBookingPage />
                  </InnerLayout>
                }
              />
              <Route
                path="/events/:id/checkout"
                element={
                  <InnerLayout>
                    <CheckoutPage />
                  </InnerLayout>
                }
              />
              <Route
                path="/login"
                element={
                  <PublicOnlyRoute>
                    <InnerLayout>
                      <LoginPage />
                    </InnerLayout>
                  </PublicOnlyRoute>
                }
              />
              <Route
                path="/register"
                element={
                  <PublicOnlyRoute>
                    <InnerLayout>
                      <RegisterPage />
                    </InnerLayout>
                  </PublicOnlyRoute>
                }
              />
              <Route
                path="/bookings"
                element={
                  <ProtectedRoute>
                    <InnerLayout>
                      <MyBookingsPage />
                    </InnerLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute requiredRole="ADMIN">
                    <AdminLayout>
                      <Suspense
                        fallback={
                          <TicketIconLoader className="min-h-[40vh] rounded-2xl" />
                        }
                      >
                        <AdminEventsPage />
                      </Suspense>
                    </AdminLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="*"
                element={
                  <InnerLayout>
                    <NotFoundPage />
                  </InnerLayout>
                }
              />
            </Routes>
          </motion.div>
        </AnimatePresence>
      </Suspense>
    </ErrorBoundary>
  );
}

function AppShell() {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith("/admin");

  return (
    <>
      {!isAdminRoute && <Navbar />}
      <AppRoutes />
      {!isAdminRoute && <Footer />}
    </>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <LocationProvider>
            <BrowserRouter>
              <AppShell />
            </BrowserRouter>
          </LocationProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
