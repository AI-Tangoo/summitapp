import { useState, useMemo, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import SpeakerProfile from "@/components/speakers/speaker-profile";
import SpeakerComparison from "@/components/speakers/speaker-comparison";
import { Speaker } from "@shared/schema";
import { useAuth } from "@/hooks/useAuth";
import { useMobile } from "@/hooks/useMobile";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Upload, X, Eye, EyeOff, Settings } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import StatusFilterConfigForm from "@/components/StatusFilterConfigForm";

export default function Speakers() {
  const [viewMode, setViewMode] = useState<"profile" | "comparison">("profile");
  const [selectedSpeaker, setSelectedSpeaker] = useState("tez");
  const [showHidden, setShowHidden] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [statusFilterConfig, setStatusFilterConfig] = useState<{
    hiddenStatuses: string[];
    defaultStatus: string;
  }>({ hiddenStatuses: [], defaultStatus: "all" });
  const [isNewSpeakerModalOpen, setIsNewSpeakerModalOpen] = useState(false);
  const [newSpeakerForm, setNewSpeakerForm] = useState<Partial<Speaker>>({});
  const [imageUploadMode, setImageUploadMode] = useState<"url" | "upload">(
    "url",
  );
  const [refreshKey, setRefreshKey] = useState(0);
  const [highlightedSpeakerId, setHighlightedSpeakerId] = useState<
    number | null
  >(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { user, isAuthenticated } = useAuth();
  const { isMobile } = useMobile();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const canSeeHidden = user?.role === "super_admin" || user?.role === "admin";
  const includeHidden = canSeeHidden && showHidden;

  const {
    data: speakers = [],
    isLoading,
    refetch,
  } = useQuery<Speaker[]>({
    queryKey: ["/api/speakers", { includeHidden }, refreshKey],
    queryFn: () =>
      fetch(
        `/api/speakers?includeHidden=${includeHidden}&_t=${Date.now()}`,
      ).then((res) => res.json()),
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
  });

  console.log("🔄 Speakers data:", speakers);

  // Handle highlight parameter after speakers have loaded
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const highlightParam = urlParams.get("highlight");
    if (highlightParam && speakers && speakers.length > 0) {
      const speakerId = parseInt(highlightParam);
      if (!isNaN(speakerId)) {
        setHighlightedSpeakerId(speakerId);

        // Find the speaker by ID and select them
        const speaker = speakers.find((s) => s.id === speakerId);
        if (speaker) {
          setSelectedSpeaker(speaker.speakerId);
          setViewMode("profile"); // Ensure we're in profile mode

          // Clear the URL parameter after processing
          urlParams.delete("highlight");
          const newUrl =
            window.location.pathname +
            (urlParams.toString() ? "?" + urlParams.toString() : "");
          window.history.replaceState({}, "", newUrl);

          // Scroll to the highlighted speaker after a short delay
          setTimeout(() => {
            const speakerElement = document.getElementById(
              `speaker-${speakerId}`,
            );
            if (speakerElement) {
              speakerElement.scrollIntoView({
                behavior: "smooth",
                block: "center",
              });
            }
          }, 300);

          // Remove highlight after 3 seconds
          setTimeout(() => setHighlightedSpeakerId(null), 3000);
        }
      }
    }
  }, [speakers]); // Run when speakers data is available

  // Force refresh function
  const forceRefresh = () => {
    setRefreshKey((prev) => prev + 1);
  };

  // Visibility toggle mutation
  const toggleVisibilityMutation = useMutation({
    mutationFn: async ({ id, visible }: { id: number; visible: boolean }) => {
      return await apiRequest(`/api/speakers/${id}`, {
        method: "PUT",
        body: JSON.stringify({ visible }),
      });
    },
    onSuccess: async () => {
      // SMOOTH visibility update strategy - no visual interruption
      console.log("🚀 Speaker visibility updated - smooth background update");

      // 1. Optimistic update for immediate visual feedback - update ALL speaker cache variations
      const mutationVariables = arguments[0] as {
        id: number;
        visible: boolean;
      };
      queryClient.setQueriesData(
        { queryKey: ["/api/speakers"] },
        (oldData: Speaker[] | undefined) => {
          if (!oldData) return oldData;
          return oldData.map((speaker) =>
            speaker.id === mutationVariables.id
              ? { ...speaker, visible: mutationVariables.visible }
              : speaker,
          );
        },
      );

      queryClient.invalidateQueries({ queryKey: ["/api/speakers"] });
      // 3. NO force re-render to avoid visual interruption

      toast({ title: "Speaker visibility updated" });
    },
    onError: () => {
      toast({ title: "Failed to update visibility", variant: "destructive" });
    },
  });

  const canManageSpeakers = () => {
    return ["super_admin", "admin"].includes(user?.role || "");
  };

  const canProposeSpeakers = () => {
    return ["super_admin", "admin", "approver", "contributor"].includes(
      user?.role || "",
    );
  };

  const canFilterByStatus = () => {
    return ["super_admin", "admin", "approver", "contributor"].includes(
      user?.role || "",
    );
  };

  const canConfigureFilters = () => {
    return ["super_admin", "admin"].includes(user?.role || "");
  };

  // Load status filter configuration for current user's role
  const { data: filterConfig } = useQuery({
    queryKey: ["/api/status-filter-config", user?.role],
    queryFn: async () => {
      const response = await fetch(`/api/status-filter-config/${user?.role}`);
      if (!response.ok) {
        // If config doesn't exist or access denied, return default config
        return { role: user?.role, hiddenStatuses: [], defaultStatus: "all" };
      }
      return response.json();
    },
    enabled: !!user?.role && canFilterByStatus(),
  });

  // Update local config when API data changes
  useEffect(() => {
    if (filterConfig) {
      setStatusFilterConfig(filterConfig);
      // Only set default status on initial load, not when user manually changes filter
      if (
        filterConfig.defaultStatus &&
        filterConfig.defaultStatus !== "all" &&
        statusFilter === "all"
      ) {
        setStatusFilter(filterConfig.defaultStatus);
      }
    }
  }, [filterConfig]); // Remove statusFilter dependency to prevent resetting user selections

  // Get available status options (excluding hidden ones)
  const getAvailableStatuses = () => {
    const allStatuses = [
      "all",
      "Proposed",
      "In Review",
      "To be contacted",
      "Available",
      "Shortlisted",
      "Finalized",
    ];
    if (!statusFilterConfig?.hiddenStatuses) return allStatuses;

    return allStatuses.filter(
      (status) =>
        status === "all" || !statusFilterConfig.hiddenStatuses.includes(status),
    );
  };

  // Debug: Log current user role
  console.log(
    "🔐 Current User Role:",
    user?.role,
    "| Can Propose:",
    canProposeSpeakers(),
  );

  // New speaker creation mutation
  const createSpeakerMutation = useMutation({
    mutationFn: async (data: Partial<Speaker>) => {
      console.log("📤 Sending speaker data:", JSON.stringify(data, null, 2));
      const response = await apiRequest("/api/speakers", {
        method: "POST",
        body: JSON.stringify(data),
      });
      console.log("📥 Server response:", response);
      return response;
    },
    onSuccess: async (data) => {
      console.log("🚀 New speaker created successfully:", data);

      // Close modal and reset form first
      setIsNewSpeakerModalOpen(false);
      setNewSpeakerForm({});
      setImageUploadMode("url");

      // Force a complete refresh of the speakers data
      setRefreshKey((prev) => prev + 1);

      // Also invalidate all speaker-related queries
      await queryClient.invalidateQueries({ queryKey: ["/api/speakers"] });

      // Force refetch
      await refetch();

      toast({
        title: "Success",
        description: "Speaker proposed successfully",
      });
    },
    onError: (error: any) => {
      console.error("❌ Mutation failed:", error);
      console.error("❌ Error details:", error?.message, error?.response);
      const errorMessage =
        error?.message ||
        error?.response?.data?.error ||
        "Failed to propose speaker";
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  const handleNewSpeakerImageUpload = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        setNewSpeakerForm({ ...newSpeakerForm, imageUrl: result });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCreateSpeaker = () => {
    console.log("🎯 handleCreateSpeaker called");
    console.log("📋 Current form state:", newSpeakerForm);

    // Generate a unique speakerId based on the name
    const speakerId =
      newSpeakerForm.name
        ?.toLowerCase()
        .replace(/\s+/g, "-")
        .replace(/[^a-z0-9-]/g, "") || "";

    const speakerData = {
      ...newSpeakerForm,
      speakerId,
      status: "Proposed", // Default status for new speakers
      // Provide defaults for required database fields if not filled
      role: newSpeakerForm.role || "Speaker",
      country: newSpeakerForm.country || "Unknown",
      domain: newSpeakerForm.domain || "General",
      signatureConcepts: newSpeakerForm.signatureConcepts || "To be determined",
      style: newSpeakerForm.style || "Professional",
      tone: newSpeakerForm.tone || "Engaging",
      eventTypes: newSpeakerForm.eventTypes || "Conferences",
      languages: newSpeakerForm.languages || "English",
    };

    console.log("📤 Final speaker data to submit:", speakerData);
    createSpeakerMutation.mutate(speakerData);
  };

  const resetNewSpeakerForm = () => {
    setNewSpeakerForm({});
    setImageUploadMode("url");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // Listen for events from comparison view to switch to profile view
  useEffect(() => {
    const handleSwitchToProfile = (event: any) => {
      const { speakerId } = event.detail;
      setSelectedSpeaker(speakerId);
      setViewMode("profile");
    };

    const handleSpeakerUpdated = (event: any) => {
      console.log(
        "🔄 Speaker update event received - optimistic update already applied",
      );
      // No action needed - optimistic update already handled by mutation
    };

    const handleDirectSpeakerUpdate = (event: any) => {
      console.log("🎯 DIRECT speaker update received");
      console.log("📦 Event detail:", event.detail);

      const { updatedSpeaker } = event.detail;

      // Remove this handler - using speakerUpdated event instead
      console.log(
        "🎯 Direct update event - skipping in favor of speakerUpdated",
      );

      // Force UI refresh
      setRefreshKey((prev) => prev + 1);
      forceRefresh();
    };

    window.addEventListener("switchToSpeakerProfile", handleSwitchToProfile);
    window.addEventListener("speakerUpdated", handleSpeakerUpdated);
    window.addEventListener("directSpeakerUpdate", handleDirectSpeakerUpdate);
    return () => {
      window.removeEventListener(
        "switchToSpeakerProfile",
        handleSwitchToProfile,
      );
      window.removeEventListener("speakerUpdated", handleSpeakerUpdated);
      window.removeEventListener(
        "directSpeakerUpdate",
        handleDirectSpeakerUpdate,
      );
    };
  }, [queryClient]);

  // Filter speakers by status
  const filteredSpeakers = useMemo(() => {
    if (!Array.isArray(speakers)) return [];

    if (statusFilter === "all") {
      return speakers;
    }

    return speakers.filter((speaker) => speaker.status === statusFilter);
  }, [speakers, statusFilter]);

  // Create themes dynamically based on filtered speaker data
  const themes = useMemo(() => {
    const themeMapping = {
      "Storytelling & Narrative": {
        keywords: [
          "Storytelling",
          "Narrative",
          "Rhetoric",
          "Speechwriting",
          "Persuasion",
        ],
        color: "bg-purple-500",
        speakers: [] as Speaker[],
      },
      "Leadership & Culture": {
        keywords: [
          "Leadership",
          "Executive Presence",
          "Self-leadership",
          "Culture",
          "Behavioral",
          "Business Romanticism",
          "Future of Work",
        ],
        color: "bg-blue-500",
        speakers: [] as Speaker[],
      },
      "Communication & Presence": {
        keywords: [
          "Communication",
          "Networking",
          "Confidence",
          "Public Speaking",
          "Listening",
          "Improv",
          "Creativity",
        ],
        color: "bg-green-500",
        speakers: [] as Speaker[],
      },
      "Technology & Data": {
        keywords: [
          "Data",
          "Visualization",
          "Information Design",
          "Economics",
          "AI",
          "Artificial Intelligence",
          "Technology",
          "SEO",
          "Innovation",
          "Entrepreneurship",
          "Cybersecurity",
          "Privacy",
        ],
        color: "bg-indigo-500",
        speakers: [] as Speaker[],
      },
      "Marketing & Brand Strategy": {
        keywords: ["Brand", "Marketing", "Customer Engagement", "Content"],
        color: "bg-orange-500",
        speakers: [] as Speaker[],
      },
    };

    // Use filtered speakers for theme categorization
    const visibleSpeakers = filteredSpeakers;

    // Categorize speakers based on their backend theme field first, then domains as fallback
    visibleSpeakers.forEach((speaker) => {
      const assignedThemes = new Set<string>();

      // Priority 1: Use backend theme field if set
      if (speaker.theme && themeMapping[speaker.theme]) {
        themeMapping[speaker.theme].speakers.push(speaker);
        assignedThemes.add(speaker.theme);
      } else {
        // Priority 2: Auto-categorize based on domain keywords as fallback
        const speakerDomain = speaker.domain.toLowerCase();
        Object.entries(themeMapping).forEach(([themeName, themeData]) => {
          themeData.keywords.forEach((keyword) => {
            if (
              speakerDomain.includes(keyword.toLowerCase()) &&
              !assignedThemes.has(themeName)
            ) {
              themeData.speakers.push(speaker);
              assignedThemes.add(themeName);
            }
          });
        });
      }
    });

    return Object.entries(themeMapping)
      .map(([name, data]) => ({
        name,
        color: data.color,
        speakers: data.speakers,
      }))
      .filter((theme) => theme.speakers.length > 0);
  }, [filteredSpeakers]);

  // Ensure selected speaker exists in current filtered data, otherwise pick first available
  useEffect(() => {
    if (filteredSpeakers.length > 0) {
      const speakerExists = filteredSpeakers.some(
        (s) => s.speakerId === selectedSpeaker,
      );
      if (!speakerExists) {
        setSelectedSpeaker(filteredSpeakers[0].speakerId);
      }
    }
  }, [filteredSpeakers, selectedSpeaker]);

  if (isLoading) {
    return <div className="text-center py-8">Loading speakers...</div>;
  }

  if (speakers.length === 0) {
    return (
      <div className="container mx-auto p-4 sm:p-6 md:p-10">
        <header className="text-center mb-6">
          <h1 className="text-4xl md:text-5xl font-bold text-gray-800">
            Speakers Analysis
          </h1>
          <p className="mt-4 text-lg text-gray-600">
            Keynote Speaker Selection
          </p>
        </header>
        <div className="text-center py-8">
          <p className="text-gray-500 mb-6">No speakers found.</p>
          {canSeeHidden && !includeHidden && (
            <p className="text-sm text-gray-400 mb-4">
              Try toggling "Include Hidden" to see all speakers.
            </p>
          )}

          {/* Propose New Speaker Button for Empty State */}
          {isAuthenticated && canProposeSpeakers() && (
            <Dialog
              open={isNewSpeakerModalOpen}
              onOpenChange={setIsNewSpeakerModalOpen}
            >
              <DialogTrigger asChild>
                <Button
                  className="px-8 py-4 flex items-center gap-2 bg-[#FF5321] hover:bg-[#E64A1C] text-white rounded-full font-bold shadow-lg hover:shadow-xl transition-all duration-300 mx-auto"
                  onClick={resetNewSpeakerForm}
                  data-testid="button-propose-speaker-empty"
                >
                  <Plus className="h-5 w-5" />
                  Propose New Speaker
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Propose New Speaker</DialogTitle>
                </DialogHeader>

                <div className="space-y-4">
                  <div>
                    <Label htmlFor="empty-new-name">Speaker Name *</Label>
                    <Input
                      id="empty-new-name"
                      value={newSpeakerForm.name || ""}
                      onChange={(e) =>
                        setNewSpeakerForm({
                          ...newSpeakerForm,
                          name: e.target.value,
                        })
                      }
                      placeholder="Enter speaker's full name"
                    />
                  </div>

                  <div>
                    <Label htmlFor="empty-new-role">Professional Role</Label>
                    <Input
                      id="empty-new-role"
                      value={newSpeakerForm.role || ""}
                      onChange={(e) =>
                        setNewSpeakerForm({
                          ...newSpeakerForm,
                          role: e.target.value,
                        })
                      }
                      placeholder="e.g., CEO, Author, Consultant"
                    />
                  </div>

                  <div>
                    <Label htmlFor="empty-new-country">Country</Label>
                    <Input
                      id="empty-new-country"
                      value={newSpeakerForm.country || ""}
                      onChange={(e) =>
                        setNewSpeakerForm({
                          ...newSpeakerForm,
                          country: e.target.value,
                        })
                      }
                      placeholder="e.g., United States"
                    />
                  </div>

                  <div>
                    <Label htmlFor="empty-new-imageUrl">
                      Profile Image URL
                    </Label>
                    <Input
                      id="empty-new-imageUrl"
                      value={newSpeakerForm.imageUrl || ""}
                      onChange={(e) =>
                        setNewSpeakerForm({
                          ...newSpeakerForm,
                          imageUrl: e.target.value,
                        })
                      }
                      placeholder="https://example.com/image.jpg"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-4">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsNewSpeakerModalOpen(false)}
                      className="border-2 border-gray-400 text-black rounded-full px-6 py-2 font-bold hover:bg-gray-200 transition-all duration-300"
                    >
                      Cancel
                    </Button>
                    <Button
                      onClick={handleCreateSpeaker}
                      disabled={
                        createSpeakerMutation.isPending || !newSpeakerForm.name
                      }
                      className="bg-[#FF5321] hover:bg-[#E64A1C] text-white rounded-full px-6 py-2 font-bold shadow-lg hover:shadow-xl transition-all duration-300"
                      data-testid="button-submit-speaker-empty"
                    >
                      {createSpeakerMutation.isPending
                        ? "Creating..."
                        : "Propose Speaker"}
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`container mx-auto ${isMobile ? "px-3 py-4" : "p-4 sm:p-6 md:p-10"}`}
    >
      <header className={`text-center ${isMobile ? "mb-4" : "mb-6"}`}>
        <h1
          className={`${isMobile ? "text-2xl" : "text-4xl md:text-5xl"} font-bold text-gray-800`}
        >
          {isMobile ? "Speakers" : "Speakers Analysis"}
        </h1>
        <p
          className={`${isMobile ? "mt-2 text-sm" : "mt-4 text-lg"} text-gray-600`}
        >
          {isMobile ? "Speaker Selection" : "Keynote Speaker Selection"}
        </p>
      </header>

      {/* View Mode Navigation */}
      <nav
        className={`flex justify-center ${isMobile ? "gap-2 mb-4" : "gap-4 mb-6"}`}
      >
        <Button
          variant={viewMode === "profile" ? "default" : "outline"}
          onClick={() => setViewMode("profile")}
          className={`${isMobile ? "px-3 py-2 text-sm" : "px-4 py-2"} ${
            viewMode === "profile"
              ? "bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-700 hover:via-indigo-700 hover:to-blue-800 text-white shadow-lg"
              : "border-blue-400/60 text-blue-700 bg-white/5 backdrop-blur-sm hover:bg-gradient-to-r hover:from-blue-600 hover:to-indigo-600 hover:text-white hover:border-blue-500/80 transition-all duration-300 hover:shadow-lg"
          }`}
        >
          {isMobile ? "Profile" : "Profile View"}
        </Button>
        <Button
          variant={viewMode === "comparison" ? "default" : "outline"}
          onClick={() => setViewMode("comparison")}
          className={`${isMobile ? "px-3 py-2 text-sm" : "px-4 py-2"} ${
            viewMode === "comparison"
              ? "bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-700 hover:via-indigo-700 hover:to-blue-800 text-white shadow-lg"
              : "border-blue-400/60 text-blue-700 bg-white/5 backdrop-blur-sm hover:bg-gradient-to-r hover:from-blue-600 hover:to-indigo-600 hover:text-white hover:border-blue-500/80 transition-all duration-300 hover:shadow-lg"
          }`}
        >
          {isMobile ? "Compare" : "Comparison View"}
        </Button>
      </nav>

      {/* Enhanced Controls Section */}
      <div
        className={`${isMobile ? "flex flex-col gap-3 mb-4 p-3" : "flex flex-wrap justify-between items-center gap-4 mb-8 p-4"} bg-gray-50 dark:bg-gray-800 rounded-lg`}
      >
        <div
          className={`${isMobile ? "flex flex-col gap-3" : "flex flex-wrap items-center gap-6"}`}
        >
          {/* Status Filter for Contributors+ */}
          {isAuthenticated && canFilterByStatus() && (
            <div
              className={`flex items-center ${isMobile ? "gap-2" : "gap-3"}`}
            >
              <label
                htmlFor="status-filter"
                className={`${isMobile ? "text-xs" : "text-sm"} font-medium text-gray-700 dark:text-gray-300`}
              >
                Status:
              </label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className={`${isMobile ? "w-full" : "w-48"}`}>
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  {getAvailableStatuses().map((status) => (
                    <SelectItem key={status} value={status}>
                      {status === "all" ? "All Statuses" : status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Visibility Toggle for Admins */}
          {isAuthenticated && canSeeHidden && (
            <div
              className={`flex items-center ${isMobile ? "gap-2 justify-between" : "gap-3"}`}
            >
              <div className="flex items-center space-x-2">
                <Switch
                  id="show-hidden"
                  checked={showHidden}
                  onCheckedChange={setShowHidden}
                />
                <label
                  htmlFor="show-hidden"
                  className={`${isMobile ? "text-xs" : "text-sm"} font-medium text-gray-700 dark:text-gray-300 cursor-pointer`}
                >
                  Include Hidden
                </label>
              </div>
              <Badge
                variant={showHidden ? "destructive" : "secondary"}
                className="text-xs"
              >
                {showHidden ? (
                  <>
                    <EyeOff className="h-3 w-3 mr-1" />{" "}
                    {isMobile ? "Hidden" : "Including Hidden"}
                  </>
                ) : (
                  <>
                    <Eye className="h-3 w-3 mr-1" />{" "}
                    {isMobile ? "Visible" : "Visible Only"}
                  </>
                )}
              </Badge>
            </div>
          )}
        </div>

        {/* Action Buttons and Info */}
        <div
          className={`flex items-center ${isMobile ? "gap-2 justify-between" : "gap-3"}`}
        >
          {/* Speaker Count */}
          <Badge
            variant="outline"
            className={`${isMobile ? "text-xs px-2 py-1" : "text-sm px-3 py-1"}`}
          >
            {filteredSpeakers.length} speaker
            {filteredSpeakers.length !== 1 ? "s" : ""}
            {statusFilter !== "all" && (
              <span className="text-blue-600 dark:text-blue-400 ml-1">
                ({statusFilter})
              </span>
            )}
          </Badge>

          {/* Configure Filter Button for Admins */}
          {isAuthenticated && canConfigureFilters() && (
            <Dialog>
              <DialogTrigger asChild>
                <Button
                  variant="outline"
                  className={`${isMobile ? "px-4 py-2 text-xs" : "px-6 py-3"} flex items-center gap-2 bg-transparent border-2 border-gray-400 text-black rounded-full font-bold hover:bg-gray-200 transition-all duration-300`}
                  data-testid="button-configure-filters"
                >
                  <Settings className={`${isMobile ? "h-3 w-3" : "h-4 w-4"}`} />
                  {isMobile ? "Filter" : "Configure Filters"}
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>Status Filter Configuration</DialogTitle>
                  <DialogDescription>
                    Configure which status options are visible to different user
                    roles and set default filters.
                  </DialogDescription>
                </DialogHeader>
                <StatusFilterConfigForm
                  userRole={user?.role || "viewer"}
                  onSave={() => {
                    // Refresh config after save
                    queryClient.invalidateQueries({
                      queryKey: ["/api/status-filter-config"],
                    });
                  }}
                />
              </DialogContent>
            </Dialog>
          )}

          {/* Propose New Speaker Button */}
          {isAuthenticated && canProposeSpeakers() && (
            <Dialog
              open={isNewSpeakerModalOpen}
              onOpenChange={setIsNewSpeakerModalOpen}
            >
              <DialogTrigger asChild>
                <Button
                  className={`${isMobile ? "px-4 py-2 text-xs" : "px-6 py-3"} flex items-center gap-2 bg-[#FF5321] hover:bg-[#E64A1C] text-white rounded-full font-bold shadow-lg hover:shadow-xl transition-all duration-300`}
                  onClick={resetNewSpeakerForm}
                  data-testid="button-propose-speaker"
                >
                  <Plus className={`${isMobile ? "h-3 w-3" : "h-4 w-4"}`} />
                  {isMobile ? "Add" : "Propose New Speaker"}
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Propose New Speaker</DialogTitle>
                </DialogHeader>

                <div className="space-y-4">
                  <div>
                    <Label htmlFor="new-name">Speaker Name *</Label>
                    <Input
                      id="new-name"
                      value={newSpeakerForm.name || ""}
                      onChange={(e) =>
                        setNewSpeakerForm({
                          ...newSpeakerForm,
                          name: e.target.value,
                        })
                      }
                      placeholder="Enter speaker's full name"
                    />
                  </div>

                  <div>
                    <Label htmlFor="new-role">Professional Role</Label>
                    <Input
                      id="new-role"
                      value={newSpeakerForm.role || ""}
                      onChange={(e) =>
                        setNewSpeakerForm({
                          ...newSpeakerForm,
                          role: e.target.value,
                        })
                      }
                      placeholder="e.g., CEO, Author, Consultant"
                    />
                  </div>

                  <div>
                    <Label>Profile Image</Label>
                    <div className="space-y-3">
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant={
                            imageUploadMode === "url" ? "default" : "outline"
                          }
                          size="sm"
                          onClick={() => setImageUploadMode("url")}
                        >
                          URL
                        </Button>
                        <Button
                          type="button"
                          variant={
                            imageUploadMode === "upload" ? "default" : "outline"
                          }
                          size="sm"
                          onClick={() => setImageUploadMode("upload")}
                        >
                          Upload
                        </Button>
                      </div>

                      {imageUploadMode === "url" ? (
                        <Input
                          placeholder="Enter image URL"
                          value={newSpeakerForm.imageUrl || ""}
                          onChange={(e) =>
                            setNewSpeakerForm({
                              ...newSpeakerForm,
                              imageUrl: e.target.value,
                            })
                          }
                        />
                      ) : (
                        <div className="space-y-2">
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleNewSpeakerImageUpload}
                            className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                          />
                        </div>
                      )}

                      {newSpeakerForm.imageUrl && (
                        <div className="relative w-24 h-24">
                          <img
                            src={newSpeakerForm.imageUrl}
                            alt="Preview"
                            className="w-full h-full object-cover rounded-lg"
                            onError={(e) => {
                              e.currentTarget.src =
                                "https://placehold.co/100x100/E2E8F0/4A5568?text=Error";
                            }}
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            className="absolute -top-2 -right-2 w-6 h-6 p-0"
                            onClick={() =>
                              setNewSpeakerForm({
                                ...newSpeakerForm,
                                imageUrl: "",
                              })
                            }
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="new-country">Country</Label>
                      <Input
                        id="new-country"
                        value={newSpeakerForm.country || ""}
                        onChange={(e) =>
                          setNewSpeakerForm({
                            ...newSpeakerForm,
                            country: e.target.value,
                          })
                        }
                        placeholder="Speaker's country"
                      />
                    </div>
                    <div>
                      <Label htmlFor="new-status">Status</Label>
                      <Select
                        value={newSpeakerForm.status || "Proposed"}
                        onValueChange={(value) =>
                          setNewSpeakerForm({
                            ...newSpeakerForm,
                            status: value,
                          })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Proposed">Proposed</SelectItem>
                          <SelectItem value="In Review">In Review</SelectItem>
                          <SelectItem value="To be contacted">
                            To be contacted
                          </SelectItem>
                          <SelectItem value="Available">Available</SelectItem>
                          <SelectItem value="Shortlisted">
                            Shortlisted
                          </SelectItem>
                          <SelectItem value="Finalized">Finalized</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="new-theme">Speaker Theme</Label>
                    <Select
                      value={newSpeakerForm.theme || "none"}
                      onValueChange={(value) =>
                        setNewSpeakerForm({
                          ...newSpeakerForm,
                          theme: value === "none" ? null : value,
                        })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select theme category (optional)" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No specific theme</SelectItem>
                        <SelectItem value="Storytelling & Narrative">
                          Storytelling & Narrative
                        </SelectItem>
                        <SelectItem value="Leadership & Culture">
                          Leadership & Culture
                        </SelectItem>
                        <SelectItem value="Communication & Presence">
                          Communication & Presence
                        </SelectItem>
                        <SelectItem value="Technology & Data">
                          Technology & Data
                        </SelectItem>
                        <SelectItem value="Marketing & Brand Strategy">
                          Marketing & Brand Strategy
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="new-domain">Primary Domain</Label>
                    <Input
                      id="new-domain"
                      value={newSpeakerForm.domain || ""}
                      onChange={(e) =>
                        setNewSpeakerForm({
                          ...newSpeakerForm,
                          domain: e.target.value,
                        })
                      }
                      placeholder="e.g., Leadership, Technology, Marketing"
                    />
                  </div>

                  <div>
                    <Label htmlFor="new-signatureConcepts">
                      Signature Concepts
                    </Label>
                    <Textarea
                      id="new-signatureConcepts"
                      value={newSpeakerForm.signatureConcepts || ""}
                      onChange={(e) =>
                        setNewSpeakerForm({
                          ...newSpeakerForm,
                          signatureConcepts: e.target.value,
                        })
                      }
                      rows={3}
                      placeholder="Key topics and concepts this speaker is known for"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="new-style">Speaking Style</Label>
                      <Input
                        id="new-style"
                        value={newSpeakerForm.style || ""}
                        onChange={(e) =>
                          setNewSpeakerForm({
                            ...newSpeakerForm,
                            style: e.target.value,
                          })
                        }
                        placeholder="e.g., Energetic, Analytical, Storytelling"
                      />
                    </div>
                    <div>
                      <Label htmlFor="new-tone">Tone</Label>
                      <Input
                        id="new-tone"
                        value={newSpeakerForm.tone || ""}
                        onChange={(e) =>
                          setNewSpeakerForm({
                            ...newSpeakerForm,
                            tone: e.target.value,
                          })
                        }
                        placeholder="e.g., Professional, Inspiring, Humorous"
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="new-eventTypes">Ideal Event Types</Label>
                    <Input
                      id="new-eventTypes"
                      value={newSpeakerForm.eventTypes || ""}
                      onChange={(e) =>
                        setNewSpeakerForm({
                          ...newSpeakerForm,
                          eventTypes: e.target.value,
                        })
                      }
                      placeholder="e.g., Conferences, Workshops, Corporate Events"
                    />
                  </div>

                  <div>
                    <Label htmlFor="new-languages">Languages</Label>
                    <Input
                      id="new-languages"
                      value={newSpeakerForm.languages || ""}
                      onChange={(e) =>
                        setNewSpeakerForm({
                          ...newSpeakerForm,
                          languages: e.target.value,
                        })
                      }
                      placeholder="e.g., English, Spanish, French"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="new-linkedin">LinkedIn URL</Label>
                      <Input
                        id="new-linkedin"
                        type="url"
                        value={newSpeakerForm.linkedin || ""}
                        onChange={(e) =>
                          setNewSpeakerForm({
                            ...newSpeakerForm,
                            linkedin: e.target.value,
                          })
                        }
                        placeholder="https://linkedin.com/in/..."
                      />
                    </div>
                    <div>
                      <Label htmlFor="new-video">Video URL</Label>
                      <Input
                        id="new-video"
                        type="url"
                        value={newSpeakerForm.video || ""}
                        onChange={(e) =>
                          setNewSpeakerForm({
                            ...newSpeakerForm,
                            video: e.target.value,
                          })
                        }
                        placeholder="https://youtube.com/watch?v=..."
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="new-price">Speaker Fee</Label>
                    <Input
                      id="new-price"
                      value={newSpeakerForm.price || ""}
                      onChange={(e) =>
                        setNewSpeakerForm({
                          ...newSpeakerForm,
                          price: e.target.value,
                        })
                      }
                      placeholder="e.g., €5,000, $10,000, Contact for pricing"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-4">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsNewSpeakerModalOpen(false)}
                      className="border-2 border-gray-400 text-black rounded-full px-6 py-2 font-bold hover:bg-gray-200 transition-all duration-300"
                      data-testid="button-cancel-speaker"
                    >
                      Cancel
                    </Button>
                    <Button
                      onClick={handleCreateSpeaker}
                      disabled={
                        createSpeakerMutation.isPending || !newSpeakerForm.name
                      }
                      className="bg-[#FF5321] hover:bg-[#E64A1C] text-white rounded-full px-6 py-2 font-bold shadow-lg hover:shadow-xl transition-all duration-300"
                      data-testid="button-submit-speaker"
                    >
                      {createSpeakerMutation.isPending
                        ? "Creating..."
                        : "Propose Speaker"}
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      <main className="space-y-16">
        {viewMode === "profile" ? (
          <SpeakerProfile
            selectedSpeaker={selectedSpeaker}
            onSpeakerChange={setSelectedSpeaker}
            includeHidden={includeHidden}
            speakers={filteredSpeakers}
            isLoading={isLoading}
            highlightedSpeakerId={highlightedSpeakerId}
          />
        ) : (
          <SpeakerComparison
            speakers={filteredSpeakers}
            isLoading={isLoading}
          />
        )}

        {/* Themes Section */}
        <section>
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold text-gray-800">
              Top Speaker Themes
            </h2>
            <p className="mt-2 text-gray-600 max-w-3xl mx-auto">
              Hover over a theme to see the associated speakers.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
            {themes.map((theme, index) => (
              <div
                key={index}
                className={`${theme.color} text-white p-6 rounded-xl shadow-lg hover:shadow-xl transition-all cursor-pointer group`}
              >
                <h3 className="text-lg font-semibold mb-2">{theme.name}</h3>
                <p className="text-sm opacity-90">
                  {theme.speakers.length} speakers
                </p>
                <div className="mt-3 opacity-0 group-hover:opacity-100 transition-opacity">
                  <ul className="text-sm space-y-1">
                    {theme.speakers.map((speaker) => (
                      <li
                        key={speaker.speakerId}
                        className="flex items-center justify-between gap-2"
                      >
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedSpeaker(speaker.speakerId);
                            setViewMode("profile");
                            // Scroll to show the speaker profile section, accounting for header
                            setTimeout(() => {
                              const profileSection =
                                document.querySelector("main");
                              if (profileSection) {
                                const headerHeight = 80; // Account for fixed header
                                const elementTop =
                                  profileSection.offsetTop - headerHeight;
                                window.scrollTo({
                                  top: elementTop,
                                  behavior: "smooth",
                                });
                              }
                            }, 100);
                          }}
                          className="flex items-center gap-2 hover:underline"
                        >
                          <img
                            src={
                              speaker.imageUrl ||
                              "https://placehold.co/20x20/E2E8F0/4A5568?text=SP"
                            }
                            alt={speaker.name}
                            className="w-5 h-5 rounded-full"
                            onError={(e) => {
                              e.currentTarget.src =
                                "https://placehold.co/20x20/E2E8F0/4A5568?text=SP";
                            }}
                          />
                          <span>{speaker.name}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
