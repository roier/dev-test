import { useEffect, useRef, useState } from 'react';

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function hashEmail(str) {
  let h = 2166136261 >>> 0;
  const normalized = (str || 'smart-pump@local').trim().toLowerCase();
  for (let i = 0; i < normalized.length; i++) {
    h ^= normalized.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getInitials(user) {
  const first = user?.name?.first?.[0] || '';
  const last = user?.name?.last?.[0] || '';
  const initials = `${first}${last}`.toUpperCase();
  return initials || (user?.email?.[0] || 'U').toUpperCase();
}

function isPlaceholderUrl(url) {
  if (!url) return true;
  return /dicebear\.com|ui-avatars\.com|placehold\.it|placeholder/i.test(url);
}

/**
 * Renders a deterministic, email-seeded 3D-shaded geometric/organic sculpture
 * dissolved through a 3-tone Bayer 4x4 ordered dither (paper / cobalt / ink).
 */
function BayerEmailAvatarCanvas({ seedText, size }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const pixelScale = 2;
    const w = Math.max(36, Math.floor(size / pixelScale));
    const h = Math.max(36, Math.floor(size / pixelScale));
    canvas.width = w;
    canvas.height = h;

    const seed = hashEmail(seedText);
    const rand = createRng(seed);

    const archetype = seed % 4; // 0: eclipse sphere, 1: torus knot, 2: tilted prism, 3: organic metaballs
    const angle = rand() * Math.PI * 2;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const lightX = Math.cos(rand() * Math.PI * 2) * 0.7;
    const lightY = Math.sin(rand() * Math.PI * 2) * 0.7;
    const freq = 2.6 + rand() * 2.2;

    // Symmetric, dead-center metaball cluster around (0, 0) for archetype 3
    const bAngle = rand() * Math.PI * 2;
    const bDist = 0.24 + rand() * 0.08;
    const blobs = [
      { x: Math.cos(bAngle) * bDist, y: Math.sin(bAngle) * bDist, r: 0.30 + rand() * 0.06 },
      { x: Math.cos(bAngle + (Math.PI * 2) / 3) * bDist, y: Math.sin(bAngle + (Math.PI * 2) / 3) * bDist, r: 0.30 + rand() * 0.06 },
      { x: Math.cos(bAngle + (Math.PI * 4) / 3) * bDist, y: Math.sin(bAngle + (Math.PI * 4) / 3) * bDist, r: 0.28 + rand() * 0.06 },
    ];

    const img = ctx.createImageData(w, h);
    const d = img.data;

    // 3-tone Bayer Zine risograph palette: warm paper, cobalt blue, deep ink
    const paper = [246, 245, 240];
    const cobalt = [22, 82, 240];
    const ink = [15, 20, 30];

    for (let y = 0; y < h; y++) {
      const ny = ((y + 0.5) / h) * 2 - 1;
      const bayerRow = BAYER_4X4[y & 3];

      for (let x = 0; x < w; x++) {
        const nx = ((x + 0.5) / w) * 2 - 1;
        const rx = nx * cosA - ny * sinA;
        const ry = nx * sinA + ny * cosA;

        // Compute scalar tone in [0..1] where 0 = paper, 0.55 = cobalt, 1 = deep ink
        let tone = 0.06;

        if (archetype === 0) {
          // 0: 3D Eclipse Sphere + orbiting ring (dead-center)
          const r = Math.hypot(nx, ny);
          const sphereR = 0.58;
          if (r < sphereR) {
            const z = Math.sqrt(Math.max(0, sphereR * sphereR - r * r)) / sphereR;
            const dot = (nx / sphereR) * lightX + (ny / sphereR) * lightY + z * 0.65;
            tone = Math.max(0.12, Math.min(0.98, 0.88 - dot * 0.68));
          } else {
            const ringDist = Math.abs(Math.hypot(rx * 0.88, ry * 1.45) - 0.72);
            if (ringDist < 0.09) {
              tone = 0.68 * (1 - ringDist / 0.09);
            }
          }
        } else if (archetype === 1) {
          // 1: Sculpted Torus / Ring with directional shading (dead-center)
          const r = Math.hypot(rx, ry);
          const tubeDist = Math.abs(r - 0.44);
          const tubeR = 0.23;
          if (tubeDist < tubeR) {
            const z = Math.sqrt(Math.max(0, tubeR * tubeR - tubeDist * tubeDist)) / tubeR;
            const shade = (rx * lightX + ry * lightY) * 0.6 + z * 0.7;
            tone = Math.max(0.18, Math.min(0.98, 0.9 - shade * 0.58));
          } else {
            tone = Math.max(0, 0.14 * Math.cos(r * freq * 3));
          }
        } else if (archetype === 2) {
          // 2: Architectural Diamond / Tilted Monolith Prism (dead-center)
          const manhattan = Math.abs(rx) * 1.05 + Math.abs(ry) * 0.92;
          if (manhattan < 0.72) {
            const facet = rx > 0 ? 0.76 : 0.42;
            const grad = (ry + 0.72) * 0.28;
            tone = Math.max(0.15, Math.min(0.96, facet + grad - (rx < 0 && ry < 0 ? 0.18 : 0)));
          } else {
            const frame = Math.abs(manhattan - 0.82);
            if (frame < 0.05) tone = 0.55;
          }
        } else {
          // 3: Organic Metaball Sculpture (balanced around 0,0)
          let field = 0;
          for (let i = 0; i < blobs.length; i++) {
            const b = blobs[i];
            const distSq = (nx - b.x) ** 2 + (ny - b.y) ** 2 + 0.015;
            field += (b.r * b.r) / distSq;
          }
          if (field > 0.85) {
            const norm = Math.min(1, (field - 0.85) / 1.8);
            const shade = 0.5 + 0.5 * (nx * lightX + ny * lightY);
            tone = Math.max(0.18, Math.min(0.98, 0.3 + norm * 0.42 + (1 - shade) * 0.34));
          } else if (field > 0.55) {
            tone = (field - 0.55) * 0.6;
          }
        }

        const threshold = (bayerRow[x & 3] + 0.5) / 16;
        let color;
        if (tone < 0.55) {
          // Paper <-> Cobalt band
          const t = tone / 0.55;
          color = t > threshold ? cobalt : paper;
        } else {
          // Cobalt <-> Deep Ink band
          const t = (tone - 0.55) / 0.45;
          color = t > threshold ? ink : cobalt;
        }

        const idx = (y * w + x) * 4;
        d[idx] = color[0];
        d[idx + 1] = color[1];
        d[idx + 2] = color[2];
        d[idx + 3] = 255;
      }
    }

    ctx.putImageData(img, 0, 0);
  }, [seedText, size]);

  return <canvas ref={canvasRef} className="bz-avatar-canvas" aria-hidden="true" />;
}

export default function UserAvatar({ user, size = 96 }) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [user?.picture]);

  const fullName = `${user?.name?.first || ''} ${user?.name?.last || ''}`.trim() || 'User';
  const initials = getInitials(user);
  const seedKey = user?.email || fullName;
  const showPhoto = Boolean(user?.picture) && !isPlaceholderUrl(user.picture) && !imgFailed;

  return (
    <div
      className="ac-avatar-frame"
      style={{ width: `${size}px`, height: `${size}px` }}
      role="img"
      aria-label={fullName}
    >
      {showPhoto ? (
        <img
          src={user.picture}
          alt={fullName}
          className="ac-avatar-img"
          width={size}
          height={size}
          onError={() => setImgFailed(true)}
        />
      ) : (
        <div className="bz-avatar-dither" data-testid="avatar-dither">
          <BayerEmailAvatarCanvas seedText={seedKey} size={size} />
        </div>
      )}
    </div>
  );
}
