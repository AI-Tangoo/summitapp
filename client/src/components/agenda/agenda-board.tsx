import { useState, useMemo } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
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
  viewMode: 'week' | 'single' | 'full';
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
  const { canEditContent } = useAuth();
  const [activeDay, setActiveDay] = useState('day-1');
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());
  const [editingItem, setEditingItem] = useState<string | null>(null);
  const [editingField, setEditingField] = useState<string | null>(null);
  const [editValue, setEditValue] = useState<string>('');
  const [summitView, setSummitView] = useState<'full' | 'core'>('full');
  const [editMode, setEditMode] = useState<{ itemId: string; dayId: string } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [draggedItem, setDraggedItem] = useState<AgendaItem | null>(null);
  const [hoveredItem, setHoveredItem] = useState<{itemId: number, dayId: string, rect: DOMRect} | null>(null);
  const [fixedPopover, setFixedPopover] = useState<{itemId: number, dayId: string, rect: DOMRect} | null>(null);
  const [editFormData, setEditFormData] = useState<Partial<AgendaItem>>({});
  const queryClient = useQueryClient();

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
      };

      console.log('Saving agenda item:', dataToSave);

      await apiRequest(`/api/agenda/${editMode.itemId}`, {
        method: 'PUT',
        body: JSON.stringify(dataToSave)
      });
      
      // Refresh the agenda data
      queryClient.invalidateQueries({ queryKey: ['/api/agenda'] });
      setEditMode(null);
      setEditFormData({});
      
      toast({
        title: "Success",
        description: "Agenda item updated successfully",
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

  if (viewMode === 'week') {
    // Sort days in chronological order
    const sortedDays = Object.entries(agendaByDay).sort(([dayIdA], [dayIdB]) => {
      const dayOrder = ['day-1', 'day-2', 'day-3', 'day-4', 'day-5'];
      return dayOrder.indexOf(dayIdA) - dayOrder.indexOf(dayIdB);
    });

    return (
      <div className="space-y-6">
        {sortedDays.map(([dayId, dayData]) => (
          <div key={dayId} className="bg-white rounded-xl shadow-lg border border-slate-200 p-8">
            <div className="flex items-center justify-between mb-6">
              <div className="space-y-2">
                <h2 className="text-2xl font-bold text-slate-900">{dayData.title}</h2>
                <div className="flex items-center space-x-4 text-slate-600">
                  <span className="flex items-center space-x-1">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span>Starting at {dayData.startTime}</span>
                  </span>
                  <span className="flex items-center space-x-1">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                    </svg>
                    <span>{dayData.items?.length || 0} sessions</span>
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
                      <DialogTitle>Propose Changes for {dayData.title}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                      <p className="text-sm text-gray-600">
                        Share your feedback about this entire day's schedule.
                      </p>
                      <Textarea
                        value={proposals.days[dayId] || ''}
                        onChange={(e) => onProposalChange({
                          ...proposals,
                          days: { ...proposals.days, [dayId]: e.target.value }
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
              {renderDay(dayId, dayData)}
            </div>
          </div>
        ))}
      </div>
    );
  }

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
              <h3 className="text-lg font-bold text-slate-900">Single Day View</h3>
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
  
  // Premium view filtering
  const filteredDays = summitView === 'core' 
    ? dayDurations.filter(day => ['day-2', 'day-3', 'day-4'].includes(day.dayId))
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
        <div className={`grid ${filteredDays.length === 5 ? 'grid-cols-6' : 'grid-cols-4'} min-h-full shadow-inner relative`}>
          {/* Elegant Time Column */}
          <div className="border-r border-slate-200/60 bg-gradient-to-b from-slate-50 to-slate-100/50">
            <div className="h-16 border-b border-slate-200/60 bg-white/80 flex items-center justify-center">
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Time</div>
            </div>
            {Array.from({ length: 12 }, (_, i) => {
              const hour = 8 + i;
              const timeStr = hour <= 12 ? `${hour}:00 AM` : `${hour - 12}:00 PM`;
              return (
                <div key={hour} className="h-20 border-b border-slate-100/60 text-xs text-slate-600 p-3 flex items-start font-medium">
                  {timeStr}
                </div>
              );
            })}
          </div>
          
          {/* Premium Day Columns */}
          {filteredDays.map((dayInfo) => (
            <div key={dayInfo.dayId} className="border-r border-slate-200/60 relative bg-gradient-to-b from-white to-slate-50/30 overflow-visible">
              {/* Premium Day Header */}
              <div className="h-16 border-b border-slate-200/60 bg-white/90 backdrop-blur-sm px-4 py-3 flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-3 h-3 bg-gradient-to-br from-tangoo-primary to-tangoo-secondary rounded-full shadow-sm"></div>
                  <div>
                    <div className="font-bold text-slate-900 text-sm">{dayInfo.title}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {dayInfo.items?.length || 0} sessions • {Math.round(dayInfo.totalMinutes / 60 * 10) / 10}h
                    </div>
                  </div>
                </div>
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
              
              {/* Refined Time Grid */}
              {Array.from({ length: 12 }, (_, i) => (
                <div key={i} className="h-20 border-b border-slate-100/40"></div>
              ))}
              
              {/* Premium Session Blocks with Collision Detection */}
              {(() => {
                // Group overlapping sessions for collision-free rendering
                const timeSlots: { startTime: number; endTime: number; items: any[] }[] = [];
                
                dayInfo.items?.forEach((item: any, index: number) => {
                  // Calculate precise timing for each session
                  let sessionStartTime = timeToMinutes(dayInfo.startTime);
                  for (let i = 0; i < index; i++) {
                    sessionStartTime += dayInfo.items[i].duration;
                  }
                  const sessionEndTime = sessionStartTime + item.duration;
                  
                  // Find or create time slot
                  let slot = timeSlots.find(s => 
                    (sessionStartTime >= s.startTime && sessionStartTime < s.endTime) ||
                    (sessionEndTime > s.startTime && sessionEndTime <= s.endTime) ||
                    (sessionStartTime <= s.startTime && sessionEndTime >= s.endTime)
                  );
                  
                  if (!slot) {
                    slot = { startTime: sessionStartTime, endTime: sessionEndTime, items: [] };
                    timeSlots.push(slot);
                  } else {
                    // Expand slot to encompass all overlapping items
                    slot.startTime = Math.min(slot.startTime, sessionStartTime);
                    slot.endTime = Math.max(slot.endTime, sessionEndTime);
                  }
                  
                  slot.items.push({
                    ...item,
                    sessionStartTime,
                    sessionEndTime,
                    originalIndex: index
                  });
                });
                
                return timeSlots.flatMap(slot => 
                  slot.items.map((item, slotIndex) => {
                    const sessionStartTime = item.sessionStartTime;
                    const dayStartMinutes = 8 * 60; // 8:00 AM
                    const minutesFromStart = sessionStartTime - dayStartMinutes;
                    const topPosition = (minutesFromStart / 60) * 80; // 80px per hour
                    const height = (item.duration / 60) * 80; // Height based on duration
                    
                    // Calculate horizontal positioning for overlapping items
                    const totalItemsInSlot = slot.items.length;
                    const widthPercentage = totalItemsInSlot > 1 ? 100 / totalItemsInSlot : 100;
                    const leftPercentage = totalItemsInSlot > 1 ? (slotIndex * widthPercentage) : 0;
                    
                    const startTimeStr = minutesToTime(sessionStartTime);
                    const isInEditMode = editMode?.itemId === item.id && editMode?.dayId === dayInfo.dayId;
                    
                    return (
                      <div
                        key={`${dayInfo.dayId}-${item.originalIndex}`}
                        className={`absolute rounded-xl group cursor-pointer transition-all duration-300 ${getItemClass(item.title)} border border-white/30 hover:shadow-2xl hover:z-[9999] hover:-translate-y-0.5 backdrop-blur-sm ${isInEditMode ? 'ring-2 ring-blue-500 z-[9999]' : 'z-10'}`}
                        style={{
                          top: `${64 + topPosition}px`, // 64px offset for header
                          left: `${8 + leftPercentage * 0.01 * (100 - 16)}%`, // Dynamic left positioning
                          width: `${widthPercentage * 0.94}%`, // Dynamic width with small gap
                          height: `${Math.max(height, 32)}px`,
                          zIndex: isInEditMode ? 9999 : 10,
                      background: `linear-gradient(135deg, ${getItemClass(item.title).includes('bg-blue') ? '#3B82F6' : 
                        getItemClass(item.title).includes('bg-emerald') ? '#10B981' :
                        getItemClass(item.title).includes('bg-amber') ? '#F59E0B' :
                        getItemClass(item.title).includes('bg-purple') ? '#8B5CF6' :
                        '#6366F1'} 0%, ${getItemClass(item.title).includes('bg-blue') ? '#1E40AF' : 
                        getItemClass(item.title).includes('bg-emerald') ? '#047857' :
                        getItemClass(item.title).includes('bg-amber') ? '#D97706' :
                        getItemClass(item.title).includes('bg-purple') ? '#7C3AED' :
                        '#4F46E5'} 100%)`
                        }}
                        onMouseEnter={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          setHoveredItem({ itemId: item.id, dayId: dayInfo.dayId, rect });
                        }}
                        onMouseLeave={() => {
                          setHoveredItem(null);
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          const rect = e.currentTarget.getBoundingClientRect();
                          setFixedPopover({ itemId: item.id, dayId: dayInfo.dayId, rect });
                          setHoveredItem({ itemId: item.id, dayId: dayInfo.dayId, rect });
                        }}
                        onDragStart={(e) => {
                          if (!isReadOnly && !isDraftMode) {
                            setIsDragging(true);
                            setDraggedItem(item);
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
                    {/* Premium Event Content */}
                    <div className="p-3 h-full overflow-hidden flex flex-col justify-between">
                      <div>
                        <div className="text-xs font-bold text-white truncate leading-tight">
                          {item.title}
                        </div>
                        <div className="text-xs text-white/90 truncate mt-1 font-medium">
                          {startTimeStr}
                        </div>
                        {item.objective && (
                          <div className="text-xs text-white/75 truncate mt-1 italic">
                            {item.objective}
                          </div>
                        )}
                      </div>
                      <div className="text-xs text-white/80 font-medium">
                        {item.duration}min
                      </div>
                    </div>
                  </div>
                );
              })
            );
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
        className="fixed w-96 bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-slate-200/60 transition-all duration-300 z-[99999] transform opacity-100 scale-100 pointer-events-auto"
        style={{
          left: leftPosition,
          top: `${topPosition}px`,
          maxHeight: `${Math.max(200, screenHeight - topPosition - 32)}px`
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
        <div className="p-6 space-y-5 overflow-y-auto max-h-full">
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
                      e.stopPropagation();
                      setEditMode({ itemId: item.id.toString(), dayId: popoverData.dayId });
                      setEditFormData({...item});
                    }}
                    className="group flex items-center space-x-2 px-3 py-2 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-lg text-sm font-medium shadow-lg hover:shadow-xl transition-all duration-200 hover:scale-105"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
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
              // Display Mode
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="space-y-3">
                  <div className="flex items-center space-x-2 text-slate-600">
                    <div className="w-5 h-5 bg-gradient-to-br from-blue-100 to-blue-200 rounded-lg flex items-center justify-center">
                      <svg className="w-3 h-3 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <span className="font-medium">{item.duration} minutes</span>
                  </div>
                </div>
                <div className="space-y-3">
                  {item.facilitator && (
                    <div className="flex items-center space-x-2 text-slate-600">
                      <div className="w-5 h-5 bg-gradient-to-br from-purple-100 to-purple-200 rounded-lg flex items-center justify-center">
                        <svg className="w-3 h-3 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                        </svg>
                      </div>
                      <span className="font-medium truncate">{item.facilitator}</span>
                    </div>
                  )}
                </div>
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
              </>
            ) : (
              <>
                {item.objective && (
                  <div className="bg-gradient-to-r from-slate-50 to-blue-50/50 p-4 rounded-xl border border-slate-100">
                    <div className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Learning Objectives</div>
                    <div 
                      className="text-sm text-slate-700 leading-relaxed"
                      dangerouslySetInnerHTML={{
                        __html: item.objective
                          .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                          .replace(/\*(.*?)\*/g, '<em>$1</em>')
                          .replace(/• /g, '• ')
                          .replace(/\n/g, '<br>')
                      }}
                    />
                  </div>
                )}
                
                {item.description && (
                  <div className="bg-gradient-to-r from-slate-50 to-purple-50/50 p-4 rounded-xl border border-slate-100">
                    <div className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Description</div>
                    <div 
                      className="text-sm text-slate-700 leading-relaxed"
                      dangerouslySetInnerHTML={{
                        __html: item.description
                          .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                          .replace(/\*(.*?)\*/g, '<em>$1</em>')
                          .replace(/• /g, '• ')
                          .replace(/\n/g, '<br>')
                      }}
                    />
                  </div>
                )}
              </>
            )}
          </div>
          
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
    );
  })()}
  
  </div>
);
}

