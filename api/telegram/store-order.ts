import type { ApiRequest, ApiResponse } from '../../server/http';
import { methodNotAllowed, sendHandlerError } from '../../server/http';
import { getTelegramService } from '../../server/telegram';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  try {
    if (req.method !== 'POST') {
      methodNotAllowed(res, 'POST');
      return;
    }
    await getTelegramService().notifyStoreOrder(req, res);
  } catch (err) {
    sendHandlerError(res, err, 'No se pudo notificar la compra en Telegram.');
  }
}
