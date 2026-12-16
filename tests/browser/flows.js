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
  await browser.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log("ERROR", e.stack); process.exit(2); });
