import { useEffect, useState } from "react";

export interface PillItem {
  id: string;
  label: string;
  accessibleLabel?: string;
}

interface Props {
  label: string;
  items: readonly PillItem[];
  active: string | null;
  onSelect: (id: string) => void;
  previousLabel: string;
  nextLabel: string;
  pageLabel: string;
}

const DESKTOP_QUERY = "(min-width: 1024px)";

function usePageSize() {
  const [desktop, setDesktop] = useState(() => window.matchMedia?.(DESKTOP_QUERY).matches ?? false);
  useEffect(() => {
    const query = window.matchMedia?.(DESKTOP_QUERY);
    if (!query) return;
    const sync = () => setDesktop(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);
  return desktop ? 6 : 4;
}

export function PagedPills({ label, items, active, onSelect, previousLabel, nextLabel, pageLabel }: Props) {
  const pageSize = usePageSize();
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const activeIndex = items.findIndex(item => item.id === active);
  const [page, setPage] = useState(0);
  const current = Math.min(page, pageCount - 1);

  // Follow selections from another control (examples, input type, file upload).
  // Paging itself must not change the active selection or editor content.
  useEffect(() => {
    if (activeIndex >= 0) setPage(Math.floor(activeIndex / pageSize));
  }, [activeIndex, pageSize]);
  return (
    <div className="pg-pager" role="group" aria-label={label}>
      <div className="pg-pager-head">
        <span className="pg-pager-label">{label}</span>
        <div className="pg-pagination">
          <button type="button" aria-label={previousLabel + " · " + label} disabled={current === 0}
            onClick={() => setPage(current - 1)}>‹</button>
          <span aria-live="polite" aria-label={pageLabel + " " + (current + 1) + "/" + pageCount}>{current + 1}/{pageCount}</span>
          <button type="button" aria-label={nextLabel + " · " + label} disabled={current + 1 === pageCount}
            onClick={() => setPage(current + 1)}>›</button>
        </div>
      </div>
      <div className="pg-pill-grid">
        {items.slice(current * pageSize, (current + 1) * pageSize).map(item => (
          <button key={item.id} type="button" className="pg-pill" aria-label={item.accessibleLabel ?? item.label}
            title={item.accessibleLabel ?? item.label} aria-pressed={active === item.id} onClick={() => onSelect(item.id)}>
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
