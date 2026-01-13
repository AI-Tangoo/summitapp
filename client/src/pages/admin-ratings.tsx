import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Star, BarChart3, ArrowLeft, TrendingUp, MessageSquare, User, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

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

function StarRating({ rating }: { rating: number }) {
  const fullStars = Math.floor(rating);
  const hasHalfStar = rating % 1 >= 0.5;
  
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`w-5 h-5 ${
            star <= fullStars
              ? 'fill-amber-400 text-amber-400'
              : star === fullStars + 1 && hasHalfStar
              ? 'fill-amber-400/50 text-amber-400'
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
    <div className="min-h-screen" style={{ background: 'linear-gradient(to bottom, #EBE5FF, #F8F7FC)' }}>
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
                Session Ratings Dashboard
              </h1>
              <p className="text-gray-500 mt-1">View aggregated and individual feedback from attendees</p>
            </div>
          </div>
        </div>

        <Tabs defaultValue="summary" className="space-y-6">
          <TabsList className="bg-white/60 border border-violet-200">
            <TabsTrigger value="summary" className="data-[state=active]:bg-violet-100">
              <TrendingUp className="w-4 h-4 mr-2" />
              Summary
            </TabsTrigger>
            <TabsTrigger value="details" className="data-[state=active]:bg-violet-100">
              <MessageSquare className="w-4 h-4 mr-2" />
              Individual Ratings
            </TabsTrigger>
          </TabsList>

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
                  <p className="text-gray-400 text-sm mt-2">Ratings will appear here once attendees start providing feedback</p>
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
                              <StarRating rating={parseFloat(rating.average_score)} />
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

          <TabsContent value="details">
            <div 
              className="rounded-2xl p-6 shadow-lg"
              style={{ 
                background: 'rgba(255, 255, 255, 0.8)',
                backdropFilter: 'blur(12px)',
                border: '1px solid rgba(139, 92, 246, 0.2)'
              }}
            >
              <h2 className="text-xl font-bold text-gray-800 mb-4">Individual Ratings</h2>
              {detailedLoading ? (
                <div className="text-center py-12 text-gray-500">Loading individual ratings...</div>
              ) : !detailedRatings || detailedRatings.length === 0 ? (
                <div className="text-center py-12">
                  <MessageSquare className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500 text-lg">No individual ratings yet</p>
                  <p className="text-gray-400 text-sm mt-2">Individual ratings will appear here as they are submitted</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {detailedRatings.map((rating) => (
                    <div 
                      key={rating.id}
                      className="bg-white/60 border border-violet-100 rounded-xl p-4 hover:shadow-md transition-shadow"
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex-1">
                          <div className="font-medium text-gray-800">{rating.session_name}</div>
                          <div className="text-xs text-gray-400 mt-0.5">
                            {rating.version_name} • {dayLabels[rating.day_id] || rating.day_id}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star
                                key={star}
                                className={`w-4 h-4 ${
                                  star <= rating.rating
                                    ? 'fill-amber-400 text-amber-400'
                                    : 'fill-gray-200 text-gray-300'
                                }`}
                              />
                            ))}
                          </div>
                          <span className="font-bold text-violet-700">{rating.rating}/5</span>
                        </div>
                      </div>
                      
                      {rating.feedback && (
                        <div className="bg-violet-50/50 rounded-lg p-3 mb-3">
                          <p className="text-sm text-gray-700 italic">"{rating.feedback}"</p>
                        </div>
                      )}
                      
                      <div className="flex items-center gap-4 text-xs text-gray-500">
                        <div className="flex items-center gap-1">
                          <User className="w-3 h-3" />
                          {rating.user_email || 'Anonymous'}
                        </div>
                        <div className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatDate(rating.created_at)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
