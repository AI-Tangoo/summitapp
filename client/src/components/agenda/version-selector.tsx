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
import { Plus, Copy, Check, Trash2, MoreHorizontal, Edit2, Lock, Unlock, EyeOff, Calendar, Clock, CheckCircle } from "lucide-react";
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
    <div className="mb-6" style={{ scrollBehavior: 'auto' }}>
      {/* Modern Version Cards */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl p-4 border border-blue-200/50">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-blue-600" />
            <h3 className="text-lg font-semibold text-gray-800">Agenda Versions</h3>
          </div>
          {canManageVersions && (
            <div className="flex gap-2">
              <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
                <DialogTrigger asChild>
                  <Button size="sm" className="bg-orange-500 hover:bg-orange-600 text-white">
                    <Plus className="h-4 w-4 mr-1" />
                    New Version
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Create New Version</DialogTitle>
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
                        placeholder="Enter version name"
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button
                      onClick={() => createVersionMutation.mutate(newVersionName)}
                      disabled={!newVersionName.trim() || createVersionMutation.isPending}
                    >
                      {createVersionMutation.isPending ? "Creating..." : "Create Version"}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
              
              <Dialog open={showDuplicateDialog} onOpenChange={setShowDuplicateDialog}>
                <DialogTrigger asChild>
                  <Button size="sm" variant="outline">
                    <Copy className="h-4 w-4 mr-1" />
                    Duplicate
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Duplicate Version</DialogTitle>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid grid-cols-4 items-center gap-4">
                      <Label htmlFor="source" className="text-right">
                        Source
                      </Label>
                      <Select value={sourceVersionId?.toString() || ""} onValueChange={(value) => setSourceVersionId(parseInt(value))}>
                        <SelectTrigger className="col-span-3">
                          <SelectValue placeholder="Select source version" />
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
                      <Label htmlFor="newName" className="text-right">
                        New Name
                      </Label>
                      <Input
                        id="newName"
                        value={duplicateVersionName}
                        onChange={(e) => setDuplicateVersionName(e.target.value)}
                        className="col-span-3"
                        placeholder="Enter new version name"
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button
                      onClick={() => {
                        if (sourceVersionId && duplicateVersionName.trim()) {
                          duplicateVersionMutation.mutate({
                            sourceId: sourceVersionId,
                            name: duplicateVersionName,
                          });
                        }
                      }}
                      disabled={!duplicateVersionName.trim() || !sourceVersionId || duplicateVersionMutation.isPending}
                    >
                      {duplicateVersionMutation.isPending ? "Duplicating..." : "Duplicate Version"}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          )}
        </div>
        
        {/* Version Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {versions.map((version) => {
            const isSelected = selectedVersionId === version.id;
            const isActive = version.status === 'active';
            const isFinalized = version.status === 'finalized';
            const isHidden = version.status === 'hidden';
            
            return (
              <div
                key={version.id}
                className={`
                  relative p-4 rounded-lg border-2 cursor-pointer transition-all duration-200 hover:shadow-md
                  ${isSelected 
                    ? 'border-blue-500 bg-blue-50 shadow-lg ring-2 ring-blue-200' 
                    : 'border-gray-200 bg-white hover:border-gray-300'
                  }
                  ${isHidden ? 'opacity-60' : ''}
                `}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onVersionChange(version.id);
                }}
              >
                {/* Header */}
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1">
                    <h4 className={`font-semibold truncate ${isSelected ? 'text-blue-900' : 'text-gray-800'}`}>
                      {version.name}
                    </h4>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge 
                        variant={isActive ? 'default' : isFinalized ? 'secondary' : 'outline'}
                        className={`text-xs ${
                          isActive ? 'bg-green-100 text-green-700 border-green-300' :
                          isFinalized ? 'bg-blue-100 text-blue-700 border-blue-300' :
                          'bg-gray-100 text-gray-600 border-gray-300'
                        }`}
                      >
                        {isActive && <div className="w-2 h-2 bg-green-500 rounded-full mr-1" />}
                        {isFinalized && <Lock className="h-3 w-3 mr-1" />}
                        {isHidden && <EyeOff className="h-3 w-3 mr-1" />}
                        {version.status}
                      </Badge>
                    </div>
                  </div>
                  
                  {canManageVersions && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          className="h-8 w-8 p-0 hover:bg-gray-100"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-40">
                        <DropdownMenuItem onClick={(e) => { 
                          e.stopPropagation(); 
                          setRenameVersionId(version.id);
                          setRenameVersionName(version.name);
                          setShowRenameDialog(true);
                        }}>
                          <Edit2 className="h-4 w-4 mr-2" />
                          Rename
                        </DropdownMenuItem>
                        {version.status === 'active' && (
                          <DropdownMenuItem onClick={(e) => { 
                            e.stopPropagation(); 
                            finalizeVersionMutation.mutate(version.id); 
                          }}>
                            <Lock className="h-4 w-4 mr-2" />
                            Finalize
                          </DropdownMenuItem>
                        )}
                        {version.status === 'finalized' && (
                          <DropdownMenuItem onClick={(e) => { 
                            e.stopPropagation(); 
                            unfinalizeVersionMutation.mutate(version.id); 
                          }}>
                            <Unlock className="h-4 w-4 mr-2" />
                            Unfinalize
                          </DropdownMenuItem>
                        )}
                        {version.status === 'active' && (
                          <DropdownMenuItem onClick={(e) => { 
                            e.stopPropagation(); 
                            hideVersionMutation.mutate(version.id); 
                          }}>
                            <EyeOff className="h-4 w-4 mr-2" />
                            Hide
                          </DropdownMenuItem>
                        )}
                        {version.status === 'hidden' && (
                          <DropdownMenuItem onClick={(e) => { 
                            e.stopPropagation(); 
                            showVersionMutation.mutate(version.id); 
                          }}>
                            <CheckCircle className="h-4 w-4 mr-2" />
                            Make Active
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem 
                          onClick={(e) => { 
                            e.stopPropagation(); 
                            if (confirm(`Are you sure you want to delete "${version.name}"? This will permanently delete all sessions in this version.`)) {
                              deleteVersionMutation.mutate(version.id);
                            }
                          }}
                          className="text-red-600"
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
                
                {/* Metadata */}
                <div className="flex items-center gap-4 text-xs text-gray-500 mt-3">
                  <div className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {new Date(version.updatedAt).toLocaleDateString()}
                  </div>
                </div>
                
                {/* Selected Indicator */}
                {isSelected && (
                  <div className="absolute top-2 right-2">
                    <div className="w-3 h-3 bg-blue-500 rounded-full border-2 border-white shadow-sm" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>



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