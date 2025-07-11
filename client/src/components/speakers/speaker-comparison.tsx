import { speakerData } from "@/lib/speaker-data";

export default function SpeakerComparison() {
  return (
    <section>
      <div className="text-center mb-8">
        <h2 className="text-3xl font-bold text-gray-800">Comparison View</h2>
        <p className="mt-2 text-gray-600 max-w-3xl mx-auto">Compare all candidates side-by-side.</p>
      </div>
      
      <div className="overflow-x-auto bg-white rounded-xl shadow-lg">
        <table className="w-full text-sm text-left text-gray-500">
          <thead className="text-xs text-gray-700 uppercase bg-gray-100">
            <tr>
              <th scope="col" className="px-6 py-3">Speaker</th>
              <th scope="col" className="px-6 py-3">Primary Domain</th>
              <th scope="col" className="px-6 py-3">Tone & Energy</th>
              <th scope="col" className="px-6 py-3">Ideal Event Types</th>
              <th scope="col" className="px-6 py-3">Languages</th>
              <th scope="col" className="px-6 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(speakerData).map(([key, speaker]) => {
              const statusColor = speaker.status === 'In Review' ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800';
              
              return (
                <tr key={key} className="bg-white border-b hover:bg-gray-50">
                  <td className="px-6 py-4 font-medium text-gray-900">
                    <div className="flex items-center">
                      <img 
                        className="w-10 h-10 rounded-full mr-3" 
                        src={speaker.image} 
                        alt={speaker.name}
                      />
                      <div>
                        <div className="font-semibold">{speaker.name}</div>
                        <div className="text-sm text-gray-500">{speaker.role}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-gray-700">{speaker.domain}</td>
                  <td className="px-6 py-4 text-gray-700">{speaker.tone}</td>
                  <td className="px-6 py-4 text-gray-700">{speaker.eventTypes}</td>
                  <td className="px-6 py-4 text-gray-700">{speaker.languages}</td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${statusColor}`}>
                      {speaker.status}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
