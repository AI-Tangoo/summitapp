import { useState, useEffect } from "react";
import * as React from "react";
import { useMobile } from "@/hooks/useMobile";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import {
  CSS,
} from '@dnd-kit/utilities';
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
import { Plus, Copy, Check, Trash2, MoreHorizontal, Edit2, Lock, Unlock, Eye, EyeOff, Calendar, Clock, CheckCircle, GripVertical } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface AgendaVersion {
  id: number;
  name: string;
  status: 'active' | 'hidden' | 'finalized';
  createdAt: string;
  updatedAt: string;
  sortOrder: number;
}

interface VersionSelectorProps {
  selectedVersionId?: number;
  onVersionChange: (versionId: number) => void;
  // Optional: pass versions from parent to avoid duplicate queries for public viewers
  externalVersions?: AgendaVersion[];
  isPublicViewer?: boolean;
}

// Sortable Version Card Component
function SortableVersionCard({ 
  version, 
  isSelected, 
  canManageVersions,
  onVersionClick,
  onRename,
  onFinalize,
  onUnfinalize,
  onHide,
  onShow,
  onDelete
}: {
  version: AgendaVersion;
  isSelected: boolean;
  canManageVersions: boolean;
  onVersionClick: () => void;
  onRename: () => void;
  onFinalize: () => void;
  onUnfinalize: () => void;
  onHide: () => void;
  onShow: () => void;
  onDelete: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: version.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const isHidden = version.status === 'hidden';

  return (
    <div
      ref={setNodeRef}
      style={{
        ...style,
        ...(isSelected ? { boxShadow: '0 0 15px rgba(109, 40, 217, 0.4)' } : {})
      }}
      className={`
        group relative rounded-xl p-5 cursor-pointer transition-all duration-300 backdrop-blur-xl
        ${isSelected
          ? 'bg-violet-700 border border-violet-500/50 shadow-lg text-white'
          : 'bg-transparent border border-gray-300 hover:bg-violet-50 hover:border-violet-300 text-gray-700'
        }
        ${isHidden ? 'opacity-60' : ''}
        ${isDragging ? 'z-50 rotate-3 scale-105' : ''}
      `}
      onClick={(e) => {
        // Only handle click if it's not on the drag handle
        if (!(e.target as HTMLElement).closest('.drag-handle')) {
          onVersionClick();
        }
      }}
    >
      {/* Drag Handle */}
      {canManageVersions && (
        <div
          className="drag-handle absolute left-3 top-1/2 transform -translate-y-1/2 cursor-grab active:cursor-grabbing text-white/30 hover:text-white/60 transition-colors duration-200 z-10"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-4 w-4" />
        </div>
      )}

      {/* Header */}
      <div className="flex items-start justify-between mb-4 ml-6">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <div className={`p-2 rounded-lg transition-colors duration-200 ${isSelected ? 'bg-white/20' : 'bg-violet-100 group-hover:bg-violet-200'}`}>
              <Calendar className={`h-4 w-4 ${isSelected ? 'text-white' : 'text-violet-600'}`} />
            </div>
            <div>
              <h3 className={`font-semibold transition-colors duration-200 ${isSelected ? 'text-white' : 'text-gray-800'}`}>
                {version.name}
              </h3>
              <p className={`text-xs mt-0.5 ${isSelected ? 'text-white/80' : 'text-gray-500'}`}>
                Summit planning version
              </p>
            </div>
          </div>
        </div>

        {/* Elegant Action Buttons */}
        {canManageVersions && (
          <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
            <Button
              variant="ghost"
              size="sm"
              className={`h-8 w-8 p-0 rounded-lg transition-all duration-200 ${isSelected ? 'hover:bg-white/20 text-white/80 hover:text-white' : 'hover:bg-violet-100 text-gray-500 hover:text-violet-700'}`}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onRename();
              }}
              title="Rename version"
            >
              <Edit2 className="h-4 w-4" />
            </Button>
            
            {version.status === 'active' && (
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0 hover:bg-sky-500/20 text-white/60 hover:text-sky-400 rounded-lg transition-all duration-200"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onFinalize();
                }}
                title="Finalize version"
              >
                <Lock className="h-4 w-4" />
              </Button>
            )}
            
            {version.status === 'finalized' && (
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0 hover:bg-emerald-500/20 text-white/60 hover:text-emerald-400 rounded-lg transition-all duration-200"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onUnfinalize();
                }}
                title="Unfinalize version"
              >
                <Unlock className="h-4 w-4" />
              </Button>
            )}
            
            {version.status === 'hidden' && (
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0 hover:bg-emerald-500/20 text-white/60 hover:text-emerald-400 rounded-lg transition-all duration-200"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onShow();
                }}
                title="Make version active"
              >
                <Eye className="h-4 w-4" />
              </Button>
            )}
            
            {version.status !== 'hidden' && (
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0 hover:bg-amber-500/20 text-white/60 hover:text-amber-400 rounded-lg transition-all duration-200"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onHide();
                }}
                title="Hide version"
              >
                <EyeOff className="h-4 w-4" />
              </Button>
            )}
            
            {version.status !== 'finalized' && (
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0 hover:bg-red-500/20 text-white/60 hover:text-red-400 rounded-lg transition-all duration-200"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (confirm(`Are you sure you want to delete "${version.name}"? This will permanently delete all sessions in this version.`)) {
                    onDelete();
                  }
                }}
                title="Delete version"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Status Badge & Selection */}
      <div className="flex items-center justify-between ml-6">
        <div className="flex items-center gap-2">
          {version.status === 'active' && (
            <div className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              <div className="w-2 h-2 bg-emerald-400 rounded-full mr-2 animate-pulse" />
              Active
            </div>
          )}
          {version.status === 'finalized' && (
            <div className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-sky-500/20 text-sky-300 border border-sky-500/30">
              <CheckCircle className="h-3 w-3 mr-2" />
              Finalized
            </div>
          )}
          {version.status === 'hidden' && (
            <div className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-white/10 text-white/50 border border-white/20">
              <EyeOff className="h-3 w-3 mr-2" />
              Hidden
            </div>
          )}
        </div>

        {/* Selection Indicator */}
        {isSelected && (
          <div className="inline-flex items-center px-2 py-1 rounded-full bg-sky-500/20 border border-sky-500/30">
            <Check className="h-3 w-3 text-sky-400" />
          </div>
        )}
      </div>
    </div>
  );
}

export function VersionSelector({ selectedVersionId, onVersionChange, externalVersions, isPublicViewer = false }: VersionSelectorProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { isMobile } = useMobile();
  const [newVersionName, setNewVersionName] = useState("");
  const [duplicateVersionName, setDuplicateVersionName] = useState("");
  const [sourceVersionId, setSourceVersionId] = useState<number | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [localVersions, setLocalVersions] = useState<AgendaVersion[]>([]);
  
  // CRITICAL: Debug logging for public viewer detection
  console.log('🎛️ VersionSelector:', { 
    isPublicViewer, 
    hasUser: !!user, 
    externalVersionsCount: Array.isArray(externalVersions) ? externalVersions.length : 'not array',
    selectedVersionId 
  });
  
  // Drag and drop sensors with debugging
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8, // Require 8px movement to start drag
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const [showDuplicateDialog, setShowDuplicateDialog] = useState(false);
  const [showRenameDialog, setShowRenameDialog] = useState(false);
  const [renameVersionId, setRenameVersionId] = useState<number | null>(null);
  const [renameVersionName, setRenameVersionName] = useState("");

  // Role-based permissions - CRITICAL: For public viewers, these are false
  const canManageVersions = !isPublicViewer && user && (user as any).role && ['super_admin', 'admin'].includes((user as any).role);
  const canViewVersions = !isPublicViewer && user && (user as any).role && ['super_admin', 'admin', 'approver', 'contributor', 'viewer'].includes((user as any).role);

  // Handle drag end
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    console.log('🎯 handleDragEnd called:', { active: active.id, over: over?.id });

    if (active.id !== over?.id && over) {
      console.log('📋 Reordering versions - active:', active.id, 'over:', over.id);
      
      const activeIndex = localVersions.findIndex((item) => item.id === active.id);
      const overIndex = localVersions.findIndex((item) => item.id === over.id);
      
      console.log('📊 Indexes - active:', activeIndex, 'over:', overIndex);

      if (activeIndex === -1 || overIndex === -1) {
        console.warn('⚠️ Could not find index for items');
        return;
      }

      const newOrder = arrayMove(localVersions, activeIndex, overIndex);
      
      // Save the new order to backend
      const orderedIds = newOrder.map(v => v.id);
      console.log('💾 Saving new version order:', newOrder.map(v => `${v.id}:${v.name}`));
      console.log('🔢 Ordered IDs array:', orderedIds);
      
      // Update local state immediately
      setLocalVersions(newOrder);
      
      // Call API to save order
      reorderVersionsMutation.mutate(orderedIds);
    } else {
      console.log('🚫 No reorder needed - same position or no target');
    }
  };

  // Mutation to save reorder
  const reorderVersionsMutation = useMutation({
    mutationFn: async (orderedIds: number[]) => {
      console.log('🚀 Frontend: Sending reorder request:', orderedIds);
      const result = await apiRequest('/api/agenda/versions/reorder', {
        method: 'PUT',
        body: JSON.stringify({ orderedIds })
      });
      console.log('✅ Frontend: Reorder request completed:', result);
      return result;
    },
    onSuccess: () => {
      console.log('✅ Frontend: Reorder mutation succeeded');
      // Refresh versions to ensure consistency
      queryClient.invalidateQueries({ queryKey: ['/api/agenda/versions'] });
      toast({
        title: "Success",
        description: "Version order saved successfully",
      });
    },
    onError: (error: any) => {
      console.error('❌ Frontend: Reorder mutation failed:', error);
      // Revert local state on error
      queryClient.invalidateQueries({ queryKey: ['/api/agenda/versions'] });
      toast({
        title: "Error",
        description: error.message || "Failed to save version order",
        variant: "destructive",
      });
    },
  });

  // CRITICAL: For public viewers, NEVER run this query - they use externalVersions from parent
  // This prevents 401 errors which crash the app for unauthenticated users
  const shouldFetchVersions = Boolean(canViewVersions) && !isPublicViewer;
  
  const { data: fetchedVersions = [] } = useQuery<AgendaVersion[]>({
    queryKey: ['/api/agenda/versions'],
    queryFn: async () => {
      // Double-check: abort if this shouldn't run (safety net)
      if (isPublicViewer) {
        console.log('🛡️ Prevented authenticated versions fetch for public viewer');
        return [];
      }
      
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
      
      const data = await response.json();
      return Array.isArray(data) ? data : [];
    },
    // CRITICAL: Disable for public viewers - they use externalVersions from parent
    enabled: shouldFetchVersions,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: shouldFetchVersions,
    refetchOnMount: shouldFetchVersions,
  });
  
  // Use external versions for public viewers, fetched versions for authenticated users
  // CRITICAL: Always ensure versions is an array to prevent .map errors
  const rawVersions = isPublicViewer ? externalVersions : fetchedVersions;
  const versions = Array.isArray(rawVersions) ? rawVersions : [];

  // Update local versions when backend versions change
  React.useEffect(() => {
    if (Array.isArray(versions) && versions.length > 0) {
      setLocalVersions(versions);
    }
  }, [versions]);

  // Use local versions if available, fallback to versions from backend
  // CRITICAL: Always ensure displayVersions is an array
  const displayVersions = Array.isArray(localVersions) && localVersions.length > 0 
    ? localVersions 
    : (Array.isArray(versions) ? versions : []);

  // Log versions when they change (with safety check)
  if (Array.isArray(displayVersions)) {
    console.log(`📋 Frontend: Currently showing ${displayVersions.length} versions:`, displayVersions.map((v: AgendaVersion) => `${v.id}:${v.name}(${v.status})`));
  }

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

  // Completely isolated rename function that bypasses React Query mutations
  const handleRenameVersion = async (versionId: number, name: string) => {
    console.log('🚀 Starting ISOLATED rename for version', versionId, 'to name:', name);
    
    try {
      // Close dialog FIRST to prevent UI freeze
      setShowRenameDialog(false);
      setRenameVersionName("");
      setRenameVersionId(null);
      
      console.log('✅ Dialog closed, making API call...');
      
      // Direct fetch call without any React Query interference
      const response = await fetch(`/api/agenda/versions/${versionId}/rename`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name }),
        credentials: 'include',
      });
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      const result = await response.json();
      console.log('✅ ISOLATED rename API call completed, result:', result);
      
      // Show success
      toast({
        title: "Success",
        description: `Version renamed to "${result.name}"`,
      });
      
      // Force refresh of version data after a delay
      setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: ['/api/agenda/versions'] });
      }, 100);
      
      console.log('✅ ISOLATED rename completed successfully');
      
    } catch (error: any) {
      console.error('❌ ISOLATED rename error:', error);
      
      toast({
        title: "Error",
        description: error.message || "Failed to rename version",
        variant: "destructive",
      });
    }
  };

  // CRITICAL: Early return if versions is not a valid array or is empty
  // For public viewers, we show versions from externalVersions (passed from parent)
  // For authenticated users, we check canViewVersions permission
  if (!Array.isArray(versions) || versions.length === 0) {
    // No versions available to display
    return null;
  }
  
  // Skip permission check for public viewers - they use externalVersions
  if (!isPublicViewer && !canViewVersions) {
    return null;
  }

  // Check if all versions are finalized
  const allVersionsFinalized = Array.isArray(versions) && versions.every(v => v.status === 'finalized');
  
  // Hide version selector for non-admin users when all versions are finalized
  const shouldHideVersionSelector = allVersionsFinalized && (user?.role === 'contributor' || user?.role === 'viewer');
  
  if (shouldHideVersionSelector) {
    return null;
  }

  const selectedVersion = versions.find(v => v.id === selectedVersionId);

  // Mobile-specific simple version selector
  if (isMobile) {
    return (
      <div className="mb-6 mx-4">
        <div className="light-glass-container rounded-2xl p-4">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 bg-violet-100 rounded-lg border border-violet-200">
              <Calendar className="h-4 w-4 text-violet-600" />
            </div>
            <h3 className="text-lg font-semibold text-gray-800">Agenda Version</h3>
          </div>
          
          {/* Simple Version Dropdown for Mobile */}
          <Select 
            value={selectedVersionId?.toString() || ""} 
            onValueChange={(value) => onVersionChange(parseInt(value))}
          >
            <SelectTrigger className="w-full bg-white/10 border-white/20 text-white focus:ring-2 focus:ring-sky-500 focus:border-sky-500">
              <SelectValue placeholder="Select agenda version">
                {selectedVersion ? (
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${
                      selectedVersion.status === 'active' ? 'bg-emerald-400' : 
                      selectedVersion.status === 'finalized' ? 'bg-sky-400' : 
                      'bg-white/40'
                    }`} />
                    <span className="font-medium text-white">{selectedVersion.name}</span>
                    <span className="text-xs text-white/60 ml-1">
                      ({selectedVersion.status})
                    </span>
                  </div>
                ) : (
                  "Select version"
                )}
              </SelectValue>
            </SelectTrigger>
            <SelectContent className="bg-slate-900 border-white/20">
              {Array.isArray(versions) && versions.map((version) => (
                <SelectItem key={version.id} value={version.id.toString()} className="text-white hover:bg-white/10">
                  <div className="flex items-center gap-2 w-full">
                    <div className={`w-2 h-2 rounded-full ${
                      version.status === 'active' ? 'bg-emerald-400' : 
                      version.status === 'finalized' ? 'bg-sky-400' : 
                      'bg-white/40'
                    }`} />
                    <span className="font-medium">{version.name}</span>
                    <span className="text-xs text-white/60 ml-auto">
                      ({version.status})
                    </span>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    );
  }

  return (
    <div className="mb-8" style={{ scrollBehavior: 'auto' }}>
      {/* Elegant Version Management Header - Light Glass Theme */}
      <div className="light-glass-container rounded-2xl p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-violet-100 rounded-lg border border-violet-200">
              <Calendar className="h-5 w-5 text-violet-600" />
            </div>
            <div>
              <h3 className="text-xl font-semibold text-gray-800">Agenda Versions</h3>
              <p className="text-sm text-gray-500 mt-0.5">Manage your summit planning versions</p>
            </div>
          </div>
          {canManageVersions && (
            <div className="flex gap-3">
              <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
                <DialogTrigger asChild>
                  <Button 
                    size="sm" 
                    className="bg-violet-700 hover:bg-violet-800 text-white font-medium px-4 py-2 rounded-xl border border-violet-600 shadow-lg shadow-violet-500/20 transition-all duration-200"
                  >
                    <Plus className="h-4 w-4 mr-2" />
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
                  <Button 
                    size="sm" 
                    variant="outline"
                    className="bg-transparent hover:bg-violet-50 border-2 border-violet-600 text-violet-700 hover:text-violet-800 font-medium px-4 py-2 rounded-xl transition-all duration-200"
                  >
                    <Copy className="h-4 w-4 mr-2" />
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
                          {Array.isArray(versions) && versions.map((version) => (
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
        
        {/* Sortable Version Cards Grid */}
        <DndContext 
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
          onDragStart={(event) => {
            console.log('🎯 DndContext: Drag started for item:', event.active.id);
          }}
          onDragOver={(event) => {
            console.log('🔄 DndContext: Drag over:', event.active.id, '->', event.over?.id);
          }}
        >
          <SortableContext 
            items={Array.isArray(displayVersions) ? displayVersions.map(v => v.id) : []}
            strategy={rectSortingStrategy}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {Array.isArray(displayVersions) && displayVersions.map((version) => (
                <SortableVersionCard
                  key={version.id}
                  version={version}
                  isSelected={selectedVersionId === version.id}
                  canManageVersions={canManageVersions}
                  onVersionClick={() => {
                    // Preserve current scroll position
                    const currentScrollY = window.scrollY;
                    
                    onVersionChange(version.id);
                    
                    // Restore scroll position after re-render
                    requestAnimationFrame(() => {
                      window.scrollTo({ top: currentScrollY, behavior: 'instant' });
                    });
                  }}
                  onRename={() => {
                    console.log('🔄 Rename action triggered for version:', version.id, version.name);
                    setRenameVersionId(version.id);
                    setRenameVersionName(version.name);
                    setShowRenameDialog(true);
                    console.log('✅ Rename dialog state set');
                  }}
                  onFinalize={() => finalizeVersionMutation.mutate(version.id)}
                  onUnfinalize={() => unfinalizeVersionMutation.mutate(version.id)}
                  onHide={() => hideVersionMutation.mutate(version.id)}
                  onShow={() => showVersionMutation.mutate(version.id)}
                  onDelete={() => deleteVersionMutation.mutate(version.id)}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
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
                console.log('🖱️ RENAME BUTTON CLICKED!', { renameVersionId, renameVersionName });
                
                if (renameVersionId && renameVersionName.trim()) {
                  console.log('✅ Conditions met, using ISOLATED rename function...');
                  handleRenameVersion(renameVersionId, renameVersionName.trim());
                } else {
                  console.log('❌ Conditions not met:', { renameVersionId, hasName: !!renameVersionName.trim() });
                }
              }}
              disabled={!renameVersionName.trim()}
            >
              Rename Version
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

