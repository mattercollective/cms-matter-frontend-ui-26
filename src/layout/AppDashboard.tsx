// src/layout/AppDashboard.tsx
import React from "react";
import MatterLogoWhite from "../assets/Matter_Logo_White.png";
import MLogoBlack from "../assets/M_Logo_Black.png";
import MLogoWhite from "../assets/M_Logo_White.png";
import { motion } from "framer-motion";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Library,
  Building2, Files, ChevronDown, Users, TvMinimalPlay, Truck, //Shield
} from "lucide-react";
import { Sun, Moon } from "lucide-react";
import { useTheme } from "../theme/ThemeProvider"; // <-- Add this import
import { useAuth } from "../context/AuthProvider";
import { HelpCircle } from "lucide-react";

export default function AppDashboard() {
  const [sidebarHover, setSidebarHover] = React.useState(false);
  const [isExpanded, setIsExpanded] = React.useState(false);

  // Use the global theme context
  const { theme, setTheme } = useTheme();
  const { profile, logout } = useAuth();
  const navigate = useNavigate();
  const [userMenuOpen, setUserMenuOpen] = React.useState(false);
  const userMenuRef = React.useRef<HTMLDivElement | null>(null);
  React.useEffect(() => {
    if (!userMenuOpen) return;
    const onPointer = (e: MouseEvent | PointerEvent) => {
      if (!userMenuRef.current) return;
      if (!userMenuRef.current.contains(e.target as Node)) setUserMenuOpen(false);
    };
    window.addEventListener('mousedown', onPointer);
    window.addEventListener('pointerdown', onPointer);
    return () => {
      window.removeEventListener('mousedown', onPointer);
      window.removeEventListener('pointerdown', onPointer);
    };
  }, [userMenuOpen]);

  // Close user menu if sidebar collapses
  React.useEffect(() => {
    if (!isExpanded && userMenuOpen) setUserMenuOpen(false);
  }, [isExpanded, userMenuOpen]);

  const navPrimary = [
    { label: "Content Library", icon: Library, to: "/" },
    { label: "YouTube Deliveries", icon: Truck, to: "/deliveries" },
    { label: "YouTube Channels", icon: TvMinimalPlay, to: "/channels" },
    //{ label: "Licensing & Claims", icon: Shield, to: "/licensing" },
    { label: "Help & FAQs", icon: HelpCircle, to: "/help" },
    //{ label: "Contracts", icon: FileText, to: "/contracts" },
    //{ label: "Royalties", icon: BadgeDollarSign, to: "/royalties" },
  ];

  const navAdmin = [
    { label: "Organizations", icon: Building2, to: "/admin/orgs" },
    { label: "Channels", icon: TvMinimalPlay, to: "/admin/channels" },
    { label: "Users", icon: Users, to: "/admin/users" },
    { label: "YouTube Assets", icon: Files, to: "/admin/youtube" },
    { label: "Releases", icon: Truck, to: "/admin/releases" },
  ];

  const sidebarWidth = sidebarHover ? 240 : 64;

  return (
    <div className="flex min-h-screen w-full bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-200">
        {/* Sidebar */}
        <motion.aside
          onMouseEnter={() => setSidebarHover(true)}
          onMouseLeave={() => setSidebarHover(false)}
          animate={{ width: sidebarWidth }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
          onUpdate={(latest) => setIsExpanded(Number(latest.width) >= 240)}
          className="group fixed left-0 top-0 z-30 hidden h-screen shrink-0 overflow-hidden border-r border-slate-200 bg-slate-50 md:block dark:border-slate-800 dark:bg-slate-900"
          style={{ borderRadius: '0px' }}
        >
          <div className="flex h-full flex-col">
            {/* Logo at top */}
            <div className="flex h-16 items-center justify-center border-b border-slate-200 dark:border-slate-800">
              {isExpanded ? (
                <motion.img
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  src={theme === "dark" ? MatterLogoWhite : MatterLogoWhite}
                  alt="Matter Studios"
                  className="h-8 w-auto object-contain"
                  style={{ maxWidth: 180, filter: theme === "light" ? "brightness(0) saturate(100%)" : "none" }}
                />
              ) : (
                <img
                  src={theme === "dark" ? MLogoWhite : MLogoBlack}
                  alt="M"
                  className="h-8 w-auto object-contain"
                />
              )}
            </div>
            
            <div className="flex flex-1 flex-col overflow-y-auto py-4" style={{ paddingLeft: isExpanded ? '12px' : '6px', paddingRight: isExpanded ? '12px' : '6px' }}>
            <NavSection items={navPrimary} expanded={isExpanded} />
            {profile?.is_admin && (
              <div className="mt-6 space-y-1 border-t border-slate-300/50 pt-4 dark:border-slate-700/50">
                {/* Admin section label */}
                {isExpanded && (
                  <div className="px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-500">
                    Admin
                  </div>
                )}
                <NavList items={navAdmin} expanded={isExpanded} />
              </div>
            )}

            {/* Footer */}
            <div className="mt-auto space-y-3 border-t border-slate-300/50 pt-4 dark:border-slate-700/50">
              {/* Theme toggle button */}
              <button
                className={[
                  "flex w-full items-center rounded-lg text-slate-700 transition-colors hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800",
                  isExpanded ? "gap-3 px-3 py-2.5" : "justify-center py-2.5"
                ].join(" ")}
                aria-label="Toggle dark mode"
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              >
                <div className="flex h-5 w-5 items-center justify-center">
                  {theme === "dark" ? (
                    <Moon className="h-5 w-5" />
                  ) : (
                    <Sun className="h-5 w-5" />
                  )}
                </div>
                {isExpanded && (
                  <motion.span
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="text-sm font-medium"
                  >
                    {theme === "dark" ? "Dark Mode" : "Light Mode"}
                  </motion.span>
                )}
              </button>
              
              <div ref={userMenuRef} className="relative">
                <button
                  onClick={() => setUserMenuOpen((o) => !o)}
                  className={[
                    "flex w-full items-center rounded-lg bg-slate-200/50 text-slate-800 transition-colors hover:bg-slate-300 dark:bg-slate-800/50 dark:text-slate-100 dark:hover:bg-slate-800",
                    isExpanded ? "gap-3 px-3 py-2.5" : "justify-center py-2.5"
                  ].join(" ")}
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-600">
                    <span className="text-sm font-semibold text-white">
                      {profile?.name?.charAt(0).toUpperCase() ?? "U"}
                    </span>
                  </div>
                  {isExpanded && (
                    <motion.div
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="flex flex-1 items-center justify-between text-left"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">{profile?.name ?? "User"}</div>
                        <div className="truncate text-xs text-slate-500 dark:text-slate-400">{profile?.email ?? ""}</div>
                      </div>
                      <ChevronDown className={`h-4 w-4 text-slate-500 dark:text-slate-400 transition-transform ${userMenuOpen ? 'rotate-180' : ''}`} />
                    </motion.div>
                  )}
                </button>

                {/* Upward-opening dropdown */}
                {userMenuOpen && isExpanded && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    className="absolute bottom-full left-0 right-0 z-20 mb-2 overflow-hidden rounded-lg border border-slate-300 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-800"
                  >
                    <button
                      onClick={async () => { setUserMenuOpen(false); await logout(); navigate('/login', { replace: true }); }}
                      className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
                    >
                      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
                      Logout
                    </button>
                  </motion.div>
                )}
              </div>
            </div>
            </div>
          </div>
        </motion.aside>

        {/* Main content = child routes */}
        <motion.main 
          className="flex-1 overflow-y-auto" 
          animate={{ marginLeft: sidebarWidth }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
        >
          <div className="mx-auto max-w-[2500px]">
            <div className="p-6">
              <Outlet />
            </div>
            
            {/* Footer */}
            <footer className="border-t border-slate-200 px-6 py-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              © 2026 Matter Collective LLC
            </footer>
          </div>
        </motion.main>
    </div>
  );
}

function NavSection({ items, expanded }: { items: any[]; expanded: boolean }) {
  return <NavList items={items} expanded={expanded} />;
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
            "group/nav flex items-center rounded-xl transition-colors",
            expanded ? "gap-3 px-3 py-2.5" : "justify-center py-2.5",
            isActive 
              ? "bg-indigo-600/20 text-indigo-400 dark:bg-indigo-600/20 dark:text-indigo-400" 
              : "text-slate-700 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800",
          ].join(" ")
        }
      >
        <Icon className="h-5 w-5 shrink-0" />
        {expanded && (
          <motion.span 
            initial={{ opacity: 0, x: -6 }} 
            animate={{ opacity: 1, x: 0 }} 
            className="text-sm font-medium"
          >
            {item.label}
          </motion.span>
        )}
      </NavLink>
    </li>
  );
}

