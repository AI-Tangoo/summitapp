import { useState } from "react";
import AgendaBoard from "@/components/agenda/agenda-board";
import SessionModal from "@/components/agenda/session-modal";
import { downloadPDF } from "@/lib/pdf-export";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";

import { Button } from "@/components/ui/button";
import { FileText } from "lucide-react";

// Overall suggestion component moved to agenda-board.tsx with proper permission handling

export default function Agenda() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { canEditContent, user, isProposer } = useAuth();

  // Live agenda items
  const { data: agendaItems, isLoading: agendaLoading } = useQuery({
    queryKey: ['/api/agenda'],
  });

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
    <div className="min-h-screen bg-tangoo-neutral">
      {/* Unified Sticky Header Container */}
      <div className="sticky top-0 z-50 bg-white shadow-sm">
        {/* Navigation Header */}
        <header className="bg-white shadow-sm border-b border-gray-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-gradient-to-br from-tangoo-primary to-tangoo-secondary rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M10 2L3 7v11a1 1 0 001 1h3v-8h6v8h3a1 1 0 001-1V7l-7-5z"/>
                  </svg>
                </div>
                <span className="text-xl font-bold text-gray-900">Tangoo Sync Summit 2025</span>
              </div>
              
              <nav className="hidden md:flex items-center space-x-8">
                <a href="/" className="text-gray-700 hover:text-tangoo-primary transition-colors">Home</a>
                <a href="/agenda" className="bg-tangoo-primary text-white px-4 py-2 rounded-lg font-medium">Agenda Planner</a>
                <a href="/speakers" className="text-gray-700 hover:text-tangoo-primary transition-colors">Speakers</a>
                <a href="/proposals" className="text-gray-700 hover:text-tangoo-primary transition-colors">Proposals</a>
                <a href="/admin" className="text-gray-700 hover:text-tangoo-primary transition-colors">Admin</a>
                <div className="flex items-center space-x-2">
                  <span className="text-sm text-gray-600">EG</span>
                  <a href="/api/logout" className="text-gray-700 hover:text-tangoo-primary transition-colors">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/>
                    </svg>
                  </a>
                </div>
              </nav>
            </div>
          </div>
        </header>

        {/* Introduction Section */}
        <section className="bg-white px-8 py-6 text-center border-b border-gray-100">
          <h2 className="text-3xl font-bold text-tangoo-primary">ETNA RISING</h2>
          <p className="mt-4 max-w-4xl mx-auto text-slate-600">
            This September, from the 9th to the 13th in Sicily, on the slopes of Europe's most unpredictable volcano, a team of brave Tangooers and select partners will come together. They came for alignment, but they'll leave as a team forged in fire.
          </p>
        </section>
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
          onAddSession={() => setIsModalOpen(true)}
          onDownloadPDF={handleDownloadPDF}
        />
      )}

      {/* Session Modal */}
      <SessionModal 
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
      />
    </div>
  );
}