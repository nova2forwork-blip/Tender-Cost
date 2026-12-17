// เครื่องคิดเลขอิสระ: เขียนจากกฎธุรกิจ ห้ามคัดลอกหรือ import สูตรจาก src/ (ถ้าลอกมา จะผิดตามกันและจับอะไรไม่ได้)
const r2 = (x) => Math.round(x * 100) / 100, cents = (x) => Math.round(x * 100);
const num = (v) => { const n = parseFloat(v); return isNaN(n) ? 0 : n; };
const pad = (n) => String(n).padStart(2, "0"), ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (s, n) => { const [y, m, d] = s.split("-").map(Number); return ymd(new Date(y, m - 1, d + n)); };
const today = () => ymd(new Date());
const sum = (a, f) => a.reduce((s, x) => s + f(x), 0);

function createOracle({ accounts, tenders = {}, additions = {}, extra = [], hidden = [], po = [], plans = [] }) {
  const TODAY = today(), THIS_M = TODAY.slice(0, 7), [ty, tm] = THIS_M.split("-").map(Number), NEXT_M = tm === 12 ? `${ty + 1}-01` : `${ty}-${pad(tm + 1)}`;
  const months = Object.keys(additions).filter(m => !m.startsWith("$")), itemsOf = (p) => p.items || [];
  // งบ
  const waste = (c) => r2(num(tenders[c]) * 0.03), addOf = (c) => sum(months, m => num((additions[m] || {})[c]));
  const budgetOf = (c) => r2(num(tenders[c]) + waste(c) + addOf(c));
  const byCode = (list, field) => (c) => r2(sum(list, p => sum(itemsOf(p).filter(it => it.code === c), it => num(it[field]))));
  const committedOf = byCode(po, "amount"), stockOf = byCode(po, "store"), plannedOf = byCode(plans, "amount"), std = accounts.map(a => a.code);
  // PO/แผนยอด 0 ไม่นับเป็น PO (ผู้ใช้ตัดสิน v1.0.023 + 2026-12-16): รหัสที่ QS ซ่อนจะกลับมาเมื่อยอด PO ของรหัสปัดสตางค์แล้วไม่เป็น 0 เท่านั้น
  // ตัวอย่าง: ซ่อน 511160 (งบ 103,000) + PO ยอดสั่ง 0 มีงวด 5,000 → ยังซ่อน งบไม่กลับมารวม · รหัสที่ถูกลบขึ้นเป็นแถวเมื่อยอด PO หรือแผนไม่เป็น 0
  const linkedCodes = [...new Set([...po, ...plans].flatMap(p => itemsOf(p).map(it => it.code)).filter(Boolean))];
  const effHidden = hidden.filter(c => committedOf(c) === 0), topExtras = extra.filter(e => !e.parentCode).map(e => e.code);
  const topCodes = [...std.filter(c => !effHidden.includes(c)), ...topExtras], qsCodes = [...std.filter(c => !hidden.includes(c)), ...topExtras];
  const orphanCodes = linkedCodes.filter(c => !topCodes.includes(c) && (committedOf(c) !== 0 || plannedOf(c) !== 0));   // รหัสที่ถูกลบ/ซ่อนแต่ยังมี PO/แผนที่มียอด
  // แถวไหนขึ้นตาราง (ผู้ใช้ตัดสิน 2026-12-15): มียอดใดยอดหนึ่งไม่เป็น 0 หลังปัดสตางค์ — เศษ 0.10 + 0.20 − 0.30 ไม่นับ · PO ยอด 0 บาทไม่นับ
  const shown = (...v) => v.some(x => r2(x) !== 0);
  const groupOf = (c) => (accounts.find(a => a.code === c) || extra.find(e => e.code === c) || {}).group || "Other";
  const acctCodes = [...topCodes, ...orphanCodes].filter(c => shown(budgetOf(c), committedOf(c), stockOf(c), plannedOf(c)));   // บัญชี/จัดซื้อ: งบ · PO · Stock · แผน
  // กลุ่ม (กราฟ + ชีต By Group) ใช้ยอดรวมของกลุ่ม (ผู้ใช้ตัดสิน 2026-12-15): งบ +5,000 กับ −5,000 ไม่มี PO/Stock/แผน → กลุ่มซ่อน
  // ทั้งที่ 2 รหัสยังขึ้นแถวในตาราง (ทุกคอลัมน์ของกลุ่มเป็น "-" และแท่ง 0 ทำให้กราฟมือถือรก)
  const acctGroups = [...new Set([...topCodes, ...orphanCodes].map(groupOf))].filter(g => { const cs = [...topCodes, ...orphanCodes].filter(c => groupOf(c) === g); return shown(...[budgetOf, committedOf, stockOf, plannedOf].map(f => sum(cs, f))); });
  const poTotal = (p) => r2(sum(itemsOf(p), it => num(it.amount)));
  const budgetTotal = r2(sum(topCodes, budgetOf)), committed = r2(sum(po, poTotal)), stockTotal = r2(sum(po, p => sum(itemsOf(p), it => num(it.store))));
  // การ์ด "งบคงเหลือ" หน้าจัดซื้อ = งบ − Stock − PO (เจ้าของเลือก 2026-12-16, v1.0.031) · การ์ดบัญชี "คงเหลือ" ยังเป็นงบ − PO
  const budgetLeft = r2(budgetTotal - stockTotal - committed);
  // งวดรับของ / จ่ายเงิน
  const term = (p) => p.paymentType === "cash" ? 0 : (isNaN(parseInt(p.creditDays, 10)) ? 30 : parseInt(p.creditDays, 10));
  const received = (r) => !!r.actualDate && r.actualDate <= TODAY && num(r.actualAmount) > 0;
  const roundPaid = (p, r) => p.status === "Paid" || (received(r) && addDays(r.actualDate, term(p)) <= TODAY);
  const itemRecv = (it) => sum((it.rounds || []).filter(received), r => num(r.actualAmount));
  const firstDate = (a) => a.filter(Boolean).sort()[0] || "";
  const payLines = (p) => {
    const out = [], due = (d) => d ? addDays(d, term(p)) : "";
    const add = (idx, it, amount, rec, paid, date, short = false) => out.push({ idx, code: it.code, amount, received: rec, paid, paidAmount: paid ? amount : 0, payDate: due(date), short });
    itemsOf(p).forEach((it, idx) => {
      const amt = num(it.amount), rs = it.rounds || [], ramt = (r) => num(r.actualAmount) || num(r.planAmount);
      if (!(amt > 0)) return;
      if (rs.length && Math.abs(sum(rs, ramt) - amt) <= 0.5) return rs.forEach(r => { if (ramt(r) > 0) add(idx, it, ramt(r), received(r), p.status === "Paid" || roundPaid(p, r), r.actualDate || r.planDate); });
      if (p.status === "Paid") return add(idx, it, amt, rs.some(received), true, firstDate(rs.map(r => r.actualDate)) || firstDate(rs.map(r => r.planDate)));
      let left = amt;   // ยอดงวดไม่เท่ายอดสั่ง: แตกเป็นงวดที่รับแล้ว (ไม่เกินยอดสั่ง) + ส่วนที่ยังรอของ
      rs.filter(received).sort((a, b) => a.actualDate.localeCompare(b.actualDate)).forEach(r => { const a = r2(Math.min(num(r.actualAmount), left)); if (a <= 0.005) return; left -= a; add(idx, it, a, true, roundPaid(p, r), r.actualDate); });
      left = r2(left); if (left > 0.005) add(idx, it, left, false, false, firstDate(rs.filter(r => !received(r)).map(r => r.actualDate || r.planDate)), rs.some(received));
    });
    return out.map(l => ({ ...l, month: l.payDate.slice(0, 7), status: l.paid ? "paid" : (l.received && l.payDate && l.payDate < TODAY ? "late" : "pending") }));
  };
  const paidOf = (p) => r2(sum(payLines(p), l => l.paidAmount));
  const invoicedOf = (p) => ["Invoiced", "Paid"].includes(p.status) ? poTotal(p) : Math.max(r2(sum(itemsOf(p), it => Math.min(itemRecv(it), num(it.amount)))), paidOf(p));
  // สถานะ
  const priced = (p) => itemsOf(p).filter(it => num(it.amount) > 0), roundsOf = (p) => itemsOf(p).flatMap(it => it.rounds || []);
  const covers = (p, f) => priced(p).length > 0 && priced(p).every(it => cents(f(it)) >= cents(num(it.amount)));
  const isPaid = (p) => (p.status === "Paid" && poTotal(p) > 0) || covers(p, it => sum((it.rounds || []).filter(r => received(r) && roundPaid(p, r)), r => num(r.actualAmount)));
  const isLate = (p) => !covers(p, itemRecv) && roundsOf(p).some(r => !r.actualDate && r.planDate && r.planDate < TODAY);
  const stage = (p) => isPaid(p) ? "paid" : covers(p, itemRecv) ? "received" : roundsOf(p).some(received) ? "partial" : "waiting";
  // ตาราง "ของเข้ารายเดือน" (ผู้ใช้ตัดสิน 2026-12-16): เงินในงวดลงเดือน — รับแล้ว = ยอดรับจริง เดือนที่รับ ·
  // PO ยังไม่รับ = ยอดที่กรอกเป็นยอดจริง ไม่มีใช้ยอดแผน ลงเดือนของวันรับ/วันแผน/วันที่ PO · แผน = ยอดแผน ลงเดือนวันแผน/วันที่แผน
  // แถว = กติกาบัญชี หรือมีเดือนใดเดือนหนึ่งปัดแล้วไม่เป็น 0 (ห้ามซ่อนเงินในงวด แม้ยอดสั่งเป็น 0)
  // ป้าย "ยอดสั่ง 0" = รหัสที่มีรายการยอดสั่งปัดแล้วเป็น 0 แต่เงินในงวดของรายการนั้นในเดือนใดเดือนหนึ่งปัดแล้วไม่เป็น 0
  const imCells = {}, imZeroSet = new Set();
  const imRoundsOf = (p, isPlan) => itemsOf(p).map(it => [it, (it.rounds || []).map(r => isPlan ? [(r.planDate || p.date || "").slice(0, 7), num(r.planAmount)]
    : received(r) ? [r.actualDate.slice(0, 7), num(r.actualAmount)] : [(r.actualDate || r.planDate || p.date || "").slice(0, 7), num(r.actualAmount) || num(r.planAmount)])]);
  [...plans.flatMap(p => imRoundsOf(p, true)), ...po.flatMap(p => imRoundsOf(p, false))].forEach(([it, rs]) => {
    rs.forEach(([mk, a]) => { if (it.code && mk && a) { const c = (imCells[it.code] = imCells[it.code] || {}); c[mk] = (c[mk] || 0) + a; } });
    const perMonth = {}; rs.forEach(([mk, a]) => { perMonth[mk] = (perMonth[mk] || 0) + a; });   // ดูทีละเดือนเหมือนแถว: 0.004 + 0.004 เดือนเดียว = 0.01 → ติดป้าย
    if (it.code && r2(num(it.amount)) === 0 && Object.values(perMonth).some(a => r2(a) !== 0)) imZeroSet.add(it.code);
  });
  const imMonths = [...new Set(Object.values(imCells).flatMap(Object.keys))].sort(), imCell = (c, mk) => r2((imCells[c] || {})[mk] || 0);
  const imRows = [...new Set([...acctCodes, ...Object.keys(imCells).filter(c => imMonths.some(mk => imCell(c, mk) !== 0))])];
  const lines = po.flatMap(payLines), remain = (l) => Math.max(0, l.amount - l.paidAmount), notInYet = (l) => !l.received && !l.paid && l.payDate && l.payDate < TODAY;
  return {
    TODAY, extra, months, waste, addOf, topCodes, qsCodes, orphanCodes, budgetOf, committedOf, stockOf, plannedOf, budgetTotal, committed, stockTotal, budgetLeft, poTotal, payLines, lines, stage,
    paid: r2(sum(po, paidOf)), invoiced: r2(sum(po, invoicedOf)),
    itemPaid: (p, idx) => r2(sum(payLines(p).filter(l => l.idx === idx), l => l.paidAmount)),
    qs: { base: r2(sum(qsCodes, c => num(tenders[c]))), waste: r2(sum(qsCodes, waste)), add: r2(sum(qsCodes, addOf)) },
    stageCount: (s) => po.filter(p => stage(p) === s).length, lateCount: po.filter(isLate).length,
    dueNow: r2(sum(lines.filter(l => l.month && l.month <= THIS_M && !notInYet(l)), remain)), dueNext: r2(sum(lines.filter(l => l.month === NEXT_M), remain)),
    overCodes: topCodes.filter(c => budgetOf(c) > 0 && committedOf(c) > budgetOf(c) + 0.005),
    statusOf: (b, c) => c > 0 && b <= 0 ? "ไม่มีงบ" : c > b && b > 0 ? "เกินงบ" : c > 0 ? "OK" : b > 0 ? "ยังไม่ PO" : "-",
    // ไฟล์ "Export เดือนนี้" ของ QS: ยอดสะสมถึงเดือนที่เลือก — แถวขึ้นเมื่อ ราคาเดิม · ยอดสะสมถึงเดือนนี้ · งานเพิ่มเดือนนี้ ไม่เป็น 0 หลังปัดสตางค์
    qsMonthRows: (m) => qsCodes.filter(c => shown(num(tenders[c]), num(tenders[c]) + waste(c) + sum(months.filter(x => x <= m), x => num((additions[x] || {})[c])), num((additions[m] || {})[c]),
      ...Object.keys(additions[m] || {}).filter(k => k.startsWith(c + ":")).map(k => num(additions[m][k])))),   // ยอดที่พิมพ์แยกคอลัมน์ในเดือนนี้ก็นับ (ผู้ใช้ยืนยัน 2026-12-15: ขึ้นเฉพาะเดือนที่มีการพิมพ์ยอด)
    // ช่อง "อื่น ๆ / รายการย่อย" ของเดือน m (แบบ ก ผู้ใช้ยืนยัน 2026-12-16): ยอดที่บันทึกของรหัส ที่ไม่ได้พิมพ์ไว้ในคอลัมน์ใดของเดือนนั้น
    // คอลัมน์ของเดือน = ที่ตั้งในเดือนนั้น ถ้าเดือนนั้นไม่ได้ตั้ง ใช้ชุดของโครงการ (ข้อมูลแบบเก่า) · ไม่มียอดที่บันทึก = ไม่มีส่วนเกิน
    qsMonthOther: (m, c) => { const o = additions[m] || {}, cols = o.$columns ?? additions.$columns ?? [], typed = sum(cols, k => num(o[`${c}:${k.id}`]));
      return c in o ? r2(num(o[c]) - typed) : 0; },
    qsMonthHasCols: (m) => ((additions[m] || {}).$columns ?? additions.$columns ?? []).length > 0,
    acctGroups, qsRows: qsCodes.filter(c => shown(num(tenders[c]), budgetOf(c), ...months.map(m => num((additions[m] || {})[c])))),   // QS ดูฝั่งงบอย่างเดียว: ราคาเดิม · งานเพิ่มเดือนใดเดือนหนึ่ง · งบรวม
    rows: acctCodes.map(c => ({ code: c, budget: budgetOf(c), committed: committedOf(c) })),   // รหัสงบติดลบก็เป็นแถว (ผู้ใช้ยืนยัน 2026-12-15: งบรวม 201,000)
    itemCount: sum(po, p => itemsOf(p).length),
    // imBudgetOf: แถวที่ขึ้นเพราะเงินในงวดอย่างเดียว (ซ่อน/ไม่อยู่ในรายการ) ไม่ดึงงบกลับมา
    imMonths, imCell, imRows, imBudgetOf: (c) => [...topCodes, ...orphanCodes].includes(c) ? budgetOf(c) : 0, imZero: [...imZeroSet], imMonthTotal: (mk) => r2(sum(Object.keys(imCells), c => (imCells[c] || {})[mk] || 0)),
  };
}
module.exports = { createOracle, r2, addDays, today };
