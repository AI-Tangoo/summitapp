import React, { useState, useMemo, useEffect } from "react";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useToast } from "@/hooks/use-toast";
import type { AgendaItem } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { X } from 'lucide-react';
import { calculateEndTime } from "@/lib/time-utils";

interface AgendaBoardProps {
  agendaItems?: AgendaItem[];
  isReadOnly?: boolean;
  onAddSession?: () => void;
  onDownloadPDF?: () => void;
  onDataChange?: () => void;
  selectedVersionId?: number;
  onVersionChange?: (versionId: number) => void;
}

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

export default function AgendaBoard({ 
  agendaItems = [], 
  isReadOnly = false, 
  onAddSession, 
  onDownloadPDF, 
  onDataChange,
  selectedVersionId,
  onVersionChange
}: AgendaBoardProps) {
  const { isMobile } = useIsMobile();
  const [selectedMobileDay, setSelectedMobileDay] = useState<string>('day-1');
  const [fullScreenSession, setFullScreenSession] = useState<AgendaItem | null>(null);

  const agendaByDay = useMemo(() => groupAgendaByDay(agendaItems), [agendaItems]);

  // Mobile Full-Screen Modal
  const FullScreenModal = ({ session, onClose }: { session: AgendaItem; onClose: () => void }) => (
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
              <span className="text-sm font-medium text-gray-600">Time:</span>
              <span className="text-sm text-gray-900">
                {session.startTime} - {calculateEndTime(session.startTime, session.duration)}
              </span>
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
              <div className="text-sm text-gray-700">
                {session.objective.replace(/<[^>]*>/g, '')}
              </div>
            </div>
          </div>
        )}
        
        {session.description && (
          <div>
            <h3 className="font-medium text-gray-900 mb-2">Description</h3>
            <div className="bg-gray-50 rounded-lg p-3">
              <div className="text-sm text-gray-700">
                {session.description.replace(/<[^>]*>/g, '')}
              </div>
            </div>
          </div>
        )}
      </div>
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

  return (
    <div className="flex flex-col h-full bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/40">
      {fullScreenSession && (
        <FullScreenModal 
          session={fullScreenSession} 
          onClose={() => setFullScreenSession(null)} 
        />
      )}
      
      {isMobile && <MobileDaySelector />}
      
      <div className="flex-1 overflow-auto">
        {isMobile ? (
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
        ) : (
          <div className="flex-1 overflow-auto bg-white/60 backdrop-blur-sm">
            <div className="grid shadow-inner relative" style={{ 
              minHeight: `${18 * 80 + 64}px`,
              gridTemplateColumns: `64px repeat(5, 1fr)`
            }}>
              {/* Time Column */}
              <div className="border-r border-slate-200/60 bg-gradient-to-b from-slate-50 to-slate-100/50">
                {Array.from({ length: 18 }, (_, i) => {
                  const hour = 6 + i;
                  const showTimeLabel = hour !== 6;
                  
                  return (
                    <div key={hour} className="h-20 border-b border-slate-100/60 px-2 relative">
                      {showTimeLabel && (
                        <div className="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
                          <div className="text-lg font-semibold text-slate-700 leading-none">
                            {hour}
                          </div>
                        </div>
                      )}
                      <div className="absolute top-0 right-0 w-2 h-px bg-slate-200"></div>
                    </div>
                  );
                })}
              </div>
              
              {/* Day Columns */}
              {['day-1', 'day-2', 'day-3', 'day-4', 'day-5'].map((dayId, index) => (
                <div key={dayId} className="border-r border-slate-200/60 relative bg-gradient-to-b from-white to-slate-50/30">
                  {/* Day Header */}
                  <div className="absolute -top-8 left-0 right-0 text-center">
                    <div className="text-sm font-semibold text-slate-700">
                      Day {index + 1}
                    </div>
                  </div>
                  
                  {/* Time Grid */}
                  {Array.from({ length: 18 }, (_, i) => (
                    <div key={i} className="h-20 border-b border-slate-100/40"></div>
                  ))}
                  
                  {/* Session Blocks */}
                  {agendaByDay[dayId]?.items?.map((item) => {
                    if (!item.startTime) return null;
                    
                    const startHour = parseInt(item.startTime.split(':')[0]);
                    const startMinute = parseInt(item.startTime.split(':')[1]);
                    const startOffsetMinutes = (startHour - 6) * 60 + startMinute;
                    const topPosition = (startOffsetMinutes / 60) * 80;
                    const height = (item.duration / 60) * 80;
                    
                    return (
                      <div
                        key={item.id}
                        className="absolute left-1 right-1 rounded-lg shadow-sm border border-white/50 cursor-pointer hover:shadow-md transition-all duration-200"
                        style={{
                          top: `${topPosition}px`,
                          height: `${Math.max(height, 20)}px`,
                          backgroundColor: getColorFromId(item.color),
                          color: 'white'
                        }}
                        onClick={() => setFullScreenSession(item)}
                      >
                        <div className="p-2 h-full flex flex-col justify-center">
                          <div className="font-medium text-sm leading-tight">
                            {item.title}
                          </div>
                          {height > 40 && (
                            <div className="text-xs opacity-90 mt-1">
                              {item.startTime} - {calculateEndTime(item.startTime, item.duration)}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}