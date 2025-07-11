import { useState } from "react";
import SpeakerProfile from "@/components/speakers/speaker-profile";
import SpeakerComparison from "@/components/speakers/speaker-comparison";
import { speakerData } from "@/lib/speaker-data";

export default function Speakers() {
  const [viewMode, setViewMode] = useState<'profile' | 'comparison'>('profile');
  const [selectedSpeaker, setSelectedSpeaker] = useState('tez');

  const themes = [
    { name: 'Leadership', color: 'bg-blue-500', speakers: ['Amy Tez', 'Simon Lancaster'] },
    { name: 'Communication', color: 'bg-green-500', speakers: ['Amy Tez', 'Simon Lancaster', 'Lee Warren'] },
    { name: 'Persuasion', color: 'bg-purple-500', speakers: ['Lee Warren', 'Simon Lancaster'] },
    { name: 'Executive Presence', color: 'bg-indigo-500', speakers: ['Amy Tez'] },
    { name: 'Business Skills', color: 'bg-orange-500', speakers: ['Lee Warren'] }
  ];

  return (
    <div className="container mx-auto p-4 sm:p-6 md:p-10">
      <header className="text-center mb-6">
        <h1 className="text-4xl md:text-5xl font-bold text-gray-800">Speakers Analysis</h1>
        <p className="mt-4 text-lg text-gray-600">Keynote Speaker Selection</p>
      </header>

      <div className="text-center mb-12 flex justify-center gap-4">
        <button
          onClick={() => setViewMode(viewMode === 'profile' ? 'comparison' : 'profile')}
          className="px-6 py-2 bg-tangoo-secondary text-white font-semibold rounded-lg shadow-md hover:bg-opacity-90 transition-colors"
        >
          Switch to {viewMode === 'profile' ? 'Comparison' : 'Profile'} View
        </button>
      </div>

      <main className="space-y-16">
        {viewMode === 'profile' ? (
          <SpeakerProfile 
            selectedSpeaker={selectedSpeaker} 
            onSpeakerChange={setSelectedSpeaker}
          />
        ) : (
          <SpeakerComparison />
        )}

        {/* Themes Section */}
        <section>
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold text-gray-800">Top Speaker Themes</h2>
            <p className="mt-2 text-gray-600 max-w-3xl mx-auto">Hover over a theme to see the associated speakers.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
            {themes.map((theme, index) => (
              <div
                key={index}
                className={`${theme.color} text-white p-6 rounded-xl shadow-lg hover:shadow-xl transition-all cursor-pointer group`}
              >
                <h3 className="text-lg font-semibold mb-2">{theme.name}</h3>
                <p className="text-sm opacity-90">{theme.speakers.length} speakers</p>
                <div className="mt-3 opacity-0 group-hover:opacity-100 transition-opacity">
                  <ul className="text-sm space-y-1">
                    {theme.speakers.map((speaker, idx) => (
                      <li key={idx}>• {speaker}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
