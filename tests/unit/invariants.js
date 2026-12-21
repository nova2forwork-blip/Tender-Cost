// กฎของตัวเลขที่ต้องจริงเสมอ ตรวจกับโครงการสุ่ม 1,500 โครงการ (ใช้ฟังก์ชันจริงจาก src/core.jsx)
globalThis.window = globalThis; globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.document = { addEventListener() {}, body: { classList: { contains: () => false } } };
const { buildCore } = require("../build.js");
(async () => {
const A = require(await buildCore());
let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const pick = (a) => a[Math.floor(rnd() * a.length)], chance = (p) => rnd() < p;
const money = () => Math.round((rnd() < 0.5 ? rnd() * 100000 : rnd() * 5000000) * 100) / 100;
const today = A.todayStr(), dayOff = (k) => A.addDays(today, k), r2 = (x) => Math.round(x * 100) / 100, num = (v) => parseFloat(v) || 0;
const sum = (a, f) => a.reduce((s, x) => s + f(x), 0), off = (a, b) => Math.abs(a - b) > 0.005;
const checks = {}, fails = {};
const rule = (name, good, ex) => { checks[name] = (checks[name] || 0) + 1; if (good) return; const f = (fails[name] = fails[name] || { n: 0, ex: [] }); f.n++; if (f.ex.length < 2) f.ex.push(ex); };

function genProject() {
  const codes = A.ACCOUNTS.map(a => a.code), used = codes.filter(() => chance(0.25)), extra = [];
  const nS = Math.floor(rnd() * 3); for (let i = 0; i < nS; i++) extra.push({ code: `EX-S${i}`, name: "Std" + i, group: "Other" });
  used.filter(() => chance(0.2)).forEach((p, j) => { const n = 1 + Math.floor(rnd() * 3); for (let i = 0; i < n; i++) extra.push({ code: `EX-K${j}_${i}`, name: "Kid", parentCode: p, ...(chance(0.3) ? { addedInMonth: "2026-08" } : {}) }); });
  const tenders = { $saved: true };
  used.forEach(c => { if (chance(0.85)) tenders[c] = money(); });
  extra.forEach(e => { if (e.parentCode ? !e.addedInMonth : chance(0.7)) tenders[e.code] = money(); });
  const additions = {};
  ["2026-07", "2026-08", "2026-09"].forEach(m => {
    if (!chance(0.7)) return;
    const mo = { $saved: true }, cols = chance(0.4) ? [{ id: "c1", name: "CC#1" }, { id: "c2", name: "CC#2" }] : null;
    if (cols) mo.$columns = cols;
    used.forEach(c => {
      if (!chance(0.35)) return;
      const kids = extra.filter(e => e.parentCode === c && (!e.addedInMonth || e.addedInMonth <= m));
      if (kids.length) kids.forEach(k => { mo[k.code] = r2((chance(0.5) ? -1 : 1) * rnd() * 20000); });
      else if (cols) cols.forEach(cc => { if (chance(0.6)) mo[`${c}:${cc.id}`] = r2(rnd() * 30000); });
      else mo[c] = r2((chance(0.15) ? -1 : 1) * rnd() * 50000);
    });
    additions[m] = mo;
  });
  const hidden = codes.filter(() => chance(0.05)), top = [...used, ...extra.filter(e => !e.parentCode).map(e => e.code)];
  const makePO = (id) => {
    const items = [], nIt = 1 + Math.floor(rnd() * 3);
    for (let j = 0; j < nIt; j++) {
      const code = chance(0.06) ? pick(["999999", ...extra.filter(e => e.parentCode).map(e => e.code)]) : (top.length ? pick(top) : "511010");
      const amt = money(), nR = Math.floor(rnd() * 4), rounds = []; let left = amt;
      for (let k = 0; k < nR; k++) {
        const pa = k === nR - 1 ? r2(left) : r2(left * rnd()); left = r2(left - pa);
        const actual = chance(0.5) ? dayOff(Math.floor(rnd() * 90) - 70) : "";
        rounds.push({ id: `r${j}${k}`, planDate: chance(0.8) ? dayOff(Math.floor(rnd() * 120) - 60) : "", planAmount: chance(0.9) ? String(pa) : "", actualDate: actual, actualAmount: actual && chance(0.85) ? String(chance(0.8) ? pa : r2(pa * rnd())) : "" });
      }
      if (chance(0.1) && rounds.length) rounds.push({ ...rounds[0], id: "dup" + j });
      items.push({ id: `i${j}`, code, amount: String(amt), store: chance(0.2) ? String(r2(rnd() * 50000)) : "", rounds });
    }
    const status = pick(["PO Issued", "PO Issued", "Delivered", "Invoiced", "Paid"]);
    return { id, date: dayOff(-Math.floor(rnd() * 90)), status, ...(status === "Paid" && chance(0.5) ? { paidDate: dayOff(-3) } : {}),
      supplier: { name: "S" + id, poNumber: "PO-" + id }, paymentType: pick(["cash", "credit", "credit", ""]), creditDays: pick([30, 45, 0, "", 30]), items, history: [] };
  };
  const po = [...Array(Math.floor(rnd() * 8))].map((_, i) => makePO("P" + i));
  if (chance(0.2)) po.push({ id: "LEG", date: dayOff(-40), status: pick(["Delivered", "PO Issued", "Paid"]), supplier: "Old Co", poNumber: "OLD-1", code: top[0] || "511010", amount: "12345.67", paymentType: "credit30", incomingPlan: dayOff(-20) });
  const plans = [...Array(Math.floor(rnd() * 3))].map((_, i) => ({ ...makePO("L" + i), isPlan: true }));
  return { tenders: A.rollupTenders(tenders, extra), additions: A.rollupAdditions(additions, extra), extra, hidden, po, plans };
}

for (let n = 0; n < 1500; n++) {
  const { tenders, additions, extra, hidden, po, plans } = genProject();
  const comb = A.buildCombinedBudget(tenders, additions), months = Object.entries(additions).filter(([m]) => !m.startsWith("$"));
  new Set([...Object.keys(tenders), ...months.flatMap(([, o]) => Object.keys(o))].filter(k => !k.startsWith("$") && !k.includes(":"))).forEach(k => {
    const base = num(tenders[k]), exp = base + Math.round(base * 0.03 * 100) / 100 + sum(months, ([, o]) => num(o[k]));
    rule("งบต่อรหัส = ราคาเดิม + 3% + งานเพิ่มทุกเดือน", !off(num(comb[k]), exp), { k, got: comb[k], exp });
  });
  new Set(extra.filter(e => e.parentCode && !e.addedInMonth).map(e => e.parentCode)).forEach(p => {
    const s = sum(extra.filter(e => e.parentCode === p && !e.addedInMonth), e => num(tenders[e.code]));
    rule("ยอดแม่ = ผลรวมรายการย่อย", s <= 0 || !off(num(tenders[p]), s), { p, got: tenders[p], s });
  });
  months.forEach(([m, o]) => { const cols = o.$columns || [];
    Object.keys(o).filter(k => !k.startsWith("$") && !k.includes(":")).forEach(code => {
      const b = A.monthRowBreakdown(additions, m, code, cols);
      rule("Excel รายเดือน: คอลัมน์ + อื่น ๆ = ยอดแถว = ยอดที่บันทึก", (!cols.length || !off(sum(b.vals, v => v) + b.other, b.total)) && !off(b.total, num(o[code])), { m, code, b });
    }); });

  po.forEach(p => {
    const id = p.id, lines = A.poPayLines(p), tot = A.poTotal(p), items = A.poItems(p), paid = A.poPaidAmount(p), billed = A.poBilledAmount(p);
    const planPaid = sum(lines, l => l.paidAmount || 0), pay = A.paymentStatus(p), inc = A.incomingStatus(p), stage = A.poStage(p);
    rule("แผนจ่ายรวม = มูลค่า PO", !off(sum(lines, l => l.amount), tot), { id, tot });
    rule("จ่ายแล้ว ≤ วางบิล ≤ มูลค่า PO", paid <= billed + 0.005 && billed <= tot + 0.005, { id, paid, billed, tot });
    rule("จ่ายแล้วรายรายการ ≤ ยอดรายการ และรวมกัน = จ่ายแล้วของ PO", items.every((it, i) => A.itemPaidAmount(p, i) <= num(it.amount) + 0.005) && !off(items.reduce((s, _, i) => s + A.itemPaidAmount(p, i), 0), paid), { id });
    rule("แผนจ่าย = การ์ดชำระแล้ว", !off(planPaid, paid) && !off(sum(lines.filter(l => l.status === "paid"), l => l.amount), paid), { id, planPaid, paid });
    rule("สถานะจ่ายแล้ว ⇔ แผนจ่ายจ่ายครบ", (pay === "paid") === (planPaid >= tot - 0.005 && tot > 0), { id, pay, planPaid, tot });
    if (p.status === "Paid") rule("ตั้ง Paid เอง = จ่ายครบทุกหน้า", pay === "paid" && !off(paid, tot) && lines.every(l => l.paid), { id, pay, paid, tot });
    else {
      if (pay === "paid") rule("จ่ายแล้ว ⇒ รับของครบ", inc === "received", { id, inc });
      items.forEach((it, ix) => { const got = sum(lines.filter(l => l.itemIdx === ix && l.received), l => l.amount); rule("บรรทัดที่รับแล้วในแผนจ่าย ≤ ของที่รับจริง", got <= A.itemReceived(it) + 0.005, { id, ix, got }); });
    }
    const all = items.filter(it => A.itemOrdered(it) > 0), full = all.length > 0 && all.every(it => Math.round(A.itemReceived(it) * 100) >= Math.round(A.itemOrdered(it) * 100));
    rule("รับครบ ⇔ ทุกรายการรับครบยอดสั่ง", (inc === "received") === (full && A.poRounds(p).length > 0), { id, inc });
    const any = A.poRounds(p).some(A.roundReceived);
    rule("ชิป รอของเข้า / รับบางส่วน ตรงกับของที่รับจริง", !(stage === "waiting" && any) && !(stage === "partial" && !any), { id, stage });
    lines.forEach(l => {
      rule("เกินกำหนดจ่าย ใช้กับของที่รับแล้วเท่านั้น", !(l.status === "late" && !l.received), { id, l });
      rule("จ่ายไม่เกินยอดบรรทัด และของยังไม่รับถือว่ายังไม่จ่าย", l.paidAmount <= l.amount + 0.005 && !(l.paid && !l.received && p.status !== "Paid"), { id, l });
    });
  });

  const sm = A.projectSummary({ tenders, additions, extra, hidden, po }), eh = A.hiddenSafeForPO(hidden, po);
  const top = [...A.ACCOUNTS.filter(a => !eh.includes(a.code)).map(a => a.code), ...extra.filter(e => !e.parentCode).map(e => e.code)];
  const usedBy = (c, list) => sum(list, p => sum(A.poItems(p).filter(it => it.code === c), it => num(it.amount))), committed = sum(po, p => A.poTotal(p));
  rule("การ์ดหน้าโครงการ = หน้าบัญชี", !off(sm.budget, sum(top, c => num(comb[c]))) && !off(sm.committed, committed), { sm, committed });
  rule("จำนวนหมวดเกินงบ ตรงกันทุกหน้า", sm.overCodes === top.filter(c => num(comb[c]) > 0 && usedBy(c, po) > num(comb[c]) + 0.005).length, { home: sm.overCodes });
  rule("รหัสที่มี PO ไม่ถูกซ่อน", po.every(p => A.poItems(p).every(it => !num(it.amount) || !eh.includes(it.code))), {});
  const rows = A.exportAccountList(extra, eh, po).map(a => a.code);
  rule("ตารางบัญชีรวม PO = การ์ดผูกพัน", !off(sum(rows, c => usedBy(c, po)), committed), { committed });
  rows.forEach(c => {
    const got = A.codeBalance(c, { budget: comb[c], poEntries: po, plans }), b = num(comb[c]);
    const stock = sum(po, p => sum(A.poItems(p).filter(it => it.code === c), it => num(it.store))), iss = usedBy(c, po), pl = usedBy(c, plans);
    rule("codeBalance: Balance Cost = งบ − Stock − PO · Pending PO = Balance Cost − แผน", !off(got.budget, b) && !off(got.stock, stock) && !off(got.committed, iss) && !off(got.planned, pl) && !off(got.variance, b - iss) && !off(got.balance, b - stock - iss) && !off(got.pending, b - stock - iss - pl), { c, got });
    const fl = [{ code: c, amount: String(money()), store: String(chance(0.5) ? money() : ""), takeoff: String(money()) }, { code: "x" + c, amount: "777", store: "55" }], fa = num(fl[0].amount), fs = num(fl[0].store);
    const fp = A.formBalance({ budget: comb[c], code: c, otherPOs: po, formLines: fl }), fpl = A.formBalance({ budget: comb[c], code: c, otherPOs: po, formLines: fl, isPlan: true });
    rule("ฟอร์ม PO รายรหัส: งบ − Stock (รวมใบนี้) − PO อื่น − ใบนี้", !off(fp.stock, stock + fs) && !off(fp.other, iss) && !off(fp.mine, fa) && !off(fp.balance, b - stock - fs - iss - fa), { c, fp });
    rule("ฟอร์มแผนรายรหัส: ไม่หัก Stock ของแผนเอง = Pending PO หลังบันทึก", !off(fpl.stock, stock) && !off(fpl.balance, b - stock - iss - fa) && !off(fpl.balance, A.codeBalance(c, { budget: comb[c], poEntries: po, plans: [{ supplier: {}, items: fl.map(it => ({ ...it, rounds: [] })) }] }).pending), { c, fpl });
    const net = A.netToOrder(fl[0], { otherPOs: po, otherPlans: plans });
    rule("ต้องสั่งสุทธิ = Take off − Stock บรรทัดนี้ − Stock/PO อื่น − แผนอื่น (ปัดสตางค์)", !off(net, num(fl[0].takeoff) - fs - stock - iss - pl) && r2(net) === net, { c, net });
  });
  const pb = A.projectBalance(sm.budget, po), st = sum(po, p => sum(A.poItems(p), it => num(it.store))), form = [{ amount: "1000.10", store: "200.20" }];
  rule("งบคงเหลือทั้งโครงการ (การ์ดจัดซื้อ) = งบ − Stock − PO", !off(pb.budget, sm.budget) && !off(pb.stock, st) && !off(pb.committed, committed) && !off(pb.balance, sm.budget - st - committed), { pb, st, committed });
  rule("ฟอร์ม PO ทั้งโครงการ: หักยอดและ Stock ของใบที่กำลังกรอก", !off(A.projectBalance(sm.budget, po, form).balance, pb.balance - 1200.3), {});
  const pf = A.formBalance({ budget: sm.budget, otherPOs: po, formLines: form }), pfl = A.formBalance({ budget: sm.budget, otherPOs: po, formLines: form, isPlan: true });
  rule("ฟอร์มทั้งโครงการ: PO หัก Stock ของใบนี้ · แผนไม่หัก", !off(pf.balance, pb.balance - 1200.3) && !off(pfl.balance, pb.balance - 1000.1) && !off(pfl.stock, pb.stock) && !off(pf.other, pb.committed), { pf, pfl });
}
// ตัวอย่างใน brief 1.0.032 (เจ้าของเลือกแบบ 1 วันที่ 2026-12-17): งบ 100,000 · PO A 40,000 Stock 5,000 · ใบที่กรอก 20,000 Stock 3,000
{ const A1 = { id: "A", supplier: { name: "A" }, items: [{ id: "a", code: "511010", amount: "40000", store: "5000", rounds: [] }] }, me = [{ code: "511010", amount: "20000", store: "3000" }];
  const asPO = A.formBalance({ budget: 100000, code: "511010", otherPOs: [A1], formLines: me }), asPlan = A.formBalance({ budget: 100000, code: "511010", otherPOs: [A1], formLines: me, isPlan: true });
  rule("brief: ฟอร์ม PO 32,000 · ฟอร์มแผน 35,000", asPO.balance === 32000 && asPO.stock === 8000 && asPlan.balance === 35000 && asPlan.stock === 5000 && asPlan.mine === 20000 && asPlan.other === 40000, { asPO, asPlan });
  // แก้ PO A เอง: ฟอร์มมีบรรทัดของ A อยู่แล้ว otherPOs ต้องไม่มี A → Stock/ยอดของ A นับครั้งเดียว = Balance Cost เดิม 55,000
  const editA = A.formBalance({ budget: 100000, code: "511010", otherPOs: [], formLines: A1.items });
  rule("แก้ PO เดิม: Stock และยอดของใบนั้นไม่ถูกหักซ้ำ", editA.balance === 55000 && editA.stock === 5000 && editA.other === 0 && editA.mine === 40000 && editA.balance === A.codeBalance("511010", { budget: 100000, poEntries: [A1] }).balance, editA);
  // เส้นแบ่ง: เศษทศนิยมรวมแล้ว 0 พอดีต้องเป็น 0 (ไม่ใช่ −0.00000000000011 ที่จอขึ้น "เกินงบ ฿0.00") · เกินจริง 0.01 ยังติดลบ
  const P = (amount, store) => ({ id: "B", supplier: { name: "B" }, items: [{ id: "b", code: "511010", amount, store, rounds: [] }] }), zero = [{ code: "511010", amount: "900.20", store: "" }];
  const z = A.formBalance({ budget: 1000.30, code: "511010", otherPOs: [P("0", "100.10")], formLines: zero }), o = A.formBalance({ budget: 1000.30, code: "511010", otherPOs: [P("0", "100.10")], formLines: [{ ...zero[0], amount: "900.21" }] });
  rule("เส้นแบ่ง: พอดีงบ = 0 ไม่ติดลบ · เกิน 0.01 = −0.01", Object.is(z.balance, 0) && o.balance === -0.01, { z, o });
  const nz = A.netToOrder({ code: "511010", takeoff: "1000.30", store: "100.10" }, { otherPOs: [P("900.20", "")] }), no = A.netToOrder({ code: "511010", takeoff: "1000.30", store: "100.11" }, { otherPOs: [P("900.20", "")] });
  rule("เส้นแบ่ง ต้องสั่งสุทธิ: พอดี = 0 · เกิน 0.01 = −0.01", Object.is(nz, 0) && no === -0.01, { nz, no });
  const blank = { id: "C", supplier: { name: "C" }, items: [{ id: "c", code: "", amount: "300", store: "500", rounds: [] }] }, nb = A.netToOrder({ code: "", takeoff: "1000", store: "100" }, { otherPOs: [blank] });
  rule("netToOrder ไม่มีรหัส: หักเฉพาะ Stock บรรทัดนี้ (ไม่หักบรรทัดรหัสว่างของ PO อื่น)", nb === 900, nb);
  rule("formBalance รหัสที่ฟอร์มไม่มีบรรทัด = ของ PO อื่นล้วน", A.formBalance({ budget: 100, code: "511010", otherPOs: [blank], formLines: [] }).balance === 100, {}); }
const fx = { id: "FX", date: dayOff(-120), status: "PO Issued", paymentType: "credit", creditDays: 60, supplier: { name: "Fx", poNumber: "FX-1" }, history: [],
  items: [{ id: "i1", code: "511045", amount: "1000", rounds: [{ id: "r1", planDate: dayOff(-100), actualDate: dayOff(-90), actualAmount: "300" }, { id: "r2", planDate: "", actualDate: dayOff(-10), actualAmount: "200" }] }] };
const got = A.poPayLines(fx).map(l => [l.amount, l.status, !!l.short, l.received].join()).join("|");
rule("รับของไม่ครบ → แยก จ่ายแล้ว / รอจ่าย / รอรับของ", got === "300,paid,false,true|200,pending,false,true|500,pending,true,false" && A.poPaidAmount(fx) === 300, { got });
// สองเครื่องแก้เดือนเดียวกันพร้อมกัน (เดือนที่มียอดก่อนแยกคอลัมน์ 50,000): เรากรอก k1 = 20 อีกเครื่องกรอก k2 = 7
// ค่าหลังรวมมีคอลัมน์ปนกัน → ยอดเดือน = 50,000 + 20 + 7 โดยคิดยอดเก่าจากค่าที่เราเขียน (ref)
{ const cols = [{ id: "k1" }, { id: "k2" }], ours = { $columns: cols, m: { 511010: 50020, "511010:k1": 20 } }, merged = { $columns: cols, m: { 511010: 50020, "511010:k1": 20, "511010:k2": 7 } };
  rule("รวมสองเครื่อง: ยอดก่อนแยกคอลัมน์ไม่หาย", A.rollupAdditions(merged, [], ours).m[511010] === 50027, A.rollupAdditions(merged, [], ours).m);
  rule("roll-up ข้อมูลชุดเดียว (ไม่มี ref): ยอดเดิม", A.rollupAdditions(ours).m[511010] === 50020, A.rollupAdditions(ours).m);
  rule("ยอดเก่า + คอลัมน์ ปัดสตางค์", A.monthColsTotal(50000.1, { "a:k1": 0.2 }, "a", cols) === 50000.3, A.monthColsTotal(50000.1, { "a:k1": 0.2 }, "a", cols)); }
// อีกเครื่องลบคอลัมน์ของเดือนจนหมดแล้วพิมพ์ช่องเดียว 5,000 · เราบันทึก k1 = 25,000 ทีหลัง: ค่าคอลัมน์ของเราไม่มีที่อยู่ → ยึดช่องเดียวของเครื่องนั้น
{ const ours = { m: { $columns: [{ id: "k1" }], 511010: 25000, "511010:k1": 25000 } }, server = { m: { $columns: [], 511010: 5000 } };
  const r = A.rollupAdditions({ m: { $columns: [], 511010: 25000, "511010:k1": 25000 } }, [], ours, server).m;
  rule("รวมสองเครื่อง: อีกเครื่องลบคอลัมน์หมด → ยอดช่องเดียวของเครื่องนั้น ไม่มีค่าคอลัมน์ค้าง", r[511010] === 5000 && !("511010:k1" in r), r);
  const r0 = A.rollupAdditions({ m: { $columns: [], 511010: 25000 } }, [], ours, { m: { $columns: [] } }).m;
  rule("รวมสองเครื่อง: อีกเครื่องลบคอลัมน์หมดและไม่มียอด → ไม่มียอดเดือนนี้", !(511010 in r0), r0);
  const mine = { m: { $columns: [], 511010: 7 } };
  rule("เราเองลบคอลัมน์หมด (ref ไม่มีคอลัมน์): ไม่แตะยอด", A.rollupAdditions(mine, [], mine, server).m[511010] === 7, A.rollupAdditions(mine, [], mine, server).m); }

Object.entries(fails).forEach(([k, f]) => console.log(`  ✗ ${k}  ×${f.n}/${checks[k]}  ${JSON.stringify(f.ex[0]).slice(0, 300)}`));
const total = Object.keys(checks).length, bad = Object.keys(fails).length;
console.log(`${total - bad} passed, ${bad} failed (${Object.values(checks).reduce((a, b) => a + b, 0).toLocaleString("en-US")} ครั้ง)`);
process.exit(bad ? 1 : 0);
})().catch(e => { console.log("ERROR", e.stack); process.exit(2); });
