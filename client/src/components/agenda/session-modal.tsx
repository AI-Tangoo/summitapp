import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { nanoid } from "nanoid";
import { type SessionColor } from "@shared/schema";

// Global function type declaration
declare global {
  interface Window {
    agendaBoardForceUpdate?: () => void;
  }
}

interface SessionModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedDay?: string;
  startTime?: string;
  onSessionCreated?: () => void;
}

export default function SessionModal({ isOpen, onClose, selectedDay, startTime, onSessionCreated }: SessionModalProps) {
  const [formData, setFormData] = useState({
    title: '',
    duration: '30',
    day: selectedDay || '',
    startTime: startTime || '',
    endTime: '',
    objective: '',
    description: '',
    facilitator: '',
    clickupUrl: '',
    notesUrl: '',
    slidesUrl: '',
    color: 'blue'
  });

  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Fetch session colors from API
  const { data: sessionColors = [] } = useQuery<SessionColor[]>({
    queryKey: ['/api/session-colors/active']
  });

  const createAgendaItemMutation = useMutation({
    mutationFn: async (newItem: any) => {
      console.log("Sending request with data:", newItem);
      const response = await apiRequest("/api/agenda", {
        method: "POST",
        body: JSON.stringify(newItem)
      });
      return response;
    },
    onSuccess: async () => {
      // CRITICAL: Trigger parent refresh immediately
      console.log('🚀 New session created, triggering complete refresh');
      
      // Multiple refresh strategies to ensure UI updates
      queryClient.clear();
      await queryClient.invalidateQueries({ queryKey: ['/api/agenda'] });
      await queryClient.refetchQueries({ queryKey: ['/api/agenda'] });
      
      // Call parent refresh callback multiple times
      if (onSessionCreated) {
        onSessionCreated();
        setTimeout(() => onSessionCreated(), 100);
        setTimeout(() => onSessionCreated(), 500);
        setTimeout(() => onSessionCreated(), 1000);
      }
      
      // Trigger global force update if available
      if (window.agendaBoardForceUpdate) {
        window.agendaBoardForceUpdate();
      }
      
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
      duration: '30',
      day: selectedDay || '',
      startTime: startTime || '',
      endTime: '',
      objective: '',
      description: '',
      facilitator: '',
      clickupUrl: '',
      notesUrl: '',
      slidesUrl: '',
      color: 'blue'
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.title || !formData.duration || !formData.day || !formData.startTime) {
      toast({
        title: "Validation Error",
        description: "Please fill in all required fields (Title, Duration, Day, Start Time).",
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
      startTime: formData.startTime,
      endTime: formData.endTime || '',
      objective: formData.objective || '',
      description: formData.description || '',
      facilitator: formData.facilitator || '',
      dayId: formData.day,
      position: maxPosition + 1,
      resources: [],
      clickupUrl: formData.clickupUrl || '',
      notesUrl: formData.notesUrl || '',
      slidesUrl: formData.slidesUrl || '',
      color: formData.color || 'blue'
    };

    createAgendaItemMutation.mutate(newItem);
  };

  const handleCancel = () => {
    resetForm();
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2 text-xl font-semibold">
            <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
            <span>Add New Session</span>
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Basic Information */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="title" className="text-sm font-medium">Session Title *</Label>
              <Input
                id="title"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="Enter session title"
                required
                className="mt-1"
              />
            </div>
            
            <div>
              <Label htmlFor="facilitator" className="text-sm font-medium">Facilitator</Label>
              <Input
                id="facilitator"
                value={formData.facilitator}
                onChange={(e) => setFormData({ ...formData, facilitator: e.target.value })}
                placeholder="Session facilitator"
                className="mt-1"
              />
            </div>
          </div>

          {/* Timing */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label htmlFor="day" className="text-sm font-medium">Day *</Label>
              <Select value={formData.day} onValueChange={(value) => setFormData({ ...formData, day: value })}>
                <SelectTrigger className="mt-1">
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
              <Label htmlFor="startTime" className="text-sm font-medium">Start Time *</Label>
              <Input
                id="startTime"
                type="time"
                value={formData.startTime}
                onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                required
                className="mt-1"
              />
            </div>
            
            <div>
              <Label htmlFor="duration" className="text-sm font-medium">Duration (min) *</Label>
              <Select value={formData.duration} onValueChange={(value) => setFormData({ ...formData, duration: value })}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Duration" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="15">15 minutes</SelectItem>
                  <SelectItem value="30">30 minutes</SelectItem>
                  <SelectItem value="45">45 minutes</SelectItem>
                  <SelectItem value="60">1 hour</SelectItem>
                  <SelectItem value="90">1.5 hours</SelectItem>
                  <SelectItem value="120">2 hours</SelectItem>
                  <SelectItem value="180">3 hours</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Content */}
          <div>
            <Label htmlFor="objective" className="text-sm font-medium">Objective</Label>
            <Input
              id="objective"
              value={formData.objective}
              onChange={(e) => setFormData({ ...formData, objective: e.target.value })}
              placeholder="What is the main goal of this session?"
              className="mt-1"
            />
          </div>
          
          <div>
            <Label htmlFor="description" className="text-sm font-medium">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Detailed description of the session"
              className="mt-1"
              rows={3}
            />
          </div>

          {/* Resources */}
          <div className="border-t pt-4">
            <h4 className="text-sm font-medium mb-3 text-gray-700">Resources (Optional)</h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Label htmlFor="clickupUrl" className="text-sm font-medium">ClickUp URL</Label>
                <Input
                  id="clickupUrl"
                  value={formData.clickupUrl}
                  onChange={(e) => setFormData({ ...formData, clickupUrl: e.target.value })}
                  placeholder="https://app.clickup.com/..."
                  className="mt-1"
                />
              </div>
              
              <div>
                <Label htmlFor="notesUrl" className="text-sm font-medium">Notes URL</Label>
                <Input
                  id="notesUrl"
                  value={formData.notesUrl}
                  onChange={(e) => setFormData({ ...formData, notesUrl: e.target.value })}
                  placeholder="https://..."
                  className="mt-1"
                />
              </div>
              
              <div>
                <Label htmlFor="slidesUrl" className="text-sm font-medium">Slides URL</Label>
                <Input
                  id="slidesUrl"
                  value={formData.slidesUrl}
                  onChange={(e) => setFormData({ ...formData, slidesUrl: e.target.value })}
                  placeholder="https://..."
                  className="mt-1"
                />
              </div>
            </div>
          </div>

          {/* Color Selection */}
          <div>
            <Label className="text-sm font-medium">Session Color</Label>
            <div className="grid grid-cols-5 gap-2 mt-2">
              {sessionColors.map((color) => (
                <button
                  key={color.id}
                  type="button"
                  onClick={() => setFormData({ ...formData, color: color.id })}
                  className={`w-full h-12 rounded-lg border-2 transition-all duration-200 hover:scale-105 ${
                    formData.color === color.id ? 'border-gray-800 ring-2 ring-offset-2 ring-gray-400 scale-105' : 'border-gray-300'
                  }`}
                  style={{
                    background: color.gradient
                  }}
                  title={color.name}
                >
                  <span className="sr-only">{color.label}</span>
                </button>
              ))}
            </div>
            <div className="text-xs text-gray-500 mt-2 text-center">
              Selected: {sessionColors.find(c => c.id === formData.color)?.name || 'Ocean Blue'}
            </div>
          </div>
          
          <div className="flex justify-end space-x-2 pt-6 border-t">
            <button
              type="button"
              onClick={handleCancel}
              disabled={createAgendaItemMutation.isPending}
              className="flex items-center space-x-2 px-4 py-2 bg-gray-500 text-white rounded-lg text-sm font-medium hover:bg-gray-600 transition-colors disabled:opacity-50"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
              <span>Cancel</span>
            </button>
            <button
              type="submit"
              disabled={createAgendaItemMutation.isPending}
              className="flex items-center space-x-2 px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 transition-colors disabled:opacity-50"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
              </svg>
              <span>{createAgendaItemMutation.isPending ? 'Adding...' : 'Add Session'}</span>
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
