// ขอบเขตของกฎ tc/no-commented-code ทั้งสองฝั่ง: คำอธิบายต้องไม่โดนจับ · โค้ดที่คอมเมนต์ปิดไว้ต้องโดนจับ
import { RuleTester } from "eslint";
import plugin from "../../tools/eslint-rules.mjs";

let passed = 0; const failed = [];
RuleTester.describe = (_name, fn) => fn();
RuleTester.it = RuleTester.itOnly = (name, fn) => { try { fn(); passed++; } catch (e) { failed.push(`${name}: ${e.message.split("\n")[0]}`); } };

const tester = new RuleTester({ languageOptions: { ecmaVersion: "latest", sourceType: "module", parserOptions: { ecmaFeatures: { jsx: true } } } });
const ok = (comment) => ({ code: `${comment}\nconst x = 1;` });
const bad = (comment) => ({ code: `${comment}\nconst x = 1;`, errors: 1 });

tester.run("tc/no-commented-code", plugin.rules["no-commented-code"], {
  valid: [
    // คำเดี่ยว / วลีสั้น
    "// summary", "// fallback", "// TOTAL", "// helpers", "/* ok */",
    // คำอธิบายภาษาอังกฤษเดิมใน src/ (core.jsx, excel.js)
    "// Back-compat: some views still map over a suppliers[] array. There's now\n// always exactly one supplier, so return it as a single-element list.",
    "// Payment is automatic — a round counts as paid once its due date (received\n// date + credit term) has arrived. migratePO() upgrades every older record",
    "// Received once the actual date has really arrived (a future date typed ahead\n// of time doesn't count yet) and a quantity was recorded.",
    "// Lays down a colored title bar (merged across every column), optional gray\n// info sub-rows, a bold colored header row with autofilter, zebra-striped",
    "/**\n * Sum only top-level rows (accounts + standalone extras).\n * @param {Array} rows\n */",
    // รูปข้อมูล / ตัวอย่างในประโยค / ไทยปนโค้ด
    "// { key, value }", "// { value:string, updated_at } | null", "// a, b", "// e.g. (a + b)", "// see excel.js:582", "// 1.0.xxx",
    // ชื่อตามด้วยวงเล็บในคำอธิบาย (เว้นวรรค) ไม่ใช่การเรียกฟังก์ชัน
    "// Header (merged)", "// Supplier (optional)", "// Excel (xlsx)", "/* total\n   (a + b) */",
    "// ห้ามเรียก save() ก่อนโหลดเสร็จ", "// ยอด = budget - stock - committed",
  ].map(ok),
  invalid: [
    // ไม่หลุดเพราะคำสั้นอย่าง a / is / the
    "// const a = 1;", "// return isReady;", "// let the = a;", "// if (a) is();",
    "// foo(bar);", "// foo()", "// setRows (next);", "// rows.map(r => r.code)", "// x = 1;", "// i++;", "/* await save(rows); */", "// throw new Error(\"x\");",
    "// import { a } from \"./core.jsx\";", "// for (const r of rows) total += r.amount;",
    "// <Row code={c} />", "/*\n  setRows(next);\n  setDirty(true);\n*/",
  ].map(bad),
});

if (!passed) failed.push("ไม่มีเคสไหนรันเลย (RuleTester ไม่เรียก it ที่ตั้งไว้)");
failed.forEach(f => console.log("  ✗", f));
console.log(`${passed} passed, ${failed.length} failed`);
process.exit(failed.length ? 1 : 0);
