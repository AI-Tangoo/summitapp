import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { useScrollDirection } from "@/hooks/useScrollDirection";
import { useMobile } from "@/hooks/useMobile";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Shield, LogOut } from "lucide-react";

export default function Header() {
  const [location] = useLocation();
  const { user, isAuthenticated, canManageUsers, canApproveProposals } = useAuth();
  const { isVisible } = useScrollDirection();
  const { isMobile } = useMobile();

  const navItems = [
    { path: "/", label: "Home", requireAuth: true },
    { path: "/agenda", label: "Agenda Planner", requireAuth: true },
    { path: "/speakers", label: "Speakers", requireAuth: true, requireRole: 'contributor' },
    { path: "/notifications", label: "Notifications", requireAuth: true, requireRole: 'approver' },
    { path: "/admin", label: "Admin", requireAuth: true, requireRole: 'admin' },
  ];

  const visibleNavItems = navItems.filter(item => {
    if (item.requireAuth && !isAuthenticated) return false;
    if (item.requireRole === 'admin' && !canManageUsers) return false;
    if (item.requireRole === 'approver' && !canApproveProposals) return false;
    if (item.requireRole === 'contributor' && user?.role === 'viewer') return false;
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
                {isMobile ? 'Tangoo Summit' : 'Tangoo Sync Summit 2025'}
              </h1>
            </div>
          </Link>
          
          <div className={`flex items-center ${isMobile ? 'space-x-2' : 'space-x-4'}`}>
            {isAuthenticated ? (
              <>
                {!isMobile ? (
                  <nav className="flex space-x-1">
                    {visibleNavItems.map((item) => (
                      <Link key={item.path} href={item.path}>
                        <button
                          className={`px-4 py-2 rounded-lg font-medium transition-all duration-300 ${
                            location === item.path 
                              ? "bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 text-white shadow-lg" 
                              : "text-gray-700 dark:text-gray-300 hover:bg-gradient-to-r hover:from-blue-50 hover:to-indigo-50 hover:text-blue-700 dark:hover:bg-gray-800"
                          }`}
                        >
                          {item.label}
                          {item.path === '/admin' && (
                            <Shield className="ml-1 h-4 w-4 inline" />
                          )}
                        </button>
                      </Link>
                    ))}
                  </nav>
                ) : null}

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
                    <div className="px-3 py-2">
                      <p className="text-sm font-medium">{user?.firstName} {user?.lastName}</p>
                      <p className="text-xs text-gray-500">{user?.email}</p>
                      <Badge className={`mt-1 text-xs ${getRoleColor(user?.role || '')}`}>
                        {getRoleLabel(user?.role || '')}
                      </Badge>
                    </div>
                    <DropdownMenuSeparator />
                    
                    {/* Mobile navigation menu */}
                    {isMobile && (
                      <>
                        {visibleNavItems.map((item) => (
                          <DropdownMenuItem key={item.path} asChild>
                            <Link href={item.path}>
                              <div className={`flex items-center gap-2 cursor-pointer w-full ${
                                location === item.path ? 'font-semibold text-blue-700' : ''
                              }`}>
                                {item.path === '/admin' && <Shield className="h-4 w-4" />}
                                {item.label}
                              </div>
                            </Link>
                          </DropdownMenuItem>
                        ))}
                        <DropdownMenuSeparator />
                      </>
                    )}
                    
                    <DropdownMenuItem asChild>
                      <a
                        href="/api/logout"
                        className="flex items-center gap-2 cursor-pointer"
                      >
                        <LogOut className="h-4 w-4" />
                        Log out
                      </a>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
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