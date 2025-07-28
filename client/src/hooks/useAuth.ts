import { useQuery } from "@tanstack/react-query";
import type { User } from "@shared/schema";

export function useAuth() {
  const { data: user, isLoading } = useQuery<User>({
    queryKey: ["/api/auth/user"],
    retry: false,
  });

  return {
    user,
    isLoading,
    isAuthenticated: !!user,
    // Role-based permission helpers
    canManageUsers: user && ['super_admin', 'admin'].includes(user.role),
    canApproveProposals: user && ['super_admin', 'admin', 'approver'].includes(user.role),
    canMakeProposals: user && ['super_admin', 'admin', 'approver', 'contributor'].includes(user.role),
    canMakeSuggestions: user && user.role === 'contributor',
    canViewContent: user && ['super_admin', 'admin', 'approver', 'contributor', 'viewer'].includes(user.role),
    canEditContent: user && ['super_admin', 'admin', 'approver'].includes(user.role),
    isSuperAdmin: user && user.role === 'super_admin',
    isAdmin: user && ['super_admin', 'admin'].includes(user.role),
  };
}