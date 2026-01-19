import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { useEffect } from "react";
import logoImage from "@assets/level_1768815278849.png";

const SUMMIT_CONFIG = {
  eventName: "LevelUp Summit 2026",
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
  const { user, isAuthenticated, isSummitViewer } = useAuth();
  const [, setLocation] = useLocation();

  // Handle deep links with sessionId - redirect only if there's a specific session to show
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("sessionId");

    // Only auto-redirect if there's a specific session to deep link to
    if (sessionId) {
      setLocation(`/agenda?sessionId=${sessionId}`);
    }
    // Otherwise, stay on home page - user clicks to go to agenda
  }, [setLocation]);

  // Navigate to agenda (summit viewers can access directly, others need to be authenticated)
  const handleAgendaAccess = () => {
    if (isAuthenticated || isSummitViewer) {
      // Authenticated users and summit viewers go directly to agenda
      setLocation("/agenda");
    } else {
      // Non-authenticated, non-summit users must login
      window.location.href = "/api/login?returnTo=/agenda";
    }
  };

  const isAdmin = user && ["super_admin", "admin"].includes(user.role);
  // Summit viewers see simplified UI - only Launch Agenda button
  const showFullUI = isAuthenticated && !isSummitViewer;

  return (
    <div>
      <div className="hero-bg flex items-center justify-center min-h-screen w-full">
        <div className="hero-content text-center text-white p-8 max-w-4xl mx-auto flex flex-col items-center">
          <div className="mb-12">
            <img 
              src={logoImage} 
              alt="LevelUp Summit 2026" 
              className="h-16 md:h-24 w-auto mx-auto mix-blend-multiply"
              style={{ filter: 'brightness(1.1)' }}
            />
          </div>

          <div className="flex flex-col items-center gap-6 w-full max-w-md">
            <button onClick={handleAgendaAccess} className="group w-full">
              <div
                className="liquid-glass-btn text-white font-semibold py-5 px-10 rounded-full cursor-pointer flex items-center justify-center gap-3"
                data-testid="button-launch-agenda"
              >
                <svg
                  className="w-5 h-5 text-cyan-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
                <span className="text-lg tracking-wide">Launch Agenda</span>
              </div>
            </button>

            {showFullUI && isAdmin && (
              <>
                <Link href={SUMMIT_CONFIG.internalLinks.speakers}>
                  <div className="group w-full">
                    <div
                      className="liquid-glass-btn text-white font-semibold py-5 px-10 rounded-full cursor-pointer flex items-center gap-3"
                      data-testid="button-view-speakers"
                    >
                      <svg
                        className="w-5 h-5 text-purple-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                        />
                      </svg>
                      <span className="text-lg tracking-wide">
                        View Keynote Speakers
                      </span>
                    </div>
                  </div>
                </Link>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-4 flex-wrap mt-4">
                  <a
                    href={SUMMIT_CONFIG.externalLinks.miro}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="liquid-glass-btn text-white rounded-full px-8 py-4 font-semibold flex items-center gap-2"
                    data-testid="button-launch-miro"
                  >
                    <svg
                      className="w-4 h-4 text-cyan-400"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z"
                      />
                    </svg>
                    Launch Miro Canvas
                  </a>
                  <a
                    href={SUMMIT_CONFIG.externalLinks.clickup}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="liquid-glass-btn text-white rounded-full px-8 py-4 font-semibold flex items-center gap-2"
                    data-testid="button-open-clickup"
                  >
                    <svg
                      className="w-4 h-4 text-purple-400"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"
                      />
                    </svg>
                    Open ClickUp
                  </a>
                  <a
                    href="https://docs.google.com/spreadsheets/d/1-BSWQvxOJVo-AAptF1jBJruXy7TihILCNn4cHGeuADo/edit?usp=sharing"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="liquid-glass-btn text-white rounded-full px-8 py-4 font-semibold flex items-center gap-2"
                    data-testid="button-summit-budget"
                  >
                    <svg
                      className="w-4 h-4 text-orange-400"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                    Summit - Budget
                  </a>
                </div>
              </>
            )}
          </div>

          {!isAuthenticated && (
            <div className="mt-16">
              <a
                href="/api/login"
                className="text-slate-500 hover:text-slate-300 text-sm font-medium transition-colors duration-200 underline underline-offset-4"
              >
                Admin
              </a>
            </div>
          )}
        </div>
      </div>

      <section className="py-16 relative">
        <div className="container mx-auto px-6 text-center">
          <h2 className="text-4xl font-bold gradient-title mb-6">
            Summit Topics Overview
          </h2>
          <p className="text-lg text-slate-400 max-w-4xl mx-auto leading-relaxed font-light">
            The 2026 Summit brings together the entire Tangoo team for a program
            of strategic sessions, leadership conversations, practical AI
            learning, and team-building experiences. Everything contributes to
            one shared goal: strengthening clarity, connection, and capability
            as we enter 2026.
          </p>
        </div>
      </section>

      <section className="py-16 relative">
        <div className="container mx-auto px-6">
          <h3 className="text-3xl font-bold text-center text-slate-200 mb-12">
            Dashboard Features
          </h3>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="liquid-glass-card-cyan p-6 rounded-xl transition-all duration-300 hover:scale-105 group">
              <div className="w-12 h-12 bg-gradient-to-br from-cyan-500/30 to-cyan-600/30 rounded-lg flex items-center justify-center mb-4 border border-cyan-500/30">
                <svg
                  className="w-6 h-6 text-cyan-400"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h4 className="text-xl font-semibold text-slate-200 mb-2 group-hover:text-cyan-400 transition-colors duration-300">
                Interactive Planning
              </h4>
              <p className="text-slate-400 group-hover:text-slate-300 transition-colors duration-300">
                Drag-and-drop agenda management with real-time collaboration
                features.
              </p>
            </div>
            <div className="liquid-glass-card-purple p-6 rounded-xl transition-all duration-300 hover:scale-105 group">
              <div className="w-12 h-12 bg-gradient-to-br from-purple-500/30 to-purple-600/30 rounded-lg flex items-center justify-center mb-4 border border-purple-500/30">
                <svg
                  className="w-6 h-6 text-purple-400"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
              </div>
              <h4 className="text-xl font-semibold text-slate-200 mb-2 group-hover:text-purple-400 transition-colors duration-300">
                Speaker Analysis
              </h4>
              <p className="text-slate-400 group-hover:text-slate-300 transition-colors duration-300">
                Comprehensive speaker profiles with comparison tools and
                selection criteria.
              </p>
            </div>
            <div className="liquid-glass-card-orange p-6 rounded-xl transition-all duration-300 hover:scale-105 group">
              <div className="w-12 h-12 bg-gradient-to-br from-orange-500/30 to-orange-600/30 rounded-lg flex items-center justify-center mb-4 border border-orange-500/30">
                <svg
                  className="w-6 h-6 text-orange-400"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path d="M12 10a2 2 0 0 1-2 2 2 2 0 0 1-2-2 2 2 0 0 1 2-2 2 2 0 0 1 2 2zM21 4H3a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zM5 17l3.5-4.5 2.5 3L14.5 11l4.5 6H5z" />
                </svg>
              </div>
              <h4 className="text-xl font-semibold text-slate-200 mb-2 group-hover:text-orange-400 transition-colors duration-300">
                Export & Share
              </h4>
              <p className="text-slate-400 group-hover:text-slate-300 transition-colors duration-300">
                PDF export functionality with JSON backup options for easy
                sharing.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
