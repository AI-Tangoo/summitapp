import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Edit, Trash2, MessageSquare, Upload, ExternalLink } from "lucide-react";
import { Speaker, SpeakerComment, type InsertSpeaker } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import RichTextEditor from "@/components/ui/rich-text-editor";
import RichTextDisplay from "@/components/ui/rich-text-display";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertSpeakerSchema } from "@shared/schema";
import { z } from "zod";
import { format } from "date-fns";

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

export default function SpeakerManagement() {
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedSpeaker, setSelectedSpeaker] = useState<Speaker | null>(null);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isCommentsDialogOpen, setIsCommentsDialogOpen] = useState(false);
  const [newComment, setNewComment] = useState("");

  const { data: speakers = [], isLoading } = useQuery<Speaker[]>({
    queryKey: ['/api/speakers'],
  });

  const { data: speakerComments = [] } = useQuery<SpeakerComment[]>({
    queryKey: ['/api/speakers', selectedSpeaker?.id, 'comments'],
    enabled: !!selectedSpeaker?.id,
  });

  const createSpeakerMutation = useMutation({
    mutationFn: async (data: SpeakerFormData) => {
      return await apiRequest('/api/speakers', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/speakers'] });
      setIsCreateDialogOpen(false);
      toast({ title: "Speaker created successfully" });
    },
    onError: () => {
      toast({ title: "Failed to create speaker", variant: "destructive" });
    },
  });

  const updateSpeakerMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<SpeakerFormData> }) => {
      return await apiRequest(`/api/speakers/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
    },
    onSuccess: async () => {
      // Force complete cache refresh for immediate UI update
      console.log('🚀 Speaker updated in management, forcing fresh data fetch');
      await queryClient.invalidateQueries({ queryKey: ['/api/speakers'] });
      
      // Force immediate re-render by refetching
      await queryClient.refetchQueries({ queryKey: ['/api/speakers'] });
      
      setIsEditDialogOpen(false);
      setSelectedSpeaker(null);
      toast({ title: "Speaker updated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to update speaker", variant: "destructive" });
    },
  });

  const deleteSpeakerMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest(`/api/speakers/${id}`, {
        method: 'DELETE',
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/speakers'] });
      toast({ title: "Speaker deleted successfully" });
    },
    onError: () => {
      toast({ title: "Failed to delete speaker", variant: "destructive" });
    },
  });

  const createCommentMutation = useMutation({
    mutationFn: async ({ speakerId, comment }: { speakerId: number; comment: string }) => {
      return await apiRequest(`/api/speakers/${speakerId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ comment }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/speakers', selectedSpeaker?.id, 'comments'] });
      setNewComment("");
      toast({ title: "Comment added successfully" });
    },
    onError: () => {
      toast({ title: "Failed to add comment", variant: "destructive" });
    },
  });

  const createForm = useForm<SpeakerFormData>({
    resolver: zodResolver(insertSpeakerSchema),
    defaultValues: {
      speakerId: '',
      name: '',
      role: '',
      status: 'Proposed',
      country: '',
      domain: '',
      signatureConcepts: '',
      style: '',
      tone: '',
      eventTypes: '',
      languages: '',
      linkedin: '',
      video: '',
      imageUrl: '',
      theme: '',
    },
  });

  const editForm = useForm<SpeakerFormData>({
    resolver: zodResolver(insertSpeakerSchema.partial()),
  });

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

  const canEditSpeakers = () => {
    return ['super_admin', 'admin'].includes(user?.role || '');
  };

  const canDeleteSpeakers = () => {
    return ['super_admin', 'admin'].includes(user?.role || '');
  };

  const canProposeSpeakers = () => {
    return ['super_admin', 'admin', 'approver', 'contributor'].includes(user?.role || '');
  };

  const canComment = () => {
    return ['super_admin', 'admin', 'approver', 'contributor'].includes(user?.role || '');
  };

  const openEditDialog = (speaker: Speaker) => {
    setSelectedSpeaker(speaker);
    editForm.reset(speaker);
    setIsEditDialogOpen(true);
  };

  const openCommentsDialog = (speaker: Speaker) => {
    setSelectedSpeaker(speaker);
    setIsCommentsDialogOpen(true);
  };

  if (!isAuthenticated) {
    return (
      <div className="container mx-auto p-6">
        <div className="text-center py-8">
          <h1 className="text-2xl font-bold text-gray-600">Please log in to access Speaker Management</h1>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="container mx-auto p-6">
        <div className="text-center py-8">Loading speakers...</div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-800">Speaker Management</h1>
          <p className="text-gray-600 mt-2">Manage speaker profiles, status, and discussions</p>
        </div>
        {canProposeSpeakers() && (
          <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="w-4 h-4 mr-2" />
                Propose Speaker
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Propose New Speaker</DialogTitle>
              </DialogHeader>
              <form onSubmit={createForm.handleSubmit((data) => createSpeakerMutation.mutate(data))} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="create-speakerId">Speaker ID</Label>
                    <Input
                      id="create-speakerId"
                      {...createForm.register('speakerId')}
                      placeholder="unique-speaker-id"
                    />
                  </div>
                  <div>
                    <Label htmlFor="create-name">Full Name</Label>
                    <Input
                      id="create-name"
                      {...createForm.register('name')}
                      placeholder="Speaker's full name"
                    />
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="create-role">Role/Title</Label>
                    <Input
                      id="create-role"
                      {...createForm.register('role')}
                      placeholder="CEO, Expert, etc."
                    />
                  </div>
                  <div>
                    <Label htmlFor="create-country">Country</Label>
                    <Input
                      id="create-country"
                      {...createForm.register('country')}
                      placeholder="United States"
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="create-imageUrl">Profile Picture URL</Label>
                  <div className="flex gap-2">
                    <Input
                      id="create-imageUrl"
                      {...createForm.register('imageUrl')}
                      placeholder="https://example.com/image.jpg"
                    />
                    <Button type="button" variant="outline">
                      <Upload className="w-4 h-4" />
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="create-video">Video URL</Label>
                    <Input
                      id="create-video"
                      {...createForm.register('video')}
                      placeholder="https://youtube.com/watch?v=..."
                    />
                  </div>
                  <div>
                    <Label htmlFor="create-linkedin">LinkedIn URL</Label>
                    <Input
                      id="create-linkedin"
                      {...createForm.register('linkedin')}
                      placeholder="https://linkedin.com/in/..."
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="create-domain">Domain/Expertise</Label>
                  <Input
                    id="create-domain"
                    {...createForm.register('domain')}
                    placeholder="Leadership, Technology, Marketing, etc."
                  />
                </div>

                <div>
                  <Label htmlFor="create-signatureConcepts">Signature Concepts</Label>
                  <RichTextEditor
                    content={createForm.watch('signatureConcepts') || ''}
                    onChange={(content) => createForm.setValue('signatureConcepts', content)}
                    placeholder="Key concepts and methodologies this speaker is known for"
                    className="min-h-[100px]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="create-style">Speaking Style</Label>
                    <Input
                      id="create-style"
                      {...createForm.register('style')}
                      placeholder="Interactive, formal, entertaining, etc."
                    />
                  </div>
                  <div>
                    <Label htmlFor="create-tone">Tone</Label>
                    <Input
                      id="create-tone"
                      {...createForm.register('tone')}
                      placeholder="Professional, casual, inspiring, etc."
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="create-eventTypes">Event Types</Label>
                    <Input
                      id="create-eventTypes"
                      {...createForm.register('eventTypes')}
                      placeholder="Conferences, workshops, corporate events"
                    />
                  </div>
                  <div>
                    <Label htmlFor="create-languages">Languages</Label>
                    <Input
                      id="create-languages"
                      {...createForm.register('languages')}
                      placeholder="English, Spanish, French, etc."
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="create-theme">Speaker Theme</Label>
                  <Select onValueChange={(value) => createForm.setValue('theme', value)}>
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

                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={createSpeakerMutation.isPending}>
                    {createSpeakerMutation.isPending ? 'Creating...' : 'Create Speaker'}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <div className="grid gap-6">
        {speakers.map((speaker) => (
          <Card key={speaker.id} className="hover:shadow-lg transition-shadow">
            <CardHeader>
              <div className="flex justify-between items-start">
                <div className="flex gap-4">
                  <img
                    src={speaker.imageUrl || 'https://placehold.co/80x80/E2E8F0/4A5568?text=SP'}
                    alt={speaker.name}
                    className="w-20 h-20 rounded-lg object-cover"
                    onError={(e) => {
                      e.currentTarget.src = 'https://placehold.co/80x80/E2E8F0/4A5568?text=SP';
                    }}
                  />
                  <div className="flex-1">
                    <CardTitle className="text-xl">{speaker.name}</CardTitle>
                    <p className="text-gray-600 mb-2">{speaker.role}</p>
                    <Badge className={getStatusColor(speaker.status)}>
                      {speaker.status}
                    </Badge>
                    <p className="text-sm text-gray-500 mt-2">{speaker.country}</p>
                    {speaker.theme && (
                      <Badge variant="outline" className="mt-2">
                        {speaker.theme}
                      </Badge>
                    )}
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openCommentsDialog(speaker)}
                  >
                    <MessageSquare className="w-4 h-4" />
                  </Button>
                  {canEditSpeakers() && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openEditDialog(speaker)}
                    >
                      <Edit className="w-4 h-4" />
                    </Button>
                  )}
                  {canDeleteSpeakers() && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        if (confirm('Are you sure you want to delete this speaker?')) {
                          deleteSpeakerMutation.mutate(speaker.id);
                        }
                      }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <h4 className="font-semibold text-gray-800 mb-2">Domain & Expertise</h4>
                  <p className="text-sm text-gray-600 mb-3">{speaker.domain}</p>
                  
                  <h4 className="font-semibold text-gray-800 mb-2">Signature Concepts</h4>
                  <div className="text-sm text-gray-600 mb-3">
                    <RichTextDisplay content={speaker.signatureConcepts || ''} />
                  </div>
                </div>
                <div>
                  <h4 className="font-semibold text-gray-800 mb-2">Speaking Style</h4>
                  <p className="text-sm text-gray-600 mb-3">{speaker.style}</p>
                  
                  <h4 className="font-semibold text-gray-800 mb-2">Tone & Energy</h4>
                  <p className="text-sm text-gray-600 mb-3">{speaker.tone}</p>
                </div>
              </div>
              
              <div className="flex gap-4 mt-4">
                {speaker.video && (
                  <Button variant="outline" size="sm" asChild>
                    <a href={speaker.video} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="w-4 h-4 mr-2" />
                      Watch Video
                    </a>
                  </Button>
                )}
                {speaker.linkedin && (
                  <Button variant="outline" size="sm" asChild>
                    <a href={speaker.linkedin} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="w-4 h-4 mr-2" />
                      LinkedIn
                    </a>
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Speaker</DialogTitle>
          </DialogHeader>
          {selectedSpeaker && (
            <form onSubmit={editForm.handleSubmit((data) => 
              updateSpeakerMutation.mutate({ id: selectedSpeaker.id, data })
            )} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="edit-name">Full Name</Label>
                  <Input
                    id="edit-name"
                    {...editForm.register('name')}
                  />
                </div>
                <div>
                  <Label htmlFor="edit-status">Status</Label>
                  <Select onValueChange={(value) => editForm.setValue('status', value)} defaultValue={selectedSpeaker.status}>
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
              </div>

              <div>
                <Label htmlFor="edit-theme">Speaker Theme</Label>
                <Select onValueChange={(value) => editForm.setValue('theme', value)} defaultValue={selectedSpeaker.theme || ''}>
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

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={updateSpeakerMutation.isPending}>
                  {updateSpeakerMutation.isPending ? 'Updating...' : 'Update Speaker'}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Comments Dialog */}
      <Dialog open={isCommentsDialogOpen} onOpenChange={setIsCommentsDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Speaker Discussion: {selectedSpeaker?.name}</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            {canComment() && (
              <div className="border-b pb-4">
                <Label htmlFor="new-comment">Add Comment</Label>
                <div className="mt-2">
                  <RichTextEditor
                    content={newComment}
                    onChange={setNewComment}
                    placeholder="Share your thoughts about this speaker..."
                    className="min-h-[100px]"
                  />
                </div>
                <Button 
                  onClick={() => selectedSpeaker && createCommentMutation.mutate({ 
                    speakerId: selectedSpeaker.id, 
                    comment: newComment 
                  })}
                  disabled={!newComment.trim() || createCommentMutation.isPending}
                  className="mt-2"
                >
                  {createCommentMutation.isPending ? 'Adding...' : 'Add Comment'}
                </Button>
              </div>
            )}

            <div className="space-y-3">
              {speakerComments.length === 0 ? (
                <p className="text-gray-500 text-center py-4">No comments yet. Start the discussion!</p>
              ) : (
                speakerComments.map((comment) => (
                  <div key={comment.id} className="border rounded-lg p-4">
                    <div className="flex justify-between items-start mb-2">
                      <div className="font-medium text-gray-800">{comment.userEmail}</div>
                      <div className="text-sm text-gray-500">
                        {comment.createdAt && format(new Date(comment.createdAt), 'MMM d, yyyy HH:mm')}
                      </div>
                    </div>
                    <div className="text-gray-700">
                      <RichTextDisplay content={comment.comment} />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}