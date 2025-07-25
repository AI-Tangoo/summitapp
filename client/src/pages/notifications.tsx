import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Clock, CheckCircle, XCircle, User, Calendar, MessageSquare, Bell, ExternalLink, Eye } from "lucide-react";

export default function Notifications() {
  const { canApproveProposals } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedSuggestion, setSelectedSuggestion] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<string>("comments");

  // Fetch suggestions
  const { data: suggestions = [], isLoading: suggestionsLoading } = useQuery({
    queryKey: ['/api/suggestions'],
    enabled: canApproveProposals,
  });

  // Fetch agenda versions to check for orphaned suggestions
  const { data: agendaVersions = [] } = useQuery({
    queryKey: ['/api/agenda/versions'],
    enabled: canApproveProposals,
  });

  // Fetch unread and read comments
  const { data: unreadComments = [], isLoading: unreadLoading } = useQuery({
    queryKey: ['/api/unread-comments'],
    enabled: canApproveProposals,
  });

  const { data: readComments = [], isLoading: readLoading } = useQuery({
    queryKey: ['/api/read-comments'],
    enabled: canApproveProposals,
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="outline" className="text-yellow-700 border-yellow-300 bg-yellow-50">
          <Clock className="w-3 h-3 mr-1" />
          Pending
        </Badge>;
      case 'approved':
        return <Badge variant="outline" className="text-green-700 border-green-300 bg-green-50">
          <CheckCircle className="w-3 h-3 mr-1" />
          Approved
        </Badge>;
      case 'rejected':
        return <Badge variant="outline" className="text-red-700 border-red-300 bg-red-50">
          <XCircle className="w-3 h-3 mr-1" />
          Rejected
        </Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  // Handle suggestion approval/rejection
  const suggestionMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      return await apiRequest(`/api/suggestions/${id}/status`, {
        method: "PUT",
        body: JSON.stringify({ status }),
      });
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Suggestion status updated successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/suggestions'] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to update suggestion status.",
        variant: "destructive",
      });
    },
  });

  const handleSuggestionAction = (id: number, status: string) => {
    suggestionMutation.mutate({ id, status });
  };

  // Check if a version is orphaned (no longer exists in current versions)
  const isVersionOrphaned = (versionName: string) => {
    if (!Array.isArray(agendaVersions) || !versionName) return false;
    return !agendaVersions.some((v: any) => v.name === versionName);
  };

  // Truncate long suggestions for card display
  const truncateText = (text: string, maxLength: number = 120) => {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + "...";
  };

  const renderSuggestionCard = (suggestion: any, index: number) => {
    const isLongSuggestion = suggestion.suggestion.length > 120;
    
    return (
      <Card key={`suggestion-${suggestion.id}-${index}`} className="hover:shadow-lg transition-all duration-200 border-l-4 border-l-blue-500 h-full flex flex-col">
        <CardHeader className="pb-4 bg-gradient-to-r from-gray-50 to-blue-50 flex-shrink-0 space-y-3">
          {/* Title Section */}
          <div className="flex items-start justify-between gap-3">
            <CardTitle className="text-base text-gray-900 flex items-center gap-2 flex-1 min-w-0">
              {suggestion.type === 'overall' ? (
                <div className="flex items-center gap-2">
                  <div className="p-1.5 bg-blue-100 rounded-lg flex-shrink-0">
                    <MessageSquare className="w-4 h-4 text-blue-600" />
                  </div>
                  <span className="truncate text-sm font-semibold">Overall Agenda Suggestion</span>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <div className="p-1.5 bg-purple-100 rounded-lg flex-shrink-0">
                    <Calendar className="w-4 h-4 text-purple-600" />
                  </div>
                  <span className="truncate text-sm font-semibold">Session: {suggestion.sessionTitle}</span>
                </div>
              )}
            </CardTitle>
            <div className="flex-shrink-0">
              {getStatusBadge(suggestion.status)}
            </div>
          </div>

          {/* User & Date Info */}
          <div className="flex items-center gap-4 text-xs text-gray-600">
            <div className="flex items-center gap-1">
              <User className="w-3 h-3" />
              <span className="font-medium">{suggestion.userEmail}</span>
            </div>
            <div className="flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              <span>{new Date(suggestion.createdAt).toLocaleDateString()}</span>
            </div>
          </div>

          {/* Version Badge */}
          {suggestion.versionName && (
            <div className="flex items-start">
              {isVersionOrphaned(suggestion.versionName) ? (
                <div className="inline-flex items-center gap-1.5 bg-gradient-to-r from-orange-50 to-red-50 border border-orange-300 px-2.5 py-1 rounded-full">
                  <div className="w-1.5 h-1.5 bg-orange-500 rounded-full animate-pulse"></div>
                  <span className="text-xs font-semibold text-orange-700">
                    Orphaned: {suggestion.versionName}
                  </span>
                </div>
              ) : (
                <div className="inline-flex items-center gap-1.5 bg-gradient-to-r from-emerald-50 to-blue-50 border border-emerald-300 px-2.5 py-1 rounded-full shadow-sm">
                  <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full"></div>
                  <span className="text-xs font-semibold text-emerald-700">
                    Version: {suggestion.versionName}
                  </span>
                </div>
              )}
            </div>
          )}
        </CardHeader>
        
        <CardContent className="pt-4 flex-1 flex flex-col">
          <div className="space-y-4 flex-1">
            {/* Suggestion Content */}
            <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm flex-1">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-1 h-4 bg-blue-500 rounded-full"></div>
                <span className="text-sm font-semibold text-gray-700">Suggestion Details</span>
              </div>
              <p className="text-sm text-gray-800 leading-relaxed mb-3">
                {truncateText(suggestion.suggestion)}
              </p>
              {isLongSuggestion && (
                <Dialog>
                  <DialogTrigger asChild>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="text-blue-600 hover:text-blue-700 hover:bg-blue-50 px-0 py-1 h-auto font-medium"
                    >
                      <Eye className="w-4 h-4 mr-1" />
                      Show More
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                    <DialogHeader>
                      <DialogTitle className="flex items-center gap-2 text-xl">
                        {suggestion.type === 'overall' ? (
                          <>
                            <MessageSquare className="w-6 h-6 text-blue-600" />
                            Overall Agenda Suggestion
                          </>
                        ) : (
                          <>
                            <Calendar className="w-6 h-6 text-purple-600" />
                            Session: {suggestion.sessionTitle}
                          </>
                        )}
                      </DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 mt-4">
                      <div className="flex items-center gap-4 text-sm text-gray-600 flex-wrap">
                        <div className="flex items-center gap-1">
                          <User className="w-4 h-4" />
                          <span className="font-medium">{suggestion.userEmail}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Calendar className="w-4 h-4" />
                          {new Date(suggestion.createdAt).toLocaleDateString()}
                        </div>
                        {suggestion.versionName && (
                          <div className="flex items-center gap-1">
                            {isVersionOrphaned(suggestion.versionName) ? (
                              <div className="flex items-center gap-1 bg-gradient-to-r from-orange-50 to-red-50 border border-orange-300 px-3 py-1 rounded-full">
                                <div className="w-2 h-2 bg-orange-500 rounded-full animate-pulse"></div>
                                <span className="text-xs font-semibold text-orange-700">
                                  Orphaned: {suggestion.versionName}
                                </span>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1 bg-gradient-to-r from-emerald-50 to-blue-50 border border-emerald-300 px-3 py-1.5 rounded-full shadow-sm">
                                <div className="w-2 h-2 bg-emerald-500 rounded-full"></div>
                                <span className="text-xs font-semibold text-emerald-700">
                                  Version: {suggestion.versionName}
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                        <div className="ml-auto">
                          {getStatusBadge(suggestion.status)}
                        </div>
                      </div>
                      
                      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-6">
                        <div className="flex items-center gap-2 mb-3">
                          <div className="w-1 h-6 bg-blue-500 rounded-full"></div>
                          <span className="text-lg font-semibold text-gray-800">Full Suggestion</span>
                        </div>
                        <p className="text-gray-800 leading-relaxed whitespace-pre-wrap">
                          {suggestion.suggestion}
                        </p>
                      </div>

                      {suggestion.status === 'pending' && canApproveProposals && (
                        <div className="flex gap-3 pt-4 border-t border-gray-100">
                          <Button
                            onClick={() => {
                              handleSuggestionAction(suggestion.id, 'approved');
                              setSelectedSuggestion(null);
                            }}
                            className="flex-1 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white shadow-md hover:shadow-lg transition-all duration-200"
                            disabled={suggestionMutation.isPending}
                          >
                            <CheckCircle className="w-4 h-4 mr-2" />
                            Approve Suggestion
                          </Button>
                          <Button
                            onClick={() => {
                              handleSuggestionAction(suggestion.id, 'rejected');
                              setSelectedSuggestion(null);
                            }}
                            variant="outline"
                            className="flex-1 border-red-300 text-red-700 hover:bg-red-50 hover:border-red-400 transition-all duration-200"
                            disabled={suggestionMutation.isPending}
                          >
                            <XCircle className="w-4 h-4 mr-2" />
                            Reject
                          </Button>
                        </div>
                      )}

                      {suggestion.reviewComment && (
                        <div className="p-4 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg">
                          <div className="flex items-center gap-2 mb-2">
                            <div className="w-1 h-4 bg-blue-500 rounded-full"></div>
                            <span className="text-sm font-semibold text-blue-700">Review Comment</span>
                          </div>
                          <p className="text-sm text-gray-800 leading-relaxed mb-2">
                            "{suggestion.reviewComment}"
                          </p>
                          {suggestion.reviewedBy && (
                            <p className="text-xs text-blue-600 font-medium">
                              Reviewed by {suggestion.reviewedBy} • {new Date(suggestion.reviewedAt).toLocaleDateString()}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </DialogContent>
                </Dialog>
              )}
            </div>
            
            {/* Category Label */}
            <div className="flex items-center gap-2 text-xs text-gray-500 pt-2 border-t border-gray-100 mt-auto">
              <div className="w-1.5 h-1.5 bg-gray-400 rounded-full"></div>
              <span className="font-medium">
                {suggestion.type === 'overall' ? 'Overall Agenda Feedback' : 'Session-Specific Suggestion'}
              </span>
            </div>
          </div>
          
          {/* Action Buttons */}
          {suggestion.status === 'pending' && canApproveProposals && (
            <div className="flex gap-2 pt-4 border-t border-gray-100 mt-4">
              <Button
                onClick={() => handleSuggestionAction(suggestion.id, 'approved')}
                size="sm"
                disabled={suggestionMutation.isPending}
                className="flex-1 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white shadow-md hover:shadow-lg transition-all duration-200 text-xs py-2"
              >
                <CheckCircle className="w-3 h-3 mr-1" />
                Approve
              </Button>
              <Button
                onClick={() => handleSuggestionAction(suggestion.id, 'rejected')}
                size="sm"
                disabled={suggestionMutation.isPending}
                variant="outline"
                className="flex-1 border-red-300 text-red-700 hover:bg-red-50 hover:border-red-400 transition-all duration-200 text-xs py-2"
              >
                <XCircle className="w-3 h-3 mr-1" />
                Reject
              </Button>
            </div>
          )}
          
          {/* Review Comment */}
          {suggestion.reviewComment && (
            <div className="mt-4 p-3 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-1 h-3 bg-blue-500 rounded-full"></div>
                <span className="text-xs font-semibold text-blue-700">Review Comment</span>
              </div>
              <p className="text-xs text-gray-800 leading-relaxed mb-2">
                "{suggestion.reviewComment}"
              </p>
              {suggestion.reviewedBy && (
                <p className="text-xs text-blue-600 font-medium">
                  Reviewed by {suggestion.reviewedBy} • {new Date(suggestion.reviewedAt).toLocaleDateString()}
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  if (!canApproveProposals) {
    return (
      <main className="container mx-auto p-4 sm:p-6 lg:p-8">
        <div className="text-center py-12">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Access Denied</h1>
          <p className="text-gray-600">You don't have permission to view suggestions.</p>
        </div>
      </main>
    );
  }

  const navigateToComment = async (speakerId: number, commentId: number) => {
    // Mark comment as read
    try {
      await apiRequest(`/api/comments/${commentId}/mark-read`, { method: 'POST' });
      // Invalidate queries to refresh the read/unread status
      queryClient.invalidateQueries({ queryKey: ['/api/unread-comments'] });
      queryClient.invalidateQueries({ queryKey: ['/api/read-comments'] });
    } catch (error) {
      console.error('Error marking comment as read:', error);
    }

    // Navigate to the main speakers page with the speaker ID as a URL parameter
    // This will allow the speakers page to automatically scroll to or highlight the specific speaker
    window.location.href = `/speakers?highlight=${speakerId}`;
  };

  // Filter suggestions by status
  const pendingSuggestions = Array.isArray(suggestions) ? suggestions.filter((s: any) => s.status === 'pending') : [];
  const reviewedSuggestions = Array.isArray(suggestions) ? suggestions.filter((s: any) => s.status !== 'pending') : [];

  return (
    <div className="min-h-screen bg-gray-50">
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Notifications</h1>
          <p className="mt-2 text-gray-600">Review and manage contributor suggestions and recent activity.</p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2 mb-8">
            <TabsTrigger value="comments" className="flex items-center gap-2">
              <Bell className="h-4 w-4" />
              Comments
              <Badge variant="outline" className="ml-1">
                {Array.isArray(unreadComments) ? unreadComments.length : 0}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="suggestions" className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4" />
              Suggestions
              <Badge variant="outline" className="ml-1">
                {pendingSuggestions.length}
              </Badge>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="comments">
            {/* Comments Section */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Bell className="h-5 w-5" />
                  Recent Comments
                </CardTitle>
              </CardHeader>
              <CardContent>
            {/* New Comments */}
            <div className="mb-8">
              <div className="flex items-center gap-3 mb-6">
                <h3 className="text-xl font-semibold text-gray-900">
                  New Comments
                </h3>
                <Badge variant="outline" className="text-blue-700 border-blue-300 bg-blue-50">
                  {Array.isArray(unreadComments) ? unreadComments.length : 0} new
                </Badge>
              </div>

              {unreadLoading ? (
                <div className="flex justify-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-tangoo-primary"></div>
                </div>
              ) : Array.isArray(unreadComments) && unreadComments.length > 0 ? (
                <div className="space-y-4">
                  {unreadComments.map((comment: any, index: number) => (
                    <Card 
                      key={`unread-${comment.id}-${index}`} 
                      className="cursor-pointer hover:shadow-md transition-shadow border-l-4 border-l-blue-500"
                      onClick={() => navigateToComment(comment.speakerId, comment.id)}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-start gap-4">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                              <span className="font-medium text-gray-900">{comment.userEmail}</span>
                              <span className="text-sm text-gray-500">•</span>
                              <span className="text-sm text-gray-500">{new Date(comment.createdAt).toLocaleDateString()}</span>
                            </div>
                            <p className="text-gray-800 mb-2">{comment.comment}</p>
                            <div className="flex items-center gap-2 text-sm text-gray-600">
                              <span>On speaker:</span>
                              <span className="font-medium">{comment.speakerName}</span>
                              <ExternalLink className="w-4 h-4" />
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <Card className="text-center py-12">
                  <CardContent>
                    <Bell className="w-12 h-12 text-blue-500 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      No New Comments
                    </h3>
                    <p className="text-gray-600">
                      New comments will appear here for review.
                    </p>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Recent Comments History */}
            <div>
              <h3 className="text-xl font-semibold text-gray-900 mb-6">
                Recent Comments History
              </h3>

              {readLoading ? (
                <div className="flex justify-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-tangoo-primary"></div>
                </div>
              ) : Array.isArray(readComments) && readComments.length > 0 ? (
                <div className="space-y-4">
                  {readComments.map((comment: any, index: number) => (
                    <Card 
                      key={`read-${comment.id}-${index}`} 
                      className="cursor-pointer hover:shadow-md transition-shadow border-l-4 border-l-gray-300"
                      onClick={() => navigateToComment(comment.speakerId, comment.id)}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-start gap-4">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                              <span className="font-medium text-gray-900">{comment.userEmail}</span>
                              <span className="text-sm text-gray-500">•</span>
                              <span className="text-sm text-gray-500">{new Date(comment.createdAt).toLocaleDateString()}</span>
                            </div>
                            <p className="text-gray-800 mb-2">{comment.comment}</p>
                            <div className="flex items-center gap-2 text-sm text-gray-600">
                              <span>On speaker:</span>
                              <span className="font-medium">{comment.speakerName}</span>
                              <ExternalLink className="w-4 h-4" />
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <Card className="text-center py-12">
                  <CardContent>
                    <MessageSquare className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      No Comment History
                    </h3>
                    <p className="text-gray-600">
                      Recent comments will appear here after being read.
                    </p>
                  </CardContent>
                </Card>
              )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="suggestions">
          {/* Suggestions Management Section */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5" />
                Suggestions Management
              </CardTitle>
            </CardHeader>
            <CardContent>
            {/* Pending Suggestions */}
            <div className="mb-8">
              <div className="flex items-center gap-3 mb-6">
                <h3 className="text-xl font-semibold text-gray-900">
                  Pending Suggestions
                </h3>
                <Badge variant="outline" className="text-yellow-700 border-yellow-300 bg-yellow-50">
                  {pendingSuggestions.length} pending
                </Badge>
              </div>

              {suggestionsLoading ? (
                <div className="flex justify-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-tangoo-primary"></div>
                </div>
              ) : pendingSuggestions.length > 0 ? (
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {pendingSuggestions.map((suggestion, index) => renderSuggestionCard(suggestion, index))}
                </div>
              ) : (
                <Card className="text-center py-12">
                  <CardContent>
                    <MessageSquare className="w-12 h-12 text-blue-500 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      No Pending Suggestions
                    </h3>
                    <p className="text-gray-600">
                      Pending suggestions will appear here for review.
                    </p>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Suggestions History */}
            <div>
              <h3 className="text-xl font-semibold text-gray-900 mb-6">
                Suggestions History
              </h3>

              {suggestionsLoading ? (
                <div className="flex justify-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-tangoo-primary"></div>
                </div>
              ) : reviewedSuggestions.length > 0 ? (
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {reviewedSuggestions.map((suggestion, index) => renderSuggestionCard(suggestion, index))}
                </div>
              ) : (
                <Card className="text-center py-12">
                  <CardContent>
                    <Calendar className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      No Review History
                    </h3>
                    <p className="text-gray-600">
                      Reviewed suggestions will appear here after approval or rejection.
                    </p>
                  </CardContent>
                </Card>
              )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </main>
  </div>
  );
}