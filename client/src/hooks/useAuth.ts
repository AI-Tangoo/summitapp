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
  
  // Check if accessing from summit.tangoo.ai domain
  const isSummitViewer = useMemo(() => isSummitDomain(), []);
  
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
  // 3. If guest mode active, treat as guest
  // 4. Otherwise, null (needs to login)
  const effectiveRole = isAuthenticated 
    ? user?.role 
    : isSummitViewer 
      ? 'viewer' 
      : (isGuest ? 'guest' : null);

  // Summit viewers have viewer-level access without authentication
  const hasSummitViewerAccess = isSummitViewer && !isAuthenticated;

  return {
    user,
    isLoading,
    isAuthenticated,
    isGuest: isGuest && !isAuthenticated, // Only guest if not authenticated
    isSummitViewer: hasSummitViewerAccess, // True if accessing from summit.tangoo.ai without login
    setGuestMode,
    effectiveRole,
    canManageUsers: user && ['super_admin', 'admin'].includes(user.role),
    canApproveProposals: user && ['super_admin', 'admin', 'approver'].includes(user.role),
    canMakeProposals: user && ['super_admin', 'admin', 'approver', 'contributor'].includes(user.role),
    canMakeSuggestions: user && user.role === 'contributor',
    // Summit viewers get view access like guests/viewers
    canViewContent: hasSummitViewerAccess || (isGuest && !isAuthenticated) || (user && ['super_admin', 'admin', 'approver', 'contributor', 'viewer'].includes(user.role)),
    canEditContent: isAuthenticated && user && ['super_admin', 'admin', 'approver'].includes(user.role),
    isSuperAdmin: user && user.role === 'super_admin',
    isAdmin: user && ['super_admin', 'admin'].includes(user.role),
  };
}
