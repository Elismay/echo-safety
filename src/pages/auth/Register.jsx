  import { useState } from 'react';
  import { useNavigate } from 'react-router-dom';
  import { useAuth } from '../../hooks/useAuth';
  import Input from '../../components/common/Input';
  import Button from '../../components/common/Button';
  import Alert from '../../components/common/Alert';
  import Card from '../../components/common/Card';
  import { useTranslation } from 'react-i18next';

  const Register = () => {
    const navigate = useNavigate();
    const { register, isLoading: authLoading } = useAuth();
    const { t } = useTranslation('common');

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
        setError(t('auth.nameRequired'));
        return false;
      }
      if (!formData.email.trim()) {
        setError(t('auth.emailRequired'));
        return false;
      }
      if (!formData.password) {
        setError(t('auth.passwordRequired'));
        return false;
      }
      if (formData.password.length < 6) {
        setError(t('auth.passwordLength'));
        return false;
      }
      if (formData.password !== formData.confirmPassword) {
        setError(t('auth.passwordsMismatch'));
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
          setError(result.error ?? t('auth.registrationFailed'));
        }
      } catch (err) {
        setError(err.message ?? t('auth.registrationFailed'));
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
      <div className="auth-page scroll-area">
        <Card className="auth-card register-card w-full max-w-sm glass-surface border border-rain-mist/30 p-5 sm:p-6">
          <header className="text-center mb-5">
            <h1 className="text-xl font-semibold text-fog-silver">{t('auth.createAccount')}</h1>
            <p className="mt-1 text-sm text-cloud-grey">{t('auth.registerSubtitle')}</p>
          </header>

          {error && (
            <Alert type="error" className="mb-4" title={t('auth.registrationFailed')}>
              {error}
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <Input
              label={t('auth.fullName')}
              type="text"
              name="name"
              id="name"
              value={formData.name}
              onChange={(e) => handleChange('name', e.target.value)}
              placeholder={t('auth.namePlaceholder')}
              disabled={disabled}
              autoComplete="name"
              aria-required="true"
              maxLength={100}
            />

            <Input
              label={t('auth.email')}
              type="email"
              name="email"
              id="email"
              value={formData.email}
              onChange={(e) => handleChange('email', e.target.value)}
              placeholder={t('auth.emailPlaceholder')}
              disabled={disabled}
              autoComplete="email"
              aria-required="true"
            />

            <Input
              label={t('auth.password')}
              type="password"
              name="password"
              id="password"
              value={formData.password}
              onChange={(e) => handleChange('password', e.target.value)}
              placeholder={t('auth.passwordMinLength')}
              disabled={disabled}
              autoComplete="new-password"
              aria-required="true"
              minLength={6}
            />

            <Input
              label={t('auth.confirmPassword')}
              type="password"
              name="confirmPassword"
              id="confirmPassword"
              value={formData.confirmPassword}
              onChange={(e) => handleChange('confirmPassword', e.target.value)}
              placeholder={t('auth.confirmPasswordPlaceholder')}
              disabled={disabled}
              autoComplete="new-password"
              aria-required="true"
            />

            <Button
              type="submit"
              variant="primary"
              disabled={disabled}
              className="auth-submit w-full py-2"
            >
              {isSubmitting ? t('auth.creatingAccount') : t('auth.createAccount')}
            </Button>
          </form>

          <p className="mt-4 text-center text-cloud-grey text-sm">
            {t('auth.haveAccount')}{' '}
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="text-rain-mist hover:underline font-medium"
            >
              {t('auth.signIn')}
            </button>
          </p>
        </Card>
      </div>
    );
  };

  export default Register;