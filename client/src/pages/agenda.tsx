import { useState, useCallback, useEffect, useRef } from "react";
import AgendaBoard from "@/components/agenda/agenda-board";
import SessionModal from "@/components/agenda/session-modal";
import { VersionSelector } from "@/components/agenda/version-selector";
import { downloadPDF } from "@/lib/pdf-export";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";

import { Button } from "@/components/ui/button";
import { FileText } from "lucide-react";

// Overall suggestion component moved to agenda-board.tsx with proper permission handling

export default function Agenda() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedVersionId, setSelectedVersionId] = useState<number>(1); // Default to version 1
  const [preservedScrollY, setPreservedScrollY] = useState<number | null>(null);
  const { canEditContent, user } = useAuth();
  const queryClient = useQueryClient();

  // Live agenda items with custom fetcher to ensure JSON response (version-aware)
  const { data: agendaItems, isLoading: agendaLoading, refetch, error } = useQuery({
    queryKey: ['/api/agenda', selectedVersionId, refreshKey],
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
    refreshKey 
  });

  // Restore scroll position after data loads
  useEffect(() => {
    if (!agendaLoading && agendaItems && preservedScrollY !== null) {
      console.log('🎯 Restoring scroll position to:', preservedScrollY);
      
      // Force immediate scroll restoration
      window.scrollTo({ top: preservedScrollY, behavior: 'instant' });
      
      // Use a timeout to ensure DOM is fully rendered
      setTimeout(() => {
        window.scrollTo({ top: preservedScrollY, behavior: 'instant' });
      }, 0);
      
      // Clear the preserved scroll position
      setPreservedScrollY(null);
    }
  }, [agendaLoading, agendaItems, preservedScrollY]);

  // Additional effect to handle scroll preservation during loading
  useEffect(() => {
    if (agendaLoading && preservedScrollY !== null) {
      // Maintain scroll position during loading
      window.scrollTo({ top: preservedScrollY, behavior: 'instant' });
    }
  }, [agendaLoading, preservedScrollY]);

  // Force refresh function for child components - only used for session creation
  const forceRefresh = useCallback(async () => {
    console.log('🔄 Parent force refresh triggered for session creation');
    
    // Invalidate cache and force fresh fetch without changing component keys
    await queryClient.invalidateQueries({ queryKey: ['/api/agenda'] });
    await refetch();
  }, [queryClient, refetch]);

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
          // Preserve current scroll position
          const currentScrollY = window.scrollY;
          console.log('💾 Preserving scroll position:', currentScrollY);
          
          // Store scroll position and prevent auto-scroll
          setPreservedScrollY(currentScrollY);
          
          // Use history.pushState to prevent browser scroll restoration
          const currentState = window.history.state;
          window.history.replaceState(
            { ...currentState, scrollY: currentScrollY }, 
            '', 
            window.location.href
          );
          
          setSelectedVersionId(newVersionId);
        }}
      />

      {/* Agenda Content */}
      {agendaLoading ? (
        <div className="flex justify-center items-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-tangoo-primary"></div>
        </div>
      ) : (
        <AgendaBoard 
          agendaItems={agendaItems} 
          isReadOnly={false}
          onAddSession={() => setIsModalOpen(true)}
          onDownloadPDF={handleDownloadPDF}
          onDataChange={() => {
            console.log('🔄 AgendaBoard data change - background refresh only');
            // No visual refresh - let React Query handle updates smoothly
          }}
          selectedVersionId={selectedVersionId}
          onVersionChange={setSelectedVersionId}
        />
      )}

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