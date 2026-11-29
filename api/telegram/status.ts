import type { ApiRequest, ApiResponse } from '../../server/http';
import { methodNotAllowed, sendHandlerError, sendJson } from '../../server/http';
import { getTelegramService } from '../../server/telegram';

export default function handler(req: ApiRequest, res: ApiResponse): void {
  try {
    if (req.method !== 'GET') {
      methodNotAllowed(res, 'GET');
      return;
    }
    sendJson(res, 200, getTelegramService().status());
  } catch (err) {
    sendHandlerError(res, err, 'No se pudo consultar el estado de Telegram.');
  }
}
