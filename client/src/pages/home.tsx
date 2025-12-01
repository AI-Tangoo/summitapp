import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";

interface SummitButton {
  id: number;
  label: string;
  url: string;
  position: number;
  isActive: boolean;
}

const SUMMIT_CONFIG = {
  eventName: "Tangoo Sync Summit 2025",
  tagline: "For the Executive Leadership and Project Teams of Tangoo. Streamlining decision-making for a faster, more effective planning process.",
  eventDates: "January 19-23, 2025",
  coreSummitDates: "January 20-22, 2025",
  location: "Sicily, Italy",
  internalLinks: {
    agenda: "/agenda",
    speakers: "/speakers",
  },
};

export default function Home() {
  const { user } = useAuth();
  
  const { data: summitButtons = [] } = useQuery<SummitButton[]>({
    queryKey: ['/api/summit-buttons'],
  });

  return (
    <div>
      {/* Hero Section */}
      <div className="hero-bg flex items-center justify-center min-h-screen w-full">
        <div className="hero-content text-center text-white p-8 max-w-4xl mx-auto">
          <h1 className="text-5xl md:text-7xl font-extrabold text-white tracking-tight mb-4">
            {SUMMIT_CONFIG.eventName}
          </h1>
          <p className="text-lg md:text-xl text-gray-200 max-w-2xl mx-auto mb-12 font-light">
            {SUMMIT_CONFIG.tagline}
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
            <Link href={SUMMIT_CONFIG.internalLinks.agenda}>
              <div className="group w-full sm:w-auto">
                <div className="bg-[#FF5321] text-white font-bold py-5 px-10 rounded-full shadow-xl transform transition-all duration-300 ease-out hover:scale-105 hover:shadow-2xl hover:bg-[#E64A1C] cursor-pointer border border-white/20" data-testid="button-launch-agenda">
                  <span className="text-xl tracking-wide">Launch Agenda Planner</span>
                  <p className="text-sm font-light text-white/90 mt-1.5">For agenda proposal and finalization.</p>
                </div>
              </div>
            </Link>
            {user?.role !== 'viewer' && (
              <Link href={SUMMIT_CONFIG.internalLinks.speakers}>
                <div className="group w-full sm:w-auto">
                  <div className="bg-white/10 backdrop-blur-sm border-2 border-white/30 text-white font-bold py-5 px-10 rounded-full shadow-xl transform transition-all duration-300 ease-out hover:scale-105 hover:bg-white/20 hover:border-white/50 hover:shadow-2xl cursor-pointer" data-testid="button-view-speakers">
                    <span className="text-xl tracking-wide">View Keynote Speakers</span>
                  </div>
                </div>
              </Link>
            )}
          </div>
          
          {/* Dynamic Summit Buttons - Only show for non-viewer roles */}
          {summitButtons.length > 0 && user?.role !== 'viewer' && (
            <div className="mt-10">
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4 flex-wrap">
                {summitButtons.map((button) => (
                  <a
                    key={button.id}
                    href={button.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group w-full sm:w-auto"
                    data-testid={`button-summit-${button.id}`}
                  >
                    <div className="bg-white/5 backdrop-blur-md border border-white/20 text-white font-semibold py-4 px-8 rounded-full shadow-lg transform transition-all duration-300 ease-out hover:scale-105 hover:bg-white/15 hover:border-white/40 hover:shadow-xl cursor-pointer">
                      <span className="text-lg tracking-wide">{button.label}</span>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ETNA RISING Section */}
      <section className="bg-white py-16">
        <div className="container mx-auto px-6 text-center">
          <h2 className="text-4xl font-bold text-[#FF5321] mb-6">ETNA RISING</h2>
          <p className="text-lg text-slate-600 max-w-4xl mx-auto leading-relaxed font-light">
            This January, from the 19th to the 23rd in {SUMMIT_CONFIG.location}, on the slopes of Europe's most unpredictable volcano, a team of brave Tangooers and select partners will come together. They came for alignment, but they'll leave as a team forged in fire. This isn't just a meeting; it's a mission to face the unknown, manage a roadmap before the mountain manages them, and emerge stronger. Welcome to Etna Rising.
          </p>
        </div>
      </section>

      {/* Quick Access Features */}
      <section className="py-16 bg-gray-50">
        <div className="container mx-auto px-6">
          <h3 className="text-3xl font-bold text-center text-tangoo-secondary mb-12">Dashboard Features</h3>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="bg-white p-6 rounded-xl shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105 group">
              <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg flex items-center justify-center mb-4 group-hover:from-blue-600 group-hover:to-indigo-700 transition-all duration-300">
                <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                </svg>
              </div>
              <h4 className="text-xl font-semibold text-slate-800 mb-2 group-hover:text-blue-700 transition-colors duration-300">Interactive Planning</h4>
              <p className="text-gray-600 group-hover:text-gray-700 transition-colors duration-300">Drag-and-drop agenda management with real-time collaboration features.</p>
            </div>
            <div className="bg-white p-6 rounded-xl shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105 group">
              <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg flex items-center justify-center mb-4 group-hover:from-blue-600 group-hover:to-indigo-700 transition-all duration-300">
                <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"/>
                </svg>
              </div>
              <h4 className="text-xl font-semibold text-slate-800 mb-2 group-hover:text-blue-700 transition-colors duration-300">Speaker Analysis</h4>
              <p className="text-gray-600 group-hover:text-gray-700 transition-colors duration-300">Comprehensive speaker profiles with comparison tools and selection criteria.</p>
            </div>
            <div className="bg-white p-6 rounded-xl shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105 group">
              <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg flex items-center justify-center mb-4 group-hover:from-blue-600 group-hover:to-indigo-700 transition-all duration-300">
                <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M12 10a2 2 0 0 1-2 2 2 2 0 0 1-2-2 2 2 0 0 1 2-2 2 2 0 0 1 2 2zM21 4H3a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zM5 17l3.5-4.5 2.5 3L14.5 11l4.5 6H5z"/>
                </svg>
              </div>
              <h4 className="text-xl font-semibold text-slate-800 mb-2 group-hover:text-blue-700 transition-colors duration-300">Export & Share</h4>
              <p className="text-gray-600 group-hover:text-gray-700 transition-colors duration-300">PDF export functionality with JSON backup options for easy sharing.</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
