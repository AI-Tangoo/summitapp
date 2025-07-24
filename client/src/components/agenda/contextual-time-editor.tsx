import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Clock, Calendar } from "lucide-react";

interface ContextualTimeEditorProps {
  isOpen: boolean;
  onClose: () => void;
  session: any;
  activeVersion: 'v1' | 'v2'; // Which version view this was clicked from
}

export default function ContextualTimeEditor({ isOpen, onClose, session, activeVersion }: ContextualTimeEditorProps) {
  // Get version-specific current values
  const getCurrentVersionData = () => {
    if (!session) {
      return {
        day: '',
        startTime: '',
        endTime: '',
      };
    }
    
    if (activeVersion === 'v1') {
      return {
        day: session.dayIdV1 || session.dayId || '',
        startTime: session.startTimeV1 || session.startTime || '',
        endTime: session.endTimeV1 || session.endTime || '',
      };
    } else {
      return {
        day: session.dayIdV2 || session.dayId || '',
        startTime: session.startTimeV2 || session.startTime || '',
        endTime: session.endTimeV2 || session.endTime || '',
      };
    }
  };

  const currentData = getCurrentVersionData();
  
  const [formData, setFormData] = useState({
    day: currentData.day || '',
    startTime: currentData.startTime || '',
    endTime: currentData.endTime || '',
    duration: session?.duration?.toString() || '30',
  });

  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Available days
  const days = [
    { id: 'day-1', label: 'Day 1' },
    { id: 'day-2', label: 'Day 2' },
    { id: 'day-3', label: 'Day 3' },
  ];

  const updateSessionTimingMutation = useMutation({
    mutationFn: async (updateData: any) => {
      console.log(`🔄 Updating ${activeVersion} timing for session ${session.id}:`, updateData);
      
      // Prepare version-specific update data
      const versionSpecificData: any = {};
      
      if (activeVersion === 'v1') {
        versionSpecificData.dayIdV1 = updateData.day;
        versionSpecificData.startTimeV1 = updateData.startTime;
        versionSpecificData.endTimeV1 = updateData.endTime;
      } else {
        versionSpecificData.dayIdV2 = updateData.day;
        versionSpecificData.startTimeV2 = updateData.startTime;
        versionSpecificData.endTimeV2 = updateData.endTime;
      }

      // Also update duration if changed
      if (updateData.duration) {
        versionSpecificData.duration = parseInt(updateData.duration);
      }

      const response = await apiRequest(`/api/agenda/${session.id}/timing`, {
        method: "PUT",
        body: JSON.stringify({
          version: activeVersion,
          timing: updateData
        })
      });
      return response;
    },
    onSuccess: async () => {
      console.log(`✅ Successfully updated ${activeVersion} timing`);
      
      // Invalidate all agenda queries to refresh both version views
      queryClient.invalidateQueries({ queryKey: ['/api/agenda'] });
      queryClient.invalidateQueries({ queryKey: [`/api/agenda/version/v1`] });
      queryClient.invalidateQueries({ queryKey: [`/api/agenda/version/v2`] });
      
      toast({
        title: "Success",
        description: `${activeVersion.toUpperCase()} timing updated successfully!`,
      });
      
      onClose();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to update session timing. Please try again.",
        variant: "destructive",
      });
      console.error("Error updating session timing:", error);
    },
  });

  const handleSubmit = () => {
    updateSessionTimingMutation.mutate(formData);
  };

  // Calculate end time when start time or duration changes
  const calculateEndTime = (startTime: string, duration: string) => {
    if (!startTime || !duration) return '';
    
    const [hours, minutes] = startTime.split(':').map(Number);
    const totalMinutes = hours * 60 + minutes + parseInt(duration);
    const endHours = Math.floor(totalMinutes / 60);
    const endMinutes = totalMinutes % 60;
    
    return `${endHours.toString().padStart(2, '0')}:${endMinutes.toString().padStart(2, '0')}`;
  };

  // Update end time when start time or duration changes
  const handleStartTimeChange = (newStartTime: string) => {
    setFormData(prev => ({
      ...prev,
      startTime: newStartTime,
      endTime: calculateEndTime(newStartTime, prev.duration)
    }));
  };

  const handleDurationChange = (newDuration: string) => {
    setFormData(prev => ({
      ...prev,
      duration: newDuration,
      endTime: calculateEndTime(prev.startTime, newDuration)
    }));
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <Clock className="w-5 h-5 text-blue-600" />
            <span>Edit {activeVersion.toUpperCase()} Timing</span>
          </DialogTitle>
          <p className="text-sm text-slate-600 mt-2">
            Editing timing for <strong>"{session?.title || 'Unknown Session'}"</strong> in {activeVersion.toUpperCase()} only
          </p>
        </DialogHeader>

        {session && (
          <div className="space-y-4 py-4">
            {/* Day Selection */}
            <div className="space-y-2">
              <Label htmlFor="day" className="flex items-center space-x-2">
                <Calendar className="w-4 h-4" />
                <span>Day</span>
              </Label>
              <Select
                value={formData.day}
                onValueChange={(value) => setFormData(prev => ({ ...prev, day: value }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select day" />
                </SelectTrigger>
                <SelectContent>
                  {days.map((day) => (
                    <SelectItem key={day.id} value={day.id}>
                      {day.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Start Time */}
            <div className="space-y-2">
              <Label htmlFor="startTime">Start Time</Label>
              <Input
                id="startTime"
                type="time"
                value={formData.startTime}
                onChange={(e) => handleStartTimeChange(e.target.value)}
                className="w-full"
              />
            </div>

            {/* Duration */}
            <div className="space-y-2">
              <Label htmlFor="duration">Duration (minutes)</Label>
              <Input
                id="duration"
                type="number"
                min="5"
                max="480"
                step="5"
                value={formData.duration}
                onChange={(e) => handleDurationChange(e.target.value)}
                className="w-full"
              />
            </div>

            {/* End Time (Calculated) */}
            <div className="space-y-2">
              <Label htmlFor="endTime">End Time (Calculated)</Label>
              <Input
                id="endTime"
                type="time"
                value={formData.endTime}
                readOnly
                className="w-full bg-slate-50 text-slate-600"
              />
            </div>
          </div>
        )}

        <div className="flex justify-end space-x-2 pt-4 border-t">
          <Button
            variant="outline"
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={updateSessionTimingMutation.isPending}
            className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700"
          >
            {updateSessionTimingMutation.isPending ? 'Updating...' : `Update ${activeVersion.toUpperCase()}`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}