import express from "express";
import cors from "cors";
import { Pool } from "pg";
import Redis from "ioredis";

const app = express();
const PORT = Number(process.env.PORT) || 4000;

app.use(cors());
app.use(express.json());

// ── PostgreSQL ──
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// ── Redis ──
const redis = new Redis(process.env.REDIS_URL || "redis://localhost:6379", {
  maxRetriesPerRequest: 3,
  retryStrategy: (times) => Math.min(times * 200, 2000),
});

// Auto-create table on startup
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
      console.log("✅ Database table ready");
      return;
    } catch (e: any) {
      console.log(`⏳ DB not ready (${i + 1}/${retries}): ${e.message}`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  console.error("❌ Could not connect to database after retries");
}
initDB();

// ── Health check — shows status of all services ──
app.get("/health", async (_req, res) => {
  let dbOk = false, dbVersion = "";
  let redisOk = false, redisInfo = "";

  try {
    const r = await pool.query("SELECT version()");
    dbOk = true;
    dbVersion = r.rows[0].version.split(",")[0];
  } catch {}

  try {
    await redis.ping();
    redisOk = true;
    redisInfo = `keys: ${await redis.dbsize()}`;
  } catch {}

  res.json({
    ok: true,
    service: "demo-app-backend",
    timestamp: new Date().toISOString(),
    connections: {
      database: { ok: dbOk, info: dbVersion || "not connected" },
      redis: { ok: redisOk, info: redisInfo || "not connected" },
    },
  });
});

// ── Guestbook: GET (with Redis cache) ──
app.get("/api/guestbook", async (_req, res) => {
  try {
    // Try cache first
    const cached = await redis.get("guestbook:all").catch(() => null);
    if (cached) {
      return res.json({ source: "cache", data: JSON.parse(cached) });
    }
    // Query DB
    const r = await pool.query(
      "SELECT * FROM guestbook ORDER BY created_at DESC LIMIT 50"
    );
    // Cache for 10 seconds
    await redis.setex("guestbook:all", 10, JSON.stringify(r.rows));
    res.json({ source: "database", data: r.rows });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── Guestbook: POST (write to DB, clear cache) ──
app.post("/api/guestbook", async (req, res) => {
  try {
    const { name, message } = req.body;
    if (!name || !message) {
      return res.status(400).json({ error: "name and message required" });
    }
    const r = await pool.query(
      "INSERT INTO guestbook (name, message) VALUES ($1, $2) RETURNING *",
      [name.slice(0, 100), message.slice(0, 500)]
    );
    // Clear cache so next GET is fresh
    await redis.del("guestbook:all");
    // Increment visit counter
    await redis.incr("guestbook:total_posts");
    res.json({ ok: true, data: r.rows[0] });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── Stats: Redis counters ──
app.get("/api/stats", async (_req, res) => {
  try {
    const totalPosts = (await redis.get("guestbook:total_posts")) || "0";
    const pageViews = await redis.incr("stats:page_views");
    res.json({ totalPosts: Number(totalPosts), pageViews });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── Delete guestbook entry ──
app.delete("/api/guestbook/:id", async (req, res) => {
  try {
    await pool.query("DELETE FROM guestbook WHERE id = $1", [req.params.id]);
    await redis.del("guestbook:all");
    res.json({ ok: true });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Backend running on port ${PORT}`);
});
