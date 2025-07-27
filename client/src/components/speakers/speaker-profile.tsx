import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Speaker } from "@shared/schema";
import { useState, useRef } from "react";
import { Edit, Save, X, Upload, Link as LinkIcon, Trash2, EyeOff, Eye, ExternalLink, Search } from "lucide-react";
import FacebookStyleComments from "@/components/speakers/facebook-style-comments";
import { useAuth } from "@/hooks/useAuth";
import { useMobile } from "@/hooks/useMobile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface SpeakerProfileProps {
  selectedSpeaker: string;
  onSpeakerChange: (speakerId: string) => void;
  includeHidden?: boolean;
  speakers: Speaker[]; // Make speakers required since we always want to use parent data
  isLoading?: boolean;
  highlightedSpeakerId?: number | null;
}

export default function SpeakerProfile({ selectedSpeaker, onSpeakerChange, includeHidden = false, speakers, isLoading = false, highlightedSpeakerId = null }: SpeakerProfileProps) {
  const { user } = useAuth();
  const { isMobile } = useMobile();
  
  // Ensure speakers is always an array
  const speakersArray = Array.isArray(speakers) ? speakers : [];
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editForm, setEditForm] = useState<Partial<Speaker>>({});
  const [imageUploadMode, setImageUploadMode] = useState<'url' | 'upload'>('url');
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const canEdit = () => {
    return ['super_admin', 'admin', 'approver'].includes(user?.role || '');
  };

  // Utility functions for video modal
  const extractYouTubeId = (url: string): string | null => {
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const match = url.match(regExp);
    return (match && match[2].length === 11) ? match[2] : null;
  };

  const createYouTubeSearchUrl = (speakerName: string): string => {
    return `https://www.youtube.com/results?search_query=${encodeURIComponent(speakerName)}`;
  };

  const updateSpeakerMutation = useMutation({
    mutationFn: async (data: Partial<Speaker>) => {
      console.log('🚀 Sending speaker update request');
      return await apiRequest(`/api/speakers/${editForm.id}`, {
        method: 'PUT',
        body: JSON.stringify(data)
      });
    },
    onMutate: async (newData) => {
      // OPTIMISTIC UPDATE - immediate visual feedback like agenda system
      console.log('🔄 Optimistic update - immediate UI change');
      
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['/api/speakers'] });
      
      // Snapshot the previous value
      const previousSpeakers = queryClient.getQueryData(['/api/speakers']);
      
      // Get the most current speaker data from cache first, then fallback to props
      const cachedSpeakers = queryClient.getQueryData(['/api/speakers']) as Speaker[] | undefined;
      const currentSpeaker = cachedSpeakers?.find(s => s.id === editForm.id) || 
                            speakers.find(s => s.id === editForm.id);
      
      console.log('🔍 Current speaker for optimistic update:', currentSpeaker?.status);
      console.log('🔍 New data for update:', newData);
      
      if (currentSpeaker) {
        const optimisticSpeaker = { ...currentSpeaker, ...newData };
        console.log('🎯 Optimistic speaker will be:', optimisticSpeaker.status);
        
        // Optimistically update ALL cache variations immediately
        queryClient.setQueriesData({ queryKey: ['/api/speakers'] }, (old: Speaker[] | undefined) => {
          return old?.map(speaker => 
            speaker.id === editForm.id ? optimisticSpeaker : speaker
          ) || [];
        });
        
        // Also trigger a re-render by updating the speakers prop data
        onSpeakerChange(selectedSpeaker);
      }
      
      return { previousSpeakers };
    },
    onSuccess: (updatedSpeaker) => {
      console.log('✅ Server confirmed update');
      
      // Close modal and show success
      setIsEditModalOpen(false);
      setEditForm({});
      toast({
        title: "Success", 
        description: `Speaker updated to ${updatedSpeaker.status}`,
      });
      
      // Update with final server data and trigger parent refresh
      queryClient.setQueriesData({ queryKey: ['/api/speakers'] }, (old: Speaker[] | undefined) => {
        return old?.map(speaker => 
          speaker.id === updatedSpeaker.id ? updatedSpeaker : speaker
        ) || [];
      });
      
      // Force parent component to refresh with new data
      onSpeakerChange(selectedSpeaker);
    },
    onError: (err, newData, context) => {
      console.log('❌ Update failed - rolling back');
      // Rollback optimistic update on error
      if (context?.previousSpeakers) {
        queryClient.setQueryData(['/api/speakers'], context.previousSpeakers);
      }
      toast({
        title: "Error",
        description: "Failed to update speaker",
        variant: "destructive",
      });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      return apiRequest(`/api/speakers/${speaker.id}`, {
        method: "DELETE"
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/speakers"] });
      toast({
        title: "Speaker deleted",
        description: "Speaker has been permanently deleted.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to delete speaker.",
        variant: "destructive",
      });
    }
  });

  const hideMutation = useMutation({
    mutationFn: async (hidden: boolean) => {
      return apiRequest(`/api/speakers/${speaker.id}/hide`, {
        method: "PATCH",
        body: JSON.stringify({ hidden }),
        headers: { "Content-Type": "application/json" }
      });
    },
    onSuccess: () => {
      // SMOOTH hide/show update strategy - no visual interruption
      console.log('🚀 Speaker hide/show updated - smooth background update');
      
      // 1. Optimistic update for immediate visual feedback - update ALL speaker cache variations
      queryClient.setQueriesData({ queryKey: ['/api/speakers'] }, (oldData: Speaker[] | undefined) => {
        if (!oldData) return oldData;
        return oldData.map(s => s.id === speaker.id ? { ...s, hidden: !speaker.hidden } : s);
      });
      
      // 2. Silently invalidate and refetch data in background
      queryClient.invalidateQueries({ queryKey: ["/api/speakers"] });
      queryClient.refetchQueries({ queryKey: ["/api/speakers"] });
      
      // 3. NO force re-render to avoid visual interruption
      
      toast({
        title: speaker.hidden ? "Speaker shown" : "Speaker hidden",
        description: speaker.hidden ? "Speaker is now visible to all users." : "Speaker is now hidden from public view.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to update speaker visibility.",
        variant: "destructive",
      });
    }
  });

  const handleEdit = (speaker: Speaker) => {
    console.log('🔧 Opening edit modal for speaker:', speaker);
    
    // Get the most current speaker data from cache first, then array, then props
    const cachedSpeakers = queryClient.getQueryData(['/api/speakers']) as Speaker[] | undefined;
    const currentSpeaker = cachedSpeakers?.find(s => s.id === speaker.id) ||
                          speakersArray.find(s => s.id === speaker.id) || 
                          speaker;
    
    console.log('🆚 Data source comparison:');
    console.log('  Speaker prop status:', speaker.status);
    console.log('  Cached speaker status:', cachedSpeakers?.find(s => s.id === speaker.id)?.status);
    console.log('  Using status:', currentSpeaker.status);
    
    setEditForm({ ...currentSpeaker }); // Use the most current data
    setImageUploadMode('url');
    setIsEditModalOpen(true);
  };

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        setEditForm({ ...editForm, imageUrl: result });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = () => {
    console.log('💾 Saving speaker with editForm:', editForm);
    console.log('🔢 EditForm ID:', editForm.id, 'Speaker ID:', speaker.id);
    console.log('📊 Current status in form:', editForm.status);
    console.log('📊 Current languages in form:', editForm.languages);
    console.log('🎯 Full editForm object:', JSON.stringify(editForm, null, 2));
    
    // Ensure we're sending clean data
    const cleanedData = {
      ...editForm,
      // Ensure proper data types
      id: Number(editForm.id),
      hidden: Boolean(editForm.hidden),
    };
    
    console.log('🧹 Cleaned data for mutation:', JSON.stringify(cleanedData, null, 2));
    console.log('🚀 About to send mutation...');
    updateSpeakerMutation.mutate(cleanedData);
  };

  if (isLoading) {
    return <div className="text-center py-8">Loading speakers...</div>;
  }

  const speaker = speakersArray.find(s => s.speakerId === selectedSpeaker);

  if (!speaker) return null;

  // Debug: Log the current speaker data being displayed
  console.log('🎯 Currently displaying speaker:', speaker);
  console.log('📊 Speaker status:', speaker.status);
  console.log('🌍 Speaker languages:', speaker.languages);

  const statusColor = speaker.status === 'In Review' ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800';

  return (
    <section>
      <div className={`text-center ${isMobile ? 'mb-4' : 'mb-8'}`}>
        <h2 className={`${isMobile ? 'text-xl' : 'text-3xl'} font-bold text-gray-800`}>
          {isMobile ? 'Speaker Profiles' : 'Candidate Explorer'}
        </h2>
        <p className={`${isMobile ? 'mt-1 text-sm' : 'mt-2'} text-gray-600 max-w-3xl mx-auto`}>
          {isMobile ? 'Select a speaker below' : 'Select a speaker to see their detailed profile.'}
        </p>
      </div>

      {/* Speaker Tabs */}
      <div className={`flex flex-wrap justify-center ${isMobile ? 'gap-1 mb-4' : 'gap-2 mb-6'}`}>
        {speakersArray.map((speakerInfo) => (
          <button
            key={speakerInfo.speakerId}
            id={`speaker-${speakerInfo.id}`}
            onClick={() => onSpeakerChange(speakerInfo.speakerId)}
            className={`${isMobile ? 'px-2 py-1 text-xs' : 'px-3 py-2 text-sm'} font-medium rounded-lg transition-all duration-300 ${
              selectedSpeaker === speakerInfo.speakerId
                ? 'bg-gray-700 text-white'
                : highlightedSpeakerId === speakerInfo.id
                ? 'bg-orange-100 text-orange-800 border-2 border-orange-400 shadow-lg scale-105'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            {isMobile ? speakerInfo.name.split(' ')[0] : speakerInfo.name}
          </button>
        ))}
      </div>

      {/* Speaker Profile Content */}
      <div className={`bg-white rounded-xl shadow-lg ${isMobile ? 'p-4' : 'p-6 md:p-8'} min-h-[300px]`}>
        <div className={`${isMobile ? 'flex flex-col gap-4' : 'grid md:grid-cols-3 gap-8'}`}>
          <div className={`${isMobile ? 'w-full' : 'md:col-span-1'}`}>
            <img 
              src={speaker.imageUrl || 'https://placehold.co/400x400/E2E8F0/4A5568?text=No+Image'} 
              alt={speaker.name} 
              className={`${isMobile ? 'w-full h-48' : 'w-full h-64'} object-cover rounded-xl shadow-lg mb-4`}
              onError={(e) => {
                e.currentTarget.src = 'https://placehold.co/400x400/E2E8F0/4A5568?text=No+Image';
              }}
            />
            <div className="text-center">
              <h3 className={`${isMobile ? 'text-lg' : 'text-xl'} font-bold text-gray-800`}>{speaker.name}</h3>
              <p className={`text-gray-600 ${isMobile ? 'mb-1 text-sm' : 'mb-2'}`}>{speaker.role}</p>
              <span className={`inline-block ${isMobile ? 'px-2 py-1 text-xs' : 'px-3 py-1 text-sm'} rounded-full font-medium ${statusColor}`}>
                {speaker.status}
              </span>
              {speaker.country && speaker.country !== 'Unknown' && speaker.country !== '' && (
                <p className={`text-gray-500 ${isMobile ? 'mt-1 text-sm' : 'mt-2'}`}>{speaker.country}</p>
              )}
              {canEdit() && (
                <div className={`${isMobile ? 'mt-2 space-y-1' : 'mt-3 space-y-2'}`}>
                  <Button
                    onClick={() => handleEdit(speaker)}
                    variant="ghost"
                    size={isMobile ? "sm" : "sm"}
                    className={`text-blue-600 hover:text-blue-800 p-0 h-auto ${isMobile ? 'text-xs' : ''}`}
                  >
                    <Edit className={`${isMobile ? 'h-3 w-3 mr-1' : 'h-4 w-4 mr-1'}`} />
                    Edit
                  </Button>
                  
                  {(user?.role === 'super_admin' || user?.role === 'admin') && (
                    <div className={`flex ${isMobile ? 'gap-1' : 'gap-2'} justify-center`}>
                      <Button
                        onClick={() => hideMutation.mutate(!speaker.hidden)}
                        variant="ghost"
                        size="sm"
                        disabled={hideMutation.isPending}
                        className={`text-gray-600 hover:text-gray-800 p-0 h-auto ${isMobile ? 'text-xs' : ''}`}
                      >
                        {speaker.hidden ? (
                          <>
                            <Eye className={`${isMobile ? 'h-3 w-3 mr-1' : 'h-4 w-4 mr-1'}`} />
                            Show
                          </>
                        ) : (
                          <>
                            <EyeOff className={`${isMobile ? 'h-3 w-3 mr-1' : 'h-4 w-4 mr-1'}`} />
                            Hide
                          </>
                        )}
                      </Button>
                      
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={deleteMutation.isPending}
                            className={`text-red-600 hover:text-red-800 p-0 h-auto ${isMobile ? 'text-xs' : ''}`}
                          >
                            <Trash2 className={`${isMobile ? 'h-3 w-3 mr-1' : 'h-4 w-4 mr-1'}`} />
                            Delete
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete Speaker</AlertDialogTitle>
                            <AlertDialogDescription>
                              Are you sure you want to permanently delete {speaker.name}? This action cannot be undone and will also remove all associated comments.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction 
                              onClick={() => deleteMutation.mutate()}
                              className="bg-red-600 hover:bg-red-700"
                            >
                              Delete Permanently
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
          
          <div className={`${isMobile ? 'w-full' : 'md:col-span-2'}`}>
            <div className={`${isMobile ? 'space-y-3' : 'space-y-6'}`}>
              {speaker.domain && speaker.domain !== 'General' && speaker.domain !== '' && (
                <div>
                  <h4 className={`${isMobile ? 'text-sm' : 'text-lg'} font-semibold text-gray-800 ${isMobile ? 'mb-1' : 'mb-2'}`}>Primary Domain</h4>
                  <p className={`${isMobile ? 'text-sm' : ''} text-gray-600`}>{speaker.domain}</p>
                </div>
              )}
              
              {speaker.signatureConcepts && speaker.signatureConcepts !== 'To be determined' && speaker.signatureConcepts !== '' && (
                <div>
                  <h4 className={`${isMobile ? 'text-sm' : 'text-lg'} font-semibold text-gray-800 ${isMobile ? 'mb-1' : 'mb-2'}`}>Signature Concepts</h4>
                  <p className={`${isMobile ? 'text-sm' : ''} text-gray-600`}>{speaker.signatureConcepts}</p>
                </div>
              )}
              
              {((speaker.style && speaker.style !== 'Professional' && speaker.style !== '') || 
                (speaker.tone && speaker.tone !== 'Engaging' && speaker.tone !== '')) && (
                <div>
                  <h4 className={`${isMobile ? 'text-sm' : 'text-lg'} font-semibold text-gray-800 ${isMobile ? 'mb-1' : 'mb-2'}`}>Style & Tone</h4>
                  {speaker.style && speaker.style !== 'Professional' && speaker.style !== '' && (
                    <p className={`${isMobile ? 'text-sm mb-1' : 'text-gray-600 mb-2'} text-gray-600`}><strong>Style:</strong> {speaker.style}</p>
                  )}
                  {speaker.tone && speaker.tone !== 'Engaging' && speaker.tone !== '' && (
                    <p className={`${isMobile ? 'text-sm' : ''} text-gray-600`}><strong>Tone:</strong> {speaker.tone}</p>
                  )}
                </div>
              )}
              
              {speaker.eventTypes && speaker.eventTypes !== 'Conferences' && speaker.eventTypes !== '' && (
                <div>
                  <h4 className={`${isMobile ? 'text-sm' : 'text-lg'} font-semibold text-gray-800 ${isMobile ? 'mb-1' : 'mb-2'}`}>Ideal Event Types</h4>
                  <p className={`${isMobile ? 'text-sm' : ''} text-gray-600`}>{speaker.eventTypes}</p>
                </div>
              )}
              
              {speaker.languages && (
                <div>
                  <h4 className={`${isMobile ? 'text-sm' : 'text-lg'} font-semibold text-gray-800 ${isMobile ? 'mb-1' : 'mb-2'}`}>Languages</h4>
                  <p className={`${isMobile ? 'text-sm' : ''} text-gray-600`}>{speaker.languages}</p>
                </div>
              )}

              {speaker.price && (
                <div>
                  <h4 className={`${isMobile ? 'text-sm' : 'text-lg'} font-semibold text-gray-800 ${isMobile ? 'mb-1' : 'mb-2'}`}>Speaker Fee</h4>
                  <p className={`${isMobile ? 'text-sm' : ''} text-gray-600`}>{speaker.price}</p>
                </div>
              )}
              
              <div className={`flex ${isMobile ? 'flex-col gap-2' : 'space-x-4'}`}>
                {speaker.linkedin && (
                  <a
                    href={speaker.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex items-center ${isMobile ? 'px-3 py-2 text-sm' : 'px-4 py-2'} bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors ${isMobile ? 'justify-center' : ''}`}
                  >
                    <svg className={`${isMobile ? 'w-3 h-3 mr-2' : 'w-4 h-4 mr-2'}`} fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.338 16.338H13.67V12.16c0-.995-.017-2.277-1.387-2.277-1.39 0-1.601 1.086-1.601 2.207v4.248H8.014v-8.59h2.559v1.174h.037c.356-.675 1.227-1.387 2.526-1.387 2.703 0 3.203 1.778 3.203 4.092v4.711zM5.005 6.575a1.548 1.548 0 11-.003-3.096 1.548 1.548 0 01.003 3.096zm-1.337 9.763H6.34v-8.59H3.667v8.59zM17.668 1H2.328C1.595 1 1 1.581 1 2.298v15.403C1 18.418 1.595 19 2.328 19h15.34c.734 0 1.332-.582 1.332-1.299V2.298C19 1.581 18.402 1 17.668 1z" clipRule="evenodd"/>
                    </svg>
                    LinkedIn
                  </a>
                )}
                {speaker.video && (
                  <button
                    onClick={() => setIsVideoModalOpen(true)}
                    className={`inline-flex items-center ${isMobile ? 'px-3 py-2 text-sm' : 'px-4 py-2'} bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors ${isMobile ? 'justify-center' : ''}`}
                  >
                    <svg className={`${isMobile ? 'w-3 h-3 mr-2' : 'w-4 h-4 mr-2'}`} fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd"/>
                    </svg>
                    Watch Video
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Facebook-Style Comments within the profile tile */}
        <div className={`${isMobile ? 'mt-4 pt-4' : 'mt-8 pt-6'} border-t`}>
          <FacebookStyleComments speakerId={speaker.id} speakerName={speaker.name} />
        </div>
      </div>

      {/* Edit Modal */}
      <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Edit className="h-5 w-5" />
              Edit Speaker: {editForm.name}
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-6 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  value={editForm.name || ''}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="role">Role</Label>
                <Input
                  id="role"
                  value={editForm.role || ''}
                  onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="country">Country</Label>
                <Input
                  id="country"
                  value={editForm.country || ''}
                  onChange={(e) => setEditForm({ ...editForm, country: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="status">Status</Label>
                <Select 
                  value={editForm.status || ''} 
                  onValueChange={(value) => {
                    console.log('🔄 Status changing from', editForm.status, 'to', value);
                    setEditForm({ ...editForm, status: value });
                    console.log('✅ New editForm will be:', { ...editForm, status: value });
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Proposed">Proposed</SelectItem>
                    <SelectItem value="In Review">In Review</SelectItem>
                    <SelectItem value="To be contacted">To be contacted</SelectItem>
                    <SelectItem value="Available">Available</SelectItem>
                    <SelectItem value="Shortlisted">Shortlisted</SelectItem>
                    <SelectItem value="Finalized">Finalized</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="theme">Speaker Theme</Label>
              <Select value={editForm.theme || 'none'} onValueChange={(value) => setEditForm({ ...editForm, theme: value === 'none' ? null : value })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select theme category (optional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No specific theme</SelectItem>
                  <SelectItem value="Storytelling & Narrative">Storytelling & Narrative</SelectItem>
                  <SelectItem value="Leadership & Culture">Leadership & Culture</SelectItem>
                  <SelectItem value="Communication & Presence">Communication & Presence</SelectItem>
                  <SelectItem value="Technology & Data">Technology & Data</SelectItem>
                  <SelectItem value="Marketing & Brand Strategy">Marketing & Brand Strategy</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="domain">Primary Domain</Label>
              <Input
                id="domain"
                value={editForm.domain || ''}
                onChange={(e) => setEditForm({ ...editForm, domain: e.target.value })}
              />
            </div>

            <div>
              <Label htmlFor="signatureConcepts">Signature Concepts</Label>
              <Textarea
                id="signatureConcepts"
                value={editForm.signatureConcepts || ''}
                onChange={(e) => setEditForm({ ...editForm, signatureConcepts: e.target.value })}
                rows={3}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="style">Speaking Style</Label>
                <Input
                  id="style"
                  value={editForm.style || ''}
                  onChange={(e) => setEditForm({ ...editForm, style: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="tone">Tone</Label>
                <Input
                  id="tone"
                  value={editForm.tone || ''}
                  onChange={(e) => setEditForm({ ...editForm, tone: e.target.value })}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="eventTypes">Ideal Event Types</Label>
              <Input
                id="eventTypes"
                value={editForm.eventTypes || ''}
                onChange={(e) => setEditForm({ ...editForm, eventTypes: e.target.value })}
              />
            </div>

            <div>
              <Label htmlFor="languages">Languages</Label>
              <Input
                id="languages"
                value={editForm.languages || ''}
                onChange={(e) => {
                  console.log('🔄 Languages changing from', editForm.languages, 'to', e.target.value);
                  setEditForm({ ...editForm, languages: e.target.value });
                  console.log('✅ New editForm will be:', { ...editForm, languages: e.target.value });
                }}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="linkedin">LinkedIn URL</Label>
                <Input
                  id="linkedin"
                  type="url"
                  value={editForm.linkedin || ''}
                  onChange={(e) => setEditForm({ ...editForm, linkedin: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="video">Video URL</Label>
                <Input
                  id="video"
                  type="url"
                  value={editForm.video || ''}
                  onChange={(e) => setEditForm({ ...editForm, video: e.target.value })}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="price">Speaker Fee</Label>
              <Input
                id="price"
                value={editForm.price || ''}
                onChange={(e) => setEditForm({ ...editForm, price: e.target.value })}
                placeholder="e.g., $5,000, €3,000, or negotiable"
              />
            </div>

            <div>
              <Label>Profile Image</Label>
              <Tabs value={imageUploadMode} onValueChange={(value) => setImageUploadMode(value as 'url' | 'upload')}>
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="url" className="flex items-center gap-2">
                    <LinkIcon className="h-4 w-4" />
                    URL
                  </TabsTrigger>
                  <TabsTrigger value="upload" className="flex items-center gap-2">
                    <Upload className="h-4 w-4" />
                    Upload
                  </TabsTrigger>
                </TabsList>
                <TabsContent value="url" className="mt-3">
                  <Input
                    type="url"
                    value={editForm.imageUrl || ''}
                    onChange={(e) => setEditForm({ ...editForm, imageUrl: e.target.value })}
                    placeholder="Enter image URL"
                  />
                </TabsContent>
                <TabsContent value="upload" className="mt-3">
                  <div className="space-y-3">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full"
                    >
                      <Upload className="h-4 w-4 mr-2" />
                      Choose Image File
                    </Button>
                    {editForm.imageUrl && editForm.imageUrl.startsWith('data:') && (
                      <div className="mt-2">
                        <img 
                          src={editForm.imageUrl} 
                          alt="Preview" 
                          className="w-20 h-20 rounded-lg object-cover border"
                        />
                        <p className="text-xs text-gray-500 mt-1">Image uploaded successfully</p>
                      </div>
                    )}
                  </div>
                </TabsContent>
              </Tabs>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t">
            <Button
              variant="outline"
              onClick={() => setIsEditModalOpen(false)}
            >
              <X className="h-4 w-4 mr-1" />
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={updateSpeakerMutation.isPending}
            >
              <Save className="h-4 w-4 mr-1" />
              {updateSpeakerMutation.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Video Modal */}
      <Dialog open={isVideoModalOpen} onOpenChange={setIsVideoModalOpen}>
        <DialogContent className={`${isMobile ? 'max-w-[95vw] max-h-[85vh] p-4' : 'max-w-4xl max-h-[90vh]'}`}>
          <DialogHeader>
            <DialogTitle className={`flex items-center gap-2 ${isMobile ? 'text-lg' : ''}`}>
              <svg className={`${isMobile ? 'w-4 h-4' : 'w-5 h-5'} text-red-600`} fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd"/>
              </svg>
              {speaker.name} - Video
            </DialogTitle>
          </DialogHeader>
          
          <div className={`${isMobile ? 'space-y-3' : 'space-y-4'}`}>
            {/* Embedded Video */}
            {speaker.video && extractYouTubeId(speaker.video) && (
              <div className={`aspect-video w-full ${isMobile ? 'rounded-md' : 'rounded-lg'}`}>
                <iframe
                  src={`https://www.youtube.com/embed/${extractYouTubeId(speaker.video)}`}
                  title={`${speaker.name} Video`}
                  frameBorder="0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className={`w-full h-full ${isMobile ? 'rounded-md' : 'rounded-lg'}`}
                ></iframe>
              </div>
            )}
            
            {/* Action Buttons */}
            <div className={`flex ${isMobile ? 'flex-col gap-2' : 'gap-3 justify-center'} ${isMobile ? 'pt-3' : 'pt-4'} border-t`}>
              <Button
                variant="outline"
                onClick={() => setIsVideoModalOpen(false)}
                className={`${isMobile ? 'w-full text-sm' : ''}`}
              >
                <X className={`${isMobile ? 'h-3 w-3 mr-2' : 'h-4 w-4 mr-2'}`} />
                Close
              </Button>
              
              <Button
                onClick={() => {
                  const searchUrl = createYouTubeSearchUrl(speaker.name);
                  window.open(searchUrl, '_blank', 'noopener,noreferrer');
                }}
                className={`bg-red-600 hover:bg-red-700 text-white ${isMobile ? 'w-full text-sm' : ''}`}
              >
                <Search className={`${isMobile ? 'h-3 w-3 mr-2' : 'h-4 w-4 mr-2'}`} />
                {isMobile ? 'More videos' : 'Watch more videos from this speaker'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
