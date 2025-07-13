import { Switch, Route } from "wouter";
import { useEffect } from "react";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/useAuth";
import { useScrollDirection } from "@/hooks/useScrollDirection";
import Header from "@/components/layout/header";
import Home from "@/pages/home";
import Agenda from "@/pages/agenda";
import Speakers from "@/pages/speakers";
import SpeakerDetail from "@/pages/speaker-detail";
import SpeakerManagement from "@/pages/speaker-management";
import Notifications from "@/pages/proposals";
import Admin from "@/pages/admin";
import ColorManagement from "@/pages/color-management";
import NotFound from "@/pages/not-found";
import Join from "@/pages/join";
import Landing from "@/pages/landing";

function Router() {
  const { isAuthenticated, isLoading } = useAuth();

  return (
    <Switch>
      <Route path="/join" component={Join} />
      {isLoading || !isAuthenticated ? (
        <Route path="/" component={Landing} />
      ) : (
        <>
          <Route path="/" component={Home} />
          <Route path="/agenda" component={Agenda} />
          <Route path="/speakers" component={Speakers} />
          <Route path="/speakers/:speakerId" component={SpeakerDetail} />
          <Route path="/notifications" component={Notifications} />
          <Route path="/admin" component={Admin} />
          <Route path="/admin/colors" component={ColorManagement} />
          <Route path="/admin/speakers" component={SpeakerManagement} />
        </>
      )}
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
