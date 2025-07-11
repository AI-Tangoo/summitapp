import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // TODO: Add session to agenda data
    console.log('Adding session:', formData);
    setFormData({
      title: '',
      duration: '',
      day: '',
      objective: '',
      description: '',
      facilitator: ''
    });
    onClose();
  };

  const handleCancel = () => {
    setFormData({
      title: '',
      duration: '',
      day: '',
      objective: '',
      description: '',
      facilitator: ''
    });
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
            <Button type="button" variant="outline" onClick={handleCancel}>
              Cancel
            </Button>
            <Button type="submit" className="bg-tangoo-primary hover:bg-tangoo-primary/90">
              Add Session
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
