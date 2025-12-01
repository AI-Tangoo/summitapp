import { Speaker } from "@shared/schema";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Trash2 } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

interface SpeakerComparisonProps {
  speakers: Speaker[];
  isLoading?: boolean;
}

export default function SpeakerComparison({ speakers, isLoading = false }: SpeakerComparisonProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  // Ensure speakers is always an array
  const speakersArray = Array.isArray(speakers) ? speakers : [];

  const canDeleteSpeakers = () => {
    return ['super_admin', 'admin'].includes(user?.role || '');
  };

  const deleteMutation = useMutation({
    mutationFn: async (speakerId: number) => {
      return apiRequest(`/api/speakers/${speakerId}`, {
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
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete speaker.",
        variant: "destructive",
      });
    }
  });

  if (isLoading) {
    return <div className="text-center py-8">Loading speakers...</div>;
  }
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
              <th scope="col" className="px-6 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {speakersArray.map((speaker) => {
              const getStatusBadgeVariant = (status: string) => {
                switch (status) {
                  case 'Proposed':
                    return 'bg-blue-100 text-blue-800';
                  case 'In Review':
                    return 'bg-yellow-100 text-yellow-800';
                  case 'To be contacted':
                    return 'bg-orange-100 text-orange-800';
                  case 'Available':
                    return 'bg-green-100 text-green-800';
                  case 'Shortlisted':
                    return 'bg-purple-100 text-purple-800';
                  case 'Finalized':
                    return 'bg-emerald-100 text-emerald-800';
                  default:
                    return 'bg-gray-100 text-gray-800';
                }
              };
              
              const statusColor = getStatusBadgeVariant(speaker.status);
              
              return (
                <tr key={speaker.speakerId} className="bg-white border-b hover:bg-gray-50">
                  <td className="px-6 py-4 font-medium text-gray-900">
                    <div className="flex items-center">
                      <img 
                        className="w-10 h-10 rounded-full mr-3" 
                        src={speaker.imageUrl || 'https://placehold.co/40x40/E2E8F0/4A5568?text=SP'} 
                        alt={speaker.name}
                        onError={(e) => {
                          e.currentTarget.src = 'https://placehold.co/40x40/E2E8F0/4A5568?text=SP';
                        }}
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
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={() => {
                          // Switch to profile view and select this speaker
                          window.dispatchEvent(new CustomEvent('switchToSpeakerProfile', { 
                            detail: { speakerId: speaker.speakerId } 
                          }));
                        }}
                        className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 text-sm"
                        data-testid={`button-view-profile-${speaker.id}`}
                      >
                        <ExternalLink className="h-4 w-4" />
                        View Profile
                      </button>
                      
                      {canDeleteSpeakers() && (
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={deleteMutation.isPending}
                              className="text-red-600 hover:text-red-800 hover:bg-red-50 p-1 h-auto"
                              data-testid={`button-delete-speaker-${speaker.id}`}
                            >
                              <Trash2 className="h-4 w-4" />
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
                                onClick={() => deleteMutation.mutate(speaker.id)}
                                className="bg-red-600 hover:bg-red-700"
                              >
                                Delete Permanently
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      )}
                    </div>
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
