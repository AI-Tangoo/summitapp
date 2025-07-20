import { useEffect } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole?: string;
}

export function ProtectedRoute({ children, requiredRole }: ProtectedRouteProps) {
  const { isAuthenticated, isLoading, user } = useAuth();
  const [location] = useLocation();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      // Store the current URL for redirect after login
      const currentPath = window.location.pathname + window.location.search;
      console.log('ProtectedRoute: User not authenticated, current path:', currentPath);
      
      if (currentPath !== "/") {
        // Pass the current URL as returnTo parameter
        const loginUrl = `/api/login?returnTo=${encodeURIComponent(currentPath)}`;
        console.log('ProtectedRoute: Redirecting to login with returnTo:', loginUrl);
        window.location.href = loginUrl;
      } else {
        // For home page, just redirect to login without returnTo
        console.log('ProtectedRoute: Redirecting to login for home page');
        window.location.href = "/api/login";
      }
    }
  }, [isAuthenticated, isLoading, location]);

  // Show loading while checking authentication
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-tangoo-primary mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  // If not authenticated, don't render content (redirect will happen)
  if (!isAuthenticated) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-tangoo-primary mx-auto mb-4"></div>
          <p className="text-gray-600">Redirecting to login...</p>
        </div>
      </div>
    );
  }

  // Check role-based access if required
  if (requiredRole && user) {
    const userRole = (user as any).role;
    const roleHierarchy = ['viewer', 'contributor', 'approver', 'admin', 'super_admin'];
    const requiredRoleIndex = roleHierarchy.indexOf(requiredRole);
    const userRoleIndex = roleHierarchy.indexOf(userRole);

    if (userRoleIndex < requiredRoleIndex) {
      return (
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-gray-900 mb-4">Access Denied</h1>
            <p className="text-gray-600">You don't have permission to access this page.</p>
          </div>
        </div>
      );
    }
  }

  return <>{children}</>;
}