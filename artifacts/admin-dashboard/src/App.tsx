import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/lib/auth";
import { ThemeProvider } from "@/components/theme-provider";
import { Layout } from "@/components/layout";

import NotFound from "@/pages/not-found";
import Login from "@/pages/login";
import ChangePassword from "@/pages/change-password";
import Dashboard from "@/pages/dashboard";
import Tgms from "@/pages/tgms";
import Professors from "@/pages/professors";
import Students from "@/pages/students";
import Attendance from "@/pages/attendance";
import Analytics from "@/pages/analytics";
import Reports from "@/pages/reports";
import HistoryPage from "@/pages/history";
import Notifications from "@/pages/notifications";
import ActivityLogs from "@/pages/activity-logs";
import ControlCenter from "@/pages/control-center";

const queryClient = new QueryClient();

function ProtectedRoute({ component: Component, ...rest }: any) {
  const { user, isLoading } = useAuth();
  
  if (isLoading) {
    return <div className="min-h-screen flex items-center justify-center bg-background text-muted-foreground">Loading...</div>;
  }
  
  if (!user) {
    return <Redirect to="/login" />;
  }

  if (user.mustChangePassword && rest.path !== "/change-password") {
    return <Redirect to="/change-password" />;
  }

  return (
    <Layout>
      <Component />
    </Layout>
  );
}

function Router() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <div className="min-h-screen flex items-center justify-center bg-background text-muted-foreground">Loading...</div>;
  }

  return (
    <Switch>
      <Route path="/login">
        {user ? <Redirect to="/dashboard" /> : <Login />}
      </Route>
      <Route path="/change-password">
        {user ? <ChangePassword /> : <Redirect to="/login" />}
      </Route>
      
      <Route path="/dashboard"><ProtectedRoute component={Dashboard} path="/dashboard" /></Route>
      <Route path="/tgms"><ProtectedRoute component={Tgms} path="/tgms" /></Route>
      <Route path="/professors"><ProtectedRoute component={Professors} path="/professors" /></Route>
      <Route path="/students"><ProtectedRoute component={Students} path="/students" /></Route>
      <Route path="/attendance"><ProtectedRoute component={Attendance} path="/attendance" /></Route>
      <Route path="/analytics"><ProtectedRoute component={Analytics} path="/analytics" /></Route>
      <Route path="/reports"><ProtectedRoute component={Reports} path="/reports" /></Route>
      <Route path="/history"><ProtectedRoute component={HistoryPage} path="/history" /></Route>
      <Route path="/notifications"><ProtectedRoute component={Notifications} path="/notifications" /></Route>
      <Route path="/activity-logs"><ProtectedRoute component={ActivityLogs} path="/activity-logs" /></Route>
      <Route path="/control-center"><ProtectedRoute component={ControlCenter} path="/control-center" /></Route>
      
      <Route path="/">
        <Redirect to="/dashboard" />
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ThemeProvider defaultTheme="system" storageKey="tgm-theme">
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <AuthProvider>
              <Router />
            </AuthProvider>
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
