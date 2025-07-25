import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Plus, Copy, Check, Trash2, MoreHorizontal, Edit2, Lock, Unlock, EyeOff } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface AgendaVersion {
  id: number;
  name: string;
  status: 'active' | 'hidden' | 'finalized';
  createdAt: string;
  updatedAt: string;
}

interface VersionSelectorProps {
  selectedVersionId?: number;
  onVersionChange: (versionId: number) => void;
}

export function VersionSelector({ selectedVersionId, onVersionChange }: VersionSelectorProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [newVersionName, setNewVersionName] = useState("");
  const [duplicateVersionName, setDuplicateVersionName] = useState("");
  const [sourceVersionId, setSourceVersionId] = useState<number | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showDuplicateDialog, setShowDuplicateDialog] = useState(false);
  const [showRenameDialog, setShowRenameDialog] = useState(false);
  const [renameVersionId, setRenameVersionId] = useState<number | null>(null);
  const [renameVersionName, setRenameVersionName] = useState("");

  // Role-based permissions
  const canManageVersions = user && (user as any).role && ['super_admin', 'admin'].includes((user as any).role);
  const canViewVersions = user && (user as any).role && ['super_admin', 'admin', 'approver', 'contributor', 'viewer'].includes((user as any).role);

  const { data: versions = [] } = useQuery<AgendaVersion[]>({
    queryKey: ['/api/agenda/versions'],
    queryFn: async () => {
      // Use cache-busting timestamp to ensure fresh data
      const timestamp = Date.now();
      const response = await fetch(`/api/agenda/versions?_t=${timestamp}`, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache'
        },
        credentials: 'include',
        cache: 'no-cache'
      });
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      return await response.json();
    },
    enabled: canViewVersions,
    staleTime: 0, // Always treat as stale to force fresh data
    gcTime: 0, // Don't cache data
    refetchOnWindowFocus: true, // Refetch when window regains focus
    refetchOnMount: true, // Always refetch on mount
  });

  // Log versions when they change
  console.log(`📋 Frontend: Currently showing ${versions.length} versions:`, versions.map((v: AgendaVersion) => `${v.id}:${v.name}(${v.status})`));

  const createVersionMutation = useMutation({
    mutationFn: async (name: string) => {
      return await apiRequest('/api/agenda/versions', {
        method: 'POST',
        body: JSON.stringify({ name }),
      });
    },
    onSuccess: (newVersion) => {
      console.log(`🎉 Frontend: Successfully created version ${newVersion?.id}, forcing immediate refresh`);
      
      // Force immediate cache refresh to show new version instantly
      queryClient.invalidateQueries({ queryKey: ['/api/agenda/versions'] });
      queryClient.refetchQueries({ queryKey: ['/api/agenda/versions'] });
      queryClient.invalidateQueries({ queryKey: ['/api/agenda'] });
      
      // Switch to the new version immediately
      if (newVersion?.id) {
        onVersionChange(newVersion.id);
      }
      
      setNewVersionName("");
      setShowCreateDialog(false);
      toast({
        title: "Success",
        description: "New agenda version created successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create version",
        variant: "destructive",
      });
    },
  });

  const duplicateVersionMutation = useMutation({
    mutationFn: async ({ sourceId, name }: { sourceId: number; name: string }) => {
      return await apiRequest(`/api/agenda/versions/${sourceId}/duplicate`, {
        method: 'POST',
        body: JSON.stringify({ name }),
      });
    },
    onSuccess: (newVersion) => {
      console.log(`📋 Frontend: Successfully duplicated version ${newVersion?.id}, updating cache smoothly`);
      
      // Gentle cache invalidation that preserves component state
      queryClient.invalidateQueries({ queryKey: ['/api/agenda/versions'] });
      queryClient.refetchQueries({ queryKey: ['/api/agenda/versions'] });
      queryClient.invalidateQueries({ queryKey: ['/api/agenda'] });
      
      // Switch to the new duplicated version immediately
      if (newVersion?.id) {
        onVersionChange(newVersion.id);
      }
      
      setDuplicateVersionName("");
      setSourceVersionId(null);
      setShowDuplicateDialog(false);
      toast({
        title: "Success",
        description: "Agenda version duplicated successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to duplicate version",
        variant: "destructive",
      });
    },
  });

  const deleteVersionMutation = useMutation({
    mutationFn: async (versionId: number) => {
      console.log(`🗑️ Frontend: Calling DELETE API for version ${versionId}`);
      try {
        const result = await apiRequest(`/api/agenda/versions/${versionId}`, {
          method: 'DELETE',
        });
        console.log(`✅ Frontend: Delete API call successful for version ${versionId}`, result);
        return result;
      } catch (error) {
        console.error(`❌ Frontend: Delete API call failed for version ${versionId}:`, error);
        throw error;
      }
    },
    onSuccess: (_, deletedVersionId) => {
      console.log(`🧹 Frontend: Updating cache after deleting version ${deletedVersionId}`);
      
      // Gentle cache invalidation that preserves component state
      queryClient.invalidateQueries({ queryKey: ['/api/agenda/versions'] });
      queryClient.refetchQueries({ queryKey: ['/api/agenda/versions'] });
      queryClient.invalidateQueries({ queryKey: ['/api/agenda'] });
      
      // If we deleted the currently selected version, switch to another version
      if (selectedVersionId === deletedVersionId) {
        // Find a remaining version from the current versions list (excluding deleted one)
        const remainingVersions = versions.filter(v => v.id !== deletedVersionId);
        if (remainingVersions.length > 0) {
          onVersionChange(remainingVersions[0].id);
        }
      }
      
      toast({
        title: "Success",
        description: "Agenda version deleted successfully",
      });
    },
    onError: (error: any) => {
      console.error('Delete version error:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to delete version - check console for details",
        variant: "destructive",
      });
    },
  });

  const finalizeVersionMutation = useMutation({
    mutationFn: async (versionId: number) => {
      return await apiRequest(`/api/agenda/versions/${versionId}/finalize`, {
        method: 'POST',
      });
    },
    onSuccess: () => {
      // Use gentle cache invalidation that won't break component state
      queryClient.invalidateQueries({ queryKey: ['/api/agenda/versions'] });
      queryClient.invalidateQueries({ queryKey: ['/api/agenda'] });
      queryClient.refetchQueries({ queryKey: ['/api/agenda/versions'] });
      toast({
        title: "Success",
        description: "Agenda version finalized successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to finalize version",
        variant: "destructive",
      });
    },
  });

  const unfinalizeVersionMutation = useMutation({
    mutationFn: async (versionId: number) => {
      return await apiRequest(`/api/agenda/versions/${versionId}/unfinalize`, {
        method: 'POST',
      });
    },
    onSuccess: () => {
      // Use gentle cache invalidation that won't break component state
      queryClient.invalidateQueries({ queryKey: ['/api/agenda/versions'] });
      queryClient.invalidateQueries({ queryKey: ['/api/agenda'] });
      queryClient.refetchQueries({ queryKey: ['/api/agenda/versions'] });
      toast({
        title: "Success",
        description: "Agenda version unfinalized successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to unfinalize version",
        variant: "destructive",
      });
    },
  });

  const hideVersionMutation = useMutation({
    mutationFn: async (versionId: number) => {
      return await apiRequest(`/api/agenda/versions/${versionId}/hide`, {
        method: 'POST',
      });
    },
    onSuccess: () => {
      // Use gentle cache invalidation that won't break component state
      queryClient.invalidateQueries({ queryKey: ['/api/agenda/versions'] });
      queryClient.invalidateQueries({ queryKey: ['/api/agenda'] });
      queryClient.refetchQueries({ queryKey: ['/api/agenda/versions'] });
      toast({
        title: "Success",
        description: "Agenda version hidden successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to hide version",
        variant: "destructive",
      });
    },
  });

  const showVersionMutation = useMutation({
    mutationFn: async (versionId: number) => {
      return await apiRequest(`/api/agenda/versions/${versionId}/show`, {
        method: 'POST',
      });
    },
    onSuccess: () => {
      // Use gentle cache invalidation that won't break component state
      queryClient.invalidateQueries({ queryKey: ['/api/agenda/versions'] });
      queryClient.invalidateQueries({ queryKey: ['/api/agenda'] });
      queryClient.refetchQueries({ queryKey: ['/api/agenda/versions'] });
      toast({
        title: "Success",
        description: "Agenda version is now active",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to make version active",
        variant: "destructive",
      });
    },
  });

  const renameVersionMutation = useMutation({
    mutationFn: async ({ versionId, name }: { versionId: number; name: string }) => {
      // Disable all cache operations during rename to prevent UI freezing
      await fetch('/api/system/disable-cache', { method: 'POST' });
      
      try {
        const result = await apiRequest(`/api/agenda/versions/${versionId}/rename`, {
          method: 'PUT',
          body: JSON.stringify({ name }),
        });
        
        // Re-enable cache operations after successful rename
        await fetch('/api/system/enable-cache', { method: 'POST' });
        return result;
      } catch (error) {
        // Re-enable cache operations even on error
        await fetch('/api/system/enable-cache', { method: 'POST' });
        throw error;
      }
    },
    onSuccess: (data, variables) => {
      // Close dialog immediately
      setShowRenameDialog(false);
      setRenameVersionName("");
      setRenameVersionId(null);
      
      // Update cache manually with server response data for perfect accuracy
      queryClient.setQueryData<AgendaVersion[]>(['/api/agenda/versions'], (oldVersions) => {
        if (!oldVersions) return oldVersions;
        return oldVersions.map(version => 
          version.id === data.id 
            ? data  // Use exact server response
            : version
        );
      });
      
      toast({
        title: "Success",
        description: `Version renamed to "${data.name}"`,
      });
    },
    onError: (error: any) => {
      setShowRenameDialog(false);
      setRenameVersionName("");
      setRenameVersionId(null);
      
      toast({
        title: "Error",
        description: error.message || "Failed to rename version",
        variant: "destructive",
      });
    },
  });

  if (!canViewVersions || versions.length === 0) {
    return null;
  }

  const selectedVersion = versions.find(v => v.id === selectedVersionId);

  return (
    <div className="flex items-center gap-3 p-4 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
      <div className="flex items-center gap-2">
        <Label className="text-sm font-medium">Agenda Version:</Label>
        <Select
          value={selectedVersionId?.toString() || ""}
          onValueChange={(value) => onVersionChange(parseInt(value))}
        >
          <SelectTrigger className="w-[280px]">
            <SelectValue placeholder="Select version" />
          </SelectTrigger>
          <SelectContent>
            {versions.map((version) => (
              <SelectItem key={version.id} value={version.id.toString()}>
                <div className="flex items-center gap-2">
                  <span>{version.name}</span>
                  <Badge
                    variant={
                      version.status === 'finalized' ? 'default' :
                      version.status === 'active' ? 'secondary' : 'outline'
                    }
                    className="text-xs"
                  >
                    {version.status}
                  </Badge>
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Version Actions Dropdown */}
      {canManageVersions && selectedVersion && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onClick={() => {
                setRenameVersionId(selectedVersion.id);
                setRenameVersionName(selectedVersion.name);
                setShowRenameDialog(true);
              }}
            >
              <Edit2 className="mr-2 h-4 w-4" />
              Rename
            </DropdownMenuItem>
            
            {selectedVersion.status === 'active' && (
              <DropdownMenuItem
                onClick={() => finalizeVersionMutation.mutate(selectedVersion.id)}
              >
                <Lock className="mr-2 h-4 w-4" />
                Finalize
              </DropdownMenuItem>
            )}
            
            {selectedVersion.status === 'finalized' && (
              <DropdownMenuItem
                onClick={() => unfinalizeVersionMutation.mutate(selectedVersion.id)}
              >
                <Unlock className="mr-2 h-4 w-4" />
                Unfinalize
              </DropdownMenuItem>
            )}
            
            {selectedVersion.status === 'hidden' && (
              <DropdownMenuItem
                onClick={() => showVersionMutation.mutate(selectedVersion.id)}
              >
                <Unlock className="mr-2 h-4 w-4" />
                Make Active
              </DropdownMenuItem>
            )}
            
            {selectedVersion.status !== 'hidden' && (
              <DropdownMenuItem
                onClick={() => hideVersionMutation.mutate(selectedVersion.id)}
              >
                <EyeOff className="mr-2 h-4 w-4" />
                Hide Version
              </DropdownMenuItem>
            )}
            
            <DropdownMenuSeparator />
            
            {versions.length > 1 && selectedVersion.status !== 'finalized' && (
              <DropdownMenuItem
                onClick={() => {
                  if (confirm(`Are you sure you want to delete "${selectedVersion.name}"? This will permanently delete all sessions in this version.`)) {
                    console.log(`🗑️ Frontend: User confirmed deletion of version ${selectedVersion.id} (${selectedVersion.name})`);
                    deleteVersionMutation.mutate(selectedVersion.id);
                  }
                }}
                disabled={deleteVersionMutation.isPending}
                className="text-red-600"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                {deleteVersionMutation.isPending ? "Deleting..." : "Delete"}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}

      {canManageVersions && (
        <div className="flex items-center gap-2">
          {/* Create new version */}
          <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
            <DialogTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="gap-1"
                disabled={false}
              >
                <Plus className="h-4 w-4" />
                New Version
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create New Agenda Version</DialogTitle>
                <DialogDescription>
                  Create a new empty agenda version.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="name" className="text-right">
                    Name
                  </Label>
                  <Input
                    id="name"
                    value={newVersionName}
                    onChange={(e) => setNewVersionName(e.target.value)}
                    className="col-span-3"
                    placeholder="e.g., Version 2"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button
                  type="submit"
                  onClick={() => createVersionMutation.mutate(newVersionName)}
                  disabled={!newVersionName.trim() || createVersionMutation.isPending}
                >
                  {createVersionMutation.isPending ? "Creating..." : "Create Version"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Duplicate version */}
          <Dialog open={showDuplicateDialog} onOpenChange={setShowDuplicateDialog}>
            <DialogTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="gap-1"
                disabled={false}
              >
                <Copy className="h-4 w-4" />
                Duplicate
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Duplicate Agenda Version</DialogTitle>
                <DialogDescription>
                  Create a copy of an existing agenda version with all its sessions.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="source" className="text-right">
                    Source
                  </Label>
                  <Select
                    value={sourceVersionId?.toString() || ""}
                    onValueChange={(value) => setSourceVersionId(parseInt(value))}
                  >
                    <SelectTrigger className="col-span-3">
                      <SelectValue placeholder="Select version to duplicate" />
                    </SelectTrigger>
                    <SelectContent>
                      {versions.map((version) => (
                        <SelectItem key={version.id} value={version.id.toString()}>
                          {version.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="duplicate-name" className="text-right">
                    New Name
                  </Label>
                  <Input
                    id="duplicate-name"
                    value={duplicateVersionName}
                    onChange={(e) => setDuplicateVersionName(e.target.value)}
                    className="col-span-3"
                    placeholder="e.g., Version 2 Copy"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button
                  type="submit"
                  onClick={() => {
                    if (sourceVersionId && duplicateVersionName.trim()) {
                      duplicateVersionMutation.mutate({
                        sourceId: sourceVersionId,
                        name: duplicateVersionName,
                      });
                    }
                  }}
                  disabled={
                    !sourceVersionId || 
                    !duplicateVersionName.trim() || 
                    duplicateVersionMutation.isPending
                  }
                >
                  {duplicateVersionMutation.isPending ? "Duplicating..." : "Duplicate Version"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>


        </div>
      )}

      {/* Rename Dialog */}
      <Dialog open={showRenameDialog} onOpenChange={setShowRenameDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename Agenda Version</DialogTitle>
            <DialogDescription>
              Change the name of this agenda version.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="rename" className="text-right">
                Name
              </Label>
              <Input
                id="rename"
                value={renameVersionName}
                onChange={(e) => setRenameVersionName(e.target.value)}
                className="col-span-3"
                placeholder="Enter new name"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="submit"
              onClick={() => {
                if (renameVersionId && renameVersionName.trim()) {
                  renameVersionMutation.mutate({ versionId: renameVersionId, name: renameVersionName.trim() });
                }
              }}
              disabled={!renameVersionName.trim() || renameVersionMutation.isPending}
            >
              {renameVersionMutation.isPending ? "Renaming..." : "Rename Version"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}