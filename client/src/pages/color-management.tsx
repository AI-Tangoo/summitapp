import React, { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Plus, Save, Trash2, Eye, Palette, ArrowLeft } from 'lucide-react';
import { type SessionColor } from '@shared/schema';
import { Link } from 'wouter';

export default function ColorManagement() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const { toast } = useToast();
  const [isEditing, setIsEditing] = useState<string | null>(null);
  const [newColor, setNewColor] = useState<Partial<SessionColor>>({
    id: '',
    name: '',
    label: '',
    bgClass: '',
    borderClass: '',
    textClass: 'text-white',
    gradient: '',
    primaryColor: '',
    secondaryColor: ''
  });

  // Check if user can manage users (Admin/Super Admin)
  const canManageUsers = user?.role === 'admin' || user?.role === 'super_admin';

  // Fetch session colors
  const { data: colors = [], isLoading: colorsLoading, error: colorsError } = useQuery({
    queryKey: ['/api/session-colors'],
    enabled: isAuthenticated && canManageUsers
  });

  // Create color mutation
  const createColorMutation = useMutation({
    mutationFn: async (colorData: any) => {
      return await apiRequest('/api/session-colors', {
        method: 'POST',
        body: JSON.stringify(colorData)
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/session-colors'] });
      queryClient.invalidateQueries({ queryKey: ['/api/session-colors/active'] });
      setNewColor({
        id: '',
        name: '',
        label: '',
        bgClass: '',
        borderClass: '',
        textClass: 'text-white',
        gradient: '',
        primaryColor: '',
        secondaryColor: ''
      });
      toast({
        title: "Success",
        description: "New color added successfully"
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to create color",
        variant: "destructive"
      });
    }
  });

  // Update color mutation
  const updateColorMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      return await apiRequest(`/api/session-colors/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data)
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/session-colors'] });
      queryClient.invalidateQueries({ queryKey: ['/api/session-colors/active'] });
      toast({
        title: "Success",
        description: "Color updated successfully"
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to update color",
        variant: "destructive"
      });
    }
  });

  // Delete color mutation
  const deleteColorMutation = useMutation({
    mutationFn: async (colorId: string) => {
      return await apiRequest(`/api/session-colors/${colorId}`, {
        method: 'DELETE'
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/session-colors'] });
      queryClient.invalidateQueries({ queryKey: ['/api/session-colors/active'] });
      toast({
        title: "Success",
        description: "Color deleted successfully"
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to delete color",
        variant: "destructive"
      });
    }
  });

  // Show loading or unauthorized state
  if (authLoading || colorsLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center">
        <Card className="w-96">
          <CardContent className="pt-6 text-center">
            <div className="animate-spin w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full mx-auto mb-4"></div>
            <p className="text-slate-600">Loading...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Redirect if not authorized
  if (!canManageUsers) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center">
        <Card className="w-96">
          <CardContent className="pt-6 text-center">
            <div className="text-red-500 mb-4">
              <Palette className="w-16 h-16 mx-auto" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 mb-2">Access Denied</h2>
            <p className="text-slate-600">You need admin privileges to manage session colors.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const handleColorUpdate = (colorId: string, field: keyof SessionColor, value: any) => {
    const updatedColor = colors.find(c => c.id === colorId);
    if (!updatedColor) return;

    const updatedData = { [field]: value };
    updateColorMutation.mutate({ id: colorId, data: updatedData });
  };

  const handleRgbUpdate = (colorId: string, rgbField: 'primaryColor' | 'secondaryColor', value: string) => {
    const color = colors.find(c => c.id === colorId);
    if (!color) return;

    const primaryColor = rgbField === 'primaryColor' ? value : color.primaryColor;
    const secondaryColor = rgbField === 'secondaryColor' ? value : color.secondaryColor;
    const gradient = `linear-gradient(135deg, ${primaryColor} 0%, ${secondaryColor} 100%)`;

    updateColorMutation.mutate({ 
      id: colorId, 
      data: { [rgbField]: value, gradient } 
    });
  };

  const addNewColor = () => {
    if (!newColor.id || !newColor.name || !newColor.primaryColor || !newColor.secondaryColor) {
      toast({
        title: "Error",
        description: "Please fill in all required fields",
        variant: "destructive"
      });
      return;
    }

    const gradient = `linear-gradient(135deg, ${newColor.primaryColor} 0%, ${newColor.secondaryColor} 100%)`;
    const bgClass = `bg-${newColor.id}-500`;
    const borderClass = `border-${newColor.id}-500`;

    const completeColor = {
      id: newColor.id!,
      name: newColor.name!,
      label: newColor.label || newColor.name!,
      bgClass,
      borderClass,
      textClass: newColor.textClass || 'text-white',
      gradient,
      primaryColor: newColor.primaryColor!,
      secondaryColor: newColor.secondaryColor!,
      sortOrder: colors.length,
      isActive: true
    };

    createColorMutation.mutate(completeColor);
  };

  const deleteColor = (colorId: string) => {
    if (colors.length <= 1) {
      toast({
        title: "Error",
        description: "Cannot delete the last color",
        variant: "destructive"
      });
      return;
    }

    deleteColorMutation.mutate(colorId);
  };

  // Remove the saveColors function as changes are saved immediately

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="max-w-6xl mx-auto">
        {/* Navigation Header */}
        <div className="mb-6">
          <Link href="/admin">
            <Button variant="outline" className="flex items-center gap-2 mb-4">
              <ArrowLeft className="h-4 w-4" />
              Back to Admin Dashboard
            </Button>
          </Link>
        </div>

        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900 mb-2">Session Color Management</h1>
          <p className="text-slate-600">Manage colors used in edit mode and add session mode</p>
        </div>

        {/* Current Colors */}
        <div className="grid gap-6 mb-8">
          {colors.map((color) => (
            <Card key={color.id} className="overflow-hidden">
              <CardHeader className="bg-white border-b">
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center space-x-3">
                    <div 
                      className="w-8 h-8 rounded-full border-2 border-slate-300"
                      style={{ background: color.gradient }}
                    />
                    <span>{color.name}</span>
                  </CardTitle>
                  <div className="flex space-x-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsEditing(isEditing === color.id ? null : color.id)}
                    >
                      <Eye className="w-4 h-4 mr-1" />
                      {isEditing === color.id ? 'Close' : 'Edit'}
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => deleteColor(color.id)}
                      disabled={colors.length <= 1}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              
              {isEditing === color.id && (
                <CardContent className="p-6 bg-slate-50">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div>
                      <Label>Color ID</Label>
                      <Input
                        value={color.id}
                        onChange={(e) => handleColorUpdate(color.id, 'id', e.target.value)}
                        disabled
                        className="bg-slate-100"
                      />
                    </div>
                    <div>
                      <Label>Name</Label>
                      <Input
                        value={color.name}
                        onChange={(e) => handleColorUpdate(color.id, 'name', e.target.value)}
                      />
                    </div>
                    <div>
                      <Label>Label</Label>
                      <Input
                        value={color.label}
                        onChange={(e) => handleColorUpdate(color.id, 'label', e.target.value)}
                      />
                    </div>
                    <div>
                      <Label>Primary Color (Hex)</Label>
                      <div className="flex space-x-2">
                        <Input
                          value={color.primaryColor}
                          onChange={(e) => handleRgbUpdate(color.id, 'primaryColor', e.target.value)}
                          placeholder="#3B82F6"
                        />
                        <div 
                          className="w-10 h-10 rounded border border-slate-300 flex-shrink-0"
                          style={{ backgroundColor: color.primaryColor }}
                        />
                      </div>
                    </div>
                    <div>
                      <Label>Secondary Color (Hex)</Label>
                      <div className="flex space-x-2">
                        <Input
                          value={color.secondaryColor}
                          onChange={(e) => handleRgbUpdate(color.id, 'secondaryColor', e.target.value)}
                          placeholder="#1D4ED8"
                        />
                        <div 
                          className="w-10 h-10 rounded border border-slate-300 flex-shrink-0"
                          style={{ backgroundColor: color.secondaryColor }}
                        />
                      </div>
                    </div>
                    <div>
                      <Label>Preview</Label>
                      <div 
                        className="h-10 rounded border border-slate-300 flex items-center justify-center text-white font-medium"
                        style={{ background: color.gradient }}
                      >
                        {color.label}
                      </div>
                    </div>
                  </div>
                </CardContent>
              )}
            </Card>
          ))}
        </div>

        {/* Add New Color */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Plus className="w-5 h-5" />
              <span>Add New Color</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <Label>Color ID *</Label>
                <Input
                  value={newColor.id}
                  onChange={(e) => setNewColor({ ...newColor, id: e.target.value })}
                  placeholder="e.g., teal"
                />
              </div>
              <div>
                <Label>Name *</Label>
                <Input
                  value={newColor.name}
                  onChange={(e) => setNewColor({ ...newColor, name: e.target.value })}
                  placeholder="e.g., Ocean Teal"
                />
              </div>
              <div>
                <Label>Label</Label>
                <Input
                  value={newColor.label}
                  onChange={(e) => setNewColor({ ...newColor, label: e.target.value })}
                  placeholder="e.g., Teal"
                />
              </div>
              <div>
                <Label>Primary Color (Hex) *</Label>
                <div className="flex space-x-2">
                  <Input
                    value={newColor.primaryColor || ''}
                    onChange={(e) => setNewColor({ 
                      ...newColor, 
                      primaryColor: e.target.value
                    })}
                    placeholder="#14B8A6"
                  />
                  <div 
                    className="w-10 h-10 rounded border border-slate-300 flex-shrink-0"
                    style={{ backgroundColor: newColor.primaryColor || '#f8f9fa' }}
                  />
                </div>
              </div>
              <div>
                <Label>Secondary Color (Hex) *</Label>
                <div className="flex space-x-2">
                  <Input
                    value={newColor.secondaryColor || ''}
                    onChange={(e) => setNewColor({ 
                      ...newColor, 
                      secondaryColor: e.target.value
                    })}
                    placeholder="#0D9488"
                  />
                  <div 
                    className="w-10 h-10 rounded border border-slate-300 flex-shrink-0"
                    style={{ backgroundColor: newColor.secondaryColor || '#f8f9fa' }}
                  />
                </div>
              </div>
              <div>
                <Label>Preview</Label>
                <div 
                  className="h-10 rounded border border-slate-300 flex items-center justify-center text-white font-medium"
                  style={{ 
                    background: newColor.primaryColor && newColor.secondaryColor 
                      ? `linear-gradient(135deg, ${newColor.primaryColor} 0%, ${newColor.secondaryColor} 100%)`
                      : '#f8f9fa'
                  }}
                >
                  {newColor.label || newColor.name || 'Preview'}
                </div>
              </div>
            </div>
            <Button onClick={addNewColor} className="mt-4">
              <Plus className="w-4 h-4 mr-2" />
              Add Color
            </Button>
          </CardContent>
        </Card>

        {/* Note about real-time saving */}
        <div className="text-center text-slate-600 text-sm">
          Changes are saved automatically when you make edits.
        </div>
      </div>
    </div>
  );
}