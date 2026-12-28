import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { DitherSpinner } from './DitherIcons.jsx';

function extractLeadingHouseNumber(query) {
  const match = (query || '').trim().match(/^(\d+[A-Za-z]?(?:-\d+)?)\s+\S/);
  return match ? match[1] : '';
}

function formatPhotonFeature(feature, query = '') {
  const p = feature?.properties || {};
  const rawStreet = p.street || p.name || '';
  const typedHouse = extractLeadingHouseNumber(query);
  const houseNumber = p.housenumber || (p.street && typedHouse ? typedHouse : '');
  const street = [houseNumber, rawStreet].filter(Boolean).join(' ').trim();
  const city = p.city || p.town || p.village || p.county || '';
  const state = p.state || '';
  const postcode = p.postcode || '';
  const country = p.country || '';
  const countryCode = (p.countrycode || '').toUpperCase();

  const primary = street || city || p.name || '';
  const rest = [
    street ? city : '',
    state,
    postcode,
    country && countryCode !== 'US' ? country : !state && !postcode ? country : '',
  ].filter(Boolean);

  const full = [primary, ...rest].filter(Boolean).join(', ');
  return {
    id: `${feature?.geometry?.coordinates?.join(',') || ''}-${full}`,
    primary: primary || full,
    secondary: [city, state, postcode, country]
      .filter((v, i, arr) => v && v !== primary && arr.indexOf(v) === i)
      .join(', '),
    full,
    countryCode,
    country,
  };
}

const MAX_MENU_HEIGHT = 260;

/**
 * Custom Bayer Zine Address Autocomplete powered by Photon (OpenStreetMap).
 * - Portaled to document.body so it floats cleanly outside overflow:hidden containers
 * - Smoothly animates height as it opens, transitions from loading -> results, and closes
 * - Free, zero API key, keyboard accessible
 */
export default function AddressAutocomplete({
  value,
  onChange,
  onSelectMeta,
  disabled = false,
}) {
  const listId = useId();
  const wrapRef = useRef(null);
  const menuRef = useRef(null);
  const contentRef = useRef(null);
  const abortRef = useRef(null);
  const skipFetchRef = useRef(false);

  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [coords, setCoords] = useState(null);
  const [menuHeight, setMenuHeight] = useState(0);

  const showMenu = open && (loading || suggestions.length > 0);

  const syncPosition = useCallback(() => {
    const el = wrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setCoords({
      top: rect.bottom + 4,
      left: rect.left,
      width: rect.width,
    });
  }, []);

  // Fetch address suggestions from Photon (OSM)
  useEffect(() => {
    const query = (value || '').trim();
    if (skipFetchRef.current) {
      skipFetchRef.current = false;
      return;
    }

    if (query.length < 3 || !open) {
      setSuggestions([]);
      setLoading(false);
      return;
    }

    const timer = setTimeout(async () => {
      if (abortRef.current) abortRef.current.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setLoading(true);

      try {
        const res = await fetch(
          `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=7&lang=en`,
          { signal: controller.signal }
        );
        if (!res.ok) throw new Error('Photon error');
        const data = await res.json();
        const items = (data?.features || [])
          .map((feature) => formatPhotonFeature(feature, query))
          .filter((item) => item.full)
          .filter((item, idx, arr) => arr.findIndex((x) => x.full === item.full) === idx)
          .slice(0, 6);
        setSuggestions(items);
        setActiveIndex(-1);
      } catch (err) {
        if (err?.name !== 'AbortError') {
          setSuggestions([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 280);

    return () => {
      clearTimeout(timer);
      if (abortRef.current) abortRef.current.abort();
    };
  }, [value, open]);

  // Keep portal anchored to input on scroll & resize
  useLayoutEffect(() => {
    if (!open) return;
    syncPosition();
    window.addEventListener('scroll', syncPosition, true);
    window.addEventListener('resize', syncPosition);
    return () => {
      window.removeEventListener('scroll', syncPosition, true);
      window.removeEventListener('resize', syncPosition);
    };
  }, [open, syncPosition]);

  // Smoothly animate dropdown height whenever inner content resizes
  useLayoutEffect(() => {
    const inner = contentRef.current;
    if (!showMenu || !inner) {
      setMenuHeight(0);
      return;
    }

    const measure = () => {
      const h = Math.min(MAX_MENU_HEIGHT, inner.scrollHeight);
      setMenuHeight(h);
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(inner);
    return () => ro.disconnect();
  }, [showMenu, loading, suggestions]);

  // Close dropdown on outside pointer down (respecting both input wrap and portaled menu)
  useEffect(() => {
    const onPointerDown = (e) => {
      const inWrap = wrapRef.current?.contains(e.target);
      const inMenu = menuRef.current?.contains(e.target);
      if (!inWrap && !inMenu) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  const selectItem = (item) => {
    skipFetchRef.current = true;
    onChange(item.full);
    if (item.countryCode || item.country) {
      onSelectMeta?.({ countryCode: item.countryCode, country: item.country });
    }
    setSuggestions([]);
    setOpen(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (e) => {
    if (!showMenu || suggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => (i + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && suggestions[activeIndex]) {
      e.preventDefault();
      selectItem(suggestions[activeIndex]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    }
  };

  const portalMenu =
    coords && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={menuRef}
            id={listId}
            role="listbox"
            aria-label="Address suggestions"
            aria-hidden={!showMenu}
            className={`bz-addr-menu ${showMenu ? 'bz-addr-menu--open' : ''}`}
            style={{
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              width: `${coords.width}px`,
              height: showMenu ? `${menuHeight}px` : '0px',
            }}
          >
            <div ref={contentRef} className="bz-addr-menu__content">
              {loading && suggestions.length === 0 ? (
                <div className="bz-addr-status">
                  <DitherSpinner color="#1652f0" size={12} />
                  <span>SEARCHING ADDRESSES…</span>
                </div>
              ) : (
                suggestions.map((item, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={item.id}
                      id={`${listId}-opt-${idx}`}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      className={`bz-addr-item ${isActive ? 'bz-addr-item--active' : ''}`}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        selectItem(item);
                      }}
                      onMouseEnter={() => setActiveIndex(idx)}
                    >
                      <span className="bz-addr-item__primary">{item.primary}</span>
                      {item.secondary && (
                        <span className="bz-addr-item__secondary">{item.secondary}</span>
                      )}
                    </button>
                  );
                })
              )}
              {(loading || suggestions.length > 0) && (
                <div className="bz-addr-foot">OSM · PHOTON</div>
              )}
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div className="bz-addr-wrap" ref={wrapRef}>
      <input
        name="address"
        type="text"
        autoComplete="street-address"
        placeholder="123 Main St, City, State, ZIP"
        role="combobox"
        aria-expanded={showMenu}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={
          activeIndex >= 0 && suggestions[activeIndex] ? `${listId}-opt-${activeIndex}` : undefined
        }
        value={value}
        disabled={disabled}
        onFocus={() => {
          syncPosition();
          setOpen(true);
        }}
        onChange={(e) => {
          syncPosition();
          setOpen(true);
          onChange(e.target.value);
        }}
        onKeyDown={handleKeyDown}
        data-testid="address-input"
      />
      {portalMenu}
    </div>
  );
}
