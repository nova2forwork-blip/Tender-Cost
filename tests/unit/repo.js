// กติกาของ repo: เลขเวอร์ชัน · ห้ามมีข้อมูลจริงหรือคีย์ลับ (repo นี้เป็น public) · หนี้สูตรซ้ำห้ามเพิ่ม
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process"), { ROOT } = require("../build.js");
const MAX_DUPLICATE_FORMULAS = 0;   // ปิดหนี้ครบแล้ว (1.0.032) — สูตรใหม่ต้องอยู่ใน core ไม่เพิ่มข้อยกเว้น
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8"), problems = []; let checks = 0;
const rule = (good, msg) => { checks++; if (!good) problems.push(msg); };
const git = (...a) => { try { return execFileSync("git", a, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { return null; } };
const walk = (d) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap(e => [".git", "node_modules", "dist"].includes(e.name) ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name).replace(/\\/g, "/")]);
const inGit = git("rev-parse", "--is-inside-work-tree") === "true";

const core = read("src/core.jsx"), version = (core.match(/const APP_VERSION = "([^"]+)"/) || [])[1], a = core.indexOf("const APP_CHANGELOG = ["), log = core.slice(a, core.indexOf("\n];", a));
const entries = [...log.matchAll(/\{ v: "([^"]+)", date: "(\d{4}-\d\d-\d\d)", th: \["/g)].map(m => ({ v: m[1], date: m[2] })), n = (v) => parseInt(v.split(".")[2], 10);
rule(/^1\.0\.\d{3}$/.test(version), `APP_VERSION ต้องเป็น 1.0.xxx (ตอนนี้ ${version})`);
rule(entries[0]?.v === version, `APP_VERSION = ${version} แต่รายการบนสุดของ APP_CHANGELOG คือ ${entries[0]?.v} → เพิ่มรายการของเวอร์ชันนี้ไว้บนสุด`);
rule(entries.every((e, i) => !i || (n(entries[i - 1].v) === n(e.v) + 1 && entries[i - 1].date >= e.date)), "APP_CHANGELOG ต้องเรียงใหม่ไปเก่า เลขต่อกันทีละ 1");
rule((log.match(/\ben: \["/g) || []).length === entries.length, "APP_CHANGELOG ทุกรายการต้องมีทั้ง th และ en");

if (inGit && !process.env.VERCEL) {   // Vercel ดึงประวัติมาไม่ครบ จึงตรวจข้อนี้เฉพาะในเครื่องและ GitHub Actions
  const dirty = git("diff", "HEAD", "--", "src") || "";
  if (dirty) rule(/^\+const APP_VERSION = /m.test(dirty), "แก้ไฟล์ใน src/ แล้วแต่ยังไม่เพิ่ม APP_VERSION + APP_CHANGELOG ใน src/core.jsx");
  else {
    const t = (...x) => parseInt(git("log", "-1", "--format=%ct", ...x) || "0", 10), src = t("--", "src"), bump = t("-G", "const APP_VERSION = ", "--", "src/core.jsx");
    rule(src - bump < 2 * 3600, `มีการแก้ src/ หลังจากเพิ่มเลขเวอร์ชันครั้งล่าสุด ${Math.round((src - bump) / 86400)} วัน → ผู้ใช้จะไม่เห็นใน "ประวัติการอัปเดต" ให้เพิ่ม APP_VERSION`);
  }
}

const files = inGit ? (git("ls-files", "--cached", "--others", "--exclude-standard") || "").split("\n").filter(f => f && fs.existsSync(path.join(ROOT, f))) : walk(".").filter(f => !/(^|\/)\.env(\.local)?$/.test(f));
const dataFiles = files.filter(f => /\.(xlsx?|csv|zip|dump|bak)$/i.test(f) || /(^|\/)(db|real)_[^/]*\.json$/i.test(f) || /(^|\/)\.env(\.local)?$/.test(f));
rule(!dataFiles.length, `ไฟล์ข้อมูลจริง/ความลับห้ามอยู่ใน repo public: ${dataFiles.join(", ")}`);
const secrets = files.filter(f => /\.(jsx?|mjs|json|sql|md|html|ya?ml|example)$/.test(f) && f !== "package-lock.json" && /eyJ[\w-]{20,}\.[\w-]{20,}\.[\w-]{10,}|sb_secret_\w{10,}/.test(read(f)));
rule(!secrets.length, `พบคีย์ลับในไฟล์: ${secrets.join(", ")} → ย้ายไป Environment Variables ของ Vercel แล้วเปลี่ยนคีย์ใหม่`);

const debt = Object.values(JSON.parse(read("eslint-suppressions.json"))).flatMap(Object.values).reduce((s, x) => s + x.count, 0);
rule(debt <= MAX_DUPLICATE_FORMULAS, `สูตรซ้ำเพิ่มเป็น ${debt} จุด (เพดาน ${MAX_DUPLICATE_FORMULAS}) → ใช้ codeBalance แทนการเพิ่มข้อยกเว้น`);

// eslint-disable ต้องระบุชื่อกฎ + "-- เหตุผล" · ตรวจที่นี่ ไม่ใช่กฎ ESLint เพราะ directive เปล่ากลืนรายงานของทุกกฎบนบรรทัดตัวเอง
const DISABLE_OK = /^\s+[@\w/-]+(\s*,\s*[@\w/-]+)*\s+--\s*\S/;
const badDisables = (text) => text.split(/\r?\n/).flatMap((l, i) => { const m = l.match(/\/[/*]\s*eslint-disable(?:-next-line|-line)?\b(.*)$/); return m && !DISABLE_OK.test(m[1].replace(/\s*\*\/.*$/, "")) ? [i + 1] : []; });
rule(badDisables("a(); // eslint-disable-line\r\nb(); /* eslint-disable-line x -- */\r\nc(); // eslint-disable-line x -- ok\r\n/* eslint-disable x, y -- ok */\r\n").join() === "1,2", "ตัวตรวจ eslint-disable เองพัง: ต้องจับไฟล์ CRLF และเหตุผลว่าง");
const bareDisable = files.map(x => x.replace(/\\/g, "/")).filter(x => /^src\/.*\.(jsx?|mjs)$/.test(x)).flatMap(x => badDisables(read(x)).map(n => `${x}:${n}`));
rule(!bareDisable.length, `eslint-disable ต้องระบุชื่อกฎและเหตุผล เช่น // eslint-disable-line tc/no-utc-day -- เหตุผล: ${bareDisable.join(", ")}`);

problems.forEach(p => console.log("  ✗", p)); console.log(`${checks - problems.length} passed, ${problems.length} failed`); process.exit(problems.length ? 1 : 0);
