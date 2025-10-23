import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';

// NOTE: This assumes you have shadcn/ui components
// If not, replace with <input> and <button>
// import { Button } from './ui/button'; 
// import { Input } from './ui/input';

export function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { login } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await login({ email, password });
      // Login successful, the AuthContext will handle the state change
    } catch (err) {
      setError('Invalid email or password');
      console.error(err);
    }
  };

  return (
    <div style={{ padding: '20px', maxWidth: '300px', margin: 'auto' }}>
      <form onSubmit={handleSubmit}>
        <h2>Login</h2>
        {error && <p style={{ color: 'red' }}>{error}</p>}
        <div style={{ marginBottom: '10px' }}>
          <label>Email</label>
          <input // <-- Replace with <Input> if shadcn is set up
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            style={{ width: '100%', padding: '8px' }}
          />
        </div>
        <div style={{ marginBottom: '10px' }}>
          <label>Password</label>
          <input // <-- Replace with <Input> if shadcn is set up
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            style={{ width: '100%', padding: '8px' }}
          />
        </div>
        <button type="submit" style={{ padding: '10px' }}> {/* <-- Replace with <Button> */}
          Login
        </button>
      </form>
    </div>
  );
}