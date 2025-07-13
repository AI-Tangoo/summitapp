import { AlertTriangle, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function AccessDenied() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center p-4">
      <Card className="max-w-md w-full">
        <CardHeader className="text-center">
          <div className="mx-auto w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
            <AlertTriangle className="w-8 h-8 text-red-600" />
          </div>
          <CardTitle className="text-xl font-semibold text-gray-900">
            Access Denied
          </CardTitle>
        </CardHeader>
        <CardContent className="text-center space-y-4">
          <p className="text-gray-600">
            You don't have access to this application. Only invited users can join the Tangoo Sync Summit 2025 platform.
          </p>
          
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <p className="text-sm text-blue-800 font-medium mb-2">
              Need Access?
            </p>
            <p className="text-sm text-blue-700">
              Contact the application owner to request an invitation to join this platform.
            </p>
          </div>
          
          <Button
            variant="outline"
            onClick={() => {
              const subject = encodeURIComponent("Access Request - Tangoo Sync Summit 2025");
              const body = encodeURIComponent("Hi, I would like to request access to the Tangoo Sync Summit 2025 platform. Please let me know what information you need from me.");
              const mailtoLink = `mailto:contact@tangoome.org?subject=${subject}&body=${body}`;
              window.open(mailtoLink, '_blank');
            }}
            className="w-full"
          >
            <Mail className="w-4 h-4 mr-2" />
            Contact Application Owner
          </Button>
          
          <div className="pt-4 border-t">
            <p className="text-xs text-gray-500">
              Tangoo Sync Summit 2025 - Event Management Platform
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}