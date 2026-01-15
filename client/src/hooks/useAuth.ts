import { useQuery } from "@tanstack/react-query";
import { create } from 'zustand';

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

  const effectiveRole = isGuest ? 'guest' : (user?.role || null);
  const isAuthenticated = !!user;

  return {
    user,
    isLoading,
    isAuthenticated,
    isGuest,
    setGuestMode,
    effectiveRole,
    canManageUsers: user && ['super_admin', 'admin'].includes(user.role),
    canApproveProposals: user && ['super_admin', 'admin', 'approver'].includes(user.role),
    canMakeProposals: user && ['super_admin', 'admin', 'approver', 'contributor'].includes(user.role),
    canMakeSuggestions: user && user.role === 'contributor',
    canViewContent: isGuest || (user && ['super_admin', 'admin', 'approver', 'contributor', 'viewer'].includes(user.role)),
    canEditContent: !isGuest && user && ['super_admin', 'admin', 'approver'].includes(user.role),
    isSuperAdmin: user && user.role === 'super_admin',
    isAdmin: user && ['super_admin', 'admin'].includes(user.role),
  };
}
