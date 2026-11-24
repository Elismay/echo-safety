  import { useState } from 'react';
  import { useNavigate } from 'react-router-dom';
  import { useAuth } from '../../hooks/useAuth';
  import Input from '../../components/common/Input';
  import Button from '../../components/common/Button';
  import Alert from '../../components/common/Alert';
  import Card from '../../components/common/Card';

  const Register = () => {
    const navigate = useNavigate();
    const { register, isLoading: authLoading } = useAuth();

    const [formData, setFormData] = useState({
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
    });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState(null);

    const validateForm = () => {
      if (!formData.name.trim()) {
        setError('Name is required');
        return false;
      }
      if (!formData.email.trim()) {
        setError('Email is required');
        return false;
      }
      if (!formData.password) {
        setError('Password is required');
        return false;
      }
      if (formData.password.length < 6) {
        setError('Password must be at least 6 characters');
        return false;
      }
      if (formData.password !== formData.confirmPassword) {
        setError('Passwords do not match');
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
        const result = await register({
          name: formData.name.trim(),
          email: formData.email.trim().toLowerCase(),
          password: formData.password,
        });

        if (result.success) {
          // Registration successful - navigate to login
          navigate('/login', { state: { registered: true } });
        } else {
          setError(result.error ?? 'Registration failed');
        }
      } catch (err) {
        setError(err.message ?? 'Registration failed');
      } finally {
        setIsSubmitting(false);
      }
    };

    const handleChange = (field, value) => {
      setFormData((prev) => ({ ...prev, [field]: value }));
      if (error) {
        setError(null);
      }
    };

    const disabled = isSubmitting || authLoading;

    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-base">
        <Card className="w-full max-w-md glass-surface border border-rain-mist/30 p-8">
          <header className="text-center mb-8">
            <h1 className="text-2xl font-semibold text-fog-silver">Create Account</h1>
            <p className="mt-2 text-cloud-grey">Join Echo Safety to report and track incidents</p>
          </header>

          {error && (
            <Alert type="error" className="mb-6" title="Registration Failed">
              {error}
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <Input
              label="Full Name"
              type="text"
              name="name"
              id="name"
              value={formData.name}
              onChange={(e) => handleChange('name', e.target.value)}
              placeholder="Your full name"
              disabled={disabled}
              autoComplete="name"
              aria-required="true"
              maxLength={100}
            />

            <Input
              label="Email"
              type="email"
              name="email"
              id="email"
              value={formData.email}
              onChange={(e) => handleChange('email', e.target.value)}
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
              value={formData.password}
              onChange={(e) => handleChange('password', e.target.value)}
              placeholder="At least 6 characters"
              disabled={disabled}
              autoComplete="new-password"
              aria-required="true"
              minLength={6}
            />

            <Input
              label="Confirm Password"
              type="password"
              name="confirmPassword"
              id="confirmPassword"
              value={formData.confirmPassword}
              onChange={(e) => handleChange('confirmPassword', e.target.value)}
              placeholder="Confirm your password"
              disabled={disabled}
              autoComplete="new-password"
              aria-required="true"
            />

            <Button
              type="submit"
              variant="primary"
              disabled={disabled}
              className="w-full py-3"
            >
              {isSubmitting ? 'Creating account...' : 'Create Account'}
            </Button>
          </form>

          <p className="mt-6 text-center text-cloud-grey text-sm">
            Already have an account?{' '}
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="text-rain-mist hover:underline font-medium"
            >
             Log In
            </button>
          </p>
        </Card>
      </div>
    );
  };

  export default Register;