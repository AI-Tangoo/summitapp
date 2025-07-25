import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { SpeakerComment, type InsertSpeakerComment } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { MessageCircle, Send, Trash2, Edit, Save, X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";
import RichTextEditor from "@/components/ui/rich-text-editor";
import RichTextDisplay from "@/components/ui/rich-text-display";

interface FacebookStyleCommentsProps {
  speakerId: number;
  speakerName: string;
}

export default function FacebookStyleComments({ speakerId, speakerName }: FacebookStyleCommentsProps) {
  const [newComment, setNewComment] = useState("");
  const [replyTo, setReplyTo] = useState<number | null>(null);
  const [replyText, setReplyText] = useState("");
  const [editingCommentId, setEditingCommentId] = useState<number | null>(null);
  const [editingText, setEditingText] = useState("");
  const newCommentEditorRef = useRef<any>(null);
  const replyEditorRef = useRef<any>(null);
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: comments = [], isLoading } = useQuery<SpeakerComment[]>({
    queryKey: ['/api/speakers', speakerId, 'comments'],
    enabled: !!speakerId,
  });

  const createCommentMutation = useMutation({
    mutationFn: async (data: { comment: string; parentId?: number }) => {
      return await apiRequest(`/api/speakers/${speakerId}/comments`, {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },
    onMutate: async (data) => {
      // Cancel outgoing refetches (so they don't overwrite our optimistic update)
      await queryClient.cancelQueries({ queryKey: ['/api/speakers', speakerId, 'comments'] });

      // Snapshot the previous value
      const previousComments = queryClient.getQueryData(['/api/speakers', speakerId, 'comments']);

      // Optimistically update to the new value
      const optimisticComment = {
        id: Date.now(), // Temporary ID
        speakerId,
        userId: user?.id || '',
        comment: data.comment,
        parentId: data.parentId || null,
        createdAt: new Date().toISOString(),
        user: {
          email: user?.email || '',
          firstName: user?.firstName || '',
          lastName: user?.lastName || ''
        }
      };

      queryClient.setQueryData(['/api/speakers', speakerId, 'comments'], (old: any) => 
        old ? [optimisticComment, ...old] : [optimisticComment]
      );

      return { previousComments };
    },
    onError: (err, data, context) => {
      // If the mutation fails, use the context returned from onMutate to roll back
      queryClient.setQueryData(['/api/speakers', speakerId, 'comments'], context?.previousComments);
      toast({ title: "Failed to add comment", variant: "destructive" });
    },
    onSuccess: () => {
      // Just invalidate and refetch to get the real data with correct IDs
      queryClient.invalidateQueries({ queryKey: ['/api/speakers', speakerId, 'comments'] });
      
      // Clear both state and editor content
      setNewComment("");
      setReplyText("");
      setReplyTo(null);
      
      // Clear editor content using refs
      if (newCommentEditorRef.current) {
        newCommentEditorRef.current.commands.clearContent();
      }
      if (replyEditorRef.current) {
        replyEditorRef.current.commands.clearContent();
      }
      
      toast({ title: "Comment added successfully" });
    },
  });

  const deleteCommentMutation = useMutation({
    mutationFn: async (commentId: number) => {
      return await apiRequest(`/api/speakers/comments/${commentId}`, {
        method: 'DELETE',
      });
    },
    onSuccess: () => {
      // Smooth refresh for deletion
      queryClient.invalidateQueries({ queryKey: ['/api/speakers', speakerId, 'comments'] });
      setTimeout(() => {
        queryClient.refetchQueries({ queryKey: ['/api/speakers', speakerId, 'comments'] });
      }, 100);
      toast({ title: "Comment deleted successfully" });
    },
    onError: () => {
      toast({ title: "Failed to delete comment", variant: "destructive" });
    },
  });

  const editCommentMutation = useMutation({
    mutationFn: async ({ commentId, comment }: { commentId: number; comment: string }) => {
      return await apiRequest(`/api/speakers/comments/${commentId}`, {
        method: 'PATCH',
        body: JSON.stringify({ comment }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/speakers', speakerId, 'comments'] });
      setEditingCommentId(null);
      setEditingText("");
      toast({ title: "Comment updated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to update comment", variant: "destructive" });
    },
  });

  const canComment = () => {
    return ['super_admin', 'admin', 'approver', 'contributor'].includes(user?.role || '');
  };

  const canDeleteComments = () => {
    return ['super_admin', 'admin'].includes(user?.role || '');
  };

  const canEditOwnComment = (commentUserId: string) => {
    return user?.id === commentUserId;
  };

  const handleDeleteComment = (commentId: number) => {
    if (window.confirm("Are you sure you want to delete this comment? This action cannot be undone.")) {
      deleteCommentMutation.mutate(commentId);
    }
  };

  if (!isAuthenticated || !canComment()) {
    return null; // Don't show comments to unauthorized users
  }

  const handleSubmitComment = () => {
    if (!newComment.trim()) return;
    createCommentMutation.mutate({ comment: newComment });
    setNewComment("");
  };

  const handleSubmitReply = (parentId: number) => {
    if (!replyText.trim()) return;
    createCommentMutation.mutate({ comment: replyText, parentId });
    setReplyText("");
    setReplyTo(null);
  };

  const handleEditComment = (comment: SpeakerComment) => {
    setEditingCommentId(comment.id);
    setEditingText(comment.comment);
  };

  const handleSaveEdit = () => {
    if (!editingText.trim() || !editingCommentId) return;
    editCommentMutation.mutate({ commentId: editingCommentId, comment: editingText });
  };

  const handleCancelEdit = () => {
    setEditingCommentId(null);
    setEditingText("");
  };

  const getTimeAgo = (date: string) => {
    return formatDistanceToNow(new Date(date), { addSuffix: true });
  };

  const getUserInitials = (email: string | undefined | null) => {
    if (!email || typeof email !== 'string') return 'U';
    return email.split('@')[0].substring(0, 2).toUpperCase();
  };

  // Group comments by parent/child relationship
  const parentComments = comments.filter(comment => !comment.parentId);
  const childComments = comments.filter(comment => comment.parentId);

  return (
    <div className="mt-6">
      <div className="mb-4">
        <h4 className="text-lg font-semibold text-gray-800 mb-1">
          Team Discussion
        </h4>
        <p className="text-gray-600 text-sm">
          Share your thoughts about {speakerName}
        </p>
      </div>

      {/* New Comment Input */}
      <div className="flex gap-2 mb-4 pb-4 border-b">
        <Avatar className="h-8 w-8">
          <AvatarImage src={user?.profileImageUrl} alt={user?.firstName} />
          <AvatarFallback className="bg-blue-100 text-blue-600 text-xs">
            {getUserInitials(user?.email || '')}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1">
          <RichTextEditor
            ref={newCommentEditorRef}
            content={newComment}
            onChange={setNewComment}
            placeholder={`What do you think about ${speakerName}?`}
            className="min-h-[80px] border-gray-200 focus:border-blue-300"
          />
          <div className="flex justify-end mt-2">
            <Button
              onClick={handleSubmitComment}
              disabled={!newComment.trim() || createCommentMutation.isPending}
              size="sm"
              className="flex items-center gap-1 text-xs h-8"
            >
              <Send className="h-3 w-3" />
              {createCommentMutation.isPending ? 'Posting...' : 'Post'}
            </Button>
          </div>
        </div>
      </div>

      {/* Comments List */}
      <div className="space-y-3">
        {isLoading ? (
          <div className="text-center py-3 text-gray-500 text-sm">Loading comments...</div>
        ) : parentComments.length === 0 ? (
          <div className="text-center py-6 text-gray-500">
            <MessageCircle className="h-8 w-8 mx-auto mb-2 text-gray-300" />
            <p className="text-sm">No comments yet. Start the conversation!</p>
          </div>
        ) : (
          parentComments.map((comment) => {
            const replies = childComments.filter(child => child.parentId === comment.id);
            
            return (
              <div key={comment.id} id={`comment-${comment.id}`} className="space-y-2">
                {/* Parent Comment */}
                <div className="flex gap-2">
                  <Avatar className="h-6 w-6">
                    <AvatarFallback className="bg-gray-100 text-gray-600 text-xs">
                      {getUserInitials(comment.userEmail || comment.user?.email)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <div className="bg-gray-50 rounded-lg p-2">
                      <div className="font-medium text-gray-800 text-xs mb-1">
                        {(comment.userEmail || 'Unknown').split('@')[0]}
                      </div>
                      {editingCommentId === comment.id ? (
                        <div className="space-y-2">
                          <RichTextEditor
                            content={editingText}
                            onChange={setEditingText}
                            className="min-h-[80px] text-xs"
                          />
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              onClick={handleSaveEdit}
                              disabled={!editingText.trim() || editCommentMutation.isPending}
                              className="h-6 text-xs px-2"
                            >
                              <Save className="h-3 w-3 mr-1" />
                              Save
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={handleCancelEdit}
                              className="h-6 text-xs px-2"
                            >
                              <X className="h-3 w-3 mr-1" />
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="text-gray-700 text-xs">
                          <RichTextDisplay content={comment.comment} />
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
                      <button
                        onClick={() => setReplyTo(replyTo === comment.id ? null : comment.id)}
                        className="hover:text-blue-500 transition-colors"
                      >
                        Reply
                      </button>
                      {canEditOwnComment(comment.userId) && editingCommentId !== comment.id && (
                        <button
                          onClick={() => handleEditComment(comment)}
                          className="flex items-center gap-1 hover:text-blue-500 transition-colors"
                        >
                          <Edit className="h-3 w-3" />
                          Edit
                        </button>
                      )}
                      {canDeleteComments() && (
                        <button
                          onClick={() => handleDeleteComment(comment.id)}
                          className="flex items-center gap-1 hover:text-red-500 transition-colors"
                        >
                          <Trash2 className="h-3 w-3" />
                          Delete
                        </button>
                      )}
                      <span>{getTimeAgo(comment.createdAt || '')}</span>
                    </div>

                    {/* Reply Input */}
                    {replyTo === comment.id && (
                      <div className="flex gap-2 mt-2">
                        <Avatar className="h-5 w-5">
                          <AvatarFallback className="bg-blue-100 text-blue-600 text-xs">
                            {getUserInitials(user?.email || '')}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 flex gap-2">
                          <RichTextEditor
                            ref={replyEditorRef}
                            content={replyText}
                            onChange={setReplyText}
                            placeholder="Write a reply..."
                            className="min-h-[60px] text-xs"
                          />
                          <Button
                            size="sm"
                            onClick={() => handleSubmitReply(comment.id)}
                            disabled={!replyText.trim() || createCommentMutation.isPending}
                            className="h-8 text-xs"
                          >
                            Reply
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* Replies */}
                    {replies.length > 0 && (
                      <div className="ml-3 mt-2 space-y-1">
                        {replies.map((reply) => (
                          <div key={reply.id} id={`comment-${reply.id}`} className="flex gap-2">
                            <Avatar className="h-5 w-5">
                              <AvatarFallback className="bg-gray-100 text-gray-600 text-xs">
                                {getUserInitials(reply.userEmail || reply.user?.email)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex-1">
                              <div className="bg-gray-50 rounded-lg p-2">
                                <div className="font-medium text-gray-800 text-xs mb-1">
                                  {(reply.userEmail || reply.user?.email || 'Unknown').split('@')[0]}
                                </div>
                                <div className="text-gray-700 text-xs">
                                  <RichTextDisplay content={reply.comment} />
                                </div>
                              </div>
                              <div className="flex items-center gap-2 mt-1 text-xs text-gray-500">
                                {canDeleteComments() && (
                                  <button
                                    onClick={() => handleDeleteComment(reply.id)}
                                    className="flex items-center gap-1 hover:text-red-500 transition-colors"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                    Delete
                                  </button>
                                )}
                                <span>{getTimeAgo(reply.createdAt)}</span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}