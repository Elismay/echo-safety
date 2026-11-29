import Modal from './Modal';
import Button from './Button';
import { useTranslation } from 'react-i18next';

const ConfirmDialog = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText,
  cancelText,
  variant = 'danger',
  isLoading = false,
  ...props
}) => {
  const { t } = useTranslation('common');
  const handleCancel = () => {
    onClose?.();
  };

  const handleConfirm = () => {
    onConfirm?.();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={isLoading ? undefined : handleCancel}
      title={title}
      showCloseButton={!isLoading}
      {...props}
    >
      <div className="space-y-6">
        <p className="text-cloud-grey">{message}</p>
        <div className="flex justify-end gap-3">
          <Button
            variant="secondary"
            onClick={handleCancel}
            disabled={isLoading}
          >
            {cancelText ?? t('actions.cancel')}
          </Button>
          <Button
            variant={variant}
            onClick={handleConfirm}
            disabled={isLoading}
          >
            {isLoading ? t('actions.loading') : confirmText ?? t('actions.confirm')}
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export default ConfirmDialog;