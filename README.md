# WhatsApp AI – Auto-Reply (per-chat activation) for OpenClaw

This repo contains the **WhatsApp Auto-Reply Assistant** changes that add a per-chat activation toggle to [OpenClaw](https://github.com/openclaw/openclaw).

- **Apply these files** into a clone of `openclaw/openclaw` at the paths shown below.
- Full deployment and testing steps: **[README-WHATSAPP-AUTO-REPLY.md](./README-WHATSAPP-AUTO-REPLY.md)**.

## File layout (paths relative to OpenClaw repo root)

| Path | Description |
|------|-------------|
| `README-WHATSAPP-AUTO-REPLY.md` | Deployment, env, testing checklist |
| `src/web/whatsapp-activation-store.ts` | Per-chat activation persistence |
| `src/web/auto-reply/monitor/on-message.ts` | Activation commands + gating |
| `src/web/auto-reply/monitor/process-message.ts` | LLM failure user message |
| `src/gateway/server/whatsapp-admin-http.ts` | Admin HTTP API |
| `src/gateway/server-http.ts` | Gateway HTTP wiring |
| `src/gateway/server-runtime-state.ts` | Admin handler + token env |

Clone OpenClaw, then copy these files over the same paths and build.
