"use client";
import { useEffect, useState, useCallback } from "react";

interface GuestbookEntry { id: number; name: string; message: string; created_at: string; }
interface HealthData { ok: boolean; service: string; timestamp: string; connections: { database: { ok: boolean; info: string }; redis: { ok: boolean; info: string } } }
interface Stats { totalPosts: number; pageViews: number; }

const API = process.env.NEXT_PUBLIC_API_URL || "";

export default function Home() {
  const [health, setHealth] = useState<HealthData | null>(null);
  const [entries, setEntries] = useState<GuestbookEntry[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [source, setSource] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [posting, setPosting] = useState(false);

  const apiUrl = (path: string) => `${API}${path}`;

  const loadAll = useCallback(async () => {
    try { const r = await fetch(apiUrl("/health")); setHealth(await r.json()); } catch {}
    try { const r = await fetch(apiUrl("/api/guestbook")); const d = await r.json(); setEntries(d.data || []); setSource(d.source || ""); } catch {}
    try { const r = await fetch(apiUrl("/api/stats")); setStats(await r.json()); } catch {}
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  const submit = async () => {
    if (!name.trim() || !message.trim()) return;
    setPosting(true);
    try {
      await fetch(apiUrl("/api/guestbook"), {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), message: message.trim() }),
      });
      setName(""); setMessage("");
      await loadAll();
    } catch {} finally { setPosting(false); }
  };

  const remove = async (id: number) => {
    await fetch(apiUrl(`/api/guestbook/${id}`), { method: "DELETE" });
    loadAll();
  };

  const Dot = ({ ok }: { ok?: boolean }) => (
    <span className={`inline-block w-2.5 h-2.5 rounded-full mr-2 ${ok ? "bg-emerald-400" : "bg-red-400"}`} />
  );

  return (
    <main className="min-h-screen bg-gray-950 text-gray-100 p-6">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-400 via-purple-500 to-pink-500 bg-clip-text text-transparent">
            📝 Demo Full-Stack App
          </h1>
          <p className="text-gray-500">Next.js + Express + PostgreSQL + Redis — ทุกอย่างแยก Container เชื่อมกัน</p>
        </div>

        {/* Health / Connection Status */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          {[
            { label: "Frontend", ok: true, info: "Next.js 14" },
            { label: "Backend", ok: health?.ok, info: health?.service || "..." },
            { label: "PostgreSQL", ok: health?.connections?.database?.ok, info: health?.connections?.database?.info || "..." },
            { label: "Redis", ok: health?.connections?.redis?.ok, info: health?.connections?.redis?.info || "..." },
          ].map((s, i) => (
            <div key={i} className="bg-gray-900 rounded-xl p-4 border border-gray-800">
              <div className="flex items-center mb-1">
                <Dot ok={s.ok} />
                <span className="font-medium text-sm">{s.label}</span>
              </div>
              <p className="text-xs text-gray-500 truncate">{s.info}</p>
            </div>
          ))}
        </div>

        {/* Stats */}
        {stats && (
          <div className="flex gap-4 justify-center text-sm">
            <div className="bg-gray-900 rounded-lg px-4 py-2 border border-gray-800">
              <span className="text-gray-500">Posts:</span> <span className="text-blue-400 font-bold">{stats.totalPosts}</span>
            </div>
            <div className="bg-gray-900 rounded-lg px-4 py-2 border border-gray-800">
              <span className="text-gray-500">Views:</span> <span className="text-purple-400 font-bold">{stats.pageViews}</span>
            </div>
            <div className="bg-gray-900 rounded-lg px-4 py-2 border border-gray-800">
              <span className="text-gray-500">Cache:</span> <span className={`font-bold ${source === "cache" ? "text-emerald-400" : "text-amber-400"}`}>{source || "..."}</span>
            </div>
          </div>
        )}

        {/* Guestbook Form */}
        <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800 space-y-4">
          <h2 className="text-lg font-semibold">✍️ เขียน Guestbook</h2>
          <div className="flex gap-3">
            <input
              className="flex-1 bg-gray-950 border border-gray-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500"
              placeholder="ชื่อ" value={name} onChange={e => setName(e.target.value)}
              onKeyDown={e => e.key === "Enter" && document.getElementById("msg")?.focus()}
            />
            <input
              id="msg" className="flex-[2] bg-gray-950 border border-gray-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500"
              placeholder="ข้อความ..." value={message} onChange={e => setMessage(e.target.value)}
              onKeyDown={e => e.key === "Enter" && submit()}
            />
            <button
              onClick={submit} disabled={posting}
              className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white px-6 py-2.5 rounded-xl text-sm font-medium transition-colors"
            >
              {posting ? "..." : "ส่ง"}
            </button>
          </div>
          <p className="text-xs text-gray-600">
            💡 POST → <span className="text-purple-400">Backend</span> → INSERT <span className="text-emerald-400">PostgreSQL</span> → clear cache <span className="text-amber-400">Redis</span>
          </p>
        </div>

        {/* Guestbook Entries */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">📋 Guestbook ({entries.length})</h2>
            <button onClick={loadAll} className="text-xs text-blue-400 hover:text-blue-300">↻ Refresh</button>
          </div>
          {entries.length === 0 ? (
            <div className="text-center text-gray-600 py-12 bg-gray-900 rounded-2xl border border-gray-800">
              ยังไม่มีข้อความ — ลองเขียนข้างบน!
            </div>
          ) : entries.map(e => (
            <div key={e.id} className="bg-gray-900 rounded-xl p-4 border border-gray-800 flex justify-between items-start group">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-medium text-blue-400">{e.name}</span>
                  <span className="text-xs text-gray-600">{new Date(e.created_at).toLocaleString("th-TH")}</span>
                </div>
                <p className="text-sm text-gray-300">{e.message}</p>
              </div>
              <button onClick={() => remove(e.id)} className="text-xs text-red-400/50 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity">✕</button>
            </div>
          ))}
        </div>

        {/* Architecture */}
        <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800 text-sm text-gray-400">
          <h3 className="font-semibold text-gray-200 mb-3">🏗️ Architecture (แต่ละอันคือ Container แยก)</h3>
          <div className="font-mono text-xs space-y-1 bg-gray-950 rounded-xl p-4">
            <p><span className="text-blue-400">Browser</span> → <span className="text-gray-500">Traefik</span> → <span className="text-blue-400">demo-app-frontend</span> (Next.js :3000)</p>
            <p><span className="text-blue-400">Browser</span> → <span className="text-gray-500">Traefik</span> → <span className="text-purple-400">demo-app-backend</span>  (Express :4000)</p>
            <p><span className="text-purple-400">Backend</span>  → <span className="text-emerald-400">demo-app-postgres</span> (PostgreSQL :5432)</p>
            <p><span className="text-purple-400">Backend</span>  → <span className="text-amber-400">demo-app-redis</span>    (Redis :6379)</p>
          </div>
        </div>
      </div>
    </main>
  );
}
