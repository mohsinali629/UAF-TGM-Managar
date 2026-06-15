import { useAuth } from "@/lib/auth";
import { Link, useLocation } from "wouter";
import { LayoutDashboard, Users, UsersRound, CalendarCheck, FileText, LogOut, Bell, ClipboardList, BarChart3, Settings2, History, GraduationCap, Sun, Moon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const [location] = useLocation();
  const { theme, setTheme } = useTheme();

  const navGroups = [
    {
      label: "Main",
      items: [
        { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
        { href: "/tgms", label: "TGM Groups", icon: UsersRound },
        { href: "/professors", label: "Professors", icon: Users },
        { href: "/students", label: "Students", icon: GraduationCap },
        { href: "/attendance", label: "Attendance", icon: CalendarCheck },
      ],
    },
    {
      label: "Reports & Analytics",
      items: [
        { href: "/analytics", label: "Analytics", icon: BarChart3 },
        { href: "/reports", label: "Reports", icon: FileText },
        { href: "/history", label: "History Records", icon: History },
      ],
    },
    {
      label: "System",
      items: [
        { href: "/notifications", label: "Notifications", icon: Bell },
        { href: "/activity-logs", label: "Activity Logs", icon: ClipboardList },
        { href: "/control-center", label: "Control Center", icon: Settings2 },
      ],
    },
  ];

  const isDark = theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);

  return (
    <div className="min-h-screen flex w-full bg-background">
      {/* Sidebar */}
      <aside className="w-64 border-r border-sidebar-border bg-sidebar text-sidebar-foreground flex flex-col hidden md:flex shrink-0">
        <div className="h-16 flex items-center px-6 border-b border-sidebar-border/50">
          <div className="font-semibold text-lg flex items-center gap-2 text-sidebar-primary-foreground flex-1">
            <div className="w-6 h-6 rounded bg-sidebar-primary flex items-center justify-center text-xs text-primary-foreground">T</div>
            TGM Admin
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent"
            onClick={() => setTheme(isDark ? "light" : "dark")}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </Button>
        </div>

        <div className="px-4 py-4 flex-1 flex flex-col gap-4 overflow-y-auto">
          {navGroups.map((group) => (
            <div key={group.label}>
              <div className="text-xs font-semibold text-sidebar-foreground/40 uppercase tracking-wider mb-1 px-2">{group.label}</div>
              <div className="flex flex-col gap-0.5">
                {group.items.map((item) => {
                  const isActive = location === item.href || (item.href !== "/dashboard" && location.startsWith(item.href));
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors",
                        isActive
                          ? "bg-sidebar-primary text-sidebar-primary-foreground"
                          : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                      )}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="p-4 border-t border-sidebar-border/50">
          <div className="flex items-center gap-3 mb-3 px-2">
            <div className="w-8 h-8 rounded-full bg-sidebar-accent flex items-center justify-center text-xs font-semibold">
              {user?.name?.[0] || "A"}
            </div>
            <div className="flex-1 overflow-hidden">
              <div className="text-sm font-medium truncate">{user?.name}</div>
              <div className="text-xs text-sidebar-foreground/50 truncate">{user?.email}</div>
            </div>
          </div>
          <button
            onClick={logout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-16 flex items-center px-6 border-b border-border bg-card shrink-0 md:hidden">
          <div className="font-semibold text-lg flex items-center gap-2 flex-1">
            <div className="w-6 h-6 rounded bg-primary flex items-center justify-center text-xs text-primary-foreground">T</div>
            TGM Admin
          </div>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setTheme(isDark ? "light" : "dark")}>
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </Button>
        </header>
        <div className="flex-1 overflow-auto bg-background p-6 md:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
