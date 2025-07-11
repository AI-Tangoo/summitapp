import { useState } from "react";
import AgendaBoard from "@/components/agenda/agenda-board";
import SessionModal from "@/components/agenda/session-modal";
import { downloadPDF, downloadJSON } from "@/lib/pdf-export";
import { useQuery } from "@tanstack/react-query";

export default function Agenda() {
  const [viewMode, setViewMode] = useState<'single' | 'full'>('single');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const handleDownloadPDF = async () => {
    if (agendaItems) {
      await downloadPDF(agendaItems);
    }
    setIsDropdownOpen(false);
  };

  const { data: agendaItems, isLoading } = useQuery({
    queryKey: ['/api/agenda'],
    queryFn: async () => {
      const response = await fetch('/api/agenda');
      if (!response.ok) throw new Error('Failed to fetch agenda');
      return response.json();
    }
  });

  const handleDownloadJSON = () => {
    if (agendaItems) {
      downloadJSON(agendaItems);
    }
    setIsDropdownOpen(false);
  };

  return (
    <main className="container mx-auto p-4 sm:p-6 lg:p-8">
      {/* Disclaimer Note */}
      <div className="bg-amber-100 border-l-4 border-amber-500 text-amber-700 p-4 rounded-md mb-8 shadow" role="alert">
        <p className="font-bold">Heads up!</p>
        <p>This interactive planner is for real-time collaboration during meetings. Changes are not saved automatically. To keep your final version, please use the download option.</p>
      </div>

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
          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center space-x-2 bg-tangoo-primary text-white font-semibold px-4 py-2 rounded-lg shadow hover:bg-opacity-90 transition-all"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16">
              <path d="M16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0zM8.5 4.5a.5.5 0 0 0-1 0v3h-3a.5.5 0 0 0 0 1h3v3a.5.5 0 0 0 1 0v-3h3a.5.5 0 0 0 0-1h-3v-3z"/>
            </svg>
            <span>Add Session</span>
          </button>
          <div className="relative">
            <button
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              className="bg-tangoo-secondary text-white font-semibold px-4 py-2 rounded-lg shadow hover:bg-opacity-90 transition-all"
            >
              Download Agenda
            </button>
            {isDropdownOpen && (
              <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-xl z-20">
                <button
                  onClick={handleDownloadPDF}
                  className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                >
                  Download as PDF
                </button>
                <button
                  onClick={handleDownloadJSON}
                  className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                >
                  Download as JSON
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Agenda Board */}
      {isLoading ? (
        <div className="flex justify-center items-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-tangoo-primary"></div>
        </div>
      ) : (
        <AgendaBoard viewMode={viewMode} agendaItems={agendaItems} />
      )}

      {/* Session Modal */}
      <SessionModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
      />
    </main>
  );
}
