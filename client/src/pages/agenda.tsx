import { useState, useCallback, useEffect, useRef } from "react";
import AgendaBoard from "@/components/agenda/agenda-board";
import SessionModal from "@/components/agenda/session-modal";
import { VersionSelector } from "@/components/agenda/version-selector";
import { downloadPDF } from "@/lib/pdf-export";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import type { AgendaVersion } from "@shared/schema";

import { Button } from "@/components/ui/button";
import { FileText, MessageSquare, Plus } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger 
} from '@/components/ui/dialog';

// Mobile Overall Suggestion Dialog Component
function MobileOverallSuggestionDialog() {
  const [suggestion, setSuggestion] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  // Only show for contributors
  if (!user?.role || !['contributor'].includes(user.role)) {
    return null;
  }

  const submitSuggestionMutation = useMutation({
    mutationFn: async (suggestionData: any) => {
      const response = await fetch("/api/suggestions", {
        method: "POST",
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(suggestionData),
      });
      
      if (!response.ok) {
        throw new Error('Failed to submit suggestion');
      }
      
      return response.json();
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
        <Button
          variant="outline"
          className="w-full border-blue-400/60 text-blue-700 bg-gradient-to-r from-blue-50 to-indigo-50 hover:from-blue-600 hover:to-indigo-600 hover:text-white hover:border-blue-500/80 transition-all duration-300 hover:shadow-lg"
        >
          <MessageSquare className="w-4 h-4 mr-2" />
          Suggest Overall Changes
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md mx-4">
        <DialogHeader>
          <DialogTitle>Overall Agenda Suggestion</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <Textarea
            placeholder="Share your suggestions for the overall summit agenda structure, timing, or content..."
            value={suggestion}
            onChange={(e) => setSuggestion(e.target.value)}
            className="min-h-[120px]"
          />
          <Button 
            onClick={handleSubmit} 
            className="w-full bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-700 hover:via-indigo-700 hover:to-blue-800 text-white shadow-lg hover:shadow-xl transition-all duration-300"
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
  // Removed refreshKey - using stable query key to prevent component unmounting
  const [selectedVersionId, setSelectedVersionId] = useState<number | null>(null); // Will be set to first version
  const [preservedScrollY, setPreservedScrollY] = useState<number | null>(null);
  const [isTransitioning, setIsTransitioning] = useState(false); // Track version transitions
  const [showStickyHeader, setShowStickyHeader] = useState(false);
  const { canEditContent, user } = useAuth();
  const queryClient = useQueryClient();

  // Fetch versions to determine the default version
  const { data: versions = [] } = useQuery<AgendaVersion[]>({
    queryKey: ['/api/agenda/versions'],
    queryFn: async () => {
      const timestamp = Date.now();
      const response = await fetch(`/api/agenda/versions?_t=${timestamp}`, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache'
        },
        credentials: 'include',
        cache: 'no-cache'
      });
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      return await response.json();
    },
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: true,
    refetchOnWindowFocus: false,
  });

  // Set selectedVersionId to first version when versions are loaded
  useEffect(() => {
    if (versions.length > 0 && selectedVersionId === null) {
      const firstVersion = versions[0];
      console.log('🎯 Setting default version to first in list:', firstVersion.id, firstVersion.name);
      setSelectedVersionId(firstVersion.id);
    }
  }, [versions, selectedVersionId]);

  // Live agenda items with version-aware query key
  const { data: agendaItems, isLoading: agendaLoading, refetch, error } = useQuery({
    queryKey: ['/api/agenda', selectedVersionId],
    enabled: selectedVersionId !== null, // Only run when we have a version selected
    queryFn: async () => {
      console.log('🔄 Custom fetch for agenda data - timestamp:', Date.now(), 'version:', selectedVersionId);
      const timestamp = Date.now();
      const versionParam = selectedVersionId ? `&versionId=${selectedVersionId}` : '';
      const response = await fetch(`/api/agenda?_t=${timestamp}${versionParam}`, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache'
        },
        credentials: 'include',
        cache: 'no-cache'
      });
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error(`Expected JSON, got ${contentType}`);
      }
      
      const data = await response.json();
      console.log('📋 Successfully fetched agenda:', Array.isArray(data) ? data.length : typeof data, 'for version:', selectedVersionId);
      
      return Array.isArray(data) ? data : [];
    },
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: true,
    refetchOnWindowFocus: false,
  });

  // Debug logging
  console.log('Agenda query state:', { 
    isLoading: agendaLoading, 
    itemsCount: Array.isArray(agendaItems) ? agendaItems.length : 'NOT_ARRAY',
    hasData: !!agendaItems,
    dataType: typeof agendaItems,
    error: error?.message,
    selectedVersionId 
  });

  // Sticky header scroll detection
  useEffect(() => {
    const handleScroll = () => {
      const scrollY = window.scrollY;
      setShowStickyHeader(scrollY > 300);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Handle smooth scroll restoration without transitions
  useEffect(() => {
    if (!agendaLoading && agendaItems && preservedScrollY !== null) {
      console.log('🎯 Restoring scroll position to:', preservedScrollY);
      
      setTimeout(() => {
        window.scrollTo({
          top: preservedScrollY,
          behavior: 'instant'
        });
        
        setPreservedScrollY(null);
      }, 100);
    }
  }, [agendaLoading, agendaItems, preservedScrollY]);

  // Force refresh function for child components - only used for session creation
  const forceRefresh = useCallback(async () => {
    console.log('🔄 Parent force refresh triggered for session creation');
    
    // Invalidate cache and force fresh fetch without changing component keys
    await queryClient.invalidateQueries({ queryKey: ['/api/agenda', selectedVersionId] });
    await refetch();
  }, [queryClient, refetch, selectedVersionId]);

  const handleDownloadPDF = async () => {
    try {
      // Fetch fresh data directly from API with cache-busting timestamp and version
      const timestamp = Date.now();
      const versionParam = selectedVersionId ? `&versionId=${selectedVersionId}` : '';
      const response = await fetch(`/api/agenda?_t=${timestamp}${versionParam}`, {
        cache: 'no-cache',
        headers: {
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache'
        }
      });
      if (!response.ok) {
        throw new Error('Failed to fetch agenda data');
      }
      const freshAgendaItems = await response.json();
      console.log('Fresh agenda data fetched for PDF:', freshAgendaItems.length, 'items for version:', selectedVersionId);
      
      // Log first item to verify we have latest data
      if (freshAgendaItems.length > 0) {
        console.log('Sample item data:', freshAgendaItems[0]);
      }
      
      await downloadPDF(freshAgendaItems);
    } catch (error) {
      console.error('Error fetching fresh agenda data for PDF:', error);
      // Fallback to cached data if API call fails
      if (agendaItems) {
        await downloadPDF(agendaItems);
      }
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Fixed Header for Desktop - Shows on scroll */}
      <div className={`hidden md:block fixed top-20 left-0 right-0 z-50 bg-white shadow-lg border-b border-gray-200 transition-transform duration-300 ${
        showStickyHeader ? 'translate-y-0' : '-translate-y-full'
      }`}>
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-6">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-xl flex items-center justify-center shadow-lg">
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 002 2z" />
                  </svg>
                </div>
                <div>
                  <h1 className="text-xl font-bold text-slate-900 tracking-tight">Tangoo Sync Summit 2025</h1>
                  <p className="text-sm text-slate-600">Strategic Planning Calendar</p>
                </div>
              </div>
            </div>
            
            <div className="flex items-center space-x-3">
              {canEditContent && (
                <Button
                  onClick={() => setIsModalOpen(true)}
                  className="bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-700 hover:via-indigo-700 hover:to-blue-800 text-white shadow-lg hover:shadow-xl transition-all duration-300"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Add Session
                </Button>
              )}
              <Button
                onClick={handleDownloadPDF}
                variant="outline"
                className="border-blue-400/60 text-blue-700 bg-white hover:bg-gradient-to-r hover:from-blue-600 hover:to-indigo-600 hover:text-white hover:border-blue-500/80 transition-all duration-300 hover:shadow-lg"
              >
                <FileText className="w-4 h-4 mr-2" />
                Download PDF
              </Button>
            </div>
          </div>
        </div>
      </div>

    <main className="container mx-auto p-4 sm:p-6 lg:p-8">
      {/* Version Selector */}
      {selectedVersionId !== null && (
        <VersionSelector 
          selectedVersionId={selectedVersionId}
          onVersionChange={async (newVersionId) => {
            // Preserve current scroll position
            const currentScrollY = window.scrollY;
            console.log('💾 Preserving scroll position:', currentScrollY);
            setPreservedScrollY(currentScrollY);
            
            // Start transition animation
            setIsTransitioning(true);
            
            // Change version and trigger smooth data refresh
            setSelectedVersionId(newVersionId);
            
            // Small delay to allow transition animation to show
            setTimeout(async () => {
              await refetch();
              setIsTransitioning(false);
            }, 200);
          }}
        />
      )}

      {/* Mobile Overall Suggestion Button for Contributors */}
      <div className="block md:hidden mb-6 mx-4">
        <MobileOverallSuggestionDialog />
      </div>

      {/* Agenda Content - Smooth transitions without loading states */}
      {selectedVersionId === null ? (
        <div className="flex justify-center items-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      ) : (
        <div className={`transition-all duration-300 ${isTransitioning ? 'opacity-60 scale-[0.98]' : 'opacity-100 scale-100'}`}>
          <AgendaBoard 
            agendaItems={agendaItems || []} 
            isReadOnly={false}
            onAddSession={() => setIsModalOpen(true)}
            onDownloadPDF={handleDownloadPDF}
            onDataChange={async () => {
              console.log('🔄 AgendaBoard data change - silent background refresh');
              // Silent refresh for optimistic updates - no visual disruption
              await queryClient.invalidateQueries({ queryKey: ['/api/agenda', selectedVersionId] });
            }}
            selectedVersionId={selectedVersionId}
            onVersionChange={setSelectedVersionId}
            isTransitioning={isTransitioning}
          />
        </div>
      )}

      {/* Session Modal - pass selectedVersionId */}
      {selectedVersionId !== null && (
        <SessionModal 
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onSessionCreated={forceRefresh}
          selectedVersionId={selectedVersionId}
        />
      )}
    </main>
    </div>
  );
}