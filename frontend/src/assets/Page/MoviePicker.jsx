import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, Search } from "lucide-react";

// A movie dropdown with a search box. The list opens in the page flow (not
// floating) because the clipped cyberpunk frames would cut a floating one off.
export default function MoviePicker({ movies, value, fallbackTitle, onPick, t }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const toggleRef = useRef(null);
  const listRef = useRef(null);

  const selected = movies.find((movie) => Number(movie.id) === Number(value));
  const needle = query.trim().toLowerCase();
  const matches = movies.filter((movie) => `${movie.title} ${movie.titleKm || ""}`.toLowerCase().includes(needle));

  useEffect(() => {
    if (open) listRef.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const show = () => {
    setQuery("");
    setActive(Math.max(0, movies.indexOf(selected)));
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    toggleRef.current?.focus();
  };

  const pick = (movie) => {
    onPick(movie);
    close();
  };

  const onKeyDown = (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((current) => Math.max(0, Math.min(matches.length - 1, current + step)));
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (matches[active]) pick(matches[active]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      close();
    }
  };

  return (
    <div
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        type="button"
        ref={toggleRef}
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : show())}
        className="mt-1 flex w-full items-center justify-between gap-2 border border-gray-700 bg-gray-800 p-2 text-left text-sm text-white"
      >
        <span className="truncate">{selected?.title || fallbackTitle}</span>
        <ChevronDown size={14} className="shrink-0" />
      </button>

      {open && (
        <div className="border border-cyan-400/40 bg-gray-900">
          <div className="flex items-center gap-2 border-b border-gray-800 px-2">
            <Search size={14} className="shrink-0 text-cyan-300" />
            <input
              autoFocus
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
              onKeyDown={onKeyDown}
              placeholder={t("Search movies…", "ស្វែងរកភាពយន្ត…")}
              aria-label={t("Search movies", "ស្វែងរកភាពយន្ត")}
              className="w-full border-0! bg-transparent! py-2 text-sm text-white shadow-none! outline-none!"
            />
          </div>
          {/* preventDefault keeps focus in the search box while clicking or scrolling */}
          <ul ref={listRef} onMouseDown={(event) => event.preventDefault()} className="max-h-56 overflow-y-auto">
            {matches.map((movie, index) => (
              <li key={movie.id}>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => pick(movie)}
                  onMouseEnter={() => setActive(index)}
                  className={`block w-full px-3 py-2 text-left text-sm ${
                    index === active ? "bg-cyan-400/20 text-white" : "text-gray-300"
                  }`}
                >
                  {movie.title}
                </button>
              </li>
            ))}
          </ul>
          {matches.length === 0 && (
            <p className="px-3 py-2 text-xs text-gray-500">{t("No movie matches that search.", "រកមិនឃើញភាពយន្តទេ។")}</p>
          )}
        </div>
      )}
    </div>
  );
}
