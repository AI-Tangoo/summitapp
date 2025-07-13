import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import SpeakerProfile from "@/components/speakers/speaker-profile";
import SpeakerComparison from "@/components/speakers/speaker-comparison";
import { Speaker } from "@shared/schema";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Plus, Eye, EyeOff } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";

export default function Speakers() {
  const [viewMode, setViewMode] = useState<'profile' | 'comparison'>('profile');
  const [selectedSpeaker, setSelectedSpeaker] = useState('tez');
  const [showHidden, setShowHidden] = useState(false);
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const canSeeHidden = user?.role === 'super_admin' || user?.role === 'admin';
  const includeHidden = canSeeHidden && showHidden;
  
  const { data: speakers = [], isLoading } = useQuery<Speaker[]>({
    queryKey: ['/api/speakers', { includeHidden }],
    queryFn: () => fetch(`/api/speakers?includeHidden=${includeHidden}`).then(res => res.json()),
  });

  // Visibility toggle mutation
  const toggleVisibilityMutation = useMutation({
    mutationFn: async ({ id, visible }: { id: number; visible: boolean }) => {
      return await apiRequest(`/api/speakers/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ visible }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/speakers'] });
      toast({ title: "Speaker visibility updated" });
    },
    onError: () => {
      toast({ title: "Failed to update visibility", variant: "destructive" });
    },
  });

  const canManageSpeakers = () => {
    return ['super_admin', 'admin'].includes(user?.role || '');
  };

  const canProposeSpeakers = () => {
    return ['super_admin', 'admin', 'approver', 'contributor'].includes(user?.role || '');
  };

  // Listen for events from comparison view to switch to profile view
  useEffect(() => {
    const handleSwitchToProfile = (event: any) => {
      const { speakerId } = event.detail;
      setSelectedSpeaker(speakerId);
      setViewMode('profile');
    };

    window.addEventListener('switchToSpeakerProfile', handleSwitchToProfile);
    return () => window.removeEventListener('switchToSpeakerProfile', handleSwitchToProfile);
  }, []);

  // Create themes dynamically based on speaker data
  const themes = useMemo(() => {
    const themeMapping = {
      'Storytelling & Narrative': {
        keywords: ['Storytelling', 'Narrative', 'Rhetoric', 'Speechwriting', 'Persuasion'],
        color: 'bg-purple-500',
        speakers: [] as Speaker[]
      },
      'Leadership & Culture': {
        keywords: ['Leadership', 'Executive Presence', 'Self-leadership', 'Culture', 'Behavioral', 'Business Romanticism', 'Future of Work'],
        color: 'bg-blue-500',
        speakers: [] as Speaker[]
      },
      'Communication & Presence': {
        keywords: ['Communication', 'Networking', 'Confidence', 'Public Speaking', 'Listening', 'Improv', 'Creativity'],
        color: 'bg-green-500',
        speakers: [] as Speaker[]
      },
      'Technology & Data': {
        keywords: ['Data', 'Visualization', 'Information Design', 'Economics', 'AI', 'Artificial Intelligence', 'Technology', 'SEO', 'Innovation', 'Entrepreneurship', 'Cybersecurity', 'Privacy'],
        color: 'bg-indigo-500',
        speakers: [] as Speaker[]
      },
      'Marketing & Brand Strategy': {
        keywords: ['Brand', 'Marketing', 'Customer Engagement', 'Content'],
        color: 'bg-orange-500',
        speakers: [] as Speaker[]
      }
    };

    // Backend already filters based on includeHidden, so no need to filter again
    const speakersArray = Array.isArray(speakers) ? speakers : [];
    const visibleSpeakers = speakersArray;
    
    // Categorize speakers based on their backend theme field first, then domains as fallback
    visibleSpeakers.forEach(speaker => {
      const assignedThemes = new Set<string>();

      // Priority 1: Use backend theme field if set
      if (speaker.theme && themeMapping[speaker.theme]) {
        themeMapping[speaker.theme].speakers.push(speaker);
        assignedThemes.add(speaker.theme);
      } else {
        // Priority 2: Auto-categorize based on domain keywords as fallback
        const speakerDomain = speaker.domain.toLowerCase();
        Object.entries(themeMapping).forEach(([themeName, themeData]) => {
          themeData.keywords.forEach(keyword => {
            if (speakerDomain.includes(keyword.toLowerCase()) && !assignedThemes.has(themeName)) {
              themeData.speakers.push(speaker);
              assignedThemes.add(themeName);
            }
          });
        });
      }
    });

    return Object.entries(themeMapping).map(([name, data]) => ({
      name,
      color: data.color,
      speakers: data.speakers
    })).filter(theme => theme.speakers.length > 0);
  }, [speakers]);

  // Ensure selected speaker exists in current data, otherwise pick first available
  useEffect(() => {
    if (speakers.length > 0) {
      const speakerExists = speakers.some(s => s.speakerId === selectedSpeaker);
      if (!speakerExists) {
        setSelectedSpeaker(speakers[0].speakerId);
      }
    }
  }, [speakers, selectedSpeaker]);

  if (isLoading) {
    return <div className="text-center py-8">Loading speakers...</div>;
  }
  
  if (speakers.length === 0) {
    return (
      <div className="container mx-auto p-4 sm:p-6 md:p-10">
        <header className="text-center mb-6">
          <h1 className="text-4xl md:text-5xl font-bold text-gray-800">Speakers Analysis</h1>
          <p className="mt-4 text-lg text-gray-600">Keynote Speaker Selection</p>
        </header>
        <div className="text-center py-8">
          <p className="text-gray-500">No speakers found.</p>
          {canSeeHidden && !includeHidden && (
            <p className="text-sm text-gray-400 mt-2">Try toggling "Include Hidden" to see all speakers.</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 sm:p-6 md:p-10">
      <header className="text-center mb-6">
        <h1 className="text-4xl md:text-5xl font-bold text-gray-800">Speakers Analysis</h1>
        <p className="mt-4 text-lg text-gray-600">Keynote Speaker Selection</p>
      </header>

      <div className="text-center mb-12 flex flex-wrap justify-center gap-4">
        <button
          onClick={() => setViewMode(viewMode === 'profile' ? 'comparison' : 'profile')}
          className="px-6 py-2 bg-tangoo-secondary text-white font-semibold rounded-lg shadow-md hover:bg-opacity-90 transition-colors"
        >
          Switch to {viewMode === 'profile' ? 'Comparison' : 'Profile'} View
        </button>
        
        {canSeeHidden && (
          <div className="flex items-center gap-2 px-4 py-2 bg-gray-100 rounded-lg">
            <Switch
              checked={showHidden}
              onCheckedChange={setShowHidden}
              id="show-hidden"
            />
            <label htmlFor="show-hidden" className="text-sm font-medium cursor-pointer">
              {showHidden ? 'Include Hidden' : 'Visible Only'}
            </label>
            {showHidden && (
              <Badge variant="secondary" className="ml-2">
                +Hidden
              </Badge>
            )}
          </div>
        )}
        
        {isAuthenticated && canProposeSpeakers() && (
          <Link href="/admin/speakers">
            <Button className="flex items-center gap-2">
              <Plus className="h-4 w-4" />
              Propose New Speaker
            </Button>
          </Link>
        )}
      </div>

      <main className="space-y-16">
        {viewMode === 'profile' ? (
          <SpeakerProfile 
            selectedSpeaker={selectedSpeaker} 
            onSpeakerChange={setSelectedSpeaker}
            includeHidden={includeHidden}
          />
        ) : (
          <SpeakerComparison includeHidden={includeHidden} />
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
                    {theme.speakers.map((speaker) => (
                      <li key={speaker.speakerId} className="flex items-center justify-between gap-2">
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedSpeaker(speaker.speakerId);
                            setViewMode('profile');
                          }}
                          className="flex items-center gap-2 hover:underline"
                        >
                          <img 
                            src={speaker.imageUrl || 'https://placehold.co/20x20/E2E8F0/4A5568?text=SP'} 
                            alt={speaker.name}
                            className="w-5 h-5 rounded-full"
                            onError={(e) => {
                              e.currentTarget.src = 'https://placehold.co/20x20/E2E8F0/4A5568?text=SP';
                            }}
                          />
                          <span>{speaker.name}</span>
                        </button>
                        {isAuthenticated && canManageSpeakers() && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleVisibilityMutation.mutate({ 
                                id: speaker.id, 
                                visible: !speaker.visible 
                              });
                            }}
                            className="p-1 hover:bg-white/20 rounded"
                            title={speaker.visible ? "Hide speaker" : "Show speaker"}
                          >
                            {speaker.visible ? (
                              <Eye className="h-3 w-3" />
                            ) : (
                              <EyeOff className="h-3 w-3" />
                            )}
                          </button>
                        )}
                      </li>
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
