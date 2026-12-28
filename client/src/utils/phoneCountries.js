export const PHONE_COUNTRIES = [
  { iso: 'US', dial: '+1', label: 'US +1', name: 'United States' },
  { iso: 'MX', dial: '+52', label: 'MX +52', name: 'Mexico' },
  { iso: 'CA', dial: '+1', label: 'CA +1', name: 'Canada' },
  { iso: 'GB', dial: '+44', label: 'UK +44', name: 'United Kingdom' },
  { iso: 'ES', dial: '+34', label: 'ES +34', name: 'Spain' },
  { iso: 'CO', dial: '+57', label: 'CO +57', name: 'Colombia' },
  { iso: 'AR', dial: '+54', label: 'AR +54', name: 'Argentina' },
  { iso: 'CL', dial: '+56', label: 'CL +56', name: 'Chile' },
  { iso: 'PE', dial: '+51', label: 'PE +51', name: 'Peru' },
  { iso: 'BR', dial: '+55', label: 'BR +55', name: 'Brazil' },
  { iso: 'DE', dial: '+49', label: 'DE +49', name: 'Germany' },
  { iso: 'FR', dial: '+33', label: 'FR +33', name: 'France' },
  { iso: 'IT', dial: '+39', label: 'IT +39', name: 'Italy' },
  { iso: 'PT', dial: '+351', label: 'PT +351', name: 'Portugal' },
  { iso: 'NL', dial: '+31', label: 'NL +31', name: 'Netherlands' },
  { iso: 'CH', dial: '+41', label: 'CH +41', name: 'Switzerland' },
  { iso: 'JP', dial: '+81', label: 'JP +81', name: 'Japan' },
  { iso: 'KR', dial: '+82', label: 'KR +82', name: 'South Korea' },
  { iso: 'AU', dial: '+61', label: 'AU +61', name: 'Australia' },
  { iso: 'IN', dial: '+91', label: 'IN +91', name: 'India' },
];

// Unique dialing options ordered longest-first for reliable prefix matching
const DIAL_CODES_DESC = [...new Set(PHONE_COUNTRIES.map((c) => c.dial))].sort(
  (a, b) => b.length - a.length
);

export const DIAL_OPTIONS = [
  { dial: '+1', tag: 'US/CA +1', iso: 'US/CA', name: 'United States / Canada', keywords: 'usa estados unidos canada' },
  { dial: '+52', tag: 'MX +52', iso: 'MX', name: 'Mexico', keywords: 'mexico méxico' },
  { dial: '+44', tag: 'UK +44', iso: 'GB', name: 'United Kingdom', keywords: 'uk britain england reino unido' },
  { dial: '+34', tag: 'ES +34', iso: 'ES', name: 'Spain', keywords: 'espana españa' },
  { dial: '+57', tag: 'CO +57', iso: 'CO', name: 'Colombia', keywords: 'colombia' },
  { dial: '+54', tag: 'AR +54', iso: 'AR', name: 'Argentina', keywords: 'argentina' },
  { dial: '+56', tag: 'CL +56', iso: 'CL', name: 'Chile', keywords: 'chile' },
  { dial: '+51', tag: 'PE +51', iso: 'PE', name: 'Peru', keywords: 'peru perú' },
  { dial: '+55', tag: 'BR +55', iso: 'BR', name: 'Brazil', keywords: 'brasil brazil' },
  { dial: '+49', tag: 'DE +49', iso: 'DE', name: 'Germany', keywords: 'alemania deutschland germany' },
  { dial: '+33', tag: 'FR +33', iso: 'FR', name: 'France', keywords: 'francia france' },
  { dial: '+39', tag: 'IT +39', iso: 'IT', name: 'Italy', keywords: 'italia italy' },
  { dial: '+351', tag: 'PT +351', iso: 'PT', name: 'Portugal', keywords: 'portugal' },
  { dial: '+31', tag: 'NL +31', iso: 'NL', name: 'Netherlands', keywords: 'holanda paises bajos netherlands' },
  { dial: '+41', tag: 'CH +41', iso: 'CH', name: 'Switzerland', keywords: 'suiza switzerland' },
  { dial: '+81', tag: 'JP +81', iso: 'JP', name: 'Japan', keywords: 'japon japón japan' },
  { dial: '+82', tag: 'KR +82', iso: 'KR', name: 'South Korea', keywords: 'corea korea' },
  { dial: '+61', tag: 'AU +61', iso: 'AU', name: 'Australia', keywords: 'australia' },
  { dial: '+91', tag: 'IN +91', iso: 'IN', name: 'India', keywords: 'india' },
];

export function dialCodeFromIso(iso2) {
  if (!iso2) return null;
  const match = PHONE_COUNTRIES.find((c) => c.iso === String(iso2).toUpperCase());
  return match ? match.dial : null;
}

export function parsePhone(rawPhone) {
  const trimmed = (rawPhone || '').trim();
  if (!trimmed) {
    return { dialCode: '+1', localNumber: '' };
  }

  for (const dial of DIAL_CODES_DESC) {
    if (trimmed.startsWith(dial)) {
      const rest = trimmed.slice(dial.length).replace(/^[\s-]+/, '');
      return { dialCode: dial, localNumber: rest };
    }
  }

  return { dialCode: '+1', localNumber: trimmed };
}

export function combinePhone(dialCode, localNumber) {
  const local = (localNumber || '').trim();
  if (!local) return '';
  if (local.startsWith('+')) return local;
  return `${dialCode || '+1'} ${local}`.trim();
}
