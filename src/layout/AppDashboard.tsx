// src/layout/AppDashboard.tsx
import React from "react";
import MatterLogoWhite from "../assets/Matter_Logo_White.png";
import MLogoWhite from "../assets/M_Logo_White.png";
import { motion } from "framer-motion";
import { NavLink, Outlet, useNavigate, useLocation } from "react-router-dom";
import {
  Library,
  Building2, Files, Users, TvMinimalPlay, Truck,
  HelpCircle,
  LogOut,
  Shield,
  Crown,
  ScrollText
} from "lucide-react";
import { useAuth } from "../context/AuthProvider";

export default function AppDashboard() {
  const [sidebarHover, setSidebarHover] = React.useState(false);
  const [isExpanded, setIsExpanded] = React.useState(false);
  const [navMode, setNavMode] = React.useState<"user" | "admin">(() => {
    const saved = localStorage.getItem("matter_nav_mode");
    return (saved === "admin" || saved === "user") ? saved : "user";
  });

  React.useEffect(() => {
    localStorage.setItem("matter_nav_mode", navMode);
  }, [navMode]);

  const { profile, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isFullWidthPage = location.pathname === '/' || location.pathname === '/content-library' || location.pathname === '/channels' || location.pathname === '/deliveries' || location.pathname.startsWith('/deliveries/') || location.pathname === '/help' || location.pathname === '/licensing';

  const navPrimary = [
    { label: "Content Library", icon: Library, to: "/" },
    { label: "YouTube Deliveries", icon: Truck, to: "/deliveries" },
    { label: "YouTube Channels", icon: TvMinimalPlay, to: "/channels" },
    //{ label: "Contracts & Payees", icon: ScrollText, to: "/contracts" },
    { label: "Help & FAQs", icon: HelpCircle, to: "/help" },
  ];

  const navPremium = [
    { label: "Licensing & Claims", icon: Shield, to: "/licensing" },
  ];

  // Only show licensing if user has permission or is admin
  const canAccessLicensing = profile?.is_admin || profile?.user_permissions?.can_access_licensing;

  const navAdmin = [
    { label: "Organizations", icon: Building2, to: "/admin/orgs" },
    { label: "Channels", icon: TvMinimalPlay, to: "/admin/channels" },
    { label: "Users", icon: Users, to: "/admin/users" },
    { label: "Contracts & Payees", icon: ScrollText, to: "/admin/contracts" },
    { label: "YouTube Assets", icon: Files, to: "/admin/youtube" },
    { label: "Releases", icon: Truck, to: "/admin/releases" },
  ];

  // Slightly wider to match screenshot look and accommodate uppercase tracking
  const sidebarWidth = sidebarHover ? 280 : 80;

  return (
    <div className="flex min-h-screen w-full bg-black text-slate-900 dark:bg-black dark:text-slate-200">
        {/* Sidebar */}
        <motion.aside
          onMouseEnter={() => setSidebarHover(true)}
          onMouseLeave={() => setSidebarHover(false)}
          animate={{ width: sidebarWidth }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
          onUpdate={(latest) => setIsExpanded(Number(latest.width) >= 200)}
          className="group fixed left-0 top-0 z-30 hidden h-screen shrink-0 overflow-hidden bg-black text-zinc-400 md:block"
          style={{ borderRadius: '0px' }}
        >
          <div className="flex h-full flex-col">
            {/* Logo at top */}
            <div className="flex h-24 items-center justify-center">
              {isExpanded ? (
                <motion.img
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  src={MatterLogoWhite}
                  alt="Matter Studios"
                  className="h-6 w-auto object-contain"
                  style={{ maxWidth: 180 }}
                />
              ) : (
                <img
                  src={MLogoWhite}
                  alt="M"
                  className="h-8 w-auto object-contain"
                />
              )}
            </div>
            
            <div className="flex flex-1 flex-col overflow-y-auto px-4 py-4 scrollbar-none">
              
              {/* Optional Toggle for Admin/User View */}
              {profile?.is_admin && (
                <div className="mb-6 border-b border-zinc-800 pb-6">
                   {isExpanded ? (
                     <div className="flex rounded-none bg-zinc-900 p-1">
                        <button
                          onClick={() => setNavMode("user")}
                          className={`flex-1 rounded-sm py-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors ${navMode === 'user' ? 'bg-zinc-800 text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
                        >
                          User
                        </button>
                        <button
                          onClick={() => setNavMode("admin")}
                          className={`flex-1 rounded-sm py-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors ${navMode === 'admin' ? 'bg-zinc-800 text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
                        >
                          Admin
                        </button>
                     </div>
                   ) : (
                     // Collapsed toggle visual hint (just an icon or simple toggle functionality?)
                     // Better to just show a simplified toggler or nothing if collapsed?
                     // Let's make it a simple clickable icon that cycles
                     <button 
                       onClick={() => setNavMode(m => m === 'user' ? 'admin' : 'user')}
                       className="flex w-full justify-center text-zinc-500 hover:text-white"
                       title={`Switch to ${navMode === 'user' ? 'Admin' : 'User'} view`}
                     >
                        <Crown className={`h-5 w-5 ${navMode === 'admin' ? 'text-white' : 'text-zinc-600'}`} strokeWidth={2} />
                     </button>
                   )}
                </div>
              )}

              {/* Navigation Items based on Mode */}
              <div className="space-y-1">
                  {/* Always show Primary items if User mode */}
                  {(!profile?.is_admin || navMode === "user") && (
                     <>
                        {isExpanded && <div className="mb-2 px-4 text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-600">Menu</div>}
                        <NavList items={navPrimary} expanded={isExpanded} />
                        
                        {/* Premium Features Section */}
                        {canAccessLicensing && (
                          <>
                            {isExpanded && <div className="mt-6 mb-2 pt-2 px-4 text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-600">Premium Features</div>}
                            <NavList items={navPremium} expanded={isExpanded} />
                          </>
                        )}
                     </>
                  )}

                  {/* Show Admin items if Admin mode */}
                  {(profile?.is_admin && navMode === "admin") && (
                    <>
                        {isExpanded && <div className="mb-2 px-4 text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-600">Admin</div>}
                        <NavList items={navAdmin} expanded={isExpanded} />
                    </>
                  )}
              </div>

              {/* Bottom Actions Section */}
              <div className="mt-auto pt-8">
                 {/* Theme Toggle styled as list item */}
                 {/* <button
                    onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                    className={`group/nav flex w-full items-center rounded-none transition-colors hover:text-white ${isExpanded ? "gap-4 px-4 py-3" : "justify-center py-3"}`}
                 >
                    {theme === "dark" ? <Sun className="h-5 w-5 shrink-0" strokeWidth={2} /> : <Moon className="h-5 w-5 shrink-0" strokeWidth={2} />}
                    {isExpanded && (
                      <motion.span
                        initial={{ opacity: 0, x: -6 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="text-xs font-bold uppercase tracking-widest"
                      >
                        {theme === "dark" ? "Light Mode" : "Dark Mode"}
                      </motion.span>
                    )}
                 </button> */}

                 {/* Separator before profile */}
                 <div className="my-6 border-t border-zinc-900"></div>

                 {/* Profile Block */}
                 {isExpanded ? (
                   <div className="px-4">
                      {/* User Info */}
                      <div className="flex items-center gap-4 mb-6">
                        <div className="flex h-10 w-10 items-center justify-center bg-white text-black font-bold text-xl rounded-none">
                          {profile?.name?.charAt(0).toUpperCase() ?? "U"}
                        </div>
                        <div className="overflow-hidden">
                           <div className="text-sm font-bold uppercase tracking-wider text-white truncate">
                             {profile?.name ?? "User"}
                           </div>
                           {(profile?.is_admin) && (
                             <div className="text-[10px] font-bold uppercase tracking-widest text-orange-500">
                               Admin
                             </div>
                           )}
                        </div>
                      </div>
                      
                      {/* Sign Out Button */}
                      <button
                        onClick={async () => { await logout(); navigate('/login', { replace: true }); }}
                        className="flex w-full items-center gap-4 text-xs font-bold uppercase tracking-widest text-zinc-500 transition-colors hover:text-white"
                      >
                        <LogOut className="h-5 w-5 shrink-0" strokeWidth={2} />
                        <span>Sign Out</span>
                      </button>
                   </div>
                 ) : (
                    // Collapsed Profile View
                    <div className="flex flex-col items-center gap-6">
                        <div className="flex h-8 w-8 items-center justify-center bg-white text-black font-bold text-lg rounded-none">
                          {profile?.name?.charAt(0).toUpperCase() ?? "U"}
                        </div>
                        <button
                          onClick={async () => { await logout(); navigate('/login', { replace: true }); }}
                          className="text-zinc-500 hover:text-white"
                          title="Sign Out"
                        >
                          <LogOut className="h-5 w-5" strokeWidth={2} />
                        </button>
                    </div>
                 )}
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
            <div className={isFullWidthPage ? "" : "p-6"}>
              <Outlet />
            </div>
            
            {/* Footer */}
            <footer className="bg-black border-t border-zinc-900 px-6 py-8 text-center">
              <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">
                © 2026 Matter Collective LLC
              </p>
            </footer>
          </div>
        </motion.main>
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
            "group/nav flex items-center rounded-none transition-colors",
            expanded ? "gap-4 px-4 py-3" : "justify-center py-3",
            isActive 
              ? "text-white" 
              : "text-zinc-500 hover:text-zinc-300",
          ].join(" ")
        }
      >
        <Icon className="h-5 w-5 shrink-0" strokeWidth={2} />
        {expanded && (
          <motion.span 
            initial={{ opacity: 0, x: -6 }} 
            animate={{ opacity: 1, x: 0 }} 
            className="text-xs font-bold uppercase tracking-widest"
          >
            {item.label}
          </motion.span>
        )}
      </NavLink>
    </li>
  );
}

