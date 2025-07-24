import { useState, useCallback } from "react";
import AgendaBoard from "@/components/agenda/agenda-board";
import SessionModal from "@/components/agenda/session-modal";
import ContextualTimeEditor from "@/components/agenda/contextual-time-editor";
import { downloadPDF } from "@/lib/pdf-export";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/queryClient";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FileText, GitBranch, CheckCircle } from "lucide-react";

// Overall suggestion component moved to agenda-board.tsx with proper permission handling

export default function Agenda() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editSession, setEditSession] = useState<any>(null);
  const [contextualTimeEditor, setContextualTimeEditor] = useState<{
    isOpen: boolean;
    session: any;
    activeVersion: 'v1' | 'v2';
  }>({ isOpen: false, session: null, activeVersion: 'v1' });
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedVersion, setSelectedVersion] = useState<'compare' | 'v1' | 'v2'>('compare');
  const { canEditContent, user, isAdmin } = useAuth();
  const queryClient = useQueryClient();

  // Live agenda items with versioning support
  const { data: agendaItems, isLoading: agendaLoading, refetch, error } = useQuery({
    queryKey: selectedVersion === 'compare' ? ['/api/agenda', refreshKey] : [`/api/agenda/version/${selectedVersion}`, refreshKey],
    queryFn: async () => {
      console.log('🔄 Custom fetch for agenda data - version:', selectedVersion, 'timestamp:', Date.now());
      const timestamp = Date.now();
      const url = selectedVersion === 'compare' 
        ? `/api/agenda?_t=${timestamp}`
        : `/api/agenda/version/${selectedVersion}?_t=${timestamp}`;
      
      const response = await fetch(url, {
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
      console.log(`📋 Successfully fetched agenda for ${selectedVersion}:`, Array.isArray(data) ? data.length : typeof data);
      
      return Array.isArray(data) ? data : [];
    },
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: true,
    refetchOnWindowFocus: false,
  });

  // Get finalization status
  const { data: finalization } = useQuery<{
    id: number;
    finalizedVersion: string;
    finalizedBy: string;
    finalizedAt: string;
    isActive: boolean;
  } | null>({
    queryKey: ['/api/agenda/finalization'],
    refetchOnMount: true,
  });

  // Finalize agenda mutation
  const finalizeMutation = useMutation({
    mutationFn: async (version: 'v1' | 'v2') => {
      return await apiRequest(`/api/agenda/finalize`, {
        method: 'POST',
        body: JSON.stringify({ version }),
        headers: { 'Content-Type': 'application/json' },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/agenda/finalization'] });
      queryClient.invalidateQueries({ queryKey: ['/api/agenda'] });
    },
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

  // Force refresh function for child components
  const forceRefresh = useCallback(async () => {
    console.log('🔄 Parent force refresh triggered');
    setRefreshKey(prev => prev + 1);
    
    // Clear all cache and force fresh fetch
    queryClient.clear();
    await queryClient.invalidateQueries({ queryKey: ['/api/agenda'] });
    await refetch();
    
    // Force component re-render
    setTimeout(() => setRefreshKey(prev => prev + 1), 100);
  }, [queryClient, refetch]);

  const handleDownloadPDF = async () => {
    try {
      // Fetch fresh data directly from API with cache-busting timestamp
      const timestamp = Date.now();
      const response = await fetch(`/api/agenda?_t=${timestamp}`, {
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
      console.log('Fresh agenda data fetched for PDF:', freshAgendaItems.length, 'items');
      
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

      {/* Version Control Section */}
      <section className="bg-white p-4 rounded-lg shadow mb-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <GitBranch className="h-5 w-5 text-tangoo-primary" />
              <span className="font-medium">Version:</span>
            </div>
            <div className="flex gap-2">
              <Button
                variant={selectedVersion === 'compare' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSelectedVersion('compare')}
              >
                Compare Versions
              </Button>
              <Button
                variant={selectedVersion === 'v1' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSelectedVersion('v1')}
              >
                Version 1
              </Button>
              <Button
                variant={selectedVersion === 'v2' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSelectedVersion('v2')}
              >
                Version 2
              </Button>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            {finalization && (
              <Badge variant="outline" className="flex items-center gap-1">
                <CheckCircle className="h-3 w-3" />
                Finalized: {finalization.finalizedVersion.toUpperCase()}
              </Badge>
            )}
            
            {isAdmin && !finalization && (
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => finalizeMutation.mutate('v1')}
                  disabled={finalizeMutation.isPending}
                >
                  Finalize V1
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => finalizeMutation.mutate('v2')}
                  disabled={finalizeMutation.isPending}
                >
                  Finalize V2
                </Button>
              </div>
            )}
          </div>
        </div>
      </section>



      {/* Agenda Content */}
      {agendaLoading ? (
        <div className="flex justify-center items-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-tangoo-primary"></div>
        </div>
      ) : (
        <AgendaBoard 
          key={`agenda-board-${refreshKey}`}
          agendaItems={agendaItems} 
          isReadOnly={false}
          onAddSession={() => setIsModalOpen(true)}
          onEditSession={(session) => setEditSession(session)}
          onContextualTimeEdit={(session, activeVersion) => {
            setContextualTimeEditor({
              isOpen: true,
              session,
              activeVersion
            });
          }}
          currentVersion={selectedVersion}
          onDownloadPDF={handleDownloadPDF}
          onDataChange={() => {
            console.log('🔄 AgendaBoard data change - background refresh only');
            // No visual refresh - let React Query handle updates smoothly
          }}
        />
      )}

      {/* Session Modal */}
      <SessionModal 
        isOpen={isModalOpen || !!editSession}
        onClose={() => {
          setIsModalOpen(false);
          setEditSession(null);
        }}
        onSessionCreated={forceRefresh}
        editSession={editSession}
        currentVersion={selectedVersion}
      />

      {/* Contextual Time Editor */}
      <ContextualTimeEditor
        isOpen={contextualTimeEditor.isOpen}
        onClose={() => setContextualTimeEditor({ isOpen: false, session: null, activeVersion: 'v1' })}
        session={contextualTimeEditor.session}
        activeVersion={contextualTimeEditor.activeVersion}
      />
    </main>
  );
}