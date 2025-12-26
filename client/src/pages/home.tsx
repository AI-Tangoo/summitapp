import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { useEffect } from "react";

const SUMMIT_CONFIG = {
  eventName: "LevelUp Summit 2026",
  tagline: "For the Executive Leadership and Project Teams of Tangoo. Streamlining decision-making for a faster, more effective planning process.",
  eventDates: "January 19-23, 2025",
  coreSummitDates: "January 20-22, 2025",
  location: "Prishtina, Kosovo",
  internalLinks: {
    agenda: "/agenda",
    speakers: "/speakers",
  },
  externalLinks: {
    miro: "https://miro.com/app/board/uXjVJ85oBfo=/",
    clickup: "https://app.clickup.com/37452450/v/f/901510940920",
  },
};

export default function Home() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();

  // Auto-redirect to Agenda if sessionId is in URL (for QR code deep links)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get('sessionId');
    
    if (sessionId) {
      // Redirect to agenda with sessionId preserved
      setLocation(`/agenda?sessionId=${sessionId}`);
    }
  }, [setLocation]);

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
          
          {/* Static External Links - Only show for non-viewer roles */}
          {user?.role !== 'viewer' && (
            <div className="mt-10">
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4 flex-wrap">
                <a
                  href={SUMMIT_CONFIG.externalLinks.miro}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-[#FF5321] text-white rounded-full px-8 py-4 font-bold hover:opacity-90 transition-all"
                  data-testid="button-launch-miro"
                >
                  Launch Miro Canvas
                </a>
                <a
                  href={SUMMIT_CONFIG.externalLinks.clickup}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-transparent border-2 border-gray-400 text-white rounded-full px-8 py-4 font-bold hover:bg-gray-200 hover:text-black transition-all"
                  data-testid="button-open-clickup"
                >
                  Open ClickUp Environment
                </a>
                <a
                  href="https://docs.google.com/spreadsheets/d/1-BSWQvxOJVo-AAptF1jBJruXy7TihILCNn4cHGeuADo/edit?usp=sharing"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-transparent border-2 border-gray-400 text-white rounded-full px-8 py-4 font-bold hover:bg-gray-200 hover:text-black transition-all"
                  data-testid="button-summit-budget"
                >
                  Summit - Budget
                </a>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Summit Topics Overview Section */}
      <section className="bg-white py-16">
        <div className="container mx-auto px-6 text-center">
          <h2 className="text-4xl font-bold text-[#FF5321] mb-6">SummitTopicsOverview</h2>
          <p className="text-lg text-slate-600 max-w-4xl mx-auto leading-relaxed font-light">
            The 2026 Summit brings together the entire Tangoo team for a program of strategic sessions, leadership conversations, practical AI learning, and team-building   experiences. Everything contributes to one shared goal: strengthening clarity, connection, and capability as we enter 2026.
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
