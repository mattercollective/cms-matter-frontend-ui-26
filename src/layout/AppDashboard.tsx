// src/layout/AppDashboard.tsx
import React from "react";
import MatterLogoBlack from "../assets/Matter_Logo_Black.png";
import MatterLogoWhite from "../assets/Matter_Logo_White.png";
import { motion } from "framer-motion";
import { NavLink, Outlet } from "react-router-dom";
import {
  LayoutDashboard, Library, Upload, FileText, BadgeDollarSign,
  Building2, Files, ChevronDown, UserCircle2, Users, TvMinimalPlay
} from "lucide-react";
import { Sun, Moon } from "lucide-react";
import { useTheme } from "../theme/ThemeProvider"; // <-- Add this import

export default function AppDashboard() {
  const [sidebarHover, setSidebarHover] = React.useState(false);
  const [isExpanded, setIsExpanded] = React.useState(false);

  // Use the global theme context
  const { theme, setTheme } = useTheme();

  const navPrimary = [
    { label: "Dashboard", icon: LayoutDashboard, to: "/" },
    { label: "Content Library", icon: Library, to: "/content" },
    { label: "Upload Asset", icon: Upload, to: "/upload" },
    { label: "Contracts", icon: FileText, to: "/contracts" },
    { label: "Royalties", icon: BadgeDollarSign, to: "/royalties" },
  ];

  const navAdmin = [
    { label: "Organizations", icon: Building2, to: "/admin/orgs" },
    { label: "Channels", icon: TvMinimalPlay, to: "/admin/channels" },
    { label: "Users", icon: Users, to: "/admin/users" },
    { label: "YouTube Assets", icon: Files, to: "/admin/youtube" },
  ];

  const sidebarWidth = sidebarHover ? 240 : 48;

  return (
    <div className="min-h-screen w-full bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-200">
      {/* Top bar */}
      <header className="sticky top-0 z-30 h-14 border-b border-slate-200 bg-white/80 backdrop-blur dark:border-slate-800 dark:bg-slate-950/80">
        <div className="mx-auto flex h-full max-w-[2500px] items-center justify-between px-4">
          <div className="flex items-center">
            <img
              src={theme === "dark" ? MatterLogoWhite : MatterLogoBlack}
              alt="Matter Studios Logo"
              className="h-8 w-auto object-contain"
              style={{ maxWidth: 120 }}
            />
          </div>
        </div>
      </header>

      {/* Body */}
      <div className="mx-auto flex max-w-[2500px] gap-6 px-2 py-4 md:px-4">
        {/* Sidebar */}
        <motion.aside
          onMouseEnter={() => setSidebarHover(true)}
          onMouseLeave={() => setSidebarHover(false)}
          animate={{ width: sidebarWidth }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
          onUpdate={(latest) => setIsExpanded(Number(latest.width) >= 240)}
          className="group sticky top-16 hidden h-[calc(100vh-6rem)] shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-white/60 py-2 shadow-2xl md:block dark:border-slate-800 dark:bg-slate-900/60"
        >
          <div className="flex h-full flex-col">
            <NavSection items={navPrimary} expanded={isExpanded} />
            <div className="mt-2 border-t border-slate-200 pt-2 dark:border-slate-800">
              <NavLabel expanded={isExpanded}>Admin</NavLabel>
              <NavList items={navAdmin} expanded={isExpanded} />
            </div>

            {/* Footer (unchanged except labels gated by isExpanded) */}
            <div className="mt-auto space-y-2 pt-2">
              {/* Theme toggle button (mirrors user item layout) */}
              <button
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 ring-1 ring-slate-200 hover:bg-slate-100 dark:ring-slate-800 dark:hover:bg-slate-800/60"
                aria-label="Toggle dark mode"
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-full">
                  {theme === "dark" ? (
                    <Sun className="h-5 w-5 text-yellow-400" />
                  ) : (
                    <Moon className="h-5 w-5 text-slate-500" />
                  )}
                </div>
                {isExpanded && (
                  <motion.div
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="flex w-full items-center justify-between text-left"
                  >
                    <div className="flex items-center gap-1">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-200">
                        {theme === "dark" ? "Light" : "Dark"} mode
                      </div>
                    </div>
                  </motion.div>
                )}
              </button>
              
              <button className="flex w-full items-center gap-2 rounded-xl px-3 py-2 ring-1 ring-slate-200 hover:bg-slate-100 dark:ring-slate-800 dark:hover:bg-slate-800/60">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200 dark:bg-slate-800">
                  <UserCircle2 className="h-5 w-5 text-slate-500 dark:text-slate-200" />
                </div>
                {isExpanded && (
                  <motion.div
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="flex w-full items-center justify-between text-left"
                  >
                    <div>
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-200">John Doe</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Admin</div>
                    </div>
                    <ChevronDown className="h-4 w-4 text-slate-400 dark:text-slate-400" />
                  </motion.div>
                )}
              </button>
            </div>
            {/* ... keep your footer code ... */}
          </div>
        </motion.aside>

        {/* Main content = child routes */}
        <main className="flex-1">
          <div className="grid gap-4 md:gap-6">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

function NavSection({ items, expanded }: { items: any[]; expanded: boolean }) {
  return <NavList items={items} expanded={expanded} />;
}

function NavLabel({ children, expanded }: { children: React.ReactNode; expanded: boolean }) {
  return (
    <div className="px-2 pb-2 pt-1 text-[10px] uppercase tracking-wider text-slate-500">
      {expanded ? <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>{children}</motion.div> : <span className="sr-only">{children}</span>}
    </div>
  );
}

function NavList({ items, expanded }: { items: any[]; expanded: boolean }) {
  return (
    <ul className="space-y-1">
      {items.map((item) => <NavItem key={item.label} item={item} expanded={expanded} />)}
    </ul>
  );
}

function NavItem({ item, expanded }: { item: any; expanded: boolean }) {
  const Icon = item.icon;
  return (
    <li>
      <NavLink
        to={item.to}
        title={!expanded ? item.label : undefined}
        className={({ isActive }) =>
          [
            "group/nav flex items-center rounded-xl px-3 py-3 ring-1 ring-transparent",
            isActive ? "bg-slate-300/80 ring-slate-300 dark:bg-slate-800/80 dark:ring-slate-800" : "hover:bg-slate-200/60 hover:ring-slate-200 dark:hover:bg-slate-600/60 dark:hover:ring-slate-600",
          ].join(" ")
        }
      >
        <Icon className="h-5 w-5 shrink-0" />
        {expanded && (
          <motion.span initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} className="ml-3 text-sm">
            {item.label}
          </motion.span>
        )}
      </NavLink>
    </li>
  );
}

