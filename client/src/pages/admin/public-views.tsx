import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { Save, Eye, Settings2, Users, UserCheck, ExternalLink, Copy } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import type { PublicViewConfig } from "@shared/schema";

interface PublicViewFormData {
  viewType: string;
  isEnabled: boolean;
  welcomeTitle: string;
  welcomeMessage: string;
  agendaTitle: string;
  agendaDescription: string;
  customCss: string;
}

export default function PublicViewsAdmin() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("tangooers");
  const [isEditing, setIsEditing] = useState<string | null>(null);
  const [formData, setFormData] = useState<PublicViewFormData>({
    viewType: "",
    isEnabled: true,
    welcomeTitle: "",
    welcomeMessage: "",
    agendaTitle: "",
    agendaDescription: "",
    customCss: "",
  });

  // Fetch all public view configurations
  const { data: configs = [], isLoading } = useQuery({
    queryKey: ["/api/admin/public-views"],
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to load public view configurations",
        variant: "destructive",
      });
    },
  });

  // Create or update mutation
  const updateConfigMutation = useMutation({
    mutationFn: async (data: Partial<PublicViewConfig>) => {
      if (data.id) {
        return await apiRequest(`/api/admin/public-views/${data.id}`, {
          method: "PUT",
          body: JSON.stringify(data),
        });
      } else {
        return await apiRequest("/api/admin/public-views", {
          method: "POST",
          body: JSON.stringify(data),
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/public-views"] });
      setIsEditing(null);
      toast({
        title: "Success",
        description: "Public view configuration updated successfully",
      });
    },
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to update configuration",
        variant: "destructive",
      });
    },
  });

  const getConfigForViewType = (viewType: string): PublicViewConfig | undefined => {
    return configs.find(config => config.viewType === viewType);
  };

  const startEditing = (viewType: string) => {
    const config = getConfigForViewType(viewType);
    setFormData({
      viewType,
      isEnabled: config?.isEnabled ?? true,
      welcomeTitle: config?.welcomeTitle ?? getDefaultWelcomeTitle(viewType),
      welcomeMessage: config?.welcomeMessage ?? getDefaultWelcomeMessage(viewType),
      agendaTitle: config?.agendaTitle ?? getDefaultAgendaTitle(viewType),
      agendaDescription: config?.agendaDescription ?? getDefaultAgendaDescription(viewType),
      customCss: config?.customCss ?? "",
    });
    setIsEditing(viewType);
  };

  const handleSave = () => {
    const config = getConfigForViewType(formData.viewType);
    updateConfigMutation.mutate({
      ...formData,
      id: config?.id,
    });
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied",
      description: "Link copied to clipboard",
    });
  };

  const getDefaultWelcomeTitle = (viewType: string) => {
    return viewType === "tangooers" 
      ? "Welcome to Tangoo Sync Summit 2025" 
      : "Welcome Guests - Tangoo Sync Summit 2025";
  };

  const getDefaultWelcomeMessage = (viewType: string) => {
    return viewType === "tangooers" 
      ? "Access the complete summit agenda and all session details."
      : "Explore selected sessions from our upcoming summit.";
  };

  const getDefaultAgendaTitle = (viewType: string) => {
    return viewType === "tangooers" 
      ? "Full Summit Agenda" 
      : "Featured Sessions";
  };

  const getDefaultAgendaDescription = (viewType: string) => {
    return viewType === "tangooers" 
      ? "Complete agenda with all sessions, workshops, and activities."
      : "Curated selection of key sessions and presentations.";
  };

  const generatePublicUrl = (viewType: string) => {
    const baseUrl = window.location.origin;
    return `${baseUrl}/${viewType}`;
  };

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/3"></div>
          <div className="h-32 bg-gray-200 rounded"></div>
          <div className="h-32 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Public Views Management</h1>
          <p className="text-gray-600 mt-2">Configure public access to summit content for different audiences</p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="tangooers" className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            Tangooers View
          </TabsTrigger>
          <TabsTrigger value="guests" className="flex items-center gap-2">
            <UserCheck className="h-4 w-4" />
            Guest View
          </TabsTrigger>
        </TabsList>

        <TabsContent value="tangooers">
          <PublicViewCard
            viewType="tangooers"
            config={getConfigForViewType("tangooers")}
            isEditing={isEditing === "tangooers"}
            formData={formData}
            setFormData={setFormData}
            onStartEdit={() => startEditing("tangooers")}
            onSave={handleSave}
            onCancel={() => setIsEditing(null)}
            onCopyUrl={() => copyToClipboard(generatePublicUrl("tangooers"))}
            isLoading={updateConfigMutation.isPending}
            title="Tangooers View"
            description="Full agenda access for Tangoo team members"
            icon={<Users className="h-5 w-5" />}
            publicUrl={generatePublicUrl("tangooers")}
          />
        </TabsContent>

        <TabsContent value="guests">
          <PublicViewCard
            viewType="guests"
            config={getConfigForViewType("guests")}
            isEditing={isEditing === "guests"}
            formData={formData}
            setFormData={setFormData}
            onStartEdit={() => startEditing("guests")}
            onSave={handleSave}
            onCancel={() => setIsEditing(null)}
            onCopyUrl={() => copyToClipboard(generatePublicUrl("guests"))}
            isLoading={updateConfigMutation.isPending}
            title="Guest View"
            description="Curated content for external visitors"
            icon={<UserCheck className="h-5 w-5" />}
            publicUrl={generatePublicUrl("guests")}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

interface PublicViewCardProps {
  viewType: string;
  config?: PublicViewConfig;
  isEditing: boolean;
  formData: PublicViewFormData;
  setFormData: (data: PublicViewFormData) => void;
  onStartEdit: () => void;
  onSave: () => void;
  onCancel: () => void;
  onCopyUrl: () => void;
  isLoading: boolean;
  title: string;
  description: string;
  icon: React.ReactNode;
  publicUrl: string;
}

function PublicViewCard({
  viewType,
  config,
  isEditing,
  formData,
  setFormData,
  onStartEdit,
  onSave,
  onCancel,
  onCopyUrl,
  isLoading,
  title,
  description,
  icon,
  publicUrl,
}: PublicViewCardProps) {
  return (
    <Card className="w-full">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {icon}
            <div>
              <CardTitle className="flex items-center gap-2">
                {title}
                <Badge variant={config?.isEnabled ? "default" : "secondary"}>
                  {config?.isEnabled ? "Enabled" : "Disabled"}
                </Badge>
              </CardTitle>
              <CardDescription>{description}</CardDescription>
            </div>
          </div>
          {!isEditing && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={onCopyUrl}
                className="flex items-center gap-2"
              >
                <Copy className="h-4 w-4" />
                Copy Link
              </Button>
              <Button
                variant="outline"
                size="sm"
                asChild
              >
                <a href={publicUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2">
                  <ExternalLink className="h-4 w-4" />
                  Preview
                </a>
              </Button>
              <Button onClick={onStartEdit} size="sm" className="flex items-center gap-2">
                <Settings2 className="h-4 w-4" />
                Configure
              </Button>
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Public URL Display */}
        <Alert>
          <Eye className="h-4 w-4" />
          <AlertDescription>
            <div className="flex items-center justify-between">
              <span>Public URL: <code className="text-sm bg-gray-100 px-2 py-1 rounded">{publicUrl}</code></span>
            </div>
          </AlertDescription>
        </Alert>

        {isEditing ? (
          <div className="space-y-4">
            {/* Basic Settings */}
            <div className="flex items-center justify-between">
              <Label htmlFor={`${viewType}-enabled`} className="text-sm font-medium">
                Enable Public Access
              </Label>
              <Switch
                id={`${viewType}-enabled`}
                checked={formData.isEnabled}
                onCheckedChange={(checked) => setFormData({ ...formData, isEnabled: checked })}
              />
            </div>

            <Separator />

            {/* Welcome Section */}
            <div className="space-y-3">
              <Label className="text-sm font-semibold">Welcome Section</Label>
              <div className="space-y-2">
                <Label htmlFor={`${viewType}-welcome-title`} className="text-sm">Welcome Title</Label>
                <Input
                  id={`${viewType}-welcome-title`}
                  value={formData.welcomeTitle}
                  onChange={(e) => setFormData({ ...formData, welcomeTitle: e.target.value })}
                  placeholder="Enter welcome title"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor={`${viewType}-welcome-message`} className="text-sm">Welcome Message</Label>
                <Textarea
                  id={`${viewType}-welcome-message`}
                  value={formData.welcomeMessage}
                  onChange={(e) => setFormData({ ...formData, welcomeMessage: e.target.value })}
                  placeholder="Enter welcome message"
                  rows={3}
                />
              </div>
            </div>

            <Separator />

            {/* Agenda Section */}
            <div className="space-y-3">
              <Label className="text-sm font-semibold">Agenda Section</Label>
              <div className="space-y-2">
                <Label htmlFor={`${viewType}-agenda-title`} className="text-sm">Agenda Title</Label>
                <Input
                  id={`${viewType}-agenda-title`}
                  value={formData.agendaTitle}
                  onChange={(e) => setFormData({ ...formData, agendaTitle: e.target.value })}
                  placeholder="Enter agenda title"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor={`${viewType}-agenda-description`} className="text-sm">Agenda Description</Label>
                <Textarea
                  id={`${viewType}-agenda-description`}
                  value={formData.agendaDescription}
                  onChange={(e) => setFormData({ ...formData, agendaDescription: e.target.value })}
                  placeholder="Enter agenda description"
                  rows={2}
                />
              </div>
            </div>

            <Separator />

            {/* Custom CSS */}
            <div className="space-y-3">
              <Label className="text-sm font-semibold">Custom Styling (Advanced)</Label>
              <div className="space-y-2">
                <Label htmlFor={`${viewType}-custom-css`} className="text-sm">Custom CSS</Label>
                <Textarea
                  id={`${viewType}-custom-css`}
                  value={formData.customCss}
                  onChange={(e) => setFormData({ ...formData, customCss: e.target.value })}
                  placeholder="/* Custom CSS rules */&#10;.custom-class {&#10;  color: #FF6A00;&#10;}"
                  rows={6}
                  className="font-mono text-sm"
                />
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-2 pt-4">
              <Button variant="outline" onClick={onCancel} disabled={isLoading}>
                Cancel
              </Button>
              <Button onClick={onSave} disabled={isLoading} className="flex items-center gap-2">
                <Save className="h-4 w-4" />
                {isLoading ? "Saving..." : "Save Configuration"}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {config ? (
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label className="text-sm font-semibold">Welcome Title</Label>
                  <p className="text-sm text-gray-600 mt-1">{config.welcomeTitle || "Not set"}</p>
                </div>
                <div>
                  <Label className="text-sm font-semibold">Agenda Title</Label>
                  <p className="text-sm text-gray-600 mt-1">{config.agendaTitle || "Not set"}</p>
                </div>
                <div className="md:col-span-2">
                  <Label className="text-sm font-semibold">Welcome Message</Label>
                  <p className="text-sm text-gray-600 mt-1">{config.welcomeMessage || "Not set"}</p>
                </div>
                <div className="md:col-span-2">
                  <Label className="text-sm font-semibold">Agenda Description</Label>
                  <p className="text-sm text-gray-600 mt-1">{config.agendaDescription || "Not set"}</p>
                </div>
                {config.customCss && (
                  <div className="md:col-span-2">
                    <Label className="text-sm font-semibold">Custom CSS</Label>
                    <pre className="text-xs bg-gray-50 p-3 rounded mt-1 overflow-x-auto">{config.customCss}</pre>
                  </div>
                )}
              </div>
            ) : (
              <Alert>
                <Settings2 className="h-4 w-4" />
                <AlertDescription>
                  No configuration found. Click "Configure" to set up this public view.
                </AlertDescription>
              </Alert>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}