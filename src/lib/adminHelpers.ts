import type { ServiceItem, UserProfile } from '../types/realty';

/**
 * Extracts Supabase Storage object paths belonging to `bucket` from an array of image URLs.
 * Ignores local bundled assets (/src/assets/...), data URIs, blob URIs, and unrelated external URLs.
 */
export function extractStoragePathsFromUrls(
  urls: readonly string[],
  bucket: string
): string[] {
  const cleanBucket = bucket.trim().replace(/^\/+|\/+$/g, '');
  if (!cleanBucket || !Array.isArray(urls)) return [];

  const markers = [
    `/storage/v1/object/public/${cleanBucket}/`,
    `/storage/v1/object/sign/${cleanBucket}/`,
    `/storage/v1/object/authenticated/${cleanBucket}/`,
  ];

  const paths = new Set<string>();
  for (const raw of urls) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;

    for (const marker of markers) {
      const idx = trimmed.indexOf(marker);
      if (idx !== -1) {
        const afterMarker = trimmed.slice(idx + marker.length);
        const withoutQuery = afterMarker.split('?')[0].split('#')[0];
        if (withoutQuery) {
          try {
            paths.add(decodeURIComponent(withoutQuery));
          } catch {
            paths.add(withoutQuery);
          }
        }
        break;
      }
    }
  }

  return Array.from(paths);
}

/**
 * Filters registered clients by name, phone number, or email address.
 */
export function filterClientsBySearch(
  clients: readonly UserProfile[],
  query: string
): UserProfile[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...clients];

  const queryDigits = q.replace(/[^\d]/g, '');
  return clients.filter((c) => {
    const name = (c.full_name || '').toLowerCase();
    const email = (c.email || '').toLowerCase();
    const phone = (c.phone || '').toLowerCase();
    if (name.includes(q) || email.includes(q) || phone.includes(q)) {
      return true;
    }
    if (queryDigits.length >= 3) {
      const phoneDigits = (c.phone || '').replace(/[^\d]/g, '');
      if (phoneDigits.includes(queryDigits)) {
        return true;
      }
    }
    return false;
  });
}

/**
 * Validates a new password (and optional confirmation) without mutating or storing it.
 */
export function validateNewPassword(
  password: string,
  confirmPassword?: string
): string | null {
  if (!password || password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (password.length > 128) {
    return 'Password must be 128 characters or fewer.';
  }
  if (confirmPassword !== undefined && password !== confirmPassword) {
    return 'Passwords do not match.';
  }
  return null;
}

/**
 * Generates an unambiguous random temporary password using crypto.getRandomValues when available.
 */
export function generateTemporaryPassword(length = 12): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%&*';
  const all = upper + lower + digits + symbols;

  const targetLen = Math.max(8, Math.min(32, length));
  const randomByte = (max: number): number => {
    if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
      const arr = new Uint32Array(1);
      globalThis.crypto.getRandomValues(arr);
      return arr[0] % max;
    }
    return Math.floor(Math.random() * max);
  };

  const chars: string[] = [
    upper[randomByte(upper.length)],
    lower[randomByte(lower.length)],
    digits[randomByte(digits.length)],
    symbols[randomByte(symbols.length)],
  ];
  while (chars.length < targetLen) {
    chars.push(all[randomByte(all.length)]);
  }

  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomByte(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return chars.join('');
}

/**
 * Builds a safe https://wa.me/... URL for an enquiry or client phone number.
 */
export function buildWhatsappChatHref(
  phone: string | undefined,
  text?: string
): string | null {
  const digits = (phone || '').replace(/[^\d]/g, '');
  if (digits.length < 10) return null;
  const full = digits.length === 10 ? `91${digits}` : digits;
  if (text && text.trim()) {
    return `https://wa.me/${full}?text=${encodeURIComponent(text)}`;
  }
  return `https://wa.me/${full}`;
}

/**
 * Normalizes an email, role, or UUID string with trim + lowercase for safe comparisons.
 */
export function normalizeIdentifier(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

/**
 * Checks whether a profile role string represents the owner account (case-insensitive, trimmed).
 */
export function isOwnerRole(role: unknown): boolean {
  return normalizeIdentifier(role) === 'owner';
}

/**
 * Converts raw database/auth/Edge-Function errors into concise, human-readable copy.
 */
export function formatFriendlyActionError(
  rawMessage: unknown,
  fallback: string
): string {
  const msg = typeof rawMessage === 'string' ? rawMessage.trim() : '';
  const lower = msg.toLowerCase();

  if (
    lower.includes('jwt') ||
    lower.includes('expired') ||
    lower.includes('invalid or expired session') ||
    lower.includes('authentication required') ||
    lower.includes('auth session missing') ||
    lower.includes('401')
  ) {
    return 'Your session expired. Please sign in again.';
  }

  if (
    lower.includes('only the owner') ||
    lower.includes('owner check failed') ||
    lower.includes('row-level security') ||
    lower.includes('permission denied') ||
    lower.includes('forbidden') ||
    lower.includes('403')
  ) {
    return 'Only the owner account can do this.';
  }

  if (
    lower.includes('different from the old') ||
    lower.includes('same_password')
  ) {
    return 'Please choose a different password from the current one.';
  }

  if (
    lower.includes('between 8 and 128') ||
    lower.includes('at least 8') ||
    lower.includes('weak_password')
  ) {
    return 'Password must be between 8 and 128 characters.';
  }

  if (lower.includes('active owner account') || lower.includes('owner accounts cannot be deleted')) {
    return 'Owner accounts cannot be deleted here.';
  }

  if (lower.includes('client account not found') || lower.includes('cannot be modified')) {
    return 'Client account could not be found.';
  }

  return fallback;
}

/**
 * Resolves the public contact email from a `site_settings` DB row.
 * Prioritizes `social_links.email` whenever present (even if empty string, meaning cleared),
 * so an older top-level `email` column cannot shadow saved settings.
 */
export function resolveSiteContactEmail(
  row: Record<string, unknown> | null | undefined,
  fallbackEmail = ''
): string {
  if (!row || typeof row !== 'object') {
    return fallbackEmail.trim();
  }

  const rawSocial = row.social_links;
  if (rawSocial && typeof rawSocial === 'object' && !Array.isArray(rawSocial)) {
    const social = rawSocial as Record<string, unknown>;
    if (Object.prototype.hasOwnProperty.call(social, 'email') && typeof social.email === 'string') {
      return social.email.trim();
    }
  }

  if (typeof row.email === 'string' && row.email.trim()) {
    return row.email.trim();
  }

  return fallbackEmail.trim();
}

/**
 * Resolves the public contact email from loaded `WebsiteSettings` for display on public pages.
 */
export function resolveDisplayedContactEmail(
  settings: { email?: string | null } | null | undefined,
  fallbackEmail = ''
): string {
  if (settings && typeof settings.email === 'string') {
    return settings.email.trim();
  }
  return fallbackEmail.trim();
}

/**
 * Generates a unique URL-safe key for a newly added website service.
 */
export function buildServiceKey(
  title: string,
  existingKeys: readonly string[] = []
): string {
  const base =
    title
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'service';
  const used = new Set(existingKeys.map((k) => k.trim().toLowerCase()).filter(Boolean));
  if (!used.has(base)) return base;
  let suffix = 2;
  while (used.has(`${base}-${suffix}`)) {
    suffix += 1;
  }
  return `${base}-${suffix}`;
}

/**
 * Normalizes a persisted or default Services list cleanly.
 * If `rawServices` is an array (including empty `[]` when all services were deleted),
 * returns the normalized persisted array; otherwise falls back to `defaultServices`
 * merged with `serviceImages`.
 */
export function resolveSiteServices(
  rawServices: unknown,
  serviceImages: Record<string, string> | null | undefined,
  defaultServices: readonly ServiceItem[]
): ServiceItem[] {
  const imagesMap = serviceImages && typeof serviceImages === 'object' ? serviceImages : {};
  const defaultByKey = new Map(defaultServices.map((s) => [s.key, s]));

  if (Array.isArray(rawServices)) {
    const usedKeys = new Set<string>();
    const normalized: ServiceItem[] = [];

    for (let idx = 0; idx < rawServices.length; idx += 1) {
      const item = rawServices[idx];
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const title = typeof rec.title === 'string' ? rec.title.trim() : '';
      if (!title) continue;

      const rawKey = typeof rec.key === 'string' ? rec.key.trim() : '';
      const key =
        rawKey && !usedKeys.has(rawKey)
          ? rawKey
          : buildServiceKey(title, Array.from(usedKeys));
      usedKeys.add(key);

      const fallbackDef = defaultByKey.get(key);
      const desc =
        typeof rec.desc === 'string'
          ? rec.desc.trim()
          : fallbackDef?.desc || '';
      const rawImg =
        typeof rec.image_url === 'string' && rec.image_url.trim()
          ? rec.image_url.trim()
          : typeof imagesMap[key] === 'string'
          ? imagesMap[key].trim()
          : '';

      const ctaLabel =
        typeof rec.ctaLabel === 'string' && rec.ctaLabel.trim()
          ? rec.ctaLabel.trim()
          : fallbackDef?.ctaLabel || 'Enquire now';
      const ctaHref =
        typeof rec.ctaHref === 'string' && rec.ctaHref.trim()
          ? rec.ctaHref.trim()
          : fallbackDef?.ctaHref || '#contact';
      const isRoute =
        typeof rec.isRoute === 'boolean'
          ? rec.isRoute
          : Boolean(fallbackDef?.isRoute ?? ctaHref.startsWith('/'));

      normalized.push({
        key,
        title,
        desc,
        image_url: rawImg,
        ctaLabel,
        ctaHref,
        isRoute,
      });
    }

    return normalized;
  }

  return defaultServices.map((svc) => ({
    key: svc.key,
    title: svc.title,
    desc: svc.desc,
    image_url:
      typeof svc.image_url === 'string' && svc.image_url.trim()
        ? svc.image_url.trim()
        : typeof imagesMap[svc.key] === 'string'
        ? imagesMap[svc.key].trim()
        : '',
    ctaLabel: svc.ctaLabel || 'Enquire now',
    ctaHref: svc.ctaHref || '#contact',
    isRoute: Boolean(svc.isRoute),
  }));
}

/**
 * Keeps the legacy `service_images` map synchronized with the normalized services array.
 */
export function syncServiceImagesMap(
  services: readonly ServiceItem[]
): Record<string, string> {
  const map: Record<string, string> = {};
  for (const svc of services) {
    const cleanUrl = (svc.image_url || '').trim();
    if (svc.key && cleanUrl) {
      map[svc.key] = cleanUrl;
    }
  }
  return map;
}

