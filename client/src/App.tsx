import { Switch, Route } from "wouter";
import { useEffect } from "react";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/useAuth";
import { useScrollDirection } from "@/hooks/useScrollDirection";
import Header from "@/components/layout/header";
import { ProtectedRoute } from "@/components/protected-route";
import Home from "@/pages/home";
import Agenda from "@/pages/agenda";
import Speakers from "@/pages/speakers";
import SpeakerDetail from "@/pages/speaker-detail";

import Notifications from "@/pages/notifications";
import Admin from "@/pages/admin";
import ColorManagement from "@/pages/color-management";
import AdminRatings from "@/pages/admin-ratings";
import NotFound from "@/pages/not-found";
import Join from "@/pages/join";
import Landing from "@/pages/landing";
import AccessDenied from "@/pages/access-denied";

function Router() {
  const { isAuthenticated, isLoading, isSummitViewer } = useAuth();

  return (
    <Switch>
      <Route path="/join" component={Join} />
      <Route path="/access-denied" component={AccessDenied} />
      
      {/* Show landing page ONLY for unauthenticated, non-summit users on root path */}
      {/* Summit viewers go directly to ProtectedRoute which allows them through */}
      {!isSummitViewer && (isLoading || !isAuthenticated) && (
        <Route path="/" component={Landing} />
      )}
      
      {/* Protected routes - available when authenticated */}
      <Route path="/">
        <ProtectedRoute>
          <Home />
        </ProtectedRoute>
      </Route>
      
      <Route path="/agenda">
        <ProtectedRoute>
          <Agenda />
        </ProtectedRoute>
      </Route>
      
      <Route path="/speakers">
        <ProtectedRoute requiredRole="contributor">
          <Speakers />
        </ProtectedRoute>
      </Route>
      
      <Route path="/speakers/:speakerId">
        <ProtectedRoute requiredRole="contributor">
          <SpeakerDetail />
        </ProtectedRoute>
      </Route>
      
      <Route path="/notifications">
        <ProtectedRoute>
          <Notifications />
        </ProtectedRoute>
      </Route>
      
      <Route path="/admin">
        <ProtectedRoute requiredRole="admin">
          <Admin />
        </ProtectedRoute>
      </Route>
      
      <Route path="/admin/colors">
        <ProtectedRoute requiredRole="admin">
          <ColorManagement />
        </ProtectedRoute>
      </Route>
      
      <Route path="/admin/ratings">
        <ProtectedRoute requiredRole="admin">
          <AdminRatings />
        </ProtectedRoute>
      </Route>
      
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  const { isVisible: isHeaderVisible } = useScrollDirection();

  // Update CSS variable for header height based on visibility
  useEffect(() => {
    const headerHeight = isHeaderVisible ? '80px' : '0px'; // Header is ~80px tall
    document.documentElement.style.setProperty('--header-height', headerHeight);
  }, [isHeaderVisible]);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <div className="min-h-screen bg-tangoo-neutral" style={{ paddingTop: 'var(--header-height, 80px)' }}>
          <Header />
          <Router />
          <Toaster />
        </div>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
