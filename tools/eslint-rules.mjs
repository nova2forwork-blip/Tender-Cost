// ข้อผิดพลาดที่เคยเกิดใน Tender Cost แปลงเป็นกฎ · ข้อความทุกข้อบอกว่าต้องแก้เป็นอะไร (ที่มา: docs/mistakes.md)
const rule = (message, create) => ({ meta: { type: "problem", schema: [], messages: { bad: message } }, create });
const resolve = (ctx, node, name) => { for (let s = ctx.sourceCode.getScope(node); s; s = s.upper) { const v = s.set.get(name); if (v && v.defs.length) return v; } return null; };
const leaf = (n) => n.type === "Identifier" ? n.name : n.type === "MemberExpression" ? (n.property.name || "") : n.type === "CallExpression" ? leaf(n.callee) : n.type === "LogicalExpression" ? leaf(n.left) : "";
const leftmost = (n) => { while (n.type === "BinaryExpression" && n.operator === "-") n = n.left; return n; };

export default { rules: {
  "t-is-translator": rule('t(...) ตรงนี้ชี้ไปที่ตัวแปรในฟังก์ชัน ไม่ใช่ตัวแปลภาษา → เปลี่ยนชื่อตัวแปร "t" เป็นชื่ออื่น', (ctx) => ({
    CallExpression(n) { if (n.callee.type !== "Identifier" || n.callee.name !== "t") return; const v = resolve(ctx, n, "t"); if (v && v.scope.type !== "module") ctx.report({ node: n, messageId: "bad" }); } })),
  "jsx-defined": rule("ใช้คอมโพเนนต์ <{{name}}> โดยไม่ได้ import → เพิ่มใน import ด้านบนของไฟล์", (ctx) => ({
    JSXOpeningElement(n) { let x = n.name; while (x.type === "JSXMemberExpression") x = x.object; if (x.type === "JSXIdentifier" && /^[A-Z]/.test(x.name) && !resolve(ctx, n, x.name)) ctx.report({ node: n, messageId: "bad", data: { name: x.name } }); } })),
  "no-browser-dialog": rule("ห้ามใช้ {{name}}() ของเบราว์เซอร์ (บาง webview บล็อก) → ใช้ uiAlert / uiConfirm / uiPrompt จาก core.jsx", (ctx) => ({
    CallExpression(n) { const c = n.callee, name = c.type === "MemberExpression" && c.object.name === "window" ? c.property.name : c.type === "Identifier" && !resolve(ctx, n, c.name) ? c.name : ""; if (["alert", "confirm", "prompt"].includes(name)) ctx.report({ node: n, messageId: "bad", data: { name } }); } })),
  "balance-in-core": rule("ห้ามลบงบเองนอก core.jsx (เคยได้เลขไม่ตรงกันข้ามหน้า) → ใช้ codeBalance(code, { budget, poEntries, plans }) แล้วอ่าน .balance (หัก Stock+PO) / .pending (หักแผนด้วย) / .variance (หักเฉพาะ PO)", (ctx) => ({
    BinaryExpression(n) { if (n.operator !== "-" || (n.parent.type === "BinaryExpression" && n.parent.operator === "-" && n.parent.left === n)) return; if (/^(\w*(budget|tender)\w*|bud)$/i.test(leaf(leftmost(n)))) ctx.report({ node: n, messageId: "bad" }); } })),
  "stock-in-core": rule("ห้ามรวม Stock (it.store) เองนอก core.jsx → ใช้ codeBalance(code, { budget, poEntries, plans }).stock", (ctx) => ({
    CallExpression(n) { const a = n.arguments[0]; if (n.callee.name === "parseFloat" && a?.type === "MemberExpression" && a.property.name === "store") ctx.report({ node: n, messageId: "bad" }); } })),
  "no-waste-literal": rule("ห้ามพิมพ์ 3% เป็นตัวเลข → ใช้ WASTE_RATE / wasteOf() / withWaste() จาก core.jsx", (ctx) => ({
    Literal(n) { if (n.value === 0.03 || n.value === 1.03) ctx.report({ node: n, messageId: "bad" }); } })),
  "no-utc-day": rule("toISOString().slice() ให้วันตามเวลา UTC ในไทยก่อน 7 โมงเช้าจะได้ \"เมื่อวาน\" → ใช้ todayStr() / addDays() จาก core.jsx", (ctx) => ({
    CallExpression(n) { const c = n.callee; if (c.type === "MemberExpression" && ["slice", "substring", "substr", "split"].includes(c.property.name) && c.object.type === "CallExpression" && c.object.callee.property?.name === "toISOString") ctx.report({ node: n, messageId: "bad" }); } })),
  "no-silent-save": rule('"{{name}}" กลืน error ผู้ใช้จะคิดว่าบันทึกแล้วทั้งที่ไม่สำเร็จ → ใช้ ssMerge หรือ ssOrThrow / sdOrThrow แล้วแจ้งผู้ใช้', (ctx) => ({
    ImportSpecifier(n) { if (n.parent.source.value === "./supabase.js" && ["ss", "sd"].includes(n.imported.name)) ctx.report({ node: n, messageId: "bad", data: { name: n.imported.name } }); } })),
  "hidden-safe": rule("หน้าจัดซื้อ/บัญชี/Excel ห้ามใช้ hiddenAccounts ตรง ๆ (รหัสที่มี PO จะหายจากยอดรวม) → ใช้ hiddenSafeForPO(hiddenAccounts, poEntries)", (ctx) => ({
    CallExpression(n) { const c = n.callee; if (c.type === "MemberExpression" && c.object.name === "hiddenAccounts" && ["includes", "some", "indexOf", "filter"].includes(c.property.name)) ctx.report({ node: n, messageId: "bad" }); } })),
  "excel-is-thai": rule("Excel เป็นภาษาไทยเสมอ ไม่ตามปุ่มสลับภาษา → เขียนข้อความไทยตรง ๆ ไม่ใช้ t()", (ctx) => ({
    ImportSpecifier(n) { if (n.imported.name === "t") ctx.report({ node: n, messageId: "bad" }); } })),
} };
