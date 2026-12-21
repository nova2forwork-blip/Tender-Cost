// กรอกและบันทึกจริงบนหน้าจอ: กฎ "% ของยอดสั่ง" (พิมพ์เอง รวมทุก PO ไม่เกิน 100%) และ error ที่ต้องแจ้งผู้ใช้ ไม่เงียบ
const launch = require("./launch.js"), { buildApp } = require("../build.js");
const NAME = "Alpha Tower", CODE = "511015";
const PO1 = { id: "P1", date: "2026-09-02", status: "PO Issued", supplier: { name: "Alpha", poNumber: "TEST-1" }, paymentType: "credit", creditDays: 30, history: [],
  items: [{ id: "i1", code: CODE, amount: "60000", pct: "60", store: "", rounds: [{ id: "r1", planDate: "", planAmount: "60000", actualDate: "", actualAmount: "" }] }] };
const KV = () => ({ "tcs-projects": [{ id: "p1", name: NAME, createdAt: "2026-09-01T00:00:00Z" }], "tcs-tenders-p1": { "511010": 111111, [CODE]: 200000, $saved: true }, "tcs-additions-p1": {}, "tcs-extra-p1": [], "tcs-po-p1": [PO1], "tcs-hidden-p1": [], "tcs-inplan-p1": [] });
let pass = 0, fail = 0;
const ok = (n, c, x = "") => { c ? pass++ : fail++; if (!c) console.log("  ✗", n, "|", String(x).slice(0, 300)); };
(async () => {
  const url = await buildApp(), browser = await launch();
  const run = async (title, role, init, fn) => {
    const page = await browser.newPage({ viewport: { width: 1400, height: 950 } }), errors = [], native = []; page.setDefaultTimeout(5000);
    page.on("pageerror", e => errors.push(e.message)); page.on("dialog", d => { native.push(d.message()); d.dismiss(); });
    await page.route(/^https?:/, r => r.abort());
    await page.addInitScript((s) => { window.__SESSION = { id: "u1", name: "T", role: s.role }; window.__KV = s.kv; Object.assign(window, s.init); }, { role, kv: KV(), init });
    await page.goto(url); await page.waitForTimeout(250);
    const kv = (k) => page.evaluate((x) => window.__KV[x], k), seen = async (t) => (await page.getByText(t).count()) > 0, project = () => page.getByText(NAME, { exact: true }).first().click();
    try { await fn({ page, kv, seen, project }); } catch (e) { ok(`${title}: เดินจนจบ`, false, e.message); }
    ok(`${title}: ไม่มี error ในหน้า`, !errors.length, errors.join(" | ")); ok(`${title}: ไม่ใช้ป๊อปอัพของเบราว์เซอร์`, !native.length, native.join(" | ")); await page.close();
  };

  await run("เพิ่ม PO", "procurement", {}, async ({ page, kv, project }) => {
    await project(); await page.waitForTimeout(300);
    const dlg = page.locator("[data-ui-dialog]"), save = () => page.locator("button", { hasText: /^เพิ่ม PO$/ }).last().click().then(() => page.waitForTimeout(300));
    await page.locator("button", { hasText: /\+ ?เพิ่ม PO/ }).first().click();
    await page.locator("button", { hasText: "เลือก Account Code" }).first().click(); await page.keyboard.type(CODE); await page.keyboard.press("Enter"); await page.waitForTimeout(200);
    const pct = page.locator("[data-manual-pct]").first(), sum = page.locator("[data-pct-sum]").first(), sumIs = async (n, re) => ok(n, re.test(await sum.innerText()), await sum.innerText());
    await sumIs("เห็น % ที่ใช้ไปแล้ว", /รวมทุก PO 60\.0% · เหลือ 40\.0%/);
    await pct.fill("50"); await page.waitForTimeout(100); await sumIs("เกิน 100% → บอกว่าใส่ได้อีกเท่าไร", /110\.0% — เกิน 100% \(ใส่ได้อีก 40\.0%\)/);
    await page.locator("label", { hasText: "มูลค่า PO นี้" }).locator("input").first().fill("10000");
    ok("% ไม่ถูกคำนวณทับจากยอดเงิน", await pct.inputValue() === "50", await pct.inputValue());
    await page.locator("label", { hasText: "เลข PO" }).locator("input").first().fill("CAP-1");
    await save(); const msg = await dlg.innerText().catch(() => "ไม่มีข้อความ"); ok("บันทึกไม่ได้ถ้ารวมเกิน 100%", /ต้องไม่เกิน 100%/.test(msg) && (await kv("tcs-po-p1")).length === 1, msg);
    await dlg.locator("button").last().click(); await pct.fill("40"); await page.waitForTimeout(100); await sumIs("ครบ 100% พอดีใส่ได้", /รวมทุก PO 100\.0% · เหลือ 0\.0%/);
    await save(); for (let i = 0; i < 3 && await dlg.count(); i++) { await dlg.locator("[data-ui-ok]").click(); await page.waitForTimeout(250); }
    const list = await kv("tcs-po-p1"), mine = list.find(p => p.supplier.poNumber === "CAP-1");
    ok("บันทึก PO ใหม่ครบ และ PO เดิมยังอยู่", list.length === 2 && mine?.items[0].pct === "40" && parseFloat(mine.items[0].amount) === 10000 && mine.items[0].code === CODE, JSON.stringify(list).slice(0, 280));
    await page.locator("tr.po-row", { hasText: "TEST-1" }).first().locator("button[aria-label='แก้ไข']").click(); await page.waitForTimeout(300);
    await sumIs("แก้ PO เดิม: ไม่นับ % ของตัวเองซ้ำ", /รวมทุก PO 100\.0%/);
  });
  // ฟอร์ม PO สรุปงบ "ทั้งโครงการ" = งบ − Stock − PO อื่น − ใบนี้ (เจ้าของเลือก 2026-12-16 ให้ตรงกับการ์ดงบคงเหลือ/Balance Cost)
  // งบรวม 114,444.33 + 206,000 = 320,444.33 · PO เดิม 60,000 Stock 5,000 · ใบใหม่ 10,000 Stock 2,000 → 243,444.33 · แก้ใบเดิม → 255,444.33
  await run("สรุปงบทั้งโครงการหัก Stock", "procurement", {}, async ({ page, project }) => {
    await page.evaluate(() => { window.__KV["tcs-po-p1"][0].items[0].store = "5000"; });
    await project(); await page.waitForTimeout(300);
    const sumRow = async (id) => { const s = await page.locator(`[data-sum="project"] [data-sum-row=${id}] span`).last().innerText(); return parseFloat(s.replace(/[^\d.]/g, "")); };
    const rows = async () => Object.fromEntries(await Promise.all(["budget", "stock", "other", "this", "remain"].map(async k => [k, await sumRow(k)])));
    const same = (n, got, exp) => ok(n, Object.keys(exp).every(k => Math.abs(got[k] - exp[k]) < 0.005), JSON.stringify(got));
    ok("การ์ดงบคงเหลือ = งบ − Stock − PO", /255,444/.test(await page.locator(".stat-card", { hasText: "งบคงเหลือ" }).first().locator(".stat-val").innerText()), "");
    await page.locator("button", { hasText: /\+ ?เพิ่ม PO/ }).first().click();
    await page.locator("button", { hasText: "เลือก Account Code" }).first().click(); await page.keyboard.type(CODE); await page.keyboard.press("Enter"); await page.waitForTimeout(200);
    await page.locator("label", { hasText: "มีใน store" }).locator("input").first().fill("2000"); await page.keyboard.press("Tab");
    await page.locator("label", { hasText: "มูลค่า PO นี้" }).locator("input").first().fill("10000"); await page.keyboard.press("Tab"); await page.waitForTimeout(150);
    same("PO ใหม่: ทั้งโครงการหัก Stock ทุกใบรวมใบนี้", await rows(), { budget: 320444.33, stock: 7000, other: 60000, this: 10000, remain: 243444.33 });
    await page.keyboard.press("Escape"); await page.waitForTimeout(200);
    for (let i = 0; i < 2 && await page.locator("[data-ui-dialog]").count(); i++) { await page.locator("[data-ui-dialog] [data-ui-ok]").click(); await page.waitForTimeout(200); }
    await page.locator("tr.po-row", { hasText: "TEST-1" }).first().locator("button[aria-label='แก้ไข']").click(); await page.waitForTimeout(300);
    same("แก้ PO เดิม: ไม่นับยอดและ Stock ของตัวเองซ้ำ", await rows(), { budget: 320444.33, stock: 5000, other: 0, this: 60000, remain: 255444.33 });
  });
  // ฟอร์ม PO/แผนรายรหัส (เจ้าของเลือก 2026-12-17): งบ 100,000 · PO เดิม 40,000 Stock 5,000 · ใบที่กรอก 20,000 Stock 3,000
  // PO หัก Stock ของใบนี้ → 32,000 · แผนไม่หัก (Stock นับจาก PO เท่านั้น) → 35,000 = Pending PO หลังบันทึก · แก้ PO เดิม → 55,000 ไม่หักซ้ำ
  const formRun = (title, kvSet, fn) => run(title, "procurement", {}, async (ctx) => {
    await ctx.page.evaluate(([c, v]) => { window.__KV["tcs-tenders-p1"][c] = 0; window.__KV["tcs-additions-p1"] = { "2026-09": { $saved: true, [c]: v.budget } };
      Object.assign(window.__KV["tcs-po-p1"][0].items[0], { amount: v.amount, store: v.store, pct: "", rounds: [{ id: "r1", planDate: "", planAmount: v.amount, actualDate: "", actualAmount: "" }] });
      if (v.plan) window.__KV["tcs-inplan-p1"] = [{ id: "PL1", isPlan: true, date: "2026-10-01", status: "PO Issued", supplier: { name: "Beta", poNumber: "" }, paymentType: "credit", creditDays: 30, history: [],
        items: [{ id: "j1", code: c, amount: "20000", store: "3000", pct: "", rounds: [{ id: "q1", planDate: "2026-10-01", planAmount: "20000", actualDate: "", actualAmount: "" }] }] }]; }, [CODE, kvSet]);
    await ctx.project(); await ctx.page.waitForTimeout(300);
    const { page } = ctx, f = (label) => page.locator("label", { hasText: label }).locator("input").first();
    const codeRow = async (id) => (await page.locator(`[data-sum="code"] [data-sum-row=${id}]`).innerText()).replace(/\s+/g, " ").trim();
    const open = async () => { await page.locator("button", { hasText: /\+ ?เพิ่ม PO/ }).first().click();
      await page.locator("button", { hasText: "เลือก Account Code" }).first().click(); await page.keyboard.type(CODE); await page.keyboard.press("Enter"); await page.waitForTimeout(200); };
    const fill = async (label, v) => { await f(label).fill(v); await page.keyboard.press("Tab"); await page.waitForTimeout(120); };
    await fn({ ...ctx, codeRow, open, fill, f });
  });
  await formRun("สรุปรายรหัส: ฟอร์ม PO หัก Stock ใบนี้ · ฟอร์มแผนไม่หัก", { budget: 100000, amount: "40000", store: "5000" }, async ({ page, codeRow, open, fill }) => {
    await open(); await fill("มีใน store", "3000"); await fill("มูลค่า PO นี้", "20000");
    ok("ฟอร์ม PO: Stock 8,000 · คงเหลือ 32,000", /8,000\.00/.test(await codeRow("stock")) && /คงเหลือหลังใบนี้ 32,000\.00/.test(await codeRow("remain")), `${await codeRow("stock")} | ${await codeRow("remain")}`);
    await page.locator("button", { hasText: /^แผนของเข้า$/ }).first().click(); await page.waitForTimeout(150);
    ok("ฟอร์มแผน: Stock 5,000 · คงเหลือ 35,000", /5,000\.00/.test(await codeRow("stock")) && /คงเหลือหลังใบนี้ 35,000\.00/.test(await codeRow("remain")), `${await codeRow("stock")} | ${await codeRow("remain")}`);
    const proj = (await page.locator('[data-sum="project"] [data-sum-row=remain]').innerText()).replace(/\s+/g, " ");
    ok("ฟอร์มแผน ทั้งโครงการ: ไม่หัก Stock ของแผน (114,444.33 + 100,000 − 5,000 − 40,000 − 20,000)", /149,444\.33/.test(proj), proj);
    await page.keyboard.press("Escape"); await page.waitForTimeout(200);
    for (let i = 0; i < 2 && await page.locator("[data-ui-dialog]").count(); i++) { await page.locator("[data-ui-dialog] [data-ui-ok]").click(); await page.waitForTimeout(200); }
    await page.locator("tr.po-row", { hasText: "TEST-1" }).first().locator("button[aria-label='แก้ไข']").click(); await page.waitForTimeout(300);
    ok("แก้ PO เดิม: Stock 5,000 · PO อื่น 0 · คงเหลือ 55,000 (ไม่หักซ้ำ)", /5,000\.00/.test(await codeRow("stock")) && /0\.00$/.test(await codeRow("other")) && /คงเหลือหลังใบนี้ 55,000\.00/.test(await codeRow("remain")), `${await codeRow("stock")} | ${await codeRow("other")} | ${await codeRow("remain")}`);
    await fill("Take off", "50000"); const net = await page.locator("[data-net]").first().inputValue();
    ok("แก้ PO เดิม: ต้องสั่งสุทธิ = Take off 50,000 − Stock บรรทัดนี้ 5,000 (ไม่หัก Stock/ยอดของใบตัวเองซ้ำ)", net === "45,000", net);
  });
  // แผนเดิม 20,000 Stock 3,000 → กด "ทำเป็น PO จริง": จะเป็น PO จึงหัก Stock ของตัวเอง (32,000) · สลับกลับเป็นแผน → 35,000 (โหมดตามสวิตช์ ไม่ใช่ตามที่มา)
  await formRun("แปลงแผนเป็น PO: หัก Stock ของใบนี้", { budget: 100000, amount: "40000", store: "5000", plan: true }, async ({ page, codeRow }) => {
    await page.locator("button", { hasText: /^แผนของเข้า$/ }).first().click(); await page.waitForTimeout(300);
    await page.locator("button", { hasText: "ทำเป็น PO จริง" }).first().click(); await page.waitForTimeout(300);
    ok("แปลงแผน → PO: Stock 8,000 · คงเหลือ 32,000", /8,000\.00/.test(await codeRow("stock")) && /คงเหลือหลังใบนี้ 32,000\.00/.test(await codeRow("remain")), `${await codeRow("stock")} | ${await codeRow("remain")}`);
    await page.locator("button", { hasText: /^แผนของเข้า$/ }).last().click(); await page.waitForTimeout(150);
    ok("แก้แผนเดิม: คงเหลือ 35,000 (แผนไม่ถูกนับซ้ำใน PO อื่น)", /5,000\.00/.test(await codeRow("stock")) && /− 40,000\.00/.test(await codeRow("other")) && /คงเหลือหลังใบนี้ 35,000\.00/.test(await codeRow("remain")), `${await codeRow("stock")} | ${await codeRow("other")} | ${await codeRow("remain")}`);
  });
  // เส้นแบ่ง: 1,000.30 − 100.10 − 900.20 ใน JS = −0.00000000000011 → ต้องขึ้น 0.00 ไม่แดง · เกินจริง 0.01 ยังแดง
  await formRun("สรุปรายรหัส + ต้องสั่งสุทธิ: เส้นแบ่ง 0 / −0.01", { budget: 1000.30, amount: "900.20", store: "" }, async ({ page, codeRow, open, fill, f }) => {
    await open(); await fill("Take off", "1000.30"); await fill("มีใน store", "100.10");
    const net = page.locator("[data-net]").first(), netLbl = async () => (await page.locator("label", { has: net }).innerText()).replace(/\s+/g, " ");
    const red = async (loc) => (await loc.evaluate(e => getComputedStyle(e).color)) === "rgb(239, 68, 68)";
    const remain = page.locator('[data-sum="code"] [data-sum-row=remain]');
    ok("พอดีงบ: คงเหลือ 0.00 ไม่ขึ้นเกินงบ ไม่แดง", /คงเหลือหลังใบนี้ 0\.00/.test(await codeRow("remain")) && !(await red(remain)), await codeRow("remain"));
    ok("ต้องสั่งสุทธิพอดี: 0 ไม่มี (เกิน) ไม่มี -0 (ช่องนี้แสดงแบบช่องกรอก ไม่เติม .00)", await net.inputValue() === "0" && !/เกิน/.test(await netLbl()) && !(await red(net)), `${await net.inputValue()} | ${await netLbl()}`);
    await fill("มีใน store", "100.11");
    ok("เกินจริง 0.01: ขึ้นเกินงบ 0.01 สีแดง", /เกินงบ 0\.01/.test(await codeRow("remain")) && await red(remain), await codeRow("remain"));
    ok("ต้องสั่งสุทธิเกิน 0.01: -0.01 (เกิน) สีแดง", await net.inputValue() === "-0.01" && /\(เกิน\)/.test(await netLbl()) && await red(net), `${await net.inputValue()} | ${await netLbl()}`);
  });
  // ยอดสั่งปัดสตางค์แล้วเป็น 0 (0.004 จากข้อมูลเก่า — ช่องกรอกปัดให้อยู่แล้ว) ต้องบันทึกไม่ได้เหมือน 0
  // ไม่งั้นเงินในงวดไม่มีที่นับใน Issue PO / แผนจ่าย
  await run("ยอดสั่งปัดแล้วเป็น 0", "procurement", {}, async ({ page, kv, project }) => {
    await page.evaluate(() => { window.__KV["tcs-po-p1"][0].items[0].amount = "0.004"; });
    await project(); await page.waitForTimeout(300);
    const dlg = page.locator("[data-ui-dialog]");
    await page.locator("tr.po-row", { hasText: "TEST-1" }).first().locator("button[aria-label='แก้ไข']").click(); await page.waitForTimeout(300);
    await page.locator("button", { hasText: /^บันทึก$/ }).last().click(); await page.waitForTimeout(300);
    const msg = await dlg.innerText().catch(() => "ไม่มีข้อความ");
    ok("ยอดสั่ง 0.004 → เตือนข้อความเดิม", /ยังไม่กรอกมูลค่า หรือมูลค่าเป็น 0/.test(msg), msg);
    const list = await kv("tcs-po-p1"); ok("ยอดสั่ง 0.004 → ไม่บันทึกทับ", list.length === 1 && list[0].items[0].amount === "0.004", JSON.stringify(list[0].items[0]).slice(0, 120));
  });
  await run("โหลดโครงการพลาด", "qs", { __FAIL_READ: ["tcs-po-p1"] }, async ({ page, seen, project }) => {
    await project(); await page.waitForTimeout(250); ok("แจ้งว่าโหลดไม่สำเร็จ ไม่แสดงเป็นโครงการว่าง", await seen(/โหลดข้อมูลโครงการไม่สำเร็จ/) && !(await seen("ราคาเดิม (Baseline)")));
    await page.evaluate(() => { window.__FAIL_READ = []; }); await page.locator("button", { hasText: "ลองใหม่" }).click(); await page.waitForTimeout(250); ok("กดลองใหม่แล้วเห็นข้อมูลจริง", await seen("111,111"));
  });
  await run("โหลดรายชื่อโครงการพลาด", "qs", { __FAIL_READ: ["tcs-projects"] }, async ({ seen }) => ok("แจ้ง error ไม่บอกว่ายังไม่มีโครงการ", await seen(/โหลดรายการโครงการไม่สำเร็จ/) && !(await seen("ยังไม่มีโครงการ"))));
  await run("ไม่มีสิทธิ์บันทึก", "qs", { __DENY: ["tcs-additions-p1"] }, async ({ page, seen, project }) => {
    await project(); await page.getByText("รายการเพิ่มรายเดือน").click();
    const c = page.locator("tr", { hasText: "511010" }).first().locator('input[inputmode="decimal"]').first(); await c.click(); await c.fill("5000"); await c.press("Tab");
    await page.locator("button", { hasText: /บันทึก/ }).first().click(); await page.waitForTimeout(400); ok("บอกว่าไม่มีสิทธิ์", await seen(/ไม่มีสิทธิ์บันทึกส่วนนี้/));
  });
  // เดือนที่บันทึกยอดรวมไว้ก่อนมีคอลัมน์ (คอลัมน์ระดับโครงการแบบเก่า): จอแสดงในช่องล็อก "อื่น ๆ" และกดบันทึกแล้วยอดต้องอยู่ครบ
  // (เดิมจอขึ้น 0 แล้วบันทึกทับเป็น 0 — งบทุกฝ่ายลดลงเงียบ ๆ)
  await run("QS ยอดก่อนแยกคอลัมน์", "qs", {}, async ({ page, kv, project }) => {
    await page.evaluate((c) => { const cols = [{ id: "k1", name: "Col one" }, { id: "k2", name: "Col two" }];
      window.__KV["tcs-additions-p1"] = { $columns: cols, "2026-10": { $saved: true, "511010": 50000.1, [c]: -50000 }, "2026-11": { $saved: true, $columns: cols, "511010": 30000, "511010:k1": 20000, "511010:k2": 10000 } }; }, CODE);
    await project(); await page.getByText("รายการเพิ่มรายเดือน").click(); await page.locator("[data-month='2026-10']").first().click(); await page.waitForTimeout(250);
    const oct = async () => (await kv("tcs-additions-p1"))["2026-10"], other = async (c) => (await page.locator(`[data-qsm-other='${c}']`).innerText()).trim();
    const edit = () => page.locator("button", { hasText: /^\s*แก้ไขเดือนนี้/ }).first().click(), save = () => page.locator("button", { hasText: /^\s*บันทึก/ }).first().click().then(() => page.waitForTimeout(300));
    const keeps = async (n, a, b) => { const o = await oct(); ok(n, o["511010"] === a && o[CODE] === b, JSON.stringify(o)); };
    ok("ช่องอื่น ๆ: ยอดเก่า 50,000.10 และติดลบ -50,000.00", (await other("511010")).startsWith("50,000.10") && (await other(CODE)).startsWith("-50,000.00"), `${await other("511010")} · ${await other(CODE)}`);
    await edit(); await save(); await keeps("แก้ไข → บันทึกไม่พิมพ์: ยอดเก่าอยู่ครบ", 50000.1, -50000);
    await edit(); await save(); await keeps("บันทึกซ้ำรอบสอง: ไม่บวกเบิ้ล", 50000.1, -50000);
    await edit(); const c1 = page.locator("tr[data-qsm-row='511010'] input").first(); await c1.fill("0.2"); await c1.press("Tab"); await save();
    await keeps("พิมพ์ Col one 0.20: ยอดเก่า + คอลัมน์ ปัดสตางค์ (50,000.30 ไม่ใช่ 50,000.2999…)", 50000.3, -50000);
    ok("หลังบันทึก ช่องอื่น ๆ ยังเป็นยอดเก่า", (await other("511010")).startsWith("50,000.10"), await other("511010"));
    await edit(); await save(); await keeps("บันทึกซ้ำหลังมีค่าคอลัมน์: ไม่บวกเบิ้ล", 50000.3, -50000);
    await edit(); await page.locator("th", { hasText: "Col one" }).first().locator("button").click(); await page.locator("[data-ui-ok]").click(); await page.waitForTimeout(150); await save();
    await keeps("ลบคอลัมน์ที่มีค่า (Col one): ค่าคอลัมน์ออก ยอดเก่าอยู่", 50000.1, -50000);
    await edit(); await page.locator("button", { hasText: "+ เพิ่มรายการ" }).click(); await page.getByPlaceholder("ชื่อ เช่น CC#17").fill("Col three"); await page.keyboard.press("Enter"); await save();
    const o = await oct(); ok("เพิ่มคอลัมน์ Col three: ยอดเก่าอยู่ครบ", o["511010"] === 50000.1 && o[CODE] === -50000 && (o.$columns || []).map(c => c.name).join() === "Col two,Col three", JSON.stringify(o));
    // รายการย่อยแรกของแถวที่มียอดเก่า: ยอดทั้งแถวย้ายไปอยู่ "รายการเดิม" ไม่หาย
    await edit(); await page.locator("tr[data-qsm-row='511010'] button", { hasText: "รายการย่อย" }).click(); await page.getByPlaceholder(/ชื่อรายการย่อย/).fill("Sub A"); await page.keyboard.press("Enter"); await page.waitForTimeout(150); await save();
    const o2 = await oct(), seed = ((await kv("tcs-extra-p1")) || []).find(e => e.parentCode === "511010" && e.code in o2);
    ok("เพิ่มรายการย่อยแรกให้แถวที่มียอดเก่า: ยอดอยู่ครบ", o2["511010"] === 50000.1 && seed && o2[seed.code] === 50000.1, JSON.stringify(o2));
    await page.locator("[data-month='2026-11']").first().click(); await page.waitForTimeout(250);
    ok("เดือนปกติ (พ.ย.) ไม่ขึ้นคอลัมน์อื่น ๆ", await page.locator("[data-qsm-other-head]").count() === 0);
  });
  // อีกเครื่องบันทึกเดือนเดียวกันแทรกระหว่างเราแก้ (Col two 7): ค่าหลังรวม = ยอดเก่า + คอลัมน์ของทั้งสองเครื่อง
  await run("QS ยอดก่อนแยกคอลัมน์ + อีกเครื่องบันทึกแทรก", "qs", {}, async ({ page, kv, project }) => {
    await page.evaluate(() => { window.__KV["tcs-additions-p1"] = { $columns: [{ id: "k1", name: "Col one" }, { id: "k2", name: "Col two" }], "2026-10": { $saved: true, "511010": 50000.1 } }; });
    await project(); await page.getByText("รายการเพิ่มรายเดือน").click(); await page.locator("[data-month='2026-10']").first().click(); await page.waitForTimeout(250);
    await page.locator("button", { hasText: /^\s*แก้ไขเดือนนี้/ }).first().click(); const c1 = page.locator("tr[data-qsm-row='511010'] input").first(); await c1.fill("0.2"); await c1.press("Tab");
    await page.evaluate(() => { window.__KV["tcs-additions-p1"]["2026-10"] = { $saved: true, "511010": 50007.1, "511010:k2": 7 }; });
    await page.locator("button", { hasText: /^\s*บันทึก/ }).first().click(); await page.waitForTimeout(300);
    const o = (await kv("tcs-additions-p1"))["2026-10"]; ok("รวมสองเครื่อง: 50,000.10 + 0.20 + 7 = 50,007.30", o["511010"] === 50007.3 && o["511010:k1"] === 0.2 && o["511010:k2"] === 7, JSON.stringify(o));
  });
  // ลบคอลัมน์สุดท้ายของเดือน (1.0.036) · งบยกมา 111,111 + 3% = 114,444.33: เหลือเฉพาะยอด "อื่น ๆ" เหมือนลบคอลัมน์อื่น · เดิมลบ Col one 20,000 + Col two 10,000 หมดแล้วยอดเก่า 30,000 กลับมาเข้างบ
  const COLS2 = [{ id: "k1", name: "Col one" }, { id: "k2", name: "Col two" }], NOV = { $saved: true, $columns: COLS2, "511010": 30000, "511010:k1": 20000, "511010:k2": 10000 };
  const qsNov = async (page, project, nov) => {
    await page.evaluate((v) => { window.__KV["tcs-additions-p1"] = { "2026-11": v }; }, nov);
    await project(); await page.getByText("รายการเพิ่มรายเดือน").click(); await page.locator("[data-month='2026-11']").first().click(); await page.waitForTimeout(250);
    const dlg = page.locator("[data-ui-dialog]");
    return {
      nov: async () => (await page.evaluate(() => window.__KV["tcs-additions-p1"]))["2026-11"],
      cum: async () => ((await page.locator("tr[data-qsm-row='511010']").first().innerText()).match(/=\s*([-\d,.]+)\s*$/) || [])[1],
      edit: async () => { await page.locator("button", { hasText: /^\s*แก้ไขเดือนนี้/ }).first().click(); await page.waitForTimeout(150); },
      save: async () => { await page.locator("button", { hasText: /^\s*บันทึก/ }).first().click(); await page.waitForTimeout(350); },
      cancel: async () => { await page.locator("button", { hasText: /✕\s*ยกเลิก/ }).first().click(); await page.waitForTimeout(150); if (await dlg.count()) { await dlg.locator("[data-ui-ok]").click(); await page.waitForTimeout(150); } },
      del: async (name, yes = true) => { await page.locator("th", { hasText: name }).first().locator("button").click(); const msg = (await dlg.innerText()).replace(/\s+/g, " ");
        await dlg.locator(yes ? "[data-ui-ok]" : "[data-ui-cancel]").click(); await page.waitForTimeout(200); return msg; },
      add: async (name) => { await page.locator("button", { hasText: "+ เพิ่มรายการ" }).click(); await page.getByPlaceholder("ชื่อ เช่น CC#17").fill(name); await page.keyboard.press("Enter"); await page.waitForTimeout(200); },
      type1: async (v) => { const c = page.locator("tr[data-qsm-row='511010'] input").first(); await c.focus(); await page.waitForTimeout(80); await c.fill(v); await c.press("Tab"); await page.waitForTimeout(120); },
    };
  };
  const novIs = (n, o, want) => ok(n, JSON.stringify(Object.fromEntries(Object.entries(o).filter(([k]) => k.startsWith("511010")))) === JSON.stringify(want) && Array.isArray(o.$columns), JSON.stringify(o));
  await run("QS ลบคอลัมน์สุดท้าย", "qs", {}, async ({ page, project }) => {
    const h = await qsNov(page, project, NOV);
    await h.edit(); const m1 = await h.del("Col one");
    ok("เตือนก่อนลบ: บอกยอดที่จะหัก ฿20,000.00 (1 แถว) ยังไม่ใช่คอลัมน์สุดท้าย", /Col one" รวม ฿20,000\.00 \(1 แถว\) จะถูกหักออก/.test(m1) && !/คอลัมน์สุดท้าย/.test(m1), m1);
    ok("ลบ Col one: สะสม 124,444.33", await h.cum() === "124,444.33", await h.cum());
    const m0 = await h.del("Col two", false); ok("กดยกเลิกในกล่องเตือน: คอลัมน์ยังอยู่ ยอดไม่เปลี่ยน", await h.cum() === "124,444.33" && await page.locator("th", { hasText: "Col two" }).count() > 0, `${await h.cum()} | ${m0}`);
    const m2 = await h.del("Col two");
    ok("เตือนคอลัมน์สุดท้าย: ฿10,000.00 + กลับเป็นช่องเดียว เหลือเฉพาะ อื่น ๆ", /฿10,000\.00 \(1 แถว\)/.test(m2) && /เป็นคอลัมน์สุดท้าย: เดือนนี้จะกลับเป็นช่องเดียว/.test(m2), m2);
    ok("ลบคอลัมน์สุดท้าย: สะสม 114,444.33 (ไม่เด้งกลับ 144,444.33)", await h.cum() === "114,444.33", await h.cum());
    await h.cancel(); ok("ยกเลิกการแก้ไข: คอลัมน์และยอด 144,444.33 กลับมา", await h.cum() === "144,444.33" && await page.locator("th", { hasText: "Col two" }).count() > 0, await h.cum());
    await h.edit(); await h.del("Col two"); await h.del("Col one"); await h.save();
    novIs("ลบสลับลำดับ (Col two ก่อน) แล้วบันทึก: ไม่มียอดเดือนนี้ ไม่มีคอลัมน์ค้าง", await h.nov(), {});
    const card = async (label) => (await page.locator(".stat-card", { hasText: label }).first().locator(".stat-val").innerText()).replace(/\s+/g, "");
    ok("หลังบันทึก: สะสม 114,444.33 · การ์ด เพิ่มเดือนนี้ ฿0 · รวมสะสมถึงเดือนนี้ ฿320,444 (ทั้งโครงการ: 114,444 + รหัส 511015 206,000)", await h.cum() === "114,444.33" && await card("เพิ่มเดือนนี้") === "฿0" && await card("รวมสะสมถึงเดือนนี้") === "฿320,444", `${await h.cum()} · ${await card("เพิ่มเดือนนี้")} · ${await card("รวมสะสมถึงเดือนนี้")}`);
  });
  await run("QS ลบคอลัมน์หมดแล้วเพิ่มคอลัมน์ใหม่", "qs", {}, async ({ page, project }) => {
    const h = await qsNov(page, project, NOV);
    await h.edit(); await h.del("Col one"); await h.del("Col two"); await h.add("CC#17");
    ok("เพิ่มคอลัมน์ใหม่หลังลบหมด: ยอดเก่า 30,000 ไม่เด้งกลับ (สะสม 114,444.33)", await h.cum() === "114,444.33", await h.cum());
    await h.save(); novIs("บันทึก: ไม่มียอด ไม่มีค่าค้างใน รายการหลัก", await h.nov(), {});
  });
  // ข้อมูลเก่ามีค่าคอลัมน์ "รายการหลัก" ค้าง (เช่นจากการรวมสองเครื่องก่อน 1.0.036) ในเดือนที่ไม่มีคอลัมน์: เพิ่มคอลัมน์แรกแล้วค่าค้าง 9,000 ต้องไม่โผล่เป็นยอด
  await run("QS เพิ่มคอลัมน์แรก ข้อมูลเก่ามีค่าค้าง", "qs", {}, async ({ page, project }) => {
    const h = await qsNov(page, project, { $saved: true, $columns: [], "511010:legacy": 9000 });
    ok("ก่อนแก้: ไม่มียอดเดือนนี้ (สะสม 114,444.33)", await h.cum() === "114,444.33", await h.cum());
    await h.edit(); await h.add("CC#17"); ok("เพิ่มคอลัมน์แรก: ค่าค้าง 9,000 ไม่โผล่ (สะสม 114,444.33)", await h.cum() === "114,444.33", await h.cum());
    await h.save(); novIs("บันทึก: ไม่มียอด ไม่มีค่าค้าง", await h.nov(), {});
  });
  await run("QS ลบ รายการหลัก (ยอดก่อนแบ่งคอลัมน์)", "qs", {}, async ({ page, project }) => {
    const h = await qsNov(page, project, { $saved: true, "511010": 30000 });
    await h.edit(); await h.add("CC#17"); ok("เพิ่มคอลัมน์แรก: ยอด 30,000 ย้ายไป รายการหลัก (สะสม 144,444.33)", await h.cum() === "144,444.33", await h.cum());
    const m = await h.del("รายการหลัก");
    ok("เตือน: รายการหลัก ฿30,000.00 + เก็บยอดก่อนแบ่งคอลัมน์", /รายการหลัก" รวม ฿30,000\.00 \(1 แถว\)/.test(m) && /เก็บยอดที่กรอกไว้ก่อนเดือนนี้แบ่งคอลัมน์/.test(m), m);
    await h.del("CC#17"); ok("ลบทั้งสองคอลัมน์: สะสม 114,444.33", await h.cum() === "114,444.33", await h.cum());
    await h.save(); novIs("บันทึก: ไม่มียอด", await h.nov(), {});
  });
  await run("QS ลบคอลัมน์หมด เดือนที่มียอด อื่น ๆ", "qs", {}, async ({ page, project }) => {
    const h = await qsNov(page, project, { $saved: true, $columns: COLS2, "511010": 50000.3, "511010:k1": 0.2 });
    await h.edit(); await h.del("Col one"); await h.del("Col two");
    ok("ลบหมด: เหลือยอด อื่น ๆ 50,000.10 (สะสม 164,444.43)", await h.cum() === "164,444.43", await h.cum());
    await h.add("CC#17"); ok("เพิ่มคอลัมน์ใหม่: อื่น ๆ ไม่ถูกนับสองครั้ง (สะสม 164,444.43 ไม่ใช่ 214,444.53)", await h.cum() === "164,444.43", await h.cum());
    await h.save(); novIs("บันทึก: 50,000.10 ไม่มีค่าใน รายการหลัก", await h.nov(), { "511010": 50000.1 });
  });
  // สองเครื่อง: ยอดหลังรวม = ยอด "อื่น ๆ" + คอลัมน์ที่ยังเหลือจริง · ฝั่งที่ลบคอลัมน์หมดเป็นเจ้าของช่องเดียวของเดือนนั้น
  await run("QS ลบคอลัมน์สุดท้าย + อีกเครื่องบันทึกแทรก", "qs", {}, async ({ page, project }) => {
    const h = await qsNov(page, project, NOV);
    await h.edit(); await h.del("Col one"); await h.del("Col two");
    await page.evaluate((v) => { window.__KV["tcs-additions-p1"]["2026-11"] = v; }, { ...NOV, "511010": 32000, "511010:k2": 12000 });
    await h.save(); novIs("เราลบหมด อีกเครื่องแก้ Col two 12,000: ยอดเราอยู่ (0) ไม่มี 32,000 กลับมา", await h.nov(), {});
    ok("จอหลังรวม: สะสม 114,444.33", await h.cum() === "114,444.33", await h.cum());
  });
  await run("QS อีกเครื่องลบคอลัมน์หมด แล้วเราบันทึกทีหลัง", "qs", {}, async ({ page, project }) => {
    const h = await qsNov(page, project, NOV);
    await h.edit(); await h.type1("25000"); ok("เราพิมพ์ Col one 25,000: สะสม 149,444.33", await h.cum() === "149,444.33", await h.cum());
    await page.evaluate(() => { window.__KV["tcs-additions-p1"]["2026-11"] = { $saved: true, $columns: [], "511010": 5000 }; });
    await h.save(); novIs("อีกเครื่องลบหมดแล้วพิมพ์ช่องเดียว 5,000: ยอดของเครื่องนั้นอยู่ ค่าคอลัมน์ของเราไม่ค้าง", await h.nov(), { "511010": 5000 });
    ok("จอหลังรวม: สะสม 119,444.33", await h.cum() === "119,444.33", await h.cum());
  });
  // แถวไม่หายตอนพิมพ์ (1.0.033): กติกา = ค่าที่บันทึกแล้ว "หรือ" ที่กำลังพิมพ์ ไม่เป็น 0 · ป้าย "รวม N รายการ" นับเฉพาะแถวที่เห็น
  const countIs = async (page, n, rows, want, re) => { const shown = await page.locator(rows).count(), lbl = (await page.locator("[data-qs-count]").innerText()).trim();
    ok(n, shown === want && re.test(lbl) && lbl.includes(String(shown)), `แถว ${shown} · ป้าย "${lbl}"`); };
  const hiddenOf = async (page, tab) => +(((await page.locator(`[data-hide-empty='${tab}']`).innerText()).match(/ซ่อน (\d+)/) || [])[1] || 0);
  const key = async (page, loc, v) => { await loc.focus(); await page.waitForTimeout(80); await loc.fill(v); await loc.press("Tab"); await page.waitForTimeout(120); };   // ช่องเงินตั้งข้อความตอน focus: โฟกัสก่อนแล้วค่อยพิมพ์
  // เลือกช่องแบบ Excel = กดที่ขอบบนเซลล์ (นอกตัวเลข) ค้าง 120ms แบบคนจริง · กดกลางตัวเลขคือแก้ข้อความ Delete ลบทีละตัว (cell.click() กด-ปล่อยติดกัน จึงหลุดบ้างไม่หลุดบ้าง)
  const pressTop = async (page, td) => { await td.scrollIntoViewIfNeeded(); const b = await td.boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + 4); await page.waitForTimeout(80);
    await page.mouse.down(); await page.waitForTimeout(120); await page.mouse.up(); await page.waitForTimeout(120); };
  await run("QS แถวไม่หายตอนพิมพ์ (ราคาเดิม)", "qs", {}, async ({ page, kv, project }) => {
    await project(); await page.waitForTimeout(250); await page.locator("[data-hide-empty='baseline']").click(); await page.waitForTimeout(150);
    const rows = "tr[data-qs-row]", total = async () => (await page.locator("tfoot td").nth(1).innerText()).trim();
    await countIs(page, "เปิดเฉพาะที่มีค่า: เห็น 2 แถว ป้าย 2 รายการ", rows, 2, /^2 รายการ$/); const hid0 = await hiddenOf(page, "baseline");
    await page.locator("button", { hasText: "แก้ไข Tender Cost" }).click(); await page.waitForTimeout(150);
    const cell = page.locator("tr[data-qs-row='511010'] input").first(); await key(page, cell, ""); await page.waitForTimeout(150);
    ok("ลบเลขจนว่าง: แถว 511010 ยังอยู่ (ยังไม่บันทึก)", await page.locator("tr[data-qs-row='511010']").count() === 1);
    await countIs(page, "ลบเลขจนว่าง: ป้ายยัง 2 รายการ", rows, 2, /^2 รายการ$/);
    ok("ลบเลขจนว่าง: แถวรวม 200,000", /^200,000/.test(await total()), await total());
    await key(page, cell, "150000"); await page.waitForTimeout(150);
    ok("พิมพ์ต่อในแถวเดิมได้: แถวรวม 350,000", /^350,000/.test(await total()), await total());
    await key(page, cell, ""); await page.locator("button", { hasText: "บันทึก Tender Cost" }).click(); await page.waitForTimeout(400);
    ok("บันทึกช่องว่าง: แถว 511010 ซ่อน", await page.locator("tr[data-qs-row='511010']").count() === 0 && !parseFloat((await kv("tcs-tenders-p1"))["511010"]), JSON.stringify(await kv("tcs-tenders-p1")));
    await countIs(page, "หลังบันทึก: ป้าย 1 รายการ", rows, 1, /^1 รายการ$/);
    ok("หลังบันทึก: ปุ่มบอกซ่อนเพิ่ม 1", await hiddenOf(page, "baseline") === hid0 + 1, `${hid0} → ${await hiddenOf(page, "baseline")}`);
    // ปิดตัวกรอง พิมพ์ในรหัสที่ว่าง แล้วเปิดตัวกรองก่อนบันทึก: แถวต้องขึ้น ไม่งั้นแถวรวมมีเงินที่มองไม่เห็นว่ามาจากไหน
    await page.locator("[data-hide-empty='baseline']").click(); await page.locator("button", { hasText: "แก้ไข Tender Cost" }).click(); await page.waitForTimeout(150);
    const c2 = page.locator("tr[data-qs-row='511020'] input").first(); await key(page, c2, "5000"); await page.locator("[data-hide-empty='baseline']").click(); await page.waitForTimeout(150);
    ok("พิมพ์ตอนปิดตัวกรองแล้วเปิด: แถว 511020 (ยังไม่บันทึก) ขึ้น", await page.locator("tr[data-qs-row='511020']").count() === 1);
    await countIs(page, "พิมพ์ตอนปิดตัวกรองแล้วเปิด: ป้าย 2 รายการ", rows, 2, /^2 รายการ$/);
  });
  await run("QS แถวไม่หายตอนพิมพ์ (รายเดือน)", "qs", {}, async ({ page, kv, project }) => {
    await page.evaluate(() => { window.__KV["tcs-additions-p1"] = { "2026-10": { $saved: true, "511010": 1000 }, "2026-11": { $saved: true, "511020": 4000, "511017": -2500 } }; });
    await project(); await page.getByText("รายการเพิ่มรายเดือน").click(); await page.locator("[data-month='2026-11']").first().click(); await page.waitForTimeout(250);
    await page.locator("[data-hide-empty='monthly']").click(); await page.waitForTimeout(150);
    const rows = "tr[data-qsm-row]", has = async (c) => await page.locator(`tr[data-qsm-row='${c}']`).count() === 1;
    await countIs(page, "พ.ย. เปิดเฉพาะที่มีค่า: 4 แถว (ราคาเดิม 2 + 4,000 + ติดลบ -2,500)", rows, 4, /^รวม 4 รายการ$/);
    ok("ยอดติดลบ -2,500 ยังขึ้นแถว", await has("511017"));
    const edit = () => page.locator("button", { hasText: /^\s*แก้ไขเดือนนี้/ }).first().click().then(() => page.waitForTimeout(150));
    await edit(); const cell = page.locator("tr[data-qsm-row='511020'] input").first(); await pressTop(page, cell.locator("xpath=ancestor::td[1]")); await page.keyboard.press("Delete"); await page.waitForTimeout(150);
    ok("เลือกช่อง 4,000 แล้วกด Delete: ช่องว่าง แถว 511020 ยังอยู่", await has("511020") && await cell.inputValue() === "", await cell.inputValue()); await countIs(page, "ลบจนว่าง: ป้ายยัง รวม 4 รายการ", rows, 4, /^รวม 4 รายการ$/);
    const neg = page.locator("tr[data-qsm-row='511025'] input").first();
    await page.locator("[data-hide-empty='monthly']").click(); await key(page, neg, "-1000"); await page.locator("[data-hide-empty='monthly']").click(); await page.waitForTimeout(150);
    ok("พิมพ์ -1,000 (ยังไม่บันทึก) แล้วเปิดตัวกรอง: แถว 511025 ขึ้น", await has("511025")); await countIs(page, "ป้าย รวม 5 รายการ", rows, 5, /^รวม 5 รายการ$/);
    await page.locator("button", { hasText: /^\s*บันทึก/ }).first().click(); await page.waitForTimeout(400);
    const nov = (await kv("tcs-additions-p1"))["2026-11"];
    ok("บันทึก: 511020 ว่าง → ซ่อน · 511025 -1,000 ติดลบยังขึ้น", !(await has("511020")) && await has("511025") && !parseFloat(nov["511020"]) && nov["511025"] == -1000, JSON.stringify(nov));
    await countIs(page, "หลังบันทึก: รวม 4 รายการ", rows, 4, /^รวม 4 รายการ$/);
    // ค่าที่พิมพ์ค้างไม่ติดไปเดือนอื่น: พิมพ์ 7,000 ที่ 511030 แล้วเปลี่ยนเดือนแบบไม่บันทึก
    await page.locator("[data-hide-empty='monthly']").click(); await edit(); const c3 = page.locator("tr[data-qsm-row='511030'] input").first(); await key(page, c3, "7000");
    await page.locator("[data-hide-empty='monthly']").click(); await page.waitForTimeout(100); ok("พิมพ์ 7,000 ที่ 511030: แถวขึ้นก่อนเปลี่ยนเดือน", await has("511030"));
    // จับทุกเฟรมระหว่างสลับเดือน: ตอนชิป ต.ค. เป็นเดือนที่เลือก ต้องไม่มีแถว 511030 แม้เฟรมเดียว
    await page.evaluate(() => { window.__leak = 0; const q = (c) => document.querySelector(`tr[data-qsm-row='${c}']`);
      new MutationObserver(() => { if (q("511030") && document.querySelector("[data-month='2026-10'][aria-current]")) window.__leak++; }).observe(document.body, { childList: true, subtree: true }); });
    await page.locator("[data-month='2026-10']").first().click(); await page.waitForTimeout(150); if (await page.locator("[data-ui-ok]").count()) await page.locator("[data-ui-ok]").click(); await page.waitForTimeout(250);
    ok("ต.ค.: ไม่มีแถว 511030 (ค่าค้างไม่ติดมา)", !(await has("511030")));
    ok("ต.ค.: แถว 511030 ไม่โผล่แม้เฟรมเดียวตอนสลับเดือน", await page.evaluate(() => window.__leak) === 0, `${await page.evaluate(() => window.__leak)} ครั้ง`);
    await page.locator("[data-month='2026-11']").first().click(); await page.waitForTimeout(250);
    ok("กลับ พ.ย.: 511030 ไม่ขึ้น และไม่ถูกบันทึก", !(await has("511030")) && !("511030" in ((await kv("tcs-additions-p1"))["2026-11"] || {})), JSON.stringify((await kv("tcs-additions-p1"))["2026-11"]));
  });
  // คลิกขอบบนเซลล์ (1.0.034): เดิมแถบ B / I โผล่ตอนกดเซลล์ ตารางเลื่อนลง 30px ใต้เมาส์ที่กดค้าง → ลากคลุมแถวบน → Delete ลบ -2,500 ของ 511017 ไปด้วย
  await run("QS คลิกขอบบนเซลล์ไม่ลากคลุมแถวบน", "qs", {}, async ({ page, kv, project }) => {
    await page.evaluate(() => { window.__KV["tcs-additions-p1"] = { "2026-11": { $saved: true, "511017": -2500, "511020": 4000 } }; });
    await project(); await page.getByText("รายการเพิ่มรายเดือน").click(); await page.locator("[data-month='2026-11']").first().click(); await page.waitForTimeout(250);
    const picked = async () => +(((await page.locator("span:visible", { hasText: /^(เลือก|Selected) \d+$/ }).first().innerText().catch(() => "")).match(/\d+/) || [0])[0]);
    const top = () => page.evaluate(() => Math.round(document.querySelector("[data-qs-month-table]").getBoundingClientRect().top));
    const val = (c) => page.locator(`tr[data-qsm-row='${c}'] input`).first().inputValue();
    await page.locator("button", { hasText: /^\s*แก้ไขเดือนนี้/ }).first().click(); await page.waitForTimeout(250);
    const idx = await page.locator("tr[data-qsm-row='511020'] input").first().locator("xpath=ancestor::td[1]").evaluate(td => td.cellIndex), td20 = page.locator(`tr[data-qsm-row='511020'] td:nth-child(${idx + 1})`);
    const btns = () => page.evaluate(() => [...document.querySelectorAll("[data-fmt-bar] button, [data-sel-tools] button")].map(b => b.disabled));
    const off = await btns(); ok(`แก้ไข ยังไม่เลือก: ปุ่มที่จองไว้ ${off.length} ปุ่มกดไม่ได้ (Tab ไม่เข้า)`, off.length >= 10 && off.every(Boolean), JSON.stringify(off));
    await td20.scrollIntoViewIfNeeded(); const t0 = await top(); await pressTop(page, td20); const t1 = await top();
    ok("แก้ไข: กดเซลล์แล้วตารางไม่เลื่อน (แถบเครื่องมือจองที่ไว้)", t1 === t0, `${t0} → ${t1}`);
    ok("แก้ไข: กดค้างที่ขอบบน 511020 เลือก 1 ช่อง", await picked() === 1, await picked());
    ok("เลือกแล้ว: ปุ่มกดได้ทุกปุ่ม", (await btns()).every(d => !d), JSON.stringify(await btns()));
    await page.keyboard.press("Delete"); await page.waitForTimeout(150);
    ok("Delete: ล้างแค่ 511020 · 511017 ยัง -2,500", await val("511020") === "" && await val("511017") === "-2,500", `${await val("511020")} / ${await val("511017")}`);
    await page.locator("button", { hasText: /^\s*บันทึก/ }).first().click(); await page.waitForTimeout(400);
    const nov = (await kv("tcs-additions-p1"))["2026-11"];
    ok("บันทึก: 511017 = -2,500 ครบ · 511020 ว่าง", nov["511017"] == -2500 && !parseFloat(nov["511020"]), JSON.stringify(nov));
    // โหมดดู: แถบ B / I ยังโผล่ตอนเลือก (ไม่จองที่) ตารางเลื่อนใต้เมาส์ได้ ต้องกันด้วย "นับลากเฉพาะเมาส์ขยับจริง"
    await page.keyboard.press("Escape"); const td17 = page.locator(`tr[data-qsm-row='511017'] td:nth-child(${idx + 1})`); await td17.scrollIntoViewIfNeeded(); const v0 = await top();
    await pressTop(page, td17); const v1 = await top();
    ok("โหมดดู: กดค้างที่ขอบบน 511017 เลือก 1 ช่อง แม้แถบโผล่ดันตาราง", await picked() === 1, `เลือก ${await picked()} · ตาราง ${v0} → ${v1}`);
    // ลากจริงยังเลือกได้ทั้งช่วง: 511017 → 511020 (เมาส์ขยับจริง)
    await page.keyboard.press("Escape"); const rowsIdx = await page.evaluate(() => { const r = [...document.querySelectorAll("tr[data-qsm-row]")].map(t => t.dataset.qsmRow); return r.indexOf("511020") - r.indexOf("511017") + 1; });
    const p17 = await td17.boundingBox(); await page.mouse.move(p17.x + p17.width / 2, p17.y + 4); await page.mouse.down(); await page.waitForTimeout(120);
    const p20 = await td20.boundingBox(); await page.mouse.move(p20.x + p20.width / 2, p20.y + p20.height / 2, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(120);
    ok(`ลากจาก 511017 ถึง 511020 เลือกครบ ${rowsIdx} ช่อง`, rowsIdx > 1 && await picked() === rowsIdx, `เลือก ${await picked()}`);
    // ระหว่างลาก เมาส์นิ่งแต่หน้าขยับ (เช่นแถบตัดบรรทัด): ช่วงที่เลือกไม่เปลี่ยน · จำจุดล่าสุด ไม่ใช่แค่จุดกด
    await page.keyboard.press("Escape"); const q17 = await td17.boundingBox(); await page.mouse.move(q17.x + q17.width / 2, q17.y + 4); await page.mouse.down(); await page.waitForTimeout(120);
    const q20 = await td20.boundingBox(); await page.mouse.move(q20.x + q20.width / 2, q20.y + 6, { steps: 8 }); await page.waitForTimeout(120); const before = await picked();
    await page.evaluate(() => { const t = document.querySelector("[data-qs-month-table]"), d = document.createElement("div"); d.id = "__shift"; d.style.height = "30px"; t.parentElement.before(d); });
    await page.waitForTimeout(300); await page.mouse.up(); const after = await picked(); await page.evaluate(() => document.getElementById("__shift").remove()); await page.waitForTimeout(120);
    ok("ลากค้างแล้วหน้าขยับใต้เมาส์ที่อยู่นิ่ง: ช่วงที่เลือกไม่เปลี่ยน", before === rowsIdx && after === before, `${before} → ${after}`);
    // จอ 390: แถบ "เลือก N · คัดลอก · ล้าง" ตัดบรรทัดบนจอแคบ ต้องจองที่ไว้ด้วย
    await page.keyboard.press("Escape"); await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(250);
    await page.locator("button", { hasText: /^\s*แก้ไขเดือนนี้/ }).first().click(); await page.waitForTimeout(250);
    await td20.scrollIntoViewIfNeeded(); const m0 = await top(); await pressTop(page, td20); const m1 = await top();
    ok("390px แก้ไข: กดเซลล์แล้วตารางไม่เลื่อน · เลือก 1 ช่อง", m1 === m0 && await picked() === 1, `${m0} → ${m1} · เลือก ${await picked()}`);
  });
  await browser.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log("ERROR", e.stack); process.exit(2); });
