import { useQuery } from "@tanstack/react-query";
import { Speaker } from "@shared/schema";

interface SpeakerProfileProps {
  selectedSpeaker: string;
  onSpeakerChange: (speakerId: string) => void;
}

export default function SpeakerProfile({ selectedSpeaker, onSpeakerChange }: SpeakerProfileProps) {
  const { data: speakers = [], isLoading } = useQuery<Speaker[]>({
    queryKey: ['/api/speakers'],
  });

  if (isLoading) {
    return <div className="text-center py-8">Loading speakers...</div>;
  }

  const speaker = speakers.find(s => s.speakerId === selectedSpeaker);

  if (!speaker) return null;

  const statusColor = speaker.status === 'In Review' ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800';

  return (
    <section>
      <div className="text-center mb-8">
        <h2 className="text-3xl font-bold text-gray-800">Candidate Explorer</h2>
        <p className="mt-2 text-gray-600 max-w-3xl mx-auto">Select a speaker to see their detailed profile.</p>
      </div>

      {/* Speaker Tabs */}
      <div className="flex flex-wrap justify-center gap-2 mb-6">
        {speakers.map((speakerInfo) => (
          <button
            key={speakerInfo.speakerId}
            onClick={() => onSpeakerChange(speakerInfo.speakerId)}
            className={`px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
              selectedSpeaker === speakerInfo.speakerId
                ? 'bg-gray-700 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            {speakerInfo.name}
          </button>
        ))}
      </div>

      {/* Speaker Profile Content */}
      <div className="bg-white rounded-xl shadow-lg p-6 md:p-8 min-h-[300px]">
        <div className="grid md:grid-cols-3 gap-8">
          <div className="md:col-span-1">
            <img 
              src={speaker.imageUrl || 'https://placehold.co/400x400/E2E8F0/4A5568?text=No+Image'} 
              alt={speaker.name} 
              className="w-full h-64 object-cover rounded-xl shadow-lg mb-4"
              onError={(e) => {
                e.currentTarget.src = 'https://placehold.co/400x400/E2E8F0/4A5568?text=No+Image';
              }}
            />
            <div className="text-center">
              <h3 className="text-xl font-bold text-gray-800">{speaker.name}</h3>
              <p className="text-gray-600 mb-2">{speaker.role}</p>
              <span className={`inline-block px-3 py-1 rounded-full text-sm font-medium ${statusColor}`}>
                {speaker.status}
              </span>
              <p className="text-gray-500 mt-2">{speaker.country}</p>
            </div>
          </div>
          
          <div className="md:col-span-2">
            <div className="space-y-6">
              <div>
                <h4 className="text-lg font-semibold text-gray-800 mb-2">Primary Domain</h4>
                <p className="text-gray-600">{speaker.domain}</p>
              </div>
              
              <div>
                <h4 className="text-lg font-semibold text-gray-800 mb-2">Signature Concepts</h4>
                <p className="text-gray-600">{speaker.signatureConcepts}</p>
              </div>
              
              <div>
                <h4 className="text-lg font-semibold text-gray-800 mb-2">Style & Tone</h4>
                <p className="text-gray-600 mb-2"><strong>Style:</strong> {speaker.style}</p>
                <p className="text-gray-600"><strong>Tone:</strong> {speaker.tone}</p>
              </div>
              
              <div>
                <h4 className="text-lg font-semibold text-gray-800 mb-2">Ideal Event Types</h4>
                <p className="text-gray-600">{speaker.eventTypes}</p>
              </div>
              
              <div>
                <h4 className="text-lg font-semibold text-gray-800 mb-2">Languages</h4>
                <p className="text-gray-600">{speaker.languages}</p>
              </div>
              
              <div className="flex gap-4 mt-6">
                {speaker.linkedin && (
                  <a
                    href={speaker.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    LinkedIn
                  </a>
                )}
                {speaker.video && (
                  <a
                    href={speaker.video}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                  >
                    Watch Video
                  </a>
                )}
              </div>
              
              <div>
                <h4 className="text-lg font-semibold text-gray-800 mb-2">Signature Concepts</h4>
                <p className="text-gray-600">{speaker.signatureConcepts}</p>
              </div>
              
              <div>
                <h4 className="text-lg font-semibold text-gray-800 mb-2">Speaking Style</h4>
                <p className="text-gray-600">{speaker.style}</p>
              </div>
              
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <h4 className="text-lg font-semibold text-gray-800 mb-2">Tone & Energy</h4>
                  <p className="text-gray-600">{speaker.tone}</p>
                </div>
                <div>
                  <h4 className="text-lg font-semibold text-gray-800 mb-2">Languages</h4>
                  <p className="text-gray-600">{speaker.languages}</p>
                </div>
              </div>
              
              <div>
                <h4 className="text-lg font-semibold text-gray-800 mb-2">Ideal Event Types</h4>
                <p className="text-gray-600">{speaker.eventTypes}</p>
              </div>
              
              <div className="flex space-x-4">
                {speaker.linkedin && (
                  <a
                    href={speaker.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    <svg className="w-4 h-4 mr-2" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.338 16.338H13.67V12.16c0-.995-.017-2.277-1.387-2.277-1.39 0-1.601 1.086-1.601 2.207v4.248H8.014v-8.59h2.559v1.174h.037c.356-.675 1.227-1.387 2.526-1.387 2.703 0 3.203 1.778 3.203 4.092v4.711zM5.005 6.575a1.548 1.548 0 11-.003-3.096 1.548 1.548 0 01.003 3.096zm-1.337 9.763H6.34v-8.59H3.667v8.59zM17.668 1H2.328C1.595 1 1 1.581 1 2.298v15.403C1 18.418 1.595 19 2.328 19h15.34c.734 0 1.332-.582 1.332-1.299V2.298C19 1.581 18.402 1 17.668 1z" clipRule="evenodd"/>
                    </svg>
                    LinkedIn
                  </a>
                )}
                {speaker.video && (
                  <a
                    href={speaker.video}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                  >
                    <svg className="w-4 h-4 mr-2" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd"/>
                    </svg>
                    Watch Video
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
