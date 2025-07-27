import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRoute } from "wouter";
import { Speaker, type InsertSpeaker } from "@shared/schema";
import { useAuth } from "@/hooks/useAuth";
import { useMobile } from "@/hooks/useMobile";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Edit, Save, X, Upload, ExternalLink, Trash2, Eye, EyeOff, Search } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import FacebookStyleComments from "@/components/speakers/facebook-style-comments";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertSpeakerSchema } from "@shared/schema";
import { z } from "zod";

const speakerStatuses = [
  "Proposed",
  "In Review", 
  "To be contacted",
  "Available",
  "Shortlisted",
  "Finalized"
];

const speakerThemes = [
  "Storytelling & Narrative",
  "Leadership & Culture",
  "Communication & Presence", 
  "Technology & Data",
  "Marketing & Brand Strategy"
];

type SpeakerFormData = z.infer<typeof insertSpeakerSchema>;

export default function SpeakerDetail() {
  const [match, params] = useRoute("/speakers/:speakerId");
  const [isEditMode, setIsEditMode] = useState(false);
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
  const { user, isAuthenticated } = useAuth();
  const { isMobile } = useMobile();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: speaker, isLoading } = useQuery<Speaker>({
    queryKey: ['/api/speakers', params?.speakerId],
    enabled: !!params?.speakerId,
  });

  const form = useForm<SpeakerFormData>({
    resolver: zodResolver(insertSpeakerSchema.partial()),
  });

  // Utility functions for video modal
  const extractYouTubeId = (url: string): string | null => {
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const match = url.match(regExp);
    return (match && match[2].length === 11) ? match[2] : null;
  };

  const createYouTubeSearchUrl = (speakerName: string): string => {
    return `https://www.youtube.com/results?search_query=${encodeURIComponent(speakerName)}`;
  };

  useEffect(() => {
    if (speaker && isEditMode) {
      form.reset(speaker);
    }
  }, [speaker, isEditMode, form]);



  const updateSpeakerMutation = useMutation({
    mutationFn: async (data: Partial<SpeakerFormData>) => {
      return await apiRequest(`/api/speakers/${speaker?.id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
    },
    onSuccess: async () => {
      // Force complete cache refresh for immediate UI update
      console.log('🚀 Speaker updated, forcing fresh data fetch');
      await queryClient.invalidateQueries({ queryKey: ['/api/speakers'] });
      await queryClient.invalidateQueries({ queryKey: ['/api/speakers', params?.speakerId] });
      
      // Force immediate re-render by refetching
      await queryClient.refetchQueries({ queryKey: ['/api/speakers'] });
      
      setIsEditMode(false);
      toast({ title: "Speaker updated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to update speaker", variant: "destructive" });
    },
  });

  const deleteSpeakerMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest(`/api/speakers/${speaker?.id}`, {
        method: 'DELETE',
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/speakers'] });
      toast({ title: "Speaker deleted successfully" });
      // Redirect to speakers page
      window.location.href = "/speakers";
    },
    onError: () => {
      toast({ title: "Failed to delete speaker", variant: "destructive" });
    },
  });

  const toggleVisibilityMutation = useMutation({
    mutationFn: async (visible: boolean) => {
      return await apiRequest(`/api/speakers/${speaker?.id}`, {
        method: 'PUT',
        body: JSON.stringify({ visible }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/speakers'] });
      queryClient.invalidateQueries({ queryKey: ['/api/speakers', params?.speakerId] });
      toast({ title: "Speaker visibility updated" });
    },
    onError: () => {
      toast({ title: "Failed to update visibility", variant: "destructive" });
    },
  });

  const canEditSpeakers = () => {
    return ['super_admin', 'admin'].includes(user?.role || '');
  };

  const canDeleteSpeakers = () => {
    return ['super_admin', 'admin'].includes(user?.role || '');
  };

  const getStatusColor = (status: string) => {
    const colors = {
      'Proposed': 'bg-gray-100 text-gray-800',
      'In Review': 'bg-yellow-100 text-yellow-800',
      'To be contacted': 'bg-blue-100 text-blue-800',
      'Available': 'bg-green-100 text-green-800',
      'Shortlisted': 'bg-purple-100 text-purple-800',
      'Finalized': 'bg-emerald-100 text-emerald-800',
    };
    return colors[status as keyof typeof colors] || 'bg-gray-100 text-gray-800';
  };

  const handleSave = () => {
    const formData = form.getValues();
    updateSpeakerMutation.mutate(formData);
  };

  const handleCancel = () => {
    setIsEditMode(false);
    if (speaker) {
      form.reset(speaker);
    }
  };

  const handleDelete = () => {
    if (confirm('Are you sure you want to permanently delete this speaker? This action cannot be undone.')) {
      deleteSpeakerMutation.mutate();
    }
  };

  if (!match || !params?.speakerId) {
    return <div className="container mx-auto p-6">Speaker not found</div>;
  }

  if (isLoading) {
    return (
      <div className="container mx-auto p-6">
        <div className="text-center py-8">Loading speaker details...</div>
      </div>
    );
  }

  if (!speaker) {
    return (
      <div className="container mx-auto p-6">
        <div className="text-center py-8">Speaker not found</div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-start mb-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-800">Speaker Profile</h1>
            <p className="text-gray-600 mt-2">Detailed view and management</p>
          </div>
          
          {isAuthenticated && canEditSpeakers() && (
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => toggleVisibilityMutation.mutate(!speaker.visible)}
                className="flex items-center gap-2"
              >
                {speaker.visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                {speaker.visible ? 'Hide' : 'Show'}
              </Button>
              
              {!isEditMode ? (
                <Button onClick={() => setIsEditMode(true)} className="flex items-center gap-2">
                  <Edit className="h-4 w-4" />
                  Edit Mode
                </Button>
              ) : (
                <div className="flex gap-2">
                  <Button onClick={handleSave} disabled={updateSpeakerMutation.isPending}>
                    <Save className="h-4 w-4 mr-2" />
                    {updateSpeakerMutation.isPending ? 'Saving...' : 'Save'}
                  </Button>
                  <Button variant="outline" onClick={handleCancel}>
                    <X className="h-4 w-4 mr-2" />
                    Cancel
                  </Button>
                </div>
              )}
              
              {canDeleteSpeakers() && (
                <Button
                  variant="destructive"
                  onClick={handleDelete}
                  disabled={deleteSpeakerMutation.isPending}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Main Content */}
        <Card className="mb-8">
          <CardContent className="p-8">
            <div className="grid md:grid-cols-3 gap-8">
              {/* Profile Picture Section */}
              <div className="text-center">
                <div className="relative inline-block">
                  <img
                    src={isEditMode ? form.watch('imageUrl') || speaker.imageUrl || 'https://placehold.co/200x200/E2E8F0/4A5568?text=SP' : speaker.imageUrl || 'https://placehold.co/200x200/E2E8F0/4A5568?text=SP'}
                    alt={speaker.name}
                    className="w-48 h-48 rounded-lg object-cover mx-auto shadow-lg"
                    onError={(e) => {
                      e.currentTarget.src = 'https://placehold.co/200x200/E2E8F0/4A5568?text=SP';
                    }}
                  />
                  {isEditMode && (
                    <Button
                      variant="secondary"
                      size="sm"
                      className="absolute top-2 right-2"
                      onClick={() => {
                        // In a real implementation, this would open a file picker
                        const newUrl = prompt('Enter new image URL:');
                        if (newUrl) {
                          form.setValue('imageUrl', newUrl);
                        }
                      }}
                    >
                      <Upload className="h-4 w-4" />
                    </Button>
                  )}
                </div>

                {isEditMode && (
                  <div className="mt-4">
                    <Label htmlFor="imageUrl">Profile Picture URL</Label>
                    <Input
                      id="imageUrl"
                      {...form.register('imageUrl')}
                      placeholder="https://example.com/image.jpg"
                      className="mt-1"
                    />
                  </div>
                )}
              </div>

              {/* Basic Information */}
              <div className="md:col-span-2 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    {isEditMode ? (
                      <div>
                        <Label htmlFor="name">Full Name</Label>
                        <Input
                          id="name"
                          {...form.register('name')}
                          className="mt-1"
                        />
                      </div>
                    ) : (
                      <div>
                        <h2 className="text-2xl font-bold text-gray-800">{speaker.name}</h2>
                        <p className="text-gray-600">{speaker.role}</p>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col gap-2">
                    {isEditMode ? (
                      <div>
                        <Label htmlFor="status">Status</Label>
                        <Select onValueChange={(value) => form.setValue('status', value)} defaultValue={speaker.status}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {speakerStatuses.map((status) => (
                              <SelectItem key={status} value={status}>
                                {status}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    ) : (
                      <Badge className={getStatusColor(speaker.status)}>
                        {speaker.status}
                      </Badge>
                    )}
                    
                    {speaker.theme && (
                      <Badge variant="outline" className="w-fit">
                        {speaker.theme}
                      </Badge>
                    )}
                  </div>
                </div>

                {isEditMode && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="role">Role/Title</Label>
                      <Input
                        id="role"
                        {...form.register('role')}
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="country">Country</Label>
                      <Input
                        id="country"
                        {...form.register('country')}
                        className="mt-1"
                      />
                    </div>
                  </div>
                )}

                {/* CTA Buttons */}
                <div className="flex gap-4">
                  {isEditMode ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
                      <div>
                        <Label htmlFor="video">Video URL</Label>
                        <Input
                          id="video"
                          {...form.register('video')}
                          placeholder="https://youtube.com/watch?v=..."
                          className="mt-1"
                        />
                      </div>
                      <div>
                        <Label htmlFor="linkedin">LinkedIn URL</Label>
                        <Input
                          id="linkedin"
                          {...form.register('linkedin')}
                          placeholder="https://linkedin.com/in/..."
                          className="mt-1"
                        />
                      </div>
                    </div>
                  ) : (
                    <>
                      {speaker.video && (
                        <Button 
                          variant="outline"
                          onClick={() => setIsVideoModalOpen(true)}
                        >
                          <ExternalLink className="w-4 h-4 mr-2" />
                          Watch Video
                        </Button>
                      )}
                      {speaker.linkedin && (
                        <Button variant="outline" asChild>
                          <a href={speaker.linkedin} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="w-4 h-4 mr-2" />
                            LinkedIn
                          </a>
                        </Button>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Detailed Information */}
            <div className="mt-8 pt-8 border-t">
              <div className="grid md:grid-cols-2 gap-8">
                <div className="space-y-6">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-800 mb-3">Domain & Expertise</h3>
                    {isEditMode ? (
                      <Textarea
                        {...form.register('domain')}
                        placeholder="Leadership, Technology, Marketing, etc."
                        rows={3}
                      />
                    ) : (
                      <p className="text-gray-600">{speaker.domain}</p>
                    )}
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold text-gray-800 mb-3">Signature Concepts</h3>
                    {isEditMode ? (
                      <Textarea
                        {...form.register('signatureConcepts')}
                        placeholder="Key concepts and methodologies..."
                        rows={4}
                      />
                    ) : (
                      <p className="text-gray-600">{speaker.signatureConcepts}</p>
                    )}
                  </div>
                </div>

                <div className="space-y-6">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-800 mb-3">Speaking Style</h3>
                    {isEditMode ? (
                      <Input
                        {...form.register('style')}
                        placeholder="Interactive, formal, entertaining, etc."
                      />
                    ) : (
                      <p className="text-gray-600">{speaker.style}</p>
                    )}
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold text-gray-800 mb-3">Tone & Energy</h3>
                    {isEditMode ? (
                      <Input
                        {...form.register('tone')}
                        placeholder="Professional, casual, inspiring, etc."
                      />
                    ) : (
                      <p className="text-gray-600">{speaker.tone}</p>
                    )}
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold text-gray-800 mb-3">Languages</h3>
                    {isEditMode ? (
                      <Input
                        {...form.register('languages')}
                        placeholder="English, Spanish, French, etc."
                      />
                    ) : (
                      <p className="text-gray-600">{speaker.languages}</p>
                    )}
                  </div>

                  {isEditMode && (
                    <div>
                      <Label htmlFor="theme">Speaker Theme</Label>
                      <Select onValueChange={(value) => form.setValue('theme', value)} defaultValue={speaker.theme || ''}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a theme" />
                        </SelectTrigger>
                        <SelectContent>
                          {speakerThemes.map((theme) => (
                            <SelectItem key={theme} value={theme}>
                              {theme}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Comments Section */}
        {isAuthenticated && (
          <Card className="mt-8">
            <CardHeader>
              <CardTitle>Discussion</CardTitle>
            </CardHeader>
            <CardContent>
              <FacebookStyleComments 
                speakerId={speaker.id} 
                speakerName={speaker.name} 
              />
            </CardContent>
          </Card>
        )}

        {/* Video Modal */}
        {speaker && (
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
        )}

      </div>
    </div>
  );
}