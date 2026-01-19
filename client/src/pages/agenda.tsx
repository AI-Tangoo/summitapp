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
  const [selectedVersionId, setSelectedVersionId] = useState<number | undefined>(undefined);
  const [preservedScrollY, setPreservedScrollY] = useState<number | undefined>(undefined);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const { canEditContent, user, isSummitViewer, isAuthenticated, canViewContent, isLoading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  
  // CRITICAL: Determine public viewer status IMMEDIATELY and consistently
  // Public viewer = not authenticated (includes loading state for safety)
  const isPublicViewer = !isAuthenticated;
  
  // Debug logging for public viewer detection
  console.log('🔍 Agenda: Auth state:', { 
    isAuthenticated, 
    authLoading, 
    isPublicViewer, 
    isSummitViewer,
    hasUser: !!user 
  });
  
  // Use public endpoints for unauthenticated users, authenticated endpoints for logged-in users
  const versionsEndpoint = isPublicViewer 
    ? '/api/agenda/versions/public' 
    : '/api/agenda/versions';
  
  const agendaEndpoint = isPublicViewer
    ? '/api/agenda/public'
    : '/api/agenda';

  // Fetch available versions to set default selection
  // Uses public endpoint for unauthenticated users, authenticated endpoint for logged-in users
  const { data: availableVersions, isLoading: versionsLoading, error: versionsError } = useQuery<any[]>({
    queryKey: [versionsEndpoint],
    enabled: true, // Always enabled - uses appropriate endpoint based on auth state
    queryFn: async () => {
      console.log('📥 Fetching versions from:', versionsEndpoint, 'isPublicViewer:', isPublicViewer);
      const response = await fetch(versionsEndpoint, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          'Cache-Control': 'no-cache',
        },
        // CRITICAL: Only include credentials for authenticated users
        ...(isPublicViewer ? {} : { credentials: 'include' as RequestCredentials }),
      });
      
      if (!response.ok) {
        console.error('❌ Versions fetch failed:', response.status, versionsEndpoint);
        // Return empty array instead of throwing for public viewers
        if (isPublicViewer && response.status === 401) {
          return [];
        }
        throw new Error(`HTTP ${response.status}`);
      }
      
      const data = await response.json();
      console.log('✅ Versions fetched:', Array.isArray(data) ? data.length : 'not array');
      return Array.isArray(data) ? data : [];
    },
  });

  // Set default version to first in sort order when versions are loaded
  React.useEffect(() => {
    if (Array.isArray(availableVersions) && availableVersions.length > 0 && selectedVersionId === undefined) {
      // Sort by sortOrder, then by id as fallback, and select the first one
      const sortedVersions = [...availableVersions].sort((a: any, b: any) => {
        if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
        return a.id - b.id;
      });
      setSelectedVersionId(sortedVersions[0].id);
    }
  }, [availableVersions, selectedVersionId]);

  // Live agenda items with version-specific query key to prevent version mismatch
  // Only fetch when selectedVersionId is defined to prevent duplicate fetches
  const { data: agendaItems, isLoading: agendaLoading, refetch, error } = useQuery({
    queryKey: [agendaEndpoint, selectedVersionId],
    enabled: !!selectedVersionId, // Don't fetch until version is selected - prevents duplicate data
    queryFn: async () => {
      console.log('🔄 Fetching agenda data - endpoint:', agendaEndpoint, 'version:', selectedVersionId, 'isPublicViewer:', isPublicViewer);
      const timestamp = Date.now();
      const versionParam = selectedVersionId ? `?versionId=${selectedVersionId}&_t=${timestamp}` : `?_t=${timestamp}`;
      const response = await fetch(`${agendaEndpoint}${versionParam}`, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          'Cache-Control': 'no-cache',
        },
        // Only include credentials for authenticated users
        ...(isPublicViewer ? {} : { credentials: 'include' as RequestCredentials }),
      });
      
      if (!response.ok) {
        return []
        //throw new Error(`HTTP ${response.status}: ${response.statusText}`);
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
      
      // Complete the transition immediately to restore full opacity
      setIsTransitioning(false);
      
      // Then restore scroll position if needed
      if (preservedScrollY !== undefined) {
        setTimeout(() => {
          console.log('🎯 Restoring scroll position to:', preservedScrollY);
          window.scrollTo({
            top: preservedScrollY,
            behavior: 'instant'
          });
          setPreservedScrollY(undefined);
        }, 50);
      }
    }
  }, [agendaLoading, agendaItems, isTransitioning, preservedScrollY]);

  // Prevent scroll jumps during loading by maintaining scroll position
  useEffect(() => {
    if (agendaLoading && preservedScrollY !== undefined) {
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
    await queryClient.invalidateQueries({ queryKey: [agendaEndpoint, selectedVersionId] });
    await refetch();
  }, [queryClient, refetch, selectedVersionId, agendaEndpoint]);

  const handleDownloadPDF = async () => {
    try {
      // Fetch fresh data directly from API with cache-busting timestamp and version
      const timestamp = Date.now();
      const versionParam = selectedVersionId ? `?versionId=${selectedVersionId}&_t=${timestamp}` : `?_t=${timestamp}`;
      const response = await fetch(`${agendaEndpoint}${versionParam}`, {
        cache: 'no-cache',
        headers: {
          'Cache-Control': 'no-cache',
        },
        // Only include credentials for authenticated users
        ...(isPublicViewer ? {} : { credentials: 'include' as RequestCredentials }),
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
    <main className="container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">
      {/* Introduction Section - Hero Dark Glass Theme */}
      <section className="liquid-glass-container p-8 mb-8 text-center">
        <h2 className="text-3xl font-bold text-white" style={{ fontWeight: 700 }}>Summit Topics Overview</h2>
        <p className="mt-4 max-w-4xl mx-auto" style={{ color: 'rgba(233, 213, 255, 0.9)' }}>
          The 2026 Summit brings together the entire Tangoo team for a program of strategic sessions, leadership conversations, practical AI learning, and team-building experiences. Everything contributes to one shared goal: strengthening clarity, connection, and capability as we enter 2026.
        </p>
      </section>

      {/* Version Selector - Only visible to super_admin users */}
      {user?.role === 'super_admin' && (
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
          externalVersions={availableVersions || []}
          isPublicViewer={isPublicViewer}
        />
      )}

      {/* Mobile Overall Suggestion Button for Contributors */}
      <div className="block md:hidden mb-6 mx-4">
        <MobileOverallSuggestionDialog />
      </div>

      {/* Agenda Content with smooth tile transitions */}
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
        isTransitioning={isTransitioning}
      />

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