import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar, Clock, MapPin, Users } from "lucide-react";
import { useMobile } from "@/hooks/useMobile";

interface AgendaItem {
  id: number;
  versionId: number;
  itemId: string;
  title: string;
  duration: number;
  startTime: string;
  endTime: string;
  objective: string;
  description: string;
  facilitator: string;
  dayId: string;
  position: number;
  resources: any[];
  clickupUrl: string;
  notesUrl: string;
  slidesUrl: string;
  color: string;
  createdAt: string;
}

export default function GuestView() {
  const [showAgenda, setShowAgenda] = useState(false);
  const { isMobile } = useMobile();

  // Fetch curated agenda data for guests
  const { data: agendaItems = [] } = useQuery<AgendaItem[]>({
    queryKey: ['/api/public/guest-agenda'],
    queryFn: () => fetch('/api/public/guest-agenda').then(res => res.json()),
    enabled: showAgenda,
  });

  // Group agenda items by day
  const agendaByDay = useMemo(() => {
    const grouped: Record<string, { title: string; startTime: string; items: AgendaItem[] }> = {};
    
    agendaItems.forEach(item => {
      if (!grouped[item.dayId]) {
        const dayTitles = {
          'day-1': 'Day 1: Sep 9',
          'day-2': 'Day 2: Sep 10', 
          'day-3': 'Day 3: Sep 11',
          'day-4': 'Day 4: Sep 12',
          'day-5': 'Day 5: Sep 13'
        };
        grouped[item.dayId] = {
          title: dayTitles[item.dayId as keyof typeof dayTitles] || item.dayId,
          startTime: '08:00',
          items: []
        };
      }
      grouped[item.dayId].items.push(item);
    });

    // Sort items within each day by start time
    Object.values(grouped).forEach(day => {
      day.items.sort((a, b) => a.startTime.localeCompare(b.startTime));
    });

    return grouped;
  }, [agendaItems]);

  const formatTime = (time: string) => {
    const [hours, minutes] = time.split(':');
    const hour24 = parseInt(hours);
    const hour12 = hour24 === 0 ? 12 : hour24 > 12 ? hour24 - 12 : hour24;
    const ampm = hour24 >= 12 ? 'PM' : 'AM';
    return `${hour12}:${minutes} ${ampm}`;
  };

  const getColorStyle = (color: string) => {
    const colorMap: Record<string, string> = {
      'Aura Indigo': 'bg-indigo-100 border-indigo-300 text-indigo-800',
      'Cherry Red': 'bg-red-100 border-red-300 text-red-800',
      'Deep Charcoal': 'bg-gray-100 border-gray-300 text-gray-800',
      'Olive Green': 'bg-green-100 border-green-300 text-green-800',
      'blue': 'bg-blue-100 border-blue-300 text-blue-800',
      'default': 'bg-gray-100 border-gray-300 text-gray-800'
    };
    return colorMap[color] || colorMap['default'];
  };

  if (!showAgenda) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 via-pink-50 to-rose-50">
        <div className="container mx-auto px-4 py-16">
          <div className="max-w-4xl mx-auto text-center">
            {/* Header */}
            <div className="mb-12">
              <h1 className="text-4xl md:text-6xl font-bold text-gray-800 mb-4">
                Welcome
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-600 to-pink-600"> Guests</span>
              </h1>
              <p className="text-xl md:text-2xl text-gray-600 mb-8">
                Join us for an exclusive summit experience
              </p>
            </div>

            {/* Welcome Message */}
            <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl p-8 md:p-12 mb-12 border border-white/20">
              <div className="flex items-center justify-center mb-6">
                <Users className="h-16 w-16 text-purple-600" />
              </div>
              <h2 className="text-2xl md:text-3xl font-semibold text-gray-800 mb-6">
                Exclusive Guest Access
              </h2>
              <p className="text-lg text-gray-600 mb-8 leading-relaxed">
                Welcome to our summit! We've curated a special selection of sessions 
                and activities designed specifically for our valued guests. 
                Explore the carefully selected agenda items that showcase the best 
                of what our summit has to offer.
              </p>
              
              <div className="grid md:grid-cols-3 gap-6 mb-8">
                <div className="text-center">
                  <Clock className="h-8 w-8 text-purple-600 mx-auto mb-2" />
                  <h3 className="font-semibold text-gray-800">Curated Schedule</h3>
                  <p className="text-sm text-gray-600">Handpicked sessions for guests</p>
                </div>
                <div className="text-center">
                  <MapPin className="h-8 w-8 text-purple-600 mx-auto mb-2" />
                  <h3 className="font-semibold text-gray-800">Key Highlights</h3>
                  <p className="text-sm text-gray-600">The most impactful moments</p>
                </div>
                <div className="text-center">
                  <Calendar className="h-8 w-8 text-purple-600 mx-auto mb-2" />
                  <h3 className="font-semibold text-gray-800">Flexible Access</h3>
                  <p className="text-sm text-gray-600">Join sessions that interest you</p>
                </div>
              </div>

              <Button 
                onClick={() => setShowAgenda(true)}
                className="bg-gradient-to-r from-purple-600 via-pink-600 to-purple-700 hover:from-purple-700 hover:via-pink-700 hover:to-purple-800 text-white px-8 py-3 text-lg font-medium shadow-lg hover:shadow-xl transition-all duration-300"
              >
                View Guest Agenda
              </Button>
            </div>

            {/* Additional Info */}
            <div className="text-center">
              <p className="text-gray-500">
                Questions about the summit? Feel free to reach out to our team.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-pink-50 to-rose-50">
      <div className={`container mx-auto ${isMobile ? 'px-3 py-4' : 'px-4 py-8'}`}>
        {/* Header */}
        <div className="text-center mb-8">
          <Button 
            variant="outline" 
            onClick={() => setShowAgenda(false)}
            className="mb-4"
          >
            ← Back to Welcome
          </Button>
          <h1 className={`${isMobile ? 'text-2xl' : 'text-4xl'} font-bold text-gray-800 mb-2`}>
            Guest Agenda
          </h1>
          <p className={`${isMobile ? 'text-sm' : 'text-lg'} text-gray-600`}>
            Curated sessions and activities for our valued guests
          </p>
        </div>

        {/* Agenda Display */}
        <div className="space-y-8">
          {Object.entries(agendaByDay).map(([dayId, day]) => (
            <div key={dayId} className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg border border-white/20 overflow-hidden">
              {/* Day Header */}
              <div className="bg-gradient-to-r from-purple-600 to-pink-600 text-white px-6 py-4">
                <h2 className={`${isMobile ? 'text-lg' : 'text-xl'} font-semibold`}>
                  {day.title}
                </h2>
              </div>

              {/* Day Items */}
              <div className="p-6 space-y-4">
                {day.items.map((item) => (
                  <div
                    key={item.id}
                    className={`${getColorStyle(item.color)} rounded-lg border p-4 transition-all duration-200 hover:shadow-md`}
                  >
                    <div className="flex flex-col md:flex-row md:items-start gap-4">
                      {/* Time */}
                      <div className="flex-shrink-0">
                        <Badge variant="outline" className="bg-white/50">
                          {formatTime(item.startTime)}
                          {item.endTime && ` - ${formatTime(item.endTime)}`}
                        </Badge>
                      </div>

                      {/* Content */}
                      <div className="flex-1">
                        <h3 className="font-semibold text-lg mb-2">{item.title}</h3>
                        {item.objective && (
                          <p className="text-sm mb-2 opacity-90">{item.objective}</p>
                        )}
                        {item.facilitator && (
                          <p className="text-sm font-medium">
                            Facilitator: {item.facilitator}
                          </p>
                        )}
                        {item.description && (
                          <p className="text-sm mt-2 opacity-80">{item.description}</p>
                        )}
                      </div>

                      {/* Duration */}
                      <div className="flex-shrink-0">
                        <Badge variant="secondary">
                          {item.duration} min
                        </Badge>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {Object.keys(agendaByDay).length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-500">No guest agenda items are currently available.</p>
            <p className="text-sm text-gray-400 mt-2">Please check back later or contact the organizers.</p>
          </div>
        )}
      </div>
    </div>
  );
}