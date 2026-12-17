// หน้าตา · มือถือ 390px · ภาษาอังกฤษ: เปิดทุกแผนกบนจอคอมและมือถือ ทั้งไทยและอังกฤษ ด้วยข้อมูลสมมติ (ไม่อ่าน/เขียนฐานข้อมูลจริง)
// ตรวจเฉพาะหน้าตาและข้อความ ไม่ตรวจตัวเลข (ตัวเลขอยู่ใน audit.js) · ภาพหน้าจอทุกจอเก็บไว้ที่ node_modules/.cache/tender-tests/screens/
const launch = require("./launch.js"), fs = require("fs"), path = require("path"), { buildApp, OUT } = require("../build.js");
const SHOTS = path.join(OUT, "screens"); fs.mkdirSync(SHOTS, { recursive: true });
const NAME = "Alpha Tower";
const PO1 = { id: "P1", date: "2026-09-02", status: "PO Issued", supplier: { name: "Alpha", poNumber: "TEST-1" }, paymentType: "credit", creditDays: 30, history: [],
  items: [{ id: "i1", code: "511015", amount: "60000", pct: "60", store: "5000", rounds: [{ id: "r1", planDate: "2026-09-20", planAmount: "60000", actualDate: "", actualAmount: "" }] }] };
const KV = () => ({ "tcs-projects": [{ id: "p1", name: NAME, area: "1200", panels: "40", createdAt: "2026-09-01T00:00:00Z" }], "tcs-tenders-p1": { "511010": 111111, "511015": 200000, $saved: true },
  // เดือนที่บันทึกก่อนมีคอลัมน์ (คอลัมน์ระดับโครงการ) → แท็บรายเดือนขึ้นคอลัมน์ล็อก "อื่น ๆ" ให้ตรวจภาษาอังกฤษ/มือถือด้วย
  "tcs-additions-p1": { $columns: [{ id: "k1", name: "Col one" }], "2026-09": { $saved: true, "511010": 5000 } }, "tcs-extra-p1": [], "tcs-po-p1": [PO1], "tcs-hidden-p1": [], "tcs-inplan-p1": [] });
const DESKTOP = { name: "คอม", width: 1400, height: 950 }, PHONE = { name: "มือถือ", width: 390, height: 844, isMobile: true, hasTouch: true };
const SCREENS = [["เข้าสู่ระบบ", null], ["รายการโครงการ", "qs"], ["QS", "qs"], ["จัดซื้อ", "procurement"], ["บัญชี", "accounting"], ["บัญชีดูจัดซื้อ", "accounting"]];
const DEPTS = SCREENS.slice(2, 5);   // แผนกหลัก (ใช้กดเมนูล่าง / Export)

// ปัญหาที่รู้แล้วแต่ยังไม่แก้: แสดงทุกครั้งที่รัน ไม่ทำให้ไม่ผ่าน · ถ้าแก้แล้วแต่ยังอยู่ในรายการ → ไม่ผ่าน ให้ลบออก
const KNOWN = {};
let pass = 0, fail = 0; const known = [];
const ok = (n, c, x = "") => {
  if (n in KNOWN) { if (c) { fail++; console.log("  ✗", n, "| แก้แล้ว → ลบออกจาก KNOWN ใน screens.js"); } else known.push(`${n} — ${KNOWN[n]}`); return; }
  c ? pass++ : fail++; if (!c) console.log("  ✗", n, "|", String(x).slice(0, 300));
};

// วัดหน้าจอจากในเบราว์เซอร์: ล้นแนวนอน · ข้อความเสีย · ภาษาไทยที่หลุดในโหมดอังกฤษ (ยกเว้น ฿) · ของบนแถบหัวทับกัน · แถบเมนูล่าง
const measure = () => {
  const shown = (el) => { const b = el.getBoundingClientRect(), s = getComputedStyle(el); return b.width > 0 && b.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
  const thai = new Set(), walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) if (/[฀-฾เ-๿]/.test(n.textContent) && n.parentElement && shown(n.parentElement)) thai.add(n.textContent.trim().slice(0, 40));
  const bar = document.querySelector(".shell-bar"), over = []; let nameW = null, hdr = null;
  if (bar) {
    const all = [...bar.querySelectorAll("button, span[title], [data-view-only], .sync-badge")].filter(shown), leaf = all.filter(a => !all.some(b => b !== a && a.contains(b)));
    const label = (el) => (el.getAttribute("aria-label") || el.innerText || el.className || el.tagName).toString().trim().slice(0, 20);
    for (let i = 0; i < leaf.length; i++) for (let j = i + 1; j < leaf.length; j++) {
      const a = leaf[i].getBoundingClientRect(), b = leaf[j].getBoundingClientRect();
      if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) over.push(`${label(leaf[i])} × ${label(leaf[j])}`);
    }
    const name = bar.querySelector("[data-project-name]"); nameW = name ? name.getBoundingClientRect().width : 0;
    // จอ ≤ 1100px (มือถือ/แท็บเล็ต) ปุ่มบนแถบหัวต้องกดด้วยนิ้วได้ (≥ 44px) · จอคอมคงขนาดเดิม ให้ชื่อโครงการไม่แคบลง
    const icons = innerWidth > 1100 ? [] : [...bar.querySelectorAll("button[aria-label], .crumb-root, .dept-btn, [data-user-menu]")].filter(shown);
    const vo = bar.querySelector("[data-view-only]");
    hdr = { small: icons.map(b => [label(b), b.getBoundingClientRect()]).filter(([, r]) => Math.min(r.width, r.height) < 43.5).map(([l, r]) => `${l} ${Math.round(r.width)}×${Math.round(r.height)}`),
      nIcons: icons.length, nameFull: name ? name.scrollWidth : 0, nameRow: !!(name && name.closest("[data-hdr-sub]")), h: bar.getBoundingClientRect().height,
      vo: vo ? { sub: !!vo.closest("[data-hdr-sub]"), text: vo.innerText.trim() } : null };
  }
  const nav = document.querySelector("[data-bottom-nav]"), nb = nav && nav.getBoundingClientRect(), btns = [...document.querySelectorAll("[data-bnav]")].map(b => b.getBoundingClientRect());
  const cards = [...document.querySelectorAll(".stat-card")].filter(shown).map(c => c.getBoundingClientRect().right);
  return { scrollW: document.scrollingElement.scrollWidth, winW: innerWidth, winH: innerHeight, broken: (document.body.innerText.match(/\bundefined\b|\bNaN\b|\[object Object\]/g) || []).slice(0, 3),
    thai: [...thai].slice(0, 6), over, nameW, hdr, hasBar: !!bar, nav: nav ? { top: nb.top, bottom: nb.bottom, height: nb.height, n: btns.length, minH: Math.min(...btns.map(b => b.height)) } : null,
    padBottom: parseFloat(getComputedStyle(document.body).paddingBottom) || 0, cardsRight: cards.length ? Math.max(...cards) : 0 };
};

// 1.0.034 จอ < 1024px ปุ่มลอย (↑ / เครื่องคิดเลข) อยู่มุมขวาล่าง: ตารางที่ล้นต้องปัดสุดขวาแล้วเนื้อหาช่องขวาสุดทุกแถว (รวมแถวรวม) พ้นปุ่ม
// ตารางที่ไม่ล้น / จอคอม ต้องไม่มีที่ว่าง 74px เพิ่ม · แถวรวมสีต่อถึงขอบกล่อง
const gutterProbe = () => {
  const GUT = 74, fabs = [...document.querySelectorAll(".fab-btn")].map(b => b.getBoundingClientRect()).filter(r => r.width > 0);
  const fabL = fabs.length ? Math.min(...fabs.map(r => r.left)) : null, out = { fabL, over: 0, fit: 0, hidden: [], band: [], extra: [] };
  for (const box of document.querySelectorAll(".hscroll, .mscroll, .fatscroll")) {
    const tb = box.querySelector(":scope > table"), bx = box.getBoundingClientRect(); if (!tb || !bx.width || !bx.height) continue;
    const keep = box.scrollLeft; box.scrollLeft = box.scrollWidth;
    const right = tb.getBoundingClientRect().right, over = box.scrollWidth > box.clientWidth + 1;
    const edge = [...tb.rows].map(r => r.cells[r.cells.length - 1]).filter(c => c && Math.abs(c.getBoundingClientRect().right - right) < 2);
    if (over && innerWidth < 1024) {
      out.over++;
      for (const c of edge) {
        const rg = document.createRange(); rg.selectNodeContents(c); const rs = [...rg.getClientRects()].filter(r => r.width > 0); if (!rs.length) continue;
        const cr = Math.max(...rs.map(r => r.right)); if (fabL === null || cr > fabL - 4) out.hidden.push(`"${c.innerText.trim().slice(0, 18)}" ขวา ${Math.round(cr)} / ปุ่มลอย ${fabL && Math.round(fabL)}`);
      }
      const foot = tb.tFoot && tb.tFoot.rows[0];
      if (foot) {
        foot.scrollIntoView({ block: "center" }); box.scrollLeft = box.scrollWidth; const fr = foot.getBoundingClientRect(), b2 = box.getBoundingClientRect();
        const hit = document.elementFromPoint(Math.min(b2.right, fr.right) - 3, fr.top + fr.height / 2);
        if (!hit || !foot.contains(hit)) out.band.push(`แถวรวมขอบขวาเป็น ${hit ? hit.tagName + " " + (hit.innerText || "").trim().slice(0, 15) : "-"}`);
      }
    } else {
      if (!over) out.fit++;
      edge.forEach(c => { const pr = parseFloat(getComputedStyle(c).paddingRight); if (pr >= GUT) out.extra.push(`"${c.innerText.trim().slice(0, 18)}" padding-right ${pr}px ${over ? "จอคอม" : "ตารางไม่ล้น"}`); });
    }
    box.scrollLeft = keep;
  }
  return out;
};
// หัวกลุ่มแท็บติดตาม: ไม่มีอะไรล้นออกนอกหัว (การ์ด overflow:hidden เคยตัดตัวเลขขวาทิ้ง) · ชื่อรหัสไม่ถูกบีบต่ำกว่า min(ชื่อเต็ม, 120px) ไม่เกิน 2 บรรทัด
const grpProbe = (mode) => [...document.querySelectorAll(`[data-grp-head='${mode}']`)].map(h => {
  const r = h.getBoundingClientRect(), kids = [...h.querySelectorAll("span, b, button")].filter(k => k.getBoundingClientRect().width > 0);
  const cut = kids.filter(k => { const q = k.getBoundingClientRect(); return q.right > r.right + 1 || q.left < r.left - 1 || q.bottom > r.bottom + 1; }).map(k => k.innerText.trim().slice(0, 15));
  const nm = h.querySelector("[data-grp-name]"), btn = h.querySelector("[data-open-code]"); let name = null;
  if (nm) {
    const ghost = nm.cloneNode(true); Object.assign(ghost.style, { position: "absolute", visibility: "hidden", whiteSpace: "nowrap", width: "auto", maxWidth: "none", flex: "none" }); h.appendChild(ghost);
    const full = ghost.getBoundingClientRect().width; ghost.remove(); const nr = nm.getBoundingClientRect(), rg = document.createRange(); rg.selectNodeContents(nm);
    const code = nm.previousElementSibling.getBoundingClientRect();   // ช่องปุ่มสรุปรหัสวัดจากปลายตัวอักษร ไม่ใช่กล่องชื่อที่ยืดได้
    name = { w: Math.round(nr.width), full: Math.round(full), lines: new Set([...rg.getClientRects()].map(x => Math.round(x.top))).size, withCode: nr.top < code.bottom && code.top < nr.bottom,
      btnGap: btn ? Math.round(btn.getBoundingClientRect().left - Math.max(...[...rg.getClientRects()].map(x => x.right))) : null, btnSameRow: btn ? Math.abs(btn.getBoundingClientRect().top - nr.top) < nr.height : null };
  }
  return { text: h.innerText.replace(/\s+/g, " ").trim(), h: Math.round(r.height), sw: h.scrollWidth - h.clientWidth, cut, name, pct: !!h.querySelector("[data-grp-pct]") };
});

(async () => {
  const url = await buildApp(), browser = await launch();
  const open = async (vp, lang, role, enter, extra = {}) => {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch });
    const page = await ctx.newPage(), errors = [], native = []; page.setDefaultTimeout(5000);
    page.on("pageerror", e => errors.push(e.message)); page.on("dialog", d => { native.push(d.message()); d.dismiss(); });
    await page.route(/^https?:/, r => r.abort());
    await page.addInitScript((s) => { localStorage.setItem("tcs-lang", s.lang); if (s.role) window.__SESSION = { id: "u1", name: "Tester", role: s.role }; window.__KV = s.kv; Object.assign(window, s.extra); }, { lang, role, kv: KV(), extra });
    try {
      await page.goto(url); await page.waitForTimeout(250);
      if (enter) { await page.getByText(NAME, { exact: true }).first().click(); await page.waitForTimeout(350); }
    } catch (e) { await ctx.close(); throw e; }
    return { page, errors, native, close: () => ctx.close() };
  };
  const openOr = async (tag, ...args) => { try { return await open(...args); } catch (e) { ok(`${tag}: เปิดหน้าจอได้`, false, e.message); return null; } };
  const checkScreen = async (tag, vp, lang, page, inProject) => {
    const m = await page.evaluate(measure), phone = vp === PHONE;
    ok(`${tag}: หน้าไม่ล้นจอแนวนอน`, m.scrollW <= m.winW + 1, `กว้าง ${m.scrollW}px · จอ ${m.winW}px`);
    ok(`${tag}: ไม่มี undefined / NaN บนจอ`, !m.broken.length, m.broken.join(" | "));
    ok(`${tag}: การ์ดสรุปอยู่ในจอ`, m.cardsRight <= m.winW + 1, `ขอบขวาการ์ด ${m.cardsRight}px`);
    if (lang === "en") ok(`${tag}: ไม่มีข้อความไทยหลุด`, !m.thai.length, m.thai.join(" | "));
    // หน้าที่ใช้แถบหัว TopBar (รายการโครงการ) ปุ่มก็ต้อง ≥ 44px บนจอ ≤ 1100px และไม่ทับกัน
    if (!inProject && m.hasBar) {
      ok(`${tag}: ปุ่มบนแถบหัวไม่ทับกัน`, !m.over.length, m.over.join(" | "));
      if (m.winW <= 1100) ok(`${tag}: ปุ่มบนแถบหัว ≥ 44px`, m.hdr.nIcons >= 1 && !m.hdr.small.length, m.hdr.small.join(" | "));
    }
    if (inProject) {
      ok(`${tag}: ปุ่มบนแถบหัวไม่ทับกัน`, m.hasBar && !m.over.length, m.over.join(" | "));
      ok(`${tag}: เห็นชื่อโครงการบนแถบหัว (≥ 60px)`, m.nameW >= 60, `กว้าง ${m.nameW}px`);
      if (m.winW <= 1100) ok(`${tag}: ปุ่มไอคอนบนแถบหัว ≥ 44px`, m.hdr && m.hdr.nIcons >= 2 && !m.hdr.small.length, m.hdr && m.hdr.small.join(" | "));
      if (phone) {
        ok(`${tag}: มีแถบเมนูล่างติดขอบจอ`, m.nav && m.nav.n >= 3 && Math.abs(m.nav.bottom - m.winH) <= 1, JSON.stringify(m.nav));
        ok(`${tag}: ปุ่มเมนูล่างสูงพอให้นิ้วแตะ (≥ 44px)`, m.nav && m.nav.minH >= 44, m.nav && m.nav.minH);
        ok(`${tag}: เว้นท้ายหน้าไว้ให้เมนูล่าง ไม่บังเนื้อหา`, m.nav && m.padBottom >= m.nav.height - 0.5, `padding-bottom ${m.padBottom}px · เมนูล่างสูง ${m.nav && m.nav.height}px`);
      } else ok(`${tag}: จอคอมไม่มีแถบเมนูล่าง`, !m.nav, JSON.stringify(m.nav));
    }
    return m;
  };

  // 1) ทุกแผนก × จอคอม/มือถือ × ไทย/อังกฤษ
  for (const vp of [DESKTOP, PHONE]) for (const lang of ["th", "en"]) for (const [screen, role] of SCREENS) {
    const tag = `${vp.name} ${lang} ${screen}`, inProject = !["เข้าสู่ระบบ", "รายการโครงการ"].includes(screen);
    const s = await openOr(tag, vp, lang, role, inProject); if (!s) continue;
    try {
      if (screen === "บัญชีดูจัดซื้อ") { await s.page.locator("[data-dept-switch]").click(); await s.page.waitForTimeout(350); ok(`${tag}: เปิดหน้าจัดซื้อแบบดูอย่างเดียว`, await s.page.locator("[data-view-only]").count() === 1); }
      if (screen === "รายการโครงการ") ok(`${tag}: เห็นการ์ดโครงการ`, await s.page.locator("[data-project-card=p1]").count() === 1);
      await checkScreen(tag, vp, lang, s.page, inProject);
      await s.page.screenshot({ path: path.join(SHOTS, `${vp.width}-${lang}-${role || "login"}${screen === "รายการโครงการ" ? "-home" : screen === "บัญชีดูจัดซื้อ" ? "-peek" : ""}.png`) });
    } catch (e) { ok(`${tag}: เปิดหน้าจอจนจบ`, false, e.message); }
    ok(`${tag}: ไม่มี error ในหน้า`, !s.errors.length, s.errors.join(" | ")); ok(`${tag}: ไม่ใช้ป๊อปอัพของเบราว์เซอร์`, !s.native.length, s.native.join(" | "));
    await s.close();
  }

  const gutterSeen = {};
  // 2) มือถือ: กดทุกแท็บในเมนูล่างของแต่ละแผนก แล้วหน้ายังไม่ล้นจอ (Export ข้ามไว้ เพราะไม่เปลี่ยนหน้า)
  for (const lang of ["th", "en"]) for (const [screen, role] of DEPTS) {
    const probe = await openOr(`มือถือ ${lang} ${screen}`, PHONE, lang, role, true); if (!probe) continue;
    const keys = await probe.page.locator("[data-bnav]").evaluateAll(b => b.map(x => x.dataset.bnav)); await probe.close();
    for (const key of keys.filter(k => !/export/i.test(k))) {
      const tag = `มือถือ ${lang} ${screen} › ${key}`, s = await openOr(tag, PHONE, lang, role, true); if (!s) continue;
      try {
        await s.page.locator(`[data-bnav='${key}']`).click(); await s.page.waitForTimeout(300);
        const m = await s.page.evaluate(measure);
        ok(`${tag}: หน้าไม่ล้นจอแนวนอน`, m.scrollW <= m.winW + 1, `กว้าง ${m.scrollW}px`); ok(`${tag}: ไม่มี undefined / NaN บนจอ`, !m.broken.length, m.broken.join(" | "));
        if (lang === "en") ok(`${tag}: ไม่มีข้อความไทยหลุด`, !m.thai.length, m.thai.join(" | "));
        const g = await s.page.evaluate(gutterProbe); gutterSeen[`${role}/${key}`] = (gutterSeen[`${role}/${key}`] || 0) + g.over;
        ok(`${tag}: ปุ่มลอยไม่บังคอลัมน์ขวาสุดเมื่อปัดตารางสุดขวา`, g.fabL !== null && !g.hidden.length, g.hidden.slice(0, 3).join(" | ") || "ไม่เห็นปุ่มลอย");
        ok(`${tag}: แถวรวมสีต่อถึงขอบตาราง · ตารางที่ไม่ล้นไม่มีที่ว่างเพิ่ม`, !g.band.length && !g.extra.length, [...g.band, ...g.extra].slice(0, 3).join(" | "));
        // ตารางอื่นตรึงเท่าเดิม: ที่จอแคบรอบ 1.0.030 เปลี่ยนแค่ตาราง QS รายเดือน · 1.0.035 ตารางรวมเดือนบัญชี · หัว 2 ชั้นดูชั้นล่าง (ชั้นบนเป็นหัวกลุ่ม)
        const PIN_390 = { baseline: "", inplan: "Acc. Code", matrix: "Acc. Code" };
        if (key in PIN_390) { const got = await s.page.evaluate(() => [...document.querySelectorAll("table")].map(tb => [...((tb.tHead && tb.tHead.rows[tb.tHead.rows.length - 1]) || tb.querySelector("tr") || { children: [] }).children]
          .filter(c => { const st = getComputedStyle(c); return st.position === "sticky" && st.left !== "auto"; }).map(c => c.innerText.replace(/[▲▼]/g, "").trim()).join("|")));
          ok(`${tag}: ตารางตรึงคอลัมน์เท่าเดิม (${PIN_390[key] || "ไม่ตรึง"})`, got.length > 0 && got.every(x => x === PIN_390[key]), JSON.stringify(got)); }
        await s.page.screenshot({ path: path.join(SHOTS, `390-${lang}-${role}-${key}.png`) });
      } catch (e) { ok(`${tag}: กดแท็บได้`, false, e.message); }
      ok(`${tag}: ไม่มี error ในหน้า`, !s.errors.length, s.errors.join(" | ")); await s.close();
    }
  }

  // ตารางที่ต้องล้นที่ 390px (ไม่งั้นข้อ "ปุ่มลอยไม่บัง" ผ่านเพราะไม่มีอะไรให้ตรวจ)
  for (const k of ["accounting/dashboard", "accounting/matrix", "qs/baseline", "qs/monthly", "procurement/inplan", "procurement/tracking"]) ok(`มือถือ ${k}: มีตารางปัดซ้าย-ขวาให้ตรวจปุ่มลอย`, gutterSeen[k] > 0, JSON.stringify(gutterSeen));

  // 3) ปุ่มสลับภาษาบนหน้าเข้าสู่ระบบ: สลับไป-กลับได้ และจำภาษาที่เลือก
  const login = await openOr("สลับภาษา", DESKTOP, "th", null, false);
  if (login) {
    const s = login, p = s.page, seen = async (re) => (await p.getByText(re).count()) > 0;
    try {
      ok("สลับภาษา: เริ่มเป็นไทย", await seen(/^เข้าสู่ระบบ$/));
      await p.locator("button", { hasText: "TH" }).first().click(); await p.waitForTimeout(150);
      ok("สลับภาษา: กดแล้วเป็นอังกฤษ", await seen(/^Sign in$/) && !(await seen(/^เข้าสู่ระบบ$/)));
      ok("สลับภาษา: จำภาษาที่เลือกไว้", await p.evaluate(() => localStorage.getItem("tcs-lang")) === "en");
      await p.locator("button", { hasText: "EN" }).first().click(); await p.waitForTimeout(150);
      ok("สลับภาษา: กดอีกครั้งกลับเป็นไทย", await seen(/^เข้าสู่ระบบ$/));
    } catch (e) { ok("สลับภาษา: เดินจนจบ", false, e.message); }
    ok("สลับภาษา: ไม่มี error ในหน้า", !s.errors.length, s.errors.join(" | ")); await s.close();
  }

  // 4) Excel เป็นภาษาไทยเสมอ (CLAUDE.md: src/excel.js ไทยเสมอ): Export ตอนจอเป็นอังกฤษต้องได้ไฟล์เหมือนตอนจอเป็นไทยทุกช่อง และหลัง Export จอยังเป็นอังกฤษ
  for (const [screen, role, title] of [["QS", "qs", "สรุป"], ["จัดซื้อ", "procurement", "สรุปจัดซื้อ"], ["บัญชี", "accounting", "สรุปงบประมาณ"]]) {
    const sheets = {}, after = {};
    for (const lang of ["th", "en"]) {
      const s = await openOr(`Excel ${screen} ${lang}`, DESKTOP, lang, role, true); if (!s) continue; const p = s.page;
      try {
        await p.evaluate(() => { (window.__SHEETS || []).length = 0; }); await p.locator("button", { hasText: /Export/ }).first().click(); await p.waitForTimeout(600);
        sheets[lang] = await p.evaluate(() => JSON.stringify(window.__SHEETS || [])); after[lang] = (await p.evaluate(measure)).thai;
      } catch (e) { ok(`Excel ${screen} ${lang}: เดินจนจบ`, false, e.message); }
      ok(`Excel ${screen} ${lang}: ไม่มี error ในหน้า`, !s.errors.length, s.errors.join(" | ")); await s.close();
    }
    const th = JSON.parse(sheets.th || "[]"), en = JSON.parse(sheets.en || "[]"), diff = [];
    for (let i = 0; i < Math.max(en.length, th.length); i++) for (let r = 0; r < Math.max(en[i]?.length || 0, th[i]?.length || 0); r++)
      for (let c = 0; c < Math.max(en[i]?.[r]?.length || 0, th[i]?.[r]?.length || 0); c++) {
        const a = en[i]?.[r]?.[c], b = th[i]?.[r]?.[c]; if (JSON.stringify(a) !== JSON.stringify(b)) diff.push(`ชีต ${i + 1} แถว ${r + 1} คอลัมน์ ${c + 1}: อังกฤษ "${a}" ≠ ไทย "${b}"`);
      }
    ok(`Excel ${screen}: มีชีตที่ขึ้นต้นด้วย "${title}"`, th.some(rows => String((rows[0] || [])[0] ?? "").startsWith(title)), th.map(rows => (rows[0] || [])[0]).join(" | "));
    ok(`Excel ${screen}: จออังกฤษได้ไฟล์ภาษาไทยเหมือนจอไทยทุกช่อง`, th.length > 0 && en.length === th.length && !diff.length, diff.slice(0, 3).join(" · ") || `ชีต ${en.length} / ${th.length}`);
    ok(`Excel ${screen}: หลัง Export จออังกฤษยังเป็นอังกฤษ`, after.en && !after.en.length, (after.en || []).join(" | "));
  }

  // 5) QS ตารางรายเดือน: เลื่อนไปที่ช่องตัวเลขแต่ละช่องแล้วต้องเห็นจริง ไม่โดนช่องที่ตรึงบัง (ตรึง 4 ช่อง 708px เคยบังทุกช่องที่จอ 390)
  //    จอ < 768px ตรึงแค่ Acc. Code · จอคอมตรึง 4 ช่องเหมือนเดิม · ทุกเดือนในชิป ทั้งเดือนที่มีคอลัมน์รายการและเดือนช่องเดียว
  const MONTHS = { "2026-10": { $saved: true, $columns: [{ id: "c1", name: "CC#1" }, { id: "c2", name: "CC#2" }], "511015:c1": "5000", "511015:c2": "3000", "511015": "8000" },
    "2026-11": { $saved: true, $columns: [], "511010": "1000" } };
  const monthKV = () => { const kv = KV(); return { ...kv, "tcs-additions-p1": { ...kv["tcs-additions-p1"], ...MONTHS } }; };
  // ตรวจทั้งแถวแรกของตารางและแถวรวม (tfoot ติดล่างกล่อง ทับแถวตัวเลขได้) · edge = ขอบขวาของช่องที่ตรึงจริงช่องสุดท้าย (จอคอม 4 ช่อง, จอแคบ 1 ช่อง)
  const probeMonth = () => {
    const tb = document.querySelector("[data-qs-month-table]"); if (!tb) return null;
    const box = tb.closest(".mscroll"), head = [...tb.querySelector("thead tr").children].slice(0, 4);
    const pin = head.map(th => { const s = getComputedStyle(th); return s.position === "sticky" && s.left !== "auto"; });
    box.scrollLeft = 0; const edge = Math.max(...head.filter((_, i) => pin[i]).map(th => th.getBoundingClientRect().right)), bad = []; let other = 0;
    const rows = [["แถวแรก", tb.querySelector("tbody tr[data-qsm-row]"), 5], ["แถวรวม", tb.querySelector("tfoot tr"), 3]];
    for (const [name, row, from] of rows) {
      row.scrollIntoView({ block: "center" }); box.scrollLeft = 0;
      [...row.children].slice(from).forEach((td, i) => {
        if (td.matches("[data-qsm-other], [data-qsm-other-foot]")) other++;
        box.scrollLeft += td.getBoundingClientRect().left - edge; const b = td.getBoundingClientRect(), bx = box.getBoundingClientRect();
        const x = Math.min(b.left + b.width / 2, bx.right - 2), hit = document.elementFromPoint(x, b.top + b.height / 2);
        if (x <= edge || !(hit && td.contains(hit))) bad.push(`${name} ช่องที่ ${i + from + 1} (${td.innerText.trim().slice(0, 20) || "ว่าง"}) โดน ${hit ? (hit.closest("td,th") || hit).innerText.trim().slice(0, 20) : "-"} บัง`);
      });
    }
    const first = tb.querySelector("tbody tr[data-qsm-row]");
    // ป้าย "รวม N รายการ" ต้องยังเห็นเมื่อปัดตารางไปขวาสุด ไม่ดันช่อง Acc. Code ให้กว้างขึ้น และอยู่บรรทัดเดียว
    tb.querySelector("tfoot tr").scrollIntoView({ block: "center" }); box.scrollLeft = box.scrollWidth;
    const lc = tb.querySelector("[data-qs-count-cell]"), lb = lc.getBoundingClientRect(), bx = box.getBoundingClientRect(), lbl = lc.querySelector("[data-qs-count]");
    const hitL = document.elementFromPoint(Math.max(lb.left, bx.left) + 8, lb.top + lb.height / 2);
    const count = { text: lbl.innerText.trim(), rows: tb.querySelectorAll("tbody tr[data-qsm-row]").length, seen: lb.left >= bx.left - 1 && lb.right <= bx.right + 1 && lc.contains(hitL),
      lines: (() => { const rg = document.createRange(); rg.selectNodeContents(lbl); return new Set([...rg.getClientRects()].map(x => Math.round(x.top))).size; })(), codeW: Math.round(head[0].getBoundingClientRect().width), h: Math.round(lb.height) };
    box.scrollLeft = 0;
    return { pin, bad, other, count, cells: first.children.length, scrolls: box.scrollWidth > box.clientWidth + 1 };
  };
  for (const vp of [DESKTOP, PHONE]) for (const lang of ["th", "en"]) {
    const tag = `${vp.name} ${lang} QS ตารางรายเดือน`, s = await openOr(tag, vp, lang, "qs", true, { __KV: monthKV() }); if (!s) continue; const p = s.page;
    try {
      if (vp === PHONE) await p.locator("[data-bnav='monthly']").click(); else await p.locator("button", { hasText: /^(รายการเพิ่มรายเดือน|Monthly additions)$/ }).first().click();
      await p.waitForTimeout(300);
      const months = await p.locator("[data-month]").evaluateAll(e => e.map(x => x.dataset.month));
      ok(`${tag}: มีเดือนครบตามข้อมูลสมมติ`, Object.keys(MONTHS).every(m => months.includes(m)), months.join(", "));
      for (const m of months) {
        await p.locator(`[data-month='${m}']`).click(); await p.waitForTimeout(250);
        const r = await p.evaluate(probeMonth);
        ok(`${tag} ${m}: ตรึง ${vp === PHONE ? "แค่ Acc. Code" : "4 ช่องซ้าย"}`, r && r.pin.join() === (vp === PHONE ? "true,false,false,false" : "true,true,true,true"), r && r.pin.join());
        ok(`${tag} ${m}: เลื่อนแล้วเห็นช่องตัวเลขทุกช่อง (แถวแรก + แถวรวม) ไม่โดนช่องที่ตรึงบัง`, r && r.cells > 5 && (vp !== PHONE || r.scrolls) && !r.bad.length, r && (r.bad.join(" | ") || `เลื่อนได้ ${r.scrolls}`));
        // 2026-09 = เดือนเก่าใน KV (บันทึกก่อนแยกคอลัมน์) ขึ้นคอลัมน์ล็อก "อื่น ๆ / รายการย่อย": ต้องอยู่ในช่องที่ตรวจทั้งแถวแรก (511010) และแถวรวม
        const c = r && r.count;
        ok(`${tag} ${m}: ป้าย "${c && c.text}" = จำนวนแถวที่เห็น และยังเห็นเมื่อปัดตารางไปขวาสุด`, c && c.seen && new RegExp(`\\b${c.rows}\\b`).test(c.text), JSON.stringify(c));
        ok(`${tag} ${m}: ป้ายรวมอยู่บรรทัดเดียว ช่อง Acc. Code กว้าง 120px เท่าเดิม`, c && c.lines === 1 && c.codeW === 120 && c.h <= 56, JSON.stringify(c));
        if (m === "2026-09") ok(`${tag} ${m}: ตรวจคอลัมน์ "อื่น ๆ / รายการย่อย" ทั้งแถวแรกและแถวรวม`, r && r.other === 2, r && r.other);
        await p.waitForTimeout(150);   // ภาพหน้าจอ: ช่อง "อื่น ๆ" (ถ้ามี) หรือช่องตัวเลขแรกชิดช่องที่ตรึง · ทำหลังตรวจ เพราะตารางรีเซ็ตตำแหน่งเลื่อนหลังสลับเดือน
        await p.evaluate(() => { const tb = document.querySelector("[data-qs-month-table]"), box = tb.closest(".mscroll"), row = tb.querySelector("tbody tr[data-qsm-row]");
          row.scrollIntoView({ block: "center" }); box.scrollLeft = 0; const fixed = [...tb.querySelector("thead tr").children].slice(0, 4).filter(th => getComputedStyle(th).left !== "auto");
          box.scrollLeft = (row.querySelector("[data-qsm-other]") || row.children[5]).getBoundingClientRect().left - Math.max(...fixed.map(th => th.getBoundingClientRect().right)); });
        await p.screenshot({ path: path.join(SHOTS, `${vp.width}-${lang}-qs-monthly-${m}.png`) });
      }
    } catch (e) { ok(`${tag}: เดินจนจบ`, false, e.message); }
    ok(`${tag}: ไม่มี error ในหน้า`, !s.errors.length, s.errors.join(" | ")); await s.close();
  }

  // 6) แถบหัวที่ 1101 / 1100 / 360 / 320px (1.0.033): ปุ่มไอคอน 44px แล้วชื่อโครงการต้องไม่แคบลงกว่าเดิม
  //    จอ ≤ 1100px ชื่อ + ป้ายดูอย่างเดียว (ข้อความเต็ม) ลงแถวล่างเต็มความกว้าง (เดิมบัญชีอังกฤษที่ 768px เหลือ 28px · 320px ไทย 71px)
  for (const width of [1101, 1100, 768, 360, 320]) for (const lang of [320, 768].includes(width) ? ["th", "en"] : ["th"]) for (const [screen, role] of SCREENS.slice(2)) {
    const vp = { name: `${width}px`, width, height: 800, isMobile: width < 768, hasTouch: width < 768 }, tag = `${width}px ${lang} ${screen} แถบหัว`;
    const s = await openOr(tag, vp, lang, role, true); if (!s) continue;
    try {
      if (screen === "บัญชีดูจัดซื้อ") { await s.page.locator("[data-dept-switch]").click(); await s.page.waitForTimeout(350); }
      const m = await s.page.evaluate(measure), h = m.hdr || {}, narrow = width <= 1100;
      ok(`${tag}: หน้าไม่ล้นจอแนวนอน`, m.scrollW <= m.winW + 1, `กว้าง ${m.scrollW}px`);
      ok(`${tag}: ของบนแถบหัวไม่ทับกัน`, m.hasBar && !m.over.length, m.over.join(" | "));
      if (width <= 1100) ok(`${tag}: ปุ่มไอคอน ≥ 44px`, h.nIcons >= 2 && !h.small.length, (h.small || []).join(" | "));
      // จอคอม (1101px): แถบหัวคงขนาดเดิม 58px ชื่อไม่แคบลงเพราะปุ่ม (1.0.032: บัญชี 260px · บัญชีดูจัดซื้อ 124px ที่ชื่อยาว)
      else ok(`${tag}: จอคอมแถบหัวสูงเท่าเดิม 58px`, Math.round(h.h) === 58, `${h.h}px`);
      ok(`${tag}: ชื่อโครงการ ≥ 60px`, m.nameW >= 60, `กว้าง ${m.nameW}px`);
      if (narrow) ok(`${tag}: ชื่อโครงการอยู่แถวล่าง เห็นเต็มหรือเต็มความกว้างจอ`, h.nameRow && m.nameW >= Math.min(h.nameFull, m.winW - 40) - 1, `แถวล่าง ${h.nameRow} · ${m.nameW}/${h.nameFull}px`);
      if (narrow) ok(`${tag}: แถบหัวสูงไม่เกิน 96px`, h.h <= 96, `${h.h}px`);
      if (screen === "บัญชีดูจัดซื้อ") ok(`${tag}: ป้ายดูอย่างเดียว ${width <= 1100 ? "อยู่แถวล่างพร้อมข้อความเต็ม" : "อยู่บนแถวเดียวกับชื่อ"}`,
        h.vo && h.vo.sub === (width <= 1100) && (width > 1100 || /แก้ไขไม่ได้|editing is off/.test(h.vo.text)), JSON.stringify(h.vo));
      if (lang === "en") ok(`${tag}: ไม่มีข้อความไทยหลุด`, !m.thai.length, m.thai.join(" | "));
      await s.page.locator(".shell-bar").first().screenshot({ path: path.join(SHOTS, `hdr-${width}-${lang}-${role}${screen === "บัญชีดูจัดซื้อ" ? "-peek" : ""}.png`) });
    } catch (e) { ok(`${tag}: เดินจนจบ`, false, e.message); }
    ok(`${tag}: ไม่มี error ในหน้า`, !s.errors.length, s.errors.join(" | ")); await s.close();
  }

  // 7) ช่องว่างท้ายตารางที่ 320 / 768 / 1023 / 1024 / 1400px: จอ < 1024 ตารางที่ล้นพ้นปุ่มลอย · ตารางที่ไม่ล้นและจอคอมไม่มีที่ว่างเพิ่ม
  const goView = async (p, key) => {
    if (!key) return; const nav = p.locator(`[data-bnav='${key}']`);
    if (await nav.count() && await nav.first().isVisible()) await nav.first().click();
    else await p.getByText(key === "monthly" ? /^(รายการเพิ่มรายเดือน|Monthly additions)$/ : /ติดตามของเข้า|Track incoming/).first().click();
    await p.waitForTimeout(300);
  };
  for (const width of [320, 768, 1023, 1024, 1400]) for (const [role, key] of [["accounting", null], ["qs", null], ["qs", "monthly"], ["procurement", null], ["procurement", "tracking"]]) {
    const vp = { name: `${width}px`, width, height: 800, isMobile: width < 768, hasTouch: width < 768 }, tag = `${width}px ${role}${key ? "/" + key : ""} ช่องว่างท้ายตาราง`;
    const s = await openOr(tag, vp, "th", role, true); if (!s) continue;
    try {
      await goView(s.page, key);
      const g = await s.page.evaluate(gutterProbe), m = await s.page.evaluate(measure);
      ok(`${tag}: หน้าไม่ล้นจอแนวนอน`, m.scrollW <= m.winW + 1, `กว้าง ${m.scrollW}px`);
      if (width < 1024) ok(`${tag}: ปุ่มลอยไม่บังคอลัมน์ขวาสุด`, g.fabL !== null && !g.hidden.length, g.hidden.slice(0, 3).join(" | ") || "ไม่เห็นปุ่มลอย");
      ok(`${tag}: แถวรวมสีต่อถึงขอบ · ${width < 1024 ? "ตารางที่ไม่ล้น" : "จอคอม"}ไม่มีที่ว่างเพิ่ม`, !g.band.length && !g.extra.length, [...g.band, ...g.extra].slice(0, 3).join(" | "));
      // ตารางเปลี่ยน (แถวขึ้น/หาย) ตอนปัดสุดขวาอยู่ ต้องไม่เด้งถอยซ้าย
      if (width < 1024) { const jump = await s.page.evaluate(async () => {
        const boxes = [...document.querySelectorAll(".hscroll, .mscroll, .fatscroll")].filter(b => b.querySelector(":scope > table") && b.scrollWidth > b.clientWidth + 1 && b.getBoundingClientRect().height);
        const frames = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))), bad = [];
        for (const b of boxes) { b.scrollLeft = b.scrollWidth; const x = b.scrollLeft, n = document.createTextNode(""); b.querySelector("td, th").appendChild(n); await frames(); if (Math.abs(b.scrollLeft - x) > 1) bad.push(`${x} → ${b.scrollLeft}`); n.remove(); await frames(); }
        return { n: boxes.length, bad }; });
        ok(`${tag}: ปัดสุดขวาแล้วตารางเปลี่ยน ตำแหน่งไม่ถอย`, !jump.bad.length, `${jump.n} กล่อง · ${jump.bad.join(" | ")}`); }
      if (width === 768 && role === "accounting") ok(`${tag}: มีตารางที่ไม่ล้นให้ตรวจ`, g.fit > 0, JSON.stringify(g));
    } catch (e) { ok(`${tag}: เดินจนจบ`, false, e.message); }
    ok(`${tag}: ไม่มี error ในหน้า`, !s.errors.length, s.errors.join(" | ")); await s.close();
  }

  // 8) หัวกลุ่มแท็บติดตาม (1.0.034): ตัวเลขครบทุกตัว จอแคบลงบรรทัดสอง · บรรทัดแรก ▼ รหัส ชื่อ ไม่บีบชื่อ · จอคอมบรรทัดเดียว ปุ่มสรุปรหัสติดชื่อ
  const PO2 = { ...PO1, id: "P2", supplier: { name: "Bravo", poNumber: "TEST-2" }, items: [{ ...PO1.items[0], id: "i2", code: "511010", amount: "150000.25", store: "2500" }] };
  const grpKV = () => ({ ...KV(), "tcs-po-p1": [PO1, PO2] });
  for (const width of [320, 390, 768, 1400]) for (const lang of width === 768 ? ["th"] : ["th", "en"]) for (const mode of ["code", "po"]) {
    const vp = { name: `${width}px`, width, height: 844, isMobile: width < 768, hasTouch: width < 768 }, tag = `${width}px ${lang} แท็บติดตาม หัวกลุ่มตาม ${mode === "code" ? "Acc. Code" : "PO"}`;
    const s = await openOr(tag, vp, lang, "procurement", true, { __KV: grpKV() }); if (!s) continue; const p = s.page;
    try {
      await goView(p, "tracking");
      if (mode === "po") { await p.locator("[data-tracking-tab] select:has(option[value='po'])").first().selectOption("po"); await p.waitForTimeout(250); }
      const hs = await p.evaluate(grpProbe, mode), m = await p.evaluate(measure), info = JSON.stringify(hs).slice(0, 300);
      ok(`${tag}: มีหัวกลุ่ม 2 กลุ่ม`, hs.length === 2, info);
      ok(`${tag}: ทุกอย่างบนหัวอยู่ในกรอบ ไม่ถูกตัด`, hs.length && hs.every(h => !h.cut.length && h.sw <= 1), hs.map(h => h.cut.join(",")).join(" | "));
      ok(`${tag}: หน้าไม่ล้นจอแนวนอน`, m.scrollW <= m.winW + 1, `กว้าง ${m.scrollW}px`);
      if (lang === "en") ok(`${tag}: ไม่มีข้อความไทยหลุด`, !m.thai.length, m.thai.join(" | "));
      if (mode === "code") {
        ok(`${tag}: เห็นงบ, PO %, N PO ครบทุกกลุ่ม`, hs.every(h => h.pct && /฿/.test(h.text) && /\b1 PO\b/.test(h.text)), info);
        ok(`${tag}: ชื่อรหัสอยู่แถวเดียวกับรหัส กว้าง ≥ min(ชื่อเต็ม, 120px) ไม่เกิน 2 บรรทัด`, hs.every(h => h.name && h.name.withCode && h.name.w >= Math.min(h.name.full, 120) - 1 && h.name.lines <= 2), JSON.stringify(hs.map(h => h.name)));
        if (width === 1400) ok(`${tag}: จอคอมบรรทัดเดียว (≤ 56px) ปุ่มสรุปรหัสติดชื่อ`, hs.every(h => h.h <= 56 && h.name.btnSameRow && h.name.btnGap <= 12), JSON.stringify(hs.map(h => [h.h, h.name.btnGap])));
      } else if (width === 1400) ok(`${tag}: จอคอมบรรทัดเดียว (≤ 48px)`, hs.every(h => h.h <= 48), JSON.stringify(hs.map(h => h.h)));
      await p.evaluate(() => { document.querySelector("[data-tracking-tab]").scrollIntoView({ block: "start" }); window.scrollBy(0, -60); }); await p.waitForTimeout(150);
      await p.screenshot({ path: path.join(SHOTS, `grp-${width}-${lang}-${mode}.png`) });
    } catch (e) { ok(`${tag}: เดินจนจบ`, false, e.message); }
    ok(`${tag}: ไม่มี error ในหน้า`, !s.errors.length, s.errors.join(" | ")); await s.close();
  }

  // 9) บัญชี ตารางรวมเดือน (1.0.035): จอ < 768px ตรึงแค่ Acc. Code (เดิมตรึงรหัส + ชื่อ 309 จาก 332px เหลือที่ให้ตัวเลข 23px) · 768px ขึ้นไปตรึง 2 ช่องเหมือนเดิม
  //    เลื่อนช่องตัวเลขแต่ละช่อง (แถวแรก + แถว TOTAL) มาชิดช่องที่ตรึง แล้วตัวเลขทั้งช่องต้องอยู่ในกล่องและไม่โดนบัง · แถว TOTAL พื้นทึบทุกช่อง แถวตัวเลขลอดใต้ไม่เห็น
  const MX_CODES = ["511010", "511015", "511017", "511020", "511025", "511030", "511035", "511037", "511040", "511042", "511045", "511050", "511051", "511052", "511053",
    "511055", "511060", "511062", "511063", "511065", "511070", "511075", "511080", "511085", "511090", "511093", "511095", "511100", "511105", "511110"];   // 30 รหัส ให้กล่องล้นแนวตั้งที่ 1400 × 950
  const mxKV = () => ({ ...KV(), "tcs-tenders-p1": { ...Object.fromEntries(MX_CODES.map((c, i) => [c, 10000 * (i + 1) + 0.5])), $saved: true } });
  const probeMatrix = () => {
    const box = document.querySelector("[data-lockhead]"), tb = box && box.querySelector(":scope > table"); if (!tb) return null;
    const head = [...tb.tHead.rows[tb.tHead.rows.length - 1].children].slice(0, 2), bad = [];
    const pin = head.map(th => { const s = getComputedStyle(th); return s.position === "sticky" && s.left !== "auto"; });
    box.scrollLeft = 0; const edge = Math.max(...head.filter((_, i) => pin[i]).map(th => th.getBoundingClientRect().right));
    for (const [name, row] of [["แถวแรก", tb.querySelector("tbody tr[data-mx-row]")], ["แถว TOTAL", tb.tFoot && tb.tFoot.rows[0]]]) {
      if (!row) { bad.push(`ไม่มี${name}`); continue; }
      row.scrollIntoView({ block: "center" }); box.scrollLeft = 0;
      [...row.children].slice(2).forEach((td, i) => {
        box.scrollLeft += td.getBoundingClientRect().left - edge;
        const rg = document.createRange(); rg.selectNodeContents(td); const rs = [...rg.getClientRects()].filter(r => r.width > 0), bx = box.getBoundingClientRect(), b = td.getBoundingClientRect();
        if (!rs.length) return;
        const L = Math.min(...rs.map(r => r.left)), R = Math.max(...rs.map(r => r.right)), hit = document.elementFromPoint((L + R) / 2, b.top + b.height / 2);
        if (L < edge - 1 || R > bx.left + box.clientWidth + 1 || !(hit && td.contains(hit))) bad.push(`${name} ช่องที่ ${i + 3} (${td.innerText.trim().slice(0, 18)}) ตัวเลข ${Math.round(L)}–${Math.round(R)} · ตรึงถึง ${Math.round(edge)} · กล่องถึง ${Math.round(bx.left + box.clientWidth)} · โดน ${hit ? (hit.closest("td,th") || hit).innerText.trim().slice(0, 15) : "-"}`);
      });
    }
    // จอแคบ: ปัดให้ช่องชื่อเลื่อนเข้าใต้ Acc. Code ครึ่งช่อง แล้วกลางช่อง Acc. Code (หัว · แถวแรก · TOTAL) ต้องยังเป็น Acc. Code ไม่ใช่ชื่อทับ
    const under1 = [];
    if (!pin[1]) for (const [name, row] of [["หัว", tb.tHead.rows[tb.tHead.rows.length - 1]], ["แถวแรก", tb.querySelector("tbody tr[data-mx-row]")], ["แถว TOTAL", tb.tFoot && tb.tFoot.rows[0]]]) {
      if (!row) continue; row.scrollIntoView({ block: "center" }); box.scrollLeft = row.cells[1].getBoundingClientRect().width / 2;
      const c = row.cells[0].getBoundingClientRect(), hit = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2);
      if (!(hit && row.cells[0].contains(hit))) under1.push(`${name}: ${hit ? (hit.closest("td,th") || hit).innerText.trim().slice(0, 15) : "-"} ทับ Acc. Code`);
    }
    // แถว TOTAL ติดล่างกล่อง แถวตัวเลขลอดใต้: ทุกช่องต้องพื้นทึบ (แยก TOTAL เป็น 2 ช่องแล้วช่องชื่อห้ามโปร่ง) และมีเส้นบนครบทุกช่อง (inset ของ .lockhead tfoot td)
    box.scrollLeft = 0; box.scrollTop = 0;
    const foot = tb.tFoot && tb.tFoot.rows[0]; if (!foot) return { pin, bad, clear: ["ไม่มี tfoot"], under: false, noLine: [], under1, scrolls: false, foot: [] };
    const clear = [...foot.children].filter(td => { const m = getComputedStyle(td).backgroundColor.match(/[\d.]+/g) || []; return m.length < 3 || (m.length === 4 && +m[3] < 1); }).map(td => td.cellIndex);
    const fr = foot.cells[0].getBoundingClientRect(), under = [...tb.tBodies[0].rows].some(r => r.getBoundingClientRect().bottom > fr.top + 2);
    const noLine = [...foot.children].filter(td => !/inset/.test(getComputedStyle(td).boxShadow)).map(td => td.cellIndex);
    return { pin, bad, clear, under, noLine, under1, scrolls: box.scrollWidth > box.clientWidth + 1, foot: [...foot.children].slice(0, 2).map(td => td.innerText.trim()) };
  };
  for (const [vp, langs] of [[PHONE, ["th", "en"]], [{ name: "768px", width: 768, height: 1024 }, ["th"]], [DESKTOP, ["th", "en"]]]) for (const lang of langs) {
    const tag = `${vp.name} ${lang} บัญชี ตารางรวมเดือน`, s = await openOr(tag, vp, lang, "accounting", true, { __KV: mxKV() }); if (!s) continue; const p = s.page;
    try {
      if (vp === PHONE) await p.locator("[data-bnav='matrix']").click(); else await p.getByRole("tab", { name: /^(ตารางรวมเดือน|Monthly matrix)$/ }).click();
      await p.waitForTimeout(300);
      const r = await p.evaluate(probeMatrix), narrow = vp.width < 768;
      ok(`${tag}: ตรึง ${narrow ? "แค่ Acc. Code" : "Acc. Code + Acc. Name"}`, r && r.pin.join() === (narrow ? "true,false" : "true,true"), r && r.pin.join());
      ok(`${tag}: เลื่อนแล้วเห็นตัวเลขทุกช่องเต็มช่อง (แถวแรก + แถว TOTAL) ไม่โดนช่องที่ตรึงบัง`, r && (!narrow || r.scrolls) && !r.bad.length, r && (r.bad.slice(0, 3).join(" | ") || `เลื่อนได้ ${r.scrolls}`));
      ok(`${tag}: แถว TOTAL ทุกช่องพื้นทึบ มีแถวตัวเลขลอดใต้ให้ตรวจ`, r && !r.clear.length && r.under, r && JSON.stringify({ clear: r.clear, under: r.under }));
      ok(`${tag}: แถว TOTAL แยก 2 ช่องตามคอลัมน์ (TOTAL + ช่องชื่อว่าง)`, r && r.foot.join("|") === "TOTAL|", r && r.foot.join("|"));
      ok(`${tag}: แถว TOTAL มีเส้นบนครบทุกช่อง`, r && !r.noLine.length, r && JSON.stringify(r.noLine));
      if (narrow) ok(`${tag}: ช่องชื่อเลื่อนลอดใต้ Acc. Code (หัว · แถวแรก · TOTAL)`, r && !r.under1.length, r && r.under1.join(" | "));
      await p.evaluate(() => { const box = document.querySelector("[data-lockhead]"), tb = box.querySelector(":scope > table"), row = tb.querySelector("tbody tr[data-mx-row]");
        row.scrollIntoView({ block: "center" }); box.scrollTop = 0; box.scrollLeft = 0; const fixed = [...tb.tHead.rows[1].children].slice(0, 2).filter(th => getComputedStyle(th).left !== "auto");
        box.scrollLeft = row.children[2].getBoundingClientRect().left - Math.max(...fixed.map(th => th.getBoundingClientRect().right)); });
      await p.waitForTimeout(150); await p.screenshot({ path: path.join(SHOTS, `mx-${vp.width}-${lang}-accounting-matrix.png`) });
    } catch (e) { ok(`${tag}: เดินจนจบ`, false, e.message); }
    ok(`${tag}: ไม่มี error ในหน้า`, !s.errors.length, s.errors.join(" | ")); await s.close();
  }

  await browser.close();
  known.forEach(k => console.log("  ! รู้แล้ว ยังไม่แก้:", k));
  console.log(`ภาพหน้าจอ: ${SHOTS}`);
  console.log(`${pass} passed, ${fail} failed${known.length ? `, ${known.length} known` : ""}`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log("ERROR", e.stack); process.exit(2); });
