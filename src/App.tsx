import { Routes, Route, Navigate, Outlet } from "react-router-dom";
import { useState, useEffect } from 'react';
import AppDashboard from "./layout/AppDashboard";
//import RequireAuth from "./routes/RequireAuth"; // from your login setup

import DashboardHome from "@/pages/DashboardHome";
import ContentLibrary from "@/pages/ContentLibrary";
import UploadAsset from "@/pages/UploadAsset";
import Contracts from "@/pages/Contracts";
import Royalties from "@/pages/Royalties";
import Orgs from "@/pages/Orgs";
import Channels from "@/pages/Channels";
import Users from "@/pages/Users";
import YouTubeAssets from "@/pages/YouTubeAssets";
import Login from "@/pages/Login"; // your existing login page
import { ThemeProvider } from "@/theme/ThemeProvider";
import { authMe } from "@/api/api";

const PrivateRoutes = () => {
  // Replace with your actual authentication logic (e.g., checking a token in local storage, context, or Redux)
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        // Simulate an asynchronous API call to check authentication
        const response = await authMe();
        setIsAuthenticated(response.ok);
      } catch (error) {
        console.error('Authentication check failed:', error);
        setIsAuthenticated(false);
      } finally {
        setIsLoading(false);
      }
    };

    checkAuth();
  }, []);

  if (isLoading) {
    return <div>Loading...</div>; // Render a loading indicator
  }

  return isAuthenticated ? <Outlet /> : <Navigate to="/login" replace />;
};

export default function App() {
  return (
    <ThemeProvider>
      <Routes>
        {/* Keep your existing /login route untouched */}
        <Route path="/login" element={<Login />} />

        {/* Protect everything under /app with your auth guard */}
        <Route element={<PrivateRoutes />}>
          <Route path="/" element={<AppDashboard />}>
            <Route index element={<DashboardHome />} />
            <Route path="content" element={<ContentLibrary />} />
            <Route path="upload" element={<UploadAsset />} />
            <Route path="contracts" element={<Contracts />} />
            <Route path="royalties" element={<Royalties />} />
          </Route>
          <Route path="/admin" element={<AppDashboard />}>
            <Route path="orgs" element={<Orgs />} />
            <Route path="channels" element={<Channels />} />
            <Route path="users" element={<Users />} />
            <Route path="youtube" element={<YouTubeAssets />} />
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
