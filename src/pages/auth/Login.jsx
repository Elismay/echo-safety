import { useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import Alert from '../../components/common/Alert';
import Card from '../../components/common/Card';
import Logo from '../../components/common/Logo';
import { useTranslation } from 'react-i18next';

const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, isLoading: authLoading } = useAuth();
  const { t } = useTranslation('common');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const validateForm = () => {
    if (!email.trim()) {
      setError(t('auth.emailRequired'));
      return false;
    }
    if (!password) {
      setError(t('auth.passwordRequired'));
      return false;
    }
    if (password.length < 6) {
      setError(t('auth.passwordLength'));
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
        if (result.user?.role === 'operations_manager') {
          navigate('/admin/reports', { replace: true });
          return;
        }
        if (result.user?.role === 'admin') {
          navigate('/admin', { replace: true });
          return;
        }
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
        if (typeof result.error === 'string' && result.error.startsWith('ACCOUNT_BLOCKED|')) {
          const [, reason, until] = result.error.split('|');
          setError(t('auth.accountBlockedDetails', {
            reason: reason || t('auth.accountBlockedNoReason'),
            until: until ? new Date(until).toLocaleString() : t('auth.accountBlockedNoExpiration'),
          }));
        } else {
          setError(result.error ?? t('auth.loginFailed'));
        }
      }
    } catch (err) {
      setError(err.message ?? t('auth.loginFailed'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const disabled = isSubmitting || authLoading;

  return (
    <div className="auth-page scroll-area">
      <Card className="auth-card w-full max-w-md glass-surface border border-rain-mist/30 p-6 sm:p-8">
        <div className="auth-brand" dir="ltr">
          <Logo compact className="auth-brand-logo" />
          <span>Echo Safety</span>
        </div>

        <header className="text-center mb-6">
          <h1 className="text-2xl font-semibold text-fog-silver">{t('auth.signIn')}</h1>
        </header>

        {error && (
          <Alert type="error" className="mb-6" title={t('auth.loginFailed')}>
            {error}
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <Input
            label={t('auth.email')}
            type="email"
            name="email"
            id="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t('auth.emailPlaceholder')}
            disabled={disabled}
            autoComplete="email"
            aria-required="true"
          />

          <Input
            label={t('auth.password')}
            type="password"
            showPasswordToggle={false}
            name="password"
            id="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t('auth.passwordPlaceholder')}
            disabled={disabled}
            autoComplete="current-password"
            aria-required="true"
            minLength={6}
          />

          <Button
            type="submit"
            variant="primary"
            disabled={disabled}
            className="auth-submit w-full py-3"
          >
            {isSubmitting ? t('auth.signingIn') : t('auth.signIn')}
          </Button>
        </form>

        <p className="mt-6 text-center text-cloud-grey text-sm">
          {t('auth.noAccount')}{' '}
          <Link to="/register" className="text-rain-mist hover:underline font-medium">
            {t('auth.signUp')}
          </Link>
        </p>
      </Card>
    </div>
  );
};

export default Login;