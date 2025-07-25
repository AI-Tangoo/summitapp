import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Home, Mail } from "lucide-react";

export default function AccessDenied() {
  const [reason, setReason] = useState<string>("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setReason(params.get('reason') || 'unknown');
  }, []);

  const getErrorMessage = () => {
    switch (reason) {
      case 'auth_error':
        return "There was an authentication error with Replit. Please try logging in again.";
      case 'no_user':
        return "Authentication succeeded but no user profile was created. Please contact support.";
      case 'login_error':
        return "Session creation failed. Please try logging in again.";
      case 'not_invited':
        return "You must be invited by an administrator to access this system.";
      default:
        return "You don't have permission to access this application.";
    }
  };

  const getActionSteps = () => {
    switch (reason) {
      case 'auth_error':
      case 'no_user':
      case 'login_error':
        return [
          "Try logging in again",
          "Clear your browser cache and cookies",
          "Contact support if the issue persists"
        ];
      case 'not_invited':
      default:
        return [
          "Contact an administrator to request access",
          "Check if you have a valid invitation link",
          "Ensure you're using the correct email address"
        ];
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-8 text-center">
        <div className="mb-6">
          <AlertTriangle className="mx-auto h-16 w-16 text-blue-600 mb-4" />
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Access Denied</h1>
          <p className="text-gray-600">
            {getErrorMessage()}
          </p>
        </div>

        <div className="mb-6 text-left">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">What you can do:</h3>
          <ul className="space-y-2">
            {getActionSteps().map((step, index) => (
              <li key={index} className="flex items-start text-sm text-gray-600">
                <span className="inline-block w-2 h-2 bg-blue-600 rounded-full mt-2 mr-3 flex-shrink-0" />
                {step}
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-3">
          <Button 
            onClick={() => window.location.href = '/api/login'} 
            className="w-full bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-700 hover:via-indigo-700 hover:to-blue-800 text-white shadow-lg hover:shadow-xl transition-all duration-300"
          >
            <Home className="w-4 h-4 mr-2" />
            Try Login Again
          </Button>
          
          <Button 
            variant="outline" 
            onClick={() => window.location.href = 'mailto:support@tangoomedia.com?subject=Access Request - Summit Dashboard'}
            className="w-full"
          >
            <Mail className="w-4 h-4 mr-2" />
            Contact Support
          </Button>
        </div>

        {reason && (
          <div className="mt-6 p-3 bg-gray-50 rounded text-xs text-gray-500">
            Error Code: {reason}
          </div>
        )}
      </div>
    </div>
  );
}