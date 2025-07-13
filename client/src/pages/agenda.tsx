import { useState, useEffect } from "react";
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
  const [isHeaderHidden, setIsHeaderHidden] = useState(false);
  const { canEditContent, user, isProposer } = useAuth();

  // Live agenda items
  const { data: agendaItems, isLoading: agendaLoading } = useQuery({
    queryKey: ['/api/agenda'],
  });

  // Scroll detection for header animation
  useEffect(() => {
    const handleScroll = () => {
      const scrollPosition = window.scrollY;
      const introSectionHeight = 150; // Height threshold for hiding intro
      
      // Hide header when scrolled past intro section with some buffer
      setIsHeaderHidden(scrollPosition > introSectionHeight);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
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
      {/* Introduction Section with Smooth Sliding Animation */}
      <section className={`bg-white p-6 rounded-lg shadow mb-8 text-center transition-all duration-500 ease-in-out transform ${
        isHeaderHidden 
          ? '-translate-y-full opacity-0 pointer-events-none' 
          : 'translate-y-0 opacity-100 pointer-events-auto'
      }`}>
        <h2 className="text-3xl font-bold text-tangoo-primary">ETNA RISING</h2>
        <p className="mt-4 max-w-4xl mx-auto text-slate-600">
          This September, from the 9th to the 13th in Sicily, on the slopes of Europe's most unpredictable volcano, a team of brave Tangooers and select partners will come together. They came for alignment, but they'll leave as a team forged in fire.
        </p>
      </section>



      {/* Agenda Content with Margin Compensation */}
      <div className={`transition-all duration-500 ease-in-out ${
        isHeaderHidden ? '-mt-32' : 'mt-0'
      }`}>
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
      </div>

      {/* Session Modal */}
      <SessionModal 
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
      />
    </main>
  );
}