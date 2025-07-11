import { useState, useMemo } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { AgendaItem } from "@shared/schema";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { MessageSquare } from 'lucide-react';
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
  viewMode: 'single' | 'full';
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

  const getItemClass = (title: string) => {
    const lowerTitle = title.toLowerCase();
    if (lowerTitle.includes('arrival') || lowerTitle.includes('departure') || lowerTitle.includes('free time')) {
      return 'logistics-tile';
    } else if (lowerTitle.includes('coffee break')) {
      return 'break-tile';
    } else if (lowerTitle.includes('lunch') || lowerTitle.includes('dinner')) {
      return 'meal-tile';
    }
    return '';
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`agenda-item group relative bg-white rounded-lg p-3 border border-slate-200 transition-shadow duration-200 hover:shadow-lg cursor-pointer ${getItemClass(item.title)}`}
      onClick={() => onToggleExpanded(item.id.toString())}
    >
      {!isReadOnly && (
        <div className="edit-controls absolute top-2 right-2 flex space-x-2 z-10 opacity-0 group-hover:opacity-100">
          <button 
            className="p-1 bg-white rounded-full shadow hover:bg-slate-200"
            onClick={(e) => {
              e.stopPropagation();
              onStartEdit(item, 'title');
            }}
          >
            <svg className="w-4 h-4 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.536L16.732 3.732z"></path>
            </svg>
          </button>
          <button 
            className="p-1 bg-white rounded-full shadow hover:bg-slate-200"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(item);
            }}
          >
            <svg className="w-4 h-4 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
            </svg>
          </button>
        </div>
      )}
      
      <div className="flex items-start justify-between">
        <div className="flex items-start space-x-3">
          {!isReadOnly && (
            <span 
              className="drag-handle text-slate-400 hover:text-tangoo-primary pt-1 cursor-grab active:cursor-grabbing"
              {...attributes}
              {...listeners}
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 16 16">
                <path d="M7 2a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0zM7 5a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0zM7 8a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm-3 3a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm-3 3a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0z"/>
              </svg>
            </span>
          )}
          <div>
            {editingItem === item.id.toString() && editingField === 'title' ? (
              <div className="flex items-center space-x-2">
                <Input
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  className="font-semibold text-slate-700"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') onSaveEdit();
                    if (e.key === 'Escape') onCancelEdit();
                  }}
                  autoFocus
                />
                <button onClick={onSaveEdit} className="text-green-600 hover:text-green-800">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                  </svg>
                </button>
                <button onClick={onCancelEdit} className="text-red-600 hover:text-red-800">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path>
                  </svg>
                </button>
              </div>
            ) : (
              <h3 className="font-semibold text-slate-700">{item.title}</h3>
            )}
            {editingItem === item.id.toString() && editingField === 'duration' ? (
              <div className="flex items-center space-x-2 mt-1">
                <Input
                  type="number"
                  value={editValue}
                  onChange={(e) => {
                    const newDuration = e.target.value;
                    setEditValue(newDuration);
                    if (newDuration && !isNaN(parseInt(newDuration))) {
                      onTimeUpdate(item, 'duration', newDuration);
                    }
                  }}
                  className="text-sm font-medium text-tangoo-primary w-20"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') onSaveEdit();
                    if (e.key === 'Escape') onCancelEdit();
                  }}
                  autoFocus
                />
                <span className="text-sm font-medium text-tangoo-primary">min</span>
                <button onClick={onSaveEdit} className="text-green-600 hover:text-green-800">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                  </svg>
                </button>
                <button onClick={onCancelEdit} className="text-red-600 hover:text-red-800">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path>
                  </svg>
                </button>
              </div>
            ) : editingItem === item.id.toString() && editingField === 'startTime' ? (
              <div className="flex items-center space-x-2 mt-1">
                <Input
                  type="time"
                  value={editValue}
                  onChange={(e) => {
                    const newStartTime = e.target.value;
                    setEditValue(newStartTime);
                    if (isValidTime(newStartTime)) {
                      onTimeUpdate(item, 'startTime', newStartTime);
                    }
                  }}
                  className="text-sm font-medium text-tangoo-primary w-20"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') onSaveEdit();
                    if (e.key === 'Escape') onCancelEdit();
                  }}
                  autoFocus
                />
                <span className="text-sm font-medium text-tangoo-primary">to</span>
                <span className="text-sm font-medium text-tangoo-primary">{endTime}</span>
                <button onClick={onSaveEdit} className="text-green-600 hover:text-green-800">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                  </svg>
                </button>
                <button onClick={onCancelEdit} className="text-red-600 hover:text-red-800">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path>
                  </svg>
                </button>
              </div>
            ) : editingItem === item.id.toString() && editingField === 'endTime' ? (
              <div className="flex items-center space-x-2 mt-1">
                <span className="text-sm font-medium text-tangoo-primary">{startTime}</span>
                <span className="text-sm font-medium text-tangoo-primary">to</span>
                <Input
                  type="time"
                  value={editValue}
                  onChange={(e) => {
                    const newEndTime = e.target.value;
                    setEditValue(newEndTime);
                    if (isValidTime(newEndTime)) {
                      onTimeUpdate(item, 'endTime', newEndTime);
                    }
                  }}
                  className="text-sm font-medium text-tangoo-primary w-20"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') onSaveEdit();
                    if (e.key === 'Escape') onCancelEdit();
                  }}
                  autoFocus
                />
                <button onClick={onSaveEdit} className="text-green-600 hover:text-green-800">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                  </svg>
                </button>
                <button onClick={onCancelEdit} className="text-red-600 hover:text-red-800">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path>
                  </svg>
                </button>
              </div>
            ) : (
              <div className="flex items-center space-x-2">
                {isReadOnly ? (
                  <>
                    <span className="text-sm font-medium text-tangoo-primary">
                      {startTime}
                    </span>
                    <span className="text-sm font-medium text-tangoo-primary">-</span>
                    <span className="text-sm font-medium text-tangoo-primary">
                      {endTime}
                    </span>
                    <span className="text-sm font-medium text-tangoo-primary">
                      ({item.duration} min)
                    </span>
                  </>
                ) : (
                  <>
                    <span 
                      className="text-sm font-medium text-tangoo-primary cursor-pointer hover:bg-slate-100 p-1 rounded"
                      onClick={(e) => {
                        e.stopPropagation();
                        onStartEdit(item, 'startTime');
                      }}
                      title="Click to edit start time"
                    >
                      {startTime}
                    </span>
                    <span className="text-sm font-medium text-tangoo-primary">-</span>
                    <span 
                      className="text-sm font-medium text-tangoo-primary cursor-pointer hover:bg-slate-100 p-1 rounded"
                      onClick={(e) => {
                        e.stopPropagation();
                        onStartEdit(item, 'endTime');
                      }}
                      title="Click to edit end time"
                    >
                      {endTime}
                    </span>
                    <span 
                      className="text-sm font-medium text-tangoo-primary cursor-pointer hover:bg-slate-100 p-1 rounded"
                      onClick={(e) => {
                        e.stopPropagation();
                        onStartEdit(item, 'duration');
                      }}
                      title="Click to edit duration"
                    >
                      ({item.duration} min)
                    </span>
                  </>
                )}
                {/* Session Level Proposal Button */}
                {showProposalButtons && proposals && onProposalChange && (
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button
                        variant="outline"
                        size="sm"
                        className="border-blue-300 text-blue-700 hover:bg-blue-100 text-xs ml-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <MessageSquare className="h-3 w-3 mr-1" />
                        Propose Note
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Propose Change for "{item.title}"</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4">
                        <p className="text-sm text-gray-600">
                          Share your specific feedback about this session.
                        </p>
                        <Textarea
                          value={proposals.sessions[item.id.toString()] || ''}
                          onChange={(e) => onProposalChange({
                            ...proposals,
                            sessions: { ...proposals.sessions, [item.id.toString()]: e.target.value }
                          })}
                          placeholder="e.g., 'Suggest shortening this to 60 minutes' or 'Can we get a different speaker for this topic?' or 'Recommend moving this session to the afternoon'"
                          rows={4}
                        />
                        <div className="flex justify-end">
                          <Button>Propose Suggestion</Button>
                        </div>
                      </div>
                    </DialogContent>
                  </Dialog>
                )}
              </div>
            )}
          </div>
        </div>
        <span 
          className="text-slate-400 p-1 transition-transform"
          style={{ transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)' }}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path>
          </svg>
        </span>
      </div>
      
      <div className={`details-content pl-8 pt-2 space-y-3 ${isExpanded ? 'expanded' : ''}`}>
        <div>
          <strong className="text-sm text-tangoo-secondary">Objective:</strong>
          {editingItem === item.id.toString() && editingField === 'objective' ? (
            <div className="flex items-center space-x-2 mt-1">
              <Textarea
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                className="text-sm text-slate-600"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && e.ctrlKey) onSaveEdit();
                  if (e.key === 'Escape') onCancelEdit();
                }}
                autoFocus
              />
              <div className="flex flex-col space-y-1">
                <button onClick={onSaveEdit} className="text-green-600 hover:text-green-800">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                  </svg>
                </button>
                <button onClick={onCancelEdit} className="text-red-600 hover:text-red-800">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path>
                  </svg>
                </button>
              </div>
            </div>
          ) : (
            <p 
              className={`text-sm text-slate-600 p-1 rounded ${!isReadOnly ? 'cursor-pointer hover:bg-slate-100' : ''}`}
              onClick={!isReadOnly ? (e) => {
                e.stopPropagation();
                onStartEdit(item, 'objective');
              } : undefined}
            >
              {item.objective}
            </p>
          )}
        </div>
        <div>
          <strong className="text-sm text-tangoo-secondary">Description:</strong>
          {editingItem === item.id.toString() && editingField === 'description' ? (
            <div className="flex items-center space-x-2 mt-1">
              <Textarea
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                className="text-sm text-slate-600"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && e.ctrlKey) onSaveEdit();
                  if (e.key === 'Escape') onCancelEdit();
                }}
                autoFocus
              />
              <div className="flex flex-col space-y-1">
                <button onClick={onSaveEdit} className="text-green-600 hover:text-green-800">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                  </svg>
                </button>
                <button onClick={onCancelEdit} className="text-red-600 hover:text-red-800">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path>
                  </svg>
                </button>
              </div>
            </div>
          ) : (
            <p 
              className={`text-sm text-slate-600 p-1 rounded ${!isReadOnly ? 'cursor-pointer hover:bg-slate-100' : ''}`}
              onClick={!isReadOnly ? (e) => {
                e.stopPropagation();
                onStartEdit(item, 'description');
              } : undefined}
            >
              {item.description}
            </p>
          )}
        </div>
        {item.facilitator && (
          <div>
            <strong className="text-sm text-tangoo-secondary">Facilitators:</strong>
            {editingItem === item.id.toString() && editingField === 'facilitator' ? (
              <div className="flex items-center space-x-2 mt-1">
                <Input
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  className="text-sm text-slate-600"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') onSaveEdit();
                    if (e.key === 'Escape') onCancelEdit();
                  }}
                  autoFocus
                />
                <button onClick={onSaveEdit} className="text-green-600 hover:text-green-800">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                  </svg>
                </button>
                <button onClick={onCancelEdit} className="text-red-600 hover:text-red-800">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path>
                  </svg>
                </button>
              </div>
            ) : (
              <p 
                className={`text-sm text-slate-600 p-1 rounded ${!isReadOnly ? 'cursor-pointer hover:bg-slate-100' : ''}`}
                onClick={!isReadOnly ? (e) => {
                  e.stopPropagation();
                  onStartEdit(item, 'facilitator');
                } : undefined}
              >
                {item.facilitator}
              </p>
            )}
          </div>
        )}
        {item.resources && item.resources.length > 0 && (
          <div>
            <strong className="text-sm text-tangoo-secondary">Resources:</strong>
            <div className="mt-1 space-x-2">
              {item.resources.map((resource, idx) => (
                <a
                  key={idx}
                  href={resource.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block bg-tangoo-secondary text-white text-xs font-semibold px-3 py-1 rounded-full hover:bg-opacity-80"
                >
                  {resource.label}
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AgendaBoard({ 
  viewMode, 
  agendaItems = [], 
  isReadOnly = false, 
  isDraftMode = false,
  proposals,
  onProposalChange,
  showProposalButtons = false
}: AgendaBoardProps) {
  const [activeDay, setActiveDay] = useState('day-1');
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());
  const [editingItem, setEditingItem] = useState<string | null>(null);
  const [editingField, setEditingField] = useState<string | null>(null);
  const [editValue, setEditValue] = useState<string>('');
  const queryClient = useQueryClient();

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

  const getItemClass = (title: string) => {
    const lowerTitle = title.toLowerCase();
    // Bold, saturated colors with proper contrast for executive readability
    if (lowerTitle.includes('arrival') || lowerTitle.includes('departure') || lowerTitle.includes('free time')) {
      return 'bg-gradient-to-br from-slate-200 to-slate-300'; // Light background for dark text
    } else if (lowerTitle.includes('coffee break') || lowerTitle.includes('break')) {
      return 'bg-gradient-to-br from-amber-200 to-amber-300'; // Light background for dark text
    } else if (lowerTitle.includes('lunch') || lowerTitle.includes('dinner') || lowerTitle.includes('meal')) {
      return 'bg-gradient-to-br from-emerald-200 to-emerald-300'; // Light background for dark text
    } else if (lowerTitle.includes('workshop') || lowerTitle.includes('session')) {
      return 'bg-gradient-to-br from-blue-600 to-blue-700'; // Saturated background for white text
    } else if (lowerTitle.includes('keynote') || lowerTitle.includes('presentation')) {
      return 'bg-gradient-to-br from-purple-600 to-purple-700'; // Saturated background for white text
    } else if (lowerTitle.includes('networking') || lowerTitle.includes('social')) {
      return 'bg-gradient-to-br from-rose-500 to-rose-600'; // Saturated background for white text
    }
    return 'bg-gradient-to-br from-indigo-600 to-indigo-700'; // Default saturated background for white text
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

  if (viewMode === 'single') {
    // Sort days in chronological order
    const sortedDays = Object.entries(agendaByDay).sort(([dayIdA], [dayIdB]) => {
      const dayOrder = ['day-1', 'day-2', 'day-3', 'day-4', 'day-5'];
      return dayOrder.indexOf(dayIdA) - dayOrder.indexOf(dayIdB);
    });

    return (
      <div className="space-y-6">
        {/* Enhanced Day Navigation for Single Day View */}
        <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-3">
              <div className="w-3 h-3 bg-tangoo-primary rounded-full"></div>
              <h3 className="text-lg font-bold text-slate-900">Detailed Day Planning</h3>
            </div>

          </div>
          
          <div className="flex space-x-3 overflow-x-auto pb-2">
            {sortedDays.map(([dayId, dayData]) => (
              <button
                key={dayId}
                onClick={() => setActiveDay(dayId)}
                className={`flex-shrink-0 px-6 py-3 rounded-lg font-medium transition-all duration-200 border-2 ${
                  activeDay === dayId
                    ? 'bg-tangoo-primary text-white border-tangoo-primary shadow-lg'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:border-slate-300'
                }`}
              >
                <div className="text-left">
                  <div className="font-semibold">{dayData.title}</div>
                  <div className="text-xs opacity-75">{dayData.startTime}</div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Expanded Single Day Content */}
        {agendaByDay[activeDay] && (
          <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-8">
            <div className="flex items-center justify-between mb-8">
              <div className="space-y-2">
                <h2 className="text-3xl font-bold text-slate-900">{agendaByDay[activeDay].title}</h2>
                <div className="flex items-center space-x-4 text-slate-600">
                  <span className="flex items-center space-x-1">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span>Starting at {agendaByDay[activeDay].startTime}</span>
                  </span>
                  <span className="flex items-center space-x-1">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                    </svg>
                    <span>{agendaByDay[activeDay].items?.length || 0} sessions</span>
                  </span>
                </div>
              </div>
              
              {/* Day Level Proposal Button */}
              {showProposalButtons && proposals && onProposalChange && (
                <Dialog>
                  <DialogTrigger asChild>
                    <Button
                      variant="outline"
                      size="lg"
                      className="border-green-300 text-green-700 hover:bg-green-100 px-6 py-3"
                    >
                      <MessageSquare className="h-5 w-5 mr-2" />
                      Propose Day Changes
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Propose Changes for {agendaByDay[activeDay].title}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                      <p className="text-sm text-gray-600">
                        Share your feedback about this entire day's schedule.
                      </p>
                      <Textarea
                        value={proposals.days[activeDay] || ''}
                        onChange={(e) => onProposalChange({
                          ...proposals,
                          days: { ...proposals.days, [activeDay]: e.target.value }
                        })}
                        placeholder="e.g., 'This day feels too packed' or 'Suggest adding more break time' or 'Move the workshop to the afternoon'"
                        rows={4}
                      />
                      <div className="flex justify-end">
                        <Button>Propose Suggestion</Button>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
              )}
            </div>
            
            <div className="space-y-4">
              {renderDay(activeDay, agendaByDay[activeDay])}
            </div>
          </div>
        )}
      </div>
    );
  }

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

  return (
    <div className="space-y-6">
      {/* Strategic Summit Overview Header */}
      <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-3 h-3 bg-tangoo-primary rounded-full"></div>
            <h3 className="text-lg font-bold text-slate-900">Strategic Summit Overview</h3>
          </div>

        </div>
        
        {/* Overall Summit Proposal Button */}
        {showProposalButtons && proposals && onProposalChange && (
          <div className="mt-4 pt-4 border-t border-slate-200">
            <Dialog>
              <DialogTrigger asChild>
                <Button
                  variant="outline"
                  className="border-purple-300 text-purple-700 hover:bg-purple-100"
                >
                  <MessageSquare className="h-4 w-4 mr-2" />
                  Propose Overall Summit Changes
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Propose Changes for Overall Summit</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <p className="text-sm text-gray-600">
                    Share your high-level feedback about the entire summit structure, flow, and strategic alignment.
                  </p>
                  <Textarea
                    value={proposals.overall || ''}
                    onChange={(e) => onProposalChange({
                      ...proposals,
                      overall: e.target.value
                    })}
                    placeholder="e.g., 'The summit feels front-loaded with content. Suggest balancing strategic sessions across all days' or 'Missing dedicated networking time between days 2 and 3'"
                    rows={4}
                  />
                  <div className="flex justify-end">
                    <Button>Propose Suggestion</Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        )}
      </div>

      {/* Time-Synchronized Executive Grid */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
        {dayDurations.map((dayInfo) => {
          // Calculate dynamic height based on actual session content
          const totalSessionHeight = dayInfo.items?.reduce((acc: number, item: any) => {
            const blockHeight = Math.max((item.duration / dayInfo.totalMinutes) * 90, 20);
            return acc + Math.max(blockHeight * 6, 40); // Convert percentage to pixels
          }, 0) || 0;
          
          const containerHeight = Math.max(totalSessionHeight + 200, 400); // Add padding for header/footer
          
          return (
            <div 
              key={dayInfo.dayId} 
              className="bg-white rounded-xl shadow-lg border border-slate-200 hover:shadow-xl transition-all duration-200 cursor-pointer overflow-hidden"
              onClick={() => {
                setActiveDay(dayInfo.dayId);
              }}
              style={{ 
                height: `${containerHeight}px`,
                fontFamily: 'Inter, "SF Pro Display", system-ui, sans-serif'
              }}
            >
              <div className="flex flex-col h-full">
                {/* Fixed Header Section */}
                <div className="p-6 border-b border-slate-100">
                  <div className="flex items-start justify-between mb-4">
                    <h3 className="text-xl font-bold text-tangoo-secondary leading-tight">{dayInfo.title}</h3>
                  {/* Day Level Proposal Button */}
                  {showProposalButtons && proposals && onProposalChange && (
                    <Dialog>
                      <DialogTrigger asChild>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-green-600 hover:bg-green-100 p-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <MessageSquare className="h-4 w-4" />
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Propose Changes for {dayInfo.title}</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-4">
                          <p className="text-sm text-gray-600">
                            Share your feedback about this day's strategic positioning and flow.
                          </p>
                          <Textarea
                            value={proposals.days[dayInfo.dayId] || ''}
                            onChange={(e) => onProposalChange({
                              ...proposals,
                              days: { ...proposals.days, [dayInfo.dayId]: e.target.value }
                            })}
                            placeholder="e.g., 'This day feels too packed' or 'Suggest adding more break time'"
                            rows={4}
                          />
                          <div className="flex justify-end">
                            <Button>Propose Suggestion</Button>
                          </div>
                        </div>
                      </DialogContent>
                    </Dialog>
                  )}
                </div>
                
                  {/* Day Metrics */}
                  <div className="text-sm text-slate-600 flex items-center space-x-4 font-medium">
                    <span className="flex items-center space-x-1">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <span>{Math.round(dayInfo.totalMinutes / 60 * 10) / 10}h total</span>
                    </span>
                    <span className="text-slate-400">•</span>
                    <span className="flex items-center space-x-1">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                      </svg>
                      <span>{dayInfo.items?.length || 0} sessions</span>
                    </span>
                  </div>
                </div>
                
                {/* Sessions Container with Time Synchronization */}
                <div className="flex-1 relative p-6 pt-4" style={{ minHeight: '500px' }}>
                  {dayInfo.items?.map((item: any, index: number) => {
                    // Calculate precise timing for each session
                    let sessionStartTime = timeToMinutes(dayInfo.startTime);
                    for (let i = 0; i < index; i++) {
                      sessionStartTime += dayInfo.items[i].duration;
                    }
                    const sessionEndTime = sessionStartTime + item.duration;
                    const startTimeStr = minutesToTime(sessionStartTime);
                    const endTimeStr = minutesToTime(sessionEndTime);
                    
                    // Time-based positioning: calculate position based on time of day
                    const dayStartMinutes = 8 * 60; // 8:00 AM baseline
                    const dayEndMinutes = 18 * 60; // 6:00 PM baseline
                    const timeRange = dayEndMinutes - dayStartMinutes;
                    
                    // Position based on actual time within the day
                    const topPosition = Math.max(((sessionStartTime - dayStartMinutes) / timeRange) * 100, 0);
                    const blockHeight = Math.max((item.duration / timeRange) * 100, 8); // Minimum 8% height
                    
                    const isLargeBlock = item.duration > 90; // Based on actual duration
                    const isMediumBlock = item.duration > 45 && item.duration <= 90;
                    
                    // Determine text color based on background for WCAG AA compliance
                    const getTextColor = (title: string) => {
                      const lowerTitle = title.toLowerCase();
                      if (lowerTitle.includes('arrival') || lowerTitle.includes('departure') || lowerTitle.includes('free time')) {
                        return 'text-slate-900'; // Dark text on light background
                      } else if (lowerTitle.includes('coffee break') || lowerTitle.includes('break')) {
                        return 'text-amber-900'; // Dark text on light background
                      } else if (lowerTitle.includes('lunch') || lowerTitle.includes('dinner') || lowerTitle.includes('meal')) {
                        return 'text-emerald-900'; // Dark text on light background
                      }
                      return 'text-white'; // White text on saturated backgrounds
                    };
                    
                    const textColor = getTextColor(item.title);
                    const isLightText = textColor === 'text-white';
                    
                    return (
                      <div
                        key={index}
                        className={`absolute left-2 right-2 rounded-lg group cursor-pointer transition-all duration-200 ${getItemClass(item.title)} border border-black border-opacity-15 shadow-sm hover:shadow-xl hover:scale-[1.02]`}
                        style={{ 
                          top: `${topPosition}%`,
                          height: `${blockHeight}%`, 
                          minHeight: isLargeBlock ? '75px' : isMediumBlock ? '60px' : '50px',
                          fontFamily: 'Inter, "SF Pro Display", system-ui, sans-serif',
                          zIndex: 10 + index
                        }}
                        title={`${item.title} • ${startTimeStr} - ${endTimeStr} • ${item.duration} minutes`}
                      >
                        {/* Essential Information Display */}
                        <div className="absolute inset-0 p-3 flex flex-col justify-between">
                          <div className="flex-1 pr-12"> {/* Reserve space for duration badge */}
                            {/* Session Title - Always Visible */}
                            <div className={`
                              font-semibold leading-tight mb-1 ${textColor}
                              ${isLargeBlock ? 'text-sm' : 'text-xs'}
                              line-clamp-2
                            `}>
                              {item.title}
                            </div>
                            
                            {/* Time Range - Always Visible */}
                            <div className={`
                              font-medium tracking-wide
                              ${isLargeBlock ? 'text-xs' : 'text-xs'}
                              ${isLightText ? 'text-white text-opacity-90' : 'text-gray-700'}
                            `}>
                              {startTimeStr} - {endTimeStr}
                            </div>
                            
                            {/* Facilitator - Show when space allows */}
                            {isLargeBlock && item.facilitator && (
                              <div className={`
                                text-xs mt-1 truncate font-normal
                                ${isLightText ? 'text-white text-opacity-75' : 'text-gray-600'}
                              `}>
                                {item.facilitator}
                              </div>
                            )}
                          </div>
                        </div>
                        
                        {/* Duration Badge - Tertiary Element (Bottom-Right, Pill Shape) */}
                        <div className="absolute bottom-2 right-2">
                          <div className="bg-gray-100 bg-opacity-95 text-gray-800 text-xs font-medium px-2 py-1 rounded-full shadow-sm">
                            {item.duration}min
                          </div>
                        </div>
                        
                        {/* Designer-Grade Hover Information Panel */}
                        <div className="absolute left-full top-0 ml-6 w-96 bg-gradient-to-br from-white to-slate-50 rounded-2xl shadow-2xl border border-slate-200 opacity-0 group-hover:opacity-100 transition-all duration-300 z-50 pointer-events-none transform scale-95 group-hover:scale-100 backdrop-blur-sm">
                          <div className="p-6 space-y-5">
                            {/* Elegant Header with Visual Accent */}
                            <div className="relative">
                              <div className="absolute -left-2 top-0 bottom-0 w-1 bg-gradient-to-b from-tangoo-primary to-tangoo-secondary rounded-full"></div>
                              <div className="pl-4">
                                <h3 className="text-xl font-bold text-slate-900 leading-tight mb-2">{item.title}</h3>
                                <div className="flex items-center space-x-4 text-sm">
                                  <span className="flex items-center space-x-2 bg-tangoo-primary/10 px-3 py-1 rounded-full">
                                    <svg className="w-4 h-4 text-tangoo-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                    <span className="font-semibold text-tangoo-primary">{startTimeStr} - {endTimeStr}</span>
                                  </span>
                                  <span className="flex items-center space-x-2 bg-slate-100 px-3 py-1 rounded-full">
                                    <svg className="w-4 h-4 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
                                    </svg>
                                    <span className="font-semibold text-slate-700">{item.duration} minutes</span>
                                  </span>
                                </div>
                              </div>
                            </div>
                            
                            {/* Content Grid with Visual Hierarchy */}
                            <div className="grid gap-4">
                              {item.facilitator && (
                                <div className="bg-white rounded-xl p-4 border border-slate-100 shadow-sm">
                                  <div className="flex items-center space-x-3">
                                    <div className="w-10 h-10 bg-gradient-to-br from-blue-100 to-blue-200 rounded-xl flex items-center justify-center">
                                      <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                      </svg>
                                    </div>
                                    <div className="flex-1">
                                      <div className="text-xs font-bold text-blue-600 uppercase tracking-wider">Session Facilitator</div>
                                      <div className="text-base font-semibold text-slate-900 mt-1">{item.facilitator}</div>
                                    </div>
                                  </div>
                                </div>
                              )}
                              
                              {item.objectives && (
                                <div className="bg-white rounded-xl p-4 border border-slate-100 shadow-sm">
                                  <div className="flex items-start space-x-3">
                                    <div className="w-10 h-10 bg-gradient-to-br from-emerald-100 to-emerald-200 rounded-xl flex items-center justify-center flex-shrink-0">
                                      <svg className="w-5 h-5 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                      </svg>
                                    </div>
                                    <div className="flex-1">
                                      <div className="text-xs font-bold text-emerald-600 uppercase tracking-wider mb-2">Learning Objectives</div>
                                      <div className="text-sm text-slate-700 leading-relaxed">{item.objectives}</div>
                                    </div>
                                  </div>
                                </div>
                              )}
                              
                              {item.description && (
                                <div className="bg-white rounded-xl p-4 border border-slate-100 shadow-sm">
                                  <div className="flex items-start space-x-3">
                                    <div className="w-10 h-10 bg-gradient-to-br from-purple-100 to-purple-200 rounded-xl flex items-center justify-center flex-shrink-0">
                                      <svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                      </svg>
                                    </div>
                                    <div className="flex-1">
                                      <div className="text-xs font-bold text-purple-600 uppercase tracking-wider mb-2">Session Description</div>
                                      <div className="text-sm text-slate-700 leading-relaxed">{item.description}</div>
                                    </div>
                                  </div>
                                </div>
                              )}
                              
                              {/* Session Metadata */}
                              <div className="bg-gradient-to-r from-slate-50 to-slate-100 rounded-xl p-4 border border-slate-200">
                                <div className="grid grid-cols-2 gap-4">
                                  <div>
                                    <div className="text-xs font-bold text-slate-600 uppercase tracking-wider">Session Type</div>
                                    <div className="text-sm font-semibold text-slate-900 mt-1">
                                      {item.title.toLowerCase().includes('workshop') ? 'Interactive Workshop' :
                                       item.title.toLowerCase().includes('break') ? 'Networking Break' :
                                       item.title.toLowerCase().includes('lunch') || item.title.toLowerCase().includes('dinner') ? 'Meal Period' :
                                       item.title.toLowerCase().includes('keynote') ? 'Keynote Presentation' : 'Strategic Session'}
                                    </div>
                                  </div>
                                  <div>
                                    <div className="text-xs font-bold text-slate-600 uppercase tracking-wider">Schedule Position</div>
                                    <div className="text-sm font-semibold text-slate-900 mt-1">Session #{index + 1} of {dayInfo.items?.length}</div>
                                  </div>
                                </div>
                              </div>
                            </div>
                            
                            {/* Professional Footer */}
                            <div className="flex items-center justify-between pt-3 border-t border-slate-200">
                              <div className="text-xs text-slate-500 flex items-center space-x-1">
                                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                <span>Tangoo Sync Summit 2025</span>
                              </div>
                              <div className="text-xs text-tangoo-primary font-medium">Click to propose changes</div>
                            </div>
                          </div>
                        </div>
                        
                        {/* Hover Enhancement */}
                        <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-5 transition-all duration-200 rounded-lg"></div>
                        
                        {/* Session Level Proposal Button */}
                        {showProposalButtons && proposals && onProposalChange && (
                          <div className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Dialog>
                              <DialogTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-blue-600 hover:bg-white hover:bg-opacity-80 p-1 h-6 w-6 rounded-full"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <MessageSquare className="h-3 w-3" />
                                </Button>
                              </DialogTrigger>
                              <DialogContent>
                                <DialogHeader>
                                  <DialogTitle>Propose Changes for "{item.title}"</DialogTitle>
                                </DialogHeader>
                                <div className="space-y-4">
                                  <div className="bg-slate-50 p-4 rounded-lg">
                                    <div className="text-sm font-medium">{item.title}</div>
                                    <div className="text-xs text-slate-600 mt-1">
                                      {startTimeStr} - {endTimeStr} ({item.duration} minutes)
                                    </div>
                                    {item.facilitator && (
                                      <div className="text-xs text-slate-600 mt-1">
                                        Facilitator: {item.facilitator}
                                      </div>
                                    )}
                                  </div>
                                  <p className="text-sm text-gray-600">
                                    Share your specific feedback about this session.
                                  </p>
                                  <Textarea
                                    value={proposals.sessions[item.id?.toString()] || ''}
                                    onChange={(e) => onProposalChange({
                                      ...proposals,
                                      sessions: { ...proposals.sessions, [item.id?.toString() || index]: e.target.value }
                                    })}
                                    placeholder="e.g., 'Suggest shortening this to 60 minutes' or 'Can we get a different speaker?'"
                                    rows={4}
                                  />
                                  <div className="flex justify-end">
                                    <Button>Propose Suggestion</Button>
                                  </div>
                                </div>
                              </DialogContent>
                            </Dialog>
                          </div>
                        )}
                        
                        {/* Executive Popover - Information Rich for Strategic Planning */}
                        <div className="absolute left-full top-0 ml-3 w-96 bg-white rounded-xl shadow-2xl border border-slate-200 p-6 opacity-0 group-hover:opacity-100 transition-all duration-300 z-50 pointer-events-none transform scale-95 group-hover:scale-100">
                          <div className="space-y-4">
                            {/* Header */}
                            <div className="border-b border-slate-100 pb-3">
                              <h4 className="font-bold text-lg text-slate-900 leading-tight">{item.title}</h4>
                              <div className="text-sm text-tangoo-primary font-semibold mt-2">
                                {startTimeStr} - {endTimeStr} • {item.duration} minutes
                              </div>
                            </div>
                            
                            {/* Key Details Grid */}
                            <div className="grid grid-cols-2 gap-4">
                              {item.facilitator && (
                                <div className="bg-slate-50 p-3 rounded-lg">
                                  <div className="text-xs font-bold text-slate-700 uppercase tracking-wide">Facilitator</div>
                                  <div className="text-sm text-slate-900 mt-1">{item.facilitator}</div>
                                </div>
                              )}
                              
                              <div className="bg-blue-50 p-3 rounded-lg">
                                <div className="text-xs font-bold text-blue-700 uppercase tracking-wide">Duration</div>
                                <div className="text-sm text-blue-900 mt-1">{Math.round(item.duration / 60 * 10) / 10}h session</div>
                              </div>
                            </div>
                            
                            {/* Objectives */}
                            {item.objectives && (
                              <div className="bg-gradient-to-r from-tangoo-primary/5 to-tangoo-secondary/5 p-4 rounded-lg border border-tangoo-primary/10">
                                <div className="text-xs font-bold text-tangoo-primary uppercase tracking-wide mb-2">Session Objectives</div>
                                <div className="text-sm text-slate-700 leading-relaxed">{item.objectives}</div>
                              </div>
                            )}
                            
                            {/* Strategic Context */}
                            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                              <div className="flex items-center space-x-2 text-xs text-slate-500">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                                </svg>
                                <span>Executive Master Schedule View</span>
                              </div>
                              <div className="text-xs text-tangoo-primary font-medium">Click to propose changes</div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  
                  {/* All sessions now displayed with time alignment */}
                </div>
                
                <div className="mt-3 pt-3 border-t border-slate-200">
                  <div className="text-xs text-slate-500">
                    Click to focus on this day
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
