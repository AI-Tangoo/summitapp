import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { nanoid } from "nanoid";

interface SessionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function SessionModal({ isOpen, onClose }: SessionModalProps) {
  const [formData, setFormData] = useState({
    title: '',
    duration: '',
    day: '',
    objective: '',
    description: '',
    facilitator: ''
  });

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createAgendaItemMutation = useMutation({
    mutationFn: async (newItem: any) => {
      return await apiRequest("/api/agenda", {
        method: "POST",
        body: JSON.stringify(newItem),
        headers: {
          "Content-Type": "application/json",
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/agenda"] });
      toast({
        title: "Success",
        description: "Session added to agenda successfully!",
      });
      resetForm();
      onClose();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to add session. Please try again.",
        variant: "destructive",
      });
      console.error("Error creating agenda item:", error);
    },
  });

  const resetForm = () => {
    setFormData({
      title: '',
      duration: '',
      day: '',
      objective: '',
      description: '',
      facilitator: ''
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.title || !formData.duration || !formData.day) {
      toast({
        title: "Validation Error",
        description: "Please fill in all required fields.",
        variant: "destructive",
      });
      return;
    }

    // Get the current highest position for the selected day
    const agendaItems = queryClient.getQueryData(["/api/agenda"]) as any[] || [];
    const dayItems = agendaItems.filter((item: any) => item.dayId === formData.day);
    const maxPosition = dayItems.length > 0 ? Math.max(...dayItems.map((item: any) => item.position)) : 0;

    const newItem = {
      itemId: nanoid(),
      title: formData.title,
      duration: parseInt(formData.duration),
      objective: formData.objective || '',
      description: formData.description || '',
      facilitator: formData.facilitator || '',
      dayId: formData.day,
      position: maxPosition + 1,
      resources: []
    };

    createAgendaItemMutation.mutate(newItem);
  };

  const handleCancel = () => {
    resetForm();
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add New Session</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="title">Session Title</Label>
            <Input
              id="title"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              required
            />
          </div>
          
          <div>
            <Label htmlFor="duration">Duration (minutes)</Label>
            <Input
              id="duration"
              type="number"
              value={formData.duration}
              onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
              required
            />
          </div>
          
          <div>
            <Label htmlFor="day">Day</Label>
            <Select onValueChange={(value) => setFormData({ ...formData, day: value })}>
              <SelectTrigger>
                <SelectValue placeholder="Select a day" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="day-1">Day 1: Sep 9</SelectItem>
                <SelectItem value="day-2">Day 2: Sep 10</SelectItem>
                <SelectItem value="day-3">Day 3: Sep 11</SelectItem>
                <SelectItem value="day-4">Day 4: Sep 12</SelectItem>
                <SelectItem value="day-5">Day 5: Sep 13</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <div>
            <Label htmlFor="objective">Objective</Label>
            <Input
              id="objective"
              value={formData.objective}
              onChange={(e) => setFormData({ ...formData, objective: e.target.value })}
            />
          </div>
          
          <div>
            <Label htmlFor="description">Description</Label>
            <Input
              id="description"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            />
          </div>
          
          <div>
            <Label htmlFor="facilitator">Facilitator</Label>
            <Input
              id="facilitator"
              value={formData.facilitator}
              onChange={(e) => setFormData({ ...formData, facilitator: e.target.value })}
            />
          </div>
          
          <div className="flex justify-end space-x-3 pt-4">
            <Button type="button" variant="outline" onClick={handleCancel} disabled={createAgendaItemMutation.isPending}>
              Cancel
            </Button>
            <Button type="submit" className="bg-tangoo-primary hover:bg-tangoo-primary/90" disabled={createAgendaItemMutation.isPending}>
              {createAgendaItemMutation.isPending ? "Adding..." : "Add Session"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
