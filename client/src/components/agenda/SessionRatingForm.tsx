import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Star, ChevronDown, ChevronUp } from "lucide-react";

interface SessionRatingFormProps {
  sessionId: number;
  sessionTitle: string;
}

export default function SessionRatingForm({ sessionId, sessionTitle }: SessionRatingFormProps) {
  const [rating, setRating] = useState<number>(0);
  const [hoveredRating, setHoveredRating] = useState<number>(0);
  const [feedback, setFeedback] = useState<string>("");
  const [showFeedback, setShowFeedback] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const { toast } = useToast();

  const submitRatingMutation = useMutation({
    mutationFn: async (data: { rating: number; feedback: string }) => {
      const response = await apiRequest('/api/ratings', {
        method: 'POST',
        body: JSON.stringify({ sessionId, rating: data.rating, feedback: data.feedback || null })
      });
      return response;
    },
    onSuccess: () => {
      setHasSubmitted(true);
      toast({
        title: "Thank You!",
        description: "Your rating has been submitted successfully."
      });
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
    if (rating === 0) {
      toast({
        title: "Rating Required",
        description: "Please select a star rating (1-5).",
        variant: "destructive"
      });
      return;
    }
    submitRatingMutation.mutate({ rating, feedback });
  };

  if (hasSubmitted) {
    return (
      <div className="border-t border-slate-100 pt-4 mt-4">
        <div className="bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-xl p-4">
          <div className="flex items-center justify-center space-x-2">
            <div className="w-6 h-6 bg-green-100 rounded-full flex items-center justify-center">
              <svg className="w-4 h-4 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <span className="font-medium text-green-700">Thank you for your feedforward!</span>
          </div>
          <div className="flex justify-center mt-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                className="w-6 h-6"
                style={{
                  color: star <= rating ? '#F59E0B' : '#D1D5DB',
                  fill: star <= rating ? '#F59E0B' : 'none'
                }}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="border-t border-slate-100 pt-4 mt-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <div className="flex items-center space-x-2 mb-4">
          <Star className="w-5 h-5 text-amber-500" style={{ fill: '#F59E0B' }} />
          <span className="font-medium text-sm text-gray-700">Rate This Session</span>
        </div>

        <div className="space-y-4">
          <div className="flex justify-center">
            {[1, 2, 3, 4, 5].map((starValue) => (
              <button
                key={starValue}
                type="button"
                onClick={() => setRating(starValue)}
                onMouseEnter={() => setHoveredRating(starValue)}
                onMouseLeave={() => setHoveredRating(0)}
                className="p-1 transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-amber-300 rounded"
                style={{ 
                  width: '44px', 
                  height: '44px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
                aria-label={`Rate ${starValue} stars`}
              >
                <Star
                  style={{
                    width: '32px',
                    height: '32px',
                    color: starValue <= (hoveredRating || rating) ? '#F59E0B' : '#D1D5DB',
                    fill: starValue <= (hoveredRating || rating) ? '#F59E0B' : 'none',
                    transition: 'all 0.15s ease'
                  }}
                />
              </button>
            ))}
          </div>

          {(rating > 0 || hoveredRating > 0) && (
            <div className="text-center">
              <span className="font-bold text-amber-600 text-lg">
                {hoveredRating || rating} / 5
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowFeedback(!showFeedback)}
            className="flex items-center justify-center w-full text-sm text-gray-500 hover:text-gray-700 py-2"
          >
            {showFeedback ? (
              <>
                <ChevronUp className="w-4 h-4 mr-1" />
                Hide feedforward
              </>
            ) : (
              <>
                <ChevronDown className="w-4 h-4 mr-1" />
                Add feedforward (optional)
              </>
            )}
          </button>

          {showFeedback && (
            <Textarea
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="Share your thoughts about this session..."
              className="resize-none min-h-[80px] text-sm"
              maxLength={500}
            />
          )}

          <div className="flex justify-center">
            <Button
              onClick={handleSubmit}
              disabled={rating === 0 || submitRatingMutation.isPending}
              className="bg-amber-500 hover:bg-amber-600 text-white font-medium px-6 py-2 rounded-lg shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ backgroundColor: '#F59E0B' }}
            >
              {submitRatingMutation.isPending ? 'Submitting...' : 'Submit Rating'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
