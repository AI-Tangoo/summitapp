import React, { useState, useMemo, useEffect } from "react";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import type { AgendaItem, SessionColor } from "@shared/schema";
import { renderRichText } from "@/lib/rich-text-renderer";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { MessageSquare, Edit3, Save, X, ExternalLink, Send, FileText, Plus } from 'lucide-react';
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger 
} from '@/components/ui/dialog';
import { 
  timeToMinutes, 
  minutesToTime, 
  calculateDuration, 
  calculateEndTime, 
  calculateStartTime, 
  isValidTime,
  formatTimeForInput
} from "@/lib/time-utils";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

interface AgendaBoardProps {
  agendaItems?: AgendaItem[];
  isReadOnly?: boolean;
  onAddSession?: () => void;
  onEditSession?: (session: AgendaItem) => void;
  onContextualTimeEdit?: (session: AgendaItem, activeVersion: 'v1' | 'v2') => void;
  currentVersion?: 'all' | 'v1' | 'v2';
  onDownloadPDF?: () => void;
  onDataChange?: () => void;
}

interface AgendaResource {
  label: string;
  url: string;
}

// Overall Suggestion Dialog Component
function OverallSuggestionDialog() {
  const [suggestion, setSuggestion] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const { toast } = useToast();
  const { user, canMakeSuggestions } = useAuth();

  // Don't render if user can't make suggestions
  if (!canMakeSuggestions) {
    return null;
  }

  const submitSuggestionMutation = useMutation({
    mutationFn: async (suggestionData: any) => {
      return await apiRequest("/api/suggestions", {
        method: "POST",
        body: JSON.stringify(suggestionData),
      });
    },
    onSuccess: () => {
      toast({
        title: "Suggestion Submitted",
        description: "Your overall agenda suggestion has been submitted successfully.",
      });
      setSuggestion('');
      setIsOpen(false);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to submit suggestion. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = () => {
    if (!suggestion.trim()) return;
    
    submitSuggestionMutation.mutate({
      type: 'overall',
      suggestion: suggestion.trim(),
      sessionTitle: 'Overall Agenda',
      userEmail: user?.email
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg hover:shadow-xl transition-all duration-200">
          <MessageSquare className="w-4 h-4 mr-2" />
          Suggest Overall Changes
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Overall Agenda Suggestion</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <Textarea
            placeholder="Share your suggestions for the overall summit agenda structure, timing, or content..."
            value={suggestion}
            onChange={(e) => setSuggestion(e.target.value)}
            className="min-h-[150px]"
          />
          <Button 
            onClick={handleSubmit} 
            className="w-full"
            disabled={!suggestion.trim() || submitSuggestionMutation.isPending}
          >
            {submitSuggestionMutation.isPending ? "Submitting..." : "Submit Suggestion"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Session Suggestion Component
function SessionSuggestionForm({ item, onClose }: { item: AgendaItem; onClose: () => void }) {
  const [suggestion, setSuggestion] = useState('');
  const { toast } = useToast();
  const { user, canMakeSuggestions } = useAuth();

  // Don't render if user can't make suggestions
  if (!canMakeSuggestions) {
    return null;
  }

  const submitSuggestionMutation = useMutation({
    mutationFn: async (suggestionData: any) => {
      return await apiRequest("/api/suggestions", {
        method: "POST",
        body: JSON.stringify(suggestionData),
      });
    },
    onSuccess: () => {
      toast({
        title: "Suggestion Submitted",
        description: `Your suggestion for "${item.title}" has been submitted successfully.`,
      });
      setSuggestion('');
      onClose();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to submit suggestion. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = () => {
    if (!suggestion.trim()) return;
    
    submitSuggestionMutation.mutate({
      type: 'session',
      suggestion: suggestion.trim(),
      sessionTitle: item.title,
      sessionId: item.id,
      userEmail: user?.email
    });
  };

  return (
    <div className="border-t border-slate-100 pt-4">
      <h4 className="font-semibold text-slate-800 mb-3 flex items-center">
        <MessageSquare className="w-4 h-4 mr-2 text-blue-500" />
        Suggest Changes for This Session
      </h4>
      <div className="space-y-3">
        <Textarea
          placeholder={`Share your suggestions for "${item.title}"...`}
          value={suggestion}
          onChange={(e) => setSuggestion(e.target.value)}
          className="min-h-[100px] text-sm"
        />
        <div className="flex space-x-2">
          <Button 
            onClick={handleSubmit} 
            size="sm"
            disabled={!suggestion.trim() || submitSuggestionMutation.isPending}
            className="flex-1"
          >
            <Send className="w-3 h-3 mr-1" />
            {submitSuggestionMutation.isPending ? "Submitting..." : "Submit Suggestion"}
          </Button>
          <Button variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </div>
  );
}

// Sortable Item Component
interface SortableItemProps {
  item: AgendaItem;
  startTime: string;
  endTime: string;
  isExpanded: boolean;
  editingItem: string | null;
  editingField: string | null;
  editValue: string;
  onToggleExpanded: (id: string) => void;
  onStartEdit: (item: AgendaItem, field: string) => void;
  onSaveEdit: () => void;
  onCancelEdit: () => void;
  onDelete: (item: AgendaItem) => void;
  setEditValue: (value: string) => void;
  onTimeUpdate: (item: AgendaItem, field: 'startTime' | 'endTime' | 'duration', value: string) => void;
  isReadOnly?: boolean;
}

function SortableItem({
  item,
  startTime,
  endTime,
  isExpanded,
  editingItem,
  editingField,
  editValue,
  onToggleExpanded,
  onStartEdit,
  onSaveEdit,
  onCancelEdit,
  onDelete,
  setEditValue,
  onTimeUpdate,
  isReadOnly = false
}: SortableItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id.toString() });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const getItemColorClass = (color: string = 'blue') => {
    const colorClasses = {
      blue: 'bg-blue-500',
      emerald: 'bg-emerald-500', 
      amber: 'bg-amber-500',
      purple: 'bg-purple-500',
      indigo: 'bg-indigo-500'
    };
    return colorClasses[color as keyof typeof colorClasses] || 'bg-blue-500';
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`agenda-item-tile group relative bg-white rounded-lg p-3 border border-slate-200 transition-shadow duration-200 hover:shadow-lg cursor-pointer`}
      onClick={() => onToggleExpanded(item.id.toString())}
    >
      {!isReadOnly && (
        <span 
          className="drag-handle absolute top-2 right-2 text-slate-400 hover:text-tangoo-primary cursor-grab active:cursor-grabbing opacity-0 group-hover:opacity-100"
          {...attributes}
          {...listeners}
        >
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 16 16">
            <path d="M7 2a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0zM7 5a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0zM7 8a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm-3 3a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm-3 3a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0z"/>
          </svg>
        </span>
      )}
      
      <div className="agenda-tile-title-container w-full h-full flex items-center justify-center">
        {editingItem === item.id.toString() && editingField === 'title' ? (
          <div className="flex items-center space-x-2 w-full">
            <Input
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              className="agenda-tile-title-edit font-semibold text-slate-700"
              onKeyDown={(e) => {
                if (e.key === 'Enter') onSaveEdit();
                if (e.key === 'Escape') onCancelEdit();
              }}
              autoFocus
            />
            <button onClick={onSaveEdit} className="text-green-600 hover:text-green-800 flex-shrink-0">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
              </svg>
            </button>
            <button onClick={onCancelEdit} className="text-red-600 hover:text-red-800 flex-shrink-0">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path>
              </svg>
            </button>
          </div>
        ) : (
          <h3 
            className="agenda-tile-title font-semibold text-slate-700 text-center"
            onClick={!isReadOnly ? (e) => {
              e.stopPropagation();
              onStartEdit(item, 'title');
            } : undefined}
          >
            {item.title}
          </h3>
        )}
      </div>
    </div>
  );
}

export default function AgendaBoard({ 
  agendaItems = [], 
  isReadOnly = false,
  onAddSession,
  onEditSession,
  onContextualTimeEdit,
  currentVersion = 'all',
  onDownloadPDF,
  onDataChange
}: AgendaBoardProps) {
  const { canEditContent, canMakeSuggestions, user } = useAuth();
  const { toast } = useToast();



  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());
  const [editingItem, setEditingItem] = useState<string | null>(null);
  const [editingField, setEditingField] = useState<string | null>(null);
  const [editValue, setEditValue] = useState<string>('');
  const [summitView, setSummitView] = useState<'full' | 'core'>('full');
  const [editMode, setEditMode] = useState<{ itemId: string; dayId: string } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [draggedItem, setDraggedItem] = useState<AgendaItem | null>(null);
  
  // Click-based popover system state
  const [fixedPopover, setFixedPopover] = useState<{itemId: number, dayId: string, rect: DOMRect} | null>(null);
  const [showSuggestionForm, setShowSuggestionForm] = useState<boolean>(false);
  const [editingTile, setEditingTile] = useState<{itemId: number, dayId: string} | null>(null);
  const [tileFormData, setTileFormData] = useState<{
    startTime?: string;
    endTime?: string;
    facilitator?: string;
    objectives?: string;
    description?: string;
    clickupUrl?: string;
    notesUrl?: string;
    slidesUrl?: string;
  }>({});
  const [editFormData, setEditFormData] = useState<Partial<AgendaItem>>({});
  const queryClient = useQueryClient();

  // Enhanced tile hover system functions
  const enterEditMode = (itemId: number, dayId: string, item: AgendaItem) => {
    setEditingTile({ itemId, dayId });
    setTileFormData({
      startTime: item.startTime || '',
      endTime: item.endTime || '',
      facilitator: item.facilitator || '',
      objectives: item.objective || '',
      description: item.description || '',
      clickupUrl: '', // These would come from a resources field if implemented
      notesUrl: '',
      slidesUrl: ''
    });
  };

  const saveTileEdit = async () => {
    if (!editingTile) return;
    
    try {
      const dataToSave = {
        startTime: tileFormData.startTime || '',
        endTime: tileFormData.endTime || '',
        facilitator: (tileFormData.facilitator || '').trim(),
        objective: (tileFormData.objectives || '').trim(),
        description: (tileFormData.description || '').trim(),
      };

      await apiRequest(`/api/agenda/${editingTile.itemId}`, {
        method: 'PUT',
        body: JSON.stringify(dataToSave)
      });
      
      // CRITICAL: Complete cache invalidation and immediate fresh data fetch
      console.log('🔄 Session updated, forcing complete cache refresh');
      
      // Trigger parent refresh for immediate UI update
      if (onDataChange) {
        onDataChange();
      }
      
      // Force immediate local update and refresh
      queryClient.clear();
      await queryClient.invalidateQueries({ queryKey: ['/api/agenda'] });
      await queryClient.refetchQueries({ queryKey: ['/api/agenda'] });
      setForceRenderKey(Date.now());
      
      console.log('🔄 Tile edit saved - implementing page refresh for consistency');
      
      // Close popover and clear editing states immediately
      setEditingTile(null);
      setTileFormData({});
      setFixedPopover(null);
      
      // Clear cache and refresh page for fresh data
      queryClient.clear();
      console.log('✅ Session updated successfully - refreshing display...');
      
      // SMOOTH popover edit strategy - background update only
      console.log('🔄 Popover edit - background refresh');
      queryClient.invalidateQueries({ queryKey: ['/api/agenda'] });
      queryClient.refetchQueries({ queryKey: ['/api/agenda'] });
      
      toast({
        title: "Success",
        description: "Session updated successfully",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to save changes",
        variant: "destructive",
      });
    }
  };

  const cancelTileEdit = () => {
    setEditingTile(null);
    setTileFormData({});
  };

  // Delete item function
  const handleDeleteItem = async (itemId: number) => {
    try {
      console.log(`🗑️ Deleting agenda item ${itemId}`);
      
      await apiRequest(`/api/agenda/${itemId}`, {
        method: 'DELETE'
      });
      
      console.log('✅ Successfully deleted item, refreshing UI');
      
      // SMOOTH deletion strategy - no visual interruption
      console.log('🔄 Smooth deletion strategy - background update');
      
      // 1. Optimistic update for immediate visual feedback
      queryClient.setQueryData(['/api/agenda'], (oldData: AgendaItem[] | undefined) => {
        if (!oldData) return oldData;
        return oldData.filter(item => item.id !== itemId);
      });
      
      // 2. Silently invalidate and refetch data in background
      queryClient.invalidateQueries({ queryKey: ['/api/agenda'] });
      queryClient.refetchQueries({ queryKey: ['/api/agenda'] });
      
      // 3. NO force re-render or parent refresh to avoid visual interruption
      setEditMode(null);
      setFixedPopover(null);
      
      toast({
        title: "Success",
        description: "Session deleted successfully",
      });
    } catch (error) {
      console.error('Failed to delete agenda item:', error);
      toast({
        title: "Error",
        description: "Failed to delete session",
        variant: "destructive",
      });
    }
  };

  // Close popover when clicking outside
  const handleOutsideClick = (e: MouseEvent) => {
    // Don't close popover if we're in edit mode
    if (editMode) return;
    
    const target = e.target as Element;
    if (!target.closest('.tile-popover') && !target.closest('.agenda-tile')) {
      setFixedPopover(null);
      setEditingTile(null);
    }
  };

  // Add click outside listener
  useEffect(() => {
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Utility functions for time calculations
  const calculateEndTime = (startTime: string, duration: number): string => {
    if (!startTime || typeof startTime !== 'string') return '';
    const [hours, minutes] = startTime.split(':').map(Number);
    const totalMinutes = hours * 60 + minutes + duration;
    const endHours = Math.floor(totalMinutes / 60);
    const endMinutes = totalMinutes % 60;
    return `${endHours.toString().padStart(2, '0')}:${endMinutes.toString().padStart(2, '0')}`;
  };

  const calculateDuration = (startTime: string, endTime: string): number => {
    if (!startTime || !endTime || typeof startTime !== 'string' || typeof endTime !== 'string') return 0;
    const [startHours, startMinutes] = startTime.split(':').map(Number);
    const [endHours, endMinutes] = endTime.split(':').map(Number);
    const startTotalMinutes = startHours * 60 + startMinutes;
    const endTotalMinutes = endHours * 60 + endMinutes;
    return endTotalMinutes - startTotalMinutes;
  };

  // Handle edit form changes with automatic calculations
  const handleEditFormChange = (field: string, value: string | number) => {
    setEditFormData(prev => {
      const updated = { ...prev, [field]: value };
      
      // Auto-calculate based on changes
      if (field === 'duration' && updated.startTime) {
        updated.endTime = calculateEndTime(updated.startTime, Number(value));
      } else if (field === 'startTime' && updated.duration) {
        updated.endTime = calculateEndTime(value as string, updated.duration);
      } else if (field === 'endTime' && updated.startTime) {
        updated.duration = calculateDuration(updated.startTime, value as string);
      }
      
      return updated;
    });
  };



  // Save edit form data - supports both standard and version-specific editing
  const saveEditForm = async () => {
    if (!editMode) return;
    
    console.log('🚀 Starting save with edit mode:', editMode);
    
    try {
      // Check if this is version-specific editing
      if (editMode.version && (editMode.version === 'v1' || editMode.version === 'v2')) {
        console.log(`🎯 Version-specific save for ${editMode.version}`);
        
        // 1. First, save timing data using timing API
        const timingData = {
          day: editFormData.dayId || '',
          startTime: editFormData.startTime || '',
          endTime: editFormData.endTime || '',
          duration: editFormData.duration || '30'
        };
        
        console.log('📋 Timing data to save:', timingData);
        
        try {
          const timingResponse = await fetch(`/api/agenda/${editMode.itemId}/timing`, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              version: editMode.version,
              timing: timingData
            })
          });

          console.log('📡 Timing API response status:', timingResponse.status, timingResponse.statusText);

          if (!timingResponse.ok) {
            const errorText = await timingResponse.text();
            console.error('❌ Timing API Error:', timingResponse.status, errorText);
            throw new Error(`Failed to update timing: ${timingResponse.status} ${errorText}`);
          }

          const timingResponseData = await timingResponse.json();
          console.log('✅ Timing API call successful:', timingResponseData);
        } catch (fetchError) {
          console.error('❌ Timing fetch failed:', fetchError);
          throw fetchError;
        }
        
        // 2. Then, save shared information using standard API
        const sharedData = {
          title: (editFormData.title || '').trim(),
          objective: (editFormData.objective || '').trim(),
          description: (editFormData.description || '').trim(),
          facilitator: (editFormData.facilitator || '').trim(),
          location: (editFormData.location || '').trim(),
          clickupUrl: editFormData.clickupUrl || '',
          notesUrl: editFormData.notesUrl || '',
          slidesUrl: editFormData.slidesUrl || '',
          color: editFormData.color || 'blue',
        };
        
        console.log('📋 Shared data to save:', sharedData);
        
        try {
          const sharedResponse = await fetch(`/api/agenda/${editMode.itemId}`, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(sharedData)
          });

          console.log('📡 Shared API response status:', sharedResponse.status, sharedResponse.statusText);

          if (!sharedResponse.ok) {
            const errorText = await sharedResponse.text();
            console.error('❌ Shared API Error:', sharedResponse.status, errorText);
            throw new Error(`Failed to update shared info: ${sharedResponse.status} ${errorText}`);
          }

          const sharedResponseData = await sharedResponse.json();
          console.log('✅ Shared API call successful:', sharedResponseData);
        } catch (fetchError) {
          console.error('❌ Shared fetch failed:', fetchError);
          throw fetchError;
        }
        
      } else {
        console.log('🔄 Standard save for general editing');
        
        // Prepare the data with proper field mapping and ensure proper types
        const dataToSave = {
          title: (editFormData.title || '').trim(),
          duration: Number(editFormData.duration) || 0,
          startTime: editFormData.startTime || '',
          endTime: editFormData.endTime || '',
          objective: (editFormData.objective || '').trim(),
          description: (editFormData.description || '').trim(),
          facilitator: (editFormData.facilitator || '').trim(),
          location: (editFormData.location || '').trim(),
          dayId: editFormData.dayId || '',
          clickupUrl: editFormData.clickupUrl || '',
          notesUrl: editFormData.notesUrl || '',
          slidesUrl: editFormData.slidesUrl || '',
          color: editFormData.color || 'blue',
        };

        console.log('Saving agenda item:', dataToSave);

        try {
          const response = await fetch(`/api/agenda/${editMode.itemId}`, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(dataToSave)
          });

          console.log('📡 Fetch response status:', response.status, response.statusText);

          if (!response.ok) {
            const errorText = await response.text();
            console.error('❌ API Error:', response.status, errorText);
            throw new Error(`Failed to update item: ${response.status} ${errorText}`);
          }

          const responseData = await response.json();
          console.log('✅ API call successful:', responseData);
        } catch (fetchError) {
          console.error('❌ Fetch failed:', fetchError);
          throw fetchError;
        }
      }
      
      // Simple success handling - just close edit mode and show success
      setEditMode(null);
      setEditFormData({});
      
      toast({
        title: "Success",
        description: "Session updated successfully",
      });
      
      // SMOOTH refresh strategy - no visual interruption
      console.log('🔄 Smooth refresh strategy - background update');
      
      // 1. Silently invalidate and refetch data in background
      queryClient.invalidateQueries({ queryKey: ['/api/agenda'] });
      queryClient.refetchQueries({ queryKey: ['/api/agenda'] });
      
      // 2. Also invalidate version-specific caches if this was version editing
      if (editMode.version) {
        queryClient.invalidateQueries({ queryKey: [`/api/agenda/version/${editMode.version}`] });
        queryClient.refetchQueries({ queryKey: [`/api/agenda/version/${editMode.version}`] });
        
        // 3. Force calendar grid repositioning for version-specific timing changes
        console.log('🎯 Version-specific timing change - forcing calendar repositioning');
        setForceRenderKey(Date.now());
        
        // Trigger parent refresh for immediate visual update
        if (onDataChange) {
          onDataChange();
        }
      }
      
      console.log('✅ Simple refresh completed');
      
      console.log('✅ Save process completed');
      
    } catch (error) {
      console.error('❌ Save failed:', error);
      
      // Simple error handling - NO NAVIGATION
      setEditMode(null);
      setEditFormData({});
      setFixedPopover(null);
      
      toast({
        title: "Error",
        description: "Failed to save changes",
        variant: "destructive",
      });
    }
  };

  // Drag and drop sensors
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Group agenda items by day - force refresh with current timestamp  
  const [forceRenderKey, setForceRenderKey] = useState(0);
  
  // Smooth dependency on agendaItems - no forced re-renders
  useEffect(() => {
    if (agendaItems) {
      console.log('📊 AgendaItems changed, smooth update');
      
      // Allow natural React re-render without forcing keys
    }
  }, [agendaItems]);
  
  // Track render key changes for debugging only
  useEffect(() => {
    console.log('🔑 ForceRenderKey changed:', forceRenderKey);
  }, [forceRenderKey]);
  const [isUpdating, setIsUpdating] = useState(false);
  
  // Expose force update function globally for session creation
  useEffect(() => {
    window.agendaBoardForceUpdate = () => {
      setForceRenderKey(Date.now());
    };
    return () => {
      delete window.agendaBoardForceUpdate;
    };
  }, []);
  
  const agendaByDay = useMemo(() => {
    console.log('🔄 REBUILDING agendaByDay with', agendaItems?.length || 0, 'items at', new Date().toISOString(), 'renderKey:', forceRenderKey);
    
    // Debug raw agendaItems to see if UI Test Session is there
    if (agendaItems) {
      const testSession = agendaItems.find((item: any) => item.title === 'UI Test Session');
      console.log('🔍 Raw agendaItems contains UI Test Session:', !!testSession);
      if (testSession) {
        console.log('🎯 UI Test Session raw data:', testSession);
      }
    }
    
    if (!agendaItems) return {};
    
    // Force fresh object creation to prevent stale references
    const freshItems = JSON.parse(JSON.stringify(agendaItems));
    console.log('🔄 Using fresh items copy to prevent stale data');
    
    const grouped: { [key: string]: { title: string; startTime: string; items: AgendaItem[] } } = {};
    
    const dayTitles = {
      'day-1': 'Day 1: Sep 9',
      'day-2': 'Day 2: Sep 10', 
      'day-3': 'Day 3: Sep 11',
      'day-4': 'Day 4: Sep 12',
      'day-5': 'Day 5: Sep 13'
    };
    
    const dayStartTimes = {
      'day-1': '16:30',
      'day-2': '08:00',
      'day-3': '09:30', 
      'day-4': '09:00',
      'day-5': '09:30'
    };
    
    freshItems.forEach((item: any) => {
      console.log(`📋 Processing fresh item: ${item.title} - startTime: ${item.startTime}, color: ${item.color}, objective: ${item.objective}`);
      
      // Use version-specific dayId if available and viewing that version
      let dayIdToUse = item.dayId; // Default to base dayId
      if (currentVersion === 'v1' && item.dayIdV1) {
        dayIdToUse = item.dayIdV1;
      } else if (currentVersion === 'v2' && item.dayIdV2) {
        dayIdToUse = item.dayIdV2;
      }
      
      // Debug the specific test item
      if (item.title === 'TEST') {
        console.log('🎯 TEST session in agendaByDay building:', {
          id: item.id,
          title: item.title,
          startTime: item.startTime,
          startTimeV1: item.startTimeV1,
          startTimeV2: item.startTimeV2,
          dayId: item.dayId,
          dayIdV1: item.dayIdV1,
          dayIdV2: item.dayIdV2,
          dayIdToUse: dayIdToUse,
          currentVersion: currentVersion,
          renderKey: forceRenderKey
        });
      }
      
      if (!grouped[dayIdToUse]) {
        grouped[dayIdToUse] = {
          title: dayTitles[dayIdToUse as keyof typeof dayTitles] || dayIdToUse,
          startTime: dayStartTimes[dayIdToUse as keyof typeof dayStartTimes] || '09:00',
          items: []
        };
      }
      grouped[dayIdToUse].items.push(item);
    });
    
    // Sort items by position within each day
    Object.values(grouped).forEach(day => {
      day.items.sort((a, b) => a.position - b.position);
    });
    
    console.log('✅ Built agendaByDay with renderKey:', forceRenderKey, grouped);
    return grouped;
  }, [agendaItems, forceRenderKey]);

  // Delete mutation with optimistic update
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest('DELETE', `/api/agenda/${id}`);
    },
    onMutate: async (deletedId: number) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['/api/agenda'] });
      
      // Snapshot the previous value
      const previousAgenda = queryClient.getQueryData(['/api/agenda']);
      
      // Optimistically remove the item
      queryClient.setQueryData(['/api/agenda'], (old: AgendaItem[] | undefined) => {
        return old?.filter(item => item.id !== deletedId) || [];
      });
      
      return { previousAgenda };
    },
    onError: (err, deletedId, context) => {
      // Rollback on error
      if (context?.previousAgenda) {
        queryClient.setQueryData(['/api/agenda'], context.previousAgenda);
      }
      setForceRenderKey(prev => prev + 1);
    },
    onSettled: async () => {
      // Force immediate UI updates
      setForceRenderKey(Date.now());
      await queryClient.invalidateQueries({ queryKey: ['/api/agenda'] });
      await queryClient.refetchQueries({ queryKey: ['/api/agenda'] });
      
      // Trigger parent refresh
      if (onDataChange) {
        onDataChange();
        setTimeout(() => onDataChange(), 100);
      }
    }
  });

  // Update mutation with immediate UI refresh
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<AgendaItem> }) => {
      return await apiRequest('PUT', `/api/agenda/${id}`, data);
    },
    onMutate: async ({ id, data }) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['/api/agenda'] });
      
      // Snapshot the previous value
      const previousAgenda = queryClient.getQueryData(['/api/agenda']);
      
      // Optimistically update the cache
      queryClient.setQueryData(['/api/agenda'], (old: AgendaItem[] | undefined) => {
        return old?.map(item => 
          item.id === id 
            ? { ...item, ...data }
            : item
        ) || [];
      });
      
      // Force visual re-render
      setForceRenderKey(prev => prev + 1);
      
      return { previousAgenda };
    },
    onError: (err, variables, context) => {
      // Rollback on error
      if (context?.previousAgenda) {
        queryClient.setQueryData(['/api/agenda'], context.previousAgenda);
      }
      setForceRenderKey(prev => prev + 1);
    },
    onSuccess: async () => {
      console.log('🚀 Update mutation success - forcing parent refresh');
      
      // Close editing states immediately
      setFixedPopover(null);
      setEditingTile(null);
      setEditMode(null);
      
      // CRITICAL: Force parent refresh FIRST before any other operations
      console.log('✅ Mutation success - checking for onDataChange callback:', !!onDataChange);
      if (onDataChange) {
        console.log('🔄 Calling parent data change callback NOW');
        onDataChange();
        console.log('✅ Parent data change callback completed');
      } else {
        console.error('❌ NO onDataChange callback available!');
      }
    },
    onSettled: async () => {
      // Secondary refresh as backup
      setForceRenderKey(Date.now());
      await queryClient.refetchQueries({ queryKey: ['/api/agenda'] });
    }
  });

  // Bulk position update mutation
  const updatePositionsMutation = useMutation({
    mutationFn: async (updates: { id: number; position: number }[]) => {
      return await apiRequest('POST', '/api/agenda/reorder', { updates });
    },
    onSuccess: async () => {
      setForceRenderKey(prev => prev + 1);
      queryClient.removeQueries({ queryKey: ['/api/agenda'] });
      await queryClient.refetchQueries({ queryKey: ['/api/agenda'] });
    }
  });

  const toggleExpanded = (itemId: string) => {
    const newExpanded = new Set(expandedItems);
    if (newExpanded.has(itemId)) {
      newExpanded.delete(itemId);
    } else {
      newExpanded.add(itemId);
    }
    setExpandedItems(newExpanded);
  };

  const handleDelete = (item: AgendaItem) => {
    if (isReadOnly) return; // Disable deletion in read-only mode
    if (window.confirm(`Are you sure you want to delete "${item.title}"?`)) {
      deleteMutation.mutate(item.id);
    }
  };

  const startEdit = (item: AgendaItem, field: string) => {
    if (isReadOnly) return; // Disable editing in read-only mode
    setEditingItem(item.id.toString());
    setEditingField(field);
    if (field === 'duration') {
      setEditValue(item.duration.toString());
    } else if (field === 'startTime') {
      // Use stored start time or calculate from day schedule
      const currentStartTime = item.startTime || calculateItemStartTime(item);
      setEditValue(formatTimeForInput(currentStartTime));
    } else if (field === 'endTime') {
      // Use stored end time or calculate from start time + duration
      const currentEndTime = item.endTime || calculateItemEndTime(item);
      setEditValue(formatTimeForInput(currentEndTime));
    } else {
      setEditValue(item[field as keyof AgendaItem] as string || '');
    }
  };

  // Helper functions to calculate times
  const calculateItemStartTime = (item: AgendaItem): string => {
    if (item.startTime) return item.startTime;
    // Calculate based on day schedule and position
    const dayData = agendaByDay[item.dayId];
    if (!dayData) return '09:00';
    
    let currentTime = timeToMinutes(dayData.startTime);
    const dayItems = dayData.items.sort((a, b) => a.position - b.position);
    
    for (const dayItem of dayItems) {
      if (dayItem.id === item.id) break;
      currentTime += dayItem.duration;
    }
    
    return minutesToTime(currentTime);
  };

  const calculateItemEndTime = (item: AgendaItem): string => {
    const startTime = calculateItemStartTime(item);
    return calculateEndTime(startTime, item.duration);
  };

  // Handle bidirectional time updates
  const handleTimeUpdate = (item: AgendaItem, field: 'startTime' | 'endTime' | 'duration', value: string) => {
    let updateData: any = {};
    
    if (field === 'duration') {
      const newDuration = parseInt(value);
      if (isNaN(newDuration) || newDuration <= 0) return;
      
      updateData.duration = newDuration;
      
      // Rule B: Duration change updates end time (keep start time fixed)
      if (item.startTime) {
        updateData.endTime = calculateEndTime(item.startTime, newDuration);
      }
    } else if (field === 'startTime') {
      if (!isValidTime(value)) return;
      
      updateData.startTime = value;
      
      // Rule A: Start time change updates duration (keep end time fixed)
      if (item.endTime) {
        const newDuration = calculateDuration(value, item.endTime);
        if (newDuration > 0) {
          updateData.duration = newDuration;
        }
      } else {
        // If no end time stored, update end time based on duration
        updateData.endTime = calculateEndTime(value, item.duration);
      }
    } else if (field === 'endTime') {
      if (!isValidTime(value)) return;
      
      updateData.endTime = value;
      
      // Rule A: End time change updates duration (keep start time fixed)
      const currentStartTime = item.startTime || calculateItemStartTime(item);
      const newDuration = calculateDuration(currentStartTime, value);
      if (newDuration > 0) {
        updateData.duration = newDuration;
        if (!item.startTime) {
          updateData.startTime = currentStartTime;
        }
      }
    }
    
    // Apply the update
    updateMutation.mutate({ 
      id: item.id, 
      data: updateData
    });
  };

  const saveEdit = () => {
    if (editingItem && editingField) {
      let updateData: any = {};
      if (editingField === 'duration') {
        const newDuration = parseInt(editValue);
        if (isNaN(newDuration) || newDuration <= 0) {
          alert('Please enter a valid duration (positive number)');
          return;
        }
        updateData[editingField] = newDuration;
      } else {
        updateData[editingField] = editValue;
      }
      
      updateMutation.mutate({ 
        id: parseInt(editingItem), 
        data: updateData
      });
      setEditingItem(null);
      setEditingField(null);
      setEditValue('');
    }
  };

  const cancelEdit = () => {
    setEditingItem(null);
    setEditingField(null);
    setEditValue('');
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (active.id !== over?.id) {
      const activeItem = agendaItems.find(item => item.id.toString() === active.id);
      const overItem = agendaItems.find(item => item.id.toString() === over?.id);
      
      if (activeItem && overItem && activeItem.dayId === overItem.dayId) {
        const dayItems = agendaByDay[activeItem.dayId].items;
        const oldIndex = dayItems.findIndex(item => item.id === activeItem.id);
        const newIndex = dayItems.findIndex(item => item.id === overItem.id);
        
        if (oldIndex !== newIndex) {
          const reorderedItems = arrayMove(dayItems, oldIndex, newIndex);
          
          // Update positions for all items in this day
          const updates = reorderedItems.map((item, index) => ({
            id: item.id,
            position: index
          }));
          
          updatePositionsMutation.mutate(updates);
        }
      }
    }
  };

  // Fetch session colors from API
  const { data: sessionColors = [] } = useQuery<SessionColor[]>({
    queryKey: ['/api/session-colors/active']
  });

  const getItemColorClass = (color: string = 'blue') => {
    const sessionColor = sessionColors.find(c => c.id === color);
    return sessionColor ? sessionColor.bgClass : 'bg-blue-500';
  };

  const getItemGradients = (color: string = 'blue') => {
    const sessionColor = sessionColors.find(c => c.id === color);
    return sessionColor ? {
      from: sessionColor.primaryColor,
      to: sessionColor.secondaryColor
    } : {
      from: '#3B82F6',
      to: '#1D4ED8'
    };
  };

  const timeToMinutes = (time: string) => {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  };

  const minutesToTime = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
  };

// Removed old renderAgendaItem function - replaced with SortableItem component

  const renderDay = (dayId: string, dayData: any) => {
    let currentTime = timeToMinutes(dayData.startTime);
    const itemIds = dayData.items.map((item: AgendaItem) => item.id.toString());
    
    if (isReadOnly) {
      // In read-only mode, disable drag and drop
      return (
        <div key={dayId} className="space-y-2">
          {dayData.items.map((item: AgendaItem) => {
            // Use stored times if available, otherwise calculate from schedule
            const startTimeStr = item.startTime || minutesToTime(currentTime);
            const endTimeStr = item.endTime || minutesToTime(currentTime + item.duration);
            const isExpanded = expandedItems.has(item.id.toString());
            
            const element = (
              <SortableItem
                key={item.id}
                item={item}
                startTime={startTimeStr}
                endTime={endTimeStr}
                isExpanded={isExpanded}
                editingItem={editingItem}
                editingField={editingField}
                editValue={editValue}
                onToggleExpanded={toggleExpanded}
                onStartEdit={startEdit}
                onSaveEdit={saveEdit}
                onCancelEdit={cancelEdit}
                onDelete={handleDelete}
                setEditValue={setEditValue}
                onTimeUpdate={handleTimeUpdate}
                isReadOnly={isReadOnly}
              />
            );
            
            // Update currentTime for next item - use stored time if available for better accuracy
            if (item.endTime) {
              currentTime = timeToMinutes(item.endTime);
            } else {
              currentTime += item.duration;
            }
            return element;
          })}
        </div>
      );
    }
    
    return (
      <DndContext 
        sensors={sensors} 
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={itemIds} strategy={verticalListSortingStrategy}>
          <div key={dayId} className="space-y-2">
            {dayData.items.map((item: AgendaItem) => {
              // Use stored times if available, otherwise calculate from schedule
              const startTimeStr = item.startTime || minutesToTime(currentTime);
              const endTimeStr = item.endTime || minutesToTime(currentTime + item.duration);
              const isExpanded = expandedItems.has(item.id.toString());
              
              const element = (
                <SortableItem
                  key={item.id}
                  item={item}
                  startTime={startTimeStr}
                  endTime={endTimeStr}
                  isExpanded={isExpanded}
                  editingItem={editingItem}
                  editingField={editingField}
                  editValue={editValue}
                  onToggleExpanded={toggleExpanded}
                  onStartEdit={startEdit}
                  onSaveEdit={saveEdit}
                  onCancelEdit={cancelEdit}
                  onDelete={handleDelete}
                  setEditValue={setEditValue}
                  onTimeUpdate={handleTimeUpdate}
                  isReadOnly={isReadOnly}
                />
              );
              
              // Update currentTime for next item - use stored time if available for better accuracy
              if (item.endTime) {
                currentTime = timeToMinutes(item.endTime);
              } else {
                currentTime += item.duration;
              }
              return element;
            })}
          </div>
        </SortableContext>
      </DndContext>
    );
  };



  // Sort days in chronological order for full view
  const sortedDays = Object.entries(agendaByDay).sort(([dayIdA], [dayIdB]) => {
    const dayOrder = ['day-1', 'day-2', 'day-3', 'day-4', 'day-5'];
    return dayOrder.indexOf(dayIdA) - dayOrder.indexOf(dayIdB);
  });

  // Calculate total duration for each day for proportional sizing
  const dayDurations = sortedDays.map(([dayId, dayData]) => {
    const totalMinutes = dayData.items?.reduce((sum: number, item: any) => sum + item.duration, 0) || 0;
    return { dayId, totalMinutes, ...dayData };
  });
  
  const maxDuration = Math.max(...dayDurations.map(d => d.totalMinutes));
  
  // Premium view filtering
  const filteredDays = summitView === 'core' 
    ? dayDurations.filter(day => ['day-2', 'day-3', 'day-4'].includes(day.dayId))
    : dayDurations;

  return (
    <div key={`agenda-board-complete-${forceRenderKey}-${JSON.stringify(agendaItems?.slice(0, 3)?.map(i => i.startTime))}`} className="bg-gradient-to-br from-slate-50 to-blue-50/30 h-full flex flex-col">
      {/* Unified Sticky Header Container */}
      <div className="sticky z-40 bg-white" style={{ top: 'var(--header-height, 0px)' }}>
        {/* Premium Executive Header */}
        <div className="bg-white/80 backdrop-blur-sm px-8 py-6 flex-shrink-0">
          <div className="flex items-center justify-between">
          <div className="flex items-center space-x-6">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-gradient-to-br from-tangoo-primary to-tangoo-secondary rounded-xl flex items-center justify-center shadow-lg">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Tangoo Sync Summit 2025</h1>
                <p className="text-sm text-slate-600 mt-0.5">Strategic Planning Calendar</p>
              </div>
            </div>
            
            {/* Premium View Selector */}
            <div className="flex items-center space-x-3">
              <div className="bg-white border border-slate-200 rounded-xl p-1 shadow-sm">
                <button
                  onClick={() => setSummitView('full')}
                  className={`px-4 py-2 rounded-lg text-sm transition-all ${
                    summitView === 'full' 
                      ? 'bg-slate-100 text-black font-bold shadow-md border border-slate-300' 
                      : 'text-slate-900 font-medium hover:bg-slate-50 hover:font-semibold'
                  }`}
                >
                  Complete View • 5 Days
                </button>
                <button
                  onClick={() => setSummitView('core')}
                  className={`px-4 py-2 rounded-lg text-sm transition-all ${
                    summitView === 'core' 
                      ? 'bg-slate-100 text-black font-bold shadow-md border border-slate-300' 
                      : 'text-slate-900 font-medium hover:bg-slate-50 hover:font-semibold'
                  }`}
                >
                  Core Summit (3 Days)
                </button>
              </div>
            </div>
            
            {/* Overall Agenda Suggestion Button for Contributors */}
            {canMakeSuggestions && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-2">
                <OverallSuggestionDialog />
              </div>
            )}

          </div>

          {/* Action Buttons */}
          <div className="flex items-center space-x-3">
            {canEditContent && onAddSession && (
              <Button
                onClick={onAddSession}
                className="bg-tangoo-primary text-white shadow-md hover:bg-tangoo-primary/90"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Session
              </Button>
            )}
            {onDownloadPDF && (
              <Button
                onClick={onDownloadPDF}
                variant="outline"
                className="border-tangoo-primary text-tangoo-primary hover:bg-tangoo-primary hover:text-white"
              >
                <FileText className="w-4 h-4 mr-2" />
                Download PDF
              </Button>
            )}
          </div>

        </div>
        </div>
        
        {/* Day Headers Row */}
        <div className="bg-white border-b border-slate-200/60 shadow-sm">
          <div className="grid" style={{ 
            gridTemplateColumns: `64px ${Array(filteredDays.length).fill('1fr').join(' ')}`
          }}>
            {/* Time Column Header */}
            <div className="h-16 border-r border-slate-200/60 bg-white/80 flex items-center justify-center">
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Time</div>
            </div>
            
            {/* Day Headers */}
            {filteredDays.map((dayInfo) => (
              <div key={dayInfo.dayId} className="h-16 border-r border-slate-200/60 bg-white/90 backdrop-blur-sm px-4 py-3 flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-3 h-3 bg-gradient-to-br from-tangoo-primary to-tangoo-secondary rounded-full shadow-sm"></div>
                  <div>
                    <div className="font-bold text-slate-900 text-sm">{dayInfo.title}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {dayInfo.items?.length || 0} sessions • {Math.round(dayInfo.totalMinutes / 60 * 10) / 10}h
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      
      {/* Premium Executive Calendar Grid */}
      <div className="flex-1 overflow-auto bg-white/60 backdrop-blur-sm">
        <div className="grid shadow-inner relative" style={{ 
          minHeight: `${18 * 80 + 64}px`,
          gridTemplateColumns: `64px ${Array(filteredDays.length).fill('1fr').join(' ')}`
        }}>
          {/* Compact Time Column */}
          <div className="border-r border-slate-200/60 bg-gradient-to-b from-slate-50 to-slate-100/50">
            {Array.from({ length: 18 }, (_, i) => {
              const hour = 6 + i;
              const hourNumber = hour.toString();
              
              // Don't show the 6 AM label (first hour)
              const showTimeLabel = hour !== 6;
              
              return (
                <div key={hour} className="h-20 border-b border-slate-100/60 px-2 relative">
                  {/* Hour number only - centered on the hour line (skip 6) */}
                  {showTimeLabel && (
                    <div className="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
                      <div className="text-lg font-semibold text-slate-700 leading-none">
                        {hourNumber}
                      </div>
                    </div>
                  )}
                  {/* Horizontal line at the hour boundary */}
                  <div className="absolute top-0 right-0 w-2 h-px bg-slate-200"></div>
                </div>
              );
            })}
          </div>
          
          {/* Premium Day Columns */}
          {filteredDays.map((dayInfo) => (
            <div key={`day-${dayInfo.dayId}-${forceRenderKey}`} className="border-r border-slate-200/60 relative bg-gradient-to-b from-white to-slate-50/30 overflow-visible">
              
              {/* Refined Time Grid - Extended to 18 hours (6 AM to 11 PM) */}
              {Array.from({ length: 18 }, (_, i) => (
                <div key={i} className="h-20 border-b border-slate-100/40"></div>
              ))}
              
              {/* Premium Session Blocks - Precise Time-Based Positioning with Collision Detection */}
              {(() => {
                const pixelsPerHour = 80; // 80px per hour
                const pixelsPerMinute = pixelsPerHour / 60; // ~1.33px per minute
                const viewStartMinutes = 6 * 60; // 6:00 AM in minutes
                const minTileHeight = 40; // Minimum height for readability

                // Step 1: Calculate precise timing for each session - FORCE FRESH CONVERSION
                const sessionTimes = dayInfo.items?.map((item: any, index: number) => {
                  // CRITICAL: Force fresh object creation to avoid stale references
                  const freshItem = JSON.parse(JSON.stringify(item));
                  
                  let sessionStartTime;
                  let startTimeToUse = freshItem.startTime; // Default to base startTime
                  
                  // Use version-specific timing if available and viewing that version
                  if (currentVersion === 'v1' && freshItem.startTimeV1) {
                    startTimeToUse = freshItem.startTimeV1;
                  } else if (currentVersion === 'v2' && freshItem.startTimeV2) {
                    startTimeToUse = freshItem.startTimeV2;
                  }
                  
                  if (startTimeToUse && startTimeToUse !== '') {
                    // Force fresh time conversion - handle both string and number formats
                    if (typeof startTimeToUse === 'string') {
                      const [hours, minutes] = startTimeToUse.split(':').map(Number);
                      sessionStartTime = hours * 60 + (minutes || 0);
                    } else {
                      sessionStartTime = startTimeToUse;
                    }
                  } else {
                    // Calculate based on previous items
                    sessionStartTime = timeToMinutes(dayInfo.startTime);
                    for (let i = 0; i < index; i++) {
                      sessionStartTime += dayInfo.items[i].duration;
                    }
                  }
                  
                  console.log(`📍 Session "${freshItem.title}": startTime=${freshItem.startTime}, startTimeToUse=${startTimeToUse}, currentVersion=${currentVersion}, converted=${sessionStartTime} (${Math.floor(sessionStartTime/60)}:${(sessionStartTime%60).toString().padStart(2, '0')}), duration=${freshItem.duration}, color=${freshItem.color}, renderKey=${forceRenderKey}, itemId=${freshItem.id}`);
                  
                  // Debug specific item we're testing
                  if (freshItem.title === 'UI Test Session') {
                    console.log('🎯 UI Test Session DETAILED DEBUG:', {
                      originalStartTime: freshItem.startTime,
                      convertedStartTime: sessionStartTime,
                      renderKey: forceRenderKey,
                      itemData: freshItem
                    });
                  }
                  return {
                    ...freshItem,
                    index,
                    startTime: sessionStartTime,
                    endTime: sessionStartTime + freshItem.duration,
                    duration: freshItem.duration
                  };
                }) || [];

                // Step 2: Detect overlaps and create collision groups
                const overlapGroups: any[] = [];
                
                sessionTimes.forEach((session) => {
                  // Find existing group this session overlaps with
                  let targetGroup = overlapGroups.find(group => 
                    group.some((existingSession: any) => 
                      !(session.endTime <= existingSession.startTime || session.startTime >= existingSession.endTime)
                    )
                  );
                  
                  if (targetGroup) {
                    targetGroup.push(session);
                  } else {
                    // Create new group
                    overlapGroups.push([session]);
                  }
                });

                // Step 3: Calculate positioning for each group
                return overlapGroups.flatMap((group) => {
                  // Sort sessions in group by start time
                  group.sort((a: any, b: any) => a.startTime - b.startTime);
                  
                  // Calculate max concurrent sessions at any point in this group
                  const maxConcurrent = group.reduce((max: number, session: any) => {
                    const concurrent = group.filter((other: any) => 
                      other.startTime < session.endTime && other.endTime > session.startTime
                    ).length;
                    return Math.max(max, concurrent);
                  }, 1);

                  // Assign horizontal positions
                  const columnAssignments: number[] = [];
                  group.forEach((session: any, index: number) => {
                    // Find the first available column
                    let column = 0;
                    for (let col = 0; col < maxConcurrent; col++) {
                      const conflictExists = group.slice(0, index).some((prev: any, prevIndex: number) => {
                        return columnAssignments[prevIndex] === col && 
                               !(session.startTime >= prev.endTime || session.endTime <= prev.startTime);
                      });
                      if (!conflictExists) {
                        column = col;
                        break;
                      }
                    }
                    columnAssignments[index] = column;
                  });

                  // Render each session in the group
                  return group.map((session: any, groupIndex: number) => {
                    // Calculate precise positioning with forced recalculation
                    const minutesFromViewStart = Math.max(0, session.startTime - viewStartMinutes);
                    const topPosition = minutesFromViewStart * pixelsPerMinute;
                    const calculatedHeight = session.duration * pixelsPerMinute;
                    
                    // Debug positioning for mindfulness session
                    if (session.title?.includes('Mindfulness')) {
                      console.log(`🔧 POSITIONING for "${session.title}" (ID: ${session.id}):`, {
                        sessionStartTime: session.startTime,
                        viewStartMinutes,
                        minutesFromViewStart,
                        topPosition,
                        renderKey: forceRenderKey,
                        originalStartTimeFromItem: session.startTime ? `${Math.floor(session.startTime/60)}:${(session.startTime%60).toString().padStart(2, '0')}` : 'calculated',
                        tileKey: `tile-${session.id}-${forceRenderKey}-${session.startTime}-${session.facilitator || 'no-facilitator'}`
                      });
                    }
                    
                    // Special handling for 15-minute sessions - make them minimal
                    const is15MinSession = session.duration === 15;
                    const finalHeight = is15MinSession ? 20 : Math.max(minTileHeight, calculatedHeight);
                    
                    // Calculate horizontal positioning with CSS calc for precision
                    const tileWidthPercent = maxConcurrent > 1 ? `calc(100% / ${maxConcurrent} - 2px)` : 'calc(100% - 4px)';
                    const leftPositionPercent = maxConcurrent > 1 ? `calc((100% / ${maxConcurrent}) * ${columnAssignments[groupIndex]} + 2px)` : '2px';
                    
                    const isInEditMode = editMode?.itemId === session.id.toString() && editMode?.dayId === dayInfo.dayId;
                    
                    // Debug logging for edit mode
                    if (isInEditMode) {
                      console.log(`🔧 EDIT MODE Active for "${session.title}":`, {
                        sessionId: session.id,
                        editModeItemId: editMode?.itemId,
                        dayId: dayInfo.dayId,
                        editModeDayId: editMode?.dayId,
                        isInEditMode: isInEditMode
                      });
                    }
                    
                    return (
                      <div
                        key={`tile-${session.id}-${forceRenderKey}-${session.startTime}-${session.facilitator || 'no-facilitator'}`}
                        className={`absolute rounded-xl group cursor-pointer transition-all duration-500 ease-out border border-white/30 hover:shadow-2xl hover:z-[9999] hover:-translate-y-0.5 backdrop-blur-sm ${isInEditMode ? 'ring-2 ring-blue-500 z-[9999]' : 'z-10'}`}
                        style={{
                          top: `${topPosition + 4}px`,
                          left: leftPositionPercent,
                          width: tileWidthPercent,
                          height: `${finalHeight}px`,
                          minHeight: is15MinSession ? '20px' : `${minTileHeight}px`,
                          boxSizing: 'border-box',
                          zIndex: isInEditMode ? 9999 : 10,
                          transform: `translateY(0px)`, // Force hardware acceleration
                          willChange: 'transform, top', // Optimize for position changes
                          background: (() => {
                            const gradients = getItemGradients(session.color || 'blue');
                            const gradient = `linear-gradient(135deg, ${gradients.from} 0%, ${gradients.to} 100%)`;
                            return gradient;
                          })()
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          // Show popover only on click
                          const rect = e.currentTarget.getBoundingClientRect();
                          setFixedPopover({ itemId: session.id, dayId: dayInfo.dayId, rect });
                        }}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          // Open edit modal on double-click
                          if (onEditSession && canEditContent) {
                            onEditSession(session);
                          }
                        }}
                        onDragStart={(e) => {
                          if (!isReadOnly) {
                            setIsDragging(true);
                            setDraggedItem(session);
                            e.dataTransfer.effectAllowed = 'move';
                          } else {
                            e.preventDefault();
                          }
                        }}
                        onDragEnd={() => {
                          setIsDragging(false);
                          setDraggedItem(null);
                        }}
                        draggable={!isReadOnly}
                      >


                        {/* Tiered Content Display Based on Duration */}
                        <div 
                          className="agenda-calendar-tile h-full w-full overflow-hidden"
                          style={{ boxSizing: 'border-box' }}
                        >
                          {(() => {
                            const duration = session.duration;
                            
                            // For EXACTLY 15 minutes: No text, just colored tile
                            if (duration === 15) {
                              let tooltipTime = '';
                              if (session.startTime) {
                                let startTimeStr = '';
                                if (typeof session.startTime === 'number') {
                                  const hours = Math.floor(session.startTime / 60);
                                  const minutes = session.startTime % 60;
                                  startTimeStr = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
                                } else {
                                  startTimeStr = session.startTime;
                                }
                                if (startTimeStr) {
                                  const endTimeStr = calculateEndTime(startTimeStr, duration);
                                  tooltipTime = ` (${startTimeStr} - ${endTimeStr})`;
                                }
                              }
                              return (
                                <div 
                                  className="w-full h-full"
                                  title={`${session.title}${tooltipTime}`}
                                  style={{ boxSizing: 'border-box' }}
                                />
                              );
                            }
                            
                            // For 16-44 minutes: Title only, top-left aligned
                            if (duration >= 16 && duration <= 44) {
                              return (
                                <div 
                                  className="w-full h-full flex flex-col justify-start items-start"
                                  style={{ 
                                    paddingTop: '8px', 
                                    paddingLeft: '10px',
                                    paddingRight: '8px',
                                    paddingBottom: '6px',
                                    boxSizing: 'border-box' 
                                  }}
                                >
                                  <div 
                                    className="text-white font-semibold text-xs leading-snug break-words text-left"
                                    style={{
                                      fontFamily: 'Inter, -apple-system, system-ui, sans-serif',
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                      display: '-webkit-box',
                                      WebkitLineClamp: Math.max(1, Math.floor((finalHeight - 16) / 16)),
                                      WebkitBoxOrient: 'vertical',
                                      boxSizing: 'border-box',
                                      textShadow: '0 1px 2px rgba(0, 0, 0, 0.3)'
                                    }}
                                    title={session.title}
                                  >
                                    {session.title}
                                  </div>
                                </div>
                              );
                            }
                            
                            // For 45 minutes and longer: Title + Time, top-left aligned
                            if (duration >= 45) {
                              // Convert numeric startTime to HH:MM format
                              let startTimeStr = '';
                              let endTimeStr = '';
                              
                              if (session.startTime) {
                                if (typeof session.startTime === 'number') {
                                  // Convert minutes since midnight to HH:MM format
                                  const hours = Math.floor(session.startTime / 60);
                                  const minutes = session.startTime % 60;
                                  startTimeStr = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
                                } else {
                                  startTimeStr = session.startTime;
                                }
                                
                                // Calculate end time
                                if (startTimeStr) {
                                  endTimeStr = calculateEndTime(startTimeStr, duration);
                                }
                              }
                              return (
                                <div 
                                  className="w-full h-full flex flex-col justify-start items-start"
                                  style={{ 
                                    paddingTop: '8px', 
                                    paddingLeft: '10px',
                                    paddingRight: '8px',
                                    paddingBottom: '6px',
                                    boxSizing: 'border-box' 
                                  }}
                                >
                                  {/* Title on first line */}
                                  <div 
                                    className="text-white font-bold text-xs leading-snug break-words text-left mb-2"
                                    style={{
                                      fontFamily: 'Inter, -apple-system, system-ui, sans-serif',
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                      display: '-webkit-box',
                                      WebkitLineClamp: Math.max(1, Math.floor((finalHeight - 32) / 16)),
                                      WebkitBoxOrient: 'vertical',
                                      boxSizing: 'border-box',
                                      textShadow: '0 1px 2px rgba(0, 0, 0, 0.3)'
                                    }}
                                    title={session.title}
                                  >
                                    {session.title}
                                  </div>
                                  
                                  {/* Time on second line - Always show for sessions > 45 minutes */}
                                  <div 
                                    className="text-white font-medium text-[10px] leading-tight text-left bg-black/30 px-2 py-1 rounded-md border border-white/20"
                                    style={{
                                      fontFamily: 'Inter, -apple-system, system-ui, sans-serif',
                                      boxSizing: 'border-box',
                                      backdropFilter: 'blur(4px)',
                                      textShadow: '0 1px 1px rgba(0, 0, 0, 0.5)'
                                    }}
                                  >
                                    {startTimeStr && endTimeStr ? `${startTimeStr} - ${endTimeStr}` : `${duration} min`}
                                  </div>
                                </div>
                              );
                            }
                            
                            // Fallback for edge cases
                            return null;
                          })()}
                        </div>
                      </div>
                    );
                  });
                });
              })()}
        </div>
      ))}
    </div>
  </div>
  
  {/* Floating Popover Portal - Always on top */}
  {fixedPopover && (() => {
    const popoverData = fixedPopover;
    const item = agendaItems.find(i => i.id === popoverData.itemId);
    if (!item) return null;
    
    const isInEditMode = editMode?.itemId === item.id.toString() && editMode?.dayId === popoverData.dayId;
    const isFixed = !!fixedPopover;
    
    // Smart positioning: determine if popover should appear on left or right
    const popoverWidth = 384; // w-96 = 24rem = 384px
    const screenWidth = window.innerWidth;
    const screenHeight = window.innerHeight;
    
    // Calculate available space in each direction
    const spaceOnRight = screenWidth - popoverData.rect.right;
    const spaceOnLeft = popoverData.rect.left;
    const spaceBelow = screenHeight - popoverData.rect.top;
    const spaceAbove = popoverData.rect.top;
    
    // Horizontal positioning
    const showOnLeft = spaceOnRight < popoverWidth + 32 || (spaceOnLeft > spaceOnRight && spaceOnLeft > popoverWidth + 32);
    const leftPosition = showOnLeft 
      ? `${Math.max(16, popoverData.rect.left - popoverWidth - 16)}px`
      : `${Math.min(screenWidth - popoverWidth - 16, popoverData.rect.right + 16)}px`;
    
    // Vertical positioning - always ensure popover fits in viewport
    const maxAvailableHeight = Math.max(200, screenHeight - 64); // Minimum 200px, with 32px margin on top/bottom
    let topPosition = popoverData.rect.top;
    
    // If popover would extend beyond bottom, adjust position
    const estimatedContentHeight = Math.min(600, maxAvailableHeight); // Reasonable estimate
    if (topPosition + estimatedContentHeight > screenHeight - 32) {
      topPosition = Math.max(32, screenHeight - estimatedContentHeight - 32);
    }
    
    // Ensure popover doesn't go above screen
    topPosition = Math.max(32, topPosition);
    
    return (
      <div 
        className={`fixed bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-slate-200/60 transition-all duration-300 z-[99999] transform opacity-100 scale-100 pointer-events-auto tile-popover ${
          isInEditMode ? 'w-[500px]' : 'w-96'
        }`}
        data-popover="fixed"
        style={{
          left: leftPosition,
          top: `${topPosition}px`,
          height: isInEditMode 
            ? `${Math.min(Math.max(600, screenHeight * 0.8), screenHeight - topPosition - 32)}px`
            : `${Math.min(400, screenHeight - topPosition - 32)}px`,
          maxHeight: isInEditMode 
            ? `${Math.min(Math.max(600, screenHeight * 0.8), screenHeight - topPosition - 32)}px`
            : `${Math.min(400, screenHeight - topPosition - 32)}px`
        }}

      >
        {/* Arrow indicator - positioned relative to tile */}
        <div 
          className={`absolute w-3 h-3 bg-white/95 border border-slate-200/60 transform rotate-45 ${
            showOnLeft ? 'right-[-6px] border-l-0 border-b-0' : 'left-[-6px] border-r-0 border-t-0'
          }`}
          style={{
            top: `${Math.max(8, Math.min(popoverData.rect.top - topPosition + 12, 32))}px`
          }}
        />
        <div 
          className={`overflow-y-auto popover-scroll ${isInEditMode ? 'p-3' : 'p-6'}`} 
          style={{ 
            height: isInEditMode ? 'calc(100% - 10px)' : 'calc(100% - 20px)',
            maxHeight: isInEditMode ? 'calc(100% - 10px)' : 'calc(100% - 20px)'
          }}
        >
          <div className={`${isInEditMode ? 'space-y-3' : 'space-y-5'}`}>
          {/* Elegant Header with Action Buttons */}
          <div className="border-b border-slate-100 pb-4">
            <div className="flex items-start justify-between mb-3">
              {isInEditMode ? (
                <div className="flex-1 mr-4">
                  <div className="relative">
                    <textarea
                      value={editFormData.title || ''}
                      onChange={(e) => handleEditFormChange('title', e.target.value)}
                      className="w-full text-lg font-bold text-slate-900 bg-gradient-to-r from-blue-50 to-indigo-50 border-2 border-blue-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none overflow-hidden shadow-inner"
                      placeholder="Session title..."
                      rows={2}
                      style={{ minHeight: '60px' }}
                      onInput={(e) => {
                        const target = e.target as HTMLTextAreaElement;
                        target.style.height = 'auto';
                        target.style.height = Math.min(target.scrollHeight, 120) + 'px';
                      }}
                    />
                    <div className="absolute bottom-2 right-2 text-xs text-blue-400 bg-white/80 rounded px-1">
                      {(editFormData.title || '').length}/100
                    </div>
                  </div>
                </div>
              ) : (
                <h3 className="font-bold text-slate-900 text-lg leading-tight">
                  {item.title}
                </h3>
              )}
              <div className="flex items-center space-x-2">
                {!isInEditMode && canEditContent && currentVersion !== 'compare' && (
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      console.log('Edit button clicked for item:', item.id);
                      
                      // If viewing specific version (v1 or v2), enter inline edit mode
                      if (currentVersion === 'v1' || currentVersion === 'v2') {
                        console.log(`Entering inline edit mode for ${currentVersion}`);
                        setEditMode({ 
                          itemId: item.id.toString(), 
                          dayId: popoverData.dayId,
                          version: currentVersion 
                        });
                        
                        // Prepare form data for version-specific editing
                        const getCurrentVersionData = () => {
                          if (currentVersion === 'v1') {
                            return {
                              startTime: item.startTimeV1 || item.startTime || '',
                              endTime: item.endTimeV1 || item.endTime || '',
                              dayId: item.dayIdV1 || item.dayId || '',
                              duration: item.duration?.toString() || '30',
                            };
                          } else {
                            return {
                              startTime: item.startTimeV2 || item.startTime || '',
                              endTime: item.endTimeV2 || item.endTime || '',
                              dayId: item.dayIdV2 || item.dayId || '',
                              duration: item.duration?.toString() || '30',
                            };
                          }
                        };
                        
                        const versionData = getCurrentVersionData();
                        setEditFormData({
                          title: item.title || '',
                          startTime: versionData.startTime,
                          endTime: versionData.endTime,
                          dayId: versionData.dayId,
                          duration: versionData.duration,
                          facilitator: item.facilitator || '',
                          objective: item.objective || '',
                          description: item.description || '',
                          color: item.color || 'blue'
                        });
                      } else {
                        // For "Compare" view, open the session modal for full editing
                        // Note: Compare view is read-only, but this provides fallback behavior
                        setFixedPopover(null);
                        if (onEditSession) {
                          onEditSession(item);
                        }
                      }
                    }}
                    className="group flex items-center space-x-2 px-3 py-2 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-lg text-sm font-medium shadow-lg hover:shadow-xl transition-all duration-200 hover:scale-105"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                    <span>Edit</span>
                  </button>
                )}
                {isInEditMode && (
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={async (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        console.log('🖱️ Save button clicked - simplified approach');
                        
                        try {
                          // Simple, direct approach without complex refresh logic
                          await saveEditForm();
                          console.log('✅ Save completed successfully');
                        } catch (error) {
                          console.error('❌ Save failed:', error);
                        }
                      }}
                      className="flex items-center space-x-2 px-3 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 transition-colors"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                      </svg>
                      <span>Save</span>
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditMode(null);
                        setEditFormData({});
                      }}
                      className="flex items-center space-x-2 px-3 py-2 bg-gray-500 text-white rounded-lg text-sm font-medium hover:bg-gray-600 transition-colors"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                      </svg>
                      <span>Cancel</span>
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (window.confirm(`Are you sure you want to delete "${item.title}"?`)) {
                          handleDeleteItem(item.id);
                        }
                      }}
                      className="flex items-center space-x-2 px-3 py-2 bg-red-500 text-white rounded-lg text-sm font-medium hover:bg-red-600 transition-colors"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1-1H7a1 1 0 00-1 1v3m14 0H2" />
                      </svg>
                      <span>Delete</span>
                    </button>
                  </div>
                )}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setFixedPopover(null);
                    setEditMode(null);
                  }}
                  className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            {isInEditMode ? (
              // Edit Form - Version-aware editing
              <div className="space-y-4">
                {/* Version indicator when editing specific version */}
                {editMode?.version && (
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                    <div className="flex items-center space-x-2">
                      <div className="w-2 h-2 bg-amber-400 rounded-full"></div>
                      <span className="text-sm font-medium text-amber-800">
                        Editing {editMode.version.toUpperCase()} timing - other session info remains shared
                      </span>
                    </div>
                  </div>
                )}
                
                {/* Timing fields - version-specific when editing v1/v2 */}
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Start Time{editMode?.version ? ` (${editMode.version.toUpperCase()})` : ''}
                    </label>
                    <input
                      type="time"
                      value={editFormData.startTime || ''}
                      onChange={(e) => handleEditFormChange('startTime', e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Duration (min){editMode?.version ? ` (${editMode.version.toUpperCase()})` : ''}
                    </label>
                    <input
                      type="number"
                      value={editFormData.duration || ''}
                      onChange={(e) => handleEditFormChange('duration', parseInt(e.target.value) || 0)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      min="1"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      End Time{editMode?.version ? ` (${editMode.version.toUpperCase()})` : ''}
                    </label>
                    <input
                      type="time"
                      value={editFormData.endTime || ''}
                      onChange={(e) => handleEditFormChange('endTime', e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
                
                {/* Day selector - only when not in version-specific mode */}
                {!editMode?.version && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Day</label>
                    <select
                      value={editFormData.dayId || ''}
                      onChange={(e) => handleEditFormChange('dayId', e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="day-1">Day 1</option>
                      <option value="day-2">Day 2</option>
                      <option value="day-3">Day 3</option>
                    </select>
                  </div>
                )}
                
                {/* Editable shared info - now available in all modes */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Facilitator</label>
                  <input
                    type="text"
                    value={editFormData.facilitator || ''}
                    onChange={(e) => handleEditFormChange('facilitator', e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Facilitator name"
                  />
                </div>
              </div>
            ) : (
              // Display Mode - Comprehensive Information Display
              <div className="space-y-4 text-sm">
                {/* Timing Information */}
                <div className="grid grid-cols-2 gap-4">
                  {/* Start Time - Use version-specific time */}
                  {(() => {
                    let displayStartTime = item.startTime;
                    if (currentVersion === 'v1' && item.startTimeV1) {
                      displayStartTime = item.startTimeV1;
                    } else if (currentVersion === 'v2' && item.startTimeV2) {
                      displayStartTime = item.startTimeV2;
                    }
                    
                    return displayStartTime && (
                      <div className="flex items-center space-x-2 text-slate-600">
                        <div className="w-5 h-5 bg-gradient-to-br from-green-100 to-green-200 rounded-lg flex items-center justify-center">
                          <svg className="w-3 h-3 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                        </div>
                        <div>
                          <div className="font-medium text-xs text-slate-500 uppercase">Start Time</div>
                          <div className="font-semibold">{displayStartTime}</div>
                        </div>
                      </div>
                    );
                  })()}
                  
                  {/* End Time - Use version-specific time */}
                  {(() => {
                    let displayEndTime = item.endTime;
                    if (currentVersion === 'v1' && item.endTimeV1) {
                      displayEndTime = item.endTimeV1;
                    } else if (currentVersion === 'v2' && item.endTimeV2) {
                      displayEndTime = item.endTimeV2;
                    }
                    
                    return displayEndTime && (
                      <div className="flex items-center space-x-2 text-slate-600">
                        <div className="w-5 h-5 bg-gradient-to-br from-red-100 to-red-200 rounded-lg flex items-center justify-center">
                          <svg className="w-3 h-3 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                        </div>
                        <div>
                          <div className="font-medium text-xs text-slate-500 uppercase">End Time</div>
                          <div className="font-semibold">{displayEndTime}</div>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Duration and Facilitator */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex items-center space-x-2 text-slate-600">
                    <div className="w-5 h-5 bg-gradient-to-br from-blue-100 to-blue-200 rounded-lg flex items-center justify-center">
                      <svg className="w-3 h-3 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <div>
                      <div className="font-medium text-xs text-slate-500 uppercase">Duration</div>
                      <div className="font-semibold">{item.duration} minutes</div>
                    </div>
                  </div>
                  
                  {/* Facilitator - Only show if exists */}
                  {item.facilitator && item.facilitator.trim() && (
                    <div className="flex items-center space-x-2 text-slate-600">
                      <div className="w-5 h-5 bg-gradient-to-br from-purple-100 to-purple-200 rounded-lg flex items-center justify-center">
                        <svg className="w-3 h-3 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                        </svg>
                      </div>
                      <div>
                        <div className="font-medium text-xs text-slate-500 uppercase">Facilitator</div>
                        <div className="font-semibold truncate">{item.facilitator}</div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Learning Objectives - Only show if exists */}
                {item.objective && (
                  <div className="space-y-2">
                    <div className="flex items-center space-x-2">
                      <div className="w-5 h-5 bg-gradient-to-br from-amber-100 to-amber-200 rounded-lg flex items-center justify-center">
                        <svg className="w-3 h-3 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </div>
                      <div className="font-medium text-xs text-slate-500 uppercase">Learning Objectives</div>
                    </div>
                    <div className="pl-7 text-slate-700 text-sm leading-relaxed">
                      {renderRichText(item.objective)}
                    </div>
                  </div>
                )}

                {/* Description - Only show if exists */}
                {item.description && (
                  <div className="space-y-2">
                    <div className="flex items-center space-x-2">
                      <div className="w-5 h-5 bg-gradient-to-br from-indigo-100 to-indigo-200 rounded-lg flex items-center justify-center">
                        <svg className="w-3 h-3 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                      </div>
                      <div className="font-medium text-xs text-slate-500 uppercase">Description</div>
                    </div>
                    <div className="pl-7 text-slate-700 text-sm leading-relaxed">
                      {renderRichText(item.description)}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
          
          {/* Content Sections */}
          <div className="space-y-4">
            {isInEditMode ? (
              <>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center space-x-2">
                    <span>Learning Objectives</span>
                    <div className="flex space-x-1">
                      <button
                        type="button"
                        onClick={() => {
                          const textarea = document.querySelector('[data-field="objective"]') as HTMLTextAreaElement;
                          const start = textarea.selectionStart;
                          const end = textarea.selectionEnd;
                          const text = editFormData.objective || '';
                          const before = text.substring(0, start);
                          const selected = text.substring(start, end);
                          const after = text.substring(end);
                          const newText = before + '**' + selected + '**' + after;
                          handleEditFormChange('objective', newText);
                        }}
                        className="text-xs px-2 py-1 bg-slate-200 hover:bg-slate-300 rounded text-slate-700 font-bold"
                        title="Bold"
                      >
                        B
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const textarea = document.querySelector('[data-field="objective"]') as HTMLTextAreaElement;
                          const start = textarea.selectionStart;
                          const end = textarea.selectionEnd;
                          const text = editFormData.objective || '';
                          const before = text.substring(0, start);
                          const selected = text.substring(start, end);
                          const after = text.substring(end);
                          const newText = before + '*' + selected + '*' + after;
                          handleEditFormChange('objective', newText);
                        }}
                        className="text-xs px-2 py-1 bg-slate-200 hover:bg-slate-300 rounded text-slate-700 italic"
                        title="Italic"
                      >
                        I
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const text = editFormData.objective || '';
                          const lines = text.split('\n');
                          const lastLine = lines[lines.length - 1];
                          if (!lastLine.startsWith('• ')) {
                            const newText = text + (text ? '\n' : '') + '• ';
                            handleEditFormChange('objective', newText);
                          }
                        }}
                        className="text-xs px-2 py-1 bg-slate-200 hover:bg-slate-300 rounded text-slate-700"
                        title="Bullet Point"
                      >
                        •
                      </button>
                    </div>
                  </label>
                  <div className="relative">
                    <textarea
                      data-field="objective"
                      value={editFormData.objective || ''}
                      onChange={(e) => handleEditFormChange('objective', e.target.value)}
                      className="w-full border-2 border-blue-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-vertical bg-gradient-to-br from-blue-50/50 to-indigo-50/50"
                      rows={4}
                      placeholder="What will participants learn or achieve?&#10;Use **bold**, *italic*, or • bullet points"
                    />
                    <div className="absolute bottom-2 right-2 text-xs text-blue-400 bg-white/80 rounded px-1">
                      {(editFormData.objective || '').length}/500
                    </div>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center space-x-2">
                    <span>Description</span>
                    <div className="flex space-x-1">
                      <button
                        type="button"
                        onClick={() => {
                          const textarea = document.querySelector('[data-field="description"]') as HTMLTextAreaElement;
                          const start = textarea.selectionStart;
                          const end = textarea.selectionEnd;
                          const text = editFormData.description || '';
                          const before = text.substring(0, start);
                          const selected = text.substring(start, end);
                          const after = text.substring(end);
                          const newText = before + '**' + selected + '**' + after;
                          handleEditFormChange('description', newText);
                        }}
                        className="text-xs px-2 py-1 bg-slate-200 hover:bg-slate-300 rounded text-slate-700 font-bold"
                        title="Bold"
                      >
                        B
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const textarea = document.querySelector('[data-field="description"]') as HTMLTextAreaElement;
                          const start = textarea.selectionStart;
                          const end = textarea.selectionEnd;
                          const text = editFormData.description || '';
                          const before = text.substring(0, start);
                          const selected = text.substring(start, end);
                          const after = text.substring(end);
                          const newText = before + '*' + selected + '*' + after;
                          handleEditFormChange('description', newText);
                        }}
                        className="text-xs px-2 py-1 bg-slate-200 hover:bg-slate-300 rounded text-slate-700 italic"
                        title="Italic"
                      >
                        I
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const text = editFormData.description || '';
                          const lines = text.split('\n');
                          const lastLine = lines[lines.length - 1];
                          if (!lastLine.startsWith('• ')) {
                            const newText = text + (text ? '\n' : '') + '• ';
                            handleEditFormChange('description', newText);
                          }
                        }}
                        className="text-xs px-2 py-1 bg-slate-200 hover:bg-slate-300 rounded text-slate-700"
                        title="Bullet Point"
                      >
                        •
                      </button>
                    </div>
                  </label>
                  <div className="relative">
                    <textarea
                      data-field="description"
                      value={editFormData.description || ''}
                      onChange={(e) => handleEditFormChange('description', e.target.value)}
                      className="w-full border-2 border-purple-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 resize-vertical bg-gradient-to-br from-purple-50/50 to-pink-50/50"
                      rows={4}
                      placeholder="Detailed description of the session&#10;Use **bold**, *italic*, or • bullet points"
                    />
                    <div className="absolute bottom-2 right-2 text-xs text-purple-400 bg-white/80 rounded px-1">
                      {(editFormData.description || '').length}/1000
                    </div>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Location</label>
                  <input
                    type="text"
                    value={editFormData.location || ''}
                    onChange={(e) => handleEditFormChange('location', e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Room or venue location"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Day ID</label>
                  <select
                    value={editFormData.dayId || ''}
                    onChange={(e) => handleEditFormChange('dayId', e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="day-1">Day 1: Sep 9</option>
                    <option value="day-2">Day 2: Sep 10</option>
                    <option value="day-3">Day 3: Sep 11</option>
                    <option value="day-4">Day 4: Sep 12</option>
                    <option value="day-5">Day 5: Sep 13</option>
                  </select>
                </div>
                
                {/* Color Selection */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Tile Color</label>
                  <div className="grid grid-cols-5 gap-2">
                    {sessionColors.map((color) => (
                      <button
                        key={color.id}
                        type="button"
                        onClick={() => handleEditFormChange('color', color.id)}
                        className={`w-full h-12 rounded-lg border-2 transition-all duration-200 hover:scale-105 ${
                          (editFormData.color || 'blue') === color.id 
                            ? `${color.borderClass} ring-2 ring-offset-2 ring-slate-400` 
                            : 'border-slate-200'
                        }`}
                        style={{
                          background: color.gradient
                        }}
                        title={color.name}
                      >
                        <span className="sr-only">{color.label}</span>
                      </button>
                    ))}
                  </div>
                  <div className="text-xs text-slate-500 mt-1 text-center">
                    Selected: {sessionColors.find(c => c.id === (editFormData.color || 'blue'))?.name || 'Ocean Blue'}
                  </div>
                </div>
              </>
            ) : null}
          </div>
          
          {/* Resources Section - Show differently in edit vs view mode */}
          {isInEditMode ? (
            /* Edit Mode: Show URL input fields only */
            <div className="border-t border-slate-100 pt-4 mt-4">
              <div className="flex items-center space-x-2 mb-3">
                <div className="w-5 h-5 bg-gradient-to-br from-emerald-100 to-emerald-200 rounded-lg flex items-center justify-center">
                  <ExternalLink className="w-3 h-3 text-emerald-600" />
                </div>
                <div className="font-medium text-xs text-slate-500 uppercase">Resources</div>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">ClickUP URL</label>
                  <input
                    type="url"
                    value={editFormData.clickupUrl || ''}
                    onChange={(e) => handleEditFormChange('clickupUrl', e.target.value)}
                    placeholder="https://app.clickup.com/..."
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Notes URL</label>
                  <input
                    type="url"
                    value={editFormData.notesUrl || ''}
                    onChange={(e) => handleEditFormChange('notesUrl', e.target.value)}
                    placeholder="https://docs.google.com/..."
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Slides URL</label>
                  <input
                    type="url"
                    value={editFormData.slidesUrl || ''}
                    onChange={(e) => handleEditFormChange('slidesUrl', e.target.value)}
                    placeholder="https://slides.google.com/..."
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            </div>
          ) : (
            /* View Mode: Show CTA buttons only if URLs exist */
            (item.clickupUrl || item.notesUrl || item.slidesUrl) && (
              <div className="border-t border-slate-100 pt-4 mt-4">
                <div className="flex items-center space-x-2 mb-3">
                  <div className="w-5 h-5 bg-gradient-to-br from-emerald-100 to-emerald-200 rounded-lg flex items-center justify-center">
                    <ExternalLink className="w-3 h-3 text-emerald-600" />
                  </div>
                  <div className="font-medium text-xs text-slate-500 uppercase">Resources</div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {/* ClickUP Button - Show if URL exists */}
                  {item.clickupUrl && (
                    <a
                      href={item.clickupUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center space-x-1 px-3 py-2 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-lg text-xs font-medium hover:from-blue-600 hover:to-blue-700 transition-all duration-200 hover:shadow-lg"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>ClickUP</span>
                    </a>
                  )}
                  
                  {/* Notes Button - Show if URL exists */}
                  {item.notesUrl && (
                    <a
                      href={item.notesUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center space-x-1 px-3 py-2 bg-gradient-to-r from-green-500 to-green-600 text-white rounded-lg text-xs font-medium hover:from-green-600 hover:to-green-700 transition-all duration-200 hover:shadow-lg"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>Notes</span>
                    </a>
                  )}
                  
                  {/* Slides Button - Show if URL exists */}
                  {item.slidesUrl && (
                    <a
                      href={item.slidesUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center space-x-1 px-3 py-2 bg-gradient-to-r from-purple-500 to-purple-600 text-white rounded-lg text-xs font-medium hover:from-purple-600 hover:to-purple-700 transition-all duration-200 hover:shadow-lg"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>Slides</span>
                    </a>
                  )}
                </div>
              </div>
            )
          )}

          {/* Edit Mode Indicator */}
          {isInEditMode && (
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-4">
              <div className="flex items-center space-x-2 text-blue-700">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
                <span className="text-sm font-medium">Edit Mode Active</span>
              </div>
              <p className="text-xs text-blue-600 mt-1">Click on the session tile to edit its content, or use the controls in the main grid.</p>
            </div>
          )}

          {/* Session Suggestion Form */}
          {!isInEditMode && canMakeSuggestions && (
            showSuggestionForm ? (
              <SessionSuggestionForm 
                item={item} 
                onClose={() => setShowSuggestionForm(false)} 
              />
            ) : (
              <div className="border-t border-slate-100 pt-4">
                <Button 
                  onClick={() => setShowSuggestionForm(true)}
                  variant="outline"
                  size="sm"
                  className="w-full bg-blue-50 border-blue-200 hover:bg-blue-100"
                >
                  <MessageSquare className="w-3 h-3 mr-1" />
                  Suggest Changes for This Session
                </Button>
              </div>
            )
          )}
          </div>
        </div>
      </div>
    );
  })()}
  
  </div>
);
}

