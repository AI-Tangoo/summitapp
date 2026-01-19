import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CalendarDays, Users, MessageCircle, Shield, Star, Clock } from "lucide-react";
import levelUpLogo from "@/assets/levelup-logo.jpg";

export default function Landing() {
  // This is the landing page for non-authenticated, non-summit users
  // Summit viewers go through the Home page route instead
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-gray-900 dark:to-gray-800">
      {/* Hero Section */}
      <div className="relative overflow-hidden">
        <div className="container mx-auto px-4 py-20">
          <div className="text-center max-w-4xl mx-auto">
            <div className="mb-6 flex justify-center">
              <img 
                src={levelUpLogo} 
                alt="LevelUp Summit 2026" 
                className="h-20 md:h-28 w-auto object-contain"
              />
            </div>
            <p className="text-xl text-gray-600 dark:text-gray-300 mb-8 max-w-2xl mx-auto">
              A collaborative platform for managing event agendas, speaker coordination, and team workflows. 
              Join us to streamline your summit experience.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button 
                size="lg" 
                onClick={() => window.location.href = '/api/login'}
                className="bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-700 hover:via-indigo-700 hover:to-blue-800 text-white px-8 py-3 shadow-lg hover:shadow-xl transition-all duration-300"
              >
                <Shield className="mr-2 h-5 w-5" />
                Sign In to Continue
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="py-20 bg-white dark:bg-gray-900">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">
              Platform Features
            </h2>
            <p className="text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
              Everything you need for successful event management and collaboration
            </p>
          </div>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            <Card className="border-0 shadow-lg hover:shadow-xl transition-shadow">
              <CardHeader>
                <CalendarDays className="h-12 w-12 text-blue-600 mb-4" />
                <CardTitle>Interactive Agenda</CardTitle>
                <CardDescription>
                  Drag-and-drop agenda management with real-time collaboration and time editing
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="border-0 shadow-lg hover:shadow-xl transition-shadow">
              <CardHeader>
                <Users className="h-12 w-12 text-blue-600 mb-4" />
                <CardTitle>Speaker Management</CardTitle>
                <CardDescription>
                  Comprehensive speaker profiles with analysis tools and comparison features
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="border-0 shadow-lg hover:shadow-xl transition-shadow">
              <CardHeader>
                <MessageCircle className="h-12 w-12 text-green-600 mb-4" />
                <CardTitle>Proposal System</CardTitle>
                <CardDescription>
                  Submit and review agenda changes with approval workflows and notifications
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="border-0 shadow-lg hover:shadow-xl transition-shadow">
              <CardHeader>
                <Shield className="h-12 w-12 text-purple-600 mb-4" />
                <CardTitle>Role-Based Access</CardTitle>
                <CardDescription>
                  Secure user management with five distinct roles and permission levels
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="border-0 shadow-lg hover:shadow-xl transition-shadow">
              <CardHeader>
                <Star className="h-12 w-12 text-yellow-600 mb-4" />
                <CardTitle>Professional Export</CardTitle>
                <CardDescription>
                  Generate beautiful PDF exports of agendas and schedules for distribution
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="border-0 shadow-lg hover:shadow-xl transition-shadow">
              <CardHeader>
                <Clock className="h-12 w-12 text-red-600 mb-4" />
                <CardTitle>Real-Time Updates</CardTitle>
                <CardDescription>
                  Live notifications and instant updates across all connected users
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div className="py-20 bg-gradient-to-r from-orange-600 to-blue-600">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold text-white mb-4">
            Ready to Get Started?
          </h2>
          <p className="text-orange-100 mb-8 max-w-2xl mx-auto">
            Join the LevelUp Summit 2026 and experience seamless event management 
            with our collaborative platform.
          </p>
          <Button 
            size="lg" 
            variant="secondary"
            onClick={() => window.location.href = '/api/login'}
            className="bg-white text-orange-600 hover:bg-gray-100 px-8 py-3"
          >
            Sign In Now
          </Button>
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-12">
        <div className="container mx-auto px-4 text-center">
          <h3 className="text-2xl font-bold mb-4">LevelUp Summit 2026</h3>
          <p className="text-gray-400 mb-4">
            Collaborative Event Management Platform
          </p>
          <p className="text-sm text-gray-500">
            Built for seamless collaboration and professional event coordination
          </p>
        </div>
      </footer>
    </div>
  );
}