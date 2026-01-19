import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { useScrollDirection } from "@/hooks/useScrollDirection";
import { useMobile } from "@/hooks/useMobile";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Shield, LogOut, Home, Calendar, Users, Bell, Settings, Star } from "lucide-react";

export default function Header() {
  const [location] = useLocation();
  const { user, isAuthenticated, canManageUsers, canApproveProposals, isSummitViewer } = useAuth();
  const { isVisible } = useScrollDirection();
  const { isMobile } = useMobile();

  // Summit viewers only see Home and Agenda tabs
  const summitViewerNavItems = [
    { path: "/", label: "Home", icon: Home },
    { path: "/agenda", label: "Agenda", icon: Calendar },
  ];

  const fullNavItems = [
    { path: "/", label: "Home", icon: Home, requireAuth: true },
    { path: "/agenda", label: "Agenda", icon: Calendar, requireAuth: true },
    { path: "/speakers", label: "Speakers", icon: Users, requireAuth: true, requireRole: 'contributor' },
    { path: "/notifications", label: "Notifications", icon: Bell, requireAuth: true, requireRole: 'approver' },
    { path: "/admin", label: "Admin", icon: Shield, requireAuth: true, requireRole: 'admin' },
    { path: "/admin/ratings", label: "Session Feedforward", icon: Star, requireAuth: true, requireRole: 'admin' },
  ];

  // Use simplified nav for summit viewers, full nav for authenticated users
  const navItems = isSummitViewer && !isAuthenticated ? summitViewerNavItems : fullNavItems;

  const visibleNavItems = navItems.filter(item => {
    // Summit viewer items don't have requireAuth, so they pass through
    if ('requireAuth' in item && item.requireAuth && !isAuthenticated) return false;
    if ('requireRole' in item && item.requireRole === 'admin' && !canManageUsers) return false;
    if ('requireRole' in item && item.requireRole === 'approver' && !canApproveProposals) return false;
    if ('requireRole' in item && item.requireRole === 'contributor' && user?.role === 'viewer') return false;
    return true;
  });

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'super_admin': return 'bg-red-600';
      case 'admin': return 'bg-blue-600';
      case 'approver': return 'bg-green-600';

      case 'commenter': return 'bg-yellow-600';
      case 'viewer': return 'bg-gray-600';
      default: return 'bg-gray-600';
    }
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'super_admin': return 'Super Admin';
      case 'admin': return 'Admin';
      case 'approver': return 'Approver';

      case 'commenter': return 'Commenter';
      case 'viewer': return 'Viewer';
      default: return role;
    }
  };

  return (
    <header 
      className={`bg-white dark:bg-gray-900 shadow-md fixed top-0 left-0 right-0 z-50 transition-transform duration-300 ease-in-out ${
        isVisible ? 'translate-y-0' : '-translate-y-full'
      }`}
      style={{ boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}
    >
      <div className={`container mx-auto ${isMobile ? 'px-4 py-3' : 'px-6 py-4'}`}>
        <div className="flex justify-between items-center">
          <Link href="/">
            <div className="flex items-center space-x-3 cursor-pointer">
              <div className={`${isMobile ? 'h-7 w-7' : 'h-8 w-8'} bg-gradient-to-br from-blue-600 to-indigo-700 rounded-lg flex items-center justify-center`}>
                <svg className={`${isMobile ? 'h-4 w-4' : 'h-5 w-5'} text-white`} viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-1-13h2v6h-2zm0 8h2v2h-2z"/>
                </svg>
              </div>
              <h1 className={`${isMobile ? 'text-lg' : 'text-xl'} font-bold text-gray-900 dark:text-white`}>
                {isMobile ? 'Tangoo Summit' : 'LevelUp Summit 2026'}
              </h1>
            </div>
          </Link>
          
          <div className={`flex items-center ${isMobile ? 'space-x-2' : 'space-x-4'}`}>
            {(isAuthenticated || isSummitViewer) ? (
              <>
                {!isMobile ? (
                  <nav className="flex space-x-1">
                    {visibleNavItems.map((item) => {
                      const IconComponent = item.icon;
                      return (
                        <Link key={item.path} href={item.path}>
                          <button
                            className={`px-4 py-2 rounded-lg font-medium transition-all duration-300 flex items-center space-x-2 ${
                              location === item.path 
                                ? "bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 text-white shadow-lg" 
                                : "text-gray-700 dark:text-gray-300 hover:bg-gradient-to-r hover:from-blue-50 hover:to-indigo-50 hover:text-blue-700 dark:hover:bg-gray-800"
                            }`}
                          >
                            <IconComponent className="h-4 w-4" />
                            <span>{item.label}</span>
                          </button>
                        </Link>
                      );
                    })}
                  </nav>
                ) : null}

                {/* Only show user menu dropdown for authenticated users, not summit viewers */}
                {isAuthenticated ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" className={`relative ${isMobile ? 'h-10 w-auto px-3' : 'h-10 w-10'} rounded-full ${isMobile ? 'bg-gradient-to-r from-blue-50 to-indigo-50 hover:from-blue-100 hover:to-indigo-100 border border-blue-200' : ''}`}>
                        {isMobile ? (
                          <div className="flex items-center gap-2">
                            <div className="flex flex-col space-y-0.5">
                              <div className="w-3 h-0.5 bg-blue-600 rounded"></div>
                              <div className="w-3 h-0.5 bg-blue-600 rounded"></div>
                              <div className="w-3 h-0.5 bg-blue-600 rounded"></div>
                            </div>
                            <Avatar className="h-6 w-6">
                              <AvatarImage src={user?.profileImageUrl} alt={user?.firstName} />
                              <AvatarFallback className="text-xs">
                                {user?.firstName?.[0]}{user?.lastName?.[0]}
                              </AvatarFallback>
                            </Avatar>
                          </div>
                        ) : (
                          <Avatar className="h-10 w-10">
                            <AvatarImage src={user?.profileImageUrl} alt={user?.firstName} />
                            <AvatarFallback>
                              {user?.firstName?.[0]}{user?.lastName?.[0]}
                            </AvatarFallback>
                          </Avatar>
                        )}
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className={`${isMobile ? 'w-64' : 'w-56'}`} align="end">
                      {/* Mobile navigation menu - Show first */}
                      {isMobile && (
                        <>
                          <div className="px-3 py-2 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-t-lg">
                            <p className="text-xs font-medium text-blue-700 uppercase tracking-wide">Navigation</p>
                          </div>
                          {visibleNavItems.map((item) => {
                            const IconComponent = item.icon;
                            return (
                              <DropdownMenuItem key={item.path} asChild>
                                <Link href={item.path}>
                                  <div className={`flex items-center gap-3 cursor-pointer w-full py-2 px-2 rounded-lg transition-all duration-200 ${
                                    location === item.path 
                                      ? 'bg-gradient-to-r from-blue-100 to-indigo-100 font-semibold text-blue-700 border border-blue-200' 
                                      : 'hover:bg-gradient-to-r hover:from-blue-50 hover:to-indigo-50 text-gray-700'
                                  }`}>
                                    <div className={`p-1.5 rounded-lg ${
                                      location === item.path 
                                        ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white' 
                                        : 'bg-gray-100 text-gray-600'
                                    }`}>
                                      <IconComponent className="h-4 w-4" />
                                    </div>
                                    <span className="flex-1">{item.label}</span>
                                    {location === item.path && (
                                      <div className="w-2 h-2 bg-blue-600 rounded-full"></div>
                                    )}
                                  </div>
                                </Link>
                              </DropdownMenuItem>
                            );
                          })}
                          <DropdownMenuSeparator className="my-2" />
                        </>
                      )}
                      
                      {/* User information section */}
                      <div className={`px-3 py-3 ${isMobile ? 'bg-gradient-to-r from-slate-50 to-gray-50' : ''} rounded-lg`}>
                        {isMobile && (
                          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">Account</p>
                        )}
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8">
                            <AvatarImage src={user?.profileImageUrl} alt={user?.firstName} />
                            <AvatarFallback className="text-xs bg-gradient-to-r from-blue-600 to-indigo-600 text-white">
                              {user?.firstName?.[0]}{user?.lastName?.[0]}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{user?.firstName} {user?.lastName}</p>
                            <p className="text-xs text-gray-500 truncate">{user?.email}</p>
                          </div>
                        </div>
                        <Badge className={`mt-2 text-xs ${getRoleColor(user?.role || '')} shadow-sm`}>
                          {getRoleLabel(user?.role || '')}
                        </Badge>
                      </div>
                      <DropdownMenuSeparator />
                      
                      <DropdownMenuItem asChild>
                        <a
                          href="/api/logout"
                          className="flex items-center gap-3 cursor-pointer py-2 px-2 rounded-lg hover:bg-red-50 hover:text-red-700 transition-all duration-200"
                        >
                          <div className="p-1.5 rounded-lg bg-red-100 text-red-600">
                            <LogOut className="h-4 w-4" />
                          </div>
                          <span>Log out</span>
                        </a>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : isSummitViewer && isMobile ? (
                  /* Mobile menu for summit viewers - just navigation, no user account */
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" className="h-10 w-auto px-3 rounded-full bg-gradient-to-r from-blue-50 to-indigo-50 hover:from-blue-100 hover:to-indigo-100 border border-blue-200">
                        <div className="flex flex-col space-y-0.5">
                          <div className="w-4 h-0.5 bg-blue-600 rounded"></div>
                          <div className="w-4 h-0.5 bg-blue-600 rounded"></div>
                          <div className="w-4 h-0.5 bg-blue-600 rounded"></div>
                        </div>
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="w-48" align="end">
                      {visibleNavItems.map((item) => {
                        const IconComponent = item.icon;
                        return (
                          <DropdownMenuItem key={item.path} asChild>
                            <Link href={item.path}>
                              <div className={`flex items-center gap-3 cursor-pointer w-full py-2 px-2 rounded-lg transition-all duration-200 ${
                                location === item.path 
                                  ? 'bg-gradient-to-r from-blue-100 to-indigo-100 font-semibold text-blue-700' 
                                  : 'hover:bg-blue-50 text-gray-700'
                              }`}>
                                <IconComponent className="h-4 w-4" />
                                <span>{item.label}</span>
                              </div>
                            </Link>
                          </DropdownMenuItem>
                        );
                      })}
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : null}
              </>
            ) : (
              <Button 
                onClick={() => window.location.href = '/api/login'}
                className="bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-700 hover:via-indigo-700 hover:to-blue-800 text-white shadow-lg hover:shadow-xl transition-all duration-300"
              >
                Sign In
              </Button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}