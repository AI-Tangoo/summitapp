import { useState } from "react";
import { agendaData } from "@/lib/agenda-data";

interface AgendaBoardProps {
  viewMode: 'single' | 'full';
}

interface AgendaItem {
  id: string;
  title: string;
  duration: number;
  objective: string;
  description: string;
  facilitator: string;
  resources: { label: string; url: string }[];
}

export default function AgendaBoard({ viewMode }: AgendaBoardProps) {
  const [activeDay, setActiveDay] = useState('day-1');
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());

  const toggleExpanded = (itemId: string) => {
    const newExpanded = new Set(expandedItems);
    if (newExpanded.has(itemId)) {
      newExpanded.delete(itemId);
    } else {
      newExpanded.add(itemId);
    }
    setExpandedItems(newExpanded);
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

  const timeToMinutes = (time: string) => {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  };

  const minutesToTime = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
  };

  const renderAgendaItem = (item: AgendaItem, startTime: string, endTime: string) => {
    const isExpanded = expandedItems.has(item.id);
    
    return (
      <div
        key={item.id}
        className={`agenda-item group relative bg-white rounded-lg p-3 border border-slate-200 transition-shadow duration-200 hover:shadow-lg cursor-pointer ${getItemClass(item.title)}`}
        onClick={() => toggleExpanded(item.id)}
      >
        <div className="edit-controls absolute top-2 right-2 flex space-x-2 z-10 opacity-0 group-hover:opacity-100">
          <button 
            className="p-1 bg-white rounded-full shadow hover:bg-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <svg className="w-4 h-4 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.536L16.732 3.732z"></path>
            </svg>
          </button>
          <button 
            className="p-1 bg-white rounded-full shadow hover:bg-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <svg className="w-4 h-4 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
            </svg>
          </button>
        </div>
        
        <div className="flex items-start justify-between">
          <div className="flex items-start space-x-3">
            <span className="drag-handle text-slate-400 hover:text-tangoo-primary pt-1">
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 16 16">
                <path d="M7 2a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0zM7 5a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0zM7 8a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm-3 3a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm-3 3a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0z"/>
              </svg>
            </span>
            <div>
              <h3 className="font-semibold text-slate-700">{item.title}</h3>
              <p className="text-sm font-medium text-tangoo-primary">{startTime} - {endTime} ({item.duration} min)</p>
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
            <p className="text-sm text-slate-600">{item.objective}</p>
          </div>
          <div>
            <strong className="text-sm text-tangoo-secondary">Description:</strong>
            <p className="text-sm text-slate-600">{item.description}</p>
          </div>
          {item.facilitator && (
            <div>
              <strong className="text-sm text-tangoo-secondary">Facilitators:</strong>
              <p className="text-sm text-slate-600">{item.facilitator}</p>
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
  };

  const renderDay = (dayId: string, dayData: any) => {
    let currentTime = timeToMinutes(dayData.startTime);
    
    return (
      <div key={dayId} className="space-y-2">
        {dayData.items.map((item: AgendaItem) => {
          const startTimeStr = minutesToTime(currentTime);
          const endTimeStr = minutesToTime(currentTime + item.duration);
          const element = renderAgendaItem(item, startTimeStr, endTimeStr);
          currentTime += item.duration;
          return element;
        })}
      </div>
    );
  };

  if (viewMode === 'single') {
    return (
      <div>
        {/* Day Tabs */}
        <div className="flex justify-center mb-6">
          <div className="flex space-x-2 bg-white p-1 rounded-lg shadow-sm">
            {Object.entries(agendaData).map(([dayId, dayData]) => (
              <button
                key={dayId}
                onClick={() => setActiveDay(dayId)}
                className={`px-4 py-2 text-sm font-medium border-b-2 transition-all ${
                  activeDay === dayId 
                    ? 'border-tangoo-primary text-tangoo-primary font-semibold' 
                    : 'border-transparent text-gray-600'
                }`}
              >
                {dayData.title}
              </button>
            ))}
          </div>
        </div>
        
        {/* Day Content */}
        <div className="bg-white rounded-lg shadow-lg p-6">
          <div className="mb-6">
            <h3 className="text-2xl font-bold text-tangoo-secondary">{agendaData[activeDay].title}</h3>
            <p className="text-gray-600">Starting at {agendaData[activeDay].startTime}</p>
          </div>
          {renderDay(activeDay, agendaData[activeDay])}
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-6">
      {Object.entries(agendaData).map(([dayId, dayData]) => (
        <div key={dayId} className="bg-white rounded-lg shadow-lg p-6">
          <h3 className="text-xl font-bold text-tangoo-secondary mb-4 border-b-2 border-tangoo-primary pb-2">
            {dayData.title}
          </h3>
          {renderDay(dayId, dayData)}
        </div>
      ))}
    </div>
  );
}
