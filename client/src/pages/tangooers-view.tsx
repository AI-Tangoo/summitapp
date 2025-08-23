import React, { useState, useCallback, useRef } from "react";
import AgendaBoard from "@/components/agenda/agenda-board";
import SessionModal from "@/components/agenda/session-modal";
import { VersionSelector } from "@/components/agenda/version-selector";
import { downloadPDF } from "@/lib/pdf-export";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { FileText } from "lucide-react";

interface AgendaItem {
  id: number;
  versionId: number;
  itemId: string;
  title: string;
  duration: number;
  startTime: string;
  endTime: string;
  objective: string;
  description: string;
  facilitator: string;
  dayId: string;
  position: number;
  resources: any[];
  clickupUrl: string;
  notesUrl: string;
  slidesUrl: string;
  color: string;
  createdAt: string;
}

interface AgendaVersion {
  id: number;
  name: string;
  status: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  finalizedAt?: string;
  isVisible: boolean;
}

export default function TangooersView() {
  const [selectedSession, setSelectedSession] = useState<AgendaItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedVersionId, setSelectedVersionId] = useState<number | null>(null);
  const sessionModalRef = useRef<HTMLDivElement>(null);

  // Fetch public agenda versions (finalized only)
  const { data: versions = [], isLoading: versionsLoading } = useQuery<AgendaVersion[]>({
    queryKey: ['/api/public/agenda/versions'],
    queryFn: () => fetch('/api/public/agenda/versions').then(res => res.json()),
  });

  // Fetch public agenda items
  const { data: agendaItems = [], isLoading: agendaLoading } = useQuery<AgendaItem[]>({
    queryKey: ['/api/public/agenda'],
    queryFn: () => fetch('/api/public/agenda').then(res => res.json()),
  });

  // Set default selected version to the first available version
  React.useEffect(() => {
    if (versions.length > 0 && selectedVersionId === null) {
      setSelectedVersionId(versions[0].id);
    }
  }, [versions, selectedVersionId]);

  const handleSessionClick = useCallback((session: AgendaItem) => {
    setSelectedSession(session);
    setIsModalOpen(true);
  }, []);

  const handleCloseModal = useCallback(() => {
    setIsModalOpen(false);
    setSelectedSession(null);
  }, []);

  const handleExportPDF = useCallback(async () => {
    if (!versions.length || !agendaItems.length) return;
    
    const currentVersion = versions.find(v => v.id === selectedVersionId) || versions[0];
    await downloadPDF(agendaItems, currentVersion);
  }, [agendaItems, versions, selectedVersionId]);

  const currentVersionItems = React.useMemo(() => {
    if (selectedVersionId === null) return agendaItems;
    return agendaItems.filter(item => item.versionId === selectedVersionId);
  }, [agendaItems, selectedVersionId]);

  if (versionsLoading || agendaLoading) {
    return (
      <div className="min-h-screen bg-tangoo-neutral flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-tangoo-orange mx-auto mb-4"></div>
          <p className="text-gray-600">Loading summit agenda...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-tangoo-neutral">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="text-center mb-6">
            <h1 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-tangoo-orange to-tangoo-navy bg-clip-text text-transparent mb-2">
              Tangoo Sync Summit 2025
            </h1>
            <p className="text-lg text-gray-600">
              Complete Summit Agenda - View Only
            </p>
          </div>

          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            {/* Version Selector */}
            <div className="flex items-center gap-4">
              <VersionSelector
                versions={versions}
                selectedVersionId={selectedVersionId}
                onVersionChange={setSelectedVersionId}
                showActions={false} // Hide admin actions for public view
                isPublicView={true}
              />
            </div>

            {/* Export Button */}
            <Button
              onClick={handleExportPDF}
              variant="outline"
              className="flex items-center gap-2"
              disabled={!currentVersionItems.length}
            >
              <FileText className="h-4 w-4" />
              Export PDF
            </Button>
          </div>
        </div>

        {/* Agenda Board */}
        <AgendaBoard
          agendaItems={currentVersionItems}
          onSessionClick={handleSessionClick}
          isPublicView={true} // This will disable editing features
        />

        {/* Session Modal */}
        <SessionModal
          session={selectedSession}
          isOpen={isModalOpen}
          onClose={handleCloseModal}
          ref={sessionModalRef}
          isPublicView={true} // This will disable editing/commenting features
        />
      </div>
    </div>
  );
}