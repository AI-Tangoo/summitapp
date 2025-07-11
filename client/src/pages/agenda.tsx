import { useState, useEffect } from "react";
import AgendaBoard from "@/components/agenda/agenda-board";
import SessionModal from "@/components/agenda/session-modal";
import DraftAgendaEditor from "@/components/agenda/draft-agenda-editor";
import { downloadPDF } from "@/lib/pdf-export";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Copy, Send, Edit3, Eye, FileText, ArrowLeft } from "lucide-react";

export default function Agenda() {
  const [viewMode, setViewMode] = useState<'single' | 'full'>('single');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [proposerMode, setProposerMode] = useState<'live' | 'draft'>('live');
  const { isProposer, canEditContent } = useAuth();
  const { toast } = useToast();

  // Live agenda items for everyone
  const { data: agendaItems, isLoading: agendaLoading } = useQuery({
    queryKey: ['/api/agenda'],
  });

  // Draft items query for proposers only (only when in draft mode)
  const { data: draftItems, isLoading: draftLoading } = useQuery({
    queryKey: ['/api/draft-agenda'],
    enabled: isProposer && proposerMode === 'draft',
  });

  const copyLiveToDraft = useMutation({
    mutationFn: async () => {
      return await apiRequest('/api/draft-agenda/copy-live', { method: 'POST' });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/draft-agenda'] });
      toast({
        title: "Success",
        description: "Live agenda copied to your draft workspace.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to copy live agenda to draft",
        variant: "destructive",
      });
    },
  });

  const submitDraft = useMutation({
    mutationFn: async () => {
      return await apiRequest('/api/draft-agenda/submit', {
        method: 'POST',
        body: JSON.stringify({ description: 'Draft agenda proposal for review' }),
      });
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Your draft agenda has been submitted for review!",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to submit draft agenda",
        variant: "destructive",
      });
    },
  });

  // Auto-copy live agenda to draft if proposer has no draft items when entering draft mode
  useEffect(() => {
    if (isProposer && proposerMode === 'draft' && draftItems !== undefined && draftItems.length === 0) {
      copyLiveToDraft.mutate();
    }
  }, [isProposer, proposerMode, draftItems]);

  const handleDownloadPDF = async () => {
    const items = currentItems;
    if (items) {
      await downloadPDF(items);
    }
  };

  const handleEnterDraftMode = () => {
    setProposerMode('draft');
  };

  const handleExitDraftMode = () => {
    setProposerMode('live');
  };

  // Determine what to show
  const currentItems = (isProposer && proposerMode === 'draft') ? draftItems : agendaItems;
  const currentLoading = (isProposer && proposerMode === 'draft') ? draftLoading : agendaLoading;
  const isDraftMode = isProposer && proposerMode === 'draft';

  return (
    <main className="container mx-auto p-4 sm:p-6 lg:p-8">
      {/* Draft Mode Banner */}
      {isDraftMode && (
        <div className="bg-gradient-to-r from-green-600 to-green-700 text-white p-4 rounded-lg mb-6 shadow-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Edit3 className="w-6 h-6" />
              <div>
                <h3 className="text-lg font-bold">You are in Draft Mode</h3>
                <p className="text-green-100 text-sm">
                  You're building a proposal. Changes here won't affect the live agenda until approved.
                </p>
              </div>
            </div>
            <Button
              onClick={handleExitDraftMode}
              variant="outline"
              className="bg-white/10 border-white/20 text-white hover:bg-white/20"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Exit Draft Mode
            </Button>
          </div>
        </div>
      )}

      {/* Live Mode - Proposer Default View */}
      {isProposer && proposerMode === 'live' && (
        <div className="bg-gradient-to-r from-blue-50 to-blue-100 border border-blue-200 rounded-xl p-6 mb-8 shadow-sm">
          <div className="flex items-start justify-between">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-blue-200 rounded-lg">
                <Eye className="w-6 h-6 text-blue-700" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-blue-900 mb-2">Live Agenda View</h3>
                <p className="text-blue-800 mb-3">
                  You're viewing the current official agenda. This is read-only and shows what all attendees see.
                </p>
                <p className="text-sm text-blue-700">
                  Ready to propose changes? Create a new proposal to get started.
                </p>
              </div>
            </div>
            <Button
              onClick={handleEnterDraftMode}
              className="bg-green-600 hover:bg-green-700 text-white font-semibold shadow-lg"
              size="lg"
            >
              <FileText className="w-5 h-5 mr-2" />
              Create New Proposal
            </Button>
          </div>
        </div>
      )}

      {/* Disclaimer Note for non-proposers */}
      {!isProposer && (
        <div className="bg-amber-100 border-l-4 border-amber-500 text-amber-700 p-4 rounded-md mb-8 shadow" role="alert">
          <p className="font-bold">Heads up!</p>
          <p>This interactive planner is for real-time collaboration during meetings. Changes are not saved automatically. To keep your final version, please use the download option.</p>
        </div>
      )}

      {/* Introduction Section */}
      <section className="bg-white p-6 rounded-lg shadow mb-8 text-center">
        <h2 className="text-3xl font-bold text-tangoo-primary">ETNA RISING</h2>
        <p className="mt-4 max-w-4xl mx-auto text-slate-600">
          This September, from the 9th to the 13th in Sicily, on the slopes of Europe's most unpredictable volcano, a team of brave Tangooers and select partners will come together. They came for alignment, but they'll leave as a team forged in fire.
        </p>
      </section>

      {/* Controls */}
      <div className="flex justify-between items-center mb-6">
        <div className="bg-white p-1 rounded-lg shadow-sm">
          <button
            onClick={() => setViewMode('single')}
            className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors ${
              viewMode === 'single' ? 'bg-tangoo-secondary text-white' : 'text-gray-600'
            }`}
          >
            Single Day View
          </button>
          <button
            onClick={() => setViewMode('full')}
            className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors ${
              viewMode === 'full' ? 'bg-tangoo-secondary text-white' : 'text-gray-600'
            }`}
          >
            Full Agenda View
          </button>
        </div>
        <div className="flex space-x-4">
          {isDraftMode && (
            <>
              <div className="flex items-center space-x-2">
                <span className="text-sm text-gray-600">View:</span>
                <Button
                  variant={viewMode === 'single' ? 'default' : 'outline'}
                  onClick={() => setViewMode('single')}
                  size="sm"
                  className="h-8"
                >
                  Single Day
                </Button>
                <Button
                  variant={viewMode === 'full' ? 'default' : 'outline'}
                  onClick={() => setViewMode('full')}
                  size="sm"
                  className="h-8"
                >
                  Full Agenda
                </Button>
              </div>
              <Button
                variant="outline"
                onClick={() => copyLiveToDraft.mutate()}
                size="sm"
                disabled={copyLiveToDraft.isPending}
                className="border-green-300 text-green-700 hover:bg-green-50"
              >
                <Copy className="w-4 h-4 mr-1" />
                Reset from Live
              </Button>
            </>
          )}
          {!isDraftMode && (
            <>
              {canEditContent && (
                <button
                  onClick={() => setIsModalOpen(true)}
                  className="flex items-center space-x-2 bg-tangoo-primary text-white font-semibold px-4 py-2 rounded-lg shadow hover:bg-opacity-90 transition-all"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16">
                    <path d="M16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0zM8.5 4.5a.5.5 0 0 0-1 0v3h-3a.5.5 0 0 0 0 1h3v3a.5.5 0 0 0 1 0v-3h3a.5.5 0 0 0 0-1h-3v-3z"/>
                  </svg>
                  <span>Add Session</span>
                </button>
              )}
              <button
                onClick={handleDownloadPDF}
                className="flex items-center space-x-2 bg-tangoo-secondary text-white font-semibold px-4 py-2 rounded-lg shadow hover:bg-opacity-90 transition-all"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16">
                  <path d="M.5 9.9a.5.5 0 0 1 .5.5v2.5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-2.5a.5.5 0 0 1 1 0v2.5a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2v-2.5a.5.5 0 0 1 .5-.5z"/>
                  <path d="M7.646 11.854a.5.5 0 0 0 .708 0l3-3a.5.5 0 0 0-.708-.708L8.5 10.293V1.5a.5.5 0 0 0-1 0v8.793L5.354 8.146a.5.5 0 1 0-.708.708l3 3z"/>
                </svg>
                <span>Download PDF</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Agenda Content */}
      {currentLoading ? (
        <div className="flex justify-center items-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-tangoo-primary"></div>
        </div>
      ) : isDraftMode ? (
        <DraftAgendaEditor viewMode={viewMode} />
      ) : (
        <AgendaBoard 
          viewMode={viewMode} 
          agendaItems={currentItems} 
          isDraftMode={false}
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