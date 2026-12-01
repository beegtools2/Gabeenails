/**
 * Renderiza una plantilla de WhatsApp reemplazando las etiquetas dinámicas {var}
 * con los valores reales. Si la plantilla está vacía, devuelve null para que
 * el caller use su fallback por defecto.
 */
export function renderWhatsAppTemplate(
  template: string | undefined | null,
  vars: Record<string, string>,
  omitEmptyLinesFor: string[] = []
): string | null {
  if (!template || !template.trim()) return null;
  // Si una línea solo aplica cuando su variable tiene valor (p. ej.datos de la 2.ª clienta),
  // se elimina completa en lugar de dejar "Etiqueta:" en blanco.
  let renderedLines = template.split('\n');
  if (omitEmptyLinesFor.length > 0) {
    renderedLines = renderedLines.filter((line) => {
      const relevant = omitEmptyLinesFor.filter((key) => line.includes(`{${key}}`));
      if (relevant.length === 0) return true;
      return relevant.some((key) => String(vars[key] ?? '').trim() !== '');
    });
  }
  let out = renderedLines.join('\n');
  for (const key of Object.keys(vars)) {
    const val = vars[key] ?? '';
    out = out.split(`{${key}}`).join(val);
  }
  // Cualquier etiqueta no provista se deja vacía en vez de mostrarse literal.
  return out.replace(/\{[a-zA-Z0-9_]+\}/g, '');
}

/**
 * Devuelve la plantilla correspondiente al flujo, con fallback vacío.
 */
export function getWhatsAppTemplate(settings: any, flow: string): string | undefined {
  switch (flow) {
    case 'nuestros_servicios':
      return settings?.waTemplateNuestrosServicios;
    case 'retiro':
      return settings?.waTemplateRetiro;
    case 'esmaltado':
      return settings?.waTemplateEsmaltado;
    case 'catalogo_presson':
      return settings?.waTemplateCatalogoPressOn;
    case 'pedido_personalizado':
      return settings?.waTemplatePedidoPersonalizado;
    case 'promo_sistemas':
      return settings?.waTemplatePromoSistemas;
    case 'promo_sistemas_2x1':
      return settings?.waTemplatePromoSistemas2x1;
    case 'promo_presson':
      return settings?.waTemplatePromoPressOn;
    case 'promo_presson_2x1':
      return settings?.waTemplatePromoPressOn2x1;
    default:
      return undefined;
  }
}

/** Variables exclusivas de la segunda clienta en plantillas 2x1 de sistemas. */
export const TWO_FOR_ONE_WHATSAPP_VARIABLES = ['cliente_2', 'whatsapp_2', 'nivel_2'];

/** En sistemas 2x1 la línea del sistema de la Clienta 2 también se omite si está vacía. */
export const SYSTEMS_DUO_WHATSAPP_VARIABLES = [...TWO_FOR_ONE_WHATSAPP_VARIABLES, 'servicio_2'];

/** Variables del segundo set en plantillas Press On Duo 2x1. */
export const PRESS_ON_DUO_WHATSAPP_VARIABLES = ['servicio_2', 'talla_2'];

/** Indica si el flujo corresponde a una promoción 2x1 (sistemas o Press On). */
export function isTwoForOneWhatsAppFlow(flow: string): boolean {
  return flow === 'promo_sistemas_2x1' || flow === 'promo_presson_2x1';
}

/** Variables opcionales cuyas líneas se omiten según el flujo 2x1. */
export function getDuoOmitVariables(flow: string): string[] {
  if (flow === 'promo_sistemas_2x1') return SYSTEMS_DUO_WHATSAPP_VARIABLES;
  if (flow === 'promo_presson_2x1') return PRESS_ON_DUO_WHATSAPP_VARIABLES;
  return [];
}
