import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Clock, CheckCircle, XCircle, User, Calendar, MessageSquare, Bell, ExternalLink } from "lucide-react";

export default function Notifications() {
  const { canApproveProposals } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch suggestions
  const { data: suggestions, isLoading: suggestionsLoading } = useQuery({
    queryKey: ['/api/suggestions'],
    enabled: canApproveProposals,
  });

  // Fetch agenda versions to check for orphaned suggestions
  const { data: agendaVersions } = useQuery({
    queryKey: ['/api/agenda/versions'],
    enabled: canApproveProposals,
  });

  // Fetch unread and read comments
  const { data: unreadComments, isLoading: unreadLoading } = useQuery({
    queryKey: ['/api/unread-comments'],
    enabled: canApproveProposals,
  });

  const { data: readComments, isLoading: readLoading } = useQuery({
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
    if (!agendaVersions || !versionName) return false;
    return !agendaVersions.some((v: any) => v.name === versionName);
  };

  const renderSuggestionCard = (suggestion: any) => (
    <Card key={suggestion.id} className="hover:shadow-lg transition-all duration-200 border-l-4 border-l-blue-500">
      <CardHeader className="pb-4 bg-gradient-to-r from-gray-50 to-blue-50">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <CardTitle className="text-lg text-gray-900 mb-3 flex items-center gap-2">
              {suggestion.type === 'overall' ? (
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-blue-100 rounded-lg">
                    <MessageSquare className="w-5 h-5 text-blue-600" />
                  </div>
                  <span>Overall Agenda Suggestion</span>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-purple-100 rounded-lg">
                    <Calendar className="w-5 h-5 text-purple-600" />
                  </div>
                  <span>Session: {suggestion.sessionTitle}</span>
                </div>
              )}
            </CardTitle>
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
            </div>
          </div>
          <div className="flex-shrink-0">
            {getStatusBadge(suggestion.status)}
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="pt-4">
        <div className="space-y-4">
          <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-1 h-4 bg-blue-500 rounded-full"></div>
              <span className="text-sm font-semibold text-gray-700">Suggestion Details</span>
            </div>
            <p className="text-sm text-gray-800 leading-relaxed">
              {suggestion.suggestion}
            </p>
          </div>
          
          <div className="flex items-center gap-4 text-xs text-gray-500 pt-2 border-t border-gray-100">
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 bg-gray-400 rounded-full"></div>
              <span className="font-medium">
                {suggestion.type === 'overall' ? 'Overall Agenda Feedback' : 'Session-Specific Suggestion'}
              </span>
            </div>
          </div>
          
          {suggestion.status === 'pending' && canApproveProposals && (
            <div className="flex gap-3 pt-4 border-t border-gray-100">
              <Button
                onClick={() => handleSuggestionAction(suggestion.id, 'approved')}
                size="sm"
                disabled={suggestionMutation.isPending}
                className="flex-1 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white shadow-md hover:shadow-lg transition-all duration-200"
              >
                <CheckCircle className="w-4 h-4 mr-2" />
                Approve Suggestion
              </Button>
              <Button
                onClick={() => handleSuggestionAction(suggestion.id, 'rejected')}
                size="sm"
                disabled={suggestionMutation.isPending}
                variant="outline"
                className="flex-1 border-red-300 text-red-700 hover:bg-red-50 hover:border-red-400 transition-all duration-200"
              >
                <XCircle className="w-4 h-4 mr-2" />
                Reject
              </Button>
            </div>
          )}
          
          {suggestion.reviewComment && (
            <div className="mt-4 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg">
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
      </CardContent>
    </Card>
  );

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
  const pendingSuggestions = suggestions?.filter(s => s.status === 'pending') || [];
  const reviewedSuggestions = suggestions?.filter(s => s.status !== 'pending') || [];

  return (
    <div className="min-h-screen bg-gray-50">
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Notifications</h1>
          <p className="mt-2 text-gray-600">Review and manage contributor suggestions and recent activity.</p>
        </div>

        {/* Comments Notifications Section */}
        <div className="grid md:grid-cols-2 gap-6 mb-8">
          {/* Unread Comments */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="h-5 w-5 text-red-500" />
                Unread Comments
                {unreadComments && unreadComments.length > 0 && (
                  <Badge variant="destructive">{unreadComments.length}</Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {unreadLoading ? (
                <div className="text-center py-4 text-gray-500">Loading unread comments...</div>
              ) : !unreadComments || unreadComments.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <CheckCircle className="h-8 w-8 mx-auto mb-2 text-green-300" />
                  <p>All caught up!</p>
                </div>
              ) : (
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {unreadComments.map((comment: any) => (
                    <div
                      key={comment.id}
                      className="border-l-4 border-red-500 pl-4 py-2 hover:bg-red-50 cursor-pointer transition-colors rounded-r"
                      onClick={() => navigateToComment(comment.speakerId, comment.id)}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-medium text-sm text-gray-900">{comment.userEmail}</span>
                            <span className="text-xs text-gray-500">commented on</span>
                            <span className="font-medium text-sm text-blue-600">{comment.speakerName}</span>
                          </div>
                          <p className="text-sm text-gray-700 line-clamp-2">{comment.comment}</p>
                          <div className="flex items-center gap-2 mt-2">
                            <span className="text-xs text-gray-500">{new Date(comment.createdAt).toLocaleDateString()}</span>
                            <ExternalLink className="h-3 w-3 text-gray-400" />
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Read Comments */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-green-500" />
                Read Comments
                {readComments && readComments.length > 0 && (
                  <Badge variant="outline">{readComments.length}</Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {readLoading ? (
                <div className="text-center py-4 text-gray-500">Loading read comments...</div>
              ) : !readComments || readComments.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <MessageSquare className="h-8 w-8 mx-auto mb-2 text-gray-300" />
                  <p>No read comments yet</p>
                </div>
              ) : (
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {readComments.map((comment: any) => (
                    <div
                      key={comment.id}
                      className="border-l-4 border-green-500 pl-4 py-2 hover:bg-green-50 cursor-pointer transition-colors rounded-r opacity-75"
                      onClick={() => navigateToComment(comment.speakerId, comment.id)}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-medium text-sm text-gray-900">{comment.userEmail}</span>
                            <span className="text-xs text-gray-500">commented on</span>
                            <span className="font-medium text-sm text-blue-600">{comment.speakerName}</span>
                          </div>
                          <p className="text-sm text-gray-700 line-clamp-2">{comment.comment}</p>
                          <div className="flex items-center gap-2 mt-2">
                            <span className="text-xs text-gray-500">Read on {new Date(comment.readAt).toLocaleDateString()}</span>
                            <ExternalLink className="h-3 w-3 text-gray-400" />
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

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
                  {pendingSuggestions.map(renderSuggestionCard)}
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
                  {reviewedSuggestions.map(renderSuggestionCard)}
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
      </main>
    </div>
  );
}