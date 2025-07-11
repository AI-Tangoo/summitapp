import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { CheckCircle, XCircle, Clock, Plus, Minus, Edit3, User } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface ProposalReviewProps {
  proposalId: number;
  onClose: () => void;
}

interface AgendaItem {
  id: number;
  itemId: string;
  title: string;
  duration: number;
  startTime?: string;
  objective?: string;
  description?: string;
  facilitator?: string;
  dayId: string;
  position: number;
  resources?: any[];
}

interface DiffItem extends AgendaItem {
  changeType: 'added' | 'removed' | 'modified' | 'unchanged';
  originalItem?: AgendaItem;
}

export default function ProposalReview({ proposalId, onClose }: ProposalReviewProps) {
  const [reviewComment, setReviewComment] = useState("");
  const { toast } = useToast();

  // Fetch the proposal details
  const { data: proposal, isLoading: proposalLoading } = useQuery({
    queryKey: ['/api/proposals', proposalId],
  });

  // Fetch current live agenda
  const { data: liveAgenda, isLoading: liveLoading } = useQuery({
    queryKey: ['/api/agenda'],
  });

  // Parse the proposed agenda from the proposal
  const proposedAgenda = proposal?.proposedChanges?.agenda || [];

  // Approve mutation
  const approveMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest(`/api/proposals/${proposalId}/approve`, {
        method: 'PUT',
        body: JSON.stringify({ reviewComment }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/proposals'] });
      toast({
        title: "Proposal Approved",
        description: "The agenda changes have been applied successfully.",
      });
      onClose();
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to approve proposal",
        variant: "destructive",
      });
    },
  });

  // Reject mutation
  const rejectMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest(`/api/proposals/${proposalId}/reject`, {
        method: 'PUT',
        body: JSON.stringify({ reviewComment }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/proposals'] });
      toast({
        title: "Proposal Rejected",
        description: "The proposal has been rejected and will not be applied.",
      });
      onClose();
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to reject proposal",
        variant: "destructive",
      });
    },
  });

  // Calculate diff between live and proposed agenda
  const calculateDiff = (): { live: DiffItem[]; proposed: DiffItem[] } => {
    if (!liveAgenda || !proposedAgenda) return { live: [], proposed: [] };

    const liveItems = [...liveAgenda];
    const proposedItems = [...proposedAgenda];
    
    // Create maps for easier comparison
    const liveMap = new Map(liveItems.map(item => [item.itemId, item]));
    const proposedMap = new Map(proposedItems.map(item => [item.itemId, item]));

    // Process live agenda items for removal detection
    const liveDiff: DiffItem[] = liveItems.map(item => {
      const proposedItem = proposedMap.get(item.itemId);
      if (!proposedItem) {
        return { ...item, changeType: 'removed' as const };
      }
      
      // Check if modified (excluding timestamps to focus on content changes)
      const liveCompare = {
        title: item.title,
        duration: item.duration,
        objective: item.objective,
        description: item.description,
        facilitator: item.facilitator,
        dayId: item.dayId
      };
      const proposedCompare = {
        title: proposedItem.title,
        duration: proposedItem.duration,
        objective: proposedItem.objective,
        description: proposedItem.description,
        facilitator: proposedItem.facilitator,
        dayId: proposedItem.dayId
      };
      
      const isModified = JSON.stringify(liveCompare) !== JSON.stringify(proposedCompare);
      return { 
        ...item, 
        changeType: isModified ? 'modified' as const : 'unchanged' as const,
        originalItem: isModified ? proposedItem : undefined
      };
    });

    // Process proposed agenda items for addition detection
    const proposedDiff: DiffItem[] = proposedItems.map(item => {
      const liveItem = liveMap.get(item.itemId);
      if (!liveItem) {
        return { ...item, changeType: 'added' as const };
      }
      
      // Check if modified (same comparison logic)
      const liveCompare = {
        title: liveItem.title,
        duration: liveItem.duration,
        objective: liveItem.objective,
        description: liveItem.description,
        facilitator: liveItem.facilitator,
        dayId: liveItem.dayId
      };
      const proposedCompare = {
        title: item.title,
        duration: item.duration,
        objective: item.objective,
        description: item.description,
        facilitator: item.facilitator,
        dayId: item.dayId
      };
      
      const isModified = JSON.stringify(liveCompare) !== JSON.stringify(proposedCompare);
      return { 
        ...item, 
        changeType: isModified ? 'modified' as const : 'unchanged' as const,
        originalItem: isModified ? liveItem : undefined
      };
    });

    return { live: liveDiff, proposed: proposedDiff };
  };

  const { live: liveDiff, proposed: proposedDiff } = calculateDiff();

  if (proposalLoading || liveLoading) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-tangoo-primary"></div>
      </div>
    );
  }

  const getChangeIcon = (changeType: string) => {
    switch (changeType) {
      case 'added': return <Plus className="w-4 h-4 text-green-600" />;
      case 'removed': return <Minus className="w-4 h-4 text-red-600" />;
      case 'modified': return <Edit3 className="w-4 h-4 text-blue-600" />;
      default: return null;
    }
  };

  const getChangeColor = (changeType: string) => {
    switch (changeType) {
      case 'added': return 'bg-green-50 border-green-200';
      case 'removed': return 'bg-red-50 border-red-200 opacity-75';
      case 'modified': return 'bg-blue-50 border-blue-200';
      default: return 'bg-white border-gray-200';
    }
  };

  const renderAgendaItem = (item: DiffItem, isProposed = false) => {
    const showModificationDetails = item.changeType === 'modified' && item.originalItem;
    
    return (
      <div 
        key={`${item.itemId}-${isProposed ? 'proposed' : 'live'}`}
        className={`p-4 rounded-lg border-2 mb-3 transition-all duration-200 ${getChangeColor(item.changeType)} ${
          item.changeType === 'removed' ? 'opacity-70' : ''
        }`}
      >
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-2">
            {getChangeIcon(item.changeType)}
            <h4 className={`font-semibold text-gray-900 ${item.changeType === 'removed' ? 'line-through' : ''}`}>
              {item.title}
            </h4>
            <Badge variant="outline" className="text-xs font-medium">
              {item.dayId}
            </Badge>
            {item.changeType !== 'unchanged' && (
              <Badge 
                variant="outline" 
                className={`text-xs font-bold ${
                  item.changeType === 'added' ? 'text-green-700 border-green-300 bg-green-100' :
                  item.changeType === 'removed' ? 'text-red-700 border-red-300 bg-red-100' :
                  'text-blue-700 border-blue-300 bg-blue-100'
                }`}
              >
                {item.changeType.toUpperCase()}
              </Badge>
            )}
          </div>
          <div className={`text-sm font-medium ${item.changeType === 'removed' ? 'line-through text-gray-400' : 'text-gray-700'}`}>
            {item.duration} min
          </div>
        </div>
        
        <div className="space-y-2">
          {item.facilitator && (
            <div className={`text-sm ${item.changeType === 'removed' ? 'line-through text-gray-400' : 'text-gray-600'}`}>
              <span className="font-medium text-gray-700">Facilitator:</span> {item.facilitator}
              {showModificationDetails && item.originalItem?.facilitator !== item.facilitator && (
                <span className="ml-2 text-xs text-blue-600 bg-blue-50 px-2 py-1 rounded">
                  was: {isProposed ? item.originalItem?.facilitator : item.facilitator}
                </span>
              )}
            </div>
          )}
          
          {item.objective && (
            <div className={`text-sm ${item.changeType === 'removed' ? 'line-through text-gray-400' : 'text-gray-600'}`}>
              <span className="font-medium text-gray-700">Objective:</span> {item.objective}
              {showModificationDetails && item.originalItem?.objective !== item.objective && (
                <div className="mt-1 text-xs text-blue-600 bg-blue-50 px-2 py-1 rounded">
                  Previous: {isProposed ? item.originalItem?.objective : item.objective}
                </div>
              )}
            </div>
          )}
          
          {item.description && (
            <div className={`text-sm ${item.changeType === 'removed' ? 'line-through text-gray-400' : 'text-gray-600'}`}>
              <span className="font-medium text-gray-700">Description:</span> {item.description}
              {showModificationDetails && item.originalItem?.description !== item.description && (
                <div className="mt-1 text-xs text-blue-600 bg-blue-50 px-2 py-1 rounded">
                  Previous: {isProposed ? item.originalItem?.description : item.description}
                </div>
              )}
            </div>
          )}

          {item.startTime && (
            <div className={`text-sm ${item.changeType === 'removed' ? 'line-through text-gray-400' : 'text-gray-600'}`}>
              <span className="font-medium text-gray-700">Start Time:</span> {item.startTime}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto p-6">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Agenda Proposal Review</h1>
            <p className="text-gray-600">Review the proposed changes and make your decision</p>
          </div>
          <Badge variant="outline" className="text-sm bg-yellow-50 text-yellow-700 border-yellow-300 px-4 py-2">
            <Clock className="w-4 h-4 mr-2" />
            Awaiting Your Review
          </Badge>
        </div>
        
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-6 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-blue-100 rounded-lg">
              <User className="w-6 h-6 text-blue-600" />
            </div>
            <div className="flex-1">
              <h3 className="font-bold text-blue-900 text-lg mb-3">Proposal Summary</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                <div>
                  <span className="font-semibold text-blue-800">Proposed by:</span>
                  <p className="text-blue-700 mt-1">{proposal?.proposedBy}</p>
                </div>
                <div>
                  <span className="font-semibold text-blue-800">Submitted:</span>
                  <p className="text-blue-700 mt-1">{new Date(proposal?.createdAt).toLocaleDateString()}</p>
                </div>
                <div>
                  <span className="font-semibold text-blue-800">Proposal ID:</span>
                  <p className="text-blue-700 mt-1">#{proposal?.id}</p>
                </div>
              </div>
              {proposal?.description && (
                <div className="mt-4 p-3 bg-white rounded-lg border">
                  <span className="font-semibold text-blue-800">Description:</span>
                  <p className="text-blue-700 mt-1 italic">{proposal?.description}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Side-by-side comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Current Live Agenda */}
        <Card>
          <CardHeader className="bg-gray-50">
            <CardTitle className="text-lg text-gray-900">Current Live Agenda</CardTitle>
          </CardHeader>
          <CardContent className="p-6 max-h-96 overflow-y-auto">
            {liveDiff.length > 0 ? (
              liveDiff.map(item => renderAgendaItem(item, false))
            ) : (
              <p className="text-gray-500 text-center py-8">No agenda items</p>
            )}
          </CardContent>
        </Card>

        {/* Proposed New Agenda */}
        <Card>
          <CardHeader className="bg-green-50">
            <CardTitle className="text-lg text-gray-900">Proposed New Agenda</CardTitle>
          </CardHeader>
          <CardContent className="p-6 max-h-96 overflow-y-auto">
            {proposedDiff.length > 0 ? (
              proposedDiff.map(item => renderAgendaItem(item, true))
            ) : (
              <p className="text-gray-500 text-center py-8">No agenda items</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Legend */}
      <div className="mb-6 p-4 bg-gray-50 rounded-lg">
        <h4 className="font-semibold text-gray-900 mb-3">Change Legend</h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <div className="flex items-center gap-2">
            <Plus className="w-4 h-4 text-green-600" />
            <span className="px-2 py-1 bg-green-50 border border-green-200 rounded">Added Sessions</span>
          </div>
          <div className="flex items-center gap-2">
            <Minus className="w-4 h-4 text-red-600" />
            <span className="px-2 py-1 bg-red-50 border border-red-200 rounded">Removed Sessions</span>
          </div>
          <div className="flex items-center gap-2">
            <Edit3 className="w-4 h-4 text-blue-600" />
            <span className="px-2 py-1 bg-blue-50 border border-blue-200 rounded">Modified Sessions</span>
          </div>
        </div>
      </div>

      {/* Review Comment */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Review Comment (Optional)
        </label>
        <Textarea
          value={reviewComment}
          onChange={(e) => setReviewComment(e.target.value)}
          placeholder="Add a comment about your decision..."
          className="w-full"
          rows={3}
        />
      </div>

      {/* Decision Buttons */}
      <div className="flex justify-center gap-4">
        <Button
          onClick={() => rejectMutation.mutate()}
          variant="outline"
          size="lg"
          disabled={rejectMutation.isPending || approveMutation.isPending}
          className="px-8 py-3 border-red-300 text-red-700 hover:bg-red-50"
        >
          <XCircle className="w-5 h-5 mr-2" />
          Reject Proposal
        </Button>
        
        <Button
          onClick={() => approveMutation.mutate()}
          size="lg"
          disabled={approveMutation.isPending || rejectMutation.isPending}
          className="px-8 py-3 bg-green-600 hover:bg-green-700 text-white"
        >
          <CheckCircle className="w-5 h-5 mr-2" />
          Approve Changes
        </Button>
      </div>
    </div>
  );
}