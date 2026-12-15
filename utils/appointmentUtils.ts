/**
 * Shared helpers for appointment matching / maintenance reminders.
 * Keeps BookingModal and UserAccountModal in sync.
 */

import { formatLocalIsoDate } from './dateUtils';

export const APPOINTMENTS_STORAGE_KEY = 'gabee_nail_studio_appointments_v1';

const normalizeText = (value: unknown): string =>
  String(value ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');

const digitsOnly = (value: unknown): string => String(value ?? '').replace(/\D/g, '');

export const normalizeAppointmentStatus = (status: unknown): string =>
  normalizeText(status).replace(/\s+/g, '');

export const isAttendedAppointment = (apt: any): boolean => {
  const st = normalizeAppointmentStatus(apt?.status);
  return (
    st === 'completado' ||
    st === 'completada' ||
    st === 'completed' ||
    st === 'atendida' ||
    st === 'atendido' ||
    st === 'finalizada' ||
    st === 'finalizado'
  );
};

/** Extracts YYYY-MM-DD from values like "2026-11-14", "2026-11-14 (02:30 PM)", "2026-11-14T..." */
export const extractAppointmentDateYmd = (value: unknown): string => {
  const raw = String(value ?? '').trim();
  const match = raw.match(/(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : '';
};

export const calcElapsedDaysFromYmd = (ymd: string, now: Date = new Date()): number | null => {
  const safeYmd = extractAppointmentDateYmd(ymd);
  if (!safeYmd) return null;
  const [y, m, d] = safeYmd.split('-').map((n) => parseInt(n, 10));
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return null;
  const last = new Date(y, m - 1, d, 12, 0, 0);
  if (Number.isNaN(last.getTime())) return null;

  // Compare against local "today" (Lima) at noon to avoid TZ/DST drift.
  const todayYmd = formatLocalIsoDate(now);
  const [ty, tm, td] = todayYmd.split('-').map((n) => parseInt(n, 10));
  const todayNoon = new Date(ty, (tm || 1) - 1, td || 1, 12, 0, 0);
  if (Number.isNaN(todayNoon.getTime())) return null;

  const diff = Math.round((todayNoon.getTime() - last.getTime()) / 86400000);
  if (!Number.isFinite(diff)) return null;
  return Math.max(0, diff);
};

const normalizeServiceToken = (value: unknown): string =>
  normalizeText(value)
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const getAppointmentServiceHint = (apt: any): string => {
  const parts = [
    apt?.customDetails?.system,
    apt?.serviceName,
    apt?.promoDesignTitle,
    apt?.serviceType,
    apt?.removalDetails?.type,
    apt?.notes,
  ];
  return normalizeServiceToken(parts.filter(Boolean).join(' '));
};

const hasAny = (hint: string, patterns: RegExp[]): boolean => patterns.some((p) => p.test(hint));

export const isSystemServiceAppointment = (apt: any): boolean => {
  if (!apt) return false;
  if (String(apt?.serviceType || '').toLowerCase() === 'removal') return false;
  if (String(apt?.serviceType || '').toLowerCase() === 'press_on' || apt?.pressOnDetails) return false;

  const rawSystem = normalizeServiceToken(apt?.customDetails?.system);
  const hint = getAppointmentServiceHint(apt);

  // Explicit system markers (includes SOFTGEL / Softgel / Soft Gel / Acrilicas / Polygel / Builder Gel / Rubber)
  const isAcrylic = hasAny(`${rawSystem} ${hint}`, [/\bacrilic/, /\bacril/]);
  const isSoftgel = hasAny(`${rawSystem} ${hint}`, [/\bsoft\s*gel\b/, /\bsoftgel\b/]);
  const isPolygel = hasAny(`${rawSystem} ${hint}`, [/\bpolygel\b/, /\bpoly\s*gel\b/]);
  const isBuilder = hasAny(`${rawSystem} ${hint}`, [/\bbuilder\b/]);
  const isRubber = hasAny(`${rawSystem} ${hint}`, [/\brubber\b/]);

  if (isAcrylic || isSoftgel || isPolygel || isBuilder || isRubber) return true;

  // System promotions (exclude simple esmaltado-only promotions)
  if (String(apt?.serviceType || '').toLowerCase() === 'promotion') {
    const isSimpleEsmaltado =
      /(\besmaltado\b|\besmalte\b).*(\bsimple\b|\bgel simple\b)?/.test(hint) &&
      !hasAny(hint, [/\bsoft\s*gel\b/, /\bsoftgel\b/, /\bpolygel\b/, /\bbuilder\b/, /\bacril/, /\brubber\b/]);
    return !isSimpleEsmaltado;
  }

  // Generic fallback for named system services
  if (hasAny(hint, [/\bsoft\s*gel\b/, /\bsoftgel\b/, /\bpolygel\b/, /\bbuilder\b/, /\bacril/, /\brubber\b/])) {
    return true;
  }

  return false;
};

export const getSystemServiceLabel = (apt: any): string => {
  const rawSystem = normalizeServiceToken(apt?.customDetails?.system);
  const hint = getAppointmentServiceHint(apt);
  if (/\bacril/.test(`${rawSystem} ${hint}`)) return 'Acrílicas';
  if (/\bsoft\s*gel\b|\bsoftgel\b/.test(`${rawSystem} ${hint}`)) return 'Soft Gel';
  if (/\bpolygel\b|\bpoly\s*gel\b/.test(`${rawSystem} ${hint}`)) return 'Polygel';
  if (/\bbuilder\b/.test(`${rawSystem} ${hint}`)) return 'Builder Gel';
  if (/\brubber\b/.test(`${rawSystem} ${hint}`)) return 'Rubber';
  if (String(apt?.serviceType || '').toLowerCase() === 'promotion') return 'Sistema (promoción)';
  return 'tu último sistema';
};

export const isSameClientAppointment = (apt: any, user: any): boolean => {
  if (!apt || !user) return false;
  const currentId = String(user?.id || '').trim();
  const aptUserId = String(apt?.userId || apt?.user_id || '').trim();
  if (currentId && aptUserId && aptUserId === currentId) return true;

  const currentEmail = normalizeText(user?.email);
  const aptEmail = normalizeText(apt?.clientEmail || apt?.email);
  if (currentEmail && aptEmail && aptEmail === currentEmail) return true;

  const currentPhone = digitsOnly(user?.phone);
  const aptPhone = digitsOnly(apt?.clientPhone || apt?.phone);
  if (currentPhone && aptPhone) {
    const c9 = currentPhone.slice(-9);
    const a9 = aptPhone.slice(-9);
    if ((c9 && a9 && c9 === a9) || aptPhone.endsWith(currentPhone) || currentPhone.endsWith(aptPhone)) return true;
  }

  const currentName =
    normalizeText(`${user?.firstName || ''} ${user?.lastName || ''}`) || normalizeText(user?.name);
  const aptName = normalizeText(apt?.clientName || apt?.name);
  if (currentName && aptName && aptName === currentName) return true;

  return false;
};

const getApptKey = (apt: any): string => {
  const id = String(apt?.id || '').trim();
  if (id) return `id:${id}`;
  const code = String(apt?.code || '').trim();
  const date = extractAppointmentDateYmd(apt?.date);
  const time = normalizeText(apt?.timeSlot);
  const name = normalizeText(apt?.clientName);
  const service = normalizeText(apt?.serviceName || apt?.promoDesignTitle);
  return `f:${code}|${date}|${time}|${name}|${service}`;
};

const safeReadLocalStorageAppointments = (): any[] => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(APPOINTMENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const unifyAppointmentSources = (...sources: Array<any[] | null | undefined>): any[] => {
  const map = new Map<string, any>();
  for (const src of sources) {
    if (!Array.isArray(src)) continue;
    for (const apt of src) {
      if (!apt || typeof apt !== 'object') continue;
      const key = getApptKey(apt);
      if (!key) continue;
      const prev = map.get(key);
      if (!prev) {
        map.set(key, apt);
        continue;
      }
      // Merge defensively: keep non-empty fields, prefer newer updatedAt/createdAt.
      const prevUpdated = String(prev?.updatedAt || prev?.createdAt || '');
      const nextUpdated = String(apt?.updatedAt || apt?.createdAt || '');
      const preferNext = nextUpdated.localeCompare(prevUpdated) >= 0;
      map.set(key, { ...(preferNext ? prev : apt), ...(preferNext ? apt : prev) });
    }
  }
  return Array.from(map.values());
};

export interface LastAttendedSystemAppointmentResult {
  appointment: any | null;
  dateYmd: string;
  elapsedDays: number | null;
  systemLabel: string;
}

export const getLastAttendedSystemAppointment = (params: {
  appointments?: any[] | null;
  currentUser?: any | null;
  extraSources?: Array<any[] | null | undefined>;
  now?: Date;
}): LastAttendedSystemAppointmentResult => {
  const { appointments, currentUser, extraSources = [], now = new Date() } = params;
  const localFallback = safeReadLocalStorageAppointments();
  const unified = unifyAppointmentSources(appointments || [], localFallback, ...extraSources);

  const eligible = unified.filter((apt: any) => {
    if (!currentUser) return false;
    if (!isSameClientAppointment(apt, currentUser)) return false;
    if (!isAttendedAppointment(apt)) return false;
    if (!isSystemServiceAppointment(apt)) return false;
    return Boolean(extractAppointmentDateYmd(apt?.date));
  });

  eligible.sort((a: any, b: any) => {
    const da = extractAppointmentDateYmd(a?.date);
    const db = extractAppointmentDateYmd(b?.date);
    if (db !== da) return db.localeCompare(da);
    const ta = normalizeText(a?.timeSlot);
    const tb = normalizeText(b?.timeSlot);
    if (tb !== ta) return tb.localeCompare(ta);
    const ua = String(a?.updatedAt || a?.createdAt || '');
    const ub = String(b?.updatedAt || b?.createdAt || '');
    return ub.localeCompare(ua);
  });

  const appointment = eligible[0] || null;
  const dateYmd = extractAppointmentDateYmd(appointment?.date);
  const elapsedDays = appointment ? calcElapsedDaysFromYmd(dateYmd, now) : null;
  const systemLabel = appointment ? getSystemServiceLabel(appointment) : '';
  return { appointment, dateYmd, elapsedDays, systemLabel };
};
