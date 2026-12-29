import { useState, useEffect, useRef } from 'react';
import { useDebounce } from '../../hooks/useDebounce';
import { searchApi } from '../../api/search.api';

export default function StationAutocomplete({ label, value, onChange, placeholder }) {
  const [query, setQuery] = useState(value || '');
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const debouncedQuery = useDebounce(query, 300);
  const wrapperRef = useRef(null);
  const skipNextFetchRef = useRef(Boolean(value));
  const lastSelectedCodeRef = useRef(null);

  useEffect(() => {
    if (skipNextFetchRef.current) {
      skipNextFetchRef.current = false;
      return;
    }
    const trimmed = debouncedQuery.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setOpen(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    searchApi.autocomplete(trimmed).then((res) => {
      if (!cancelled) {
        setSuggestions(res.data || []);
        setOpen(true);
      }
    }).catch(() => {
      if (!cancelled) setSuggestions([]);
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, [debouncedQuery]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Sync external value changes without clobbering a selected "Name (CODE)" label
  useEffect(() => {
    if (value === lastSelectedCodeRef.current) return;
    if (value !== undefined && value !== query) {
      skipNextFetchRef.current = true;
      setQuery(value);
    }
  }, [value]);

  const handleSelect = (station) => {
    skipNextFetchRef.current = true;
    lastSelectedCodeRef.current = station.code;
    setQuery(`${station.name} (${station.code})`);
    setSuggestions([]);
    setOpen(false);
    onChange(station.code, station.name);
  };

  return (
    <div className="relative" ref={wrapperRef}>
      {label && <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>}
      <input
        type="text"
        value={query}
        onChange={(e) => {
          const next = e.target.value;
          skipNextFetchRef.current = false;
          lastSelectedCodeRef.current = null;
          setQuery(next);
          onChange(next.trim(), '');
        }}
        onFocus={() => suggestions.length > 0 && setOpen(true)}
        placeholder={placeholder}
        className="input-field"
      />
      {loading && (
        <div className="absolute right-3 top-[38px]">
          <div className="animate-spin h-4 w-4 border-b-2 border-primary-900 rounded-full" />
        </div>
      )}
      {open && suggestions.length > 0 && (
        <ul className="absolute z-30 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
          {suggestions.map((s) => (
            <li
              key={s.stationId || s.code}
              onClick={() => handleSelect(s)}
              className="px-4 py-2.5 hover:bg-primary-50 cursor-pointer text-sm flex justify-between"
            >
              <span className="font-medium">{s.name}</span>
              <span className="text-gray-400 text-xs">{s.code}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
