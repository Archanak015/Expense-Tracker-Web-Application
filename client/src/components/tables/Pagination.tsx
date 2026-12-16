import React from 'react';
import { Button } from '../ui/Button';

interface PaginationProps {
  page: number;
  pages: number;
  total?: number;
  onPageChange: (nextPage: number) => void;
}

export const Pagination: React.FC<PaginationProps> = ({
  page,
  pages,
  total,
  onPageChange,
}) => {
  if (pages <= 1) return null;

  return (
    <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 dark:border-slate-800">
      <span className="text-xs text-slate-500">
        Page {page} of {pages}
        {typeof total === 'number' ? ` (${total} total)` : ''}
      </span>
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="secondary"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          Previous
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={page >= pages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
};
