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
import { Copy, Send, Edit3, Eye, FileText, ArrowLeft, MessageSquare } from "lucide-react";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger 
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';

export default function Agenda() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [proposerMode, setProposerMode] = useState<'live' | 'draft'>('live');
  const [singleDayView, setSingleDayView] = useState<string | null>(null);
  const [selectedSession, setSelectedSession] = useState<any | null>(null);
  const { isProposer, canEditContent } = useAuth();
  const { toast } = useToast();

  // Note-based proposal state
  const [proposals, setProposals] = useState<{
    overall: string;
    days: { [dayId: string]: string };
    sessions: { [sessionId: string]: string };
  }>({
    overall: '',
    days: {},
    sessions: {}
  });
  const [showOverallDialog, setShowOverallDialog] = useState(false);
  const [showDayDialog, setShowDayDialog] = useState(false);
  const [activeDayId, setActiveDayId] = useState('');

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

  // Submit note-based proposals
  const submitNoteProposals = useMutation({
    mutationFn: async () => {
      const proposalData = {
        type: 'note-based',
        notes: {
          overall: proposals.overall,
          days: proposals.days,
          sessions: proposals.sessions
        }
      };
      return await apiRequest('/api/proposals', { 
        method: 'POST',
        body: JSON.stringify(proposalData)
      });
    },
    onSuccess: () => {
      setProposals({ overall: '', days: {}, sessions: {} });
      toast({
        title: "Success",
        description: "Your proposals have been submitted for review!",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to submit proposals",
        variant: "destructive",
      });
    }
  });

  const hasAnyProposals = () => {
    return proposals.overall || 
           Object.values(proposals.days).some(note => note) ||
           Object.values(proposals.sessions).some(note => note);
  };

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

  const handleDayHeaderClick = (dayId: string) => {
    setSingleDayView(dayId);
  };

  const handleDaySwitch = (dayId: string) => {
    setSingleDayView(dayId);
  };

  // Determine what to show
  const currentItems = (isProposer && proposerMode === 'draft') ? draftItems : agendaItems;
  const currentLoading = (isProposer && proposerMode === 'draft') ? draftLoading : agendaLoading;
  const isDraftMode = isProposer && proposerMode === 'draft';

  return (
    <main className="container mx-auto p-4 sm:p-6 lg:p-8">
      {/* Draft Mode - Persistent Banner */}
      {proposerMode === 'draft' && (
        <div className="bg-gradient-to-r from-green-600 to-green-700 text-white rounded-xl p-6 mb-8 shadow-xl sticky top-0 z-10 border-4 border-green-500">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-6">
              <div className="p-3 bg-white/20 rounded-xl backdrop-blur-sm">
                <Edit3 className="w-8 h-8 text-white" />
              </div>
              <div>
                <h3 className="text-2xl font-bold mb-2">🎯 YOU ARE IN DRAFT MODE</h3>
                <p className="text-green-100 text-lg">
                  Strategic proposal workspace - Review the agenda and propose changes at any level
                </p>
              </div>
            </div>
            <Button
              onClick={handleExitDraftMode}
              variant="outline"
              className="bg-white/10 border-white/30 text-white hover:bg-white/20 font-semibold px-6 py-3"
              size="lg"
            >
              <ArrowLeft className="w-5 h-5 mr-2" />
              Exit Draft Mode
            </Button>
          </div>
        </div>
      )}

      {/* Live Mode - Clean Read-Only State */}
      {isProposer && proposerMode === 'live' && (
        <div className="bg-gradient-to-r from-slate-50 to-slate-100 border-2 border-slate-200 rounded-xl p-8 mb-8 shadow-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-6">
              <div className="p-4 bg-slate-200 rounded-xl shadow-sm">
                <Eye className="w-8 h-8 text-slate-700" />
              </div>
              <div>
                <h3 className="text-2xl font-bold text-slate-900 mb-3">Official Live Agenda</h3>
                <p className="text-slate-700 text-lg mb-2">
                  This is the single source of truth - the current official agenda that all attendees see.
                </p>
                <p className="text-slate-600">
                  Read-only view to preserve agenda integrity. Use Draft Mode to propose changes.
                </p>
              </div>
            </div>
            <Button
              onClick={handleEnterDraftMode}
              className="bg-green-600 hover:bg-green-700 text-white font-bold text-lg px-8 py-4 shadow-xl transform hover:scale-105 transition-all duration-200"
              size="lg"
            >
              <Edit3 className="w-6 h-6 mr-3" />
              Enter Draft Mode
            </Button>
          </div>
        </div>
      )}

      {/* Note-Based Proposal System Header */}
      {isProposer && isDraftMode && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 mb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="bg-blue-100 p-2 rounded-full">
                <MessageSquare className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <h3 className="font-semibold text-blue-800">Propose Strategic Changes</h3>
                <p className="text-sm text-blue-600">Add executive-level feedback at any level: overall agenda, specific days, or individual sessions.</p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              {/* Overall Agenda Proposal */}
              <Dialog open={showOverallDialog} onOpenChange={setShowOverallDialog}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm" className="border-blue-300 text-blue-700 hover:bg-blue-100">
                    <MessageSquare className="h-4 w-4 mr-1" />
                    Propose Overall Change
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Propose Overall Agenda Change</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <p className="text-sm text-gray-600">Share your strategic feedback about the entire summit agenda.</p>
                    <Textarea
                      value={proposals.overall}
                      onChange={(e) => setProposals(prev => ({ ...prev, overall: e.target.value }))}
                      placeholder="e.g., 'Suggest adding a central theme connecting all three days' or 'The balance between technical and business sessions feels off'"
                      rows={4}
                    />
                    <div className="flex justify-end space-x-2">
                      <Button variant="outline" onClick={() => setShowOverallDialog(false)}>Cancel</Button>
                      <Button onClick={() => setShowOverallDialog(false)}>Propose Suggestion</Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>

              {/* Submit All Proposals */}
              {hasAnyProposals() && (
                <Button
                  onClick={() => submitNoteProposals.mutate()}
                  disabled={submitNoteProposals.isPending}
                  size="sm"
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  <Send className="h-4 w-4 mr-1" />
                  {submitNoteProposals.isPending ? 'Submitting...' : 'Submit All Proposals'}
                </Button>
              )}
            </div>
          </div>

          {/* Show active proposals count */}
          {hasAnyProposals() && (
            <div className="mt-3 pt-3 border-t border-blue-200">
              <div className="flex items-center text-sm text-blue-700">
                <MessageSquare className="h-4 w-4 mr-1" />
                Active proposals: 
                {proposals.overall && ' Overall agenda'}
                {Object.keys(proposals.days).length > 0 && ` • ${Object.keys(proposals.days).length} day(s)`}
                {Object.keys(proposals.sessions).length > 0 && ` • ${Object.keys(proposals.sessions).length} session(s)`}
              </div>
            </div>
          )}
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

      {/* Action Controls */}
      <div className="flex justify-end items-center mb-8">
        <div className="flex space-x-4">

          {!isDraftMode && (
            <div className="flex space-x-2">
              {canEditContent && (
                <button
                  onClick={() => setIsModalOpen(true)}
                  className="px-6 py-3 text-sm font-medium rounded-lg transition-all duration-200 flex items-center space-x-2 bg-tangoo-primary text-white shadow-md hover:bg-tangoo-primary/90"
                >
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 16 16">
                    <path d="M16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0zM8.5 4.5a.5.5 0 0 0-1 0v3h-3a.5.5 0 0 0 0 1h3v3a.5.5 0 0 0 1 0v-3h3a.5.5 0 0 0 0-1h-3v-3z"/>
                  </svg>
                  <span className="font-semibold">Add Session</span>
                </button>
              )}
              <button
                onClick={handleDownloadPDF}
                className="px-6 py-3 text-sm font-medium rounded-lg transition-all duration-200 flex items-center space-x-2 bg-tangoo-secondary text-white shadow-md hover:bg-tangoo-secondary/90"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 16 16">
                  <path d="M.5 9.9a.5.5 0 0 1 .5.5v2.5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-2.5a.5.5 0 0 1 1 0v2.5a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2v-2.5a.5.5 0 0 1 .5-.5z"/>
                  <path d="M7.646 11.854a.5.5 0 0 0 .708 0l3-3a.5.5 0 0 0-.708-.708L8.5 10.293V1.5a.5.5 0 0 0-1 0v8.793L5.354 8.146a.5.5 0 1 0-.708.708l3 3z"/>
                </svg>
                <span className="font-semibold">Download PDF</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Agenda Content */}
      {currentLoading ? (
        <div className="flex justify-center items-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-tangoo-primary"></div>
        </div>
      ) : isDraftMode ? (
        <AgendaBoard 
          agendaItems={draftItems as any} 
          isReadOnly={true}
          isDraftMode={true}
          proposals={proposals}
          onProposalChange={setProposals}
          showProposalButtons={true}
          singleDayView={singleDayView}
          onDayHeaderClick={handleDayHeaderClick}
          onDaySwitch={handleDaySwitch}
          selectedSession={selectedSession}
          onSessionSelect={setSelectedSession}
        />
      ) : (
        <AgendaBoard 
          agendaItems={currentItems} 
          isReadOnly={proposerMode === 'live'}
          proposals={proposals}
          onProposalChange={setProposals}
          showProposalButtons={isProposer && isDraftMode}
          singleDayView={singleDayView}
          onDayHeaderClick={handleDayHeaderClick}
          onDaySwitch={handleDaySwitch}
          selectedSession={selectedSession}
          onSessionSelect={setSelectedSession}
        />
      )}

      {/* Fixed Side Panel for Session Details */}
      {selectedSession && (
        <div className="fixed inset-y-0 right-0 w-96 bg-white/95 backdrop-blur-sm border-l border-slate-200/60 shadow-2xl z-50 overflow-y-auto">
          {/* Panel Header */}
          <div className="sticky top-0 bg-white/95 backdrop-blur-sm border-b border-slate-200/60 p-6 flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-900">Session Details</h2>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedSession(null)}
              className="p-2 hover:bg-slate-100/80 rounded-lg"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>

          {/* Panel Content */}
          <div className="p-6 space-y-6">
            {/* Session Title */}
            <div>
              <h3 className="text-2xl font-bold text-slate-900 leading-tight">
                {selectedSession.title}
              </h3>
            </div>

            {/* Time Information */}
            <div className="space-y-3">
              <div className="flex items-center space-x-3">
                <Clock className="w-4 h-4 text-slate-500" />
                <div>
                  <div className="text-sm text-slate-500">Start Time</div>
                  <div className="font-medium text-slate-900">
                    {selectedSession.startTime || 'Not set'}
                  </div>
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <Clock className="w-4 h-4 text-slate-500" />
                <div>
                  <div className="text-sm text-slate-500">End Time</div>
                  <div className="font-medium text-slate-900">
                    {selectedSession.endTime || 'Not set'}
                  </div>
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <Calendar className="w-4 h-4 text-slate-500" />
                <div>
                  <div className="text-sm text-slate-500">Duration</div>
                  <div className="font-medium text-slate-900">
                    {selectedSession.duration} minutes
                  </div>
                </div>
              </div>
            </div>

            {/* Learning Objectives */}
            {selectedSession.objectives && (
              <div>
                <h4 className="text-lg font-semibold text-slate-900 mb-3">Learning Objectives</h4>
                <div className="text-slate-700 whitespace-pre-wrap leading-relaxed">
                  {selectedSession.objectives}
                </div>
              </div>
            )}

            {/* Description */}
            {selectedSession.description && (
              <div>
                <h4 className="text-lg font-semibold text-slate-900 mb-3">Description</h4>
                <div className="text-slate-700 whitespace-pre-wrap leading-relaxed">
                  {selectedSession.description}
                </div>
              </div>
            )}

            {/* CTA Buttons */}
            <div className="space-y-3 pt-4 border-t border-slate-200/60">
              <Button 
                className="w-full bg-blue-600 hover:bg-blue-700 text-white flex items-center space-x-2"
                onClick={() => {
                  // Handle edit action
                  console.log('Edit session:', selectedSession.id);
                }}
              >
                <Edit3 className="w-4 h-4" />
                <span>Edit Session</span>
              </Button>
              
              <Button 
                variant="outline"
                className="w-full border-green-200 text-green-700 hover:bg-green-50 flex items-center space-x-2"
                onClick={() => {
                  // Handle view resources action
                  console.log('View resources:', selectedSession.id);
                }}
              >
                <ExternalLink className="w-4 h-4" />
                <span>View Resources</span>
              </Button>
              
              <Button 
                variant="outline"
                className="w-full border-orange-200 text-orange-700 hover:bg-orange-50 flex items-center space-x-2"
                onClick={() => {
                  // Handle comment action
                  console.log('Add comment:', selectedSession.id);
                }}
              >
                <MessageSquare className="w-4 h-4" />
                <span>Add Comment</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Session Modal */}
      <SessionModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
      />
    </main>
  );
}