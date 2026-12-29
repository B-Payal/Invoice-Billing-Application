import type { PaginationMeta } from "../../types";
import { Button } from "./Button";

interface PaginationProps {
  meta: PaginationMeta;
  onPageChange: (page: number) => void;
}

export function Pagination({ meta, onPageChange }: PaginationProps) {
  if (meta.totalPages <= 1 && meta.total <= meta.limit) {
    return null;
  }

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-emerald-200 bg-white px-4 py-3 text-sm text-emerald-700 sm:flex-row">
      <p>
        Page <span className="font-medium text-emerald-950">{meta.page}</span> of{" "}
        <span className="font-medium text-emerald-950">{meta.totalPages}</span>{" "}
        ({meta.total} total)
      </p>
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={meta.page <= 1}
          onClick={() => onPageChange(meta.page - 1)}
        >
          Previous
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={meta.page >= meta.totalPages}
          onClick={() => onPageChange(meta.page + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
