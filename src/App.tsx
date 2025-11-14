import { createBrowserRouter, Navigate, Outlet, useLocation } from "react-router-dom";
import React, { Suspense, lazy } from "react";
import AppDashboard from "./layout/AppDashboard";
import { ThemeProvider, useTheme } from "@/theme/ThemeProvider";
import { AuthProvider, useAuth } from "@/context/AuthProvider";
import MLogoWhite from "@/assets/M_Logo_White.png";
import MLogoBlack from "@/assets/M_Logo_Black.png";

// Dynamic imports for code splitting
const ContentLibrary = lazy(() => import("@/pages/ContentLibrary"));
const Releases = lazy(() => import("@/pages/Releases"));
// const Contracts = lazy(() => import("@/pages/Contracts"));
// const Royalties = lazy(() => import("@/pages/Royalties"));
const Orgs = lazy(() => import("@/pages/Orgs"));
const Channels = lazy(() => import("@/pages/Channels"));
const UserChannels = lazy(() => import("@/pages/UserChannels"));
const Users = lazy(() => import("@/pages/Users"));
const YouTubeAssets = lazy(() => import("@/pages/YouTubeAssets"));
const Login = lazy(() => import("@/pages/Login"));

function RequireAuth() {
  const { isAuthenticated, loading } = useAuth();
  const { theme } = useTheme();
  const logo = theme === "dark" ? MLogoWhite : MLogoBlack;
  if (loading) {
    return (
      <div className="min-h-svh w-full flex items-center justify-center dark:bg-gradient-to-br dark:from-gray-950 dark:via-gray-950 dark:to-indigo-950">
        <div className="flex flex-col items-center gap-4">
                <img src={logo} alt="Loading" className="h-20 w-20 pulse-scale-fast" />
          <span className="sr-only">Loading…</span>
        </div>
      </div>
    );
  }
  return isAuthenticated ? <Outlet /> : <Navigate to="/login" replace />;
}

function RequireAdmin() {
  const { profile, loading } = useAuth();
  const { theme } = useTheme();
  const logo = theme === "dark" ? MLogoWhite : MLogoBlack;
  if (loading) {
    return (
      <div className="min-h-svh w-full flex items-center justify-center dark:bg-gradient-to-br dark:from-gray-950 dark:via-gray-950 dark:to-indigo-950">
        <div className="flex flex-col items-center gap-4">
          <img src={logo} alt="Loading" className="h-20 w-20 pulse-scale-fast" />
          <span className="sr-only">Loading…</span>
        </div>
      </div>
    );
  }
  return profile?.is_admin ? <Outlet /> : <Navigate to="/" replace />;
}

function RedirectIfAuthed({ children }: { children: React.ReactElement }) {
  // Important: do NOT react to transient loading state here, otherwise the Login
  // page unmounts/remounts during a failed login attempt. We only care if the
  // user is already authenticated; otherwise, always render children.
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? <Navigate to="/" replace /> : children;
}

// Root layout with RouteTitle and ThemeProvider
function RootLayout() {
  const location = useLocation();
  const base = "Matter CMS";
  const map: Record<string, string> = {
    "/": "Content Library",
    "/deliveries": "Deliveries",
    "/deliveries/new": "New Delivery",
    "/deliveries/edit": "Edit Delivery",
    "/upload": "Deliveries",
    "/channels": "Channels",
    "/contracts": "Contracts",
    "/royalties": "Royalties",
    "/admin/orgs": "Organizations",
    "/admin/channels": "Channels",
    "/admin/users": "Users",
    "/admin/youtube": "YouTube Assets",
    "/login": "Login",
  };

  React.useEffect(() => {
    const path = decodeURI(location.pathname);
    // Find exact or longest prefix match (for potential nested paths)
    const match = Object.keys(map)
      .filter((k) => path === k || (k !== "/" && path.startsWith(k + "/")))
      .sort((a, b) => b.length - a.length)[0] || path;
    const page = map[match as keyof typeof map] || map[path] || undefined;
    document.title = page ? `${base} — ${page}` : base;
  }, [location.pathname]);

  return (
    <Suspense fallback={
      <div className="min-h-svh w-full flex items-center justify-center dark:bg-gradient-to-br dark:from-gray-950 dark:via-gray-950 dark:to-indigo-950">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
          <span className="text-sm text-slate-600 dark:text-slate-400">Loading...</span>
        </div>
      </div>
    }>
      <Outlet />
    </Suspense>
  );
}

export const router = createBrowserRouter([
  {
    element: (
      <AuthProvider>
        <ThemeProvider>
          <RootLayout />
        </ThemeProvider>
      </AuthProvider>
    ),
    children: [
      {
        path: "/login",
        element: (
          <RedirectIfAuthed>
            <Login />
          </RedirectIfAuthed>
        ),
      },
      {
        element: <RequireAuth />,
        children: [
          {
            path: "/",
            element: <AppDashboard />,
            children: [
              { index: true, element: <ContentLibrary /> },
              { path: "deliveries", element: <Releases /> },
              { path: "deliveries/new", element: <Releases /> },
              { path: "deliveries/edit/:id", element: <Releases /> },
              { path: "upload", element: <Navigate to="/deliveries" replace /> },
              { path: "channels", element: <UserChannels /> },
            ],
          },
          {
            element: <RequireAdmin />,
            children: [
              {
                path: "/admin",
                element: <AppDashboard />,
                children: [
                  { path: "orgs", element: <Orgs /> },
                  { path: "channels", element: <Channels /> },
                  { path: "users", element: <Users /> },
                  { path: "youtube", element: <YouTubeAssets /> },
                ],
              },
            ],
          },
        ],
      },
      {
        path: "*",
        element: <Navigate to="/" replace />,
      },
    ],
  },
]);
