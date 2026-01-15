import { useQuery } from "@tanstack/react-query";
import { create } from 'zustand';
import { useEffect } from 'react';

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

export function useAuth() {
  const { isGuest, setGuestMode } = useGuestStore();
  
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

  // Effective role: if guest mode is active AND not authenticated, treat as guest
  // If authenticated, always use user's actual role
  const effectiveRole = isAuthenticated ? user?.role : (isGuest ? 'guest' : null);

  return {
    user,
    isLoading,
    isAuthenticated,
    isGuest: isGuest && !isAuthenticated, // Only guest if not authenticated
    setGuestMode,
    effectiveRole,
    canManageUsers: user && ['super_admin', 'admin'].includes(user.role),
    canApproveProposals: user && ['super_admin', 'admin', 'approver'].includes(user.role),
    canMakeProposals: user && ['super_admin', 'admin', 'approver', 'contributor'].includes(user.role),
    canMakeSuggestions: user && user.role === 'contributor',
    canViewContent: (isGuest && !isAuthenticated) || (user && ['super_admin', 'admin', 'approver', 'contributor', 'viewer'].includes(user.role)),
    canEditContent: isAuthenticated && user && ['super_admin', 'admin', 'approver'].includes(user.role),
    isSuperAdmin: user && user.role === 'super_admin',
    isAdmin: user && ['super_admin', 'admin'].includes(user.role),
  };
}
