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

interface AgendaBoardProps {
  agendaItems?: AgendaItem[];
  isReadOnly?: boolean;
  onAddSession?: () => void;
  onDownloadPDF?: () => void;
  onDataChange?: () => void;
  selectedVersionId?: number;
  onVersionChange?: (versionId: number) => void;
}

// Color management  
const colorMap = {
  red: '#ef4444',
  blue: '#3b82f6', 
  green: '#10b981',
  yellow: '#f59e0b',
  purple: '#8b5cf6',
  orange: '#f97316',
  pink: '#ec4899',
  indigo: '#6366f1',
  teal: '#14b8a6',
  gray: '#6b7280'
};

function getColorFromId(colorId: string): string {
  return colorMap[colorId.toLowerCase() as keyof typeof colorMap] || '#6b7280';
}

// Overall Suggestion Dialog Component
function OverallSuggestionDialog() {
  const [suggestion, setSuggestion] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const { toast } = useToast();
  const { user, canMakeSuggestions } = useAuth();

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
          <div>
            <label className="text-sm font-medium text-gray-700 mb-2 block">
              Your suggestion for improving the overall agenda:
            </label>
            <Textarea
              placeholder="Share your thoughts on timing, flow, missing sessions, or overall structure..."
              value={suggestion}
              onChange={(e) => setSuggestion(e.target.value)}
              className="min-h-[120px]"
            />
          </div>
          <div className="flex justify-end space-x-3">
            <Button variant="outline" onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleSubmit}
              disabled={!suggestion.trim() || submitSuggestionMutation.isPending}
              className="bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-700 hover:via-indigo-700 hover:to-blue-800"
            >
              <Send className="w-4 h-4 mr-2" />
              {submitSuggestionMutation.isPending ? 'Submitting...' : 'Submit Suggestion'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Group agenda items by day
function groupAgendaByDay(items: AgendaItem[]) {
  const groupedItems: Record<string, { label: string; items: AgendaItem[] }> = {
    'day-1': { label: 'Day 1', items: [] },
    'day-2': { label: 'Day 2', items: [] },
    'day-3': { label: 'Day 3', items: [] },
    'day-4': { label: 'Day 4', items: [] },
    'day-5': { label: 'Day 5', items: [] },
  };

  items.forEach(item => {
    const dayKey = item.dayId || item.day || 'day-1';
    if (groupedItems[dayKey]) {
      groupedItems[dayKey].items.push(item);
    }
  });

  // Sort items within each day by position
  Object.keys(groupedItems).forEach(dayId => {
    groupedItems[dayId].items.sort((a, b) => a.position - b.position);
  });

  return groupedItems;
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
  const { isMobile, isIOS } = useIsMobile();
  const { toast } = useToast();
  const [selectedMobileDay, setSelectedMobileDay] = useState<string>('day-1');
  const [fullScreenSession, setFullScreenSession] = useState<AgendaItem | null>(null);
  const [summitView, setSummitView] = useState<'full' | 'core'>('full');
  const queryClient = useQueryClient();

  const agendaByDay = useMemo(() => groupAgendaByDay(agendaItems), [agendaItems]);

  // Get available session colors
  const { data: sessionColors = [] } = useQuery<SessionColor[]>({
    queryKey: ['/api/session-colors/active'],
  });

  // Calculate day info with proper timing
  const filteredDays = useMemo(() => {
    const dayIds = summitView === 'core' ? ['day-2', 'day-3', 'day-4'] : ['day-1', 'day-2', 'day-3', 'day-4', 'day-5'];
    
    return dayIds.map((dayId, index) => {
      const dayData = agendaByDay[dayId] || { label: `Day ${index + 1}`, items: [] };
      const totalMinutes = dayData.items.reduce((sum, item) => sum + item.duration, 0);
      
      return {
        dayId,
        title: summitView === 'core' ? 
          `Day ${index + 1}: Sep ${10 + index}` : 
          `Day ${index + 1}: Sep ${9 + index}`,
        items: dayData.items,
        totalMinutes,
        startTime: '07:30' // Default start time
      };
    });
  }, [agendaByDay, summitView]);

  // Full-Screen Session Modal for Mobile
  const FullScreenSessionModal = ({ session, onClose }: { session: AgendaItem; onClose: () => void }) => (
    <div className="fixed inset-0 z-50 bg-white flex flex-col">
      <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 text-white p-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold truncate mr-4">{session.title}</h2>  
        <button onClick={onClose} className="p-2 hover:bg-white/20 rounded-lg">
          <X className="w-5 h-5" />
        </button>
      </div>
      
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <div className="bg-gray-50 rounded-lg p-3 space-y-2">
          <div className="flex justify-between">
            <span className="text-sm font-medium text-gray-600">Duration:</span>
            <span className="text-sm text-gray-900">{session.duration} minutes</span>
          </div>
          {session.startTime && (
            <div className="flex justify-between">
              <span className="text-sm font-medium text-gray-600">Start Time:</span>
              <span className="text-sm text-gray-900">{session.startTime}</span>
            </div>
          )}
          {session.facilitator && (
            <div className="flex justify-between">
              <span className="text-sm font-medium text-gray-600">Facilitator:</span>
              <span className="text-sm text-gray-900">{session.facilitator}</span>
            </div>
          )}
        </div>
        
        {session.objective && (
          <div>
            <h3 className="font-medium text-gray-900 mb-2">Objective</h3>
            <div className="bg-gray-50 rounded-lg p-3">
              <div className="text-sm text-gray-700" dangerouslySetInnerHTML={{ 
                __html: renderRichText(session.objective) 
              }} />
            </div>
          </div>
        )}
        
        {session.description && (
          <div>
            <h3 className="font-medium text-gray-900 mb-2">Description</h3>
            <div className="bg-gray-50 rounded-lg p-3">
              <div className="text-sm text-gray-700" dangerouslySetInnerHTML={{ 
                __html: renderRichText(session.description) 
              }} />
            </div>
          </div>
        )}
      </div>
      
      {/* Action buttons */}
      {canEditContent && (
        <div className="border-t border-gray-200 p-4">
          <Button 
            onClick={() => {
              // Implement edit functionality
              onClose();
            }}
            className="w-full bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-700 hover:via-indigo-700 hover:to-blue-800 text-white shadow-lg hover:shadow-xl transition-all duration-300"
          >
            <Edit3 className="w-4 h-4 mr-2" />
            Edit Session
          </Button>
        </div>
      )}
    </div>
  );

  // Mobile Day Selector
  const MobileDaySelector = () => (
    <div className="bg-white border-b border-gray-200 px-4 py-3">
      <div className="flex overflow-x-auto space-x-2 pb-2">
        {Object.keys(agendaByDay).map((dayId) => {
          const dayData = agendaByDay[dayId];
          return (
            <button
              key={dayId}
              onClick={() => setSelectedMobileDay(dayId)}
              className={`flex-shrink-0 px-4 py-2 rounded-lg font-medium transition-all duration-300 ${
                selectedMobileDay === dayId
                  ? "bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 text-white shadow-lg"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              {dayData.label}
            </button>
          );
        })}
      </div>
    </div>
  );

  // Mobile View
  const MobileView = () => (
    <div className="flex-1 overflow-auto">
      <div className="p-4 space-y-3">
        {agendaByDay[selectedMobileDay]?.items?.map((item: AgendaItem) => (
          <div
            key={item.id}
            onClick={() => setFullScreenSession(item)}
            className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm hover:shadow-md transition-all duration-200"
          >
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-medium text-gray-900 text-base leading-tight">{item.title}</h3>
              <div className="text-sm text-gray-500 font-medium">{item.duration}min</div>
            </div>
            
            {item.startTime && (
              <div className="text-sm text-blue-600 font-medium mb-2">
                {item.startTime} - {calculateEndTime(item.startTime, item.duration)}
              </div>
            )}
            
            {item.facilitator && (
              <div className="text-sm text-gray-600 mb-2">
                <span className="font-medium">Facilitator:</span> {item.facilitator}
              </div>
            )}
            
            {item.objective && (
              <div className="text-sm text-gray-700 line-clamp-2">
                {item.objective.replace(/<[^>]*>/g, '')}
              </div>
            )}
            
            <div className="flex items-center justify-between mt-3">
              <div 
                className="px-2 py-1 rounded text-xs font-medium text-white"
                style={{ backgroundColor: getColorFromId(item.color) }}
              >
                {item.color}
              </div>
              <div className="text-xs text-gray-400">Tap for details</div>
            </div>
          </div>
        )) || <div className="text-center text-gray-500 py-8">No sessions for this day</div>}
      </div>
    </div>
  );

  // Desktop Calendar Grid - Complete Original Implementation
  const DesktopCalendar = () => (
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
          <div key={dayInfo.dayId} className="border-r border-slate-200/60 relative bg-gradient-to-b from-white to-slate-50/30 overflow-visible">
            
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
                if (freshItem.startTime && freshItem.startTime !== '') {
                  // Force fresh time conversion - handle both string and number formats
                  if (typeof freshItem.startTime === 'string') {
                    const [hours, minutes] = freshItem.startTime.split(':').map(Number);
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
                
                group.forEach((session: any) => {
                  // Find the first available column
                  let column = 0;
                  while (columnAssignments.some(existingColumn => existingColumn === column)) {
                    column++;
                  }
                  columnAssignments.push(column);
                  session.column = column;
                });

                // Step 4: Render each session
                return group.map((session: any) => {
                  const topOffset = (session.startTime - viewStartMinutes) * pixelsPerMinute;
                  const sessionHeight = Math.max(session.duration * pixelsPerMinute, minTileHeight);
                  
                  // Width and left positioning for collision handling
                  const tileWidth = `calc((100% - 8px) / ${maxConcurrent})`;
                  const leftOffset = `calc(4px + (100% - 8px) * ${session.column} / ${maxConcurrent})`;

                  // Dynamic content display based on height
                  const showTime = sessionHeight >= 45; // Show time for sessions >= 45px height
                  const showTitle = sessionHeight >= 15; // Always show title if there's room
                  
                  // Get start and end time strings
                  const startTimeStr = minutesToTime(session.startTime);
                  const endTimeStr = minutesToTime(session.endTime);
                  const duration = session.duration;

                  return (
                    <div
                      key={`${session.id}-${session.index}`}
                      className="absolute rounded-lg shadow-sm border border-white/20 cursor-pointer hover:shadow-lg hover:border-white/40 transition-all duration-200 overflow-hidden"
                      style={{
                        top: `${topOffset}px`,
                        height: `${sessionHeight}px`,
                        width: tileWidth,
                        left: leftOffset,
                        backgroundColor: getColorFromId(session.color),
                        color: 'white',
                        zIndex: 10
                      }}
                      onClick={() => setFullScreenSession(session)}
                    >
                      {/* IMPORTANT: Apply different content strategies based on tile height */}
                      <div className="h-full p-2 flex flex-col justify-center">
                        {(() => {
                          const finalHeight = sessionHeight;
                          
                          // For very small tiles (< 30px): Show only duration
                          if (finalHeight < 30) {
                            return (
                              <div className="text-white font-medium text-[10px] leading-tight text-center">
                                {duration}min
                              </div>
                            );
                          }
                          
                          // For small tiles (30-45px): Show title only, no time
                          if (finalHeight < 45) {
                            return (
                              <div 
                                className="text-white font-semibold text-xs leading-tight break-words text-center"
                                style={{
                                  fontFamily: 'Inter, -apple-system, system-ui, sans-serif',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  display: '-webkit-box',
                                  WebkitLineClamp: Math.max(1, Math.floor(finalHeight / 16)),
                                  WebkitBoxOrient: 'vertical',
                                  boxSizing: 'border-box',
                                  textShadow: '0 1px 2px rgba(0, 0, 0, 0.3)'
                                }}
                                title={session.title}
                              >
                                {session.title}
                              </div>
                            );
                          }
                          
                          // For medium to large tiles (45px+): Show title + time
                          if (finalHeight >= 45) {
                            return (
                              <div className="flex flex-col h-full justify-center space-y-1">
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
  );

  return (
    <div key="agenda-board-permanent" className="bg-gradient-to-br from-slate-50 to-blue-50/30 h-full flex flex-col">
      {/* Full-screen session modal */}
      {fullScreenSession && (
        <FullScreenSessionModal 
          session={fullScreenSession} 
          onClose={() => setFullScreenSession(null)} 
        />
      )}
      
      {/* Mobile day selector */}
      {isMobile && <MobileDaySelector />}
      
      {/* Unified Sticky Header Container */}
      <div className="sticky z-40 bg-white" style={{ top: 'var(--header-height, 0px)' }}>
        {/* Premium Executive Header */}
        <div className={`bg-white/80 backdrop-blur-sm ${isMobile ? 'px-4 py-4' : 'px-8 py-6'} flex-shrink-0`}>
          <div className="flex items-center justify-between">
          <div className="flex items-center space-x-6">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-xl flex items-center justify-center shadow-lg">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 002 2z" />
                </svg>
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Tangoo Sync Summit 2025</h1>
                <p className="text-sm text-slate-600 mt-0.5">Strategic Planning Calendar</p>
              </div>
            </div>
            
            {/* Premium View Selector - Hidden on Mobile */}
            {!isMobile && (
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
            )}
            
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
      
      {/* Mobile vs Desktop Calendar Grid */}
      {isMobile ? <MobileView /> : <DesktopCalendar />}
    </div>
  );
});

export default AgendaBoard;