import React, { useState, useCallback, useEffect, useRef } from "react";
import AgendaBoard from "@/components/agenda/agenda-board";
import SessionModal from "@/components/agenda/session-modal";
import { VersionSelector } from "@/components/agenda/version-selector";
import { downloadPDF } from "@/lib/pdf-export";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";

import { Button } from "@/components/ui/button";
import { FileText, MessageSquare } from "lucide-react";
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
  const [selectedVersionId, setSelectedVersionId] = useState<number | null>(null);
  const [preservedScrollY, setPreservedScrollY] = useState<number | null>(null);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const { canEditContent, user } = useAuth();
  const queryClient = useQueryClient();

  // Fetch available versions to set default selection
  const { data: availableVersions } = useQuery({
    queryKey: ['/api/agenda/versions'],
    enabled: !!user,
  });

  // Set default version to first in sort order when versions are loaded
  React.useEffect(() => {
    if (availableVersions && availableVersions.length > 0 && selectedVersionId === null) {
      // Sort by sortOrder, then by id as fallback, and select the first one
      const sortedVersions = [...availableVersions].sort((a, b) => {
        if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
        return a.id - b.id;
      });
      setSelectedVersionId(sortedVersions[0].id);
    }
  }, [availableVersions, selectedVersionId]);

  // Live agenda items with version-specific query key to prevent version mismatch
  const { data: agendaItems, isLoading: agendaLoading, refetch, error } = useQuery({
    queryKey: ['/api/agenda', selectedVersionId],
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

  // Handle smooth scroll restoration and transition completion
  useEffect(() => {
    if (!agendaLoading && agendaItems && isTransitioning) {
      console.log('🎯 Version data loaded, completing transition');
      
      // Wait for calendar to fully render, then restore scroll position
      setTimeout(() => {
        if (preservedScrollY !== null) {
          console.log('🎯 Restoring scroll position to:', preservedScrollY);
          window.scrollTo({
            top: preservedScrollY,
            behavior: 'instant' // Use instant to prevent additional scrolling animations
          });
          setPreservedScrollY(null);
        }
        
        // Complete the transition
        setIsTransitioning(false);
      }, 100); // Reduced timing for faster completion
    }
  }, [agendaLoading, agendaItems, isTransitioning, preservedScrollY]);

  // Prevent scroll jumps during loading by maintaining scroll position
  useEffect(() => {
    if (agendaLoading && preservedScrollY !== null) {
      // Lock scroll position during loading to prevent jumps
      window.scrollTo({
        top: preservedScrollY,
        behavior: 'instant'
      });
    }
  }, [agendaLoading, preservedScrollY]);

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
    <main className="container mx-auto p-4 sm:p-6 lg:p-8">
      {/* Introduction Section */}
      <section className="bg-white p-6 rounded-lg shadow mb-8 text-center">
        <h2 className="text-3xl font-bold text-tangoo-primary">ETNA RISING</h2>
        <p className="mt-4 max-w-4xl mx-auto text-slate-600">
          This September, from the 9th to the 13th in Sicily, on the slopes of Europe's most unpredictable volcano, a team of brave Tangooers and select partners will come together. They came for alignment, but they'll leave as a team forged in fire.
        </p>
      </section>

      {/* Version Selector */}
      <VersionSelector 
        selectedVersionId={selectedVersionId}
        onVersionChange={(newVersionId) => {
          // Preserve current scroll position and start transition
          const currentScrollY = window.scrollY;
          console.log('🔄 Starting smooth version transition:', newVersionId, 'from scroll position:', currentScrollY);
          setPreservedScrollY(currentScrollY);
          setIsTransitioning(true);
          
          // Change version - React Query will automatically refetch with new key
          setSelectedVersionId(newVersionId);
        }}
      />

      {/* Mobile Overall Suggestion Button for Contributors */}
      <div className="block md:hidden mb-6 mx-4">
        <MobileOverallSuggestionDialog />
      </div>

      {/* Agenda Content with position-preserving transition */}
      <div className="relative">
        {/* Loading overlay during transition */}
        {(agendaLoading || isTransitioning) && (
          <div className="absolute inset-0 bg-white/80 backdrop-blur-sm z-10 flex justify-center items-center">
            <div className="flex items-center space-x-3">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              <span className="text-blue-600 font-medium">
                {isTransitioning ? 'Switching version...' : 'Loading...'}
              </span>
            </div>
          </div>
        )}
        
        {/* Always render AgendaBoard to maintain layout */}
        <div 
          className={`transition-opacity duration-300 ${
            agendaLoading || isTransitioning ? 'opacity-30' : 'opacity-100'
          }`}
        >
          <AgendaBoard 
            agendaItems={agendaItems || []} 
            isReadOnly={false}
            onAddSession={() => setIsModalOpen(true)}
            onDownloadPDF={handleDownloadPDF}
            onDataChange={() => {
              console.log('🔄 AgendaBoard data change - background refresh only');
            }}
            selectedVersionId={selectedVersionId}
            onVersionChange={setSelectedVersionId}
          />
        </div>
      </div>

      {/* Session Modal - pass selectedVersionId */}
      <SessionModal 
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSessionCreated={forceRefresh}
        selectedVersionId={selectedVersionId}
      />
    </main>
  );
}