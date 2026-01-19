import React, { useState, useMemo, useEffect } from "react";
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
import {
  MessageSquare,
  Edit3,
  Save,
  X,
  ExternalLink,
  Send,
  FileText,
  Plus,
  ChevronLeft,
  ChevronRight,
  Link2,
  Copy,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  timeToMinutes,
  minutesToTime,
  calculateDuration,
  calculateEndTime,
  calculateStartTime,
  isValidTime,
  formatTimeForInput,
} from "@/lib/time-utils";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import DraggableCalendarGrid from "./DraggableCalendarGrid";
import SessionRatingForm from "./SessionRatingForm";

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
  const [suggestion, setSuggestion] = useState("");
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
        description:
          "Your overall agenda suggestion has been submitted successfully.",
      });
      setSuggestion("");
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
      type: "overall",
      suggestion: suggestion.trim(),
      sessionTitle: "Overall Agenda",
      userEmail: user?.email,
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
            {submitSuggestionMutation.isPending
              ? "Submitting..."
              : "Submit Suggestion"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Session Suggestion Component
function SessionSuggestionForm({
  item,
  onClose,
}: {
  item: AgendaItem;
  onClose: () => void;
}) {
  const [suggestion, setSuggestion] = useState("");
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
      setSuggestion("");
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
      type: "session",
      suggestion: suggestion.trim(),
      sessionTitle: item.title,
      sessionId: item.id,
      userEmail: user?.email,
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
            {submitSuggestionMutation.isPending
              ? "Submitting..."
              : "Submit Suggestion"}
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
  onTimeUpdate: (
    item: AgendaItem,
    field: "startTime" | "endTime" | "duration",
    value: string,
  ) => void;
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
  isReadOnly = false,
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

  const getItemColorClass = (color: string = "blue") => {
    const colorClasses = {
      blue: "bg-blue-500",
      emerald: "bg-emerald-500",
      amber: "bg-amber-500",
      purple: "bg-purple-500",
      indigo: "bg-indigo-500",
    };
    return colorClasses[color as keyof typeof colorClasses] || "bg-blue-500";
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`agenda-item-tile group relative rounded-lg p-3 transition-shadow duration-200 hover:shadow-lg cursor-pointer session-card`}
      onClick={() => onToggleExpanded(item.id.toString())}
    >
      {!isReadOnly && (
        <span
          className="drag-handle absolute top-2 right-2 text-slate-400 hover:text-tangoo-primary cursor-grab active:cursor-grabbing opacity-0 group-hover:opacity-100"
          {...attributes}
          {...listeners}
        >
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 16 16">
            <path d="M7 2a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0zM7 5a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0zM7 8a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm-3 3a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm-3 3a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0z" />
          </svg>
        </span>
      )}

      <div className="agenda-tile-title-container w-full h-full flex items-center justify-center">
        {editingItem === item.id.toString() && editingField === "title" ? (
          <div className="flex items-center space-x-2 w-full">
            <Input
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              className="agenda-tile-title-edit font-semibold text-slate-700"
              onKeyDown={(e) => {
                if (e.key === "Enter") onSaveEdit();
                if (e.key === "Escape") onCancelEdit();
              }}
              autoFocus
            />
            <button
              onClick={onSaveEdit}
              className="text-green-600 hover:text-green-800 flex-shrink-0"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M5 13l4 4L19 7"
                ></path>
              </svg>
            </button>
            <button
              onClick={onCancelEdit}
              className="text-red-600 hover:text-red-800 flex-shrink-0"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M6 18L18 6M6 6l12 12"
                ></path>
              </svg>
            </button>
          </div>
        ) : (
          <h3
            className="agenda-tile-title font-semibold text-slate-700 text-center"
            onClick={
              !isReadOnly
                ? (e) => {
                    e.stopPropagation();
                    onStartEdit(item, "title");
                  }
                : undefined
            }
          >
            {item.title}
          </h3>
        )}
      </div>
    </div>
  );
}

const AgendaBoard = React.memo(
  function AgendaBoard({
    agendaItems = [],
    isReadOnly = false,
    onAddSession,
    onDownloadPDF,
    onDataChange,
    selectedVersionId,
    isTransitioning = false,
  }: AgendaBoardProps) {
    const { canEditContent, canMakeSuggestions, user } = useAuth();
    const { toast } = useToast();
    const { isMobile, isTablet } = useMobile();

    // Mobile-specific state
    const [currentDayIndex, setCurrentDayIndex] = useState(0);
    const [mobileFullScreen, setMobileFullScreen] = useState<string | null>(
      null,
    );

    const dayKeys = ["day-1", "day-2", "day-3", "day-4", "day-5"];
    const dayTitles = {
      "day-1": "Day 1 (Monday): Jan 19",
      "day-2": "Day 2 (Tuesday): Jan 20",
      "day-3": "Day 3 (Wednesday): Jan 21",
      "day-4": "Day 4 (Thursday): Jan 22",
      "day-5": "Day 5 (Friday): Jan 23",
    };

    const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());
    const [editingItem, setEditingItem] = useState<string | null>(null);
    const [editingField, setEditingField] = useState<string | null>(null);
    const [editValue, setEditValue] = useState<string>("");
    const [summitView, setSummitView] = useState<"full" | "core">("full");
    const [editMode, setEditMode] = useState<{
      itemId: string;
      dayId: string;
    } | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [draggedItem, setDraggedItem] = useState<AgendaItem | null>(null);
    const [useDraggableCalendar, setUseDraggableCalendar] = useState(true);
    const [snapIncrement, setSnapIncrement] = useState<15 | 30>(15);

    // Click-based popover system state
    const [fixedPopover, setFixedPopover] = useState<{
      itemId: number;
      dayId: string;
      rect: DOMRect;
    } | null>(null);
    const [showSuggestionForm, setShowSuggestionForm] =
      useState<boolean>(false);
    const [editingTile, setEditingTile] = useState<{
      itemId: number;
      dayId: string;
    } | null>(null);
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
        startTime: item.startTime || "",
        endTime: item.endTime || "",
        facilitator: item.facilitator || "",
        objectives: item.objective || "",
        description: item.description || "",
        clickupUrl: "", // These would come from a resources field if implemented
        notesUrl: "",
        slidesUrl: "",
      });
    };

    const saveTileEdit = async () => {
      if (!editingTile) return;

      try {
        const dataToSave = {
          startTime: tileFormData.startTime || "",
          endTime: tileFormData.endTime || "",
          facilitator: (tileFormData.facilitator || "").trim(),
          objective: (tileFormData.objectives || "").trim(),
          description: (tileFormData.description || "").trim(),
        };

        await apiRequest(`/api/agenda/${editingTile.itemId}`, {
          method: "PUT",
          body: JSON.stringify(dataToSave),
        });

        // CRITICAL: Complete cache invalidation and immediate fresh data fetch
        console.log("🔄 Session updated, forcing complete cache refresh");

        // Trigger parent refresh for immediate UI update
        if (onDataChange) {
          onDataChange();
        }

        // Force immediate local update and refresh
        queryClient.clear();
        await queryClient.invalidateQueries({ queryKey: ["/api/agenda"] });
        await queryClient.refetchQueries({ queryKey: ["/api/agenda"] });

        console.log(
          "🔄 Tile edit saved - implementing page refresh for consistency",
        );

        // Close popover and clear editing states immediately
        setEditingTile(null);
        setTileFormData({});
        setFixedPopover(null);

        // Clear cache and refresh page for fresh data
        queryClient.clear();
        console.log("✅ Session updated successfully - refreshing display...");

        // SMOOTH popover edit strategy - background update only
        console.log("🔄 Popover edit - background refresh");
        queryClient.invalidateQueries({ queryKey: ["/api/agenda"] });
        queryClient.refetchQueries({ queryKey: ["/api/agenda"] });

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
          method: "DELETE",
        });

        console.log("✅ Successfully deleted item, refreshing UI");

        // SMOOTH deletion strategy - no visual interruption
        console.log("🔄 Smooth deletion strategy - background update");

        // 1. Optimistic update for immediate visual feedback
        queryClient.setQueryData(
          ["/api/agenda"],
          (oldData: AgendaItem[] | undefined) => {
            if (!oldData) return oldData;
            return oldData.filter((item) => item.id !== itemId);
          },
        );

        // 2. Silently invalidate and refetch data in background
        queryClient.invalidateQueries({ queryKey: ["/api/agenda"] });
        queryClient.refetchQueries({ queryKey: ["/api/agenda"] });

        // 3. NO force re-render or parent refresh to avoid visual interruption
        setEditMode(null);
        setFixedPopover(null);

        toast({
          title: "Success",
          description: "Session deleted successfully",
        });
      } catch (error) {
        console.error("Failed to delete agenda item:", error);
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
      if (!target.closest(".tile-popover") && !target.closest(".agenda-tile")) {
        setFixedPopover(null);
        setEditingTile(null);
      }
    };

    // Add click outside listener
    useEffect(() => {
      document.addEventListener("mousedown", handleOutsideClick);
      return () =>
        document.removeEventListener("mousedown", handleOutsideClick);
    }, []);

    // Deep linking: Auto-open session from URL query parameter (for QR code support)
    useEffect(() => {
      if (!agendaItems || agendaItems.length === 0) return;

      const urlParams = new URLSearchParams(window.location.search);
      const sessionIdParam = urlParams.get("sessionId");

      if (sessionIdParam) {
        const sessionId = parseInt(sessionIdParam, 10);
        if (!isNaN(sessionId)) {
          const targetSession = agendaItems.find(
            (item) => item.id === sessionId,
          );

          if (targetSession) {
            // Create a mock DOMRect for popover positioning (center of screen)
            const mockRect = new DOMRect(
              window.innerWidth / 2 - 100,
              window.innerHeight / 3,
              200,
              100,
            );

            // Open the session popover
            setFixedPopover({
              itemId: targetSession.id,
              dayId: targetSession.dayId,
              rect: mockRect,
            });

            // Clean up URL without page refresh
            window.history.replaceState({}, "", window.location.pathname);
          }
        }
      }
    }, [agendaItems]);

    // Copy direct link to clipboard (for QR code generation)
    const copySessionLink = async (sessionId: number) => {
      const url = `${window.location.origin}/?sessionId=${sessionId}`;
      try {
        await navigator.clipboard.writeText(url);
        toast({
          title: "Link Copied",
          description: "Direct link copied to clipboard!",
        });
      } catch (error) {
        toast({
          title: "Error",
          description: "Failed to copy link",
          variant: "destructive",
        });
      }
    };

    // Utility functions for time calculations
    const calculateEndTime = (startTime: string, duration: number): string => {
      if (!startTime || typeof startTime !== "string") return "";
      const [hours, minutes] = startTime.split(":").map(Number);
      const totalMinutes = hours * 60 + minutes + duration;
      const endHours = Math.floor(totalMinutes / 60);
      const endMinutes = totalMinutes % 60;
      return `${endHours.toString().padStart(2, "0")}:${endMinutes.toString().padStart(2, "0")}`;
    };

    const calculateDuration = (startTime: string, endTime: string): number => {
      if (
        !startTime ||
        !endTime ||
        typeof startTime !== "string" ||
        typeof endTime !== "string"
      )
        return 0;
      const [startHours, startMinutes] = startTime.split(":").map(Number);
      const [endHours, endMinutes] = endTime.split(":").map(Number);
      const startTotalMinutes = startHours * 60 + startMinutes;
      const endTotalMinutes = endHours * 60 + endMinutes;
      return endTotalMinutes - startTotalMinutes;
    };

    // Handle edit form changes with automatic calculations
    const handleEditFormChange = (field: string, value: string | number) => {
      setEditFormData((prev) => {
        const updated = { ...prev, [field]: value };

        // Auto-calculate based on changes
        if (field === "duration" && updated.startTime) {
          updated.endTime = calculateEndTime(updated.startTime, Number(value));
        } else if (field === "startTime" && updated.duration) {
          updated.endTime = calculateEndTime(value as string, updated.duration);
        } else if (field === "endTime" && updated.startTime) {
          updated.duration = calculateDuration(
            updated.startTime,
            value as string,
          );
        }

        return updated;
      });
    };

    // Save edit form data - simplified approach
    const saveEditForm = async () => {
      if (!editMode) return;

      console.log("🚀 Starting simplified save...");

      try {
        // Prepare the data with proper field mapping and ensure proper types
        const dataToSave = {
          title: (editFormData.title || "").trim(),
          duration: Number(editFormData.duration) || 0,
          startTime: editFormData.startTime || "",
          endTime: editFormData.endTime || "",
          objective: (editFormData.objective || "").trim(),
          description: (editFormData.description || "").trim(),
          facilitator: (editFormData.facilitator || "").trim(),
          location: (editFormData.location || "").trim(),
          dayId: editFormData.dayId || "",
          // Add URL fields
          clickupUrl: editFormData.clickupUrl || "",
          notesUrl: editFormData.notesUrl || "",
          slidesUrl: editFormData.slidesUrl || "",
          // Add color field
          color: editFormData.color || "blue",
        };

        console.log("Saving agenda item:", dataToSave);

        try {
          const response = await fetch(`/api/agenda/${editMode.itemId}`, {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify(dataToSave),
          });

          console.log(
            "📡 Fetch response status:",
            response.status,
            response.statusText,
          );

          if (!response.ok) {
            const errorText = await response.text();
            console.error("❌ API Error:", response.status, errorText);
            throw new Error(
              `Failed to update item: ${response.status} ${errorText}`,
            );
          }

          const responseData = await response.json();
          console.log("✅ API call successful:", responseData);
        } catch (fetchError) {
          console.error("❌ Fetch failed:", fetchError);
          throw fetchError;
        }

        // Simple success handling - just close edit mode and show success
        setEditMode(null);
        setEditFormData({});

        toast({
          title: "Success",
          description: "Session updated successfully",
        });

        // SMOOTH refresh strategy - no visual interruption
        console.log("🔄 Smooth refresh strategy - background update");

        // 1. Silently invalidate and refetch data in background
        queryClient.invalidateQueries({ queryKey: ["/api/agenda"] });
        queryClient.refetchQueries({ queryKey: ["/api/agenda"] });

        // 2. NO force re-render or parent refresh to avoid visual interruption
        // The React Query will automatically update the UI when fresh data arrives

        console.log("✅ Simple refresh completed");

        console.log("✅ Save process completed");
      } catch (error) {
        console.error("❌ Save failed:", error);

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
      }),
    );

    // Group agenda items by day - force refresh with current timestamp

    // Smooth dependency on agendaItems - no forced re-renders
    useEffect(() => {
      if (agendaItems) {
        console.log("📊 AgendaItems changed, smooth update");

        // Allow natural React re-render without forcing keys
      }
    }, [agendaItems]);

    const [isUpdating, setIsUpdating] = useState(false);

    const agendaByDay = useMemo(() => {
      console.log(
        "🔄 Smooth agendaByDay update with",
        agendaItems?.length || 0,
        "items for version:",
        selectedVersionId,
      );

      if (!agendaItems) return {};

      // Use stable reference to prevent calendar grid rebuild
      const freshItems = agendaItems;
      console.log("🔄 Using fresh items copy to prevent stale data");

      const grouped: {
        [key: string]: {
          title: string;
          startTime: string;
          items: AgendaItem[];
        };
      } = {};

      const dayTitles = {
        "day-1": "Day 1 (Monday): Jan 19",
        "day-2": "Day 2 (Tuesday): Jan 20",
        "day-3": "Day 3 (Wednesday): Jan 21",
        "day-4": "Day 4 (Thursday): Jan 22",
        "day-5": "Day 5 (Friday): Jan 23",
      };

      const dayStartTimes = {
        "day-1": "16:30",
        "day-2": "08:00",
        "day-3": "09:30",
        "day-4": "09:00",
        "day-5": "09:30",
      };

      freshItems.forEach((item: any) => {
        console.log(
          `📋 Processing fresh item: ${item.title} - startTime: ${item.startTime}, color: ${item.color}, objective: ${item.objective}`,
        );

        // Debug the specific test item
        if (item.title === "UI Test Session") {
          console.log("🎯 UI Test Session in agendaByDay building:", {
            id: item.id,
            title: item.title,
            startTime: item.startTime,
            dayId: item.dayId,
            version: selectedVersionId,
          });
        }

        if (!grouped[item.dayId]) {
          grouped[item.dayId] = {
            title:
              dayTitles[item.dayId as keyof typeof dayTitles] || item.dayId,
            startTime:
              dayStartTimes[item.dayId as keyof typeof dayStartTimes] ||
              "09:00",
            items: [],
          };
        }
        grouped[item.dayId].items.push(item);
      });

      // Sort items by position within each day
      Object.values(grouped).forEach((day) => {
        day.items.sort((a, b) => a.position - b.position);
      });

      console.log(
        "✅ Smooth agendaByDay update for version:",
        selectedVersionId,
        grouped,
      );
      return grouped;
    }, [agendaItems, selectedVersionId]);

    // Delete mutation with optimistic update
    const deleteMutation = useMutation({
      mutationFn: async (id: number) => {
        await apiRequest(`/api/agenda/${id}`, {
          method: "DELETE",
        });
      },
      onMutate: async (deletedId: number) => {
        // Cancel any outgoing refetches
        await queryClient.cancelQueries({
          queryKey: ["/api/agenda", selectedVersionId],
        });

        // Snapshot the previous value
        const previousAgenda = queryClient.getQueryData([
          "/api/agenda",
          selectedVersionId,
        ]);

        // Optimistically remove the item
        queryClient.setQueryData(
          ["/api/agenda", selectedVersionId],
          (old: AgendaItem[] | undefined) => {
            return old?.filter((item) => item.id !== deletedId) || [];
          },
        );

        return { previousAgenda };
      },
      onError: (err, deletedId, context) => {
        // Rollback on error
        if (context?.previousAgenda) {
          queryClient.setQueryData(
            ["/api/agenda", selectedVersionId],
            context.previousAgenda,
          );
        }
        // Removed force render - rely on React Query invalidation
      },
      onSettled: async () => {
        // Force immediate UI updates
        await queryClient.invalidateQueries({
          queryKey: ["/api/agenda", selectedVersionId],
        });
        await queryClient.refetchQueries({
          queryKey: ["/api/agenda", selectedVersionId],
        });

        // Trigger parent refresh
        if (onDataChange) {
          onDataChange();
          setTimeout(() => onDataChange(), 100);
        }
      },
    });

    // Update mutation with immediate UI refresh
    const updateMutation = useMutation({
      mutationFn: async ({
        id,
        data,
      }: {
        id: number;
        data: Partial<AgendaItem>;
      }) => {
        return await apiRequest(`/api/agenda/${id}`, {
          method: "PUT",
          body: JSON.stringify(data),
          headers: { "Content-Type": "application/json" },
        });
      },
      onMutate: async ({ id, data }) => {
        // Cancel any outgoing refetches
        await queryClient.cancelQueries({
          queryKey: ["/api/agenda", selectedVersionId],
        });

        // Snapshot the previous value
        const previousAgenda = queryClient.getQueryData([
          "/api/agenda",
          selectedVersionId,
        ]);

        // Optimistically update the cache
        queryClient.setQueryData(
          ["/api/agenda", selectedVersionId],
          (old: AgendaItem[] | undefined) => {
            return (
              old?.map((item) =>
                item.id === id ? { ...item, ...data } : item,
              ) || []
            );
          },
        );

        // Removed force render - rely on React Query optimistic updates

        return { previousAgenda };
      },
      onError: (err, variables, context) => {
        // Rollback on error
        if (context?.previousAgenda) {
          queryClient.setQueryData(
            ["/api/agenda", selectedVersionId],
            context.previousAgenda,
          );
        }
        // Removed force render - rely on React Query invalidation
      },
      onSuccess: async () => {
        console.log("🚀 Update mutation success - forcing parent refresh");

        // Close editing states immediately
        setFixedPopover(null);
        setEditingTile(null);
        setEditMode(null);

        // CRITICAL: Force parent refresh FIRST before any other operations
        console.log(
          "✅ Mutation success - checking for onDataChange callback:",
          !!onDataChange,
        );
        if (onDataChange) {
          console.log("🔄 Calling parent data change callback NOW");
          onDataChange();
          console.log("✅ Parent data change callback completed");
        } else {
          console.error("❌ NO onDataChange callback available!");
        }
      },
      onSettled: async () => {
        // Secondary refresh as backup
        await queryClient.refetchQueries({
          queryKey: ["/api/agenda", selectedVersionId],
        });
      },
    });

    // Bulk position update mutation
    const updatePositionsMutation = useMutation({
      mutationFn: async (updates: { id: number; position: number }[]) => {
        return await apiRequest("POST", "/api/agenda/reorder", { updates });
      },
      onSuccess: async () => {
        queryClient.removeQueries({
          queryKey: ["/api/agenda", selectedVersionId],
        });
        await queryClient.refetchQueries({
          queryKey: ["/api/agenda", selectedVersionId],
        });
      },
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
      if (field === "duration") {
        setEditValue(item.duration.toString());
      } else if (field === "startTime") {
        // Use stored start time or calculate from day schedule
        const currentStartTime = item.startTime || calculateItemStartTime(item);
        setEditValue(formatTimeForInput(currentStartTime));
      } else if (field === "endTime") {
        // Use stored end time or calculate from start time + duration
        const currentEndTime = item.endTime || calculateItemEndTime(item);
        setEditValue(formatTimeForInput(currentEndTime));
      } else {
        setEditValue((item[field as keyof AgendaItem] as string) || "");
      }
    };

    // Helper functions to calculate times
    const calculateItemStartTime = (item: AgendaItem): string => {
      if (item.startTime) return item.startTime;
      // Calculate based on day schedule and position
      const dayData = agendaByDay[item.dayId];
      if (!dayData) return "09:00";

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
    const handleTimeUpdate = (
      item: AgendaItem,
      field: "startTime" | "endTime" | "duration",
      value: string,
    ) => {
      let updateData: any = {};

      if (field === "duration") {
        const newDuration = parseInt(value);
        if (isNaN(newDuration) || newDuration <= 0) return;

        updateData.duration = newDuration;

        // Rule B: Duration change updates end time (keep start time fixed)
        if (item.startTime) {
          updateData.endTime = calculateEndTime(item.startTime, newDuration);
        }
      } else if (field === "startTime") {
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
      } else if (field === "endTime") {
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
        data: updateData,
      });
    };

    const saveEdit = () => {
      if (editingItem && editingField) {
        let updateData: any = {};
        if (editingField === "duration") {
          const newDuration = parseInt(editValue);
          if (isNaN(newDuration) || newDuration <= 0) {
            alert("Please enter a valid duration (positive number)");
            return;
          }
          updateData[editingField] = newDuration;
        } else {
          updateData[editingField] = editValue;
        }

        updateMutation.mutate({
          id: parseInt(editingItem),
          data: updateData,
        });
        setEditingItem(null);
        setEditingField(null);
        setEditValue("");
      }
    };

    const cancelEdit = () => {
      setEditingItem(null);
      setEditingField(null);
      setEditValue("");
    };

    const handleDragEnd = (event: DragEndEvent) => {
      const { active, over } = event;

      if (active.id !== over?.id) {
        const activeItem = agendaItems.find(
          (item) => item.id.toString() === active.id,
        );
        const overItem = agendaItems.find(
          (item) => item.id.toString() === over?.id,
        );

        if (activeItem && overItem && activeItem.dayId === overItem.dayId) {
          const dayItems = agendaByDay[activeItem.dayId].items;
          const oldIndex = dayItems.findIndex(
            (item) => item.id === activeItem.id,
          );
          const newIndex = dayItems.findIndex(
            (item) => item.id === overItem.id,
          );

          if (oldIndex !== newIndex) {
            const reorderedItems = arrayMove(dayItems, oldIndex, newIndex);

            // Update positions for all items in this day
            const updates = reorderedItems.map((item, index) => ({
              id: item.id,
              position: index,
            }));

            updatePositionsMutation.mutate(updates);
          }
        }
      }
    };

    // Fetch session colors from API
    // CRITICAL: Handle null response (401 errors) - use empty array as fallback
    const { data: rawSessionColors } = useQuery<SessionColor[] | null>({
      queryKey: ["/api/session-colors/active"],
    });
    const sessionColors = Array.isArray(rawSessionColors)
      ? rawSessionColors
      : [];

    const getItemColorClass = (color: string = "blue") => {
      const sessionColor = sessionColors.find((c) => c.id === color);
      return sessionColor ? sessionColor.bgClass : "bg-blue-500";
    };

    const getItemGradients = (color: string = "blue") => {
      const sessionColor = sessionColors.find((c) => c.id === color);
      return sessionColor
        ? {
            from: sessionColor.primaryColor,
            to: sessionColor.secondaryColor,
          }
        : {
            from: "#3B82F6",
            to: "#1D4ED8",
          };
    };

    const timeToMinutes = (time: string) => {
      const [hours, minutes] = time.split(":").map(Number);
      return hours * 60 + minutes;
    };

    const minutesToTime = (minutes: number) => {
      const hours = Math.floor(minutes / 60);
      const mins = minutes % 60;
      return `${hours.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}`;
    };

    // Removed old renderAgendaItem function - replaced with SortableItem component

    const renderDay = (dayId: string, dayData: any) => {
      // CRITICAL: Safety check for dayData and dayData.items
      if (!dayData || !Array.isArray(dayData.items)) {
        return null;
      }

      let currentTime = timeToMinutes(dayData.startTime || "09:00");
      const itemIds = dayData.items.map((item: AgendaItem) =>
        item.id.toString(),
      );

      if (isReadOnly) {
        // In read-only mode, disable drag and drop
        return (
          <div key={dayId} className="space-y-2">
            {dayData.items.map((item: AgendaItem) => {
              // Use stored times if available, otherwise calculate from schedule
              const startTimeStr = item.startTime || minutesToTime(currentTime);
              const endTimeStr =
                item.endTime || minutesToTime(currentTime + item.duration);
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
          <SortableContext
            items={itemIds}
            strategy={verticalListSortingStrategy}
          >
            <div key={dayId} className="space-y-2">
              {dayData.items.map((item: AgendaItem) => {
                // Use stored times if available, otherwise calculate from schedule
                const startTimeStr =
                  item.startTime || minutesToTime(currentTime);
                const endTimeStr =
                  item.endTime || minutesToTime(currentTime + item.duration);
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
    const sortedDays = Object.entries(agendaByDay).sort(
      ([dayIdA], [dayIdB]) => {
        const dayOrder = ["day-1", "day-2", "day-3", "day-4", "day-5"];
        return dayOrder.indexOf(dayIdA) - dayOrder.indexOf(dayIdB);
      },
    );

    // Calculate total duration for each day for proportional sizing
    const dayDurations = sortedDays.map(([dayId, dayData]) => {
      const totalMinutes =
        dayData.items?.reduce(
          (sum: number, item: any) => sum + item.duration,
          0,
        ) || 0;
      return { dayId, totalMinutes, ...dayData };
    });

    const maxDuration = Math.max(...dayDurations.map((d) => d.totalMinutes));

    // Create stable day structure that persists during transitions
    const stableDayStructure = useMemo(() => {
      const dayTitles = {
        "day-1": "Day 1 (Monday): Jan 19",
        "day-2": "Day 2 (Tuesday): Jan 20",
        "day-3": "Day 3 (Wednesday): Jan 21",
        "day-4": "Day 4 (Thursday): Jan 22",
        "day-5": "Day 5 (Friday): Jan 23",
      };

      const allDays = ["day-1", "day-2", "day-3", "day-4", "day-5"].map(
        (dayId) => ({
          dayId,
          title: dayTitles[dayId as keyof typeof dayTitles],
          totalMinutes:
            agendaByDay[dayId]?.items?.reduce(
              (sum: number, item: any) => sum + item.duration,
              0,
            ) || 0,
          items: agendaByDay[dayId]?.items || [],
        }),
      );

      return allDays;
    }, [agendaByDay]);

    // Premium view filtering
    // Filter days based on view mode and mobile state
    const filteredDays = isMobile
      ? stableDayStructure.filter(
          (day) => day.dayId === dayKeys[currentDayIndex],
        )
      : summitView === "core"
        ? stableDayStructure.filter((day) =>
            ["day-2", "day-3", "day-4"].includes(day.dayId),
          )
        : stableDayStructure;

    // Mobile day navigation handlers
    const navigateDay = (direction: "prev" | "next") => {
      if (direction === "prev" && currentDayIndex > 0) {
        setCurrentDayIndex(currentDayIndex - 1);
      } else if (direction === "next" && currentDayIndex < dayKeys.length - 1) {
        setCurrentDayIndex(currentDayIndex + 1);
      }
    };

    // Mobile full-screen session modal component with desktop-inspired design
    const MobileSessionModal = ({ sessionId }: { sessionId: string }) => {
      const session = agendaItems?.find(
        (item) => item.id.toString() === sessionId,
      );
      if (!session) return null;

      return (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div
            className="rounded-3xl w-full max-w-lg max-h-[90vh] overflow-hidden shadow-2xl"
            style={{
              background:
                "linear-gradient(180deg, rgba(46, 16, 101, 0.95), rgba(88, 28, 135, 0.9))",
              border: "1px solid rgba(255, 255, 255, 0.15)",
              boxShadow: "0 10px 30px -10px rgba(46, 16, 101, 0.5)",
            }}
          >
            {/* Deep Purple Glass Header */}
            <div className="p-6 border-b border-white/15">
              <div className="flex justify-between items-start">
                <div className="flex-1 pr-4">
                  <h2
                    className="text-xl font-bold leading-tight text-white"
                    style={{
                      fontFamily: "Inter, -apple-system, system-ui, sans-serif",
                      fontWeight: 700,
                    }}
                  >
                    {session.title}
                  </h2>
                </div>
                <button
                  onClick={() => setMobileFullScreen(null)}
                  className="group p-2 text-white/70 hover:text-white hover:bg-white/15 rounded-xl transition-all duration-200 hover:scale-105"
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
                    <div className="flex items-center space-x-2">
                      <div className="w-5 h-5 bg-emerald-500/20 rounded-lg flex items-center justify-center">
                        <svg
                          className="w-3 h-3 text-emerald-400"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                          />
                        </svg>
                      </div>
                      <div>
                        <div
                          className="font-medium text-xs uppercase"
                          style={{ color: "#E0D0FF" }}
                        >
                          Start Time
                        </div>
                        <div className="font-semibold text-white">
                          {session.startTime}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* End Time */}
                  {session.endTime && (
                    <div className="flex items-center space-x-2">
                      <div className="w-5 h-5 bg-red-500/20 rounded-lg flex items-center justify-center">
                        <svg
                          className="w-3 h-3 text-red-400"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                          />
                        </svg>
                      </div>
                      <div>
                        <div
                          className="font-medium text-xs uppercase"
                          style={{ color: "#E0D0FF" }}
                        >
                          End Time
                        </div>
                        <div className="font-semibold text-white">
                          {session.endTime}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Duration and Facilitator */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex items-center space-x-2">
                    <div className="w-5 h-5 bg-sky-500/20 rounded-lg flex items-center justify-center">
                      <svg
                        className="w-3 h-3 text-sky-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                        />
                      </svg>
                    </div>
                    <div>
                      <div
                        className="font-medium text-xs uppercase"
                        style={{ color: "#E0D0FF" }}
                      >
                        Duration
                      </div>
                      <div className="font-semibold text-white">
                        {session.duration} minutes
                      </div>
                    </div>
                  </div>

                  {/* Facilitator */}
                  {session.facilitator && session.facilitator.trim() && (
                    <div className="flex items-start space-x-2">
                      <div className="w-5 h-5 bg-purple-500/20 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
                        <svg
                          className="w-3 h-3 text-purple-400"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                          />
                        </svg>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div
                          className="font-medium text-xs uppercase"
                          style={{ color: "#E0D0FF" }}
                        >
                          Facilitator
                        </div>
                        <div className="font-semibold text-white break-words leading-tight">
                          {session.facilitator}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Learning Objectives - Desktop Format */}
              {session.objective && (
                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <div className="w-5 h-5 bg-amber-500/20 rounded-lg flex items-center justify-center">
                      <svg
                        className="w-3 h-3 text-amber-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                        />
                      </svg>
                    </div>
                    <div
                      className="font-medium text-xs uppercase"
                      style={{ color: "#E0D0FF" }}
                    >
                      Learning Objectives
                    </div>
                  </div>
                  <div className="pl-7 text-white/80 text-sm leading-relaxed break-words">
                    {renderRichText(session.objective)}
                  </div>
                </div>
              )}

              {/* Description - Desktop Format */}
              {session.description && (
                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <div className="w-5 h-5 bg-indigo-500/20 rounded-lg flex items-center justify-center">
                      <svg
                        className="w-3 h-3 text-indigo-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                        />
                      </svg>
                    </div>
                    <div
                      className="font-medium text-xs uppercase"
                      style={{ color: "#E0D0FF" }}
                    >
                      Description
                    </div>
                  </div>
                  <div className="pl-7 text-white/80 text-sm leading-relaxed break-words">
                    {renderRichText(session.description)}
                  </div>
                </div>
              )}

              {/* Location - Desktop Format */}
              {session.location && session.location.trim() && (
                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <div className="w-5 h-5 bg-emerald-500/20 rounded-lg flex items-center justify-center">
                      <svg
                        className="w-3 h-3 text-emerald-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                        />
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                        />
                      </svg>
                    </div>
                    <div
                      className="font-medium text-xs uppercase"
                      style={{ color: "#E0D0FF" }}
                    >
                      Location
                    </div>
                  </div>
                  <div className="pl-7 text-white/80 text-sm leading-relaxed break-words">
                    {session.location}
                  </div>
                </div>
              )}

              {/* Resource Links Section - Desktop Style CTA Buttons */}
              {(session.clickupUrl ||
                session.notesUrl ||
                session.slidesUrl) && (
                <div className="bg-slate-50/60 rounded-2xl p-4 border border-slate-100">
                  <div className="flex items-center space-x-2 mb-4">
                    <div className="w-8 h-8 bg-gradient-to-br from-indigo-100 to-indigo-200 rounded-xl flex items-center justify-center">
                      <svg
                        className="w-4 h-4 text-indigo-600"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                        />
                      </svg>
                    </div>
                    <div className="font-bold text-xs text-slate-500 uppercase tracking-wider">
                      Resources
                    </div>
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
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                          />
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
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                          />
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
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M7 4V2a1 1 0 011-1h8a1 1 0 011 1v2h4a1 1 0 011 1v14a1 1 0 01-1 1H3a1 1 0 01-1-1V5a1 1 0 011-1h4z"
                          />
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

              {/* Session Rating Form - Mobile */}
              <SessionRatingForm
                sessionId={session.id}
                sessionTitle={session.title}
              />
            </div>
          </div>
        </div>
      );
    };

    // Mobile Session Suggestion Dialog Component
    function MobileSessionSuggestionDialog({
      session,
    }: {
      session: AgendaItem;
    }) {
      const [suggestion, setSuggestion] = useState("");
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
          setSuggestion("");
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
          type: "session",
          suggestion: suggestion.trim(),
          sessionTitle: session.title,
          sessionId: session.id,
          userEmail: user?.email,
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
                disabled={
                  !suggestion.trim() || submitSuggestionMutation.isPending
                }
              >
                {submitSuggestionMutation.isPending
                  ? "Submitting..."
                  : "Submit Suggestion"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      );
    }

    return (
      <div
        key="agenda-board-permanent"
        className="bg-gradient-to-br from-slate-50 to-blue-50/30 h-full flex flex-col"
      >
        {/* Mobile full-screen session modal */}
        {mobileFullScreen && (
          <MobileSessionModal sessionId={mobileFullScreen} />
        )}

        {/* Mobile Optimized Day Navigation Header - Deep Purple Theme to match events */}
        {isMobile && (
          <div
            className="sticky top-0 z-50 text-white shadow-lg"
            style={{
              background:
                "linear-gradient(135deg, rgba(46, 16, 101, 0.95) 0%, rgba(88, 28, 135, 0.9) 100%)",
            }}
          >
            <div className="px-4 py-4">
              <div className="flex items-center justify-between">
                <button
                  onClick={() => navigateDay("prev")}
                  disabled={currentDayIndex === 0}
                  className="p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-200"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>

                <div className="text-center flex-1 px-4">
                  <h2 className="font-bold text-white text-xl tracking-wide">
                    {
                      dayTitles[
                        dayKeys[currentDayIndex] as keyof typeof dayTitles
                      ]
                    }
                  </h2>
                  <div className="flex items-center justify-center space-x-4 mt-1">
                    <p
                      className="text-sm font-medium"
                      style={{ color: "rgba(233, 213, 255, 0.9)" }}
                    >
                      {(() => {
                        const currentDay =
                          agendaByDay[dayKeys[currentDayIndex]];
                        return currentDay?.items
                          ? `${currentDay.items.length} sessions`
                          : "No sessions";
                      })()}
                    </p>
                    <div
                      className="text-xs"
                      style={{ color: "rgba(233, 213, 255, 0.7)" }}
                    >
                      {currentDayIndex + 1} of {dayKeys.length}
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => navigateDay("next")}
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
                        ? "bg-white shadow-sm"
                        : "bg-white/30 hover:bg-white/50"
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Unified Sticky Header Container - Desktop only */}
        {!isMobile && (
          <div
            className="sticky z-40"
            style={{
              top: "var(--header-height, 0px)",
              background: "rgba(255, 255, 255, 0.85)",
              backdropFilter: "blur(12px)",
            }}
          >
            {/* Premium Executive Header - Light Glass Theme */}
            <div
              className="px-8 py-6 flex-shrink-0"
              style={{
                background: "rgba(255, 255, 255, 0.6)",
                borderBottom: "1px solid rgba(139, 92, 246, 0.2)",
              }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-6">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-xl flex items-center justify-center shadow-lg">
                      <svg
                        className="w-5 h-5 text-white"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                        />
                      </svg>
                    </div>
                    <div>
                      <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                        LevelUp Summit 2026
                      </h1>
                      <p className="text-sm text-slate-600 mt-0.5">
                        Strategic Planning Calendar
                      </p>
                    </div>
                  </div>

                  {/* Premium View Selector */}
                  <div className="flex items-center space-x-3">
                    <div
                      className="rounded-xl p-1 shadow-sm"
                      style={{
                        background: "rgba(255, 255, 255, 0.8)",
                        border: "1px solid rgba(139, 92, 246, 0.2)",
                      }}
                    >
                      <button
                        onClick={() => setSummitView("full")}
                        className={`px-4 py-2 rounded-lg text-sm transition-all ${
                          summitView === "full"
                            ? "bg-slate-100 text-black font-bold shadow-md border border-slate-300"
                            : "text-slate-900 font-medium hover:bg-slate-50 hover:font-semibold"
                        }`}
                      >
                        Complete View • 5 Days
                      </button>
                      <button
                        onClick={() => setSummitView("core")}
                        className={`px-4 py-2 rounded-lg text-sm transition-all ${
                          summitView === "core"
                            ? "bg-slate-100 text-black font-bold shadow-md border border-slate-300"
                            : "text-slate-900 font-medium hover:bg-slate-50 hover:font-semibold"
                        }`}
                      >
                        Core Summit (3 Days)
                      </button>
                    </div>
                  </div>

                  {/* Overall Agenda Suggestion Button for Contributors */}
                  {canMakeSuggestions && <OverallSuggestionDialog />}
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
                  {/* PDF download only for admins/editors */}
                  {canEditContent && onDownloadPDF && (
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

            {/* Day Headers Row - Desktop only */}
            {!isMobile && (
              <div className="bg-transparent border-b border-violet-200/50">
                <div
                  className="grid"
                  style={{
                    gridTemplateColumns: `64px ${Array(filteredDays.length).fill("1fr").join(" ")}`,
                  }}
                >
                  {/* Time Column Header */}
                  <div className="h-16 border-r border-violet-200/50 bg-transparent flex items-center justify-center">
                    <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                      Time
                    </div>
                  </div>

                  {/* Day Headers */}
                  {filteredDays.map((dayInfo) => (
                    <div
                      key={dayInfo.dayId}
                      className="h-16 border-r border-violet-200/50 bg-violet-50/50 backdrop-blur-sm px-4 py-3 flex items-center justify-between"
                    >
                      <div className="flex items-center space-x-3">
                        <div className="w-3 h-3 bg-gradient-to-br from-violet-500 to-purple-600 rounded-full shadow-sm"></div>
                        <div>
                          <div className="font-bold text-gray-800 text-sm">
                            {dayInfo.title}
                          </div>
                          <div className="text-xs text-gray-500 mt-0.5">
                            {dayInfo.items?.length || 0} sessions •{" "}
                            {Math.round((dayInfo.totalMinutes / 60) * 10) / 10}h
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Mobile Session List - Clean List View */}
        {isMobile ? (
          <div
            className="flex-1 overflow-y-auto backdrop-blur-sm px-4 py-6"
            style={{
              background: "transparent",
              WebkitOverflowScrolling: "touch",
              overscrollBehavior: "none",
              overscrollBehaviorY: "none",
              scrollBehavior: "auto",
              touchAction: "pan-y",
              paddingBottom: "100px",
            }}
          >
            <div className="space-y-4 pb-20">
              {(() => {
                const currentDay = agendaByDay[dayKeys[currentDayIndex]];
                if (!currentDay?.items || currentDay.items.length === 0) {
                  return (
                    <div className="text-center py-12">
                      <div className="text-gray-400 text-lg mb-2">
                        No sessions scheduled
                      </div>
                      <p className="text-gray-500 text-sm">
                        for{" "}
                        {
                          dayTitles[
                            dayKeys[currentDayIndex] as keyof typeof dayTitles
                          ]
                        }
                      </p>
                    </div>
                  );
                }

                // Sort sessions chronologically
                const sortedItems = currentDay.items.sort((a, b) => {
                  const parseTime = (timeStr: string) => {
                    if (!timeStr) return 0;
                    const [time, period] = timeStr.split(" ");
                    const [hours, minutes] = time.split(":").map(Number);
                    let hour24 = hours;
                    if (period === "PM" && hours !== 12) hour24 += 12;
                    if (period === "AM" && hours === 12) hour24 = 0;
                    return hour24 * 60 + (minutes || 0);
                  };

                  return parseTime(a.startTime) - parseTime(b.startTime);
                });

                return sortedItems.map((session: AgendaItem) => {
                  const sessionTitle = (session.title || "").toLowerCase();
                  const isBreakSession =
                    sessionTitle.includes("break") ||
                    sessionTitle.includes("coffee") ||
                    sessionTitle.includes("lunch") ||
                    sessionTitle.includes("dinner") ||
                    sessionTitle.includes("networking") ||
                    sessionTitle.includes("refreshment");

                  return (
                    <div
                      key={session.id}
                      onClick={() => setMobileFullScreen(session.id.toString())}
                      className={`rounded-2xl shadow-lg p-5 active:scale-95 transition-all duration-200 cursor-pointer hover:shadow-xl session-card ${isBreakSession ? "session-card--break" : ""}`}
                    >
                      <div className="flex justify-between items-start mb-3">
                        <h3 className="font-bold text-lg flex-1 pr-3 leading-tight">
                          {session.title}
                        </h3>
                        <div
                          className={`text-right text-sm flex-shrink-0 rounded-lg px-3 py-2 ${isBreakSession ? "bg-violet-100/50" : "bg-white/20"}`}
                        >
                          <div className="font-semibold">
                            {session.startTime}
                          </div>
                          {session.endTime && (
                            <div className="text-xs opacity-80">
                              to {session.endTime}
                            </div>
                          )}
                        </div>
                      </div>

                      {session.facilitator && (
                        <div
                          className={`text-sm mb-3 rounded-lg p-3 ${isBreakSession ? "bg-violet-100/30" : "bg-white/10"}`}
                        >
                          <span className="font-semibold">Facilitator:</span>{" "}
                          {session.facilitator}
                        </div>
                      )}

                      {session.objective && (
                        <div className="text-sm leading-relaxed line-clamp-3 opacity-90">
                          {session.objective}
                        </div>
                      )}
                    </div>
                  );
                });
              })()}
            </div>
          </div>
        ) : useDraggableCalendar && !isReadOnly ? (
          /* Enhanced Draggable Calendar Grid - Google Calendar-like drag and drop */
          <DraggableCalendarGrid
            agendaItems={agendaItems}
            sessionColors={sessionColors}
            isReadOnly={isReadOnly}
            selectedVersionId={selectedVersionId}
            isTransitioning={isTransitioning}
            snapIncrement={snapIncrement}
            summitView={summitView}
            onItemClick={(item, dayId, rect) => {
              setFixedPopover({ itemId: item.id, dayId, rect });
            }}
          />
        ) : (
          /* Static Desktop Calendar Grid */
          <div className="flex-1 overflow-auto bg-transparent">
            <div
              className="grid relative"
              style={{
                minHeight: `${16 * 160 + 64}px`,
                gridTemplateColumns: `64px ${Array(filteredDays.length).fill("1fr").join(" ")}`,
              }}
            >
              {/* Compact Time Column - starts from 8AM */}
              <div className="border-r border-white/5 bg-transparent">
                {Array.from({ length: 16 }, (_, i) => {
                  const hour = 8 + i;
                  const hourNumber = hour.toString();

                  // Don't show the 8 AM label (first hour)
                  const showTimeLabel = hour !== 8;

                  return (
                    <div
                      key={hour}
                      className="h-40 border-b border-white/5 px-2 relative"
                    >
                      {/* Hour number only - centered on the hour line (skip 8) */}
                      {showTimeLabel && (
                        <div className="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
                          <div className="text-lg font-semibold text-slate-400 leading-none">
                            {hourNumber}
                          </div>
                        </div>
                      )}
                      {/* Horizontal line at the hour boundary */}
                      <div className="absolute top-0 right-0 w-2 h-px bg-white/10"></div>
                    </div>
                  );
                })}
              </div>

              {/* Premium Day Columns */}
              {filteredDays.map((dayInfo) => (
                <div
                  key={dayInfo.dayId}
                  className="border-r border-white/5 relative bg-transparent overflow-visible"
                >
                  {/* Refined Time Grid - 16 hours (8 AM to 11 PM) */}
                  {Array.from({ length: 16 }, (_, i) => (
                    <div key={i} className="h-40 border-b border-white/5"></div>
                  ))}

                  {/* Premium Session Blocks - Precise Time-Based Positioning with Collision Detection */}
                  {(() => {
                    const pixelsPerHour = 160;
                    const pixelsPerMinute = pixelsPerHour / 60;
                    const viewStartMinutes = 8 * 60; // 8:00 AM in minutes
                    const minTileHeight = 40; // Minimum height for readability

                    // Step 1: Calculate precise timing for each session - FORCE FRESH CONVERSION
                    const sessionTimes =
                      dayInfo.items?.map((item: any, index: number) => {
                        // CRITICAL: Force fresh object creation to avoid stale references
                        const freshItem = JSON.parse(JSON.stringify(item));

                        let sessionStartTime;
                        if (freshItem.startTime && freshItem.startTime !== "") {
                          // Force fresh time conversion - handle both string and number formats
                          if (typeof freshItem.startTime === "string") {
                            const [hours, minutes] = freshItem.startTime
                              .split(":")
                              .map(Number);
                            sessionStartTime = hours * 60 + (minutes || 0);
                          } else {
                            sessionStartTime = freshItem.startTime;
                          }
                        } else {
                          // Calculate based on previous items
                          sessionStartTime = timeToMinutes(dayInfo.startTime);
                          for (let i = 0; i < index; i++) {
                            sessionStartTime += dayInfo.items[i].duration;
                          }
                        }

                        console.log(
                          `📍 Session "${freshItem.title}": startTime=${freshItem.startTime}, converted=${sessionStartTime} (${Math.floor(sessionStartTime / 60)}:${(sessionStartTime % 60).toString().padStart(2, "0")}), duration=${freshItem.duration}, color=${freshItem.color}, version=${selectedVersionId}, itemId=${freshItem.id}`,
                        );

                        // Debug specific item we're testing
                        if (freshItem.title === "UI Test Session") {
                          console.log("🎯 UI Test Session DETAILED DEBUG:", {
                            originalStartTime: freshItem.startTime,
                            convertedStartTime: sessionStartTime,
                            version: selectedVersionId,
                            itemData: freshItem,
                          });
                        }
                        return {
                          ...freshItem,
                          index,
                          startTime: sessionStartTime,
                          endTime: sessionStartTime + freshItem.duration,
                          duration: freshItem.duration,
                        };
                      }) || [];

                    // Step 2: Detect overlaps and create collision groups
                    const overlapGroups: any[] = [];

                    sessionTimes.forEach((session) => {
                      // Find existing group this session overlaps with
                      let targetGroup = overlapGroups.find((group) =>
                        group.some(
                          (existingSession: any) =>
                            !(
                              session.endTime <= existingSession.startTime ||
                              session.startTime >= existingSession.endTime
                            ),
                        ),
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
                      const maxConcurrent = group.reduce(
                        (max: number, session: any) => {
                          const concurrent = group.filter(
                            (other: any) =>
                              other.startTime < session.endTime &&
                              other.endTime > session.startTime,
                          ).length;
                          return Math.max(max, concurrent);
                        },
                        1,
                      );

                      // Assign horizontal positions
                      const columnAssignments: number[] = [];
                      group.forEach((session: any, index: number) => {
                        // Find the first available column
                        let column = 0;
                        for (let col = 0; col < maxConcurrent; col++) {
                          const conflictExists = group
                            .slice(0, index)
                            .some((prev: any, prevIndex: number) => {
                              return (
                                columnAssignments[prevIndex] === col &&
                                !(
                                  session.startTime >= prev.endTime ||
                                  session.endTime <= prev.startTime
                                )
                              );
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
                        const minutesFromViewStart = Math.max(
                          0,
                          session.startTime - viewStartMinutes,
                        );
                        const topPosition =
                          minutesFromViewStart * pixelsPerMinute;
                        const calculatedHeight =
                          session.duration * pixelsPerMinute;

                        // Debug positioning for mindfulness session
                        if (session.title?.includes("Mindfulness")) {
                          console.log(
                            `🔧 POSITIONING for "${session.title}" (ID: ${session.id}):`,
                            {
                              sessionStartTime: session.startTime,
                              viewStartMinutes,
                              minutesFromViewStart,
                              topPosition,
                              version: selectedVersionId,
                              originalStartTimeFromItem: session.startTime
                                ? `${Math.floor(session.startTime / 60)}:${(session.startTime % 60).toString().padStart(2, "0")}`
                                : "calculated",
                              tileKey: `tile-${session.id}`,
                            },
                          );
                        }

                        // Special handling for 15-minute sessions - enforce minimum height for visibility
                        const is15MinSession = session.duration === 15;
                        // Ensure we have a valid number, default to 0 if math fails
                        const safeCalculatedHeight =
                          session.duration * pixelsPerMinute || 0;

                        // Use the calculated height, but ensure it's at least 1px so it doesn't vanish
                        const finalHeight = Math.max(1, safeCalculatedHeight);

                        // Calculate horizontal positioning with CSS calc for precision
                        const tileWidthPercent =
                          maxConcurrent > 1
                            ? `calc(100% / ${maxConcurrent} - 2px)`
                            : "calc(100% - 4px)";
                        const leftPositionPercent =
                          maxConcurrent > 1
                            ? `calc((100% / ${maxConcurrent}) * ${columnAssignments[groupIndex]} + 2px)`
                            : "2px";

                        const isInEditMode =
                          editMode?.itemId === session.id.toString() &&
                          editMode?.dayId === dayInfo.dayId;

                        // Debug logging for edit mode
                        if (isInEditMode) {
                          console.log(
                            `🔧 EDIT MODE Active for "${session.title}":`,
                            {
                              sessionId: session.id,
                              editModeItemId: editMode?.itemId,
                              dayId: dayInfo.dayId,
                              editModeDayId: editMode?.dayId,
                              isInEditMode: isInEditMode,
                            },
                          );
                        }

                        const sessionTitle = (
                          session.title || ""
                        ).toLowerCase();
                        const isBreakSession =
                          sessionTitle.includes("break") ||
                          sessionTitle.includes("coffee") ||
                          sessionTitle.includes("lunch") ||
                          sessionTitle.includes("dinner") ||
                          sessionTitle.includes("networking") ||
                          sessionTitle.includes("refreshment");

                        return (
                          <div
                            key={`tile-${session.id}`}
                            className={`absolute rounded-xl group cursor-pointer transition-all duration-400 ease-out hover:z-[9999] hover:-translate-y-0.5 session-card ${isBreakSession ? "session-card--break" : ""} ${isInEditMode ? "ring-2 ring-blue-500 z-[9999]" : "z-10"}`}
                            style={{
                              top: `${topPosition + 4}px`,
                              left: leftPositionPercent,
                              width: tileWidthPercent,
                              height: `${finalHeight}px`,
                              minHeight: "1px",
                              boxSizing: "border-box",
                              zIndex: isInEditMode ? 9999 : 10,
                              transform: isTransitioning
                                ? `translateY(0px) scale(0.97)`
                                : `translateY(0px) scale(1)`,
                              willChange: "transform",
                              transition: "transform 250ms ease-out",
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              // Show popover only on click
                              const rect =
                                e.currentTarget.getBoundingClientRect();
                              setFixedPopover({
                                itemId: session.id,
                                dayId: dayInfo.dayId,
                                rect,
                              });
                            }}
                            onDragStart={(e) => {
                              if (!isReadOnly) {
                                setIsDragging(true);
                                setDraggedItem(session);
                                e.dataTransfer.effectAllowed = "move";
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
                              style={{ boxSizing: "border-box" }}
                            >
                              {(() => {
                                const duration = session.duration;

                                // For EXACTLY 15 minutes: Compact text display with title
                                if (duration === 15) {
                                  let tooltipTime = "";
                                  if (session.startTime) {
                                    let startTimeStr = "";
                                    if (typeof session.startTime === "number") {
                                      const hours = Math.floor(
                                        session.startTime / 60,
                                      );
                                      const minutes = session.startTime % 60;
                                      startTimeStr = `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}`;
                                    } else {
                                      startTimeStr = session.startTime;
                                    }
                                    if (startTimeStr) {
                                      const endTimeStr = calculateEndTime(
                                        startTimeStr,
                                        duration,
                                      );
                                      tooltipTime = ` (${startTimeStr} - ${endTimeStr})`;
                                    }
                                  }
                                  return (
                                    <div
                                      className="w-full h-full flex items-center"
                                      title={`${session.title}${tooltipTime}`}
                                      style={{
                                        padding: "4px 8px",
                                        boxSizing: "border-box",
                                      }}
                                    >
                                      <div
                                        className="text-white font-semibold text-xs leading-tight truncate"
                                        style={{
                                          fontFamily:
                                            "Inter, -apple-system, system-ui, sans-serif",
                                          textShadow:
                                            "0 1px 2px rgba(0, 0, 0, 0.3)",
                                          whiteSpace: "nowrap",
                                          overflow: "hidden",
                                          textOverflow: "ellipsis",
                                        }}
                                      >
                                        {session.title}
                                      </div>
                                    </div>
                                  );
                                }

                                // For 16-44 minutes: Title only, top-left aligned
                                if (duration >= 16 && duration <= 44) {
                                  return (
                                    <div
                                      className="w-full h-full flex flex-col justify-start items-start"
                                      style={{
                                        paddingTop: "8px",
                                        paddingLeft: "10px",
                                        paddingRight: "8px",
                                        paddingBottom: "6px",
                                        boxSizing: "border-box",
                                      }}
                                    >
                                      <div
                                        className="text-white font-semibold text-xs leading-snug break-words text-left"
                                        style={{
                                          fontFamily:
                                            "Inter, -apple-system, system-ui, sans-serif",
                                          overflow: "hidden",
                                          textOverflow: "ellipsis",
                                          display: "-webkit-box",
                                          WebkitLineClamp: Math.max(
                                            1,
                                            Math.floor((finalHeight - 16) / 16),
                                          ),
                                          WebkitBoxOrient: "vertical",
                                          boxSizing: "border-box",
                                          textShadow:
                                            "0 1px 2px rgba(0, 0, 0, 0.3)",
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
                                  let startTimeStr = "";
                                  let endTimeStr = "";

                                  if (session.startTime) {
                                    if (typeof session.startTime === "number") {
                                      // Convert minutes since midnight to HH:MM format
                                      const hours = Math.floor(
                                        session.startTime / 60,
                                      );
                                      const minutes = session.startTime % 60;
                                      startTimeStr = `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}`;
                                    } else {
                                      startTimeStr = session.startTime;
                                    }

                                    // Calculate end time
                                    if (startTimeStr) {
                                      endTimeStr = calculateEndTime(
                                        startTimeStr,
                                        duration,
                                      );
                                    }
                                  }
                                  return (
                                    <div
                                      className="w-full h-full flex flex-col justify-start items-start"
                                      style={{
                                        paddingTop: "8px",
                                        paddingLeft: "10px",
                                        paddingRight: "8px",
                                        paddingBottom: "6px",
                                        boxSizing: "border-box",
                                      }}
                                    >
                                      {/* Title on first line */}
                                      <div
                                        className="text-white font-bold text-xs leading-snug break-words text-left mb-2"
                                        style={{
                                          fontFamily:
                                            "Inter, -apple-system, system-ui, sans-serif",
                                          overflow: "hidden",
                                          textOverflow: "ellipsis",
                                          display: "-webkit-box",
                                          WebkitLineClamp: Math.max(
                                            1,
                                            Math.floor((finalHeight - 32) / 16),
                                          ),
                                          WebkitBoxOrient: "vertical",
                                          boxSizing: "border-box",
                                          textShadow:
                                            "0 1px 2px rgba(0, 0, 0, 0.3)",
                                        }}
                                        title={session.title}
                                      >
                                        {session.title}
                                      </div>

                                      {/* Time on second line - Always show for sessions > 45 minutes */}
                                      <div
                                        className="text-white font-medium text-[10px] leading-tight text-left bg-black/30 px-2 py-1 rounded-md border border-white/20"
                                        style={{
                                          fontFamily:
                                            "Inter, -apple-system, system-ui, sans-serif",
                                          boxSizing: "border-box",
                                          backdropFilter: "blur(4px)",
                                          textShadow:
                                            "0 1px 1px rgba(0, 0, 0, 0.5)",
                                        }}
                                      >
                                        {startTimeStr && endTimeStr
                                          ? `${startTimeStr} - ${endTimeStr}`
                                          : `${duration} min`}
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
        )}

        {/* Mobile Full-Screen Modal - Clean White Design */}
        {isMobile &&
          mobileFullScreen &&
          (() => {
            const session = agendaItems.find(
              (item) => item.id.toString() === mobileFullScreen,
            );
            if (!session) return null;

            return (
              <div
                className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
                style={{ WebkitOverflowScrolling: "touch" }}
              >
                <div
                  className="rounded-3xl max-w-lg w-full max-h-[90vh] overflow-auto shadow-2xl"
                  style={{
                    WebkitOverflowScrolling: "touch",
                    scrollBehavior: "smooth",
                    background:
                      "linear-gradient(145deg, rgba(40, 10, 80, 0.95), rgba(20, 5, 40, 0.98))",
                    border: "1px solid rgba(190, 150, 255, 0.3)",
                    boxShadow: "0 8px 40px rgba(110, 0, 255, 0.25)",
                  }}
                >
                  <div className="p-8">
                    {/* Clean White Header with Professional Styling */}
                    <div className="border-b border-slate-100 pb-4 mb-6">
                      <div className="flex justify-between items-start mb-3">
                        <h2 className="text-2xl font-bold text-slate-900 flex-1 pr-4 leading-tight">
                          {session.title}
                        </h2>
                        <button
                          onClick={() => setMobileFullScreen(null)}
                          className="group p-2 text-slate-400 hover:text-white hover:bg-gradient-to-r hover:from-slate-500 hover:to-slate-600 rounded-xl transition-all duration-200 hover:scale-105 hover:shadow-lg"
                          title="Close"
                        >
                          <X className="w-6 h-6 transition-transform group-hover:rotate-90" />
                        </button>
                      </div>
                    </div>

                    {/* Professional Information Display with Icons */}
                    <div className="space-y-5 text-sm">
                      {/* Timing Information */}
                      <div className="grid grid-cols-2 gap-4">
                        {/* Start Time */}
                        {session.startTime && (
                          <div className="flex items-center space-x-2 text-slate-600">
                            <div className="w-5 h-5 bg-gradient-to-br from-green-100 to-green-200 rounded-lg flex items-center justify-center">
                              <svg
                                className="w-3 h-3 text-green-600"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth="2"
                                  d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                                />
                              </svg>
                            </div>
                            <div>
                              <div className="font-medium text-xs text-slate-500 uppercase">
                                Start Time
                              </div>
                              <div className="font-semibold">
                                {session.startTime}
                              </div>
                            </div>
                          </div>
                        )}

                        {/* End Time */}
                        {session.endTime && (
                          <div className="flex items-center space-x-2 text-slate-600">
                            <div className="w-5 h-5 bg-gradient-to-br from-red-100 to-red-200 rounded-lg flex items-center justify-center">
                              <svg
                                className="w-3 h-3 text-red-600"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth="2"
                                  d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                                />
                              </svg>
                            </div>
                            <div>
                              <div className="font-medium text-xs text-slate-500 uppercase">
                                End Time
                              </div>
                              <div className="font-semibold">
                                {session.endTime}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Duration and Facilitator */}
                      <div className="grid grid-cols-2 gap-4">
                        <div className="flex items-center space-x-2 text-slate-600">
                          <div className="w-5 h-5 bg-gradient-to-br from-blue-100 to-blue-200 rounded-lg flex items-center justify-center">
                            <svg
                              className="w-3 h-3 text-blue-600"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="2"
                                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                              />
                            </svg>
                          </div>
                          <div>
                            <div className="font-medium text-xs text-slate-500 uppercase">
                              Duration
                            </div>
                            <div className="font-semibold">
                              {session.duration} minutes
                            </div>
                          </div>
                        </div>

                        {/* Facilitator */}
                        {session.facilitator && session.facilitator.trim() && (
                          <div className="flex items-start space-x-2 text-slate-600">
                            <div className="w-5 h-5 bg-gradient-to-br from-purple-100 to-purple-200 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
                              <svg
                                className="w-3 h-3 text-purple-600"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth="2"
                                  d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                                />
                              </svg>
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="font-medium text-xs text-slate-500 uppercase">
                                Facilitator
                              </div>
                              <div className="font-semibold break-words leading-tight">
                                {session.facilitator}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Learning Objectives */}
                      {session.objective && (
                        <div className="space-y-2">
                          <div className="flex items-center space-x-2">
                            <div className="w-5 h-5 bg-gradient-to-br from-amber-100 to-amber-200 rounded-lg flex items-center justify-center">
                              <svg
                                className="w-3 h-3 text-amber-600"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth="2"
                                  d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                                />
                              </svg>
                            </div>
                            <div className="font-medium text-xs text-slate-500 uppercase">
                              Learning Objectives
                            </div>
                          </div>
                          <div className="pl-7 text-slate-700 text-sm leading-relaxed break-words">
                            {renderRichText(session.objective)}
                          </div>
                        </div>
                      )}

                      {/* Description */}
                      {session.description && (
                        <div className="space-y-2">
                          <div className="flex items-center space-x-2">
                            <div className="w-5 h-5 bg-gradient-to-br from-indigo-100 to-indigo-200 rounded-lg flex items-center justify-center">
                              <svg
                                className="w-3 h-3 text-indigo-600"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth="2"
                                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                                />
                              </svg>
                            </div>
                            <div className="font-medium text-xs text-slate-500 uppercase">
                              Description
                            </div>
                          </div>
                          <div className="pl-7 text-slate-700 text-sm leading-relaxed break-words">
                            {renderRichText(session.description)}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

        {/* Floating Popover Portal - Always on top */}
        {fixedPopover &&
          (() => {
            const popoverData = fixedPopover;
            const item = agendaItems.find((i) => i.id === popoverData.itemId);
            if (!item) return null;

            const isInEditMode =
              editMode?.itemId === item.id.toString() &&
              editMode?.dayId === popoverData.dayId;
            const isFixed = !!fixedPopover;

            // Google Calendar-style positioning: larger popover, closer to tile
            const popoverWidth = isInEditMode ? 520 : 450; // Larger popover for better UX
            const screenWidth = window.innerWidth;
            const screenHeight = window.innerHeight;

            // Calculate available space in each direction
            const spaceOnRight = screenWidth - popoverData.rect.right;
            const spaceOnLeft = popoverData.rect.left;
            const spaceBelow = screenHeight - popoverData.rect.bottom;
            const spaceAbove = popoverData.rect.top;

            // Smart horizontal positioning - closer to tile, like Google Calendar
            const showOnLeft =
              spaceOnRight < popoverWidth + 16 ||
              (spaceOnLeft > spaceOnRight && spaceOnLeft > popoverWidth + 16);
            const leftPosition = showOnLeft
              ? `${Math.max(16, popoverData.rect.left - popoverWidth - 8)}px` // Only 8px gap from tile
              : `${Math.min(screenWidth - popoverWidth - 16, popoverData.rect.right + 8)}px`; // Only 8px gap from tile

            // Vertical positioning - align with tile center, ensure viewport fit
            const tileCenterY =
              popoverData.rect.top + popoverData.rect.height / 2;
            const estimatedContentHeight = isInEditMode
              ? Math.min(700, screenHeight * 0.85)
              : Math.min(500, screenHeight * 0.7);
            let topPosition = tileCenterY - estimatedContentHeight / 2;

            // Ensure popover fits in viewport with padding
            const viewportPadding = 20;
            if (topPosition < viewportPadding) {
              topPosition = viewportPadding;
            } else if (
              topPosition + estimatedContentHeight >
              screenHeight - viewportPadding
            ) {
              topPosition =
                screenHeight - estimatedContentHeight - viewportPadding;
            }

            return (
              <div
                className={`fixed backdrop-blur-xl rounded-3xl shadow-2xl transition-all duration-300 z-[99999] transform opacity-100 scale-100 pointer-events-auto tile-popover ${
                  isInEditMode ? "w-[520px]" : "w-[450px]"
                }`}
                data-popover="fixed"
                style={{
                  left: leftPosition,
                  top: `${topPosition}px`,
                  height: `${estimatedContentHeight}px`,
                  maxHeight: `${estimatedContentHeight}px`,
                  boxShadow:
                    "0 10px 30px -10px rgba(46, 16, 101, 0.5), 0 25px 50px -12px rgba(0, 0, 0, 0.25)",
                  background:
                    "linear-gradient(180deg, rgba(46, 16, 101, 0.95), rgba(88, 28, 135, 0.9))",
                  border: "1px solid rgba(255, 255, 255, 0.15)",
                }}
              >
                <div
                  className={`overflow-y-auto overflow-x-hidden popover-scroll ${isInEditMode ? "p-4" : "p-8"}`}
                  style={{
                    height: "100%",
                    maxHeight: "100%",
                    width: "100%",
                    maxWidth: "100%",
                  }}
                >
                  <div
                    className={`${isInEditMode ? "space-y-3" : "space-y-5"}`}
                  >
                    {/* Deep Purple Glass Header */}
                    <div className="border-b border-white/15 pb-4">
                      <div className="flex items-start justify-between mb-3">
                        {isInEditMode ? (
                          <div className="flex-1 mr-4">
                            <div className="relative">
                              <textarea
                                value={editFormData.title || ""}
                                onChange={(e) =>
                                  handleEditFormChange("title", e.target.value)
                                }
                                className="w-full text-lg font-bold text-slate-900 bg-gradient-to-r from-blue-50 to-indigo-50 border-2 border-blue-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none overflow-hidden shadow-inner"
                                placeholder="Session title..."
                                rows={2}
                                style={{ minHeight: "60px" }}
                                onInput={(e) => {
                                  const target =
                                    e.target as HTMLTextAreaElement;
                                  target.style.height = "auto";
                                  target.style.height =
                                    Math.min(target.scrollHeight, 120) + "px";
                                }}
                              />
                              <div className="absolute bottom-2 right-2 text-xs text-blue-400 bg-white/80 rounded px-1">
                                {(editFormData.title || "").length}/100
                              </div>
                            </div>
                          </div>
                        ) : (
                          <h3
                            className="font-bold text-xl leading-tight break-words pr-2 flex-1"
                            style={{ color: "#FFFFFF", fontWeight: 700 }}
                          >
                            {item.title}
                          </h3>
                        )}
                        <div className="flex items-center space-x-2">
                          {!isInEditMode && canEditContent && (
                            <button
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                console.log(
                                  "Edit button clicked for item:",
                                  item.id,
                                );

                                // Force update edit mode state
                                setEditMode({
                                  itemId: item.id.toString(),
                                  dayId: popoverData.dayId,
                                });

                                // Set form data with all required fields
                                setEditFormData({
                                  ...item,
                                  startTime: item.startTime || "",
                                  endTime: item.endTime || "",
                                  facilitator: item.facilitator || "",
                                  objective: item.objective || "",
                                  description: item.description || "",
                                  clickupUrl: item.clickupUrl || "",
                                  notesUrl: item.notesUrl || "",
                                  slidesUrl: item.slidesUrl || "",
                                  color: item.color || "blue",
                                });

                                console.log("Edit mode set, form data:", item);
                              }}
                              className="group flex items-center space-x-2 px-3 py-2 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-lg text-sm font-medium shadow-lg hover:shadow-xl transition-all duration-200 hover:scale-105"
                            >
                              <svg
                                className="w-4 h-4"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth="2"
                                  d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                                />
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
                                  console.log(
                                    "🖱️ Save button clicked - simplified approach",
                                  );

                                  try {
                                    // Simple, direct approach without complex refresh logic
                                    await saveEditForm();
                                    console.log(
                                      "✅ Save completed successfully",
                                    );
                                  } catch (error) {
                                    console.error("❌ Save failed:", error);
                                  }
                                }}
                                className="flex items-center space-x-2 px-3 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 transition-colors"
                              >
                                <svg
                                  className="w-4 h-4"
                                  fill="none"
                                  stroke="currentColor"
                                  viewBox="0 0 24 24"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth="2"
                                    d="M5 13l4 4L19 7"
                                  />
                                </svg>
                                <span>Save</span>
                              </button>

                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (
                                    window.confirm(
                                      `Are you sure you want to delete "${item.title}"?`,
                                    )
                                  ) {
                                    handleDeleteItem(item.id);
                                  }
                                }}
                                className="flex items-center space-x-2 px-3 py-2 bg-red-500 text-white rounded-lg text-sm font-medium hover:bg-red-600 transition-colors"
                              >
                                <svg
                                  className="w-4 h-4"
                                  fill="none"
                                  stroke="currentColor"
                                  viewBox="0 0 24 24"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth="2"
                                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1-1H7a1 1 0 00-1 1v3m14 0H2"
                                  />
                                </svg>
                                <span>Delete</span>
                              </button>
                            </div>
                          )}
                          {/* Copy Direct Link Button - Admin/Super Admin/Approver only */}
                          {!isInEditMode && canEditContent && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                copySessionLink(item.id);
                              }}
                              className="group p-2 text-slate-400 hover:text-white hover:bg-gradient-to-r hover:from-emerald-500 hover:to-teal-600 rounded-xl transition-all duration-200 hover:scale-105 hover:shadow-lg"
                              title="Copy Direct Link (for QR codes)"
                              data-testid="button-copy-session-link"
                            >
                              <Link2 className="w-5 h-5" />
                            </button>
                          )}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setFixedPopover(null);
                              setEditMode(null);
                            }}
                            className="group p-2 text-slate-400 hover:text-white hover:bg-gradient-to-r hover:from-slate-500 hover:to-slate-600 rounded-xl transition-all duration-200 hover:scale-105 hover:shadow-lg"
                            title="Close"
                          >
                            <X className="w-5 h-5 transition-transform group-hover:rotate-90" />
                          </button>
                        </div>
                      </div>
                      {isInEditMode ? (
                        // Edit Form
                        <div className="space-y-4">
                          <div className="grid grid-cols-3 gap-4">
                            <div>
                              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                                Start Time
                              </label>
                              <input
                                type="time"
                                value={editFormData.startTime || ""}
                                onChange={(e) =>
                                  handleEditFormChange(
                                    "startTime",
                                    e.target.value,
                                  )
                                }
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                                Duration (min)
                              </label>
                              <input
                                type="number"
                                value={editFormData.duration || ""}
                                onChange={(e) =>
                                  handleEditFormChange(
                                    "duration",
                                    parseInt(e.target.value) || 0,
                                  )
                                }
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                min="1"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                                End Time
                              </label>
                              <input
                                type="time"
                                value={editFormData.endTime || ""}
                                onChange={(e) =>
                                  handleEditFormChange(
                                    "endTime",
                                    e.target.value,
                                  )
                                }
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                              Facilitator
                            </label>
                            <input
                              type="text"
                              value={editFormData.facilitator || ""}
                              onChange={(e) =>
                                handleEditFormChange(
                                  "facilitator",
                                  e.target.value,
                                )
                              }
                              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                              placeholder="Facilitator name"
                            />
                          </div>
                        </div>
                      ) : (
                        // Display Mode - Comprehensive Information Display (White text on dark purple)
                        <div className="space-y-4 text-sm text-white">
                          {/* Timing Information */}
                          <div className="grid grid-cols-2 gap-4">
                            {/* Start Time - Always show */}
                            {item.startTime && (
                              <div className="flex items-center space-x-2">
                                <div className="w-5 h-5 bg-emerald-500/20 rounded-lg flex items-center justify-center">
                                  <svg
                                    className="w-3 h-3 text-emerald-400"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                  >
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      strokeWidth="2"
                                      d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                                    />
                                  </svg>
                                </div>
                                <div>
                                  <div
                                    className="font-medium text-xs uppercase"
                                    style={{ color: "#E0D0FF" }}
                                  >
                                    Start Time
                                  </div>
                                  <div className="font-semibold text-white">
                                    {item.startTime}
                                  </div>
                                </div>
                              </div>
                            )}

                            {/* End Time - Only show if exists */}
                            {item.endTime && (
                              <div className="flex items-center space-x-2">
                                <div className="w-5 h-5 bg-red-500/20 rounded-lg flex items-center justify-center">
                                  <svg
                                    className="w-3 h-3 text-red-400"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                  >
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      strokeWidth="2"
                                      d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                                    />
                                  </svg>
                                </div>
                                <div>
                                  <div
                                    className="font-medium text-xs uppercase"
                                    style={{ color: "#E0D0FF" }}
                                  >
                                    End Time
                                  </div>
                                  <div className="font-semibold text-white">
                                    {item.endTime}
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Duration and Facilitator */}
                          <div className="grid grid-cols-2 gap-4">
                            <div className="flex items-center space-x-2">
                              <div className="w-5 h-5 bg-blue-500/20 rounded-lg flex items-center justify-center">
                                <svg
                                  className="w-3 h-3 text-blue-400"
                                  fill="none"
                                  stroke="currentColor"
                                  viewBox="0 0 24 24"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth="2"
                                    d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                                  />
                                </svg>
                              </div>
                              <div>
                                <div
                                  className="font-medium text-xs uppercase"
                                  style={{ color: "#E0D0FF" }}
                                >
                                  Duration
                                </div>
                                <div className="font-semibold text-white">
                                  {item.duration} minutes
                                </div>
                              </div>
                            </div>

                            {/* Facilitator - Only show if exists */}
                            {item.facilitator && item.facilitator.trim() && (
                              <div className="flex items-start space-x-2">
                                <div className="w-5 h-5 bg-purple-500/20 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
                                  <svg
                                    className="w-3 h-3 text-purple-400"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                  >
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      strokeWidth="2"
                                      d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                                    />
                                  </svg>
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div
                                    className="font-medium text-xs uppercase"
                                    style={{ color: "#E0D0FF" }}
                                  >
                                    Facilitator
                                  </div>
                                  <div className="font-semibold text-white break-words leading-tight">
                                    {item.facilitator}
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Learning Objectives - Only show if exists */}
                          {item.objective && (
                            <div className="space-y-2">
                              <div className="flex items-center space-x-2">
                                <div className="w-5 h-5 bg-amber-500/20 rounded-lg flex items-center justify-center">
                                  <svg
                                    className="w-3 h-3 text-amber-400"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                  >
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      strokeWidth="2"
                                      d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                                    />
                                  </svg>
                                </div>
                                <div
                                  className="font-medium text-xs uppercase"
                                  style={{ color: "#E0D0FF" }}
                                >
                                  Learning Objectives
                                </div>
                              </div>
                              <div className="pl-7 text-white/90 text-sm leading-relaxed break-words">
                                {renderRichText(item.objective)}
                              </div>
                            </div>
                          )}

                          {/* Description - Only show if exists */}
                          {item.description && (
                            <div className="space-y-2">
                              <div className="flex items-center space-x-2">
                                <div className="w-5 h-5 bg-indigo-500/20 rounded-lg flex items-center justify-center">
                                  <svg
                                    className="w-3 h-3 text-indigo-400"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                  >
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      strokeWidth="2"
                                      d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                                    />
                                  </svg>
                                </div>
                                <div
                                  className="font-medium text-xs uppercase"
                                  style={{ color: "#E0D0FF" }}
                                >
                                  Description
                                </div>
                              </div>
                              <div className="pl-7 text-white/90 text-sm leading-relaxed break-words">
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
                                    const textarea = document.querySelector(
                                      '[data-field="objective"]',
                                    ) as HTMLTextAreaElement;
                                    const start = textarea.selectionStart;
                                    const end = textarea.selectionEnd;
                                    const text = editFormData.objective || "";
                                    const before = text.substring(0, start);
                                    const selected = text.substring(start, end);
                                    const after = text.substring(end);
                                    const newText =
                                      before + "**" + selected + "**" + after;
                                    handleEditFormChange("objective", newText);
                                  }}
                                  className="text-xs px-2 py-1 bg-slate-200 hover:bg-slate-300 rounded text-slate-700 font-bold"
                                  title="Bold"
                                >
                                  B
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const textarea = document.querySelector(
                                      '[data-field="objective"]',
                                    ) as HTMLTextAreaElement;
                                    const start = textarea.selectionStart;
                                    const end = textarea.selectionEnd;
                                    const text = editFormData.objective || "";
                                    const before = text.substring(0, start);
                                    const selected = text.substring(start, end);
                                    const after = text.substring(end);
                                    const newText =
                                      before + "*" + selected + "*" + after;
                                    handleEditFormChange("objective", newText);
                                  }}
                                  className="text-xs px-2 py-1 bg-slate-200 hover:bg-slate-300 rounded text-slate-700 italic"
                                  title="Italic"
                                >
                                  I
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const text = editFormData.objective || "";
                                    const lines = text.split("\n");
                                    const lastLine = lines[lines.length - 1];
                                    if (!lastLine.startsWith("• ")) {
                                      const newText =
                                        text + (text ? "\n" : "") + "• ";
                                      handleEditFormChange(
                                        "objective",
                                        newText,
                                      );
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
                                value={editFormData.objective || ""}
                                onChange={(e) =>
                                  handleEditFormChange(
                                    "objective",
                                    e.target.value,
                                  )
                                }
                                className="w-full border-2 border-blue-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-vertical bg-gradient-to-br from-blue-50/50 to-indigo-50/50"
                                rows={4}
                                placeholder="What will participants learn or achieve?&#10;Use **bold**, *italic*, or • bullet points"
                              />
                              <div className="absolute bottom-2 right-2 text-xs text-blue-400 bg-white/80 rounded px-1">
                                {(editFormData.objective || "").length}/500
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
                                    const textarea = document.querySelector(
                                      '[data-field="description"]',
                                    ) as HTMLTextAreaElement;
                                    const start = textarea.selectionStart;
                                    const end = textarea.selectionEnd;
                                    const text = editFormData.description || "";
                                    const before = text.substring(0, start);
                                    const selected = text.substring(start, end);
                                    const after = text.substring(end);
                                    const newText =
                                      before + "**" + selected + "**" + after;
                                    handleEditFormChange(
                                      "description",
                                      newText,
                                    );
                                  }}
                                  className="text-xs px-2 py-1 bg-slate-200 hover:bg-slate-300 rounded text-slate-700 font-bold"
                                  title="Bold"
                                >
                                  B
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const textarea = document.querySelector(
                                      '[data-field="description"]',
                                    ) as HTMLTextAreaElement;
                                    const start = textarea.selectionStart;
                                    const end = textarea.selectionEnd;
                                    const text = editFormData.description || "";
                                    const before = text.substring(0, start);
                                    const selected = text.substring(start, end);
                                    const after = text.substring(end);
                                    const newText =
                                      before + "*" + selected + "*" + after;
                                    handleEditFormChange(
                                      "description",
                                      newText,
                                    );
                                  }}
                                  className="text-xs px-2 py-1 bg-slate-200 hover:bg-slate-300 rounded text-slate-700 italic"
                                  title="Italic"
                                >
                                  I
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const text = editFormData.description || "";
                                    const lines = text.split("\n");
                                    const lastLine = lines[lines.length - 1];
                                    if (!lastLine.startsWith("• ")) {
                                      const newText =
                                        text + (text ? "\n" : "") + "• ";
                                      handleEditFormChange(
                                        "description",
                                        newText,
                                      );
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
                                value={editFormData.description || ""}
                                onChange={(e) =>
                                  handleEditFormChange(
                                    "description",
                                    e.target.value,
                                  )
                                }
                                className="w-full border-2 border-purple-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 resize-vertical bg-gradient-to-br from-purple-50/50 to-pink-50/50"
                                rows={4}
                                placeholder="Detailed description of the session&#10;Use **bold**, *italic*, or • bullet points"
                              />
                              <div className="absolute bottom-2 right-2 text-xs text-purple-400 bg-white/80 rounded px-1">
                                {(editFormData.description || "").length}/1000
                              </div>
                            </div>
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                              Location
                            </label>
                            <input
                              type="text"
                              value={editFormData.location || ""}
                              onChange={(e) =>
                                handleEditFormChange("location", e.target.value)
                              }
                              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                              placeholder="Room or venue location"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                              Day ID
                            </label>
                            <select
                              value={editFormData.dayId || ""}
                              onChange={(e) =>
                                handleEditFormChange("dayId", e.target.value)
                              }
                              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                            >
                              <option value="day-1">
                                Day 1 (Monday): Jan 19
                              </option>
                              <option value="day-2">
                                Day 2 (Tuesday): Jan 20
                              </option>
                              <option value="day-3">
                                Day 3 (Wednesday): Jan 21
                              </option>
                              <option value="day-4">
                                Day 4 (Thursday): Jan 22
                              </option>
                              <option value="day-5">
                                Day 5 (Friday): Jan 23
                              </option>
                            </select>
                          </div>

                          {/* Color Selection */}
                          <div>
                            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                              Tile Color
                            </label>
                            <div className="grid grid-cols-5 gap-2">
                              {sessionColors.map((color) => (
                                <button
                                  key={color.id}
                                  type="button"
                                  onClick={() =>
                                    handleEditFormChange("color", color.id)
                                  }
                                  className={`w-full h-12 rounded-lg border-2 transition-all duration-200 hover:scale-105 ${
                                    (editFormData.color || "blue") === color.id
                                      ? `${color.borderClass} ring-2 ring-offset-2 ring-slate-400`
                                      : "border-slate-200"
                                  }`}
                                  style={{
                                    background: color.gradient,
                                  }}
                                  title={color.name}
                                >
                                  <span className="sr-only">{color.label}</span>
                                </button>
                              ))}
                            </div>
                            <div className="text-xs text-slate-500 mt-1 text-center">
                              Selected:{" "}
                              {sessionColors.find(
                                (c) => c.id === (editFormData.color || "blue"),
                              )?.name || "Ocean Blue"}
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
                          <div className="font-medium text-xs text-slate-500 uppercase">
                            Resources
                          </div>
                        </div>
                        <div className="space-y-3">
                          <div>
                            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                              ClickUP URL
                            </label>
                            <input
                              type="url"
                              value={editFormData.clickupUrl || ""}
                              onChange={(e) =>
                                handleEditFormChange(
                                  "clickupUrl",
                                  e.target.value,
                                )
                              }
                              placeholder="https://app.clickup.com/..."
                              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                              Notes URL
                            </label>
                            <input
                              type="url"
                              value={editFormData.notesUrl || ""}
                              onChange={(e) =>
                                handleEditFormChange("notesUrl", e.target.value)
                              }
                              placeholder="https://docs.google.com/..."
                              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                              Slides URL
                            </label>
                            <input
                              type="url"
                              value={editFormData.slidesUrl || ""}
                              onChange={(e) =>
                                handleEditFormChange(
                                  "slidesUrl",
                                  e.target.value,
                                )
                              }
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
                            <div className="font-medium text-xs text-slate-500 uppercase">
                              Resources
                            </div>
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

                    {/* Session Rating Form - Available to all authenticated users in view mode */}
                    {!isInEditMode && (
                      <SessionRatingForm
                        sessionId={item.id}
                        sessionTitle={item.title}
                      />
                    )}

                    {/* Edit Mode Indicator */}
                    {isInEditMode && (
                      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-4">
                        <div className="flex items-center space-x-2 text-blue-700">
                          <svg
                            className="w-4 h-4"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth="2"
                              d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                            />
                          </svg>
                          <span className="text-sm font-medium">
                            Edit Mode Active
                          </span>
                        </div>
                        <p className="text-xs text-blue-600 mt-1">
                          Click on the session tile to edit its content, or use
                          the controls in the main grid.
                        </p>
                      </div>
                    )}

                    {/* Session Suggestion Form */}
                    {!isInEditMode &&
                      canMakeSuggestions &&
                      (showSuggestionForm ? (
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
                      ))}
                  </div>
                </div>
              </div>
            );
          })()}
      </div>
    );
  },
  (prevProps, nextProps) => {
    // Allow updates only when agenda content actually changes, not when version ID changes
    return (
      JSON.stringify(prevProps.agendaItems) ===
      JSON.stringify(nextProps.agendaItems)
    );
  },
);

export default AgendaBoard;
