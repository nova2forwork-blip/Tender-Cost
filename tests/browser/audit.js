// เปิดแอปจริงใน Chromium แล้วเทียบตัวเลขทุกหน้า + Excel กับเครื่องคิดเลขอิสระ (oracle.js)
// ใช้: node tests/browser/audit.js [จำนวนโครงการสุ่ม=3] [seed เริ่มต้น=1] [ไฟล์ข้อมูลจริง.json]   (ไฟล์ข้อมูลจริงห้ามอยู่ใน repo)
const launch = require("./launch.js"), fs = require("fs"), path = require("path");
const { buildApp, SRC } = require("../build.js"), { createOracle, r2, addDays, today } = require("./oracle.js");
const N = parseInt(process.argv[2] || "3", 10), SEED0 = parseInt(process.argv[3] || "1", 10), REAL = process.argv[4] && JSON.parse(fs.readFileSync(process.argv[4], "utf8"));
const coreTxt = fs.readFileSync(path.join(SRC, "core.jsx"), "utf8"), a0 = coreTxt.indexOf("const ACCOUNTS = [");
const ACCOUNTS = [...coreTxt.slice(a0, coreTxt.indexOf("];", a0)).matchAll(/code:"(\d+)",\s*name:"([^"]*)",\s*group:"([^"]*)"/g)].map(m => ({ code: m[1], name: m[2], group: m[3] }));

function gen(seed) {
  let s = seed * 7919 + 13; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  const pick = (a) => a[Math.floor(rnd() * a.length)], chance = (p) => rnd() < p, money = (lo, hi) => r2(lo + rnd() * (hi - lo)), ago = (lo, n) => d(-(lo + Math.floor(rnd() * n)));
  const T = today(), d = (k) => addDays(T, k);
  const codes = ACCOUNTS.map(a => [rnd(), a.code]).sort((a, b) => a[0] - b[0]).slice(0, 14).map(x => x[1]);
  const tenders = { $saved: true }; codes.slice(0, 10).forEach(c => { tenders[c] = chance(0.15) ? 0 : money(10000, 3000000); });
  const extra = [{ code: `EX-g${seed}a`, name: `Extra item A ${seed}`, group: "Other" }]; if (chance(0.5)) extra.push({ code: `EX-g${seed}b`, name: `Extra item B ${seed}`, group: "Materials" });
  extra.forEach(e => { tenders[e.code] = money(5000, 900000); });
  const hidden = [codes[10], codes[11]], additions = {};                      // codes[11] มี PO → ต้องไม่หายจากยอดรวม
  [d(-150), d(-60), d(-10)].map(x => x.slice(0, 7)).forEach((m, mi) => {
    const o = { $saved: true };
    if (mi === 1) { o.$columns = [{ id: "k1", name: "Col one" }, { id: "k2", name: "Col two" }];
      codes.slice(0, 6).forEach(c => { if (!chance(0.6)) return; const a = money(-5000, 80000), b = money(0, 40000); o[`${c}:k1`] = a; o[`${c}:k2`] = b; o[c] = r2(a + b); });
    } else codes.slice(0, 8).concat(extra.map(e => e.code)).forEach(c => { if (chance(0.5)) o[c] = money(-20000, 250000); });
    additions[m] = o;
  });
  const poCodes = [...codes.slice(0, 9), codes[11], codes[12], extra[0].code];   // codes[12] ไม่มีงบ
  const R = (k, p, pa, a, aa) => ({ id: "r" + k, planDate: p || "", planAmount: pa != null ? String(pa) : "", actualDate: a || "", actualAmount: aa != null ? String(aa) : "" });
  const kinds = {
    future: (x) => [R(1, d(5 + Math.floor(rnd() * 60)), x)], late: (x) => [R(1, ago(3, 60), x)], noplan: () => [R(1)], dateonly: (x) => [R(1, d(-30), x, d(-10))], futureact: (x) => [R(1, d(-3), x, d(4), x)],
    full1: (x) => { const a = ago(1, 120); return [R(1, a, x, a, x)]; },
    full2: (x) => { const h = r2(x * 0.4), g = r2(x - h); return [R(1, d(-90), h, ago(40, 50), h), R(2, d(-20), g, ago(1, 30), g)]; },
    partial: (x) => { const h = r2(x * 0.3); return [R(1, d(-70), h, ago(35, 40), h), R(2, pick([d(-5), d(20)]), r2(x - h))]; },
    short: (x) => [R(1, d(-100), null, ago(60, 40), r2(x * 0.25)), R(2, "", null, ago(1, 50), r2(x * 0.3))],
  };
  const po = [...Array(12 + Math.floor(rnd() * 14))].map((_, i) => {
    const items = [...Array(chance(0.25) ? 2 : 1)].map((_, k) => { const amt = money(1000, 900000); return { id: `it${k}`, code: pick(poCodes), amount: String(amt), store: chance(0.3) ? String(money(0, 20000)) : "", ...(chance(0.2) ? { pct: String(Math.round(rnd() * 400) / 10) } : {}), rounds: kinds[pick(Object.keys(kinds))](amt).map(r => ({ ...r, id: `${i}${k}${r.id}` })) }; });
    const pay = pick(["credit", "credit", "cash"]), status = chance(0.08) ? "Paid" : chance(0.06) ? "Invoiced" : "PO Issued";
    return { id: `P${seed}_${i}`, date: ago(0, 200), status, ...(status === "Paid" ? { paidDate: d(-2) } : {}), supplier: { name: pick(["Alpha", "Beta", "Gamma", "Delta"]), poNumber: `PO-${seed}-${i}` }, paymentType: pay, creditDays: pay === "cash" ? "" : pick([30, 45, 60, 0, ""]), items, history: [] };
  });
  const pa = String(money(1000, 300000));
  const plans = chance(0.6) ? [{ id: "PL" + seed, isPlan: true, date: d(-5), status: "PO Issued", supplier: { name: "", poNumber: "" }, paymentType: "credit", creditDays: 30, items: [{ id: "pli", code: codes[0], amount: pa, rounds: [R("p", d(30), pa)] }], history: [] }] : [];
  return { name: `Audit ${seed}`, tenders, additions, extra, hidden, po, plans };
}

const clean = (s) => String(s ?? "").replace(/ /g, " ").replace(/\s+/g, " ").trim();
const toNum = (t) => (/^[(-]/.test(t) ? -1 : 1) * parseFloat(t.replace(/[(),-]/g, ""));
const numOf = (s) => { const m = clean(s).match(/\(?-?[\d,]*\d(\.\d+)?\)?/); return m ? toNum(m[0]) : NaN; };
const decimals = (s) => (clean(s).match(/-?[\d,]+\.\d\d/g) || []).map(toNum);
const near = (a, b, tol = 0.011) => Math.abs(a - b) <= tol, kfmt = (v) => v === 0 ? "0" : v >= 1e6 ? (v / 1e6).toFixed(1) + "M" : (v / 1e3).toFixed(0) + "K";

(async () => {
  const url = await buildApp(), browser = await launch(), results = [];
  // เคสตายตัว (tests/fixtures/*.json ข้อมูลสมมติ) รันทุกครั้ง ไม่ต้องรอให้การสุ่มเจอ
  const FIX = path.join(__dirname, "..", "fixtures"), fixed = fs.existsSync(FIX) ? fs.readdirSync(FIX).filter(f => f.endsWith(".json")).sort().map(f => JSON.parse(fs.readFileSync(path.join(FIX, f), "utf8"))) : [];
  const projects = [...fixed, ...(REAL ? [REAL] : []), ...[...Array(N)].map((_, i) => gen(SEED0 + i))];
  for (const P of projects) {
    const O = createOracle({ accounts: ACCOUNTS, ...P }), start = results.length;
    let area = ""; const ok = (check, cond, detail = "") => results.push({ project: P.name, area, check, ok: !!cond, detail: cond ? "" : String(typeof detail === "string" ? detail : JSON.stringify(detail)).slice(0, 300) });
    const eq = (check, got, exp, tol) => ok(check, near(got, exp, tol), `หน้าจอ ${got} · ควรเป็น ${exp}`), eq1 = (c, g, e) => eq(c, g, Math.round(e), 1);
    const KV = { "tcs-projects": [{ id: "p1", name: P.name, area: "1", panels: "1", createdAt: "2025-01-01T00:00:00Z" }], "tcs-tenders-p1": P.tenders, "tcs-additions-p1": P.additions, "tcs-extra-p1": P.extra, "tcs-hidden-p1": P.hidden, "tcs-po-p1": P.po, "tcs-inplan-p1": P.plans };
    const visit = async (name, role, fn, enter = true) => {
      area = name; const page = await browser.newPage({ viewport: { width: 1500, height: 1000 } }), errors = []; page.setDefaultTimeout(5000);
      page.on("pageerror", e => errors.push(e.message)); await page.route(/^https?:/, r => r.abort());
      await page.addInitScript((a) => { window.__SESSION = { id: "u1", name: "A", role: a.role }; window.__KV = a.kv; }, { kv: KV, role });
      await page.goto(url); if (enter) await page.getByText(P.name, { exact: true }).first().click(); await page.waitForTimeout(400);
      const text = (sel, dflt = "") => page.locator(sel).first().innerText({ timeout: 1500 }).catch(() => dflt);
      const card = async (label) => numOf(await page.locator(".stat-card", { hasText: label }).first().locator(".stat-val").innerText({ timeout: 1500 }).catch(() => ""));
      const sheets = async () => { await page.evaluate(() => { window.__SHEETS.length = 0; window.__WS = []; }); await page.locator("button", { hasText: /Export/ }).first().click(); await page.waitForTimeout(600); await moneyCells(page); const fN = await formulaCells(page), s = await page.evaluate(() => window.__SHEETS); s.formulaN = fN; return s; };
      // ทุกช่องที่จัดรูปแบบเป็นเงิน (ทุกชีต) ต้องเป็นตัวเลขจริง ปัดสตางค์แล้ว ไม่เป็น -0 และใช้รูปแบบชุดเดียวที่ผู้ใช้เลือก
      // (ศูนย์แสดง "-" ด้วยรูปแบบ ไม่ใช่พิมพ์ "-") · หัวคอลัมน์เงินต้องไม่ใช่จำนวน/ชิ้น/% — กันคอลัมน์นับจำนวนหลุดไปโดนรูปแบบเงิน
      // ทุกช่องที่มีสูตร: ค่าที่เก็บไว้ต้องเท่ากับผลที่ Excel จะคำนวณใหม่ตอนเปิดไฟล์ (รวมสูตรข้ามชีต เช่นการ์ด "งานเพิ่ม" = TOTAL ของชีตงบประมาณ)
      // ไม่งั้นแอปพรีวิว (เห็นค่าที่เก็บ) กับ Excel (เห็นผลสูตร) แสดงคนละเลข · ช่องข้อความในการบวกของ Excel = #VALUE!
      const formulaCells = async (pg) => { const r = await pg.evaluate(() => {
        const byName = Object.fromEntries((window.__WS || []).filter(w => w.__name).map(w => [w.__name, w])), bad = []; let n = 0;
        const col = (L) => [...L].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1, REF = "(?:'([^']+)'!)?([A-Z]{1,3})(\\d+)";
        (window.__WS || []).forEach(ws => Object.entries(ws).forEach(([k, cell]) => {
          if (!cell || typeof cell.f !== "string") return; n++;
          const get = (sh, c, row) => { if (sh && !byName[sh]) { bad.push(String(ws["0,0"]?.v || "").slice(0, 20) + " [" + k + "] =" + cell.f + ": ไม่พบชีต " + sh); return undefined; } return (sh ? byName[sh] : ws)?.[`${c},${row - 1}`]?.v; };
          let e = cell.f.replace(new RegExp("SUM\\(" + REF + ":([A-Z]{1,3})(\\d+)\\)", "g"), (_, sh, L1, r1, L2, r2) => { let t = 0;
            for (let c = col(L1); c <= col(L2); c++) for (let rr = +r1; rr <= +r2; rr++) { const v = get(sh, c, rr); if (typeof v === "number") t += v; }
            return "(" + t + ")"; });
          e = e.replace(new RegExp(REF, "g"), (_, sh, L, row) => { const v = get(sh, col(L), +row); return v === undefined ? "(0)" : typeof v === "number" ? "(" + v + ")" : "(NaN)"; });
          let want; try { want = Function("ROUND", "return (" + e + ")")((x, d) => Math.round(x * 10 ** d) / 10 ** d); } catch (x) { want = NaN; }
          const v = cell.v, where = String(ws["0,0"]?.v || "").slice(0, 20) + " [" + k + "] =" + cell.f;
          if (!(typeof v === "number" && Math.abs(v - want) <= 0.005)) bad.push(where + ": เก็บ " + v + " แต่ Excel จะได้ " + want);
        }));
        return { n, bad };
      }); ok("Excel: ค่าในช่องสูตร = ผลที่ Excel คำนวณ (รวมการ์ดที่ชี้ไปชีตอื่น)", !r.bad.length, r.bad.slice(0, 4).join(" · ")); return r.n; };
      const moneyCells = async (pg) => { const r = await pg.evaluate(() => {
        const THB = '"฿"#,##0.00;("฿"#,##0.00);"-"', USD = '"$"#,##0.00;("$"#,##0.00);"-"', ALLOWED = [THB, USD, "#,##0", "0.0%"], bad = []; let n = 0;
        (window.__WS || []).forEach(ws => {
          const title = String(ws["0,0"]?.v || "").slice(0, 20), at = (c, r) => ws[`${c},${r}`];
          for (const [k, cell] of Object.entries(ws)) {
            const m = k.match(/^(\d+),(\d+)$/), f = cell?.s?.numFmt; if (!m || !f) continue;
            const c = +m[1], r = +m[2], v = cell.v, where = `${title} [แถว ${r + 1} คอลัมน์ ${c + 1}]`;
            if (!ALLOWED.includes(f) || (f === "#,##0" && !(cell.s?.alignment?.horizontal === "center" && cell.s?.font?.sz < 9))) { bad.push(`${where}: รูปแบบ ${f}`); continue; }   // #,##0 ได้เฉพาะแถวตัวเลขบนกราฟ (จัดกลาง ตัวเล็ก 8.5) · การ์ด/ตารางเงินต้องเป็น ฿ ทศนิยม 2
            if (f === "0.0%") continue;
            n++;
            if (typeof v !== "number" || !isFinite(v)) { bad.push(`${where}: ${JSON.stringify(v === undefined ? "undefined" : v)} ไม่ใช่ตัวเลข`); continue; }
            if (Object.is(v, -0)) bad.push(`${where}: -0`);
            if ((f === THB || f === USD) && Math.round(v * 100) / 100 !== v) bad.push(`${where}: ${v} ไม่ได้ปัดสตางค์`);   // ตรงเป๊ะ: เศษ -0.00000000000011 ต้องเป็น 0 ไม่งั้น Excel แสดง (฿0.00)
            if (f === THB || f === USD) { let h = ""; for (let rr = r - 1; rr >= 0 && !h; rr--) { const x = at(c, rr)?.v; if (typeof x === "string" && x.trim() && x !== "-") h = x; }
              if (/จำนวน|qty|count|ชิ้น|หน่วย|^\s*%|สัดส่วน/i.test(h)) bad.push(`${where}: หัวคอลัมน์ "${h}" ไม่ใช่เงิน`); }
          }
        });
        return { n, bad };
      }); ok("Excel: ช่องเงินทุกช่องเป็นตัวเลขปัดสตางค์ ไม่เป็น -0 รูปแบบ ฿/$ ชุดเดียว", r.n > 0 && !r.bad.length, r.n ? r.bad.slice(0, 6).join(" · ") : "ไม่พบช่องเงินเลย"); };
      try { await fn({ page, text, card, sheets }); } catch (e) { ok("เดินหน้าจอจนจบ", false, e.message); }
      area = name; ok("ไม่มี error ในหน้า", !errors.length, errors.join(" | ")); await page.close();
    };
    const poCodes = [...new Set(P.po.flatMap(p => p.items.map(it => it.code)))];
    // ชุดรหัสที่ขึ้นเป็นแถว ต้องเท่ากับที่ oracle คิดจากกฎ (ทุกหน้า/ทุกชีตใช้กติกาเดียว ยอดรวมจึงตรงกัน)
    const bodyCodes = (s, head = "Acc. Code") => { const h = (s || []).findIndex(x => x[0] === head), t = (s || []).findIndex((x, i) => i > h && x.includes("TOTAL"));
      return h < 0 || t < 0 ? ["(ไม่พบหัวตาราง/TOTAL)"] : s.slice(h + 1, t).filter(x => x[0] !== "" || x[1] !== "").map(x => (P.extra.find(e => e.code === x[0] || (x[0] === "(เพิ่มเอง)" && e.name === x[1])) || {}).code || String(x[0])); };
    const sameSet = (label, got, exp) => { const a = [...got].map(String).sort(), b = [...exp].map(String).sort(); ok(label, a.length === b.length && a.every((x, i) => x === b[i]), { เกิน: a.filter(x => !b.includes(x)), ขาด: b.filter(x => !a.includes(x)) }); };

    await visit("QS", "qs", async ({ page, text, card, sheets }) => {
      const withValue = async (label, kind, rowAttr, exp, pool = O.qsCodes) => {   // ปุ่ม "เฉพาะที่มีค่า" (ผู้ใช้ยืนยัน 2026-12-15): ชุดรหัสต้องตรงกติกา Excel QS ทั้งสองทาง
        const rows = await page.locator(`tr[${rowAttr}]`).evaluateAll((t, a) => t.map(r => [r.getAttribute(a), r.dataset.group, (r.querySelector("[data-group-chip]") || {}).textContent || ""]), rowAttr);
        sameSet(`${label}: รหัสที่ขึ้น`, rows.map(r => r[0]), exp);
        eq(`${label}: ตัวนับ (ซ่อน N)`, +((clean(await page.locator(`[data-hide-empty=${kind}]`).innerText()).match(/ซ่อน (\d+)/) || [0, 0])[1]), pool.length - exp.length, 0);
        const bad = rows.filter((r, i) => r[2] !== (i === 0 || rows[i - 1][1] !== r[1] ? r[1] : ""));   // หัวกลุ่ม = แถวแรกของช่วงกลุ่ม ชื่อตรงกลุ่มของแถว · ไม่มีหัวกลุ่มลอยไม่มีแถว
        ok(`${label}: หัวกลุ่มอยู่ที่แถวแรกของแต่ละช่วงกลุ่มเท่านั้น`, rows.length === 0 ? !(await page.locator("[data-group-chip]").count()) : !bad.length, bad.slice(0, 4));
      };
      const qsh = await sheets();   // Excel QS (สรุป / งบประมาณ / รายเดือน) — ตรวจช่องเงินทุกช่อง
      ok("Excel QS: มีช่องสูตรให้ตรวจ (การ์ดสรุปชี้ TOTAL ชีตอื่น)", qsh.formulaN > 0, "ไม่พบช่องสูตรเลย — ตรวจสูตรผ่านลอย ๆ");   // ไฟล์บัญชี/จัดซื้อไม่มีสูตร จึงบังคับเฉพาะ QS
      const QB = qsh.find(x => String(x[0][0]).startsWith("งบประมาณ")) || [], QM = qsh.find(x => String(x[0][0]).startsWith("รายการเพิ่มรายเดือน")) || [], qt = QB.find(x => x[1] === "TOTAL") || [];
      sameSet("Excel QS งบประมาณ: รหัสที่ขึ้นแถว", bodyCodes(QB), O.qsRows); sameSet("Excel QS รายเดือน (สรุป): รหัสที่ขึ้นแถว", bodyCodes(QM), O.qsRows);
      ok("Excel QS งบประมาณ TOTAL: ราคาเดิม / เผื่อ 3% / งานเพิ่ม / รวม", near(qt[3], O.qs.base) && near(qt[4], O.qs.waste) && near(qt[5], O.qs.add) && near(qt[6], O.qs.base + O.qs.waste + O.qs.add), qt.slice(3, 7));
      eq1("ราคาเดิมรวม", await card("ราคาเดิมรวม"), O.qs.base); eq1("เผื่อเศษ 3%", await card("เผื่อเศษ/สูญเสีย"), O.qs.waste); eq1("งานเพิ่มรวม", await card("งานเพิ่ม"), O.qs.add);
      eq1("รวมทั้งหมด = ราคาเดิม + 3% + งานเพิ่ม", await card("รวมทั้งหมด"), O.qs.base + O.qs.waste + O.qs.add);
      await page.locator("[data-hide-empty=baseline]").click(); await page.waitForTimeout(250);
      await withValue("ปุ่มเฉพาะที่มีค่า (ราคาเดิม)", "baseline", "data-qs-row", O.qsRows);
      const hid = O.qsCodes.find(c => /^\d+$/.test(c) && !O.qsRows.includes(c));   // ค้นหารหัสที่ถูกซ่อน: (ซ่อน N) นับเฉพาะรหัสที่ตรงคำค้น
      if (hid) { const box = page.getByPlaceholder(/ค้นหา Account Code/).first(), pool = O.qsCodes.filter(c => String(c).includes(hid));
        await box.fill(hid); await page.waitForTimeout(250);
        await withValue(`ปุ่มเฉพาะที่มีค่า + ค้นหา ${hid}`, "baseline", "data-qs-row", pool.filter(c => O.qsRows.includes(c)), pool);
        await box.fill(""); await page.waitForTimeout(200); }
      await page.locator("[data-hide-empty=baseline]").click(); await page.waitForTimeout(200);
      const ms = O.months.slice().sort(); if (!ms.length) return;
      await page.getByText("รายการเพิ่มรายเดือน").click(); await page.waitForTimeout(350);
      const msh = await sheets();   // ปุ่มแรกในแท็บนี้ = "Export เดือนนี้"
      const last0 = ms[ms.length - 1]; sameSet(`Excel QS เดือน ${last0}: รหัสที่ขึ้นแถว`, bodyCodes(msh.find(x => String(x[0][0]).startsWith("เพิ่มรายเดือน"))), O.qsMonthRows(last0));
      // ยอดเดือน = ยอดรวมที่บันทึก (ตัวเดียวกับงบทุกฝ่าย/Excel) — ตรวจทุกเดือน ไม่ใช่แค่เดือนล่าสุด: เดือนที่บันทึกก่อนมีคอลัมน์เคยขึ้น 0 เฉพาะตอนเปิดดูเดือนนั้น
      const sumM = (m) => O.qsCodes.reduce((a, c) => a + (parseFloat((P.additions[m] || {})[c]) || 0), 0), bfOf = (m) => O.qs.base + O.qs.waste + ms.filter(x => x < m).reduce((a, x) => a + sumM(x), 0);
      const kidCodes = new Set(P.extra.filter(e => e.parentCode).map(e => e.parentCode));
      const monthChecks = async (m) => {
        const bf = bfOf(m), add = sumM(m);
        eq1(`รายเดือน ${m}: ยอดยกมา`, await card("ยอดยกมา"), bf); eq1(`รายเดือน ${m}: เพิ่มเดือนนี้`, await card("เพิ่มเดือนนี้"), add); eq1(`รายเดือน ${m}: รวมสะสม`, await card("รวมสะสมถึงเดือนนี้"), bf + add);
        // ช่องท้ายตาราง: [รวม N, ยอดก่อนหน้า, +, ...ช่องเพิ่มเดือนนี้ (คอลัมน์ / อื่น ๆ / ช่องว่างใต้ปุ่มเพิ่มรายการ), =, รวมสะสม, ว่าง] · ยอด 0 แสดง "–"
        const fv = (await page.locator(".mscroll tfoot tr").first().locator("td").allInnerTexts().catch(() => [])).map(t => decimals(t)[0] ?? 0);
        eq(`รายเดือน ${m} แถวรวม: ยอดก่อนหน้า`, fv[1], bf, 0.02); eq(`รายเดือน ${m} แถวรวม: ช่องเพิ่มเดือนนี้รวมกัน`, fv.slice(2, -2).reduce((a, v) => a + v, 0), add, 0.02); eq(`รายเดือน ${m} แถวรวม: รวมสะสม`, fv[fv.length - 2], bf + add, 0.02);
        const expOther = O.qsMonthHasCols(m) && O.qsCodes.some(c => O.qsMonthOther(m, c) !== 0);
        ok(`รายเดือน ${m}: คอลัมน์ "อื่น ๆ" ขึ้นเฉพาะเดือนที่มียอดนอกคอลัมน์ (เหมือน Excel)`, (await page.locator("[data-qsm-other-head]").count() > 0) === expOther, `ควร${expOther ? "ขึ้น" : "ไม่ขึ้น"}`);
        const cells = await page.locator("[data-qsm-other]").evaluateAll(es => es.map(e => [e.dataset.qsmOther, e.innerText]));
        const bad = cells.filter(([c, t]) => !kidCodes.has(c) && !near(decimals(t)[0] ?? 0, O.qsMonthOther(m, c))).map(([c, t]) => `${c}: ${clean(t)} ควรเป็น ${O.qsMonthOther(m, c)}`);
        ok(`รายเดือน ${m}: ช่อง "อื่น ๆ" รายแถว = ยอดรวมที่บันทึก − ผลรวมคอลัมน์`, !bad.length, bad.slice(0, 4));
      };
      await page.locator("[data-hide-empty=monthly]").click(); await page.waitForTimeout(250);
      for (const m of [...ms].reverse()) { await page.locator(`[data-month='${m}']`).first().click(); await page.waitForTimeout(300);
        await monthChecks(m); await withValue(`ปุ่มเฉพาะที่มีค่า (รายเดือน ${m})`, "monthly", "data-qsm-row", O.qsMonthRows(m)); }
    });

    await visit("จัดซื้อ", "procurement", async ({ page, text, card, sheets }) => {
      eq1("งบคงเหลือ = งบ − Stock − PO", await card("งบคงเหลือ"), O.budgetLeft); eq1("ผูกพันแล้ว", await card("ผูกพันแล้ว"), O.committed); eq1("ชำระแล้ว", await card("ชำระแล้ว"), O.paid);
      for (const st of ["waiting", "partial", "received", "paid"]) eq(`ชิปสถานะ ${st}`, numOf(await text(`[data-po-filter=${st}]`, "x")), O.stageCount(st), 0);
      eq("ชิปของเข้าล่าช้า", numOf(await text("[data-attention=late-incoming] b", "0")), O.lateCount, 0);
      eq("ท้ายตาราง PO = ผูกพัน", numOf(await page.locator("[data-po-table] tfoot td").nth(1).innerText()), O.committed);
      for (const code of poCodes) {
        eq(`ยอดกลุ่ม ${code}`, numOf(await page.locator(`tbody[data-po-group='${code}'] tr.po-grp td`).nth(1).innerText().catch(() => "")), O.committedOf(code));
        const b = O.budgetOf(code), left = r2(b - O.stockOf(code) - O.committedOf(code)); if (!(b > 0)) continue;   // ปัดสตางค์ก่อนเลือกคำ: เศษ −0.00000000000011 คือพอดีงบ ไม่ใช่ "เกินงบ"
        const g = clean(await text(`tbody[data-po-group='${code}'] tr.po-grp`)), word = left < 0 ? "เกินงบ ฿" : "ต้องสั่งเพิ่ม ฿", f = (v) => Math.round(v).toLocaleString("en-US");
        ok(`หัวกลุ่ม ${code}: งบ + ${left < 0 ? "เกินงบ" : "ต้องสั่งเพิ่ม"}`, g.includes("งบ ฿" + f(b)) && [-1, 0, 1].some(e => g.includes(word + f(Math.abs(left) + e))), `${g} · ควรเป็น ${left}`);
      }
      for (const p of P.po.slice(0, 8)) {
        const ix = await page.locator("tr.po-row").evaluateAll((rs, no) => rs.findIndex(r => (r.cells[0]?.innerText || "").split("\n")[0].trim() === no), p.supplier.poNumber);
        if (ix < 0) { ok(`รายละเอียด ${p.supplier.poNumber}: หาแถวเจอ`, false); continue; }
        await page.locator("tr.po-row").nth(ix).click(); await page.waitForTimeout(200);
        const txt = clean(await page.locator("text=/^ของเข้า .* จ่ายเงิน .แบ่งงวดได้/").locator("xpath=..").innerText().catch(() => "")), got = [...txt.matchAll(/จ่ายแล้ว\s*([\d,]+\.\d\d)/g)].map(m => toNum(m[1])), exp = p.items.map((_, i) => O.itemPaid(p, i));
        ok(`รายละเอียด ${p.supplier.poNumber}: จ่ายแล้วรายรายการ`, got.length === exp.length && got.every((v, i) => near(v, exp[i])), { got, exp });
        await page.keyboard.press("Escape"); await page.waitForTimeout(150);
      }
      area = "สรุปรหัส";
      for (const code of poCodes) {
        await page.locator(`tbody[data-po-group='${code}'] [data-open-code='${code}']`).first().click();
        const box = page.locator(`[data-code-summary='${code}']`); await box.waitFor();
        const tile = async (k) => { const t = clean(await box.locator(`[data-code-tile=${k}]`).innerText()); return { v: numOf(t.slice(t.indexOf("฿"))), pct: numOf((t.match(/([\d.,]+)%/) || [])[1]), t }; };
        const b = O.budgetOf(code), left = r2(b - O.stockOf(code) - O.committedOf(code)), po = await tile("po"), stock = await tile("stock"), bal = await tile("balance"), pct = (v) => Math.round(v / b * 1000) / 10;
        eq(`${code}: Tender Cost`, numOf(await box.locator("[data-code-budget]").innerText()), b); eq(`${code}: PO`, po.v, O.committedOf(code)); eq(`${code}: Stock`, stock.v, O.stockOf(code));
        ok(`${code}: ${left < 0 ? "เกินงบ" : "คงเหลือ"} = Tender − Stock − PO`, near(bal.v, Math.abs(left)) && bal.t.startsWith(left < 0 ? "เกินงบ" : "คงเหลือ"), `${bal.t} · ควรเป็น ${left}`);
        if (b > 0) ok(`${code}: % ของ Tender`, near(po.pct, pct(O.committedOf(code)), 0.06) && near(stock.pct, pct(O.stockOf(code)), 0.06), [po.pct, stock.pct]);
        else ok(`${code}: ไม่มีงบ → ไม่แสดง %`, isNaN(po.pct) && isNaN(stock.pct), po.t);
        eq(`${code}: จำนวน PO`, await box.locator("[data-code-po]").count(), P.po.filter(p => p.items.some(it => it.code === code)).length, 0);
        const rowSum = async (sel) => (await box.locator(sel).allInnerTexts()).reduce((s, x) => s + numOf(x.slice(x.indexOf("฿"))), 0);
        ok(`${code}: แถวราย PO รวมยอดและ Stock = ทั้งรหัส`, near(await rowSum("[data-code-po-amt]"), O.committedOf(code), 0.05) && near(await rowSum("[data-code-po-stock]"), O.stockOf(code), 0.05), code);
        await page.keyboard.press("Escape"); await box.waitFor({ state: "detached" });
      }
      area = "Excel จัดซื้อ"; const shP = await sheets();
      const row = await page.evaluate(() => { const ws = (window.__WS || []).find(w => String(w["0,0"]?.v || "").startsWith("สรุปจัดซื้อ")); return ws && [0, 2, 4, 6].map(c => ws[`${c},4`]?.v); });
      ok("การ์ด: จำนวน PO / มูลค่ารวม / จ่ายแล้ว / คงค้าง", row && row[0] === P.po.length && near(row[1], O.committed) && near(row[2], O.paid) && near(row[3], O.committed - O.paid), row);

      // ── ตาราง "รายการของเข้ารายเดือน" (แท็บแผนของเข้า): จอต้องตรง oracle ทุกแถว + ตรงชีต Excel "ของเข้ารายเดือน"
      area = "ของเข้ารายเดือน (จอ)";
      await page.locator("button, [role=tab], a, div").filter({ hasText: /^แผนของเข้า$/ }).first().click(); await page.waitForTimeout(400);
      const imRead = () => page.evaluate(() => {
        const tb = document.querySelector("[data-im-table]"); if (!tb) return null;
        const cells = (tr) => Object.fromEntries([...(tr ? tr.querySelectorAll("[data-im]") : [])].map(td => [td.dataset.im, td.innerText]));
        return { head: [...tb.querySelectorAll("thead th")].map(th => th.innerText.replace(/[▲▼]/g, "").trim()), rows: [...tb.querySelectorAll("tbody tr[data-im-row]")].map(tr => ({ code: tr.dataset.imRow, c: cells(tr), zero: !!tr.querySelector("[data-im-zero]") })),
          empty: !!tb.querySelector("[data-im-empty]"), total: cells(tb.querySelector("tfoot tr[data-im-total]")), text: tb.innerText };
      });
      const line1 = (t) => clean(String(t ?? "").split("\n")[0]), mv = (t) => line1(t) === "-" ? 0 : numOf(line1(t));   // "-" = 0 · "(5,000.00)" = −5000
      const cellSum = (t) => String(t ?? "").split("\n").map(clean).filter(x => /\d/.test(x) && !/^[$≈]|USD/.test(x)).reduce((a2, x) => a2 + numOf(x), 0);   // ช่องเดือน: รับแล้ว + PO รอเข้า + แผน
      const IMx = shP.find(x => String(x[0][0]).startsWith("ของเข้ารายเดือน")), im = await imRead();
      ok("มีตารางบนจอ ⇔ มีชีต Excel ของเข้ารายเดือน", !!im === !!IMx, { จอ: !!im, Excel: !!IMx });
      ok("มีตาราง ⇔ มีเงินในงวด (oracle) — PO ยอดสั่ง 0 อย่างเดียวก็ต้องขึ้นตาราง", !!im === O.imMonths.length > 0, { จอ: !!im, เดือน: O.imMonths });
      if (im && IMx) {
        const expRow = (c) => { const bd = O.imBudgetOf(c), st = O.stockOf(c), cm = O.committedOf(c), pl = O.plannedOf(c); return { budget: bd, stock: st, issue: cm, pending: r2(bd - st - cm - pl), balance: r2(bd - st - cm) }; };
        const KEYS = ["budget", "stock", "issue", "pending", "balance"];
        sameSet("รหัสที่ขึ้นแถว = กติกาบัญชี + มีเงินในงวด (oracle)", im.rows.map(r => r.code), O.imRows);
        sameSet("ป้าย \"ยอดสั่ง 0\" = รหัสที่มีรายการยอดสั่ง 0 แต่มีเงินในงวด", im.rows.filter(r => r.zero).map(r => r.code), O.imZero);
        ok("หัวเดือน = เดือนที่มีเงินในงวด (oracle)", JSON.stringify(Object.keys(im.total).filter(k => k.startsWith("m:")).map(k => k.slice(2))) === JSON.stringify(O.imMonths), O.imMonths);
        ok("ท้ายตารางมีช่องครบ", Object.keys(im.total).length === im.head.length - 4, Object.keys(im.total));
        const xName = (c) => (IMx.find(x => String(x[0]) === c) || [])[1];
        const nameOk = (r) => xName(r.code) !== undefined ? clean(r.c.name) === clean(xName(r.code)) : IMx.some(x => x[0] === "(เพิ่มเอง)" && clean(x[1]) === clean(r.c.name));   // รายการเพิ่มเองที่ยังอยู่: Excel แสดง "(เพิ่มเอง)" แทนรหัส · รหัสที่ถูกลบคงรหัสเดิม
        ok("ชื่อบัญชี: จอ = Excel ทุกแถว", im.rows.every(nameOk), im.rows.filter(r => !nameOk(r)).map(r => [r.code, r.c.name, xName(r.code)]));
        for (const r of im.rows) {
          const e = expRow(r.code), got = Object.fromEntries(KEYS.map(k => [k, mv(r.c[k])]));
          ok(`${r.code}: Tender / Stock / Issue PO / Pending PO / Balance Cost`, KEYS.every(k => near(got[k], e[k])), { จอ: got, ควรเป็น: e });
          ok(`${r.code}: ช่องเดือน = เงินในงวด (oracle)`, O.imMonths.every(mk => near(cellSum(r.c["m:" + mk]), O.imCell(r.code, mk))), O.imMonths.map(mk => [mk, r.c["m:" + mk], O.imCell(r.code, mk)]));
          ok(`${r.code}: TOTAL ของแถว = ผลรวมช่องเดือน`, near(mv(r.c.total), Object.keys(r.c).filter(k => k.startsWith("m:")).reduce((a2, k) => a2 + cellSum(r.c[k]), 0)), r.c.total);
        }
        const sumO = (k) => r2(O.imRows.reduce((a2, c) => a2 + expRow(c)[k], 0));
        ok("ท้ายตารางแต่ละเดือน = เงินในงวดทุกรหัส (oracle) — ไม่มีเงินหายจากท้ายตาราง", O.imMonths.every(mk => near(mv(im.total["m:" + mk]), O.imMonthTotal(mk))), O.imMonths.map(mk => [mk, im.total["m:" + mk], O.imMonthTotal(mk)]));
        ok("TOTAL: Tender = งบรวม · Stock · Issue PO = ผูกพัน", near(mv(im.total.budget), O.budgetTotal) && near(mv(im.total.stock), O.stockTotal) && near(mv(im.total.issue), O.committed), im.total);
        ok("TOTAL: Pending PO / Balance Cost = ผลรวมรายรหัส (oracle)", near(mv(im.total.pending), sumO("pending")) && near(mv(im.total.balance), sumO("balance")), { จอ: [im.total.pending, im.total.balance], ควรเป็น: [sumO("pending"), sumO("balance")] });
        // เทียบชีต Excel: หัวเดือนชุดเดียวกัน · ท้ายตารางทุกช่องเดือน + TOTAL + Pending + Balance เท่ากัน
        const hx = IMx.find(x => x[0] === "Acc. Code") || [], tx = IMx.find(x => x[1] === "TOTAL") || [], mNames = hx.slice(8, hx.length - 2), mKeys = Object.keys(im.total).filter(k => k.startsWith("m:"));
        ok("หัวเดือน: จอ = Excel", JSON.stringify(im.head.slice(8, im.head.length - 2)) === JSON.stringify(mNames), { จอ: im.head.slice(8, -2), Excel: mNames });
        ok("ท้ายตาราง ช่องเดือน = Excel TOTAL", mKeys.length === mNames.length && mKeys.every((k, i) => near(mv(im.total[k]), tx[8 + i])), { จอ: mKeys.map(k => im.total[k]), Excel: tx.slice(8, 8 + mNames.length) });
        ok("ท้ายตาราง TOTAL ของเข้า = Excel = ผลรวมช่องเดือน", near(mv(im.total.total), tx[8 + mNames.length]) && near(mv(im.total.total), mKeys.reduce((a2, k) => a2 + mv(im.total[k]), 0)), [im.total.total, tx[8 + mNames.length]]);
        ok("ท้ายตาราง Pending / Balance = Excel", near(mv(im.total.pending), tx[7]) && near(mv(im.total.balance), tx[tx.length - 1]), [im.total.pending, tx[7], im.total.balance, tx[tx.length - 1]]);
        ok("ท้ายตารางแต่ละช่องเดือน = ผลรวมแถวของเดือนนั้น", mKeys.every(k => near(mv(im.total[k]), im.rows.reduce((a2, r) => a2 + cellSum(r.c[k]), 0))), mKeys);
        ok("ไม่มีเศษ (0.00) / -0.00 ในตาราง", !/\(0\.00\)|-0\.00/.test(im.text), (im.text.match(/.{0,30}(\(0\.00\)|-0\.00).{0,10}/) || [""])[0]);
        // ค้นหา: เจอรหัสเดียว → TOTAL รวมเฉพาะแถวที่เห็น · ไม่เจอเลย → ข้อความแทนแถว ท้ายตาราง "-" ไม่พัง
        const box = page.getByPlaceholder("ค้นหา Acc. Code / ชื่อบัญชี"), one = O.imRows[0];
        if (one) {
          await box.fill(one); await page.waitForTimeout(250); const s1 = await imRead(), hit = s1.rows.map(r => r.code);
          ok(`ค้นหา ${one}: แถวที่เห็นมี ${one} และ TOTAL = ผลรวมแถวที่เห็น`, hit.includes(one) && near(mv(s1.total.budget), r2(hit.reduce((a2, c) => a2 + expRow(c).budget, 0))) && near(mv(s1.total.balance), r2(hit.reduce((a2, c) => a2 + expRow(c).balance, 0))), { hit, total: s1.total });
        }
        await box.fill("ไม่มีรหัสนี้-zz"); await page.waitForTimeout(250); const s0 = await imRead();
        ok("ค้นหาไม่เจอ: ไม่มีแถว · มีข้อความแจ้ง · ท้ายตารางเป็น - ทุกช่อง", s0 && s0.rows.length === 0 && s0.empty && Object.keys(s0.total).length > 0 && Object.values(s0.total).every(v => line1(v) === "-"), s0 && { rows: s0.rows.length, empty: s0.empty, total: s0.total });
        await box.fill(""); await page.waitForTimeout(250); eq("ล้างช่องค้นหา: แถวกลับมาครบ", (await imRead()).rows.length, O.imRows.length, 0);
        // Excel: แถวป้าย "ยอดสั่ง 0" ใช้สีส้มที่ช่องรหัส/ชื่อเท่านั้น (ไม่เติมข้อความในช่องเงิน) + คำอธิบายสีบรรทัดที่ 2
        const xZero = await page.evaluate(() => { const ws = (window.__WS || []).find(w => String(w["0,0"]?.v || "").startsWith("ของเข้ารายเดือน")); if (!ws) return null;
          const out = []; for (let r = 4; ws["1," + r]; r++) if (ws["1," + r]?.s?.font?.color?.rgb === "D97706") out.push(String(ws["0," + r]?.v)); return { codes: out, legend: String(ws["0,1"]?.v || "") }; });   // คีย์ stub = "คอลัมน์,แถว"
        if (xZero) { sameSet("Excel: แถวสีส้ม = รหัสป้ายยอดสั่ง 0", xZero.codes, O.imZero); ok("Excel: บรรทัดคำอธิบายสีส้ม ⇔ มีรหัสยอดสั่ง 0", /รหัสสีส้ม/.test(xZero.legend) === O.imZero.length > 0, xZero.legend); }
        // จอแคบ < 768px: ตรึงแค่ Acc. Code · Acc. Name เลื่อนไปกับตัวเลข (จอกว้างยังตรึงทั้งคู่)
        const pin = () => page.evaluate(() => { const g = (sel) => { const el = document.querySelector(sel); return el && getComputedStyle(el).position + "/" + getComputedStyle(el).left; }; return { code: g("[data-im-table] thead th"), name: g("[data-im-table] thead th.im-name"), body: g("[data-im-table] tbody td.im-name") }; });
        const wide = await pin(); await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(250); const narrow = await pin(); await page.setViewportSize({ width: 1500, height: 1000 }); await page.waitForTimeout(150);
        ok("จอกว้าง: ตรึง Acc. Code + Acc. Name", /^sticky\/0px$/.test(wide.code) && /^sticky\/(?!auto)/.test(wide.name) && (!im.rows.length || /^sticky\/(?!auto)/.test(wide.body)), wide);
        ok("จอ 390px: ตรึงแค่ Acc. Code", /^sticky\/0px$/.test(narrow.code) && /\/auto$/.test(narrow.name) && (!im.rows.length || /^static/.test(narrow.body)), narrow);
      }
    });

    await visit("บัญชี", "accounting", async ({ page, text, card, sheets }) => {
      eq1("งบประมาณ", await card("งบประมาณ (QS)"), O.budgetTotal); eq1("ผูกพันแล้ว", await card("ผูกพันแล้ว"), O.committed); eq1("วางบิลแล้ว", await card("วางบิลแล้ว"), O.invoiced); eq1("ชำระแล้ว", await card("ชำระแล้ว"), O.paid);
      // แผงต้องจ่าย/ชิปเกินงบ render พร้อมการ์ดหลังโหลดโครงการเสร็จ (App รอ projReadyId) → รอการ์ดขึ้นก่อน แล้ว count() = 0 คือไม่มีจริง ไม่ต้องรอ timeout ทีละจุด
      await page.locator(".stat-card", { hasText: "ชำระแล้ว" }).first().waitFor();
      const has = async (sel) => (await page.locator(sel).count()) > 0;
      const due = async (k) => { if (!await has(`[data-due=${k}]`)) return 0; return numOf((await text(`[data-due=${k}]`)).split("\n").find(x => x.includes("฿"))); };
      eq1("ครบกำหนดเดือนนี้ (รวมค้าง)", await due("this"), O.dueNow); eq1("เตรียมเดือนหน้า", await due("next"), O.dueNext);
      ok("ไม่ขึ้น 'เลยกำหนด' กับของที่ยังไม่รับ", !(await has("[data-pay-panel]") && /เลยกำหนด/.test(await text("[data-pay-panel]"))) || O.lines.some(l => l.status === "late"));
      eq("ชิปหมวดเกินงบ", await has("[data-attention=over-budget]") ? numOf(await text("[data-attention=over-budget] b")) : 0, O.overCodes.length, 0);
      if (O.acctGroups.length) sameSet("กราฟตามกลุ่ม: กลุ่มที่ขึ้นกราฟ", JSON.parse(await page.locator("[data-bars]").first().getAttribute("data-bars").catch(() => "[]")).map(d => d.group), O.acctGroups);
      const tog = page.locator("[data-pay-panel] button[aria-expanded]");   // ปุ่มเดียวกันทั้งเปิด/ปิด (ข้อความเปลี่ยนเป็น "ซ่อนรายการ")
      if (await tog.count()) { await tog.click(); await page.waitForTimeout(200);
        const secs = await page.locator("[data-pay-sec]").evaluateAll(e => Object.fromEntries(e.map(x => [x.dataset.paySec, parseFloat(x.dataset.secTotal)])));
        eq("รายการต้องจ่ายตาม Supplier เดือนนี้ = การ์ด", secs.now ?? 0, O.dueNow, 0.02); eq("รายการต้องจ่ายตาม Supplier เดือนหน้า = การ์ด", secs.next ?? 0, O.dueNext, 0.02);
        await tog.click(); await page.waitForTimeout(200);
        ok("ปิดรายการต้องจ่ายได้ (ปุ่มเดิมกดซ้ำ)", await tog.getAttribute("aria-expanded") === "false" && await page.locator("[data-pay-sec]").count() === 0); }
      await page.locator("[data-acc-show=all]").click().catch(() => {}); await page.waitForTimeout(200);
      const rows = Object.fromEntries((await page.locator("[data-acc-table] tbody tr[data-acc-row]").evaluateAll(t => t.map(r => [r.dataset.accRow, [3, 4, 5].map(i => r.cells[i].innerText)]))));
      sameSet("จอบัญชี ตาราง Acc. Code: รหัสที่ขึ้นแถว", Object.keys(rows), O.rows.map(r => r.code));
      for (const r of O.rows) { const v = (rows[r.code] || []).map(t => t.trim().startsWith("—") ? 0 : numOf(t)); ok(`แถว ${r.code}: งบ / PO / ส่วนต่าง`, v.length === 3 && near(v[0], r.budget) && near(v[1], r.committed) && near(v[2], r2(r.budget - r.committed)), { v, r }); }
      const f = decimals(await text("[data-acc-table] tfoot")); ok("ท้ายตาราง งบ / PO / ส่วนต่าง", near(f[0], O.budgetTotal) && near(f[1], O.committed) && near(f[2], O.budgetTotal - O.committed), f);
      // ส่วนต่างรวม (ท้ายตาราง + การ์ดผูกพันแล้ว) ตรวจข้อความและสีจริงบนจอ: เศษทศนิยมต้องไม่ขึ้น "-0.00" สีแดง หรือ "เกินงบ ฿0" (ผู้ใช้ขอ 2026-12-15)
      { const tv = r2(O.budgetTotal - O.committed), cell = page.locator("[data-total-variance]").first(), txt = clean(await cell.innerText({ timeout: 1500 }).catch(() => ""));
        const red = (await cell.evaluate(e => getComputedStyle(e).color).catch(() => "")) === "rgb(239, 68, 68)";
        ok("ท้ายตาราง ส่วนต่าง: ไม่ขึ้น -0.00 · สีแดงเฉพาะเมื่อติดลบจริง", txt && !/-0\.00\b/.test(txt) && red === (tv < 0) && near(decimals(txt)[0], tv), { txt, red, tv });
        const sub = clean(await page.locator(".stat-card", { hasText: "ผูกพันแล้ว" }).first().innerText({ timeout: 1500 }).catch(() => "")), word = tv < 0 ? "เกินงบ" : "คงเหลือ", other = tv < 0 ? "คงเหลือ" : "เกินงบ";
        if (O.budgetTotal > 0) ok(`การ์ดผูกพันแล้ว: ขึ้น "${word}" ตามส่วนต่างหลังปัดสตางค์`, sub.includes(word + " ฿") && !sub.includes(other + " ฿") && near(numOf(sub.split(word + " ")[1] || ""), Math.round(Math.abs(tv)), 1), { sub, tv }); }
      // กดหัวคอลัมน์ "ส่วนต่าง" → เรียงน้อยไปมาก (เกินงบมากสุดอยู่บน) ครบทุกแถว
      if (O.rows.length > 1) { await page.locator("[data-acc-table] thead span", { hasText: "ส่วนต่าง" }).first().click(); await page.waitForTimeout(200);
        const sv = await page.locator("[data-acc-table] tbody tr[data-acc-row]").evaluateAll(t => t.map(r => [r.dataset.accRow, r.cells[5].innerText]));
        const vals = sv.map(([, x]) => x.trim().startsWith("—") ? 0 : numOf(x));
        sameSet("เรียงตามส่วนต่าง: ครบทุกรหัส", sv.map(([c]) => c), O.rows.map(r => r.code));
        ok("เรียงตามส่วนต่าง: น้อยไปมาก", vals.every((v, i) => i === 0 || vals[i - 1] <= v + 1e-9), sv.slice(0, 6)); }
      await page.locator(".seg-tab", { hasText: "ตารางรวมเดือน" }).click(); await page.waitForTimeout(300);
      const mf = (await page.locator("tfoot").last().locator("td").allInnerTexts()).map(t => { const m = t.replace(/ /g, " ").split("\n")[0].match(/\(?-?[\d,]+\.\d\d\)?/); return m ? toNum(m[0]) : 0; });
      const withMonth = r2(O.lines.filter(l => l.month).reduce((a, l) => a + l.amount, 0)), balPO = r2(O.budgetTotal - O.stockTotal - O.committed), exp = [O.budgetTotal, O.stockTotal, O.committed, balPO, withMonth], got = [mf[2], mf[3], mf[4], mf[5], mf[mf.length - 1]];   // 1.0.035 แถว TOTAL แยกเป็น TOTAL + ช่องชื่อ ตรงคอลัมน์กับแถวตัวเลข
      if (O.rows.length) ok("ตารางรวมเดือน TOTAL: Tender · Stock · Issue PO · Balance PO · รวมจ่าย", got.every((v, i) => near(v, exp[i])), { got, exp });
      else ok("ตารางรวมเดือน ไม่มีแถว: ขึ้น \"ยังไม่มีข้อมูล\" ไม่มีท้ายตาราง", await page.getByText("— ยังไม่มีข้อมูล —").count() > 0, mf);
      sameSet("จอบัญชี ตารางรวมเดือน: รหัสที่ขึ้นแถว", await page.locator("tr[data-mx-row]").evaluateAll(t => t.map(r => r.dataset.mxRow)), O.rows.map(r => r.code));
      { const mx = await page.locator("tr[data-mx-row]").evaluateAll(t => t.map(r => r.dataset.mxRow + ": " + r.innerText.replace(/\s+/g, " ")).filter(x => /\(0\.00\)|-0\.00\b/.test(x)));   // เศษทศนิยมต้องไม่ขึ้นเป็นยอดติดลบ 0.00
        ok("จอบัญชี ตารางรวมเดือน: ไม่มี (0.00) / -0.00 จากเศษทศนิยม", !mx.length, mx.slice(0, 3)); }

      area = "Excel บัญชี"; const sh = await sheets(), sheet = (title, need = true) => { const s = sh.find(x => String(x[0][0]).startsWith(title)); ok(need ? `มีชีต ${title}` : `ไม่มีชีต ${title} (ไม่มีข้อมูล)`, !!s === need); return s || []; }, val = (v) => typeof v === "number" && isFinite(v) ? v : NaN;   // ช่องเงินต้องเป็นตัวเลข: "-" / "" / null / undefined / NaN → NaN → near() ไม่ผ่าน
      const nameOf = (c) => (P.extra.find(e => e.code === c) || {}).name, rowOf = (s, c) => s.find(x => x[0] === c || (nameOf(c) && x[1] === nameOf(c))), total = (s) => s.find(x => x[1] === "TOTAL") || [];
      const S = sheet("สรุปงบประมาณ"), IM = sheet("ของเข้ารายเดือน"), MX = sheet("ตารางรวมเดือน", O.rows.length > 0), PE = sheet("รายการ PO ทั้งหมด").filter(r => /^\d{4}-\d\d-\d\d$/.test(String(r[0]))), PL = sheet("แผนจ่ายเงิน", O.lines.length > 0);   // 2 ชีตนี้ไม่สร้างเมื่อไม่มีแถว/งวดจ่าย (เช่นโครงการที่มีแต่ PO ยอดสั่ง 0)
      for (const r of O.rows) {
        const s = rowOf(S, r.code), left = r2(r.budget - O.stockOf(r.code) - r.committed), im = rowOf(IM, r.code), mx = rowOf(MX, r.code);
        ok(`Summary ${r.code}`, s && near(s[3], r.budget) && near(s[4], r.committed) && near(s[5], r2(r.budget - r.committed)) && (r.budget > 0 ? near(s[6], r.committed / r.budget, 1e-6) : s[6] === "—") && s[7] === O.statusOf(r.budget, r.committed), s);
        const pct = [...P.po, ...P.plans].flatMap(p => p.items).filter(it => it.code === r.code && !isNaN(parseFloat(it.pct))).map(it => parseFloat(it.pct));
        ok(`ของเข้ารายเดือน ${r.code}: Tender / % Take off (พิมพ์เอง) / Issue PO / Balance Cost`, im && near(im[2], r.budget) && (pct.length ? near(im[4], pct.reduce((a, v) => a + v, 0) / 100, 1e-9) : im[4] === "-") && near(im[6], r.committed) && near(im[im.length - 1], left), im && [im[2], im[4], im[6], im[im.length - 1]]);
        ok(`ตารางรวมเดือน ${r.code}: Tender − Stock − Issue PO = Balance PO`, mx && near(val(mx[2]), r.budget) && near(val(mx[3]), O.stockOf(r.code)) && near(val(mx[4]), r.committed) && near(val(mx[5]), left), mx && mx.slice(0, 6));
      }
      for (const [nm, s] of [["สรุปงบประมาณ", S], ...(O.rows.length ? [["ตารางรวมเดือน", MX]] : [])]) sameSet(`Excel ${nm}: รหัสที่ขึ้นแถว`, bodyCodes(s), O.rows.map(r => r.code));
      if (IM.length) sameSet("Excel ของเข้ารายเดือน: รหัสที่ขึ้นแถว (กติกาบัญชี + มีเงินในงวด)", bodyCodes(IM), O.imRows);
      const G = sheet("สรุปตามกลุ่ม"), gt = G.find(x => x[0] === "TOTAL") || [];
      sameSet("Excel สรุปตามกลุ่ม: กลุ่มที่ขึ้นแถว", G.slice(G.findIndex(x => x[0] === "Group") + 1, G.findIndex(x => x[0] === "TOTAL")).map(x => x[0]).filter(Boolean), O.acctGroups); eq("สรุปตามกลุ่ม TOTAL งบ", gt[1], O.budgetTotal); eq("สรุปตามกลุ่ม TOTAL PO", gt[2], O.committed);
      eq("Summary TOTAL งบ", total(S)[3], O.budgetTotal); eq("Summary TOTAL PO", total(S)[4], O.committed); eq("ของเข้ารายเดือน TOTAL งบ", total(IM)[2], O.budgetTotal); eq("ของเข้ารายเดือน TOTAL PO", total(IM)[6], O.committed);
      const t = total(MX); if (O.rows.length) ok("ตารางรวมเดือน TOTAL", near(val(t[2]), O.budgetTotal) && near(val(t[3]), O.stockTotal) && near(val(t[4]), O.committed) && near(val(t[5]), balPO), t.slice(0, 6));
      eq("PO Entries: จำนวนแถว", PE.length, O.itemCount, 0); eq("PO Entries: ยอดรวม", PE.reduce((a, r) => a + r[6], 0), O.committed);
      const ia = (PL[3] || []).indexOf("ยอดต้องจ่าย (THB)"), is = (PL[3] || []).indexOf("สถานะจ่าย"), body = PL.slice(4).filter(r => typeof r[ia] === "number" && r[7] !== "TOTAL"), add = (a) => r2(a.reduce((x, r) => x + r[ia], 0));
      eq("แผนจ่าย: รวม = มูลค่า PO", add(body), O.committed); eq("แผนจ่าย: จ่ายแล้ว = การ์ดชำระแล้ว", add(body.filter(r => r[is] === "จ่ายแล้ว")), O.paid); eq("แผนจ่าย: จำนวนงวด", body.length, O.lines.length, 0);
      eq("แผนจ่าย: จำนวนเกินกำหนดจ่าย", body.filter(r => r[is] === "เกินกำหนดจ่าย").length, O.lines.filter(l => l.status === "late").length, 0);
    });

    await visit("หน้าโครงการ", "accounting", async ({ text }) => {
      const c = clean(await text("[data-project-card=p1]")), badge = (label, n) => ok(`${label} ${n}`, n ? new RegExp(`(^|\\D)${n}\\s*${label}`).test(c) : !c.includes(label), c);
      ok("งบรวม", c.includes("฿" + kfmt(O.budgetTotal)), c); ok("ต้องจ่ายเดือนนี้", O.dueNow < 500 || c.includes("฿" + kfmt(O.dueNow)), c); badge("ของเข้าล่าช้า", O.lateCount); badge("หมวดเกินงบ", O.overCodes.length);
    }, false);
    // fixture ที่มี usdRate: ส่งออก Excel ทั้ง 3 ฝ่ายอีกรอบแบบเปิด USD แล้วตรวจเฉพาะช่องเงิน (฿ และ $) — ช่อง $ ต้องเป็นตัวเลขปัดสตางค์ ไม่เป็น -0 เหมือนช่องบาท
    // (ตรวจอื่น ๆ อ่านตัวเลขตามตำแหน่งคอลัมน์แบบไม่มี USD จึงไม่รันในรอบนี้)
    if (P.usdRate) {
      KV["tcs-projects"] = [{ ...KV["tcs-projects"][0], usdRate: P.usdRate }];
      for (const role of ["qs", "procurement", "accounting"]) await visit(`Excel USD ${role}`, role, async ({ page, sheets }) => {
        const ush = await sheets();
        // USD ของแถว TOTAL = บาท TOTAL ÷ อัตรา (ไม่ใช่ผลรวม USD ที่ปัดทีละแถว) · สองคอลัมน์ท้ายของ TOTAL คือ บาท แล้ว USD
        if (role === "qs") for (const nm of ["งบประมาณ", "รายการเพิ่มรายเดือน"]) { const t = ((ush.find(x => String(x[0][0]).startsWith(nm)) || []).find(x => x[1] === "TOTAL") || []).filter(v => v !== "" && v != null), th = t[t.length - 2], us = t[t.length - 1];
          ok(`Excel QS ${nm} TOTAL: USD = บาท ÷ อัตรา (แถวเดียวกัน)`, typeof th === "number" && typeof us === "number" && Math.abs(us - Math.round(th / parseFloat(P.usdRate) * 100) / 100) < 0.005, t); }
        const usd = await page.evaluate(() => (window.__WS || []).reduce((n, ws) => n + Object.values(ws).filter(c => String(c?.s?.numFmt || "").startsWith('"$"')).length, 0));
        ok("มีช่อง $ ให้ตรวจ", usd > 0, "ไม่พบช่องรูปแบบ USD เลย");
      });
    }
    const mine = results.slice(start); if (mine.some(r => !r.ok)) console.log(`  ${P.name}: ${mine.filter(r => r.ok).length}/${mine.length}`);
  }
  await browser.close();
  const bad = results.filter(r => !r.ok), groups = {}; bad.forEach(r => { const k = `${r.area} · ${r.check.replace(/\d{6}|EX-\w+|PO-[\d-]+/g, "…")}`; (groups[k] = groups[k] || []).push(r); });
  Object.entries(groups).forEach(([k, v]) => console.log(`  ✗ ${k}  ×${v.length}\n      ${v[0].project} | ${v[0].check} | ${v[0].detail}`));
  console.log(`${results.length - bad.length} passed, ${bad.length} failed`); process.exit(bad.length ? 1 : 0);
})().catch(e => { console.log("ERROR", e.stack); process.exit(2); });
