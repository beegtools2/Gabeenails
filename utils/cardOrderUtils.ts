/** Secciones del panel Admin cuyo orden de tarjetas se controla de forma independiente. */
export type CardOrderSection = 'promos' | 'pressOn' | 'services' | 'inventory' | 'courses';

export type CardOrders = Record<CardOrderSection, string[]>;

const SECTIONS: CardOrderSection[] = ['promos', 'pressOn', 'services', 'inventory', 'courses'];

export const createEmptyCardOrders = (): CardOrders => ({
  promos: [],
  pressOn: [],
  services: [],
  inventory: [],
  courses: [],
});

/** Normaliza valores guardados (localStorage/Supabase) sin tocar los datos de los items. */
export const normalizeCardOrders = (value: unknown): CardOrders => {
  const result = createEmptyCardOrders();
  if (!value || typeof value !== 'object') return result;

  const raw = value as Record<string, unknown>;
  SECTIONS.forEach((section) => {
    const list = raw[section];
    if (Array.isArray(list)) {
      result[section] = Array.from(
        new Set(list.filter((id): id is string => typeof id === 'string' && id.length > 0))
      );
    }
  });
  return result;
};

export const hasAnyCardOrder = (orders: CardOrders): boolean =>
  SECTIONS.some((section) => orders[section]?.length > 0);

/**
 * Aplica el orden guardado a una lista. Los items que aún no están en el mapa
 * (por ejemplo, recién creados) se conservan al final, en su orden original.
 */
export const sortByCardOrder = <T extends { id: string }>(
  items: T[],
  section: CardOrderSection,
  orders: CardOrders
): T[] => {
  const saved = orders?.[section] || [];
  if (saved.length === 0) return [...items];

  const positions = new Map(saved.map((id, index) => [id, index] as const));
  return [...items].sort((a, b) => {
    const aPos = positions.get(a.id);
    const bPos = positions.get(b.id);
    if (aPos === undefined && bPos === undefined) return 0;
    if (aPos === undefined) return 1;
    if (bPos === undefined) return -1;
    return aPos - bPos;
  });
};
