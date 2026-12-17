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
  await browser.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log("ERROR", e.stack); process.exit(2); });
