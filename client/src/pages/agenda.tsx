import { useState } from "react";
import AgendaBoard from "@/components/agenda/agenda-board";
import SessionModal from "@/components/agenda/session-modal";
import { downloadPDF } from "@/lib/pdf-export";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { FileText, MessageSquare } from "lucide-react";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger 
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';

// Overall Suggestion Dialog Component  
function OverallSuggestionDialog() {
  const [suggestion, setSuggestion] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();

  const submitSuggestionMutation = useMutation({
    mutationFn: async (suggestionData: any) => {
      return await apiRequest("/api/suggestions", {
        method: "POST",
        body: JSON.stringify(suggestionData),
      });
    },
    onSuccess: () => {
      toast({
        title: "Suggestion Submitted",
        description: "Your overall agenda suggestion has been submitted successfully.",
      });
      setSuggestion('');
      setIsOpen(false);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to submit suggestion. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = () => {
    if (!suggestion.trim()) return;
    
    submitSuggestionMutation.mutate({
      type: 'overall',
      suggestion: suggestion.trim(),
      sessionTitle: 'Overall Agenda',
      userEmail: user?.email
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg hover:shadow-xl transition-all duration-200">
          <MessageSquare className="w-4 h-4 mr-2" />
          Suggest Overall Changes
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Overall Agenda Suggestion</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <Textarea
            placeholder="Share your suggestions for the overall summit agenda structure, timing, or content..."
            value={suggestion}
            onChange={(e) => setSuggestion(e.target.value)}
            className="min-h-[150px]"
          />
          <Button 
            onClick={handleSubmit} 
            className="w-full"
            disabled={!suggestion.trim() || submitSuggestionMutation.isPending}
          >
            {submitSuggestionMutation.isPending ? "Submitting..." : "Submit Suggestion"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function Agenda() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { canEditContent, user, isProposer } = useAuth();

  // Live agenda items
  const { data: agendaItems, isLoading: agendaLoading } = useQuery({
    queryKey: ['/api/agenda'],
  });

  const handleDownloadPDF = async () => {
    if (agendaItems) {
      await downloadPDF(agendaItems);
    }
  };

  return (
    <main className="container mx-auto p-4 sm:p-6 lg:p-8">
      {/* Introduction Section */}
      <section className="bg-white p-6 rounded-lg shadow mb-8 text-center">
        <h2 className="text-3xl font-bold text-tangoo-primary">ETNA RISING</h2>
        <p className="mt-4 max-w-4xl mx-auto text-slate-600">
          This September, from the 9th to the 13th in Sicily, on the slopes of Europe's most unpredictable volcano, a team of brave Tangooers and select partners will come together. They came for alignment, but they'll leave as a team forged in fire.
        </p>
      </section>

      {/* Debug Info */}
      <div className="bg-yellow-100 border border-yellow-300 p-4 mb-4 rounded">
        <p className="text-sm">
          Debug: User Role = {user?.role || 'undefined'} | 
          Is Proposer = {isProposer ? 'YES' : 'NO'} | 
          Should Show Suggestions = {(user?.role === 'proposer') ? 'YES' : 'NO'}
        </p>
      </div>

      {/* Action Controls */}
      <div className="flex justify-between items-center mb-8">
        <div className="flex space-x-2">
          {isProposer && <OverallSuggestionDialog />}
          {user?.role === 'proposer' && (
            <div className="bg-green-100 border border-green-300 p-2 rounded">
              <span className="text-green-800 text-sm">Proposer role detected - suggestions should show!</span>
            </div>
          )}
        </div>
        <div className="flex space-x-2">
          {canEditContent && (
            <Button
              onClick={() => setIsModalOpen(true)}
              className="bg-tangoo-primary text-white shadow-md hover:bg-tangoo-primary/90"
            >
              <svg className="w-4 h-4 mr-2" fill="currentColor" viewBox="0 0 16 16">
                <path d="M16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0zM8.5 4.5a.5.5 0 0 0-1 0v3h-3a.5.5 0 0 0 0 1h3v3a.5.5 0 0 0 1 0v-3h3a.5.5 0 0 0 0-1h-3v-3z"/>
              </svg>
              Add Session
            </Button>
          )}
          <Button
            onClick={handleDownloadPDF}
            variant="outline"
            className="border-tangoo-primary text-tangoo-primary hover:bg-tangoo-primary hover:text-white"
          >
            <FileText className="w-4 h-4 mr-2" />
            Download PDF
          </Button>
        </div>
      </div>

      {/* Agenda Content */}
      {agendaLoading ? (
        <div className="flex justify-center items-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-tangoo-primary"></div>
        </div>
      ) : (
        <AgendaBoard 
          agendaItems={agendaItems} 
          isReadOnly={false}
        />
      )}

      {/* Session Modal */}
      <SessionModal 
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
      />
    </main>
  );
}