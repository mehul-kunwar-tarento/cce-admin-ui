const PAGE_BUTTON =
  'rounded-md border border-gray-300 bg-white px-2.5 py-1 text-gray-700 hover:bg-gray-50 disabled:opacity-40';

interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}

function countPages(total: number, pageSize: number): number {
  if (total === 0) {
    return 1;
  }
  return Math.ceil(total / pageSize);
}

// ‹ Prev  Page 1 of 3  Next ›
export function Pagination({ page, pageSize, total, onPageChange }: PaginationProps) {
  const pageCount = countPages(total, pageSize);
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center justify-end gap-3 text-sm">
      <button
        type="button"
        onClick={() => onPageChange(page - 1)}
        disabled={page <= 1}
        className={PAGE_BUTTON}
      >
        ‹ Prev
      </button>
      <span className="text-gray-600">
        Page {page} of {pageCount}
      </span>
      <button
        type="button"
        onClick={() => onPageChange(page + 1)}
        disabled={page >= pageCount}
        className={PAGE_BUTTON}
      >
        Next ›
      </button>
    </nav>
  );
}
