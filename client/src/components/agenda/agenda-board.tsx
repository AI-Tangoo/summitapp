import React, { useState, useMemo, useEffect, useRef } from "react";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useMobile } from "@/hooks/useMobile";
import type { AgendaItem, SessionColor } from "@shared/schema";
import { renderRichText } from "@/lib/rich-text-renderer";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { MessageSquare, Edit3, Save, X, ExternalLink, Send, FileText, Plus, ChevronLeft, ChevronRight } from 'lucide-react';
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
  onDownloadPDF?: () => void;
  onDataChange?: () => void;
  selectedVersionId?: number;
  onVersionChange?: (versionId: number) => void;
  isTransitioning?: boolean;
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
        <Button
          variant="outline"
          className="border-blue-400/60 text-blue-700 bg-white/5 backdrop-blur-sm hover:bg-gradient-to-r hover:from-blue-600 hover:to-indigo-600 hover:text-white hover:border-blue-500/80 transition-all duration-300 hover:shadow-lg"
        >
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
            className="w-full bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-700 hover:via-indigo-700 hover:to-blue-800 text-white shadow-lg hover:shadow-xl transition-all duration-300"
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
            className="flex-1 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-700 hover:via-indigo-700 hover:to-blue-800 text-white shadow-lg hover:shadow-xl transition-all duration-300"
          >
            <Send className="w-3 h-3 mr-1" />
            {submitSuggestionMutation.isPending ? "Submitting..." : "Submit Suggestion"}
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={onClose}
            className="border-gray-300 text-gray-600 hover:bg-gray-50 hover:border-gray-400 transition-all duration-300"
          >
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

const AgendaBoard = React.memo(function AgendaBoard({ 
  agendaItems = [], 
  isReadOnly = false,
  onAddSession,
  onDownloadPDF,
  onDataChange,
  selectedVersionId
}: AgendaBoardProps) {
  const { canEditContent, canMakeSuggestions, user } = useAuth();
  const { toast } = useToast();
  const { isMobile, isTablet } = useMobile();
  
  // Mobile-specific state
  const [currentDayIndex, setCurrentDayIndex] = useState(0);
  const [mobileFullScreen, setMobileFullScreen] = useState<string | null>(null);
  
  // Removed sticky header state - using fixed header architecture
  
  const dayKeys = ['day-1', 'day-2', 'day-3', 'day-4', 'day-5'];
  const dayTitles = {
    'day-1': 'Day 1: Sep 9',
    'day-2': 'Day 2: Sep 10', 
    'day-3': 'Day 3: Sep 11',
    'day-4': 'Day 4: Sep 12',
    'day-5': 'Day 5: Sep 13'
  };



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

  // Optimistic update mutation for instant visual feedback
  const updateMutation = useMutation({
    mutationFn: async ({ itemId, updates }: { itemId: number; updates: Partial<AgendaItem> }) => {
      return await apiRequest(`/api/agenda/${itemId}`, {
        method: 'PUT',
        body: JSON.stringify(updates)
      });
    },
    onMutate: async ({ itemId, updates }) => {
      // Cancel any outgoing refetches so they don't overwrite our optimistic update
      await queryClient.cancelQueries({ queryKey: ['/api/agenda', selectedVersionId] });

      // Snapshot the previous value
      const previousItems = queryClient.getQueryData(['/api/agenda', selectedVersionId]);

      // Optimistically update to the new value
      queryClient.setQueryData(['/api/agenda', selectedVersionId], (old: any[]) => {
        if (!old) return old;
        return old.map(item => 
          item.id === itemId 
            ? { ...item, ...updates }
            : item
        );
      });

      // Return a context object with the snapshotted value
      return { previousItems };
    },
    onError: (err, variables, context) => {
      // If the mutation fails, use the context returned from onMutate to roll back
      if (context?.previousItems) {
        queryClient.setQueryData(['/api/agenda', selectedVersionId], context.previousItems);
      }
      
      toast({
        title: "Error",
        description: "Failed to update session",
        variant: "destructive",
      });
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Session updated successfully",
      });
    },
    onSettled: () => {
      // No automatic refetch - optimistic updates are sufficient
      // Manual refresh can be done by version switching or page reload if needed
    },
  });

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
    
    const dataToSave = {
      startTime: tileFormData.startTime || '',
      endTime: tileFormData.endTime || '',
      facilitator: (tileFormData.facilitator || '').trim(),
      objective: (tileFormData.objectives || '').trim(),
      description: (tileFormData.description || '').trim(),
    };

    // Close editing states immediately for instant UX
    setEditingTile(null);
    setTileFormData({});
    setFixedPopover(null);

    // Use optimistic update mutation
    updateMutation.mutate({
      itemId: editingTile.itemId,
      updates: dataToSave
    });
  };

  const cancelTileEdit = () => {
    setEditingTile(null);
    setTileFormData({});
  };

  // Delete item function using optimistic mutation
  const handleDeleteItem = (itemId: number) => {
    setEditMode(null);
    setFixedPopover(null);
    deleteMutation.mutate(itemId);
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



  // Save edit form data - optimistic updates approach
  const saveEditForm = async () => {
    if (!editMode) return;
    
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

    // Close editing states immediately for instant UX
    setEditMode(null);
    setEditFormData({});

    // Use optimistic update mutation
    updateMutation.mutate({
      itemId: Number(editMode.itemId),
      updates: dataToSave
    });
  };

  // Drag and drop sensors
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Group agenda items by day - force refresh with current timestamp  

  
  // Removed sticky header logic - now using fixed header architecture

  // Smooth dependency on agendaItems - no forced re-renders
  useEffect(() => {
    if (agendaItems) {
      console.log('📊 AgendaItems changed, smooth update');
      
      // Allow natural React re-render without forcing keys
    }
  }, [agendaItems]);


  

  const [isUpdating, setIsUpdating] = useState(false);
  

  
  const agendaByDay = useMemo(() => {
    console.log('🔄 Smooth agendaByDay update with', agendaItems?.length || 0, 'items for version:', selectedVersionId);
    
    if (!agendaItems) return {};
    
    // Use stable reference to prevent calendar grid rebuild
    const freshItems = agendaItems;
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
      
      // Debug the specific test item
      if (item.title === 'UI Test Session') {
        console.log('🎯 UI Test Session in agendaByDay building:', {
          id: item.id,
          title: item.title,
          startTime: item.startTime,
          dayId: item.dayId,
          version: selectedVersionId
        });
      }
      
      if (!grouped[item.dayId]) {
        grouped[item.dayId] = {
          title: dayTitles[item.dayId as keyof typeof dayTitles] || item.dayId,
          startTime: dayStartTimes[item.dayId as keyof typeof dayStartTimes] || '09:00',
          items: []
        };
      }
      grouped[item.dayId].items.push(item);
    });
    
    // Sort items by position within each day
    Object.values(grouped).forEach(day => {
      day.items.sort((a, b) => a.position - b.position);
    });
    
    console.log('✅ Smooth agendaByDay update for version:', selectedVersionId, grouped);
    return grouped;
  }, [agendaItems, selectedVersionId]);

  // Delete mutation with optimistic update
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest(`/api/agenda/${id}`, {
        method: 'DELETE'
      });
    },
    onMutate: async (deletedId: number) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['/api/agenda', selectedVersionId] });
      
      // Snapshot the previous value
      const previousAgenda = queryClient.getQueryData(['/api/agenda', selectedVersionId]);
      
      // Optimistically remove the item
      queryClient.setQueryData(['/api/agenda', selectedVersionId], (old: AgendaItem[] | undefined) => {
        return old?.filter(item => item.id !== deletedId) || [];
      });
      
      return { previousAgenda };
    },
    onError: (err, deletedId, context) => {
      // Rollback on error
      if (context?.previousAgenda) {
        queryClient.setQueryData(['/api/agenda', selectedVersionId], context.previousAgenda);
      }
      // Removed force render - rely on React Query invalidation
    },
    onSettled: () => {
      // No automatic refetch for deletions - optimistic updates handle UI
      // Parent components can manually refresh if needed
      if (onDataChange) {
        onDataChange();
      }
    }
  });

  // Bulk position update mutation with optimistic updates
  const updatePositionsMutation = useMutation({
    mutationFn: async (updates: { id: number; position: number }[]) => {
      return await apiRequest('/api/agenda/reorder', {
        method: 'POST',
        body: JSON.stringify({ updates })
      });
    },
    onMutate: async (updates) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['/api/agenda', selectedVersionId] });

      // Snapshot previous value
      const previousItems = queryClient.getQueryData(['/api/agenda', selectedVersionId]);

      // Optimistically update positions
      queryClient.setQueryData(['/api/agenda', selectedVersionId], (old: any[]) => {
        if (!old) return old;
        
        const updatedItems = [...old];
        updates.forEach(update => {
          const item = updatedItems.find(item => item.id === update.id);
          if (item) {
            item.position = update.position;
          }
        });
        
        return updatedItems;
      });

      return { previousItems };
    },
    onError: (err, updates, context) => {
      // Rollback on error
      if (context?.previousItems) {
        queryClient.setQueryData(['/api/agenda', selectedVersionId], context.previousItems);
      }
    },
    onSettled: () => {
      // No automatic refetch for position updates - optimistic updates handle UI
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
  // Filter days based on view mode and mobile state
  const filteredDays = isMobile 
    ? dayDurations.filter(day => day.dayId === dayKeys[currentDayIndex])
    : summitView === 'core' 
      ? dayDurations.filter(day => ['day-2', 'day-3', 'day-4'].includes(day.dayId))
      : dayDurations;

  // Mobile day navigation handlers
  const navigateDay = (direction: 'prev' | 'next') => {
    if (direction === 'prev' && currentDayIndex > 0) {
      setCurrentDayIndex(currentDayIndex - 1);
    } else if (direction === 'next' && currentDayIndex < dayKeys.length - 1) {
      setCurrentDayIndex(currentDayIndex + 1);
    }
  };

  // Mobile full-screen session modal component with desktop-inspired design
  const MobileSessionModal = ({ sessionId }: { sessionId: string }) => {
    const session = agendaItems?.find(item => item.id.toString() === sessionId);
    if (!session) return null;



    return (
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl w-full max-w-lg max-h-[90vh] overflow-hidden shadow-2xl border border-slate-200/60">
          {/* Clean White Header with Professional Styling */}
          <div className="p-6 bg-white border-b border-slate-100">
            <div className="flex justify-between items-start">
              <div className="flex-1 pr-4">
                <h2 className="text-xl font-bold leading-tight text-slate-900" style={{
                  fontFamily: 'Inter, -apple-system, system-ui, sans-serif'
                }}>
                  {session.title}
                </h2>
              </div>
              <button
                onClick={() => setMobileFullScreen(null)}
                className="group p-2 text-slate-400 hover:text-white hover:bg-gradient-to-r hover:from-slate-500 hover:to-slate-600 rounded-xl transition-all duration-200 hover:scale-105 hover:shadow-lg"
                title="Close"
              >
                <X className="w-6 h-6 transition-transform group-hover:rotate-90" />
              </button>
            </div>
          </div>

          {/* Content Section with Desktop-Style Layout */}
          <div className="p-6 space-y-5 overflow-y-auto max-h-[60vh]">
            
            {/* Professional Information Display with Icons - Desktop Format */}
            <div className="space-y-5 text-sm">
              {/* Timing Information */}
              <div className="grid grid-cols-2 gap-4">
                {/* Start Time */}
                {session.startTime && (
                  <div className="flex items-center space-x-2 text-slate-600">
                    <div className="w-5 h-5 bg-gradient-to-br from-green-100 to-green-200 rounded-lg flex items-center justify-center">
                      <svg className="w-3 h-3 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <div>
                      <div className="font-medium text-xs text-slate-500 uppercase">Start Time</div>
                      <div className="font-semibold">{session.startTime}</div>
                    </div>
                  </div>
                )}
                
                {/* End Time */}
                {session.endTime && (
                  <div className="flex items-center space-x-2 text-slate-600">
                    <div className="w-5 h-5 bg-gradient-to-br from-red-100 to-red-200 rounded-lg flex items-center justify-center">
                      <svg className="w-3 h-3 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <div>
                      <div className="font-medium text-xs text-slate-500 uppercase">End Time</div>
                      <div className="font-semibold">{session.endTime}</div>
                    </div>
                  </div>
                )}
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
                    <div className="font-semibold">{session.duration} minutes</div>
                  </div>
                </div>
                
                {/* Facilitator */}
                {session.facilitator && session.facilitator.trim() && (
                  <div className="flex items-start space-x-2 text-slate-600">
                    <div className="w-5 h-5 bg-gradient-to-br from-purple-100 to-purple-200 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
                      <svg className="w-3 h-3 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-xs text-slate-500 uppercase">Facilitator</div>
                      <div className="font-semibold break-words leading-tight">{session.facilitator}</div>
                    </div>
                  </div>
                )}
              </div>
            </div>

              {/* Learning Objectives - Desktop Format */}
              {session.objective && (
                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <div className="w-5 h-5 bg-gradient-to-br from-amber-100 to-amber-200 rounded-lg flex items-center justify-center">
                      <svg className="w-3 h-3 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <div className="font-medium text-xs text-slate-500 uppercase">Learning Objectives</div>
                  </div>
                  <div className="pl-7 text-slate-700 text-sm leading-relaxed break-words">
                    {renderRichText(session.objective)}
                  </div>
                </div>
              )}

              {/* Description - Desktop Format */}
              {session.description && (
                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <div className="w-5 h-5 bg-gradient-to-br from-indigo-100 to-indigo-200 rounded-lg flex items-center justify-center">
                      <svg className="w-3 h-3 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                    </div>
                    <div className="font-medium text-xs text-slate-500 uppercase">Description</div>
                  </div>
                  <div className="pl-7 text-slate-700 text-sm leading-relaxed break-words">
                    {renderRichText(session.description)}
                  </div>
                </div>
              )}

              {/* Location - Desktop Format */}
              {session.location && session.location.trim() && (
                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <div className="w-5 h-5 bg-gradient-to-br from-emerald-100 to-emerald-200 rounded-lg flex items-center justify-center">
                      <svg className="w-3 h-3 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                    </div>
                    <div className="font-medium text-xs text-slate-500 uppercase">Location</div>
                  </div>
                  <div className="pl-7 text-slate-700 text-sm leading-relaxed break-words">
                    {session.location}
                  </div>
                </div>
              )}

            {/* Resource Links Section - Desktop Style CTA Buttons */}
            {(session.clickupUrl || session.notesUrl || session.slidesUrl) && (
              <div className="bg-slate-50/60 rounded-2xl p-4 border border-slate-100">
                <div className="flex items-center space-x-2 mb-4">
                  <div className="w-8 h-8 bg-gradient-to-br from-indigo-100 to-indigo-200 rounded-xl flex items-center justify-center">
                    <svg className="w-4 h-4 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                  </div>
                  <div className="font-bold text-xs text-slate-500 uppercase tracking-wider">Resources</div>
                </div>
                <div className="grid grid-cols-1 gap-3">
                  {/* ClickUP Button */}
                  {session.clickupUrl && (
                    <a
                      href={session.clickupUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center space-x-2 px-4 py-3 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-xl font-medium hover:from-blue-600 hover:to-blue-700 transition-all duration-200 hover:shadow-lg active:scale-95"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                      </svg>
                      <span>Open ClickUP</span>
                    </a>
                  )}
                  
                  {/* Notes Button */}
                  {session.notesUrl && (
                    <a
                      href={session.notesUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center space-x-2 px-4 py-3 bg-gradient-to-r from-green-500 to-green-600 text-white rounded-xl font-medium hover:from-green-600 hover:to-green-700 transition-all duration-200 hover:shadow-lg active:scale-95"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                      <span>Open Notes</span>
                    </a>
                  )}
                  
                  {/* Slides Button */}
                  {session.slidesUrl && (
                    <a
                      href={session.slidesUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center space-x-2 px-4 py-3 bg-gradient-to-r from-purple-500 to-purple-600 text-white rounded-xl font-medium hover:from-purple-600 hover:to-purple-700 transition-all duration-200 hover:shadow-lg active:scale-95"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 4V2a1 1 0 011-1h8a1 1 0 011 1v2h4a1 1 0 011 1v14a1 1 0 01-1 1H3a1 1 0 01-1-1V5a1 1 0 011-1h4z" />
                      </svg>
                      <span>Open Slides</span>
                    </a>
                  )}
                </div>
              </div>
            )}

            {/* Mobile Session Suggestion Button for Contributors */}
            {canMakeSuggestions && (
              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-2xl p-4 border border-blue-100">
                <MobileSessionSuggestionDialog session={session} />
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  // Mobile Session Suggestion Dialog Component
  function MobileSessionSuggestionDialog({ session }: { session: AgendaItem }) {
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
          description: `Your suggestion for "${session.title}" has been submitted successfully.`,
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
        type: 'session',
        suggestion: suggestion.trim(),
        sessionTitle: session.title,
        sessionId: session.id,
        userEmail: user?.email
      });
    };

    return (
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogTrigger asChild>
          <Button
            variant="outline"
            className="w-full border-blue-400/60 text-blue-700 bg-white/50 hover:bg-gradient-to-r hover:from-blue-600 hover:to-indigo-600 hover:text-white hover:border-blue-500/80 transition-all duration-300 hover:shadow-lg"
          >
            <MessageSquare className="w-4 h-4 mr-2" />
            Suggest Changes for This Session
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-md mx-4">
          <DialogHeader>
            <DialogTitle>Session Suggestion</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="text-sm text-slate-600 bg-slate-50 p-3 rounded-lg">
              <strong>Session:</strong> {session.title}
            </div>
            <Textarea
              placeholder={`Share your suggestions for "${session.title}" - timing, content, objectives, or other improvements...`}
              value={suggestion}
              onChange={(e) => setSuggestion(e.target.value)}
              className="min-h-[120px]"
            />
            <Button 
              onClick={handleSubmit} 
              className="w-full bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-700 hover:via-indigo-700 hover:to-blue-800 text-white shadow-lg hover:shadow-xl transition-all duration-300"
              disabled={!suggestion.trim() || submitSuggestionMutation.isPending}
            >
              {submitSuggestionMutation.isPending ? "Submitting..." : "Submit Suggestion"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <div key="agenda-board-permanent" className="bg-gradient-to-br from-slate-50 to-blue-50/30 h-screen flex flex-col">
      {/* Mobile full-screen session modal */}
      {mobileFullScreen && <MobileSessionModal sessionId={mobileFullScreen} />}

      {/* Mobile Optimized Day Navigation Header */}
      {isMobile && (
        <div className="sticky top-0 z-50 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 text-white shadow-lg">
          <div className="px-4 py-4">
            <div className="flex items-center justify-between">
              <button
                onClick={() => navigateDay('prev')}
                disabled={currentDayIndex === 0}
                className="p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-200"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>

              <div className="text-center flex-1 px-4">
                <h2 className="font-bold text-white text-xl tracking-wide">
                  {dayTitles[dayKeys[currentDayIndex] as keyof typeof dayTitles]}
                </h2>
                <div className="flex items-center justify-center space-x-4 mt-1">
                  <p className="text-blue-100 text-sm font-medium">
                    {(() => {
                      const currentDay = agendaByDay[dayKeys[currentDayIndex]];
                      return currentDay?.items ? `${currentDay.items.length} sessions` : 'No sessions';
                    })()}
                  </p>
                  <div className="text-blue-200 text-xs">
                    {currentDayIndex + 1} of {dayKeys.length}
                  </div>
                </div>
              </div>

              <button
                onClick={() => navigateDay('next')}
                disabled={currentDayIndex === dayKeys.length - 1}
                className="p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-200"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </div>
            
            {/* Mobile Day Indicators */}
            <div className="flex justify-center space-x-2 mt-3">
              {dayKeys.map((_, index) => (
                <button
                  key={index}
                  onClick={() => setCurrentDayIndex(index)}
                  className={`w-2 h-2 rounded-full transition-all duration-200 ${
                    index === currentDayIndex 
                      ? 'bg-white shadow-sm' 
                      : 'bg-white/30 hover:bg-white/50'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Desktop Fixed Header Architecture */}
      {!isMobile && (
        <div className="flex flex-col h-full">
          {/* Fixed Header Section */}
          <div className="bg-white/95 backdrop-blur-sm border-b border-gray-200 flex-shrink-0 shadow-lg z-50">
          {/* Premium Executive Header */}
          <div className="bg-white/95 backdrop-blur-sm px-8 py-6 flex-shrink-0 border-b border-gray-100">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-6">
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-xl flex items-center justify-center shadow-lg">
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
                  <OverallSuggestionDialog />
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center space-x-3 ml-4">
                {canEditContent && onAddSession && (
                  <Button
                    onClick={onAddSession}
                    className="bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-700 hover:via-indigo-700 hover:to-blue-800 text-white shadow-lg hover:shadow-xl transition-all duration-300"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Add Session
                  </Button>
                )}
                {onDownloadPDF && (
                  <Button
                    onClick={onDownloadPDF}
                    variant="outline"
                    className="border-blue-400/60 text-blue-700 bg-white/5 backdrop-blur-sm hover:bg-gradient-to-r hover:from-blue-600 hover:to-indigo-600 hover:text-white hover:border-blue-500/80 transition-all duration-300 hover:shadow-lg"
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

          {/* Scrollable Calendar Content */}
          <div className="flex-1 overflow-auto bg-white/60 backdrop-blur-sm">
            <div className="grid shadow-inner relative" style={{ 
              minHeight: `${18 * 80 + 64}px`,
              gridTemplateColumns: `64px ${Array(filteredDays.length).fill('1fr').join(' ')}`
            }}>
              {/* Time Column */}
              <div className="border-r border-slate-200/60 bg-gradient-to-b from-slate-50 to-slate-100/50">
                {Array.from({ length: 18 }, (_, i) => {
                  const hour = 6 + i;
                  const hourNumber = hour.toString();
                  const showTimeLabel = hour !== 6;
                  
                  return (
                    <div key={hour} className="h-20 border-b border-slate-100/60 px-2 relative">
                      {showTimeLabel && (
                        <div className="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
                          <div className="text-lg font-semibold text-slate-700 leading-none">
                            {hourNumber}
                          </div>
                        </div>
                      )}
                      <div className="absolute top-0 right-0 w-2 h-px bg-slate-200"></div>
                    </div>
                  );
                })}
              </div>
              
              {/* Day Columns with Session Tiles */}
              {filteredDays.map((dayInfo) => (
                <div key={dayInfo.dayId} className="border-r border-slate-200/60 relative bg-gradient-to-b from-white to-slate-50/30 overflow-visible">
                  
                  {/* Time Grid */}
                  {Array.from({ length: 18 }, (_, i) => (
                    <div key={i} className="h-20 border-b border-slate-100/40"></div>
                  ))}
                  
                  {/* Session positioning logic - continuing from the old code */}
                  {(() => {
                    const pixelsPerHour = 80;
                    const pixelsPerMinute = pixelsPerHour / 60;
                    const viewStartMinutes = 6 * 60;
                    const minTileHeight = 40;

                    const sessionTimes = dayInfo.items?.map((item: any, index: number) => {
                      const freshItem = JSON.parse(JSON.stringify(item));
                      
                      let sessionStartTime;
                      if (freshItem.startTime && freshItem.startTime !== '') {
                        if (typeof freshItem.startTime === 'string') {
                          const [hours, minutes] = freshItem.startTime.split(':').map(Number);
                          sessionStartTime = hours * 60 + (minutes || 0);
                        } else {
                          sessionStartTime = freshItem.startTime;
                        }
                      } else {
                        sessionStartTime = timeToMinutes(dayInfo.startTime);
                        for (let i = 0; i < index; i++) {
                          sessionStartTime += dayInfo.items[i].duration;
                        }
                      }
                      
                      return {
                        ...freshItem,
                        index,
                        startTime: sessionStartTime,
                        endTime: sessionStartTime + freshItem.duration,
                        duration: freshItem.duration
                      };
                    }) || [];

                    // Simple rendering without complex overlap detection for now
                    return sessionTimes.map((session: any) => {
                      const minutesFromViewStart = Math.max(0, session.startTime - viewStartMinutes);
                      const topPosition = minutesFromViewStart * pixelsPerMinute;
                      const height = Math.max(minTileHeight, session.duration * pixelsPerMinute);

                      return (
                        <div
                          key={`tile-${session.id}`}
                          className="absolute left-1 right-1 bg-white/95 backdrop-blur-sm rounded-lg shadow-md border border-slate-200/60 p-3 cursor-pointer hover:shadow-lg transition-all duration-200 z-10"
                          style={{
                            top: `${topPosition}px`,
                            height: `${height}px`,
                            borderLeftColor: session.color === 'Cherry Red' ? '#dc2626' :
                                           session.color === 'Aura Indigo' ? '#6366f1' :
                                           session.color === 'Deep Charcoal' ? '#374151' : '#3b82f6',
                            borderLeftWidth: '4px'
                          }}
                        >
                          <div className="h-full flex flex-col">
                            <h4 className="font-semibold text-slate-800 text-sm leading-tight mb-1 line-clamp-2">
                              {session.title}
                            </h4>
                            {session.startTime && (
                              <div className="text-xs text-slate-500 mb-1">
                                {Math.floor(session.startTime/60)}:{(session.startTime%60).toString().padStart(2, '0')}
                              </div>
                            )}
                            {session.facilitator && (
                              <div className="text-xs text-slate-600 mt-auto line-clamp-1">
                                {session.facilitator}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

export default AgendaBoard;
