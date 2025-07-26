import React, { useState, useMemo, useEffect } from "react";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import { useIsMobile } from "@/hooks/useIsMobile";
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
  onDownloadPDF?: () => void;
  onDataChange?: () => void;
  selectedVersionId?: number;
  onVersionChange?: (versionId: number) => void;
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
