import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { DIAL_OPTIONS } from '../utils/phoneCountries.js';

const MAX_POPOVER_HEIGHT = 252;

function normalize(str) {
  return (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Custom Bayer Zine searchable Country Code picker.
 * - Search by country name (EN/ES), ISO code, or dial number (with or without '+')
 * - Portaled to document.body with smooth height animation (never clipped by overflow:hidden)
 * - Full keyboard support (ArrowUp/Down, Enter, Escape)
 */
export default function CountryCodePicker({ value, onChange, disabled = false }) {
  const listId = useId();
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const contentRef = useRef(null);
  const searchRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [coords, setCoords] = useState(null);
  const [menuHeight, setMenuHeight] = useState(0);

  const selected = useMemo(
    () => DIAL_OPTIONS.find((opt) => opt.dial === value) || DIAL_OPTIONS[0],
    [value]
  );

  const filtered = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return DIAL_OPTIONS;
    const digitsOnly = q.replace(/^\+/, '');
    return DIAL_OPTIONS.filter((opt) => {
      const hay = normalize(`${opt.name} ${opt.iso} ${opt.tag} ${opt.keywords || ''}`);
      return (
        hay.includes(q) ||
        opt.dial.includes(q) ||
        (digitsOnly && opt.dial.replace(/^\+/, '').includes(digitsOnly))
      );
    });
  }, [query]);

  const syncPosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const minW = Math.max(236, rect.width);
    const maxLeft = Math.max(8, window.innerWidth - minW - 12);
    setCoords({
      top: rect.bottom + 5,
      left: Math.min(rect.left, maxLeft),
      width: minW,
    });
  }, []);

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

  // Autofocus search input when opened
  useEffect(() => {
    if (open) {
      setQuery('');
      const idx = Math.max(
        0,
        DIAL_OPTIONS.findIndex((o) => o.dial === value)
      );
      setActiveIndex(idx);
      requestAnimationFrame(() => searchRef.current?.focus());
    }
  }, [open, value]);

  // Reset active highlight when filter results change
  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  // Smooth height animation
  useLayoutEffect(() => {
    const inner = contentRef.current;
    if (!open || !inner) {
      setMenuHeight(0);
      return;
    }
    const measure = () => {
      setMenuHeight(Math.min(MAX_POPOVER_HEIGHT, inner.scrollHeight));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(inner);
    return () => ro.disconnect();
  }, [open, filtered]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e) => {
      const inTrigger = triggerRef.current?.contains(e.target);
      const inMenu = menuRef.current?.contains(e.target);
      if (!inTrigger && !inMenu) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  const handleSelect = (opt) => {
    onChange(opt.dial);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filtered.length > 0) setActiveIndex((i) => (i + 1) % filtered.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filtered.length > 0) setActiveIndex((i) => (i <= 0 ? filtered.length - 1 : i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filtered[activeIndex]) {
        handleSelect(filtered[activeIndex]);
      }
    }
  };

  const portalMenu =
    coords && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={menuRef}
            className={`bz-cc-menu ${open ? 'bz-cc-menu--open' : ''}`}
            style={{
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              width: `${coords.width}px`,
              height: open ? `${menuHeight}px` : '0px',
            }}
            aria-hidden={!open}
          >
            <div ref={contentRef} className="bz-cc-menu__content">
              <div className="bz-cc-search-wrap">
                <input
                  ref={searchRef}
                  type="text"
                  className="bz-cc-search"
                  placeholder="Search country or +code…"
                  aria-label="Search country or dial code"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                />
              </div>

              <div id={listId} role="listbox" aria-label="Country dial codes" className="bz-cc-list">
                {filtered.length === 0 ? (
                  <div className="bz-cc-empty">No matching country</div>
                ) : (
                  filtered.map((opt, idx) => {
                    const isSelected = opt.dial === value;
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={opt.dial}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        className={`bz-cc-item ${isActive ? 'bz-cc-item--active' : ''} ${
                          isSelected ? 'bz-cc-item--selected' : ''
                        }`}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelect(opt);
                        }}
                        onMouseEnter={() => setActiveIndex(idx)}
                      >
                        <span className="bz-cc-item__left">
                          <span className="bz-cc-item__iso">{opt.iso}</span>
                          <span className="bz-cc-item__name">{opt.name}</span>
                        </span>
                        <span className="bz-cc-item__dial">{opt.dial}</span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`bz-cc-trigger ${open ? 'bz-cc-trigger--open' : ''}`}
        aria-label="Phone country code"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        disabled={disabled}
        onClick={() => {
          syncPosition();
          setOpen((v) => !v);
        }}
        data-testid="phone-code-trigger"
      >
        <span className="bz-cc-trigger__label">{selected.tag}</span>
        <svg
          width="10"
          height="10"
          viewBox="0 0 12 12"
          fill="none"
          aria-hidden="true"
          className="bz-cc-trigger__chevron"
        >
          <path
            d="M2.5 4.25 6 7.75l3.5-3.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="square"
            strokeLinejoin="miter"
          />
        </svg>
      </button>
      {portalMenu}
    </>
  );
}
