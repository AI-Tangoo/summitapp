// Session Color Database
// Centralized color system for agenda session tiles
// Used in both Edit Mode and Add Session Mode

export interface SessionColor {
  id: string;
  name: string;
  label: string;
  // CSS classes for Tailwind
  bgClass: string;
  borderClass: string;
  textClass: string;
  // CSS gradient for inline styles
  gradient: string;
  // RGB values for programmatic use
  rgb: {
    primary: string;
    secondary: string;
  };
}

export const SESSION_COLORS: SessionColor[] = [
  {
    id: 'blue',
    name: 'Ocean Blue',
    label: 'Blue',
    bgClass: 'bg-blue-500',
    borderClass: 'border-blue-500',
    textClass: 'text-white',
    gradient: 'linear-gradient(135deg, #3B82F6 0%, #1D4ED8 100%)',
    rgb: {
      primary: '#3B82F6',
      secondary: '#1D4ED8'
    }
  },
  {
    id: 'emerald',
    name: 'Forest Green',
    label: 'Green',
    bgClass: 'bg-emerald-500',
    borderClass: 'border-emerald-500',
    textClass: 'text-white',
    gradient: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
    rgb: {
      primary: '#10B981',
      secondary: '#059669'
    }
  },
  {
    id: 'amber',
    name: 'Sunset Orange',
    label: 'Orange',
    bgClass: 'bg-amber-500',
    borderClass: 'border-amber-500',
    textClass: 'text-white',
    gradient: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
    rgb: {
      primary: '#F59E0B',
      secondary: '#D97706'
    }
  },
  {
    id: 'purple',
    name: 'Royal Purple',
    label: 'Purple',
    bgClass: 'bg-purple-500',
    borderClass: 'border-purple-500',
    textClass: 'text-white',
    gradient: 'linear-gradient(135deg, #8B5CF6 0%, #7C3AED 100%)',
    rgb: {
      primary: '#8B5CF6',
      secondary: '#7C3AED'
    }
  },
  {
    id: 'indigo',
    name: 'Deep Indigo',
    label: 'Indigo',
    bgClass: 'bg-indigo-500',
    borderClass: 'border-indigo-500',
    textClass: 'text-white',
    gradient: 'linear-gradient(135deg, #6366F1 0%, #4F46E5 100%)',
    rgb: {
      primary: '#6366F1',
      secondary: '#4F46E5'
    }
  }
];

// Helper functions for easy color access
export const getSessionColor = (colorId: string): SessionColor | undefined => {
  return SESSION_COLORS.find(color => color.id === colorId);
};

export const getSessionColorGradient = (colorId: string): string => {
  const color = getSessionColor(colorId);
  return color ? color.gradient : SESSION_COLORS[0].gradient; // Default to blue if not found
};

export const getSessionColorClasses = (colorId: string) => {
  const color = getSessionColor(colorId);
  return color ? {
    bg: color.bgClass,
    border: color.borderClass,
    text: color.textClass
  } : {
    bg: SESSION_COLORS[0].bgClass,
    border: SESSION_COLORS[0].borderClass,
    text: SESSION_COLORS[0].textClass
  };
};

export const getAllSessionColorIds = (): string[] => {
  return SESSION_COLORS.map(color => color.id);
};

export const getAllSessionColorLabels = (): string[] => {
  return SESSION_COLORS.map(color => color.label);
};

// Default color (used when no color is specified)
export const DEFAULT_SESSION_COLOR = SESSION_COLORS[0]; // Blue