import { useQuery } from "@tanstack/react-query";
import { create } from 'zustand';
import { useEffect, useMemo } from 'react';

interface User {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  profileImageUrl?: string;
  role: string;
}

interface GuestState {
  isGuest: boolean;
  setGuestMode: (isGuest: boolean) => void;
}

const useGuestStore = create<GuestState>((set) => ({
  isGuest: false,
  setGuestMode: (isGuest: boolean) => set({ isGuest }),
}));

// Check if user is accessing from the summit domain (summit.tangoo.ai)
// These users get automatic viewer access without login
function isSummitDomain(): boolean {
  if (typeof window === 'undefined') return false;
  const hostname = window.location.hostname;
  return hostname === 'summit.tangoo.ai';
}

export function useAuth() {
  const { isGuest, setGuestMode } = useGuestStore();
  
  // Check if accessing from summit.tangoo.ai domain - always available regardless of auth state
  const isSummitDomainAccess = useMemo(() => isSummitDomain(), []);
  
  const { data: user, isLoading } = useQuery<User | null>({
    queryKey: ["/api/auth/user"],
    retry: false,
  });

  const isAuthenticated = !!user;

  // Auto-clear guest mode when user is authenticated
  useEffect(() => {
    if (isAuthenticated && isGuest) {
      setGuestMode(false);
    }
  }, [isAuthenticated, isGuest, setGuestMode]);

  // Effective role logic:
  // 1. If authenticated, use user's actual role
  // 2. If from summit.tangoo.ai, treat as viewer (no login needed)
  // 3. Otherwise, null (needs to login)
  // NOTE: Guest mode is DISABLED for non-summit visitors - they must login
  const effectiveRole = isAuthenticated 
    ? user?.role 
    : isSummitDomainAccess 
      ? 'viewer' 
      : null;

  // Summit viewers have viewer-level access without authentication
  // This is true if they're on summit.tangoo.ai AND not authenticated
  const hasSummitViewerAccess = isSummitDomainAccess && !isAuthenticated;

  return {
    user,
    isLoading,
    isAuthenticated,
    // Guest mode is only available for summit viewers (kept for backward compatibility)
    isGuest: false, // Guest mode disabled for all - only summit viewers get auto-access
    // True if on summit.tangoo.ai domain (always available, even during loading)
    isSummitViewer: isSummitDomainAccess,
    // True if summit viewer who hasn't logged in (gets auto viewer access)
    hasSummitViewerAccess,
    setGuestMode: () => {}, // No-op: guest mode is disabled
    effectiveRole,
    canManageUsers: user && ['super_admin', 'admin'].includes(user.role),
    canApproveProposals: user && ['super_admin', 'admin', 'approver'].includes(user.role),
    canMakeProposals: user && ['super_admin', 'admin', 'approver', 'contributor'].includes(user.role),
    canMakeSuggestions: user && user.role === 'contributor',
    // Only summit viewers or authenticated users can view content - NO guest mode
    canViewContent: hasSummitViewerAccess || (user && ['super_admin', 'admin', 'approver', 'contributor', 'viewer'].includes(user.role)),
    canEditContent: isAuthenticated && user && ['super_admin', 'admin', 'approver'].includes(user.role),
    isSuperAdmin: user && user.role === 'super_admin',
    isAdmin: user && ['super_admin', 'admin'].includes(user.role),
  };
}
