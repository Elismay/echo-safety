import { Fragment } from 'react';
import Button from './Button';
import { useTranslation } from 'react-i18next';

const Pagination = ({
  currentPage,
  totalPages,
  onPageChange,
  className = '',
  'aria-label': ariaLabel,
  ...props
}) => {
  const { t } = useTranslation('common');
  if (totalPages <= 1) return null;

  const getVisiblePages = () => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    const pages = new Set();
    const maxButtons = 5;

    pages.add(1);
    pages.add(totalPages);
    pages.add(currentPage);

    let left = currentPage - 1;
    let right = currentPage + 1;

    while (pages.size < maxButtons && (left >= 2 || right <= totalPages - 1)) {
      if (left >= 2 && pages.size < maxButtons) {
        pages.add(left);
        left--;
      }
      if (right <= totalPages - 1 && pages.size < maxButtons) {
        pages.add(right);
        right++;
      }
    }

    return Array.from(pages).sort((a, b) => a - b);
  };

  const visiblePages = getVisiblePages();

  const handlePageClick = (page) => {
    if (page >= 1 && page <= totalPages && page !== currentPage) {
      onPageChange?.(page);
    }
  };

  const renderPageButton = (page) => (
    <Button
      key={page}
      variant={page === currentPage ? 'primary' : 'ghost'}
      onClick={() => handlePageClick(page)}
      aria-label={t('actions.page', { page })}
      aria-current={page === currentPage ? 'page' : undefined}
      title={t('actions.page', { page })}
    >
      {page}
    </Button>
  );

  const renderEllipsis = () => (
    <span key="ellipsis" className="px-2 text-cloud-grey" aria-hidden="true">
      …
    </span>
  );

  return (
    <nav
      aria-label={ariaLabel ?? t('actions.pagination')}
      className={`flex items-center justify-center gap-1 ${className}`.trim()}
      {...props}
    >
      <Button
        variant="ghost"
        onClick={() => handlePageClick(currentPage - 1)}
        disabled={currentPage === 1}
        aria-label={t('actions.previousPage')}
        title={t('actions.previousPage')}
      >
        <svg
          className="w-4 h-4"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M15 19l-7-7 7-7"
          />
        </svg>
      </Button>

      {visiblePages.map((page, index) => {
        const prevPage = visiblePages[index - 1];
        const needsEllipsis = prevPage && page - prevPage > 1;

        return (
          <Fragment key={page}>
            {needsEllipsis && renderEllipsis()}
            {renderPageButton(page)}
          </Fragment>
        );
      })}

      <Button
        variant="ghost"
        onClick={() => handlePageClick(currentPage + 1)}
        disabled={currentPage === totalPages}
        aria-label={t('actions.nextPage')}
        title={t('actions.nextPage')}
      >
        <svg
          className="w-4 h-4"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M9 5l7 7-7 7"
          />
        </svg>
      </Button>
    </nav>
  );
};

export default Pagination;