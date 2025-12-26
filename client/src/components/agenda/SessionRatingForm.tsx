import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Star } from "lucide-react";
import type { SessionRating } from "@shared/schema";

interface SessionRatingFormProps {
  sessionId: number;
  sessionTitle: string;
}

export default function SessionRatingForm({ sessionId, sessionTitle }: SessionRatingFormProps) {
  const [score, setScore] = useState<number>(0);
  const [hoveredScore, setHoveredScore] = useState<number>(0);
  const [comment, setComment] = useState("");
  const [isExpanded, setIsExpanded] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: userRating, isLoading } = useQuery<SessionRating | null>({
    queryKey: ['/api/sessions', sessionId, 'ratings', 'user'],
    queryFn: async () => {
      const response = await fetch(`/api/sessions/${sessionId}/ratings/user`, {
        credentials: 'include'
      });
      if (!response.ok) return null;
      return response.json();
    }
  });

  const submitRatingMutation = useMutation({
    mutationFn: async (data: { score: number; comment: string }) => {
      const response = await apiRequest(`/api/sessions/${sessionId}/ratings`, {
        method: 'POST',
        body: JSON.stringify(data)
      });
      return response;
    },
    onSuccess: (newRating) => {
      queryClient.invalidateQueries({ queryKey: ['/api/sessions', sessionId, 'ratings', 'user'] });
      queryClient.setQueryData(['/api/sessions', sessionId, 'ratings', 'user'], newRating);
      toast({
        title: "Rating Submitted",
        description: "Thank you for your feedback!"
      });
      setScore(0);
      setComment("");
      setIsExpanded(false);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to submit rating. Please try again.",
        variant: "destructive"
      });
    }
  });

  const handleSubmit = () => {
    if (score === 0) {
      toast({
        title: "Rating Required",
        description: "Please select a score between 1 and 10.",
        variant: "destructive"
      });
      return;
    }
    submitRatingMutation.mutate({ score, comment });
  };

  if (isLoading) {
    return (
      <div className="border-t border-slate-100 pt-4 mt-4">
        <div className="animate-pulse h-8 bg-slate-100 rounded"></div>
      </div>
    );
  }

  if (userRating && !isExpanded) {
    return (
      <div className="border-t border-slate-100 pt-4 mt-4">
        <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center space-x-2">
              <div className="w-5 h-5 bg-gradient-to-br from-amber-100 to-amber-200 rounded-lg flex items-center justify-center">
                <Star className="w-3 h-3 text-amber-600 fill-amber-600" />
              </div>
              <span className="font-medium text-xs text-slate-500 uppercase">Your Rating</span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setScore(userRating.score);
                setComment(userRating.comment || "");
                setIsExpanded(true);
              }}
              className="text-xs text-amber-600 hover:text-amber-700"
              data-testid="button-edit-rating"
            >
              Edit
            </Button>
          </div>
          <div className="flex items-center space-x-3">
            <div className="flex items-center">
              {[...Array(10)].map((_, i) => (
                <Star
                  key={i}
                  className={`w-4 h-4 ${i < userRating.score ? 'text-amber-500 fill-amber-500' : 'text-slate-200'}`}
                />
              ))}
            </div>
            <span className="font-bold text-amber-700">{userRating.score}/10</span>
          </div>
          {userRating.comment && (
            <p className="text-sm text-slate-600 mt-2 italic">"{userRating.comment}"</p>
          )}
        </div>
      </div>
    );
  }

  if (!isExpanded) {
    return (
      <div className="border-t border-slate-100 pt-4 mt-4">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setIsExpanded(true)}
          className="w-full bg-amber-50 border-amber-200 hover:bg-amber-100 text-amber-700"
          data-testid="button-rate-session"
        >
          <Star className="w-3 h-3 mr-1" />
          Rate This Session
        </Button>
      </div>
    );
  }

  return (
    <div className="border-t border-slate-100 pt-4 mt-4">
      <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-xl p-4">
        <div className="flex items-center space-x-2 mb-4">
          <div className="w-5 h-5 bg-gradient-to-br from-amber-100 to-amber-200 rounded-lg flex items-center justify-center">
            <Star className="w-3 h-3 text-amber-600" />
          </div>
          <span className="font-medium text-xs text-slate-500 uppercase">Rate Session</span>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Score (1-10) <span className="text-red-500">*</span>
            </label>
            <div className="flex items-center space-x-1">
              {[...Array(10)].map((_, i) => {
                const starValue = i + 1;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setScore(starValue)}
                    onMouseEnter={() => setHoveredScore(starValue)}
                    onMouseLeave={() => setHoveredScore(0)}
                    className="p-1 transition-transform hover:scale-110 focus:outline-none"
                    data-testid={`star-rating-${starValue}`}
                  >
                    <Star
                      className={`w-6 h-6 transition-colors ${
                        starValue <= (hoveredScore || score)
                          ? 'text-amber-500 fill-amber-500'
                          : 'text-slate-200 hover:text-amber-200'
                      }`}
                    />
                  </button>
                );
              })}
              {(score > 0 || hoveredScore > 0) && (
                <span className="ml-2 font-bold text-amber-700">
                  {hoveredScore || score}/10
                </span>
              )}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Comment (optional)
            </label>
            <Textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share your thoughts about this session..."
              className="resize-none"
              rows={3}
              data-testid="input-rating-comment"
            />
          </div>

          <div className="flex justify-end space-x-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setIsExpanded(false);
                setScore(0);
                setComment("");
              }}
              disabled={submitRatingMutation.isPending}
              data-testid="button-cancel-rating"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSubmit}
              disabled={score === 0 || submitRatingMutation.isPending}
              className="bg-amber-600 hover:bg-amber-700 text-white"
              data-testid="button-submit-rating"
            >
              {submitRatingMutation.isPending ? 'Submitting...' : 'Submit Rating'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
