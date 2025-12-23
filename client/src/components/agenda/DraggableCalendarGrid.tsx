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
const VIEW_START_MINUTES = 6 * 60;
const MIN_TILE_HEIGHT = 50;
const TOTAL_HOURS = 18;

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
}

function DraggableSessionTile({
  item,
  topPosition,
  height,
  gradients,
  isTransitioning,
  onClick,
  isDragDisabled
}: DraggableSessionTileProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `session-${item.id}`,
    data: { item },
    disabled: isDragDisabled
  });

  // Get the accent color from the gradient (use the 'from' color as accent)
  const accentColor = gradients.from;

  const style: React.CSSProperties = {
    position: 'absolute',
    top: `${topPosition}px`,
    left: '4px',
    right: '4px',
    height: `${height}px`,
    minHeight: `${MIN_TILE_HEIGHT}px`,
    boxSizing: 'border-box',
    zIndex: isDragging ? 9999 : 10,
    transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0) scale(0.98)` : undefined,
    cursor: isDragDisabled ? 'pointer' : 'grab',
    transition: isDragging ? 'none' : 'transform 150ms ease-out, box-shadow 150ms ease-out',
    background: `linear-gradient(135deg, ${gradients.from} 0%, ${gradients.to} 100%)`,
    willChange: isDragging ? 'transform' : 'auto',
    borderLeft: `4px solid ${accentColor}`,
    borderBottom: '2px solid rgba(255, 255, 255, 0.3)',
    borderRadius: '6px',
    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.12), 0 1px 2px rgba(0, 0, 0, 0.08)'
  };

  const duration = item.duration;
  const is15MinSession = duration === 15;

  return (
    <div
      ref={setNodeRef}
      className={`group cursor-pointer border-t border-r border-white/20 hover:shadow-xl hover:-translate-y-0.5 backdrop-blur-sm ${isDragging ? 'shadow-2xl ring-2 ring-blue-400' : ''}`}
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
              <div className="text-white/90 text-[10px] font-medium">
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
      className={`h-40 border-b border-slate-100/40 transition-colors duration-150 ${
        isOverThisSlot ? 'bg-blue-100/50' : ''
      }`}
      data-testid={`time-slot-${dayId}-${hour}`}
    >
      {isOverThisSlot && previewTime && (
        <div className="absolute top-0 left-2 text-xs text-blue-600 font-medium bg-blue-50 px-1 rounded">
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
  snapIncrement = 15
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
    const dayKeys = ['day-1', 'day-2', 'day-3', 'day-4', 'day-5'];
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
  }, [agendaByDay]);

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
    const calculatedHeight = (item.duration * PIXELS_PER_MINUTE);
    const finalHeight = Math.max(MIN_TILE_HEIGHT, calculatedHeight);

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
        const originalStartMinutes = timeToMinutes(activeDragItem.startTime);

        // Calculate how many minutes we've moved based on pixels
        const minutesDelta = Math.round(totalPixelsMoved / PIXELS_PER_MINUTE);

        // New position = original position + movement
        const newMinutes = originalStartMinutes + minutesDelta;

        const snappedMinutes = snapToIncrement(newMinutes, snapIncrement);
        const clampedMinutes = Math.max(6 * 60, Math.min(23 * 60, snappedMinutes));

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
    const originalStartMinutes = timeToMinutes(item.startTime);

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
      <div className="flex-1 overflow-auto bg-white/60 backdrop-blur-sm">
        <div 
          className="grid shadow-inner relative" 
          style={{ 
            minHeight: `${TOTAL_HOURS * PIXELS_PER_HOUR + 64}px`,
            gridTemplateColumns: `64px ${Array(filteredDays.length).fill('1fr').join(' ')}`
          }}
        >
          <div className="border-r border-slate-200/60 bg-gradient-to-b from-slate-50 to-slate-100/50">
            {Array.from({ length: TOTAL_HOURS }, (_, i) => {
              const hour = 6 + i;
              const showTimeLabel = hour !== 6;
              
              return (
                <div key={hour} className="h-40 border-b border-slate-100/60 px-2 relative">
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

          {filteredDays.map((dayInfo) => (
            <div 
              key={dayInfo.dayId} 
              className="border-r border-slate-200/60 relative bg-gradient-to-b from-white to-slate-50/30 overflow-visible p-0"
              style={{ padding: 0 }}
              data-day-column={dayInfo.dayId}
              data-testid={`day-column-${dayInfo.dayId}`}
            >
              {Array.from({ length: TOTAL_HOURS }, (_, i) => (
                <DroppableTimeSlot
                  key={`${dayInfo.dayId}-${i}`}
                  dayId={dayInfo.dayId}
                  hour={i}
                  isOver={dragPreviewDay === dayInfo.dayId}
                  previewTime={dragPreviewDay === dayInfo.dayId ? dragPreviewTime || undefined : undefined}
                />
              ))}

              {dayInfo.items?.map((item, index) => {
                const { topPosition, height } = calculateSessionPosition(
                  item, 
                  dayInfo.startTime, 
                  index, 
                  dayInfo.items
                );
                
                return (
                  <DraggableSessionTile
                    key={item.id}
                    item={item}
                    topPosition={topPosition}
                    height={height}
                    gradients={getItemGradients(item.color || 'blue')}
                    isTransitioning={isTransitioning}
                    isDragDisabled={isReadOnly || !canEditContent}
                    onClick={(e) => {
                      if (onItemClick) {
                        const rect = e.currentTarget.getBoundingClientRect();
                        onItemClick(item, dayInfo.dayId, rect);
                      }
                    }}
                  />
                );
              })}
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
