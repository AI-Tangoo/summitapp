import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogTrigger, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Eye, Clock, CheckCircle, XCircle, User, Calendar } from "lucide-react";
import ProposalReview from "@/components/proposals/proposal-review";

export default function Proposals() {
  const [selectedProposal, setSelectedProposal] = useState<number | null>(null);
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const { canApproveProposals } = useAuth();

  // Fetch pending proposals for approvers
  const { data: pendingProposals, isLoading: pendingLoading } = useQuery({
    queryKey: ['/api/proposals/pending'],
    enabled: canApproveProposals,
  });

  // Fetch all proposals for history
  const { data: allProposals, isLoading: allLoading } = useQuery({
    queryKey: ['/api/proposals'],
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

  const openReview = (proposalId: number) => {
    setSelectedProposal(proposalId);
    setIsReviewOpen(true);
  };

  const closeReview = () => {
    setSelectedProposal(null);
    setIsReviewOpen(false);
  };

  const renderProposalCard = (proposal: any) => (
    <Card key={proposal.id} className="hover:shadow-md transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="text-lg text-gray-900 mb-2">
              Agenda Proposal #{proposal.id}
            </CardTitle>
            <div className="flex items-center gap-4 text-sm text-gray-600">
              <div className="flex items-center gap-1">
                <User className="w-4 h-4" />
                {proposal.proposedBy}
              </div>
              <div className="flex items-center gap-1">
                <Calendar className="w-4 h-4" />
                {new Date(proposal.createdAt).toLocaleDateString()}
              </div>
            </div>
          </div>
          {getStatusBadge(proposal.status)}
        </div>
      </CardHeader>
      
      <CardContent>
        <div className="space-y-3">
          <div>
            <p className="text-sm text-gray-600 mb-1">
              <span className="font-medium">Description:</span>
            </p>
            <p className="text-sm text-gray-800">
              {proposal.description || 'No description provided'}
            </p>
          </div>
          
          {proposal.reviewComment && (
            <div>
              <p className="text-sm text-gray-600 mb-1">
                <span className="font-medium">Review Comment:</span>
              </p>
              <p className="text-sm text-gray-800 italic">
                "{proposal.reviewComment}"
              </p>
              {proposal.reviewedBy && (
                <p className="text-xs text-gray-500 mt-1">
                  - {proposal.reviewedBy} on {new Date(proposal.reviewedAt).toLocaleDateString()}
                </p>
              )}
            </div>
          )}
          
          <div className="flex justify-between items-center pt-2">
            <span className="text-xs text-gray-500">
              Proposal Type: {proposal.proposalType || 'Agenda Changes'}
            </span>
            
            {proposal.status === 'pending' && canApproveProposals ? (
              <Button
                onClick={() => openReview(proposal.id)}
                size="sm"
                className="bg-tangoo-primary hover:bg-tangoo-primary/90"
              >
                <Eye className="w-4 h-4 mr-1" />
                Review
              </Button>
            ) : (
              <Button
                onClick={() => openReview(proposal.id)}
                variant="outline"
                size="sm"
              >
                <Eye className="w-4 h-4 mr-1" />
                View Details
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );

  if (!canApproveProposals && !allProposals) {
    return (
      <main className="container mx-auto p-4 sm:p-6 lg:p-8">
        <div className="text-center py-12">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Access Denied</h1>
          <p className="text-gray-600">You don't have permission to view proposals.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="container mx-auto p-4 sm:p-6 lg:p-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Proposal Management</h1>
        <p className="text-gray-600">
          Review and manage agenda change proposals from team members.
        </p>
      </div>

      {/* Pending Proposals Section */}
      {canApproveProposals && (
        <section className="mb-12">
          <div className="flex items-center gap-3 mb-6">
            <h2 className="text-2xl font-semibold text-gray-900">
              Pending Reviews
            </h2>
            <Badge variant="outline" className="text-yellow-700 border-yellow-300 bg-yellow-50">
              {pendingProposals?.length || 0} pending
            </Badge>
          </div>

          {pendingLoading ? (
            <div className="flex justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-tangoo-primary"></div>
            </div>
          ) : pendingProposals && pendingProposals.length > 0 ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {pendingProposals.map(renderProposalCard)}
            </div>
          ) : (
            <Card className="text-center py-12">
              <CardContent>
                <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  All Caught Up!
                </h3>
                <p className="text-gray-600">
                  No proposals are currently waiting for your review.
                </p>
              </CardContent>
            </Card>
          )}
        </section>
      )}

      {/* All Proposals History */}
      <section>
        <h2 className="text-2xl font-semibold text-gray-900 mb-6">
          Proposal History
        </h2>

        {allLoading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-tangoo-primary"></div>
          </div>
        ) : allProposals && allProposals.length > 0 ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {allProposals.map(renderProposalCard)}
          </div>
        ) : (
          <Card className="text-center py-12">
            <CardContent>
              <Calendar className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                No Proposals Yet
              </h3>
              <p className="text-gray-600">
                Proposal history will appear here once team members start submitting agenda changes.
              </p>
            </CardContent>
          </Card>
        )}
      </section>

      {/* Review Dialog */}
      <Dialog open={isReviewOpen} onOpenChange={setIsReviewOpen}>
        <DialogContent className="max-w-7xl w-full max-h-[90vh] overflow-y-auto">
          <DialogTitle className="sr-only">
            Proposal Review
          </DialogTitle>
          <DialogDescription className="sr-only">
            Review and approve or reject the proposed agenda changes
          </DialogDescription>
          {selectedProposal && (
            <ProposalReview
              proposalId={selectedProposal}
              onClose={closeReview}
            />
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}