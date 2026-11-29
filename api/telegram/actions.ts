import type { ApiRequest, ApiResponse } from '../../server/http.ts';
import { methodNotAllowed, sendHandlerError, sendJson } from '../../server/http.ts';
import { getTelegramService } from '../../server/telegram.ts';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  try {
    if (req.method !== 'GET') {
      methodNotAllowed(res, 'GET');
      return;
    }
    const service = getTelegramService();
    // Sustituye al intervalo del plugin de Vite: el frontend ya consulta este endpoint.
    // El polling no bloquea; las decisiones se leen de Supabase para que funcione
    // aunque otro invocation haya procesado el clic del botón.
    void service.pollOnceThrottled();
    sendJson(res, 200, await service.actions());
  } catch (err) {
    sendHandlerError(res, err, 'No se pudieron leer las decisiones de Telegram.');
  }
}
