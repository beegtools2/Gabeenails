import type { ApiRequest, ApiResponse } from '../../server/http.ts';
import { methodNotAllowed, sendHandlerError } from '../../server/http.ts';
import { getTelegramService } from '../../server/telegram.ts';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  try {
    if (req.method !== 'POST') {
      methodNotAllowed(res, 'POST');
      return;
    }
    await getTelegramService().notifyAppointment(req, res);
  } catch (err) {
    sendHandlerError(res, err, 'No se pudo notificar la cita/pedido en Telegram.');
  }
}
