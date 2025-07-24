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
  editSession?: any; // Session data when editing
  currentVersion?: 'all' | 'v1' | 'v2'; // Current version context
}

export default function SessionModal({ isOpen, onClose, selectedDay, startTime, onSessionCreated, editSession, currentVersion = 'all' }: SessionModalProps) {
  const [formData, setFormData] = useState({
    title: editSession?.title || '',
    duration: editSession?.duration?.toString() || '30',
    day: editSession?.dayId || selectedDay || '',
    startTime: editSession?.startTime || startTime || '',
    endTime: editSession?.endTime || '',
    objective: editSession?.objective || '',
    description: editSession?.description || '',
    facilitator: editSession?.facilitator || '',
    clickupUrl: editSession?.clickupUrl || '',
    notesUrl: editSession?.notesUrl || '',
    slidesUrl: editSession?.slidesUrl || '',
    color: editSession?.color || 'blue',
    // Version-specific fields
    versionSelection: editSession?.versionIds?.join(',') || 'both', // 'v1', 'v2', 'both'
    // Version 1 specific
    dayV1: editSession?.dayIdV1 || editSession?.dayId || selectedDay || '',
    startTimeV1: editSession?.startTimeV1 || editSession?.startTime || startTime || '',
    endTimeV1: editSession?.endTimeV1 || editSession?.endTime || '',
    // Version 2 specific
    dayV2: editSession?.dayIdV2 || editSession?.dayId || selectedDay || '',
    startTimeV2: editSession?.startTimeV2 || editSession?.startTime || startTime || '',
    endTimeV2: editSession?.endTimeV2 || editSession?.endTime || '',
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
      const response = await apiRequest(editSession ? `/api/agenda/${editSession.id}` : "/api/agenda", {
        method: editSession ? "PUT" : "POST",
        body: JSON.stringify(newItem)
      });
      return response;
    },
    onSuccess: async () => {
      // SMOOTH creation strategy - no visual interruption
      console.log('🚀 New session created - smooth background update');
      
      // 1. Silently invalidate and refetch data in background
      queryClient.invalidateQueries({ queryKey: ['/api/agenda'] });
      queryClient.refetchQueries({ queryKey: ['/api/agenda'] });
      
      // 2. NO force re-render or parent refresh to avoid visual interruption
      // The React Query will automatically update the UI when fresh data arrives
      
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
    if (!editSession) {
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
        color: 'blue',
        versionSelection: 'both',
        dayV1: selectedDay || '',
        startTimeV1: startTime || '',
        endTimeV1: '',
        dayV2: selectedDay || '',
        startTimeV2: startTime || '',
        endTimeV2: '',
      });
    }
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

    // Build version IDs based on selection
    let versionIds: string[] = [];
    if (formData.versionSelection === 'both') {
      versionIds = ['v1', 'v2'];
    } else if (formData.versionSelection === 'v1') {
      versionIds = ['v1'];
    } else if (formData.versionSelection === 'v2') {
      versionIds = ['v2'];
    }

    const newItem = {
      itemId: editSession?.itemId || nanoid(),
      title: formData.title,
      duration: parseInt(formData.duration),
      startTime: formData.startTime,
      endTime: formData.endTime || '',
      objective: formData.objective || '',
      description: formData.description || '',
      facilitator: formData.facilitator || '',
      dayId: formData.day,
      position: editSession?.position || maxPosition + 1,
      resources: editSession?.resources || [],
      clickupUrl: formData.clickupUrl || '',
      notesUrl: formData.notesUrl || '',
      slidesUrl: formData.slidesUrl || '',
      color: formData.color || 'blue',
      // Version-specific fields
      versionIds,
      dayIdV1: formData.versionSelection === 'both' ? formData.dayV1 : null,
      dayIdV2: formData.versionSelection === 'both' ? formData.dayV2 : null,
      startTimeV1: formData.versionSelection === 'both' ? formData.startTimeV1 : null,
      startTimeV2: formData.versionSelection === 'both' ? formData.startTimeV2 : null,
      endTimeV1: formData.versionSelection === 'both' ? formData.endTimeV1 : null,
      endTimeV2: formData.versionSelection === 'both' ? formData.endTimeV2 : null,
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
            <span>{editSession ? 'Edit Session' : 'Add New Session'}</span>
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

          {/* Version Selection */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">Version Assignment *</Label>
            <Select value={formData.versionSelection} onValueChange={(value) => setFormData({ ...formData, versionSelection: value })}>
              <SelectTrigger>
                <SelectValue placeholder="Select version assignment" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="both">Both Versions</SelectItem>
                <SelectItem value="v1">Version 1 Only</SelectItem>
                <SelectItem value="v2">Version 2 Only</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Version-Specific Timing (Only for "Both Versions") */}
          {formData.versionSelection === 'both' && (
            <div className="space-y-4 p-4 border rounded-lg bg-gray-50">
              <Label className="text-sm font-medium text-gray-700">Version-Specific Timing</Label>
              <p className="text-xs text-gray-600">Set different day/time for each version. Other details (title, description, etc.) will be shared.</p>
              
              {/* Version 1 Timing */}
              <div className="space-y-3">
                <Label className="text-sm font-semibold text-blue-600">Version 1</Label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <Label htmlFor="dayV1" className="text-xs font-medium">Day</Label>
                    <Select value={formData.dayV1} onValueChange={(value) => setFormData({ ...formData, dayV1: value })}>
                      <SelectTrigger className="text-sm">
                        <SelectValue placeholder="Select day" />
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
                    <Label htmlFor="startTimeV1" className="text-xs font-medium">Start Time</Label>
                    <Input
                      id="startTimeV1"
                      type="time"
                      value={formData.startTimeV1}
                      onChange={(e) => setFormData({ ...formData, startTimeV1: e.target.value })}
                      className="text-sm"
                    />
                  </div>
                  <div>
                    <Label htmlFor="endTimeV1" className="text-xs font-medium">End Time</Label>
                    <Input
                      id="endTimeV1"
                      type="time"
                      value={formData.endTimeV1}
                      onChange={(e) => setFormData({ ...formData, endTimeV1: e.target.value })}
                      className="text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Version 2 Timing */}
              <div className="space-y-3">
                <Label className="text-sm font-semibold text-green-600">Version 2</Label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <Label htmlFor="dayV2" className="text-xs font-medium">Day</Label>
                    <Select value={formData.dayV2} onValueChange={(value) => setFormData({ ...formData, dayV2: value })}>
                      <SelectTrigger className="text-sm">
                        <SelectValue placeholder="Select day" />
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
                    <Label htmlFor="startTimeV2" className="text-xs font-medium">Start Time</Label>
                    <Input
                      id="startTimeV2"
                      type="time"
                      value={formData.startTimeV2}
                      onChange={(e) => setFormData({ ...formData, startTimeV2: e.target.value })}
                      className="text-sm"
                    />
                  </div>
                  <div>
                    <Label htmlFor="endTimeV2" className="text-xs font-medium">End Time</Label>
                    <Input
                      id="endTimeV2"
                      type="time"
                      value={formData.endTimeV2}
                      onChange={(e) => setFormData({ ...formData, endTimeV2: e.target.value })}
                      className="text-sm"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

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
