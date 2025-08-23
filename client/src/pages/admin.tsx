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
import { Shield, Users, Trash2, UserPlus, Mail, Palette, MousePointer2, Plus, Edit, GripVertical, Globe } from "lucide-react";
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

interface SummitButton {
  id: number;
  label: string;
  url: string;
  position: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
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



export default function Admin() {
  const { toast } = useToast();
  const { user, isAuthenticated, canManageUsers, isLoading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<'users' | 'buttons'>('users');
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [createUserDialogOpen, setCreateUserDialogOpen] = useState(false);
  const [inviteRole, setInviteRole] = useState('viewer');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserRole, setNewUserRole] = useState('viewer');
  const [generatedInviteLink, setGeneratedInviteLink] = useState<string | null>(null);
  
  // Summit Button states
  const [buttonDialogOpen, setButtonDialogOpen] = useState(false);
  const [editingButton, setEditingButton] = useState<SummitButton | null>(null);
  const [buttonLabel, setButtonLabel] = useState('');
  const [buttonUrl, setButtonUrl] = useState('');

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



  // Update user role mutation
  const updateRoleMutation = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: string }) => {
      return await apiRequest(`/api/users/${userId}/role`, {
        method: 'PUT',
        body: JSON.stringify({ role }),
      });
    },
    onSuccess: () => {
      // Force complete cache refresh with multiple strategies
      queryClient.removeQueries({ queryKey: ['/api/users'] });
      queryClient.invalidateQueries({ queryKey: ['/api/users'] });
      
      // Trigger immediate refetch
      setTimeout(() => {
        queryClient.refetchQueries({ queryKey: ['/api/users'] });
      }, 100);
      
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
      // Force complete cache refresh with multiple strategies  
      queryClient.removeQueries({ queryKey: ['/api/users'] });
      queryClient.invalidateQueries({ queryKey: ['/api/users'] });
      
      // Trigger immediate refetch
      setTimeout(() => {
        queryClient.refetchQueries({ queryKey: ['/api/users'] });
      }, 100);
      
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
      // Force complete cache refresh with multiple strategies
      queryClient.removeQueries({ queryKey: ['/api/users'] });
      queryClient.invalidateQueries({ queryKey: ['/api/users'] });
      
      // Trigger immediate refetch
      setTimeout(() => {
        queryClient.refetchQueries({ queryKey: ['/api/users'] });
      }, 100);
      
      setCreateUserDialogOpen(false);
      setNewUserEmail('');
      setNewUserRole('viewer');
      toast({
        title: "Success",
        description: "User created successfully. They will be automatically activated on first sign-in.",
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
            Manage users and system settings for the Tangoo Sync Summit
          </p>
        </div>

        {/* Quick Actions */}
        <div className="flex space-x-1 mb-8">
          <Link href="/admin/colors">
            <Button
              variant="outline"
              className="flex items-center gap-2 hover:bg-purple-50 hover:border-purple-300"
            >
              <Palette className="h-4 w-4" />
              Session Colors
            </Button>
          </Link>
          <Link href="/admin/public-views">
            <Button
              variant="outline"
              className="flex items-center gap-2 hover:bg-blue-50 hover:border-blue-300"
            >
              <Globe className="h-4 w-4" />
              Public Views
            </Button>
          </Link>
        </div>

        {/* Tab Navigation */}
        <div className="flex space-x-1 mb-8">
          <Button
            variant={activeTab === 'users' ? 'default' : 'outline'}
            onClick={() => setActiveTab('users')}
            className="flex items-center gap-2"
          >
            <Users className="h-4 w-4" />
            User Management
          </Button>
          <Button
            variant={activeTab === 'buttons' ? 'default' : 'outline'}
            onClick={() => setActiveTab('buttons')}
            className="flex items-center gap-2"
          >
            <MousePointer2 className="h-4 w-4" />
            Summit Buttons
          </Button>
        </div>

        {/* Tab Content */}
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
                            Create a new user account with a specific role. They will be automatically activated when they first sign in with their email.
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

        {/* Summit Buttons Tab */}
        {activeTab === 'buttons' && (
          <SummitButtonsManagement />
        )}
      </div>
    </div>
  );
}

// Summit Buttons Management Component
function SummitButtonsManagement() {
  const { toast } = useToast();
  const [buttonDialogOpen, setButtonDialogOpen] = useState(false);
  const [editingButton, setEditingButton] = useState<SummitButton | null>(null);
  const [buttonLabel, setButtonLabel] = useState('');
  const [buttonUrl, setButtonUrl] = useState('');

  // Fetch summit buttons
  const { data: buttons = [], isLoading: buttonsLoading } = useQuery<SummitButton[]>({
    queryKey: ['/api/summit-buttons'],
  });

  // Create button mutation
  const createButtonMutation = useMutation({
    mutationFn: async (buttonData: { label: string; url: string }) => {
      return await apiRequest('/api/summit-buttons', {
        method: 'POST',
        body: JSON.stringify(buttonData),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/summit-buttons'] });
      handleCloseDialog();
      toast({
        title: "Success",
        description: "Summit button created successfully",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to create summit button",
        variant: "destructive",
      });
    },
  });

  // Update button mutation
  const updateButtonMutation = useMutation({
    mutationFn: async ({ id, buttonData }: { id: number; buttonData: { label: string; url: string } }) => {
      return await apiRequest(`/api/summit-buttons/${id}`, {
        method: 'PUT',
        body: JSON.stringify(buttonData),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/summit-buttons'] });
      handleCloseDialog();
      toast({
        title: "Success",
        description: "Summit button updated successfully",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to update summit button",
        variant: "destructive",
      });
    },
  });

  // Delete button mutation
  const deleteButtonMutation = useMutation({
    mutationFn: async (buttonId: number) => {
      return await apiRequest(`/api/summit-buttons/${buttonId}`, {
        method: 'DELETE',
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/summit-buttons'] });
      toast({
        title: "Success",
        description: "Summit button deleted successfully",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to delete summit button",
        variant: "destructive",
      });
    },
  });

  const handleOpenDialog = (button?: SummitButton) => {
    if (button) {
      setEditingButton(button);
      setButtonLabel(button.label);
      setButtonUrl(button.url);
    } else {
      setEditingButton(null);
      setButtonLabel('');
      setButtonUrl('');
    }
    setButtonDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setButtonDialogOpen(false);
    setEditingButton(null);
    setButtonLabel('');
    setButtonUrl('');
  };

  const handleSubmit = () => {
    if (!buttonLabel.trim() || !buttonUrl.trim()) {
      toast({
        title: "Error",
        description: "Please fill in all fields",
        variant: "destructive",
      });
      return;
    }

    try {
      new URL(buttonUrl);
    } catch {
      toast({
        title: "Error",
        description: "Please enter a valid URL",
        variant: "destructive",
      });
      return;
    }

    const buttonData = { label: buttonLabel.trim(), url: buttonUrl.trim() };

    if (editingButton) {
      updateButtonMutation.mutate({ id: editingButton.id, buttonData });
    } else {
      createButtonMutation.mutate(buttonData);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <MousePointer2 className="h-5 w-5" />
                Summit Buttons Management
              </CardTitle>
              <CardDescription>
                Manage the dynamic buttons displayed on the homepage below the main navigation buttons
              </CardDescription>
            </div>
            <Button onClick={() => handleOpenDialog()} className="flex items-center gap-2">
              <Plus className="h-4 w-4" />
              Add Button
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {buttonsLoading ? (
            <div className="text-center py-8">Loading buttons...</div>
          ) : buttons.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No summit buttons configured. Add your first button to get started.
            </div>
          ) : (
            <div className="space-y-4">
              {buttons.map((button) => (
                <div key={button.id} className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="font-semibold">{button.label}</h3>
                      <Badge variant="outline">Position {button.position}</Badge>
                    </div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">{button.url}</p>
                    <p className="text-xs text-gray-500">
                      Created {new Date(button.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenDialog(button)}
                      className="flex items-center gap-2"
                    >
                      <Edit className="h-4 w-4" />
                      Edit
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="destructive" size="sm" disabled={deleteButtonMutation.isPending}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete Button</AlertDialogTitle>
                          <AlertDialogDescription>
                            Are you sure you want to delete the "{button.label}" button? This action cannot be undone.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => deleteButtonMutation.mutate(button.id)}
                            className="bg-red-600 hover:bg-red-700"
                          >
                            Delete Button
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Button Dialog */}
      <Dialog open={buttonDialogOpen} onOpenChange={setButtonDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingButton ? 'Edit Summit Button' : 'Add Summit Button'}</DialogTitle>
            <DialogDescription>
              {editingButton 
                ? 'Update the button label and URL.'
                : 'Create a new button that will appear on the homepage below the main navigation buttons.'
              }
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="button-label">Button Label</Label>
              <Input
                id="button-label"
                placeholder="e.g., View Speaker Profiles"
                value={buttonLabel}
                onChange={(e) => setButtonLabel(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="button-url">Button URL</Label>
              <Input
                id="button-url"
                placeholder="e.g., https://example.com/speakers"
                value={buttonUrl}
                onChange={(e) => setButtonUrl(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={handleCloseDialog}>
              Cancel
            </Button>
            <Button 
              onClick={handleSubmit}
              disabled={createButtonMutation.isPending || updateButtonMutation.isPending}
            >
              {createButtonMutation.isPending || updateButtonMutation.isPending 
                ? 'Saving...' 
                : editingButton ? 'Update Button' : 'Create Button'
              }
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}