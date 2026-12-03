import { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { searchMoroccoLocations } from '../../services/mapService';

const MapSearch = ({ t, onSelect, onFocus }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState('');
  const controllerRef = useRef(null);

  const selectResult = (result) => {
    onSelect(result);
    setQuery('');
    setResults([]);
    setError('');
    setIsSearching(false);
  };

  useEffect(() => {
    controllerRef.current?.abort();
    if (query.trim().length < 2) {
      return undefined;
    }

    const timer = window.setTimeout(async () => {
      const controller = new AbortController();
      controllerRef.current = controller;
      setIsSearching(true);
      setError('');
      try {
        setResults(await searchMoroccoLocations(query, controller.signal));
      } catch (searchError) {
        if (searchError.name !== 'AbortError') {
          setError(t('dashboard:map.searchUnavailable'));
        }
      } finally {
        setIsSearching(false);
      }
    }, 450);

    return () => window.clearTimeout(timer);
  }, [query, t]);

  useEffect(() => () => controllerRef.current?.abort(), []);

  return (
    <div className="relative w-full max-w-[420px]">
      <div className="map-search-surface flex items-center rounded-lg border shadow-lg">
        <Search size={17} className="map-search-icon ms-3 shrink-0" />
        <input
          value={query}
          onFocus={onFocus}
          onChange={(event) => {
            setQuery(event.target.value);
            setResults([]);
            setError('');
            setIsSearching(false);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && results.length > 0) {
              event.preventDefault();
              selectResult(results[0]);
            }
          }}
          placeholder={t('dashboard:map.searchPlaceholder')}
          className="map-search-input w-full bg-transparent px-3 py-2.5 text-sm text-fog-silver outline-none"
          aria-label={t('dashboard:map.searchLocation')}
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setResults([]);
              setError('');
              setIsSearching(false);
            }}
            className="map-search-clear me-2 rounded p-1"
            aria-label={t('common:actions.close')}
          >
            <X size={14} />
          </button>
        )}
      </div>
      {query.trim().length >= 2 && (
        <div className="map-search-results absolute z-40 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border shadow-2xl">
          {isSearching ? (
            <p className="p-3 text-xs text-cloud-grey">{t('common:actions.loading')}</p>
          ) : error ? (
            <p className="p-3 text-xs text-red-300">{error}</p>
          ) : results.length === 0 ? (
            <p className="p-3 text-xs text-cloud-grey">{t('dashboard:map.noLocation')}</p>
          ) : (
            results.map((result) => (
              <button
                key={result.id}
                type="button"
                onClick={() => selectResult(result)}
                className="block w-full border-b border-rain-mist/10 px-3 py-2 text-start text-xs text-fog-silver last:border-0 hover:bg-white/5"
              >
                {result.name}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export default MapSearch;
