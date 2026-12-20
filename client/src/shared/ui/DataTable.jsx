import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { Card } from './index.jsx';

/**
 * Reusable E-Drive table with:
 * - Top-left expandable search icon + input
 * - Clickable column headers (1st click: asc, 2nd click: desc, up/down indicator)
 * - Bottom pagination ("1 out of 5" + prev/next arrows)
 */
export function DataTable({
  rows = [],
  columns = [],
  rowKey = (row) => row.id,
  pageSize = 10,
  searchPlaceholder = 'Search table...',
  emptyMessage = 'No matching records found.',
  renderActions,
  actionsHeader = 'Actions',
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortKey, setSortKey] = useState(null);
  const [sortDir, setSortDir] = useState('asc');
  const [page, setPage] = useState(1);
  const inputRef = useRef(null);

  useEffect(() => {
    if (searchOpen) {
      inputRef.current?.focus();
    }
  }, [searchOpen]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) =>
      columns.some((col) => {
        const val = col.sortValue ? col.sortValue(row) : row[col.key];
        if (val == null) return false;
        return String(val).toLowerCase().includes(q);
      })
    );
  }, [rows, columns, searchTerm]);

  const sortedRows = useMemo(() => {
    if (!sortKey) return filteredRows;
    const col = columns.find((c) => c.key === sortKey);
    if (!col) return filteredRows;

    const copy = [...filteredRows];
    copy.sort((a, b) => {
      const va = col.sortValue ? col.sortValue(a) : a[col.key];
      const vb = col.sortValue ? col.sortValue(b) : b[col.key];

      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;

      let cmp = 0;
      if (typeof va === 'number' && typeof vb === 'number') {
        cmp = va - vb;
      } else {
        cmp = String(va).localeCompare(String(vb), undefined, { numeric: true, sensitivity: 'base' });
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [filteredRows, columns, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sortedRows.slice(start, start + pageSize);
  }, [sortedRows, safePage, pageSize]);

  function handleSort(key) {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
    setPage(1);
  }

  function handleSearchChange(e) {
    setSearchTerm(e.target.value);
    setPage(1);
  }

  function clearSearch() {
    setSearchTerm('');
    setPage(1);
    setSearchOpen(false);
  }

  return (
    <Card className="overflow-hidden p-0 sm:p-0">
      {/* Top-left Animated Expanding Search Pill */}
      <div className="flex items-center justify-between gap-3 border-b border-[#F2E9E5] bg-[#FFFDFC] px-4 py-3">
        <div
          className={`edrive-search-pill relative flex h-10 items-center overflow-hidden rounded-full border ${
            searchOpen || searchTerm
              ? 'w-64 border-[#C81035]/40 bg-white pr-3 shadow-sm ring-2 ring-[#C81035]/10 sm:w-80'
              : 'w-10 border-[#E8DAD4] bg-white hover:border-[#C81035] hover:shadow-sm'
          }`}
        >
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            className={`inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-all duration-200 ${
              searchOpen || searchTerm
                ? 'ml-0.5 text-[#C81035]'
                : 'text-[#666666] hover:scale-110 hover:text-[#C81035]'
            }`}
            aria-label="Toggle table search"
            title="Search table"
          >
            <Search className="h-4 w-4" />
          </button>

          <input
            ref={inputRef}
            type="text"
            value={searchTerm}
            onChange={handleSearchChange}
            placeholder={searchPlaceholder}
            tabIndex={searchOpen || searchTerm ? 0 : -1}
            className={`w-full bg-transparent text-sm text-[#171717] placeholder:text-[#999999] focus:outline-none transition-opacity duration-200 ${
              searchOpen || searchTerm ? 'opacity-100 pl-1 pr-6' : 'pointer-events-none opacity-0 w-0'
            }`}
          />
          {searchTerm && (
            <button
              type="button"
              onClick={clearSearch}
              className="absolute right-2.5 cursor-pointer rounded-full p-0.5 text-[#888888] transition hover:bg-[#FCE6DC] hover:text-[#C81035]"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <span className="text-xs font-medium text-[#666666]">
          {sortedRows.length} {sortedRows.length === 1 ? 'record' : 'records'}
        </span>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-[#F2E9E5] bg-[#FFFDFC] text-xs font-semibold uppercase tracking-wide text-[#666666]">
            <tr>
              {columns.map((col) => {
                const isSortable = col.sortable !== false;
                const isActive = sortKey === col.key;
                return (
                  <th key={col.key} className={`px-4 py-3 ${col.headerClassName || ''}`}>
                    {isSortable ? (
                      <button
                        type="button"
                        onClick={() => handleSort(col.key)}
                        className={`group inline-flex cursor-pointer items-center gap-1.5 font-semibold uppercase transition ${
                          isActive ? 'text-[#C81035]' : 'text-[#666666] hover:text-[#171717]'
                        }`}
                      >
                        <span>{col.label}</span>
                        {isActive ? (
                          sortDir === 'asc' ? (
                            <ArrowUp className="h-3.5 w-3.5 text-[#C81035]" />
                          ) : (
                            <ArrowDown className="h-3.5 w-3.5 text-[#C81035]" />
                          )
                        ) : (
                          <ArrowUpDown className="h-3.5 w-3.5 text-[#BBBBBB] transition group-hover:text-[#666666]" />
                        )}
                      </button>
                    ) : (
                      <span>{col.label}</span>
                    )}
                  </th>
                );
              })}
              {renderActions && <th className="px-4 py-3 text-right">{actionsHeader}</th>}
            </tr>
          </thead>

          <tbody className="divide-y divide-[#F5ECE8]">
            {pagedRows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length + (renderActions ? 1 : 0)}
                  className="px-4 py-10 text-center text-sm text-[#666666]"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              pagedRows.map((row, idx) => (
                <tr
                  key={rowKey(row)}
                  style={{ animationDelay: `${Math.min(idx * 25, 250)}ms` }}
                  className="edrive-row-in transition-colors duration-150 hover:bg-[#FCE6DC]/35"
                >
                  {columns.map((col) => (
                    <td key={col.key} className={`px-4 py-3 ${col.cellClassName || ''}`}>
                      {col.render ? col.render(row) : row[col.key] ?? '—'}
                    </td>
                  ))}
                  {renderActions && (
                    <td className="px-4 py-3 text-right">{renderActions(row)}</td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Bottom Pagination ("1 out of 5" + prev/next arrows) */}
      <div className="flex items-center justify-between border-t border-[#F2E9E5] bg-[#FFFDFC] px-4 py-3 text-xs font-medium text-[#666666]">
        <span>
          <strong className="text-[#171717]">{safePage}</strong> out of{' '}
          <strong className="text-[#171717]">{totalPages}</strong>
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#E6DCD7] bg-white text-[#171717] transition hover:border-[#C81035] hover:text-[#C81035] disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="Previous page"
            title="Previous page"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#E6DCD7] bg-white text-[#171717] transition hover:border-[#C81035] hover:text-[#C81035] disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="Next page"
            title="Next page"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </Card>
  );
}
