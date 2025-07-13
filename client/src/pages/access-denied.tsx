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
              const gmailUrl = "https://mail.google.com/mail/?view=cm&fs=1&to=egzon.gajtani@tangoomedia.com&su=Access%20Request%20-%20Tangoo%20Sync%20Summit%202025&body=Hi%2C%20I%20would%20like%20to%20request%20access%20to%20the%20Tangoo%20Sync%20Summit%202025%20platform.%20Please%20let%20me%20know%20what%20information%20you%20need%20from%20me.";
              window.open(gmailUrl, '_blank');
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