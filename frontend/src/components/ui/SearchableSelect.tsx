import { useEffect, useMemo, useRef, useState } from "react";

export interface SearchableOption {
  value: string;
  label: string;
  sublabel?: string;
}

interface SearchableSelectProps {
  options: SearchableOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  emptyLabel?: string;
  allowClear?: boolean;
  disabled?: boolean;
  id?: string;
}

export function SearchableSelect({
  options,
  value,
  onChange,
  placeholder = "Search or select...",
  emptyLabel = "No matching options",
  allowClear = true,
  disabled = false,
  id,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options.slice(0, 50);
    return options
      .filter(
        (opt) =>
          opt.label.toLowerCase().includes(q) ||
          (opt.sublabel && opt.sublabel.toLowerCase().includes(q))
      )
      .slice(0, 50);
  }, [options, query]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  return (
    <div ref={containerRef} className="relative">
      <div className="flex items-center">
        <button
          id={id}
          type="button"
          disabled={disabled}
          onClick={() => {
            if (disabled) return;
            setOpen((prev) => !prev);
            setQuery("");
          }}
          className="flex w-full items-center justify-between gap-2 rounded-md border border-emerald-200 bg-white px-3 py-2 text-left text-sm text-emerald-950 hover:border-emerald-400 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-500 disabled:bg-emerald-100 disabled:text-emerald-700 cursor-pointer"
        >
          <span className={selected ? "truncate" : "truncate text-emerald-500"}>
            {selected ? selected.label : placeholder}
          </span>
          <span className="flex shrink-0 items-center gap-1.5 text-emerald-500">
            {allowClear && selected && !disabled && (
              <span
                role="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.stopPropagation();
                  onChange("");
                  setOpen(false);
                }}
                className="rounded px-1 text-xs hover:bg-emerald-100 hover:text-emerald-800"
                title="Clear selection"
              >
                &times;
              </span>
            )}
            <span className="text-[10px]">&#9662;</span>
          </span>
        </button>
      </div>

      {open && (
        <div className="absolute z-40 mt-1 w-full rounded-md border border-emerald-200 bg-white shadow-lg">
          <div className="border-b border-emerald-100 p-2">
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Type to search..."
              className="w-full rounded border border-emerald-200 px-2.5 py-1.5 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>
          <ul className="max-h-56 overflow-y-auto py-1 text-sm">
            {filtered.length === 0 ? (
              <li className="px-3 py-2 text-center text-xs text-emerald-700">
                {emptyLabel}
              </li>
            ) : (
              filtered.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <li key={opt.value}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                      }}
                      className={`flex w-full flex-col px-3 py-2 text-left hover:bg-emerald-50 cursor-pointer ${
                        isSelected ? "bg-emerald-100 font-medium" : ""
                      }`}
                    >
                      <span className="text-emerald-950">{opt.label}</span>
                      {opt.sublabel && (
                        <span className="text-xs text-emerald-700">
                          {opt.sublabel}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
