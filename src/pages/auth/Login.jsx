import { useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import Alert from '../../components/common/Alert';
import Card from '../../components/common/Card';

const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, isLoading: authLoading } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const validateForm = () => {
    if (!email.trim()) {
      setError('Email is required');
      return false;
    }
    if (!password) {
      setError('Password is required');
      return false;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return false;
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!validateForm()) return;

    setIsSubmitting(true);

    try {
      const result = await login(email.trim().toLowerCase(), password);

      if (result.success) {
        const destination = location.state?.from;
        const safeDestination =
          destination &&
          typeof destination.pathname === 'string' &&
          destination.pathname.startsWith('/') &&
          !destination.pathname.startsWith('//')
            ? {
                pathname: destination.pathname,
                search: destination.search ?? '',
                hash: destination.hash ?? '',
              }
            : '/dashboard';
        navigate(safeDestination, { replace: true });
      } else {
        setError(result.error ?? 'Login failed');
      }
    } catch (err) {
      setError(err.message ?? 'Login failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const disabled = isSubmitting || authLoading;

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-base">
      <Card className="w-full max-w-md glass-surface border border-rain-mist/30 p-8">
        <header className="text-center mb-8">
          <h1 className="text-2xl font-semibold text-fog-silver">Sign In</h1>
          <p className="mt-2 text-cloud-grey">Enter your credentials to access Echo Safety</p>
        </header>

        {error && (
          <Alert type="error" className="mb-6" title="Login Failed">
            {error}
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <Input
            label="Email"
            type="email"
            name="email"
            id="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            disabled={disabled}
            autoComplete="email"
            aria-required="true"
          />

          <Input
            label="Password"
            type="password"
            name="password"
            id="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            disabled={disabled}
            autoComplete="current-password"
            aria-required="true"
            minLength={6}
          />

          <Button
            type="submit"
            variant="primary"
            disabled={disabled}
            className="w-full py-3"
          >
            {isSubmitting ? 'Signing in...' : 'Sign In'}
          </Button>
        </form>

        <p className="mt-6 text-center text-cloud-grey text-sm">
          Don&apos;t have an account?{' '}
          <Link to="/register" className="text-rain-mist hover:underline font-medium">
            Sign Up
          </Link>
        </p>
      </Card>
    </div>
  );
};

export default Login;