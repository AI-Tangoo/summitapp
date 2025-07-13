import { useState, useEffect, useRef } from "react";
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
  const [isHeaderSticky, setIsHeaderSticky] = useState(false);
  const { canEditContent, user, isProposer } = useAuth();
  const headerRef = useRef<HTMLDivElement>(null);
  const stickyAnchorRef = useRef<HTMLDivElement>(null);

  // Live agenda items
  const { data: agendaItems, isLoading: agendaLoading } = useQuery({
    queryKey: ['/api/agenda'],
  });

  // Sticky header logic
  useEffect(() => {
    const handleScroll = () => {
      if (stickyAnchorRef.current) {
        const rect = stickyAnchorRef.current.getBoundingClientRect();
        setIsHeaderSticky(rect.top <= 0);
      }
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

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

      {/* Sticky anchor - this is where we detect when to make header sticky */}
      <div ref={stickyAnchorRef} className="h-0"></div>

      {/* Sticky Header */}
      <div 
        ref={headerRef}
        className={`
          transition-all duration-200 z-50
          ${isHeaderSticky 
            ? 'fixed top-0 left-0 right-0 bg-white shadow-md border-b border-slate-200' 
            : 'relative bg-transparent'
          }
        `}
      >
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          {/* Action Controls */}
          <div className={`flex justify-between items-center ${isHeaderSticky ? 'py-4' : 'py-0 mb-8'}`}>
            <div className="flex space-x-2">
              {/* Overall suggestion moved to agenda board component */}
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
        </div>
      </div>

      {/* Spacer when header is sticky to prevent content jump */}
      {isHeaderSticky && <div style={{ height: headerRef.current?.offsetHeight || 64 }}></div>}

      {/* Agenda Content */}
      {agendaLoading ? (
        <div className="flex justify-center items-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-tangoo-primary"></div>
        </div>
      ) : (
        <AgendaBoard 
          agendaItems={agendaItems} 
          isReadOnly={false}
          isHeaderSticky={isHeaderSticky}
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