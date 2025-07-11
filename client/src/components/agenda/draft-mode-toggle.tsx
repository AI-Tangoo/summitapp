import { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Edit, Send, Copy, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface DraftModeToggleProps {
  isDraftMode: boolean;
  onToggleDraftMode: () => void;
  onCopyLiveToDraft: () => void;
  isProposer: boolean;
  hasDraftItems: boolean;
}

export default function DraftModeToggle({
  isDraftMode,
  onToggleDraftMode,
  onCopyLiveToDraft,
  isProposer,
  hasDraftItems,
}: DraftModeToggleProps) {
  const [submitDialogOpen, setSubmitDialogOpen] = useState(false);
  const [proposalDescription, setProposalDescription] = useState('');
  const { toast } = useToast();

  const submitDraft = useMutation({
    mutationFn: async (description: string) => {
      return await apiRequest('/api/draft-agenda/submit', {
        method: 'POST',
        body: JSON.stringify({ description }),
      });
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Your draft agenda has been submitted for review!",
      });
      setSubmitDialogOpen(false);
      setProposalDescription('');
      onToggleDraftMode(); // Exit draft mode after submission
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to submit draft agenda for review",
        variant: "destructive",
      });
    },
  });

  const clearDraft = useMutation({
    mutationFn: async () => {
      return await apiRequest('/api/draft-agenda/clear', {
        method: 'POST',
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/draft-agenda'] });
      toast({
        title: "Success",
        description: "Draft agenda cleared successfully",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to clear draft agenda",
        variant: "destructive",
      });
    },
  });

  if (!isProposer) {
    return null;
  }

  return (
    <div className="flex items-center gap-3">
      {isDraftMode && (
        <Badge variant="secondary" className="bg-blue-100 text-blue-700">
          Draft Mode
        </Badge>
      )}
      
      <Button
        variant={isDraftMode ? 'default' : 'outline'}
        onClick={() => {
          if (!isDraftMode) {
            if (!hasDraftItems) {
              onCopyLiveToDraft();
            }
            onToggleDraftMode();
          } else {
            onToggleDraftMode();
          }
        }}
        size="sm"
      >
        <Edit className="w-4 h-4 mr-1" />
        {isDraftMode ? 'Exit Draft Mode' : 'Enter Draft Mode'}
      </Button>

      {isDraftMode && (
        <>
          <Button
            variant="outline"
            onClick={onCopyLiveToDraft}
            size="sm"
          >
            <Copy className="w-4 h-4 mr-1" />
            Copy Live Agenda
          </Button>

          <Dialog open={submitDialogOpen} onOpenChange={setSubmitDialogOpen}>
            <DialogTrigger asChild>
              <Button
                size="sm"
                disabled={!hasDraftItems}
              >
                <Send className="w-4 h-4 mr-1" />
                Submit for Review
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle>Submit Draft Agenda</DialogTitle>
                <DialogDescription>
                  Your draft agenda will be submitted for review by the approvers.
                  Please provide a brief description of your proposed changes.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid gap-2">
                  <Label htmlFor="description">Description (optional)</Label>
                  <Textarea
                    id="description"
                    placeholder="Describe the changes you've made to the agenda..."
                    value={proposalDescription}
                    onChange={(e) => setProposalDescription(e.target.value)}
                    className="min-h-[100px]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => setSubmitDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  onClick={() => submitDraft.mutate(proposalDescription)}
                  disabled={submitDraft.isPending}
                >
                  {submitDraft.isPending ? 'Submitting...' : 'Submit'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          <Button
            variant="outline"
            onClick={() => clearDraft.mutate()}
            size="sm"
            disabled={clearDraft.isPending}
          >
            <X className="w-4 h-4 mr-1" />
            Clear Draft
          </Button>
        </>
      )}
    </div>
  );
}