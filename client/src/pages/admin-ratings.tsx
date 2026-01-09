import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Star, BarChart3, ArrowLeft, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";

interface RatingData {
  session_id: number;
  session_name: string;
  day_id: string;
  version_name: string;
  total_votes: string;
  average_score: string;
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

export default function AdminRatingsPage() {
  const [, setLocation] = useLocation();
  
  const { data: user, isLoading: userLoading } = useQuery<{ role: string }>({
    queryKey: ['/api/auth/user'],
  });

  const { data: ratings, isLoading: ratingsLoading } = useQuery<RatingData[]>({
    queryKey: ['/api/admin/ratings'],
    enabled: !!user && ['admin', 'super_admin'].includes(user.role),
  });

  if (userLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'linear-gradient(to bottom, #EBE5FF, #F8F7FC)' }}>
        <div className="text-gray-600">Loading...</div>
      </div>
    );
  }

  if (!user || !['admin', 'super_admin'].includes(user.role)) {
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
    'day-1': 'Day 1 - Arrival',
    'day-2': 'Day 2 - Summit',
    'day-3': 'Day 3 - Summit',
    'day-4': 'Day 4 - Summit',
    'day-5': 'Day 5 - Departure',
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
              <p className="text-gray-500 mt-1">View aggregated feedback from all attendees</p>
            </div>
          </div>
        </div>

        <div 
          className="rounded-2xl p-6 shadow-lg"
          style={{ 
            background: 'rgba(255, 255, 255, 0.8)',
            backdropFilter: 'blur(12px)',
            border: '1px solid rgba(139, 92, 246, 0.2)'
          }}
        >
          {ratingsLoading ? (
            <div className="text-center py-12 text-gray-500">Loading ratings data...</div>
          ) : !ratings || ratings.length === 0 ? (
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
                  {ratings.map((rating, index) => (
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
      </div>
    </div>
  );
}
