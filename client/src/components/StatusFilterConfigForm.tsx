import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface StatusFilterConfigFormProps {
  userRole: string;
  onSave: () => void;
}

const ALL_ROLES = ['contributor', 'approver', 'admin', 'super_admin'];
const ALL_STATUSES = ['Proposed', 'In Review', 'To be contacted', 'Available', 'Shortlisted', 'Finalized'];

export default function StatusFilterConfigForm({ userRole, onSave }: StatusFilterConfigFormProps) {
  const [selectedRole, setSelectedRole] = useState('contributor');
  const [hiddenStatuses, setHiddenStatuses] = useState<string[]>([]);
  const [defaultStatus, setDefaultStatus] = useState('all');
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Load configuration for selected role
  const { data: config } = useQuery({
    queryKey: ['/api/status-filter-config', selectedRole],
    queryFn: () => fetch(`/api/status-filter-config/${selectedRole}`).then(res => res.json()),
  });

  // Update form when config changes
  useEffect(() => {
    if (config) {
      setHiddenStatuses(config.hiddenStatuses || []);
      setDefaultStatus(config.defaultStatus || 'all');
    } else {
      setHiddenStatuses([]);
      setDefaultStatus('all');
    }
  }, [config]);

  // Save configuration mutation
  const saveConfigMutation = useMutation({
    mutationFn: async (configData: { role: string; hiddenStatuses: string[]; defaultStatus: string }) => {
      return await apiRequest('/api/status-filter-config', {
        method: 'POST',
        body: JSON.stringify(configData),
        headers: { 'Content-Type': 'application/json' },
      });
    },
    onSuccess: () => {
      toast({
        title: "Configuration Saved",
        description: `Status filter configuration updated for ${selectedRole} role.`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/status-filter-config'] });
      onSave();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to save configuration. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleStatusToggle = (status: string, checked: boolean) => {
    if (checked) {
      setHiddenStatuses(prev => [...prev, status]);
    } else {
      setHiddenStatuses(prev => prev.filter(s => s !== status));
    }
  };

  const handleSave = () => {
    saveConfigMutation.mutate({
      role: selectedRole,
      hiddenStatuses,
      defaultStatus,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <Label htmlFor="role-select">Configure for Role</Label>
        <Select value={selectedRole} onValueChange={setSelectedRole}>
          <SelectTrigger className="mt-2">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ALL_ROLES.map(role => (
              <SelectItem key={role} value={role}>
                {role.charAt(0).toUpperCase() + role.slice(1).replace('_', ' ')}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Separator />

      <div>
        <Label className="text-base font-medium">Hidden Statuses</Label>
        <p className="text-sm text-muted-foreground mb-3">
          Select statuses to hide from the filter dropdown for this role.
        </p>
        <div className="space-y-2">
          {ALL_STATUSES.map(status => (
            <div key={status} className="flex items-center space-x-2">
              <Checkbox
                id={`status-${status}`}
                checked={hiddenStatuses.includes(status)}
                onCheckedChange={(checked) => handleStatusToggle(status, checked as boolean)}
              />
              <Label htmlFor={`status-${status}`} className="text-sm">
                {status}
              </Label>
            </div>
          ))}
        </div>
      </div>

      <Separator />

      <div>
        <Label htmlFor="default-status">Default Filter Status</Label>
        <p className="text-sm text-muted-foreground mb-2">
          The status that will be selected by default when users access the speakers page.
        </p>
        <Select value={defaultStatus} onValueChange={setDefaultStatus}>
          <SelectTrigger className="mt-2">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            {ALL_STATUSES.filter(status => !hiddenStatuses.includes(status)).map(status => (
              <SelectItem key={status} value={status}>
                {status}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex justify-end gap-2 pt-4">
        <Button 
          onClick={handleSave} 
          disabled={saveConfigMutation.isPending}
          className="px-6"
        >
          {saveConfigMutation.isPending ? 'Saving...' : 'Save Configuration'}
        </Button>
      </div>
    </div>
  );
}