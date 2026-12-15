// รวมโค้ดจริงใน src/ ให้เทสต์ใช้ โดยแทนเฉพาะของภายนอก (ฐานข้อมูล, ล็อกอิน, กราฟ, ตัวเขียน Excel) ด้วย tests/stubs
const esbuild = require("esbuild");
const path = require("path");
const ROOT = path.join(__dirname, ".."), SRC = path.join(ROOT, "src"), STUBS = path.join(__dirname, "stubs");
const OUT = path.join(ROOT, "node_modules", ".cache", "tender-tests");

const plugin = (aliases) => ({
  name: "tender-stubs",
  setup(b) {
    b.onResolve({ filter: /.*/ }, (a) => {
      const key = a.path.startsWith("./") && path.dirname(a.importer) === SRC ? `src/${a.path.slice(2)}` : a.path;
      return key in aliases ? { path: aliases[key] } : undefined;
    });
  },
});
const base = {
  bundle: true, logLevel: "error", loader: { ".jsx": "jsx" }, jsx: "automatic", absWorkingDir: ROOT,
  define: { "process.env.NODE_ENV": '"development"', "import.meta.env": JSON.stringify({ VITE_SUPABASE_URL: "x", VITE_SUPABASE_ANON_KEY: "y" }) },
};
const appAliases = {
  "src/supabase.js": path.join(STUBS, "supabase.js"),
  "src/auth.js": path.join(STUBS, "auth.js"),
  "real-supabase": path.join(SRC, "supabase.js"),          // ตรรกะรวมข้อมูลใช้ของจริง
  "@supabase/supabase-js": path.join(STUBS, "client-empty.js"),
  "recharts": path.join(STUBS, "recharts.js"),
  "xlsx-js-style": path.join(STUBS, "xlsx.js"),
};
const buildApp = async () => {
  const outfile = path.join(OUT, "bundle.js");
  await esbuild.build({ ...base, entryPoints: [path.join(STUBS, "main.jsx")], outfile, plugins: [plugin(appAliases)] });
  require("fs").copyFileSync(path.join(STUBS, "index.html"), path.join(OUT, "index.html"));
  return "file://" + path.join(OUT, "index.html");
};
const buildCore = async () => {
  const outfile = path.join(OUT, "core.cjs");
  await esbuild.build({ ...base, entryPoints: [path.join(SRC, "core.jsx")], outfile, platform: "node", format: "cjs", plugins: [plugin(appAliases)] });
  return outfile;
};
const buildSupabase = async (client, env) => {
  const outfile = path.join(OUT, `sb-${client}.cjs`);
  await esbuild.build({ ...base, entryPoints: [path.join(SRC, "supabase.js")], outfile, platform: "node", format: "cjs",
    define: { "import.meta.env": JSON.stringify(env) }, plugins: [plugin({ "@supabase/supabase-js": path.join(STUBS, `client-${client}.js`) })] });
  return outfile;
};
module.exports = { ROOT, SRC, OUT, buildApp, buildCore, buildSupabase };
