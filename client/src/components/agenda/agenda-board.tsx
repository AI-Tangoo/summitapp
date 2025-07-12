import React, { useState, useMemo, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import type { AgendaItem } from "@shared/schema";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { MessageSquare, Edit3, Save, X, ExternalLink, ChevronLeft, ChevronRight } from 'lucide-react';
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger 
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
  isDraftMode?: boolean;
  // Note-based proposal props
  proposals?: {
    overall: string;
    days: { [dayId: string]: string };
    sessions: { [sessionId: string]: string };
  };
  onProposalChange?: (proposals: {
    overall: string;
    days: { [dayId: string]: string };
    sessions: { [sessionId: string]: string };
  }) => void;
  showProposalButtons?: boolean;
  // Single day view props
  singleDayView?: string | null;
  onDayHeaderClick?: (dayId: string) => void;
  onDaySwitch?: (dayId: string) => void;
  // Side panel props
  selectedSession?: AgendaItem | null;
  onSessionSelect?: (session: AgendaItem | null) => void;
}

interface AgendaResource {
  label: string;
  url: string;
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
  // Proposal props
  proposals?: {
    overall: string;
    days: { [dayId: string]: string };
    sessions: { [sessionId: string]: string };
  };
  onProposalChange?: (proposals: {
    overall: string;
    days: { [dayId: string]: string };
    sessions: { [sessionId: string]: string };
  }) => void;
  showProposalButtons?: boolean;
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
  isReadOnly = false,
  proposals,
  onProposalChange,
  showProposalButtons = false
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
  isDraftMode = false,
  proposals,
  onProposalChange,
  showProposalButtons = false,
  singleDayView,
  onDayHeaderClick,
  onDaySwitch,
  selectedSession,
  onSessionSelect
}: AgendaBoardProps) {
  const { canEditContent, user } = useAuth();
  const { toast } = useToast();

  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());
  const [editingItem, setEditingItem] = useState<string | null>(null);
  const [editingField, setEditingField] = useState<string | null>(null);
  const [editValue, setEditValue] = useState<string>('');
  const [summitView, setSummitView] = useState<'full' | 'core' | 'single'>('full');
  const [editMode, setEditMode] = useState<{ itemId: string; dayId: string } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [draggedItem, setDraggedItem] = useState<AgendaItem | null>(null);
  
  // Enhanced tile hover system state
  const [hoveredItem, setHoveredItem] = useState<{itemId: number, dayId: string, rect: DOMRect} | null>(null);
  const [fixedPopover, setFixedPopover] = useState<{itemId: number, dayId: string, rect: DOMRect} | null>(null);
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
        facilitator: tileFormData.facilitator || '',
        objective: tileFormData.objectives || '',
        description: tileFormData.description || '',
      };

      await apiRequest(`/api/agenda/${editingTile.itemId}`, {
        method: 'PUT',
        body: JSON.stringify(dataToSave)
      });
      
      queryClient.invalidateQueries({ queryKey: ['/api/agenda'] });
      setEditingTile(null);
      setTileFormData({});
      setFixedPopover(null);
      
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
      await apiRequest(`/api/agenda/${itemId}`, {
        method: 'DELETE'
      });
      
      queryClient.invalidateQueries({ queryKey: ['/api/agenda'] });
      setEditMode(null);
      setFixedPopover(null);
      setHoveredItem(null);
      
      toast({
        title: "Success",
        description: "Session deleted successfully",
      });
    } catch (error) {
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
    const [hours, minutes] = startTime.split(':').map(Number);
    const totalMinutes = hours * 60 + minutes + duration;
    const endHours = Math.floor(totalMinutes / 60);
    const endMinutes = totalMinutes % 60;
    return `${endHours.toString().padStart(2, '0')}:${endMinutes.toString().padStart(2, '0')}`;
  };

  const calculateDuration = (startTime: string, endTime: string): number => {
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



  // Save edit form data
  const saveEditForm = async () => {
    if (!editMode) return;
    
    try {
      // Prepare the data with proper field mapping and ensure proper types
      const dataToSave = {
        title: editFormData.title || '',
        duration: Number(editFormData.duration) || 0,
        startTime: editFormData.startTime || '',
        endTime: editFormData.endTime || '',
        objective: editFormData.objective || '',
        description: editFormData.description || '',
        facilitator: editFormData.facilitator || '',
        location: editFormData.location || '',
        dayId: editFormData.dayId || '',
        // Add URL fields
        clickupUrl: editFormData.clickupUrl || '',
        notesUrl: editFormData.notesUrl || '',
        slidesUrl: editFormData.slidesUrl || '',
        // Add color field
        color: editFormData.color || 'blue',
      };

      console.log('Saving agenda item:', dataToSave);

      await apiRequest(`/api/agenda/${editMode.itemId}`, {
        method: 'PUT',
        body: JSON.stringify(dataToSave)
      });
      
      // Refresh the agenda data to trigger tile repositioning
      queryClient.invalidateQueries({ queryKey: ['/api/agenda'] });
      setEditMode(null);
      setEditFormData({});
      
      toast({
        title: "Success",
        description: "Session updated and repositioned in calendar",
      });
    } catch (error) {
      console.error('Failed to save agenda item:', error);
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

  // Group agenda items by day
  const agendaByDay = useMemo(() => {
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
    
    agendaItems.forEach(item => {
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
    
    return grouped;
  }, [agendaItems]);

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const endpoint = isDraftMode ? `/api/draft-agenda/${id}` : `/api/agenda/${id}`;
      await apiRequest('DELETE', endpoint);
    },
    onSuccess: () => {
      const queryKey = isDraftMode ? ['/api/draft-agenda'] : ['/api/agenda'];
      queryClient.invalidateQueries({ queryKey });
    }
  });

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<AgendaItem> }) => {
      const endpoint = isDraftMode ? `/api/draft-agenda/${id}` : `/api/agenda/${id}`;
      return await apiRequest('PUT', endpoint, data);
    },
    onSuccess: () => {
      const queryKey = isDraftMode ? ['/api/draft-agenda'] : ['/api/agenda'];
      queryClient.invalidateQueries({ queryKey });
    }
  });

  // Bulk position update mutation
  const updatePositionsMutation = useMutation({
    mutationFn: async (updates: { id: number; position: number }[]) => {
      const endpoint = isDraftMode ? '/api/draft-agenda/reorder' : '/api/agenda/reorder';
      return await apiRequest('POST', endpoint, { updates });
    },
    onSuccess: () => {
      const queryKey = isDraftMode ? ['/api/draft-agenda'] : ['/api/agenda'];
      queryClient.invalidateQueries({ queryKey });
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

  const getItemColorClass = (color: string = 'blue') => {
    const colorMap = {
      blue: 'bg-blue',
      emerald: 'bg-emerald', 
      amber: 'bg-amber',
      purple: 'bg-purple',
      indigo: 'bg-indigo'
    };
    return colorMap[color as keyof typeof colorMap] || 'bg-blue';
  };

  const getItemGradients = (color: string = 'blue') => {
    const gradientMap = {
      blue: { from: '#3B82F6', to: '#1E40AF' },
      emerald: { from: '#10B981', to: '#047857' },
      amber: { from: '#F59E0B', to: '#D97706' },
      purple: { from: '#8B5CF6', to: '#7C3AED' },
      indigo: { from: '#6366F1', to: '#4F46E5' }
    };
    return gradientMap[color as keyof typeof gradientMap] || gradientMap.blue;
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
                proposals={proposals}
                onProposalChange={onProposalChange}
                showProposalButtons={showProposalButtons}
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
                  proposals={proposals}
                  onProposalChange={onProposalChange}
                  showProposalButtons={showProposalButtons}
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
  const dayOrder = ['day-1', 'day-2', 'day-3', 'day-4', 'day-5'];
  const sortedDays = Object.entries(agendaByDay).sort(([dayIdA], [dayIdB]) => {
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
    : summitView === 'single' && singleDayView
    ? dayDurations.filter(day => day.dayId === singleDayView)
    : dayDurations;

  return (
    <div className="bg-gradient-to-br from-slate-50 to-blue-50/30 h-full flex flex-col">
      {/* Premium Executive Header */}
      <div className="border-b border-slate-200/60 bg-white/80 backdrop-blur-sm px-8 py-6 flex-shrink-0 shadow-sm">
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
                <button
                  onClick={() => setSummitView('single')}
                  className={`px-4 py-2 rounded-lg text-sm transition-all ${
                    summitView === 'single' 
                      ? 'bg-slate-100 text-black font-bold shadow-md border border-slate-300' 
                      : 'text-slate-900 font-medium hover:bg-slate-50 hover:font-semibold'
                  }`}
                >
                  Single Day View
                </button>
              </div>
            </div>
            
            {showProposalButtons && proposals && onProposalChange && (
              <Dialog>
                <DialogTrigger asChild>
                  <Button className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg hover:shadow-xl transition-all duration-200">
                    <MessageSquare className="w-4 h-4 mr-2" />
                    Propose Overall Change
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl">
                  <DialogHeader>
                    <DialogTitle>Overall Summit Proposal</DialogTitle>
                    <DialogDescription>
                      Share comprehensive feedback and suggestions for the complete summit agenda
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4">
                    <Textarea
                      placeholder="Describe your proposed changes for the overall summit agenda structure, timing, or content..."
                      value={proposals.overall}
                      onChange={(e) => onProposalChange({
                        ...proposals,
                        overall: e.target.value
                      })}
                      className="min-h-[150px]"
                    />
                    <Button onClick={() => {}} className="w-full">
                      Submit Overall Proposal
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            )}
          </div>

        </div>
      </div>
      
      {/* Premium Executive Calendar Grid */}
      <div className="flex-1 overflow-auto bg-white/60 backdrop-blur-sm">
        <div className="grid shadow-inner relative" style={{ 
          minHeight: summitView === 'single' ? `${17 * 60 + 64}px` : `${17 * 80 + 64}px`,
          gridTemplateColumns: summitView === 'single' 
            ? `64px 1fr` 
            : `64px ${Array(filteredDays.length).fill('1fr').join(' ')}`
        }}>
          {/* Compact Time Column */}
          <div className="border-r border-slate-200/60 bg-gradient-to-b from-slate-50 to-slate-100/50">
            <div className="h-16 border-b border-slate-200/60 bg-white/80 flex items-center justify-center">
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Time</div>
            </div>
            {Array.from({ length: 17 }, (_, i) => {
              const hour = 7 + i;
              let hourNumber, period;
              if (hour === 24) {
                hourNumber = "12";
                period = "AM";
              } else if (hour > 24) {
                hourNumber = `${hour - 24}`;
                period = "AM";
              } else if (hour === 12) {
                hourNumber = "12";
                period = "PM";
              } else if (hour > 12) {
                hourNumber = `${hour - 12}`;
                period = "PM";
              } else {
                hourNumber = `${hour}`;
                period = "AM";
              }
              return (
                <div key={hour} className={`border-b border-slate-100/60 p-2 flex flex-col items-center justify-start pt-2 relative ${
                  summitView === 'single' ? 'h-15' : 'h-20'
                }`}>
                  {/* Stacked Time Format */}
                  <div className="flex flex-col items-center leading-none">
                    <div className={`font-semibold text-slate-700 leading-none ${
                      summitView === 'single' ? 'text-base' : 'text-lg'
                    }`}>
                      {hourNumber}
                    </div>
                    <div className="text-xs font-light text-slate-500 leading-none mt-0.5">
                      {period}
                    </div>
                  </div>
                  {/* Thin horizontal line extending to the right */}
                  <div className={`absolute right-0 w-2 h-px bg-slate-200 ${
                    summitView === 'single' ? 'top-4' : 'top-6'
                  }`}></div>
                </div>
              );
            })}
          </div>
          
          {/* Premium Day Columns */}
          {filteredDays.map((dayInfo) => (
            <div key={dayInfo.dayId} className="border-r border-slate-200/60 relative bg-gradient-to-b from-white to-slate-50/30 overflow-visible">
              {/* Premium Day Header */}
              <div 
                className={`h-16 border-b border-slate-200/60 bg-white/90 backdrop-blur-sm px-4 py-3 flex items-center justify-between ${
                  summitView !== 'single' && onDayHeaderClick ? 'cursor-pointer hover:bg-slate-50/80 transition-colors' : ''
                }`}
                onClick={() => {
                  if (summitView !== 'single' && onDayHeaderClick) {
                    onDayHeaderClick(dayInfo.dayId);
                  }
                }}
              >
                {summitView === 'single' ? (
                  // Single Day View with hybrid navigation
                  <div className="flex items-center space-x-4 w-full">
                    {/* Previous Day Arrow */}
                    <Button
                      variant="ghost"
                      size="sm"
                      className={`p-2 rounded-lg transition-all ${
                        ['day-1', 'day-2', 'day-3', 'day-4', 'day-5'].indexOf(dayInfo.dayId) === 0
                          ? 'opacity-40 cursor-not-allowed'
                          : 'hover:bg-slate-100/80 text-slate-600 hover:text-slate-900'
                      }`}
                      disabled={['day-1', 'day-2', 'day-3', 'day-4', 'day-5'].indexOf(dayInfo.dayId) === 0}
                      onClick={() => {
                        const dayOrder = ['day-1', 'day-2', 'day-3', 'day-4', 'day-5'];
                        const currentIndex = dayOrder.indexOf(dayInfo.dayId);
                        if (currentIndex > 0 && onDaySwitch) {
                          onDaySwitch(dayOrder[currentIndex - 1]);
                        }
                      }}
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </Button>

                    {/* Central day info with dropdown */}
                    <div className="flex items-center space-x-3 flex-1">
                      <div className="w-4 h-4 bg-gradient-to-br from-tangoo-primary to-tangoo-secondary rounded-full shadow-sm"></div>
                      <div className="flex-1">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button className="text-left hover:bg-slate-50/80 rounded-lg p-2 transition-colors cursor-pointer">
                              <div className="text-2xl font-bold text-slate-900">
                                {dayInfo.title}
                              </div>
                              <div className="text-base text-slate-500 mt-0.5">
                                {dayInfo.items?.length || 0} sessions • {Math.round(dayInfo.totalMinutes / 60 * 10) / 10}h
                              </div>
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent 
                            align="start" 
                            className="w-64 bg-white/95 backdrop-blur-sm border border-slate-200/60 shadow-xl rounded-xl"
                          >
                            {['day-1', 'day-2', 'day-3', 'day-4', 'day-5'].map((dId) => {
                              const day = sortedDays.find(([id]) => id === dId);
                              if (!day) return null;
                              const [, dData] = day;
                              return (
                                <DropdownMenuItem
                                  key={dId}
                                  onClick={() => onDaySwitch && onDaySwitch(dId)}
                                  className={`p-3 cursor-pointer rounded-lg transition-colors ${
                                    dId === dayInfo.dayId
                                      ? 'bg-slate-100 font-semibold text-slate-900'
                                      : 'hover:bg-slate-50/80 text-slate-700'
                                  }`}
                                >
                                  <div className="flex items-center space-x-3">
                                    <div className={`w-3 h-3 rounded-full ${
                                      dId === dayInfo.dayId
                                        ? 'bg-gradient-to-br from-tangoo-primary to-tangoo-secondary'
                                        : 'bg-slate-300'
                                    }`}></div>
                                    <div>
                                      <div className="font-medium">{dData.title}</div>
                                      <div className="text-xs text-slate-500">
                                        {dData.items?.length || 0} sessions
                                      </div>
                                    </div>
                                  </div>
                                </DropdownMenuItem>
                              );
                            })}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>

                    {/* Next Day Arrow */}
                    <Button
                      variant="ghost"
                      size="sm"
                      className={`p-2 rounded-lg transition-all ${
                        ['day-1', 'day-2', 'day-3', 'day-4', 'day-5'].indexOf(dayInfo.dayId) === ['day-1', 'day-2', 'day-3', 'day-4', 'day-5'].length - 1
                          ? 'opacity-40 cursor-not-allowed'
                          : 'hover:bg-slate-100/80 text-slate-600 hover:text-slate-900'
                      }`}
                      disabled={['day-1', 'day-2', 'day-3', 'day-4', 'day-5'].indexOf(dayInfo.dayId) === ['day-1', 'day-2', 'day-3', 'day-4', 'day-5'].length - 1}
                      onClick={() => {
                        const dayOrder = ['day-1', 'day-2', 'day-3', 'day-4', 'day-5'];
                        const currentIndex = dayOrder.indexOf(dayInfo.dayId);
                        if (currentIndex < dayOrder.length - 1 && onDaySwitch) {
                          onDaySwitch(dayOrder[currentIndex + 1]);
                        }
                      }}
                    >
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  </div>
                ) : (
                  // Multi-day view (existing layout)
                  <div className="flex items-center space-x-3">
                    <div className="w-3 h-3 bg-gradient-to-br from-tangoo-primary to-tangoo-secondary rounded-full shadow-sm"></div>
                    <div>
                      <div className="font-bold text-slate-900 text-sm">
                        {dayInfo.title}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {dayInfo.items?.length || 0} sessions • {Math.round(dayInfo.totalMinutes / 60 * 10) / 10}h
                      </div>
                    </div>
                  </div>
                )}
                {showProposalButtons && proposals && onProposalChange && (
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button variant="ghost" size="sm" className="text-blue-600 hover:bg-blue-50/80 backdrop-blur-sm">
                        <MessageSquare className="w-3 h-3" />
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Propose Changes for {dayInfo.title}</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4">
                        <Textarea
                          placeholder={`Propose changes for ${dayInfo.title}...`}
                          value={proposals.days[dayInfo.dayId] || ''}
                          onChange={(e) => onProposalChange({
                            ...proposals,
                            days: { ...proposals.days, [dayInfo.dayId]: e.target.value }
                          })}
                        />
                        <Button className="w-full">Submit Day Proposal</Button>
                      </div>
                    </DialogContent>
                  </Dialog>
                )}
              </div>
              
              {/* Refined Time Grid - Extended to 17 hours (7 AM to 11 PM) */}
              {Array.from({ length: 17 }, (_, i) => (
                <div key={i} className={`border-b border-slate-100/40 ${
                  summitView === 'single' ? 'h-15' : 'h-20'
                }`}></div>
              ))}
              
              {/* Premium Session Blocks - Precise Time-Based Positioning with Collision Detection */}
              {(() => {
                const pixelsPerHour = summitView === 'single' ? 60 : 80; // Compact 60px per hour in single view
                const pixelsPerMinute = pixelsPerHour / 60; // px per minute
                const viewStartMinutes = 7 * 60; // 7:00 AM in minutes
                const minTileHeight = summitView === 'single' ? 30 : 40; // Smaller minimum height for single view

                // Step 1: Calculate precise timing for each session
                const sessionTimes = dayInfo.items?.map((item: any, index: number) => {
                  let sessionStartTime;
                  if (item.startTime && item.startTime !== '') {
                    sessionStartTime = timeToMinutes(item.startTime);
                  } else {
                    // Calculate based on previous items
                    sessionStartTime = timeToMinutes(dayInfo.startTime);
                    for (let i = 0; i < index; i++) {
                      sessionStartTime += dayInfo.items[i].duration;
                    }
                  }
                  
                  return {
                    ...item,
                    index,
                    startTime: sessionStartTime,
                    endTime: sessionStartTime + item.duration,
                    duration: item.duration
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
                    // Calculate precise positioning
                    const minutesFromViewStart = Math.max(0, session.startTime - viewStartMinutes);
                    const topPosition = minutesFromViewStart * pixelsPerMinute;
                    const calculatedHeight = session.duration * pixelsPerMinute;
                    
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
                        key={`${dayInfo.dayId}-${session.index}`}
                        className={`absolute rounded-xl group cursor-pointer transition-all duration-300 border border-white/30 hover:shadow-2xl hover:z-[9999] hover:-translate-y-0.5 backdrop-blur-sm ${
                          isInEditMode ? 'ring-2 ring-blue-500 z-[9999]' : 
                          selectedSession?.id === session.id ? 'ring-2 ring-tangoo-primary ring-opacity-50 z-[9999]' : 'z-10'
                        }`}
                        style={{
                          top: `${64 + topPosition + 4}px`,
                          left: leftPositionPercent,
                          width: tileWidthPercent,
                          height: `${finalHeight}px`,
                          minHeight: is15MinSession ? '20px' : `${minTileHeight}px`,
                          boxSizing: 'border-box',
                          zIndex: isInEditMode ? 9999 : 10,
                          background: (() => {
                            const gradients = getItemGradients(session.color || 'blue');
                            return `linear-gradient(135deg, ${gradients.from} 0%, ${gradients.to} 100%)`;
                          })()
                        }}
                        onMouseEnter={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          setHoveredItem({ itemId: session.id, dayId: dayInfo.dayId, rect });
                        }}
                        onMouseLeave={() => {
                          setHoveredItem(null);
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          // Toggle session selection for side panel
                          if (onSessionSelect) {
                            onSessionSelect(selectedSession?.id === session.id ? null : session);
                          }
                        }}
                        onDragStart={(e) => {
                          if (!isReadOnly && !isDraftMode) {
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
                        draggable={!isReadOnly && !isDraftMode}
                      >


                        {/* Adaptive Content Based on Final Tile Size */}
                        <div 
                          className={`agenda-calendar-tile h-full w-full flex items-center justify-center overflow-hidden ${is15MinSession ? 'p-0' : finalHeight < 50 ? 'p-1' : finalHeight < 80 ? 'p-2' : 'p-3'}`}
                          style={{ boxSizing: 'border-box' }}
                        >
                          {/* 15-minute sessions show no title to prevent overlap */}
                          {!is15MinSession && (
                            <div 
                              className={`agenda-calendar-title text-center font-medium text-white leading-tight break-words ${
                                finalHeight < 50 ? 'text-[9px]' : 
                                finalHeight < 80 ? 'text-[10px]' : 
                                'text-xs'
                              }`}
                              style={{
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                display: '-webkit-box',
                                WebkitLineClamp: Math.max(1, Math.floor(finalHeight / 16)),
                                WebkitBoxOrient: 'vertical',
                                boxSizing: 'border-box'
                              }}
                              title={session.title} // Tooltip for overflow
                            >
                              {session.title}
                            </div>
                          )}
                          {/* 15-minute sessions show only a minimal visual indicator */}
                          {is15MinSession && (
                            <div 
                              className="w-full h-full opacity-80"
                              title={`${session.title} (15 min)`} // Full tooltip for 15-min sessions
                              style={{ boxSizing: 'border-box' }}
                            />
                          )}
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
  {(hoveredItem || fixedPopover) && (() => {
    const popoverData = fixedPopover || hoveredItem;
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
        onMouseEnter={() => {
          if (!isFixed) {
            setHoveredItem(popoverData);
          }
        }}
        onMouseLeave={() => {
          if (!isFixed) {
            setHoveredItem(null);
          }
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
                {!isInEditMode && canEditContent && (
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      console.log('Edit button clicked for item:', item.id);
                      
                      // Force update edit mode state
                      setEditMode({ itemId: item.id.toString(), dayId: popoverData.dayId });
                      
                      // Set form data with all required fields
                      setEditFormData({
                        ...item,
                        startTime: item.startTime || '',
                        endTime: item.endTime || '',
                        facilitator: item.facilitator || '',
                        objective: item.objective || '',
                        description: item.description || '',
                        clickupUrl: item.clickupUrl || '',
                        notesUrl: item.notesUrl || '',
                        slidesUrl: item.slidesUrl || '',
                        color: item.color || 'blue'
                      });
                      
                      console.log('Edit mode set, form data:', item);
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
                      onClick={(e) => {
                        e.stopPropagation();
                        saveEditForm();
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
                    setHoveredItem(null);
                    setFixedPopover(null);
                    setEditMode(null);
                  }}
                  className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
            {isInEditMode ? (
              // Edit Form
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Start Time</label>
                    <input
                      type="time"
                      value={editFormData.startTime || ''}
                      onChange={(e) => handleEditFormChange('startTime', e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Duration (min)</label>
                    <input
                      type="number"
                      value={editFormData.duration || ''}
                      onChange={(e) => handleEditFormChange('duration', parseInt(e.target.value) || 0)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      min="1"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">End Time</label>
                    <input
                      type="time"
                      value={editFormData.endTime || ''}
                      onChange={(e) => handleEditFormChange('endTime', e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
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
                  {/* Start Time - Always show */}
                  {item.startTime && (
                    <div className="flex items-center space-x-2 text-slate-600">
                      <div className="w-5 h-5 bg-gradient-to-br from-green-100 to-green-200 rounded-lg flex items-center justify-center">
                        <svg className="w-3 h-3 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </div>
                      <div>
                        <div className="font-medium text-xs text-slate-500 uppercase">Start Time</div>
                        <div className="font-semibold">{item.startTime}</div>
                      </div>
                    </div>
                  )}
                  
                  {/* End Time - Only show if exists */}
                  {item.endTime && (
                    <div className="flex items-center space-x-2 text-slate-600">
                      <div className="w-5 h-5 bg-gradient-to-br from-red-100 to-red-200 rounded-lg flex items-center justify-center">
                        <svg className="w-3 h-3 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </div>
                      <div>
                        <div className="font-medium text-xs text-slate-500 uppercase">End Time</div>
                        <div className="font-semibold">{item.endTime}</div>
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
                      <div className="font-semibold">{item.duration} minutes</div>
                    </div>
                  </div>
                  
                  {/* Facilitator - Only show if exists */}
                  {item.facilitator && (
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
                      {item.objective.split('\n').map((line, idx) => (
                        <div key={idx} className="mb-1">{line}</div>
                      ))}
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
                      {item.description.split('\n').map((line, idx) => (
                        <div key={idx} className="mb-1">{line}</div>
                      ))}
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
                    {[
                      { value: 'blue', label: 'Blue', bg: 'bg-blue-500', border: 'border-blue-500' },
                      { value: 'emerald', label: 'Green', bg: 'bg-emerald-500', border: 'border-emerald-500' },
                      { value: 'amber', label: 'Orange', bg: 'bg-amber-500', border: 'border-amber-500' },
                      { value: 'purple', label: 'Purple', bg: 'bg-purple-500', border: 'border-purple-500' },
                      { value: 'indigo', label: 'Indigo', bg: 'bg-indigo-500', border: 'border-indigo-500' }
                    ].map((color) => (
                      <button
                        key={color.value}
                        type="button"
                        onClick={() => handleEditFormChange('color', color.value)}
                        className={`w-full h-12 rounded-lg border-2 transition-all duration-200 hover:scale-105 ${color.bg} ${
                          (editFormData.color || 'blue') === color.value 
                            ? `${color.border} ring-2 ring-offset-2 ring-slate-400` 
                            : 'border-slate-200'
                        }`}
                        title={color.label}
                      >
                        <span className="sr-only">{color.label}</span>
                      </button>
                    ))}
                  </div>
                  <div className="text-xs text-slate-500 mt-1 text-center">
                    Selected: {['blue', 'emerald', 'amber', 'purple', 'indigo'].find(c => c === (editFormData.color || 'blue'))?.replace('emerald', 'green') || 'Blue'}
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
          </div>
        </div>
      </div>
    );
  })()}
  
  </div>
);
}

