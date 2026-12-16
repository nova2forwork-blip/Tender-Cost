// npm run check = ตรวจทั้งหมด · npm run check:fast = ไม่เปิดเบราว์เซอร์ (ใช้ก่อน build บน Vercel ด้วย)
const { spawnSync } = require("child_process"), path = require("path"), { ROOT } = require("./build.js");
const fast = process.argv.includes("--fast"), node = process.execPath, eslint = path.join(ROOT, "node_modules", "eslint", "bin", "eslint.js");
const steps = [
  ["กติกาของ repo", ["tests/unit/repo.js"]],
  ["Lint", [eslint, "src", "--pass-on-unpruned-suppressions"]],
  ["กฎ lint ของเรา (จับถูก/ไม่จับพลาด)", ["tests/unit/lint-rules.mjs"]],
  ["กฎของตัวเลข (1,500 โครงการ)", ["tests/unit/invariants.js"]],
  ["บันทึกพร้อมกันหลายเครื่อง", ["tests/unit/merge.js"]],
  ...(fast ? [] : [
    ["กรอกและบันทึกบนหน้าจอ", ["tests/browser/flows.js"]],
    ["หน้าตา · มือถือ 390px · ภาษาอังกฤษ", ["tests/browser/screens.js"]],
    ["ตัวเลขทุกหน้า + Excel เทียบเครื่องคิดเลขอิสระ", ["tests/browser/audit.js", "3"]],
  ]),
];
let failed = 0;
for (const [name, args] of steps) {
  const t = Date.now(), r = spawnSync(node, args, { cwd: ROOT, encoding: "utf8" }), out = (r.stdout + r.stderr).trim(), lines = out.split("\n"), last = lines[lines.length - 1];
  const good = r.status === 0; if (!good) failed++;
  console.log(`${good ? "PASS" : "FAIL"}  ${name}${/ passed/.test(last) ? ` — ${last}` : ""}  [${((Date.now() - t) / 1000).toFixed(1)}s]`);
  if (!good) console.log(out.split("\n").map(x => "      " + x).join("\n"));
}
console.log(failed ? `\nไม่ผ่าน ${failed} ชุด — ห้ามส่งมอบ` : "\nผ่านทั้งหมด"); process.exit(failed ? 1 : 0);
