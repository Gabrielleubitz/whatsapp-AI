/**
 * Per-chat activation toggle for WhatsApp Auto-Reply.
 * When enabled=false (default), the bot only responds to activate/deactivate/status commands.
 * When enabled=true, the bot forwards messages to the OpenClaw agent and replies.
 *
 * Persistence: single JSON file under state dir (MVP). Survives restarts.
 */

import fs from "node:fs";
import path from "node:path";
import { resolveStateDir } from "../config/paths.js";

const FILENAME = "whatsapp-activation.json";

export type ChatActivationEntry = {
  chatId: string;
  enabled: boolean;
  updatedAt: number;
};

type Store = Record<string, { enabled: boolean; updatedAt: number }>;

function getStorePath(): string {
  const stateDir = resolveStateDir();
  return path.join(stateDir, FILENAME);
}

function readStore(): Store {
  const filePath = getStorePath();
  try {
    const raw = fs.readFileSync(filePath, "utf-8");
    const data = JSON.parse(raw) as Store;
    return typeof data === "object" && data !== null ? data : {};
  } catch {
    return {};
  }
}

function writeStore(store: Store): void {
  const filePath = getStorePath();
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(filePath, JSON.stringify(store, null, 2), "utf-8");
}

/**
 * Get whether auto-reply is enabled for this WhatsApp chat (JID or E.164 conversation id).
 */
export function getActivationEnabled(chatId: string): boolean {
  const store = readStore();
  const entry = store[chatId];
  return entry?.enabled === true;
}

/**
 * Set activation for a chat. Persists immediately.
 */
export function setActivationEnabled(chatId: string, enabled: boolean): void {
  const store = readStore();
  store[chatId] = { enabled, updatedAt: Date.now() };
  writeStore(store);
}

/**
 * List all chats that have enabled=true (for admin API).
 */
export function listActiveChats(): ChatActivationEntry[] {
  const store = readStore();
  return Object.entries(store)
    .filter(([, v]) => v.enabled === true)
    .map(([chatId, v]) => ({ chatId, enabled: v.enabled, updatedAt: v.updatedAt }));
}

/**
 * List all chats with their activation state (for admin API).
 */
export function listAllChats(): ChatActivationEntry[] {
  const store = readStore();
  return Object.entries(store).map(([chatId, v]) => ({
    chatId,
    enabled: v.enabled,
    updatedAt: v.updatedAt,
  }));
}
