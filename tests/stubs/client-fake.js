// supabase-js จำลองสำหรับตาราง kv_store: สิทธิ์ถูกปฏิเสธ (deny) · มีเครื่องอื่นเขียนแทรก (interfere) · แถวถูกลบ (vanish)
const DB = globalThis.__DB = { rows: {}, deny: new Set(), calls: [], interfere: 0, vanish: 0 };
let clock = 1000;
const ts = () => new Date(++clock * 1000).toISOString();
export const createClient = () => ({
  from: () => {
    const st = { op: "select", filters: [] };
    const match = (r) => st.filters.every(([c, v]) => r[c] === v);
    const exec = async () => {
      DB.calls.push(st.op);
      const key = st.payload?.key ?? st.filters.find(f => f[0] === "key")?.[1];
      if (st.op === "select") { const r = DB.rows[key]; return { data: r && match(r) ? { ...r } : null, error: null }; }
      if (DB.vanish > 0 && st.op === "update") { DB.vanish--; delete DB.rows[key]; return { data: [], error: null }; }
      if (DB.interfere > 0 && st.op === "update") { DB.interfere--; DB.rows[key].updated_at = ts(); }
      const denied = DB.deny.has(key);
      if (st.op === "update") {
        const r = DB.rows[key];
        if (!r || !match(r) || denied) return { data: [], error: null };
        DB.rows[key] = { ...st.payload, updated_at: ts() }; return { data: [{ key }], error: null };
      }
      if (denied) return { data: null, error: { code: "42501", message: "new row violates row-level security policy" } };
      if (st.op === "insert" && DB.rows[key]) return { data: null, error: { code: "23505", message: "duplicate" } };
      DB.rows[key] = { ...st.payload, updated_at: ts() }; return { data: null, error: null };
    };
    const set = (op) => (p) => { st.op = op; st.payload = p; return q; };
    const q = {
      select: () => q, eq: (c, v) => { st.filters.push([c, v]); return q; },
      update: set("update"), insert: set("insert"), delete: set("delete"),
      upsert: (p) => { set("upsert")(p); return exec(); },
      maybeSingle: () => exec(), then: (res, rej) => exec().then(res, rej),
    };
    return q;
  },
});
