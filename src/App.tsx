import { Routes, Route, Navigate, Outlet, useLocation } from "react-router-dom";
import React from "react";
import AppDashboard from "./layout/AppDashboard";
//import RequireAuth from "./routes/RequireAuth"; // from your login setup

import DashboardHome from "@/pages/DashboardHome";
import ContentLibrary from "@/pages/ContentLibrary";
import Releases from "@/pages/Releases";
// import Contracts from "@/pages/Contracts";
// import Royalties from "@/pages/Royalties";
import Orgs from "@/pages/Orgs";
import Channels from "@/pages/Channels";
import Users from "@/pages/Users";
import YouTubeAssets from "@/pages/YouTubeAssets";
import Login from "@/pages/Login"; // your existing login page
import { ThemeProvider, useTheme } from "@/theme/ThemeProvider";
import { useAuth } from "@/context/AuthProvider";
import MLogoWhite from "@/assets/M_Logo_White.png";
import MLogoBlack from "@/assets/M_Logo_Black.png";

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

export default function App() {
  // Updates the browser tab title based on current route, using side menu names
  function RouteTitle() {
    const location = useLocation();
    const base = "Matter CMS";
    const map: Record<string, string> = {
      "/": "Dashboard",
  "/content": "Content Library",
  "/deliveries": "Deliveries",
  "/deliveries/new": "New Delivery",
  "/deliveries/edit": "Edit Delivery",
  "/upload": "Deliveries",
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
    return null;
  }

  return (
    <ThemeProvider>
      <RouteTitle />
      <Routes>
        {/* Redirect authenticated users away from the login page */}
        <Route
          path="/login"
          element={
            <RedirectIfAuthed>
              <Login />
            </RedirectIfAuthed>
          }
        />

        {/* Protected app routes */}
        <Route element={<RequireAuth />}>
          <Route path="/" element={<AppDashboard />}>
            <Route index element={<DashboardHome />} />
            <Route path="content" element={<ContentLibrary />} />
            <Route path="deliveries" element={<Releases />} />
            <Route path="deliveries/new" element={<Releases />} />
            <Route path="deliveries/edit/:id" element={<Releases />} />
            <Route path="upload" element={<Navigate to="/deliveries" replace />} />
            {/*<Route path="contracts" element={<Contracts />} />
            <Route path="royalties" element={<Royalties />} />*/}
          </Route>
          {/* Admin-only routes */}
          <Route element={<RequireAdmin />}>
            <Route path="/admin" element={<AppDashboard />}>
              <Route path="orgs" element={<Orgs />} />
              <Route path="channels" element={<Channels />} />
              <Route path="users" element={<Users />} />
              <Route path="youtube" element={<YouTubeAssets />} />
            </Route>
          </Route>
        </Route>


        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </ThemeProvider>
  );
}



/*import { useState } from 'react'
import reactLogo from './assets/react.svg'
import viteLogo from '/vite.svg'
import './App.css'

function App() {
  const [count, setCount] = useState(0)

  return (
    <>
      <div>
        <a href="https://vite.dev" target="_blank">
          <img src={viteLogo} className="logo" alt="Vite logo" />
        </a>
        <a href="https://react.dev" target="_blank">
          <img src={reactLogo} className="logo react" alt="React logo" />
        </a>
      </div>
      <h1>Vite + React</h1>
      <div className="card">
        <button onClick={() => setCount((count) => count + 1)}>
          count is {count}
        </button>
        <p>
          Edit <code>src/App.tsx</code> and save to test HMR
        </p>
      </div>
      <p className="read-the-docs">
        Click on the Vite and React logos to learn more
      </p>
    </>
  )
}

export default App*/
