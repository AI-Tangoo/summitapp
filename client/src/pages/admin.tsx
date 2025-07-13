import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { useEffect } from "react";
import { Shield, Users, Clock, CheckCircle, XCircle, Trash2, UserPlus, Mail, Palette, Settings } from "lucide-react";
import { Link } from "wouter";

interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  status: string;
  createdAt: string;
}

interface Proposal {
  id: number;
  agendaItemId: number;
  proposalType: string;
  proposedChanges: any;
  description: string;
  status: string;
  proposedBy: string;
  reviewedBy?: string;
  reviewComment?: string;
  createdAt: string;
  reviewedAt?: string;
}

const roleOptions = [
  { value: 'viewer', label: 'Viewer', description: 'Can only view content' },

  { value: 'contributor', label: 'Contributor', description: 'Can make suggestions on agenda items' },
  { value: 'approver', label: 'Approver', description: 'Can approve proposals' },
  { value: 'admin', label: 'Admin', description: 'Can manage content and users' },
  { value: 'super_admin', label: 'Super Admin', description: 'Full system access' }
];

const getRoleBadgeVariant = (role: string) => {
  switch (role) {
    case 'super_admin': return 'destructive';
    case 'admin': return 'destructive';
    case 'approver': return 'default';

    case 'contributor': return 'secondary';
    case 'commenter': return 'secondary';
    case 'viewer': return 'outline';
    default: return 'outline';
  }
};

const getStatusBadgeVariant = (status: string) => {
  switch (status) {
    case 'pending': return 'secondary';
    case 'approved': return 'default';
    case 'rejected': return 'destructive';
    default: return 'outline';
  }
};

export default function Admin() {
  const { toast } = useToast();
  const { user, isAuthenticated, canManageUsers, isLoading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<'users' | 'proposals'>('users');
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [createUserDialogOpen, setCreateUserDialogOpen] = useState(false);
  const [inviteRole, setInviteRole] = useState('viewer');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserRole, setNewUserRole] = useState('viewer');
  const [generatedInviteLink, setGeneratedInviteLink] = useState<string | null>(null);

  // Add safety checks for user data
  if (authLoading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="text-center">Loading...</div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="text-center text-red-600">Please log in to access this page.</div>
      </div>
    );
  }

  // Redirect if not authenticated or authorized
  useEffect(() => {
    if (!authLoading && (!isAuthenticated || !canManageUsers)) {
      toast({
        title: "Unauthorized",
        description: "You are not authorized to access this page. Redirecting...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/";
      }, 1000);
    }
  }, [isAuthenticated, canManageUsers, authLoading, toast]);

  // Fetch users
  const { data: users = [], isLoading: usersLoading } = useQuery<User[]>({
    queryKey: ['/api/users'],
    enabled: !!canManageUsers,
  });

  // Fetch pending proposals
  const { data: proposals = [], isLoading: proposalsLoading } = useQuery<Proposal[]>({
    queryKey: ['/api/proposals/pending'],
    enabled: !!canManageUsers,
  });

  // Update user role mutation
  const updateRoleMutation = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: string }) => {
      return await apiRequest(`/api/users/${userId}/role`, {
        method: 'PUT',
        body: JSON.stringify({ role }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/users'] });
      toast({
        title: "Success",
        description: "User role updated successfully",
      });
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to update user role",
        variant: "destructive",
      });
    },
  });

  // Delete user mutation
  const deleteUserMutation = useMutation({
    mutationFn: async (userId: string) => {
      return await apiRequest(`/api/users/${userId}`, {
        method: 'DELETE',
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/users'] });
      toast({
        title: "Success",
        description: "User deleted successfully",
      });
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to delete user",
        variant: "destructive",
      });
    },
  });

  // Approve proposal mutation
  const approveProposalMutation = useMutation({
    mutationFn: async ({ proposalId, reviewComment }: { proposalId: number; reviewComment?: string }) => {
      return await apiRequest(`/api/proposals/${proposalId}/approve`, {
        method: 'PUT',
        body: JSON.stringify({ reviewComment }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/proposals/pending'] });
      toast({
        title: "Success",
        description: "Proposal approved successfully",
      });
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to approve proposal",
        variant: "destructive",
      });
    },
  });

  // Reject proposal mutation
  const rejectProposalMutation = useMutation({
    mutationFn: async ({ proposalId, reviewComment }: { proposalId: number; reviewComment?: string }) => {
      return await apiRequest(`/api/proposals/${proposalId}/reject`, {
        method: 'PUT',
        body: JSON.stringify({ reviewComment }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/proposals/pending'] });
      toast({
        title: "Success",
        description: "Proposal rejected",
      });
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to reject proposal",
        variant: "destructive",
      });
    },
  });

  // Create invite link mutation
  const createInviteLinkMutation = useMutation({
    mutationFn: async ({ role }: { role: string }) => {
      return await apiRequest('/api/users/create-invite-link', {
        method: 'POST',
        body: JSON.stringify({ role }),
      });
    },
    onSuccess: (data) => {
      setGeneratedInviteLink(data.inviteLink);
      toast({
        title: "Success",
        description: "Invitation link created successfully",
      });
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: error.message || "Failed to create invite link",
        variant: "destructive",
      });
    },
  });

  // Create user directly mutation
  const createUserMutation = useMutation({
    mutationFn: async ({ email, role }: { email: string; role: string }) => {
      return await apiRequest('/api/users/create-direct', {
        method: 'POST',
        body: JSON.stringify({ email, role }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/users'] });
      setCreateUserDialogOpen(false);
      setNewUserEmail('');
      setNewUserRole('viewer');
      toast({
        title: "Success",
        description: "User created successfully. They will be activated when they sign in.",
      });
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: error.message || "Failed to create user",
        variant: "destructive",
      });
    },
  });

  const handleCreateInviteLink = () => {
    createInviteLinkMutation.mutate({ role: inviteRole });
  };

  const handleCreateUser = () => {
    if (!newUserEmail.trim()) {
      toast({
        title: "Error",
        description: "Please enter an email address",
        variant: "destructive",
      });
      return;
    }
    createUserMutation.mutate({ email: newUserEmail.trim(), role: newUserRole });
  };

  const handleCopyInviteLink = async () => {
    if (generatedInviteLink) {
      try {
        await navigator.clipboard.writeText(generatedInviteLink);
        toast({
          title: "Copied!",
          description: "Invitation link copied to clipboard",
        });
      } catch (error) {
        toast({
          title: "Error",
          description: "Failed to copy link to clipboard",
          variant: "destructive",
        });
      }
    }
  };

  const handleCloseInviteDialog = () => {
    setInviteDialogOpen(false);
    setInviteRole('viewer');
    setGeneratedInviteLink(null);
  };

  if (authLoading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  if (!isAuthenticated || !canManageUsers) {
    return <div className="flex items-center justify-center min-h-screen">Redirecting...</div>;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-blue-50 dark:from-gray-900 dark:to-gray-800">
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-2">
            Admin Dashboard
          </h1>
          <p className="text-gray-600 dark:text-gray-300">
            Manage users and review proposals for the Tangoo Sync Summit
          </p>
        </div>

        {/* Tab Navigation */}
        <div className="flex space-x-1 mb-8">
          <Button
            variant={activeTab === 'users' ? 'default' : 'outline'}
            onClick={() => setActiveTab('users')}
            className="flex items-center gap-2"
          >
            <Users className="h-4 w-4" />
            Users
          </Button>
          <Button
            variant={activeTab === 'proposals' ? 'default' : 'outline'}
            onClick={() => setActiveTab('proposals')}
            className="flex items-center gap-2"
          >
            <Clock className="h-4 w-4" />
            Pending Proposals ({proposals.length})
          </Button>
          <Link href="/admin/speakers">
            <Button
              variant="outline"
              className="flex items-center gap-2 hover:bg-orange-50 hover:border-orange-300"
            >
              <Users className="h-4 w-4" />
              Speaker Management
            </Button>
          </Link>
          <Link href="/admin/colors">
            <Button
              variant="outline"
              className="flex items-center gap-2 hover:bg-purple-50 hover:border-purple-300"
            >
              <Palette className="h-4 w-4" />
              Session Colors
            </Button>
          </Link>
        </div>

        {/* Users Tab */}
        {activeTab === 'users' && (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Shield className="h-5 w-5" />
                      User Management
                    </CardTitle>
                    <CardDescription>
                      Manage user roles and permissions
                    </CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Dialog open={createUserDialogOpen} onOpenChange={setCreateUserDialogOpen}>
                      <DialogTrigger asChild>
                        <Button variant="outline" className="flex items-center gap-2">
                          <UserPlus className="h-4 w-4" />
                          Create User
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Create User Directly</DialogTitle>
                          <DialogDescription>
                            Create a new user account with a specific role. They will be activated when they sign in.
                          </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4">
                          <div className="space-y-2">
                            <Label htmlFor="email">Email Address</Label>
                            <Input
                              id="email"
                              type="email"
                              placeholder="user@example.com"
                              value={newUserEmail}
                              onChange={(e) => setNewUserEmail(e.target.value)}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="role">Role</Label>
                            <Select value={newUserRole} onValueChange={setNewUserRole}>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {roleOptions.map((role) => (
                                  <SelectItem key={role.value} value={role.value}>
                                    <div>
                                      <div className="font-medium">{role.label}</div>
                                      <div className="text-xs text-gray-500">{role.description}</div>
                                    </div>
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                        <DialogFooter>
                          <Button
                            variant="outline"
                            onClick={() => setCreateUserDialogOpen(false)}
                          >
                            Cancel
                          </Button>
                          <Button
                            onClick={handleCreateUser}
                            disabled={createUserMutation.isPending || !newUserEmail.trim()}
                          >
                            {createUserMutation.isPending ? "Creating..." : "Create User"}
                          </Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                    
                    <Dialog open={inviteDialogOpen} onOpenChange={setInviteDialogOpen}>
                      <DialogTrigger asChild>
                        <Button className="flex items-center gap-2">
                          <Mail className="h-4 w-4" />
                          Invite Link
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Create Invitation Link</DialogTitle>
                        <DialogDescription>
                          Generate a shareable link to invite new users with a specific role
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4">
                        {!generatedInviteLink ? (
                          <div className="space-y-2">
                            <Label htmlFor="role">Role for new users</Label>
                            <Select value={inviteRole} onValueChange={setInviteRole}>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {roleOptions.map((role) => (
                                  <SelectItem key={role.value} value={role.value}>
                                    <div>
                                      <div className="font-medium">{role.label}</div>
                                      <div className="text-xs text-gray-500">{role.description}</div>
                                    </div>
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            <div className="space-y-2">
                              <Label>Invitation Link</Label>
                              <div className="flex items-center gap-2">
                                <Input
                                  value={generatedInviteLink}
                                  readOnly
                                  className="font-mono text-sm"
                                />
                                <Button
                                  onClick={handleCopyInviteLink}
                                  variant="outline"
                                  size="sm"
                                >
                                  Copy
                                </Button>
                              </div>
                            </div>
                            <div className="text-sm text-gray-600">
                              <p>• Link expires in 7 days</p>
                              <p>• Users will join with <strong>{roleOptions.find(r => r.value === inviteRole)?.label}</strong> role</p>
                              <p>• Share this link directly with new users</p>
                            </div>
                          </div>
                        )}
                      </div>
                      <DialogFooter>
                        <Button
                          variant="outline"
                          onClick={handleCloseInviteDialog}
                          disabled={createInviteLinkMutation.isPending}
                        >
                          {generatedInviteLink ? 'Done' : 'Cancel'}
                        </Button>
                        {!generatedInviteLink && (
                          <Button
                            onClick={handleCreateInviteLink}
                            disabled={createInviteLinkMutation.isPending}
                            className="flex items-center gap-2"
                          >
                            <UserPlus className="h-4 w-4" />
                            {createInviteLinkMutation.isPending ? 'Creating...' : 'Create Link'}
                          </Button>
                        )}
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {usersLoading ? (
                  <div className="text-center py-8">Loading users...</div>
                ) : users.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">No users found</div>
                ) : (
                  <div className="space-y-4">
                    {users.filter(Boolean).map((userItem) => (
                      <div key={userItem.id} className="flex items-center justify-between p-4 border rounded-lg">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="font-semibold">
                              {userItem.firstName || ''} {userItem.lastName || ''}
                            </h3>
                            <Badge variant={getRoleBadgeVariant(userItem.role || 'viewer')}>
                              {roleOptions.find(r => r.value === (userItem.role || 'viewer'))?.label || (userItem.role || 'viewer')}
                            </Badge>
                          </div>
                          <p className="text-sm text-gray-600 dark:text-gray-400">{userItem.email || 'No email'}</p>
                          <p className="text-xs text-gray-500">
                            Joined {userItem.createdAt ? new Date(userItem.createdAt).toLocaleDateString() : 'Unknown'}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <Select
                            value={userItem.role || 'viewer'}
                            onValueChange={(role) => {
                              if (userItem.id !== user?.id) {
                                updateRoleMutation.mutate({ userId: userItem.id, role });
                              }
                            }}
                            disabled={userItem.id === user?.id || updateRoleMutation.isPending}
                          >
                            <SelectTrigger className="w-40">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {roleOptions.map((role) => (
                                <SelectItem key={role.value} value={role.value}>
                                  <div>
                                    <div className="font-medium">{role.label}</div>
                                    <div className="text-xs text-gray-500">{role.description}</div>
                                  </div>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {userItem.id !== user?.id && (
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button variant="destructive" size="sm" disabled={deleteUserMutation.isPending}>
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Delete User</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Are you sure you want to delete {userItem.firstName || ''} {userItem.lastName || ''}? This action cannot be undone.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => deleteUserMutation.mutate(userItem.id)}
                                    className="bg-red-600 hover:bg-red-700"
                                  >
                                    Delete User
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* Proposals Tab */}
        {activeTab === 'proposals' && (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="h-5 w-5" />
                  Pending Proposals
                </CardTitle>
                <CardDescription>
                  Review and approve agenda change proposals
                </CardDescription>
              </CardHeader>
              <CardContent>
                {proposalsLoading ? (
                  <div className="text-center py-8">Loading proposals...</div>
                ) : proposals.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">No pending proposals</div>
                ) : (
                  <div className="space-y-4">
                    {proposals.map((proposal) => (
                      <div key={proposal.id} className="border rounded-lg p-4">
                        <div className="flex items-start justify-between mb-4">
                          <div className="flex-1">
                            <div className="flex items-center gap-3 mb-2">
                              <h3 className="font-semibold">Proposal #{proposal.id}</h3>
                              <Badge variant={getStatusBadgeVariant(proposal.status)}>
                                {proposal.proposalType}
                              </Badge>
                            </div>
                            <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                              {proposal.description}
                            </p>
                            <p className="text-xs text-gray-500">
                              Submitted {new Date(proposal.createdAt).toLocaleDateString()} by {proposal.proposedBy}
                            </p>
                          </div>
                        </div>
                        
                        {/* Proposed Changes */}
                        <div className="bg-gray-50 dark:bg-gray-800 rounded p-3 mb-4">
                          <h4 className="font-medium mb-2">Proposed Changes:</h4>
                          <pre className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                            {JSON.stringify(proposal.proposedChanges, null, 2)}
                          </pre>
                        </div>

                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            onClick={() => approveProposalMutation.mutate({ proposalId: proposal.id })}
                            disabled={approveProposalMutation.isPending}
                            className="flex items-center gap-2"
                          >
                            <CheckCircle className="h-4 w-4" />
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => rejectProposalMutation.mutate({ proposalId: proposal.id })}
                            disabled={rejectProposalMutation.isPending}
                            className="flex items-center gap-2"
                          >
                            <XCircle className="h-4 w-4" />
                            Reject
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}