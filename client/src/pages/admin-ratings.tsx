import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Star, BarChart3, ArrowLeft, TrendingUp, MessageSquare, User, Clock, ChevronDown, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useState } from "react";

interface AggregatedRating {
  session_id: number;
  session_name: string;
  day_id: string;
  version_name: string;
  total_votes: string;
  average_score: string;
}

interface DetailedRating {
  id: number;
  rating: number;
  feedback: string | null;
  user_email: string | null;
  created_at: string;
  session_name: string;
  day_id: string;
  version_name: string;
}

interface GroupedRatings {
  [sessionName: string]: DetailedRating[];
}

function StarRating({ rating, size = "md" }: { rating: number; size?: "sm" | "md" }) {
  const starSize = size === "sm" ? "w-4 h-4" : "w-5 h-5";
  
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`${starSize} ${
            star <= rating
              ? 'fill-amber-400 text-amber-400'
              : 'fill-gray-200 text-gray-300'
          }`}
        />
      ))}
    </div>
  );
}

function formatDate(dateString: string) {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function SessionGroup({ sessionName, ratings }: { sessionName: string; ratings: DetailedRating[] }) {
  const [isOpen, setIsOpen] = useState(true);
  const avgScore = ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length;
  
  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen} className="mb-4">
      <CollapsibleTrigger asChild>
        <div 
          className="w-full flex items-center justify-between p-4 bg-gradient-to-r from-violet-100 to-purple-50 rounded-t-xl cursor-pointer hover:from-violet-200 hover:to-purple-100 transition-colors border border-violet-200"
        >
          <div className="flex items-center gap-3">
            {isOpen ? <ChevronDown className="w-5 h-5 text-violet-600" /> : <ChevronRight className="w-5 h-5 text-violet-600" />}
            <div>
              <h3 className="font-semibold text-gray-800 text-left">{sessionName}</h3>
              <p className="text-xs text-gray-500">{ratings[0]?.version_name} • {ratings[0]?.day_id}</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <StarRating rating={Math.round(avgScore)} size="sm" />
              <span className="font-bold text-violet-700">{avgScore.toFixed(1)}</span>
            </div>
            <span className="px-3 py-1 bg-violet-200 text-violet-700 rounded-full text-sm font-medium">
              {ratings.length} {ratings.length === 1 ? 'rating' : 'ratings'}
            </span>
          </div>
        </div>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="border border-t-0 border-violet-200 rounded-b-xl overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-sm">Score</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-sm">Feedback</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-sm">User</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600 text-sm">Date</th>
              </tr>
            </thead>
            <tbody>
              {ratings.map((rating, idx) => (
                <tr 
                  key={rating.id} 
                  className={`border-t border-gray-100 hover:bg-violet-50/30 transition-colors ${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}`}
                >
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <StarRating rating={rating.rating} size="sm" />
                      <span className="font-bold text-violet-700">{rating.rating}/5</span>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    {rating.feedback ? (
                      <p className="text-sm text-gray-700 italic max-w-md">"{rating.feedback}"</p>
                    ) : (
                      <span className="text-gray-400 text-sm">No feedforward provided</span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <User className="w-4 h-4 text-gray-400" />
                      <span className="text-sm text-gray-600">{rating.user_email || 'Anonymous'}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-gray-400" />
                      <span className="text-sm text-gray-500">{formatDate(rating.created_at)}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

export default function AdminRatingsPage() {
  const [, setLocation] = useLocation();
  
  const { data: user, isLoading: userLoading } = useQuery<{ role: string }>({
    queryKey: ['/api/auth/user'],
  });

  const isAdmin = user && ['admin', 'super_admin'].includes(user.role);

  const { data: aggregatedRatings, isLoading: aggregatedLoading } = useQuery<AggregatedRating[]>({
    queryKey: ['/api/admin/ratings'],
    enabled: isAdmin,
  });

  const { data: detailedRatings, isLoading: detailedLoading } = useQuery<DetailedRating[]>({
    queryKey: ['/api/admin/ratings/details'],
    enabled: isAdmin,
  });

  const groupedRatings: GroupedRatings = detailedRatings?.reduce((acc, rating) => {
    const key = rating.session_name || 'Unknown Session';
    if (!acc[key]) {
      acc[key] = [];
    }
    acc[key].push(rating);
    return acc;
  }, {} as GroupedRatings) || {};

  if (userLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'linear-gradient(to bottom, #EBE5FF, #F8F7FC)' }}>
        <div className="text-gray-600">Loading...</div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4" style={{ background: 'linear-gradient(to bottom, #EBE5FF, #F8F7FC)' }}>
        <div className="text-red-600 text-xl font-semibold">Access Denied</div>
        <p className="text-gray-600">Only Admins and Super Admins can view this page.</p>
        <Button onClick={() => setLocation('/')} variant="outline">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Return Home
        </Button>
      </div>
    );
  }

  const dayLabels: Record<string, string> = {
    'day-1': 'Day 1',
    'day-2': 'Day 2',
    'day-3': 'Day 3',
    'day-4': 'Day 4',
    'day-5': 'Day 5',
  };

  return (
    <div className="min-h-screen pt-20" style={{ background: 'linear-gradient(to bottom, #EBE5FF, #F8F7FC)' }}>
      <div className="max-w-6xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <Button 
              onClick={() => setLocation('/agenda')} 
              variant="outline"
              className="bg-white/60 border-violet-200 hover:bg-violet-50"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Agenda
            </Button>
            <div>
              <h1 className="text-3xl font-bold text-gray-800 flex items-center gap-3">
                <BarChart3 className="w-8 h-8 text-violet-600" />
                Session Feedforward Dashboard
              </h1>
              <p className="text-gray-500 mt-1">View and analyze attendee feedforward grouped by session</p>
            </div>
          </div>
        </div>

        <Tabs defaultValue="grouped" className="space-y-6">
          <TabsList className="bg-white/60 border border-violet-200">
            <TabsTrigger value="grouped" className="data-[state=active]:bg-violet-100">
              <MessageSquare className="w-4 h-4 mr-2" />
              Grouped by Session
            </TabsTrigger>
            <TabsTrigger value="summary" className="data-[state=active]:bg-violet-100">
              <TrendingUp className="w-4 h-4 mr-2" />
              Summary Table
            </TabsTrigger>
          </TabsList>

          <TabsContent value="grouped">
            <div 
              className="rounded-2xl p-6 shadow-lg"
              style={{ 
                background: 'rgba(255, 255, 255, 0.8)',
                backdropFilter: 'blur(12px)',
                border: '1px solid rgba(139, 92, 246, 0.2)'
              }}
            >
              <h2 className="text-xl font-bold text-gray-800 mb-6">Individual Ratings Grouped by Session</h2>
              {detailedLoading ? (
                <div className="text-center py-12 text-gray-500">Loading ratings data...</div>
              ) : Object.keys(groupedRatings).length === 0 ? (
                <div className="text-center py-12">
                  <MessageSquare className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500 text-lg">No ratings submitted yet</p>
                  <p className="text-gray-400 text-sm mt-2">Ratings will appear here once attendees start providing feedforward</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {Object.entries(groupedRatings).map(([sessionName, ratings]) => (
                    <SessionGroup key={sessionName} sessionName={sessionName} ratings={ratings} />
                  ))}
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="summary">
            <div 
              className="rounded-2xl p-6 shadow-lg"
              style={{ 
                background: 'rgba(255, 255, 255, 0.8)',
                backdropFilter: 'blur(12px)',
                border: '1px solid rgba(139, 92, 246, 0.2)'
              }}
            >
              <h2 className="text-xl font-bold text-gray-800 mb-4">Rating Summary by Session</h2>
              {aggregatedLoading ? (
                <div className="text-center py-12 text-gray-500">Loading ratings data...</div>
              ) : !aggregatedRatings || aggregatedRatings.length === 0 ? (
                <div className="text-center py-12">
                  <TrendingUp className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500 text-lg">No ratings submitted yet</p>
                  <p className="text-gray-400 text-sm mt-2">Ratings will appear here once attendees start providing feedforward</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-violet-100">
                        <th className="text-left py-4 px-4 font-semibold text-gray-700">Session Name</th>
                        <th className="text-left py-4 px-4 font-semibold text-gray-700">Day</th>
                        <th className="text-center py-4 px-4 font-semibold text-gray-700">Average Score</th>
                        <th className="text-center py-4 px-4 font-semibold text-gray-700">Rating</th>
                        <th className="text-center py-4 px-4 font-semibold text-gray-700">Votes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {aggregatedRatings.map((rating, index) => (
                        <tr 
                          key={rating.session_id} 
                          className={`border-b border-violet-50 hover:bg-violet-50/50 transition-colors ${
                            index === 0 ? 'bg-amber-50/30' : ''
                          }`}
                        >
                          <td className="py-4 px-4">
                            <div className="font-medium text-gray-800">{rating.session_name}</div>
                            <div className="text-xs text-gray-400 mt-0.5">{rating.version_name}</div>
                          </td>
                          <td className="py-4 px-4 text-gray-600">
                            {dayLabels[rating.day_id] || rating.day_id}
                          </td>
                          <td className="py-4 px-4 text-center">
                            <span className="font-bold text-lg text-violet-700">
                              {parseFloat(rating.average_score).toFixed(1)}
                            </span>
                            <span className="text-gray-400 text-sm"> / 5</span>
                          </td>
                          <td className="py-4 px-4">
                            <div className="flex justify-center">
                              <StarRating rating={Math.round(parseFloat(rating.average_score))} />
                            </div>
                          </td>
                          <td className="py-4 px-4 text-center">
                            <span className="inline-flex items-center px-3 py-1 rounded-full bg-violet-100 text-violet-700 text-sm font-medium">
                              {rating.total_votes} votes
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
