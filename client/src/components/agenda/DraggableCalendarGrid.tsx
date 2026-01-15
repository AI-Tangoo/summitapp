import { useState, useCallback, useMemo } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import type { AgendaItem, SessionColor } from '@shared/schema';
import {
  DndContext,
  DragOverlay,
  useDraggable,
  useDroppable,
  PointerSensor,
  useSensor,
  useSensors,
  DragStartEvent,
  DragEndEvent,
  DragMoveEvent,
} from '@dnd-kit/core';

interface DraggableCalendarGridProps {
  agendaItems: AgendaItem[];
  sessionColors: SessionColor[];
  isReadOnly?: boolean;
  selectedVersionId?: number;
  onItemClick?: (item: AgendaItem, dayId: string, rect: DOMRect) => void;
  isTransitioning?: boolean;
  snapIncrement?: 15 | 30;
  summitView?: 'full' | 'core';
}

interface DayInfo {
  dayId: string;
  title: string;
  startTime: string;
  items: AgendaItem[];
  totalMinutes: number;
}

const PIXELS_PER_HOUR = 160;
const PIXELS_PER_MINUTE = PIXELS_PER_HOUR / 60;
const VIEW_START_MINUTES = 8 * 60;
const MIN_TILE_HEIGHT = 50;
const TOTAL_HOURS = 16;

const DAY_TITLES: Record<string, string> = {
  'day-1': 'Day 1: Jan 19',
  'day-2': 'Day 2: Jan 20',
  'day-3': 'Day 3: Jan 21',
  'day-4': 'Day 4: Jan 22',
  'day-5': 'Day 5: Jan 23'
};

const DAY_START_TIMES: Record<string, string> = {
  'day-1': '16:30',
  'day-2': '08:00',
  'day-3': '09:30',
  'day-4': '09:00',
  'day-5': '09:30'
};

function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + (minutes || 0);
}

function minutesToTime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
}

function snapToIncrement(minutes: number, increment: number): number {
  return Math.round(minutes / increment) * increment;
}

function calculateEndTime(startTime: string, duration: number): string {
  const startMinutes = timeToMinutes(startTime);
  return minutesToTime(startMinutes + duration);
}

interface DraggableSessionTileProps {
  item: AgendaItem;
  topPosition: number;
  height: number;
  gradients: { from: string; to: string };
  isTransitioning?: boolean;
  onClick?: (e: React.MouseEvent) => void;
  isDragDisabled?: boolean;
  columnIndex?: number;
  columnCount?: number;
}

function DraggableSessionTile({
  item,
  topPosition,
  height,
  gradients,
  isTransitioning,
  onClick,
  isDragDisabled,
  columnIndex = 0,
  columnCount = 1
}: DraggableSessionTileProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `session-${item.id}`,
    data: { item },
    disabled: isDragDisabled
  });

  const sessionTitle = (item.title || '').toLowerCase();
  const isBreakSession = sessionTitle.includes('break') || sessionTitle.includes('coffee') || sessionTitle.includes('lunch') || sessionTitle.includes('dinner') || sessionTitle.includes('networking') || sessionTitle.includes('refreshment');

  // Calculate horizontal positioning for overlapping sessions
  const tileWidthPercent = columnCount > 1 ? `calc(100% / ${columnCount} - 2px)` : 'calc(100% - 4px)';
  const leftPositionPercent = columnCount > 1 ? `calc((100% / ${columnCount}) * ${columnIndex} + 2px)` : '2px';

  const style: React.CSSProperties = {
    position: 'absolute',
    top: `${topPosition}px`,
    left: leftPositionPercent,
    width: tileWidthPercent,
    height: `${height}px`,
    minHeight: '1px',
    boxSizing: 'border-box',
    zIndex: isDragging ? 9999 : 10,
    transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0) scale(0.98)` : undefined,
    cursor: isDragDisabled ? 'pointer' : 'grab',
    transition: isDragging ? 'none' : 'transform 150ms ease-out',
    willChange: isDragging ? 'transform' : 'auto'
  };

  const duration = item.duration;
  const is15MinSession = duration === 15;

  return (
    <div
      ref={setNodeRef}
      className={`rounded-xl group cursor-pointer hover:shadow-2xl hover:-translate-y-0.5 session-card ${isBreakSession ? 'session-card--break' : ''} ${isDragging ? 'shadow-2xl ring-2 ring-blue-400' : ''}`}
      style={style}
      onClick={onClick}
      {...attributes}
      {...listeners}
      data-testid={`session-tile-${item.id}`}
    >
      <div className="agenda-calendar-tile h-full w-full overflow-hidden" style={{ boxSizing: 'border-box' }}>
        {is15MinSession ? (
          <div 
            className="w-full h-full flex items-center"
            title={item.title}
            style={{ padding: '4px 8px', boxSizing: 'border-box' }}
          >
            <div 
              className="text-white font-semibold text-xs leading-tight truncate"
              style={{
                fontFamily: 'Inter, -apple-system, system-ui, sans-serif',
                textShadow: '0 1px 2px rgba(0, 0, 0, 0.3)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}
            >
              {item.title}
            </div>
          </div>
        ) : duration >= 16 && duration <= 44 ? (
          <div 
            className="w-full h-full flex flex-col justify-start items-start"
            style={{ padding: '8px 8px 6px 10px', boxSizing: 'border-box' }}
          >
            <div 
              className="text-white font-semibold text-xs leading-snug break-words text-left"
              style={{
                fontFamily: 'Inter, -apple-system, system-ui, sans-serif',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                display: '-webkit-box',
                WebkitLineClamp: Math.max(1, Math.floor((height - 16) / 16)),
                WebkitBoxOrient: 'vertical',
                textShadow: '0 1px 2px rgba(0, 0, 0, 0.3)'
              }}
              title={item.title}
            >
              {item.title}
            </div>
          </div>
        ) : (
          <div 
            className="w-full h-full flex flex-col justify-start items-start"
            style={{ padding: '8px 8px 6px 10px', boxSizing: 'border-box' }}
          >
            <div 
              className="text-white font-bold text-xs leading-snug break-words text-left mb-2"
              style={{
                fontFamily: 'Inter, -apple-system, system-ui, sans-serif',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                textShadow: '0 1px 2px rgba(0, 0, 0, 0.3)'
              }}
              title={item.title}
            >
              {item.title}
            </div>
            {item.startTime && (
              <div className="text-[10px] font-medium" style={{ color: '#E0D0FF' }}>
                {item.startTime} - {calculateEndTime(item.startTime, duration)}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

interface DroppableTimeSlotProps {
  dayId: string;
  hour: number;
  isOver: boolean;
  previewTime?: string;
}

function DroppableTimeSlot({ dayId, hour, isOver, previewTime }: DroppableTimeSlotProps) {
  const slotId = `slot-${dayId}-${hour}`;
  const { setNodeRef, isOver: isOverThisSlot } = useDroppable({
    id: slotId,
    data: { dayId, hour }
  });

  return (
    <div
      ref={setNodeRef}
      className={`h-40 border-b border-white/5 transition-colors duration-150 ${
        isOverThisSlot ? 'bg-purple-500/20' : ''
      }`}
      data-testid={`time-slot-${dayId}-${hour}`}
    >
      {isOverThisSlot && previewTime && (
        <div className="absolute top-0 left-2 text-xs font-medium px-1 rounded" style={{ color: '#E0D0FF', backgroundColor: 'rgba(110, 0, 255, 0.3)' }}>
          {previewTime}
        </div>
      )}
    </div>
  );
}

export default function DraggableCalendarGrid({
  agendaItems,
  sessionColors,
  isReadOnly = false,
  selectedVersionId,
  onItemClick,
  isTransitioning = false,
  snapIncrement = 15,
  summitView = 'full'
}: DraggableCalendarGridProps) {
  const { canEditContent } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [activeDragItem, setActiveDragItem] = useState<AgendaItem | null>(null);
  const [dragPreviewTime, setDragPreviewTime] = useState<string | null>(null);
  const [dragPreviewDay, setDragPreviewDay] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  );

  const updateTimeMutation = useMutation({
    mutationFn: async ({ id, startTime, endTime, dayId }: { id: number; startTime: string; endTime: string; dayId?: string }) => {
      return await apiRequest(`/api/agenda/${id}/time`, {
        method: 'PATCH',
        body: JSON.stringify({ startTime, endTime, dayId })
      });
    },
    onMutate: async ({ id, startTime, endTime, dayId }) => {
      await queryClient.cancelQueries({ queryKey: ['/api/agenda'] });
      const currentAgenda = queryClient.getQueryData<AgendaItem[]>(['/api/agenda']);
      const previousAgenda = currentAgenda ? structuredClone(currentAgenda) : undefined;
      
      queryClient.setQueryData<AgendaItem[]>(['/api/agenda'], (old) => {
        if (!old) return old;
        return old.map(item => {
          if (item.id === id) {
            return {
              ...item,
              startTime,
              endTime,
              dayId: dayId || item.dayId
            };
          }
          return item;
        });
      });

      return { previousAgenda };
    },
    onSuccess: (_data, variables) => {
      toast({
        title: `Moved to ${variables.startTime}`,
        duration: 2000,
      });
    },
    onError: (error, _variables, context) => {
      console.error('Failed to update session time:', error);
      if (context?.previousAgenda) {
        queryClient.setQueryData(['/api/agenda'], context.previousAgenda);
      }
      toast({
        title: "Failed to move session",
        description: "Could not update the session time. Please try again.",
        variant: "destructive",
      });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/agenda'] });
    }
  });

  const agendaByDay = useMemo(() => {
    if (!agendaItems) return {};
    
    const grouped: Record<string, DayInfo> = {};
    
    agendaItems.forEach((item) => {
      if (!grouped[item.dayId]) {
        grouped[item.dayId] = {
          dayId: item.dayId,
          title: DAY_TITLES[item.dayId] || item.dayId,
          startTime: DAY_START_TIMES[item.dayId] || '09:00',
          items: [],
          totalMinutes: 0
        };
      }
      grouped[item.dayId].items.push(item);
      grouped[item.dayId].totalMinutes += item.duration;
    });

    Object.values(grouped).forEach(day => {
      day.items.sort((a, b) => {
        const aTime = a.startTime ? timeToMinutes(a.startTime) : 0;
        const bTime = b.startTime ? timeToMinutes(b.startTime) : 0;
        return aTime - bTime;
      });
    });

    return grouped;
  }, [agendaItems]);

  const filteredDays = useMemo(() => {
    const allDayKeys = ['day-1', 'day-2', 'day-3', 'day-4', 'day-5'];
    const dayKeys = summitView === 'core' 
      ? ['day-2', 'day-3', 'day-4'] 
      : allDayKeys;
    return dayKeys.map(dayId => {
      const dayData = agendaByDay[dayId];
      if (dayData) {
        return dayData;
      }
      return {
        dayId,
        title: DAY_TITLES[dayId],
        startTime: DAY_START_TIMES[dayId],
        items: [],
        totalMinutes: 0
      };
    });
  }, [agendaByDay, summitView]);

  const getItemGradients = useCallback((color: string = 'blue') => {
    const sessionColor = sessionColors.find(c => c.id === color);
    return sessionColor ? {
      from: sessionColor.primaryColor,
      to: sessionColor.secondaryColor
    } : {
      from: '#3B82F6',
      to: '#1D4ED8'
    };
  }, [sessionColors]);

  const calculateSessionPosition = useCallback((item: AgendaItem, dayStartTime: string, index: number, allItems: AgendaItem[]) => {
    let startTimeMinutes: number;
    
    if (item.startTime) {
      startTimeMinutes = timeToMinutes(item.startTime);
    } else {
      startTimeMinutes = timeToMinutes(dayStartTime);
      for (let i = 0; i < index; i++) {
        startTimeMinutes += allItems[i].duration;
      }
    }

    const minutesFromViewStart = Math.max(0, startTimeMinutes - VIEW_START_MINUTES);
    const topPosition = minutesFromViewStart * PIXELS_PER_MINUTE;
    // Correct
    // Ensure we have a valid number using 'item.duration'
    const safeCalculatedHeight = (item.duration * PIXELS_PER_MINUTE) || 0;

    // Use the calculated height, but ensure it's at least 1px
    const finalHeight = Math.max(1, safeCalculatedHeight);

    return { topPosition, height: finalHeight, startTimeMinutes };
  }, []);

  const handleDragStart = useCallback((event: DragStartEvent) => {
    const { active } = event;
    const item = active.data.current?.item as AgendaItem;
    if (item) {
      setActiveDragItem(item);
    }
  }, []);

  const handleDragMove = useCallback((event: DragMoveEvent) => {
    const { over, delta, active } = event;

    if (over && activeDragItem) {
      const overData = over.data.current;
      if (overData?.dayId && typeof overData?.hour === 'number') {
        // Get the current mouse Y position relative to the dragged item
        // This gives us the cumulative movement from start
        const totalPixelsMoved = delta.y;

        // Convert the original start time to minutes
        const originalStartMinutes = timeToMinutes(activeDragItem.startTime || '09:00');

        // Calculate how many minutes we've moved based on pixels
        const minutesDelta = Math.round(totalPixelsMoved / PIXELS_PER_MINUTE);

        // New position = original position + movement
        const newMinutes = originalStartMinutes + minutesDelta;

        const snappedMinutes = snapToIncrement(newMinutes, snapIncrement);
        const clampedMinutes = Math.max(8 * 60, Math.min(23 * 60, snappedMinutes));

        setDragPreviewTime(minutesToTime(clampedMinutes));
        setDragPreviewDay(overData.dayId);
      }
    }
  }, [activeDragItem, snapIncrement]);

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over, delta } = event;

    // 1. Reset visual state
    setActiveDragItem(null);
    setDragPreviewTime(null);
    setDragPreviewDay(null);

    // 2. Safety checks
    if (!over || isReadOnly || !canEditContent) return;

    // Make sure we have the item data
    const item = active.data.current?.item as AgendaItem;
    const overData = over.data.current;

    // If we dropped it nowhere, or on a non-day element, stop.
    if (!item || !overData?.dayId) return;

    // ---------------------------------------------------------
    // THE FIX: "Delta" Calculation (Relative Movement)
    // ---------------------------------------------------------

    // 1. Get the item's ORIGINAL starting time in minutes (e.g., 9:00 = 540 mins)
    const originalStartMinutes = timeToMinutes(item.startTime || '09:00');

    // 2. Calculate how many minutes dragging 'delta.y' pixels equals
    // Example: If I moved down 80px, and 80px is 1 hour, I moved +60 minutes.
    // This ignores headers and scrolling completely.
    const minutesMoved = delta.y / PIXELS_PER_MINUTE;

    // 3. Add the change to the original time
    const newRawMinutes = originalStartMinutes + minutesMoved;

    // 4. Snap to grid (15 minutes)
    const snappedMinutes = snapToIncrement(newRawMinutes, snapIncrement);

    // 5. Clamp (Don't let it go past the view limits, e.g. 6:00 AM - 11:00 PM)
    // Adjust VIEW_START_MINUTES (e.g. 360 for 6:00 AM) as needed.
    const clampedMinutes = Math.max(VIEW_START_MINUTES, Math.min(23 * 60 - item.duration, snappedMinutes));

    const newStartTime = minutesToTime(clampedMinutes);
    const newEndTime = minutesToTime(clampedMinutes + item.duration);

    // Handle changing days
    const newDayId = overData.dayId !== item.dayId ? overData.dayId : undefined;

    // ---------------------------------------------------------

    // 6. Save Changes
    if (newStartTime !== item.startTime || newDayId) {
      updateTimeMutation.mutate({
        id: item.id,
        startTime: newStartTime,
        endTime: newEndTime,
        dayId: newDayId
      });
    }
  }, [isReadOnly, canEditContent, snapIncrement, updateTimeMutation]);
  const handleDragCancel = useCallback(() => {
    setActiveDragItem(null);
    setDragPreviewTime(null);
    setDragPreviewDay(null);
  }, []);

  return (
    <DndContext
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragMove={handleDragMove}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <div className="flex-1 overflow-auto bg-transparent">
        <div 
          className="grid relative" 
          style={{ 
            minHeight: `${TOTAL_HOURS * PIXELS_PER_HOUR + 64}px`,
            gridTemplateColumns: `64px ${Array(filteredDays.length).fill('1fr').join(' ')}`
          }}
        >
          <div className="border-r border-white/5 bg-transparent">
            {Array.from({ length: TOTAL_HOURS }, (_, i) => {
              const hour = 8 + i;
              const showTimeLabel = hour !== 8;
              
              return (
                <div key={hour} className="h-40 border-b border-white/5 px-2 relative">
                  {showTimeLabel && (
                    <div className="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
                      <div className="text-lg font-semibold leading-none" style={{ color: '#E0D0FF' }}>
                        {hour}
                      </div>
                    </div>
                  )}
                  <div className="absolute top-0 right-0 w-2 h-px bg-white/10"></div>
                </div>
              );
            })}
          </div>

          {filteredDays.map((dayInfo) => (
            <div 
              key={dayInfo.dayId} 
              className="border-r border-white/5 relative bg-transparent overflow-visible p-0"
              style={{ padding: 0 }}
              data-day-column={dayInfo.dayId}
              data-testid={`day-column-${dayInfo.dayId}`}
            >
              {Array.from({ length: TOTAL_HOURS }, (_, i) => (
                <DroppableTimeSlot
                  key={`${dayInfo.dayId}-${8 + i}`}
                  dayId={dayInfo.dayId}
                  hour={8 + i}
                  isOver={dragPreviewDay === dayInfo.dayId}
                  previewTime={dragPreviewDay === dayInfo.dayId ? dragPreviewTime || undefined : undefined}
                />
              ))}

              {/* Overlap detection and positioning logic */}
              {(() => {
                // Step 1: Calculate timing for each session
                const sessionTimes = dayInfo.items?.map((item, index) => {
                  const { topPosition, height, startTimeMinutes } = calculateSessionPosition(
                    item,
                    dayInfo.startTime,
                    index,
                    dayInfo.items
                  );
                  return {
                    ...item,
                    index,
                    topPosition,
                    height,
                    startTimeMinutes,
                    endTimeMinutes: startTimeMinutes + item.duration
                  };
                }) || [];

                // Step 2: Create overlap groups
                const overlapGroups: typeof sessionTimes[] = [];
                sessionTimes.forEach((session) => {
                  let targetGroup = overlapGroups.find(group =>
                    group.some((existingSession) =>
                      !(session.endTimeMinutes <= existingSession.startTimeMinutes || 
                        session.startTimeMinutes >= existingSession.endTimeMinutes)
                    )
                  );
                  if (targetGroup) {
                    targetGroup.push(session);
                  } else {
                    overlapGroups.push([session]);
                  }
                });

                // Step 3: Calculate column assignments and render
                return overlapGroups.flatMap((group) => {
                  group.sort((a, b) => a.startTimeMinutes - b.startTimeMinutes);
                  
                  // Calculate max concurrent sessions at any point in this group
                  // This matches the static grid's calculation exactly
                  const maxConcurrent = group.reduce((max, session) => {
                    const concurrent = group.filter((other) =>
                      other.startTimeMinutes < session.endTimeMinutes && 
                      other.endTimeMinutes > session.startTimeMinutes
                    ).length;
                    return Math.max(max, concurrent);
                  }, 1);

                  const columnAssignments: number[] = [];
                  group.forEach((session, idx) => {
                    let column = 0;
                    for (let col = 0; col < maxConcurrent; col++) {
                      const conflictExists = group.slice(0, idx).some((prev, prevIdx) => {
                        return columnAssignments[prevIdx] === col &&
                          !(session.startTimeMinutes >= prev.endTimeMinutes || 
                            session.endTimeMinutes <= prev.startTimeMinutes);
                      });
                      if (!conflictExists) {
                        column = col;
                        break;
                      }
                    }
                    columnAssignments[idx] = column;
                  });

                  return group.map((session, groupIdx) => (
                    <DraggableSessionTile
                      key={session.id}
                      item={session}
                      topPosition={session.topPosition}
                      height={session.height}
                      gradients={getItemGradients(session.color || 'blue')}
                      isTransitioning={isTransitioning}
                      isDragDisabled={isReadOnly || !canEditContent}
                      columnIndex={columnAssignments[groupIdx]}
                      columnCount={maxConcurrent}
                      onClick={(e) => {
                        if (onItemClick) {
                          const rect = e.currentTarget.getBoundingClientRect();
                          onItemClick(session, dayInfo.dayId, rect);
                        }
                      }}
                    />
                  ));
                });
              })()}
            </div>
          ))}
        </div>
      </div>

      <DragOverlay dropAnimation={null}>
        {activeDragItem && (
          <div
            className="rounded-xl border border-white/30 shadow-2xl backdrop-blur-sm"
            style={{
              width: '200px',
              height: `${Math.max(MIN_TILE_HEIGHT, activeDragItem.duration * PIXELS_PER_MINUTE)}px`,
              background: `linear-gradient(135deg, ${getItemGradients(activeDragItem.color || 'blue').from} 0%, ${getItemGradients(activeDragItem.color || 'blue').to} 100%)`,
              opacity: 0.85,
              cursor: 'grabbing'
            }}
          >
            <div className="h-full w-full flex flex-col justify-start items-start p-2">
              <div 
                className="text-white font-bold text-xs leading-snug"
                style={{
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  textShadow: '0 1px 2px rgba(0, 0, 0, 0.3)'
                }}
              >
                {activeDragItem.title}
              </div>
              {dragPreviewTime && (
                <div className="text-white/90 text-[10px] font-medium mt-1">
                  {dragPreviewTime} - {calculateEndTime(dragPreviewTime, activeDragItem.duration)}
                </div>
              )}
            </div>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
