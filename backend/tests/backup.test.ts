import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { getPlatformProxy } from "wrangler";
import worker from "../src/index";
import type { Bindings } from "../src/models/db";
import { encryptBackup, decryptBackup } from "../../frontend/src/lib/backupFile";

test("备份密码、完整性与随机盐", async () => {
  const data = { name: "测试服务器", token: crypto.randomUUID() };
  const passphrase = crypto.randomUUID();
  const file = await encryptBackup(data, passphrase);
  const bytes = new Uint8Array(await file.arrayBuffer());
  assert.notDeepEqual(bytes, new Uint8Array(await (await encryptBackup(data, passphrase)).arrayBuffer()));
  assert.deepEqual(await decryptBackup(file, passphrase), data);
  await assert.rejects(decryptBackup(file, "wrong"), /decryptError/);
  bytes[bytes.length - 1] ^= 1;
  await assert.rejects(decryptBackup(new Blob([bytes]), passphrase), /decryptError/);
});

test("本地 D1：导出、分片、原子恢复、旧会话撤销及精简恢复", async (t) => {
  const proxy = await getPlatformProxy<Bindings>({
    configPath: fileURLToPath(new URL("../../wrangler.toml", import.meta.url)),
    persist: false,
    experimental: { remoteBindings: false },
  });
  t.after(() => proxy.dispose());
  const env = {
    ...proxy.env,
    JWT_SECRET: randomBytes(32).toString("hex"),
    AGENT_SECRET: randomBytes(32).toString("hex"),
  };
  const password = "admin123";
  let token = "";
  async function post(path: string, body: object, status = 200) {
    const response = await worker.fetch(new Request("http://localhost/api/" + path, {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }), env, proxy.ctx);
    assert.equal(response.status, status);
    if (status === 200) return response.json();
  }
  async function login() {
    token = (await post("auth/login", { username: "admin", password })).token;
  }
  const read = (mode = "full") => post("backups", { action: "export", mode, password });
  await post("backups", { action: "export", mode: "full", password }, 401);
  await login();
  const db = env.DB;
  await db.prepare(`INSERT INTO users (username, password, role, created_at, updated_at)
    SELECT 'reader', password, 'user', created_at, updated_at FROM users WHERE id = 1`).run();
  token = (await post("auth/login", { username: "reader", password })).token;
  await post("backups", { action: "export", mode: "full", password }, 403);
  await login();
  await post("backups", { action: "export", mode: "full", password: "wrong" }, 403);
  const original = await read();
  const incompatible = structuredClone(original);
  incompatible.columns.agents.pop();
  await post("backups", { action: "preview", snapshot: incompatible }, 400);
  await db.prepare(`INSERT INTO agents
    (id, name, token, created_by, created_at, updated_at, group_name, sort_order)
    VALUES (42, '测试主机', ?, 1, '2026', '2026', '香港', 9)`).bind(crypto.randomUUID()).run();
  await db.prepare(`INSERT INTO agent_metrics_24h (agent_id, cpu_usage)
    SELECT 42, value FROM json_each(?)`).bind(JSON.stringify(Array.from({ length: 501 }, (_, i) => i / 10))).run();
  const snapshot = await read();
  const compact = await read("compact");
  const name = "agent_metrics_24h";
  assert.equal(snapshot.history[name].count, 501);
  assert.equal(compact.history[name].count, 0);
  const page = (after: number) => post("backups", { action: "history", name, after, end: 501 });
  const first = await page(0);
  const last = await page(500);
  assert.equal(first.length, 500);
  assert.equal(last.length, 1);

  const id = crypto.randomUUID();
  const restore = (data: object, status = 200) => post("backups", {
    action: "restore", id, snapshot: data, password, confirm: "REPLACE",
  }, status);
  await restore(original);
  await post("backups", { action: "export", mode: "full", password }, 401);
  await login();
  await post("backups", { action: "preview", snapshot });
  await post("backups", { action: "stage", name, part: 0, id, rows: first });
  await restore(snapshot, 500);
  assert.deepEqual((await read()).data, original.data);
  await post("backups", { action: "stage", name, part: 1, id, rows: last });
  const broken = structuredClone(snapshot);
  broken.data.status_page_agents.push({ config_id: 1, agent_id: 100 });
  await restore(broken, 500);
  assert.deepEqual((await read()).data, original.data);

  await restore(snapshot);
  await login();
  assert.deepEqual((await read()).data, snapshot.data);
  assert.deepEqual(await page(500), last);
  await restore(compact);
  await login();
  assert.deepEqual((await read()).history, compact.history);
  assert.deepEqual((await read()).data.agents, snapshot.data.agents);
});
