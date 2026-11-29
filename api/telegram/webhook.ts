import type { ApiRequest, ApiResponse } from '../../server/http.ts';
import { methodNotAllowed, readJsonBody, sendJson } from '../../server/http.ts';
import { getTelegramService } from '../../server/telegram.ts';

/**
 * Webhook de Telegram. Recibe callback_query de los botones ACEPTAR/RECHAZAR
 * y mensajes (/start para vincular el chat). Se registra automáticamente con
 * `setWebhook` usando APP_URL cuando la app corre en Vercel.
 */
export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method !== 'POST') {
    methodNotAllowed(res, 'POST');
    return;
  }
  try {
    const { data } = await readJsonBody(req);
    await getTelegramService().handleUpdate(data);
    // Telegram espera 200: si respondemos error, reintentaría el mismo update.
    sendJson(res, 200, { success: true });
  } catch (err: any) {
    console.error('[Telegram · Webhook] Excepción:', err);
    sendJson(res, 200, {
      success: false,
      error: err?.message || 'No se pudo procesar el update de Telegram.',
    });
  }
}
