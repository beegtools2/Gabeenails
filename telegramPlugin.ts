import type { Plugin } from 'vite';
import { readJsonBody, sendJson, type ApiRequest, type ApiResponse } from './server/http.ts';
import { getTelegramService } from './server/telegram.ts';

/**
 * Puente de ventas Gabee Studio <-> Telegram.
 * La lógica vive en `server/telegram.ts` y se reutiliza tanto aquí (dev/preview)
 * como en las Vercel Functions de `/api/telegram/*`.
 */
export function telegramSalesPlugin(): Plugin {
  const service = getTelegramService();

  const handler = (req: ApiRequest, res: ApiResponse, next: () => void) => {
    const url = req.url ? req.url.split('?')[0] : '';

    if (url === '/api/telegram/status' && req.method === 'GET') {
      sendJson(res, 200, service.status());
      return;
    }

    if (url === '/api/telegram/actions' && req.method === 'GET') {
      void (async () => {
        sendJson(res, 200, await service.actions());
      })();
      return;
    }

    if (url === '/api/telegram/webhook' && req.method === 'POST') {
      void (async () => {
        try {
          const { data } = await readJsonBody(req);
          await service.handleUpdate(data);
          sendJson(res, 200, { success: true });
        } catch (err: any) {
          sendJson(res, 200, {
            success: false,
            error: err?.message || 'No se pudo procesar el update de Telegram.',
          });
        }
      })();
      return;
    }

    if (url === '/api/telegram/store-order' && req.method === 'POST') {
      void service.notifyStoreOrder(req, res);
      return;
    }

    if (url === '/api/telegram/recharge' && req.method === 'POST') {
      void service.notifyRecharge(req, res);
      return;
    }

    if (url === '/api/telegram/appointment' && req.method === 'POST') {
      void service.notifyAppointment(req, res);
      return;
    }

    next();
  };

  return {
    name: 'telegram-sales-api',
    configureServer(server) {
      server.middlewares.use(handler);
      service.startPolling();
      if (!service.status().configured) {
        console.warn('[Telegram] TELEGRAM_BOT_TOKEN no configurado: las notificaciones están desactivadas.');
      }
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler);
      service.startPolling();
    },
    buildEnd() {
      service.stopPolling();
    },
  };
}
