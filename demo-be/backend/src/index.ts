import express from "express";
import cors from "cors";
import { Pool } from "pg";
import Redis from "ioredis";

const app = express();
const PORT = Number(process.env.PORT) || 4000;

app.use(cors());
app.use(express.json());

// Connect to demo-db's PostgreSQL
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// Connect to demo-db's Redis
const redis = new Redis(process.env.REDIS_URL || "redis://localhost:6379", {
  maxRetriesPerRequest: 3,
  retryStrategy: (times) => Math.min(times * 200, 2000),
});

// Auto-create table with retry (wait for DB to be ready)
async function initDB(retries = 10): Promise<void> {
  for (let i = 0; i < retries; i++) {
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS guestbook (
          id SERIAL PRIMARY KEY,
          name VARCHAR(100) NOT NULL,
          message TEXT NOT NULL,
          created_at TIMESTAMPTZ DEFAULT NOW()
        )
      `);
      console.log("✅ Connected to demo-db-postgres — table ready");
      return;
    } catch (e: any) {
      console.log(`⏳ Waiting for demo-db-postgres (${i + 1}/${retries})`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}
initDB();

// Health — shows connections to external DB & Redis
app.get("/health", async (_req, res) => {
  let dbOk = false, dbInfo = "";
  let redisOk = false, redisInfo = "";
  try {
    const r = await pool.query("SELECT version()");
    dbOk = true;
    dbInfo = r.rows[0].version.split(",")[0];
  } catch {}
  try {
    await redis.ping();
    redisOk = true;
    redisInfo = `keys: ${await redis.dbsize()}`;
  } catch {}
  res.json({
    ok: true,
    service: "demo-be (standalone)",
    note: "DB & Redis อยู่คนละ app (demo-db)",
    timestamp: new Date().toISOString(),
    connections: {
      database: { ok: dbOk, host: "demo-db-postgres", info: dbInfo || "not connected" },
      redis: { ok: redisOk, host: "demo-db-redis", info: redisInfo || "not connected" },
    },
  });
});

// Guestbook GET (with Redis cache)
app.get("/api/guestbook", async (_req, res) => {
  try {
    const cached = await redis.get("guestbook:all").catch(() => null);
    if (cached) return res.json({ source: "cache (demo-db-redis)", data: JSON.parse(cached) });
    const r = await pool.query("SELECT * FROM guestbook ORDER BY created_at DESC LIMIT 50");
    await redis.setex("guestbook:all", 10, JSON.stringify(r.rows));
    res.json({ source: "database (demo-db-postgres)", data: r.rows });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// Guestbook POST
app.post("/api/guestbook", async (req, res) => {
  try {
    const { name, message } = req.body;
    if (!name || !message) return res.status(400).json({ error: "name and message required" });
    const r = await pool.query("INSERT INTO guestbook (name, message) VALUES ($1, $2) RETURNING *", [name.slice(0, 100), message.slice(0, 500)]);
    await redis.del("guestbook:all");
    await redis.incr("guestbook:total_posts");
    res.json({ ok: true, data: r.rows[0] });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// Stats
app.get("/api/stats", async (_req, res) => {
  try {
    const totalPosts = (await redis.get("guestbook:total_posts")) || "0";
    const pageViews = await redis.incr("stats:page_views");
    res.json({ totalPosts: Number(totalPosts), pageViews });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// Delete
app.delete("/api/guestbook/:id", async (req, res) => {
  try {
    await pool.query("DELETE FROM guestbook WHERE id = $1", [req.params.id]);
    await redis.del("guestbook:all");
    res.json({ ok: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`demo-be running on port ${PORT}`);
  console.log(`→ DB: ${process.env.DATABASE_URL}`);
  console.log(`→ Redis: ${process.env.REDIS_URL}`);
});
