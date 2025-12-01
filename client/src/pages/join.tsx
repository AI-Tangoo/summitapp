import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, XCircle, UserPlus, Clock } from "lucide-react";

export default function Join() {
  const [, setLocation] = useLocation();
  const [inviteToken, setInviteToken] = useState<string | null>(null);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const token = urlParams.get('token');
    setInviteToken(token);
  }, []);

  const { data: inviteData, isLoading, error } = useQuery({
    queryKey: ['/api/users/validate-invite', inviteToken],
    queryFn: async () => {
      if (!inviteToken) throw new Error('No invite token provided');
      const response = await fetch(`/api/users/validate-invite/${inviteToken}`);
      if (!response.ok) {
        throw new Error('Invalid or expired invite link');
      }
      return response.json();
    },
    enabled: !!inviteToken,
    retry: false,
  });

  const handleJoin = () => {
    // Pass invite token as query parameter to login
    if (inviteToken) {
      window.location.href = `/api/login?invite_token=${inviteToken}`;
    } else {
      window.location.href = '/api/login';
    }
  };

  if (!inviteToken) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto w-12 h-12 bg-red-100 dark:bg-red-900/20 rounded-full flex items-center justify-center mb-4">
              <XCircle className="h-6 w-6 text-red-600 dark:text-red-400" />
            </div>
            <CardTitle className="text-xl">Invalid Invitation</CardTitle>
            <CardDescription>
              No invitation token found in the URL
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <Button 
              onClick={() => setLocation('/')} 
              variant="outline"
              className="w-full"
            >
              Go to Home
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto w-12 h-12 bg-blue-100 dark:bg-blue-900/20 rounded-full flex items-center justify-center mb-4">
              <Clock className="h-6 w-6 text-blue-600 dark:text-blue-400 animate-spin" />
            </div>
            <CardTitle className="text-xl">Validating Invitation</CardTitle>
            <CardDescription>
              Please wait while we verify your invitation...
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  if (error || !inviteData) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto w-12 h-12 bg-red-100 dark:bg-red-900/20 rounded-full flex items-center justify-center mb-4">
              <XCircle className="h-6 w-6 text-red-600 dark:text-red-400" />
            </div>
            <CardTitle className="text-xl">Invalid Invitation</CardTitle>
            <CardDescription>
              This invitation link is invalid or has expired
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <Button 
              onClick={() => setLocation('/')} 
              variant="outline"
              className="w-full"
            >
              Go to Home
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const getRoleBadgeVariant = (role: string) => {
    switch (role) {
      case 'super_admin': return 'destructive';
      case 'admin': return 'default';
      case 'approver': return 'secondary';
      case 'commenter': return 'secondary';
      case 'viewer': return 'outline';
      default: return 'outline';
    }
  };

  const getRoleLabel = (role: string) => {
    const roleOptions = [
      { value: 'viewer', label: 'Viewer' },
      { value: 'commenter', label: 'Commenter' },
      { value: 'approver', label: 'Approver' },
      { value: 'admin', label: 'Admin' },
      { value: 'super_admin', label: 'Super Admin' },
    ];
    return roleOptions.find(r => r.value === role)?.label || role;
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-50 dark:bg-gray-900 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto w-12 h-12 bg-blue-100 dark:bg-blue-900/20 rounded-full flex items-center justify-center mb-4">
            <CheckCircle className="h-6 w-6 text-blue-600 dark:text-blue-400" />
          </div>
          <CardTitle className="text-xl">You're Invited!</CardTitle>
          <CardDescription>
            You've been invited to join Tangoo LevelUp Summit 2026
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="text-center">
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
              You'll be joining as:
            </p>
            <Badge variant={getRoleBadgeVariant(inviteData.role)} className="text-sm">
              {getRoleLabel(inviteData.role)}
            </Badge>
          </div>
          
          <div className="space-y-4">
            <Button 
              onClick={handleJoin} 
              className="w-full flex items-center gap-2 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-700 hover:via-indigo-700 hover:to-blue-800 text-white shadow-lg hover:shadow-xl transition-all duration-300"
            >
              <UserPlus className="h-4 w-4" />
              Join Platform
            </Button>
            
            <Button 
              onClick={() => setLocation('/')} 
              variant="outline"
              className="w-full"
            >
              Go to Home
            </Button>
          </div>
          
          <div className="text-center">
            <p className="text-xs text-gray-500">
              You'll be redirected to sign in with your existing account or create a new one
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}