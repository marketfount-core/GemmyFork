import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { AuthService } from '../api-client'; // Import AuthService directly for registration
import { ApiError } from '../api-client/core/ApiError';
import { Loader2 } from 'lucide-react';

export function LoginForm() {
  const { login } = useAuth();
  const [isRegistering, setIsRegistering] = useState(false); // Toggle between Login/Register
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setIsLoading(true);

    try {
      if (isRegistering) {
        // --- REGISTER FLOW ---
        // Call the backend directly to create the user
        await AuthService.registerUserUsersRegisterPost({
          email,
          password,
        });

        // On success, show message and switch to login view
        setSuccessMsg('Account created successfully! Please log in.');
        setIsRegistering(false);
        // We leave the email/password filled in so they can just click "Login"
      } else {
        // --- LOGIN FLOW ---
        // Use the global auth context to log in and set session
        await login({ email, password });
      }
    } catch (err) {
      console.error('Authentication error:', err);
      let msg = 'An error occurred.';
      if (err instanceof ApiError) {
        msg = (err.body as any)?.detail || msg;
      } else if (err instanceof Error) {
        msg = err.message;
      }
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleMode = () => {
    setIsRegistering(!isRegistering);
    setError(null);
    setSuccessMsg(null);
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-background p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-2xl">
            {isRegistering ? 'Create an Account' : 'Welcome Back'}
          </CardTitle>
          <CardDescription>
            {isRegistering
              ? 'Enter your email below to create your account'
              : 'Enter your email below to login to your account'}
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="grid gap-4">
            {/* Success Message */}
            {successMsg && (
              <div className="p-3 text-sm text-green-700 bg-green-100 border border-green-200 rounded-md">
                {successMsg}
              </div>
            )}

            {/* Error Message */}
            {error && (
              <div className="p-3 text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md">
                {error}
              </div>
            )}

            <div className="grid gap-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="m@example.com"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isLoading}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoading}
              />
            </div>
          </CardContent>
          <CardFooter className="flex flex-col gap-4">
            <Button className="w-full" type="submit" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {isRegistering ? 'Creating account...' : 'Logging in...'}
                </>
              ) : (
                <>{isRegistering ? 'Create Account' : 'Login'}</>
              )}
            </Button>

            <div className="text-sm text-center text-muted-foreground">
              {isRegistering ? (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={toggleMode}
                    className="underline text-primary hover:text-primary/80"
                  >
                    Login
                  </button>
                </>
              ) : (
                <>
                  Don't have an account?{' '}
                  <button
                    type="button"
                    onClick={toggleMode}
                    className="underline text-primary hover:text-primary/80"
                  >
                    Sign up
                  </button>
                </>
              )}
            </div>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}