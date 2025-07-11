import { Link, useLocation } from "wouter";

export default function Header() {
  const [location] = useLocation();

  const navItems = [
    { path: "/", label: "Home" },
    { path: "/agenda", label: "Agenda Planner" },
    { path: "/speakers", label: "Speakers" },
  ];

  return (
    <header className="bg-white shadow-md sticky top-0 z-50">
      <div className="container mx-auto px-6 py-4">
        <div className="flex justify-between items-center">
          <Link href="/">
            <div className="flex items-center space-x-4 cursor-pointer">
              <svg className="h-8 w-8 text-tangoo-primary" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-1-13h2v6h-2zm0 8h2v2h-2z"/>
              </svg>
              <h1 className="text-xl font-bold text-tangoo-secondary">Tangoo Sync Summit 2025</h1>
            </div>
          </Link>
          <nav className="flex space-x-1">
            {navItems.map((item) => (
              <Link key={item.path} href={item.path}>
                <button
                  className={`nav-item px-4 py-2 rounded-lg font-medium transition-all duration-200 ${
                    location === item.path ? "active" : ""
                  }`}
                >
                  {item.label}
                </button>
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </header>
  );
}
