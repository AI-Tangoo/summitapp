import GoogleSignInButton from "./GoogleSignInButton";

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-white flex items-center justify-center p-4">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Tangoo Sync Summit
          </h1>
          <p className="text-gray-600">
            Welcome to the Tangoo Sync Summit dashboard. Please sign in with your Tangoo Media Google account to access the platform.
          </p>
        </div>
        
        <div className="bg-white p-8 rounded-lg shadow-lg">
          <h2 className="text-xl font-semibold text-gray-900 mb-6 text-center">
            Sign In
          </h2>
          
          <div className="space-y-4">
            <GoogleSignInButton />
            
            <div className="text-center text-sm text-gray-500">
              <p>Only @tangoomedia.com email addresses are authorized</p>
            </div>

            <div className="text-center text-sm text-orange-600 bg-orange-50 p-3 rounded-lg">
              <p className="font-medium">Configuration Required</p>
              <p>Google OAuth credentials need to be configured by your administrator.</p>
            </div>
          </div>
        </div>
        
        <div className="text-center text-sm text-gray-500">
          <p>
            Need help? Contact your system administrator.
          </p>
        </div>
      </div>
    </div>
  );
}