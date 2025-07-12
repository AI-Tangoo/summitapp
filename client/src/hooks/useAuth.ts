import { useQuery } from "@tanstack/react-query";

export function useAuth() {
  const { data: user, isLoading } = useQuery({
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
    canMakeProposals: user && ['super_admin', 'admin', 'approver', 'proposer', 'contributor'].includes(user.role),
    canViewContent: user && ['super_admin', 'admin', 'approver', 'proposer', 'contributor', 'viewer'].includes(user.role),
    canEditContent: user && ['super_admin', 'admin', 'approver'].includes(user.role),
    isProposer: user && user.role === 'proposer',
    isSuperAdmin: user && user.role === 'super_admin',
    isAdmin: user && ['super_admin', 'admin'].includes(user.role),
  };
}