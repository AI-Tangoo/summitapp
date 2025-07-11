import { useState, useRef, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { GripVertical, X, Edit3, Send, MessageSquare, Clock, User2 } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { timeToMinutes, minutesToTime, isValidTime } from "@/lib/time-utils";

interface DraftItem {
  id: number;
  itemId: string;
  title: string;
  duration: number;
  startTime?: string;
  objective?: string;
  description?: string;
  facilitator?: string;
  dayId: string;
  position: number;
  resources?: any[];
  sessionNote?: string;
}

interface EditableItemProps {
  item: DraftItem;
  onUpdate: (id: number, updates: Partial<DraftItem>) => void;
  onRemove: (id: number) => void;
}

interface DraftAgendaEditorProps {
  viewMode: 'single' | 'full';
}

function SortableItem({ item, onUpdate, onRemove }: EditableItemProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [showNoteDialog, setShowNoteDialog] = useState(false);
  const [editForm, setEditForm] = useState({
    title: item.title,
    duration: item.duration,
    startTime: item.startTime || "",
    objective: item.objective || "",
    description: item.description || "",
    facilitator: item.facilitator || "",
    sessionNote: item.sessionNote || "",
  });

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const handleSave = () => {
    onUpdate(item.id, {
      ...editForm,
      duration: Number(editForm.duration),
    });
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditForm({
      title: item.title,
      duration: item.duration,
      startTime: item.startTime || "",
      objective: item.objective || "",
      description: item.description || "",
      facilitator: item.facilitator || "",
      sessionNote: item.sessionNote || "",
    });
    setIsEditing(false);
  };

  const handleSaveNote = () => {
    onUpdate(item.id, { sessionNote: editForm.sessionNote });
    setShowNoteDialog(false);
  };

  return (
    <div ref={setNodeRef} style={style} className="mb-4">
      <Card className="bg-gradient-to-r from-green-50 to-green-100 border-2 border-green-200 shadow-sm hover:shadow-md transition-all duration-200">
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3 flex-1">
              {/* Drag Handle */}
              <div 
                {...attributes} 
                {...listeners}
                className="cursor-grab active:cursor-grabbing p-1 rounded hover:bg-green-200 transition-colors"
              >
                <GripVertical className="w-5 h-5 text-green-600" />
              </div>

              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <Badge className="bg-green-600 text-white font-bold text-xs">
                    ADDED
                  </Badge>
                  <Badge variant="outline" className="text-xs">
                    {item.dayId}
                  </Badge>
                  <Badge variant="outline" className="text-xs">
                    {item.duration} min
                  </Badge>
                </div>
                
                {isEditing ? (
                  <div className="space-y-3">
                    <Input
                      value={editForm.title}
                      onChange={(e) => setEditForm(prev => ({ ...prev, title: e.target.value }))}
                      className="font-semibold text-lg"
                      placeholder="Session title"
                    />
                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <Label className="text-xs font-medium">Start Time</Label>
                        <Input
                          value={editForm.startTime}
                          onChange={(e) => {
                            const newStartTime = e.target.value;
                            setEditForm(prev => {
                              const duration = prev.duration;
                              const endTime = calculateEndTime(newStartTime, duration);
                              return { 
                                ...prev, 
                                startTime: newStartTime,
                                endTime: endTime
                              };
                            });
                          }}
                          placeholder="10:30 AM"
                          className="font-mono text-center bg-blue-50 border-blue-200 focus:border-blue-400"
                        />
                      </div>
                      <div>
                        <Label className="text-xs font-medium">Duration (min)</Label>
                        <Input
                          type="number"
                          value={editForm.duration}
                          onChange={(e) => {
                            const newDuration = parseInt(e.target.value) || 0;
                            setEditForm(prev => {
                              const endTime = calculateEndTime(prev.startTime, newDuration);
                              return { 
                                ...prev, 
                                duration: newDuration,
                                endTime: endTime
                              };
                            });
                          }}
                          min="1"
                          step="15"
                          className="text-center bg-green-50 border-green-200 focus:border-green-400"
                        />
                      </div>
                      <div>
                        <Label className="text-xs font-medium text-gray-500">End Time</Label>
                        <div className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-md text-center font-mono text-sm text-gray-600">
                          {editForm.startTime && editForm.duration 
                            ? calculateEndTime(editForm.startTime, editForm.duration)
                            : '--:--'
                          }
                        </div>
                      </div>
                    </div>
                    <div>
                      <Label className="text-xs">Facilitator</Label>
                      <Input
                        value={editForm.facilitator}
                        onChange={(e) => setEditForm(prev => ({ ...prev, facilitator: e.target.value }))}
                        placeholder="Who will lead this session?"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Objective</Label>
                      <Textarea
                        value={editForm.objective}
                        onChange={(e) => setEditForm(prev => ({ ...prev, objective: e.target.value }))}
                        placeholder="What should participants achieve?"
                        rows={2}
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Description</Label>
                      <Textarea
                        value={editForm.description}
                        onChange={(e) => setEditForm(prev => ({ ...prev, description: e.target.value }))}
                        placeholder="Session details and agenda"
                        rows={3}
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button onClick={handleSave} size="sm" className="bg-green-600 hover:bg-green-700">
                        Save Changes
                      </Button>
                      <Button onClick={handleCancel} variant="outline" size="sm">
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <h4 className="font-bold text-lg text-gray-900 mb-2">{item.title}</h4>
                    {item.facilitator && (
                      <p className="text-sm text-gray-600 mb-1">
                        <User2 className="w-4 h-4 inline mr-1" />
                        <span className="font-medium">Facilitator:</span> {item.facilitator}
                      </p>
                    )}
                    {item.startTime && (
                      <p className="text-sm text-gray-600 mb-1">
                        <Clock className="w-4 h-4 inline mr-1" />
                        <span className="font-medium">Start:</span> {item.startTime}
                      </p>
                    )}
                    {item.objective && (
                      <p className="text-sm text-gray-600 mb-1">
                        <span className="font-medium">Objective:</span> {item.objective}
                      </p>
                    )}
                    {item.description && (
                      <p className="text-sm text-gray-600">
                        <span className="font-medium">Description:</span> {item.description}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2 ml-4">
              {!isEditing && (
                <>
                  <Button
                    onClick={() => setShowNoteDialog(true)}
                    variant="ghost"
                    size="sm"
                    className={`${
                      item.sessionNote 
                        ? "text-blue-700 hover:bg-blue-100" 
                        : "text-gray-500 hover:bg-gray-100"
                    }`}
                  >
                    <MessageSquare className="w-4 h-4" />
                  </Button>
                  <Button
                    onClick={() => setIsEditing(true)}
                    variant="ghost"
                    size="sm"
                    className="text-green-700 hover:bg-green-200"
                  >
                    <Edit3 className="w-4 h-4" />
                  </Button>
                </>
              )}
              <Button
                onClick={() => onRemove(item.id)}
                variant="ghost"
                size="sm"
                className="text-red-600 hover:bg-red-100"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        {/* Session Note Indicator */}
        {item.sessionNote && (
          <CardContent className="pt-0">
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <div className="flex items-start gap-2">
                <MessageSquare className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-xs font-medium text-blue-800 mb-1">Session Note:</p>
                  <p className="text-sm text-blue-700">{item.sessionNote}</p>
                </div>
              </div>
            </div>
          </CardContent>
        )}
      </Card>

      {/* Session Note Dialog */}
      <Dialog open={showNoteDialog} onOpenChange={setShowNoteDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Session Note</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="sessionNote" className="text-sm font-medium">
                Add context for this session change
              </Label>
              <Textarea
                id="sessionNote"
                placeholder="Explain why you made this change... (e.g., 'Moved this later to accommodate speaker availability' or 'Shortened to keep energy high')"
                value={editForm.sessionNote}
                onChange={(e) => setEditForm(prev => ({ ...prev, sessionNote: e.target.value }))}
                rows={4}
                className="mt-2"
              />
            </div>
            <div className="flex gap-2">
              <Button onClick={handleSaveNote} className="flex-1">
                Save Note
              </Button>
              <Button onClick={() => setShowNoteDialog(false)} variant="outline">
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function DraftAgendaEditor({ viewMode }: DraftAgendaEditorProps) {
  const [proposalComment, setProposalComment] = useState("");
  const [selectedDay, setSelectedDay] = useState("day-1");
  const { toast } = useToast();

  // Fetch draft items
  const { data: draftItems, isLoading } = useQuery({
    queryKey: ['/api/draft-agenda'],
  });

  const [localItems, setLocalItems] = useState<DraftItem[]>(draftItems || []);

  // Update local state when draft items change
  useEffect(() => {
    if (draftItems) {
      setLocalItems(draftItems);
    }
  }, [draftItems]);

  // Sensors for drag and drop
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Update item mutation
  const updateItemMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: number; updates: Partial<DraftItem> }) => {
      return await apiRequest(`/api/draft-agenda/${id}`, {
        method: 'PUT',
        body: JSON.stringify(updates),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/draft-agenda'] });
    },
  });

  // Delete item mutation
  const deleteItemMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest(`/api/draft-agenda/${id}`, {
        method: 'DELETE',
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/draft-agenda'] });
      toast({
        title: "Session Removed",
        description: "The session has been removed from your draft.",
      });
    },
  });

  // Submit proposal mutation
  const submitProposalMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest('/api/draft-agenda/submit', {
        method: 'POST',
        body: JSON.stringify({ description: proposalComment }),
      });
    },
    onSuccess: () => {
      toast({
        title: "Proposal Submitted!",
        description: "Your agenda proposal has been sent for review.",
      });
      setProposalComment("");
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to submit proposal. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    
    if (over && active.id !== over.id) {
      const oldIndex = localItems.findIndex(item => item.id === active.id);
      const newIndex = localItems.findIndex(item => item.id === over.id);
      
      const newItems = arrayMove(localItems, oldIndex, newIndex);
      setLocalItems(newItems);
      
      // Update positions in the backend
      newItems.forEach((item, index) => {
        updateItemMutation.mutate({ id: item.id, updates: { position: index } });
      });
    }
  };

  const handleItemUpdate = (id: number, updates: Partial<DraftItem>) => {
    updateItemMutation.mutate({ id, updates });
  };

  const handleItemRemove = (id: number) => {
    deleteItemMutation.mutate(id);
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div>
      </div>
    );
  }

  // Filter items based on view mode
  const filteredItems = viewMode === 'single' 
    ? localItems.filter(item => item.dayId === selectedDay)
    : localItems;

  // Get available days for single view
  const availableDays = Array.from(new Set(localItems.map(item => item.dayId))).sort();

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 max-w-7xl mx-auto">
      {/* Main Editing Area */}
      <div className="lg:col-span-3">
        <div className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <Badge className="bg-green-600 text-white px-3 py-1">
                DRAFT MODE
              </Badge>
              <h2 className="text-2xl font-bold text-gray-900">
                Agenda Builder
              </h2>
            </div>
            
            {/* Day selector for single view */}
            {viewMode === 'single' && availableDays.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-600">Day:</span>
                <select
                  value={selectedDay}
                  onChange={(e) => setSelectedDay(e.target.value)}
                  className="px-3 py-1 border border-gray-300 rounded-md text-sm"
                >
                  {availableDays.map(day => (
                    <option key={day} value={day}>{day}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <p className="text-gray-600">
            Drag to reorder • Click edit to modify • Remove sessions you don't need
          </p>
        </div>

        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={filteredItems.map(item => item.id)}
            strategy={verticalListSortingStrategy}
          >
            {filteredItems.map((item) => (
              <SortableItem
                key={item.id}
                item={item}
                onUpdate={handleItemUpdate}
                onRemove={handleItemRemove}
              />
            ))}
          </SortableContext>
        </DndContext>

        {localItems.length === 0 && (
          <Card className="text-center py-12 border-dashed border-2 border-gray-300">
            <CardContent>
              <h3 className="text-lg font-semibold text-gray-700 mb-2">
                No Sessions in Draft
              </h3>
              <p className="text-gray-500">
                Copy the live agenda to start building your proposal.
              </p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Proposal Notes Sidebar */}
      <div className="lg:col-span-1">
        <Card className="sticky top-6 bg-blue-50 border-blue-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-blue-900">
              <MessageSquare className="w-5 h-5" />
              Proposal Notes
            </CardTitle>
            <p className="text-sm text-blue-700">
              Add notes for the reviewer about your changes
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <Textarea
              value={proposalComment}
              onChange={(e) => setProposalComment(e.target.value)}
              placeholder="Explain your reasoning...

Examples:
• Removed workshop to allow more networking time
• Rearranged sessions for better energy flow
• Added guest speaker slot for closing"
              rows={8}
              className="bg-white border-blue-200 focus:border-blue-400"
            />

            <Button
              onClick={() => submitProposalMutation.mutate()}
              disabled={submitProposalMutation.isPending || localItems.length === 0}
              className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold"
              size="lg"
            >
              <Send className="w-4 h-4 mr-2" />
              Submit Proposal
            </Button>

            <div className="text-xs text-blue-600 bg-blue-100 p-3 rounded-lg">
              <strong>Pro Tip:</strong> Be specific about your changes. This helps reviewers understand your reasoning and approve faster.
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}