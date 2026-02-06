/**
 * Minimal admin HTTP API for WhatsApp per-chat activation.
 * Requires Authorization: Bearer <ADMIN_TOKEN> (env: OPENCLAW_WHATSAPP_ADMIN_TOKEN or WHATSAPP_ADMIN_TOKEN).
 * Endpoints:
 *   GET  /admin/whatsapp/chats     -> list chats with enabled=true and updatedAt
 *   POST /admin/whatsapp/chats/:chatId/enable
 *   POST /admin/whatsapp/chats/:chatId/disable
 */

import type { IncomingMessage, ServerResponse } from "node:http";
import {
  getActivationEnabled,
  listActiveChats,
  setActivationEnabled,
} from "../../web/whatsapp-activation-store.js";
import { getBearerToken } from "../http-utils.js";
import { sendJson, sendUnauthorized } from "../http-common.js";

const ADMIN_PREFIX = "/admin/whatsapp";

export type WhatsAppAdminHandlerOptions = {
  adminToken: string | undefined;
};

export function createWhatsAppAdminRequestHandler(
  opts: WhatsAppAdminHandlerOptions,
): (req: IncomingMessage, res: ServerResponse) => Promise<boolean> {
  const { adminToken } = opts;
  return async (req: IncomingMessage, res: ServerResponse): Promise<boolean> => {
    const url = new URL(req.url ?? "/", "http://localhost");
    if (!url.pathname.startsWith(ADMIN_PREFIX)) {
      return false;
    }
    if (!adminToken || adminToken.length === 0) {
      sendUnauthorized(res);
      return true;
    }
    const token = getBearerToken(req);
    if (token !== adminToken) {
      sendUnauthorized(res);
      return true;
    }
    const pathTail = url.pathname.slice(ADMIN_PREFIX.length).replace(/^\/+/, "");
    if (pathTail === "chats" && req.method === "GET") {
      const chats = listActiveChats();
      sendJson(res, 200, { chats });
      return true;
    }
    const chatsMatch = pathTail.match(/^chats\/(.+?)\/(enable|disable)$/);
    if (chatsMatch && req.method === "POST") {
      const chatId = decodeURIComponent(chatsMatch[1]);
      const action = chatsMatch[2];
      if (!chatId) {
        sendJson(res, 400, { ok: false, error: "missing chatId" });
        return true;
      }
      setActivationEnabled(chatId, action === "enable");
      const enabled = getActivationEnabled(chatId);
      sendJson(res, 200, { ok: true, chatId, enabled });
      return true;
    }
    sendJson(res, 404, { ok: false, error: "Not Found" });
    return true;
  };
}
