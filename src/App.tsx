import { createBrowserRouter, Navigate, Outlet, useLocation } from "react-router-dom";
import React, { Suspense, lazy } from "react";
import AppDashboard from "./layout/AppDashboard";
import { ThemeProvider, useTheme } from "@/theme/ThemeProvider";
import { AuthProvider, useAuth } from "@/context/AuthProvider";
import MLogoWhite from "@/assets/M_Logo_White.png";
import MLogoBlack from "@/assets/M_Logo_Black.png";

// Dynamic imports for code splitting
const ContentLibrary = lazy(() => import("@/pages/ContentLibrary"));
const UserReleases = lazy(() => import("@/pages/UserReleases"));
const Wizard = lazy(() => import("@/pages/Wizard"));
const UserReleaseEdit = lazy(() => import("@/pages/UserReleaseEdit"));
const VideoReleaseInfo = lazy(() => import("@/pages/VideoReleaseInfo"));
const Releases = lazy(() => import("@/pages/Releases"));
// const Contracts = lazy(() => import("@/pages/Contracts"));
// const Royalties = lazy(() => import("@/pages/Royalties"));
const Orgs = lazy(() => import("@/pages/Orgs"));
const Channels = lazy(() => import("@/pages/Channels"));
const UserChannels = lazy(() => import("@/pages/UserChannels"));
const Users = lazy(() => import("@/pages/Users"));
const YouTubeAssets = lazy(() => import("@/pages/YouTubeAssets"));
const Contracts = lazy(() => import("@/pages/Contracts"));
const UserContracts = lazy(() => import("@/pages/UserContracts"));
const Login = lazy(() => import("@/pages/Login"));
const Help = lazy(() => import("@/pages/Help"));
const Licensing = lazy(() => import("@/pages/Licensing"));

function RequireAuth() {
  const { isAuthenticated, loading } = useAuth();
  const { theme } = useTheme();
  const logo = theme === "dark" ? MLogoWhite : MLogoBlack;
  if (loading) {
    return (
      <div className="min-h-svh w-full flex items-center justify-center dark:bg-black">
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
      <div className="min-h-svh w-full flex items-center justify-center dark:bg-black">
        <div className="flex flex-col items-center gap-4">
          <img src={logo} alt="Loading" className="h-20 w-20 pulse-scale-fast" />
          <span className="sr-only">Loading…</span>
        </div>
      </div>
    );
  }
  return profile?.is_admin ? <Outlet /> : <Navigate to="/" replace />;
}

function RequireLicensingAccess() {
  const { profile, loading } = useAuth();
  const { theme } = useTheme();
  const logo = theme === "dark" ? MLogoWhite : MLogoBlack;
  if (loading) {
    return (
      <div className="min-h-svh w-full flex items-center justify-center dark:bg-black">
        <div className="flex flex-col items-center gap-4">
          <img src={logo} alt="Loading" className="h-20 w-20 pulse-scale-fast" />
          <span className="sr-only">Loading…</span>
        </div>
      </div>
    );
  }
  const hasAccess = profile?.is_admin || profile?.user_permissions?.can_access_licensing;
  return hasAccess ? <Outlet /> : <Navigate to="/" replace />;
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
    "/deliveries/info": "Delivery Info",
    "/upload": "Deliveries",
    "/channels": "Channels",
    "/licensing": "Licensing & Claims",
    "/contracts": "User Contracts",
    "/royalties": "Royalties",
    "/admin/orgs": "Organizations",
    "/admin/channels": "Channels",
    "/admin/releases": "Releases",
    "/admin/contracts": "Base Contracts",
    "/admin/users": "Users",
    "/admin/youtube": "YouTube Assets",
    "/login": "Login",
    "/help": "Help & FAQs",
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

  const { theme } = useTheme();
  const logo = theme === "dark" ? MLogoWhite : MLogoBlack;

  return (
    <Suspense fallback={
      <div className="min-h-svh w-full flex items-center justify-center dark:bg-black">
        <div className="flex flex-col items-center gap-4">
          <img src={logo} alt="Loading" className="h-20 w-20 pulse-scale-fast" />
          <span className="sr-only">Loading…</span>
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
              { path: "deliveries", element: <UserReleases /> },
              { path: "deliveries/new", element: <Wizard /> },
              { path: "deliveries/edit/:id", element: <UserReleaseEdit /> },
              { path: "deliveries/info/:id", element: <VideoReleaseInfo /> },
              { path: "upload", element: <Navigate to="/deliveries" replace /> },
              { path: "channels", element: <UserChannels /> },
              { path: "contracts", element: <UserContracts /> },
              { path: "help", element: <Help /> },
            ],
          },
          {
            element: <RequireLicensingAccess />,
            children: [
              {
                path: "/",
                element: <AppDashboard />,
                children: [
                  { path: "licensing", element: <Licensing /> },
                ],
              },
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
                  { path: "releases", element: <Releases /> },
                  { path: "contracts", element: <Contracts /> },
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
