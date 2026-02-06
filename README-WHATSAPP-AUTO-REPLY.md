# WhatsApp Auto-Reply Assistant (per-chat activation)

MVP implementation on OpenClaw: the bot **does not** auto-reply by default. Users send **activate** (or **/activate**) in a chat to turn on replies for that chat, and **deactivate** to turn them off.

---

## 1. What was built

- **Activation store**  
  Per-chat on/off state stored in `~/.openclaw/whatsapp-activation.json` (or `$OPENCLAW_STATE_DIR/whatsapp-activation.json`). Survives restarts.

- **Message handler**  
  In the WhatsApp channel pipeline:
  - **Activation commands** (always handled): `activate`, `/activate`, `bot on`, `start bot` → enable; `deactivate`, `/deactivate`, `bot off`, `stop bot` → disable; `status`, `/status` → reply with enabled/disabled.
  - **Non-command**: if chat is **not** active → ignore (no reply). If **active** → forward to OpenClaw agent and reply.
  - Guardrails: groups still follow existing OpenClaw group gating; echo/duplicate protection unchanged; on LLM failure the bot replies with “Sorry—something went wrong.”

- **Admin HTTP API** (optional)  
  - `GET /admin/whatsapp/chats` → list chats with `enabled: true` and `updatedAt`.
  - `POST /admin/whatsapp/chats/:chatId/enable`
  - `POST /admin/whatsapp/chats/:chatId/disable`  
  Auth: `Authorization: Bearer <ADMIN_TOKEN>`. Token from env (see below).

---

## 2. Where the code lives (OpenClaw repo)

All changes are in the cloned **openclaw** repo (e.g. under `Assistant/openclaw/` or your server copy):

| What | Path |
|------|------|
| Activation store | `src/web/whatsapp-activation-store.ts` |
| Command handling + gating | `src/web/auto-reply/monitor/on-message.ts` |
| LLM failure reply | `src/web/auto-reply/monitor/process-message.ts` |
| Admin HTTP handler | `src/gateway/server/whatsapp-admin-http.ts` |
| Gateway wiring | `src/gateway/server-http.ts`, `src/gateway/server-runtime-state.ts` |

---

## 3. Deployment on your server (209.38.42.80 / openclaw.ai)

**Step 0 – Inspect the server (run these via SSH)**

```bash
ssh root@209.38.42.80

uname -a
pwd
whoami
ls -la

# Find OpenClaw
ls /opt
ls /srv
ls /var/www
find / -maxdepth 4 -type d -iname "*openclaw*" 2>/dev/null

# Docker vs systemd
docker ps
docker compose ls || true
systemctl list-units --type=service | grep -i claw || true
ps aux | grep -i claw | head

# Logs
journalctl -u openclaw --no-pager -n 100 || true
```

Use the result to decide:
- **Docker Compose** → apply code/build and use `docker compose` (see below).
- **systemd** → apply code/build and use `systemctl` and the same env vars.

**Step 1 – Get the code onto the server**

- Either clone/copy the **modified** OpenClaw repo (with the files above) onto the server, or apply the same patches to the existing OpenClaw install.

**Step 2 – Build (if from source)**

```bash
cd /path/to/openclaw
pnpm install
pnpm build
```

**Step 3 – Config and env**

- **Activation persistence**  
  Stored under the OpenClaw state dir. With Docker, ensure the state dir is mounted (e.g. `OPENCLAW_CONFIG_DIR` or `~/.openclaw` → `/home/node/.openclaw` in the container) so `whatsapp-activation.json` is on a persistent volume.

- **WhatsApp session**  
  Keep the existing WhatsApp auth/session volume so pairing survives restarts (same as current OpenClaw Docker/docs).

- **Admin API token** (optional)  
  Set one of:
  - `OPENCLAW_WHATSAPP_ADMIN_TOKEN=<secret>`
  - `WHATSAPP_ADMIN_TOKEN=<secret>`  
  If neither is set, admin routes respond 401. Do **not** commit these to git; use server env or a local `.env` that is not in the repo.

**If using Docker Compose**

- Add env to the gateway service, e.g. in `docker-compose.yml` or an override:

```yaml
environment:
  OPENCLAW_WHATSAPP_ADMIN_TOKEN: ${OPENCLAW_WHATSAPP_ADMIN_TOKEN}
  # ... existing vars ...
```

- Ensure:
  - WhatsApp credentials/session volume is mounted (see OpenClaw Docker docs).
  - State dir (where `whatsapp-activation.json` is written) is on a persistent volume.

**If using systemd**

- Put the same env in the service file or in an `EnvironmentFile` (e.g. `/etc/openclaw/env`) and ensure the process can write to `~/.openclaw` (or `$OPENCLAW_STATE_DIR`).

**Step 4 – Restart**

- **Docker:**  
  `docker compose down && docker compose up -d`  
  (or `docker compose restart openclaw-gateway` if you only restart the gateway.)

- **systemd:**  
  `sudo systemctl restart openclaw`  
  (or the exact service name you found in Step 0.)

---

## 4. Commands to run on the server

- **Restart gateway (Docker):**  
  `docker compose restart openclaw-gateway`  
  (from the compose project directory.)

- **Restart (systemd):**  
  `sudo systemctl restart openclaw`

- **View gateway logs (Docker):**  
  `docker compose logs -f openclaw-gateway`

- **View logs (systemd):**  
  `journalctl -u openclaw -f --no-pager`

- **WhatsApp pairing / QR:**  
  Use OpenClaw’s normal WhatsApp linking (e.g. Control UI or `openclaw channels login`). If the process logs a QR or pairing URL, use that; otherwise follow [OpenClaw WhatsApp docs](https://docs.openclaw.ai/channels/whatsapp).  
  After pairing, the session is stored in the mounted credentials dir; activation state is in `whatsapp-activation.json` in the state dir.

---

## 5. Verify it’s working

1. **Pair WhatsApp**  
   Link the device (QR or existing session). Confirm the gateway is connected (logs or Control UI).

2. **From another phone, message the linked number:**
   - Send **status** → bot replies that it’s disabled.
   - Send **hello** → no reply.
   - Send **activate** → bot replies with “✅ Bot enabled for this chat.”
   - Send **hello** → bot replies (via OpenClaw agent).
   - Send **deactivate** → bot replies “🛑 Bot disabled for this chat.”
   - Send **hello** → no reply.

3. **Restart the service**  
   - WhatsApp should stay paired (session volume).  
   - Activation state should persist (state dir with `whatsapp-activation.json`).  
   - Repeat “status” / “activate” / “hello” in the same chat to confirm.

4. **Admin API (if token set):**
   - `curl -s -H "Authorization: Bearer $ADMIN_TOKEN" http://localhost:18789/admin/whatsapp/chats`  
   - You should see `{ "chats": [ ... ] }` with active chats and `updatedAt`.

---

## 6. What to try first

1. SSH into the server and run **Step 0** to confirm how OpenClaw is running (Docker vs systemd) and where it lives.
2. Deploy the code and env (activation store uses state dir; no extra DB).
3. Restart the gateway and pair WhatsApp if not already.
4. From another phone: **status** → **activate** → **hello** → **deactivate** → **hello**.
5. Restart once and confirm pairing + activation state persist.

---

## 7. Optional: allowlist and reply delay

The current MVP does not include:

- **Allowlist:** `WHATSAPP_ALLOWLIST=+15551231234,+972...`  
  To add it, you’d gate in the same place as activation (e.g. in `on-message.ts` or access-control): if allowlist is set, only those numbers can use the bot (and still need to send **activate** per chat).

- **Reply delay:** 300–900 ms before sending the reply.  
  You could add a short `setTimeout` or `sleep` before calling `deliver` in the auto-reply path.

These can be added later without changing the activation store or admin API.
