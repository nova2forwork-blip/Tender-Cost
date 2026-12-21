// Tender Cost — ข้อมูลหลัก + สูตรคำนวณทั้งหมด (งบ, 3%, PO, แผนจ่าย, สถานะ) + ภาษา/สี/CSS · ไม่มีหน้าจอ
import { useEffect, useState } from "react";
import { sg, sgOrThrow, ssOrThrow } from "./supabase.js";
import { ROLE_LABELS } from "./auth.js";

// (saveUsers is used internally by auth.js helpers above, not needed directly here)

// ─── Master Data ──────────────────────────────────────────────────────────────
const ACCOUNTS = [
  { code:"511010", name:"Glass Purchases",                        group:"Materials"    },
  { code:"511015", name:"Screw & Fastener Purchases",             group:"Materials"    },
  { code:"511017", name:"Cast in Channel",                        group:"Materials"    },
  { code:"511020", name:"Gaskets Purchases",                      group:"Materials"    },
  { code:"511025", name:"Silicone & Sealant Purchases",           group:"Materials"    },
  { code:"511030", name:"Glazing Material Purchases",             group:"Materials"    },
  { code:"511035", name:"Miscellaneous Purchases",                group:"Materials"    },
  { code:"511037", name:"Hardware Purchases",                     group:"Materials"    },
  { code:"511040", name:"Tools & Consumables Purchases",          group:"Materials"    },
  { code:"511042", name:"Accessories Purchases",                  group:"Materials"    },
  { code:"511045", name:"Aluminium Extrusion Purchases",          group:"Aluminium"    },
  { code:"511050", name:"Aluminium Sheet Purchases",              group:"Aluminium"    },
  { code:"511051", name:"Extra Charge for Extrusion",             group:"Aluminium"    },
  { code:"511052", name:"Dies & Moulds Purchases",                group:"Aluminium"    },
  { code:"511053", name:"Aluminium Grates and Grids Purchases",   group:"Aluminium"    },
  { code:"511055", name:"Steel Purchases",                        group:"Steel"        },
  { code:"511060", name:"Steel Components Purchases",             group:"Steel"        },
  { code:"511062", name:"Iron Purchases",                         group:"Steel"        },
  { code:"511063", name:"Galvanized Purchases",                   group:"Steel"        },
  { code:"511065", name:"Stainless Steel Sheets Purchases",       group:"Steel"        },
  { code:"511070", name:"Composite Panel Purchases",              group:"Materials"    },
  { code:"511075", name:"Mechanical Components Purchases",        group:"Materials"    },
  { code:"511080", name:"Material for Protection Purchases",      group:"Materials"    },
  { code:"511085", name:"Insulation Material Purchases",          group:"Materials"    },
  { code:"511090", name:"Waterproofing Membranes Purchases",      group:"Materials"    },
  { code:"511093", name:"Extra Charge for Paint",                 group:"Finishing"    },
  { code:"511095", name:"PVF2 Expenses",                          group:"Finishing"    },
  { code:"511100", name:"Hot Dipped Galvanized (HDG)",            group:"Finishing"    },
  { code:"511105", name:"Powder Painting Expenses",               group:"Finishing"    },
  { code:"511110", name:"Anodising Expenses",                     group:"Finishing"    },
  { code:"511113", name:"Chromate Expenses",                      group:"Finishing"    },
  { code:"511115", name:"Varnishing Steel Expenses",              group:"Finishing"    },
  { code:"511120", name:"Sundry Chemical Treatments Expenses",    group:"Finishing"    },
  { code:"511125", name:"Packing Materials Expenses",             group:"Logistics"    },
  { code:"511128", name:"Installation Equipments Expenses",       group:"Installation" },
  { code:"511130", name:"Installation Expenses",                  group:"Installation" },
  { code:"511135", name:"Subcontractors",                         group:"Installation" },
  { code:"511140", name:"External Design Costs",                  group:"Design & Eng" },
  { code:"511145", name:"Other Design Costs",                     group:"Design & Eng" },
  { code:"511150", name:"External Engineering Costs",             group:"Design & Eng" },
  { code:"511155", name:"Other Engineering Costs",                group:"Design & Eng" },
  { code:"511160", name:"Health & Safety Costs",                  group:"Site"         },
  { code:"511165", name:"Skip and Rubbish Removal Costs",         group:"Site"         },
  { code:"511166", name:"Local Charge for Shipment",              group:"Logistics"    },
  { code:"511167", name:"Ocean Freight for Shipment",             group:"Logistics"    },
  { code:"511168", name:"U.S. Customs",                           group:"Logistics"    },
  { code:"511169", name:"Destination Charge for Shipment",        group:"Logistics"    },
  { code:"511170", name:"Transport Expenses on Purchases",        group:"Logistics"    },
  { code:"511173", name:"Transport Expenses on Sales",            group:"Logistics"    },
  { code:"511175", name:"Other Expenses on Transport Expenses",   group:"Logistics"    },
  { code:"511178", name:"Other Expenses on Transport Sales",      group:"Logistics"    },
  { code:"511180", name:"Customers Expenses on Projects",         group:"Site"         },
  { code:"511185", name:"PJM Travel and Accommodation Expenses",  group:"Site"         },
  { code:"511205", name:"Custom Duties and Operations",           group:"Logistics"    },
  { code:"511300", name:"Internal Production",                    group:"Production"   },
  { code:"511305", name:"External Production",                    group:"Production"   },
  { code:"511350", name:"Testing Expenses",                       group:"QA/QC"        },
  { code:"511353", name:"Mock Up Expenses",                       group:"QA/QC"        },
  { code:"511355", name:"Cost of NCR",                            group:"QA/QC"        },
  { code:"521005", name:"Minor Factory Equipment Purchases",      group:"Factory"      },
  { code:"521025", name:"Insurance: Shipment",                    group:"Logistics"    },
  { code:"521110", name:"Toll and Parking Expenses",              group:"Site"         },
  { code:"521250", name:"Other General Expenses",                 group:"Other"        },
];

const GROUPS      = [...new Set(ACCOUNTS.map(a => a.group))];
const PO_STATUS   = ["PO Issued","Delivered","Invoiced","Paid"];
// ชื่อสถานะ PO สำหรับแสดงผล (ค่าที่เก็บในข้อมูลยังเป็นภาษาอังกฤษเหมือนเดิม)
const PO_STATUS_TH = { "PO Issued":"ออก PO แล้ว", "Delivered":"ส่งของแล้ว", "Invoiced":"วางบิลแล้ว", "Paid":"จ่ายแล้ว", "All":"ทั้งหมด" };
const poStatusLabel = (s) => t(PO_STATUS_TH[s] || s, s);
const STATUS_CLR  = { Planning:"#94a3b8", Pending:"#94a3b8","PO Issued":"#3b82f6",Delivered:"#f59e0b",Invoiced:"#8b5cf6",Paid:"#10b981" };
const STATUS_BG   = { Planning:"#f1f5f9", Pending:"#f1f5f9","PO Issued":"#eff6ff",Delivered:"#fffbeb",Invoiced:"#f5f3ff",Paid:"#f0fdf4" };
const GRP_COLORS  = ["#3b82f6","#10b981","#f59e0b","#ef4444","#8b5cf6","#06b6d4","#f97316","#ec4899"];

// ── รายการบัญชีแก้ได้ (แอดมิน) ─────────────────────────────────────────────────
//  เก็บใน kv 'tcs-accounts' (ใช้ร่วมทุกโครงการ). applyAccountList จะทับ ACCOUNTS/
//  GROUPS "ในที่" (mutate) เพื่อให้ทุกจุดที่อ่าน ACCOUNTS เห็นค่าล่าสุดหลัง re-render.
function applyAccountList(list) {
  if (!Array.isArray(list) || !list.length) return;
  const clean = list.filter(a => a && a.code).map(a => ({ code: String(a.code).trim(), name: a.name || "", group: a.group || "Other" }));
  if (!clean.length) return;
  ACCOUNTS.splice(0, ACCOUNTS.length, ...clean);
  GROUPS.splice(0, GROUPS.length, ...[...new Set(ACCOUNTS.map(a => a.group))]);
}
// รายการ "งานเพิ่ม" ของโครงการที่เปิดอยู่ (App อัปเดตทุกครั้งที่ render) — ให้ตัวช่วยระดับโมดูล
// เช่น poPayLines / ป๊อปอัพ PO / หน้าติดตาม หาชื่อของรหัสงานเพิ่มได้ ไม่ขึ้น "—"
let _EXTRA_ITEMS = [];
const setExtraRegistry = (items) => { _EXTRA_ITEMS = Array.isArray(items) ? items : []; };
const accountOf = (code) => {
  if (!code) return null;
  const a = ACCOUNTS.find(x => x.code === code);
  if (a) return a;
  const e = _EXTRA_ITEMS.find(x => x.code === code);
  return e ? { code: e.code, name: e.name || "", group: e.group || "Other", isExtra: true } : null;
};
// รหัสสำหรับ "แสดงผล": รายการใหม่ที่ยังไม่ได้ใส่ Acc. Code จะมีรหัสภายใน EX-xxxx → แสดง "—"
// (รหัส EX ที่ไม่อยู่ในรายการแล้วคงรหัสเดิม เพราะเป็นทางเดียวที่ระบุตัวได้)
const codeText = (code) => (/^EX-/.test(String(code || "")) && _EXTRA_ITEMS.some(e => e.code === code)) ? "—" : (code || "");

// ─── เปลี่ยน Acc. Code ของ "รายการใหม่" ภายในโครงการเดียว ────────────────────────
// ตรวจรหัสใหม่ → คืนข้อความผิดพลาด (ภาษาตาม t) หรือ null
const extraCodeError = (to, from, { extra = [], po = [], plans = [] } = {}) => {
  const c = String(to || "").trim();
  if (!c) return t("กรอก Acc. Code", "Enter an Acc. Code");
  if (c === from) return null;
  if (c.length > 20) return t("รหัสยาวเกิน 20 ตัวอักษร", "Code is longer than 20 characters");
  if (/[:$\s]/.test(c) || /^EX-/i.test(c)) return t("รหัสห้ามมีเว้นวรรค : $ และห้ามขึ้นต้นด้วย EX-", "No spaces, : or $, and it can't start with EX-");
  const std = ACCOUNTS.find(a => a.code === c);
  if (std) return t(`รหัส ${c} มีในรายการหลักแล้ว (${std.name}) — ใช้รหัสอื่น หรือถ้าจะรวมงบ ให้ย้ายยอดไปที่แถว ${c} แทน`, `${c} is already a main code (${std.name}) — use another code, or move the amounts to that row instead`);
  const ex = extra.find(e => e.code === c);
  if (ex) return t(`รหัส ${c} ใช้กับ "${ex.name}" อยู่แล้ว`, `${c} is already used by "${ex.name}"`);
  if ([...po, ...plans].some(p => poItems(p).some(it => it.code === c))) return t(`มี PO/แผนที่ใช้รหัส ${c} อยู่แล้ว`, `A PO/plan already uses ${c}`);
  return null;
};
// เปลี่ยนรหัส from → to ในข้อมูลของโครงการ (ไม่แก้ของเดิม คืนชุดใหม่) · คีย์ "code" และ "code:คอลัมน์" · $fmt (สีไฮไลต์)
const renameProjectCode = ({ tenders = {}, additions = {}, extra = [], po = [], plans = [], hidden = [] }, from, to, histEntry = null) => {
  const renKey = (k) => k === from ? to : (k.startsWith(from + ":") ? to + k.slice(from.length) : k);
  const renObj = (o) => {
    if (!o || typeof o !== "object" || Array.isArray(o)) return o;
    const out = {};
    for (const [k, v] of Object.entries(o)) {
      if (k === "$fmt" && v && typeof v === "object") out[k] = Object.fromEntries(Object.entries(v).map(([fk, fv]) => [renKey(fk), fv]));
      else out[k.startsWith("$") ? k : renKey(k)] = v;
    }
    return out;
  };
  const touches = (p) => poItems(p).some(it => it.code === from);
  const renPO = (p) => {
    if (!touches(p)) return p;
    const P = migratePO(p);
    return { ...P, items: P.items.map(it => it.code === from ? { ...it, code: to } : it), ...(histEntry ? { history: [histEntry, ...(P.history || [])].slice(0, 40) } : {}) };
  };
  return {
    tenders: renObj(tenders),
    additions: Object.fromEntries(Object.entries(additions || {}).map(([m, o]) => [m, m.startsWith("$") ? o : renObj(o)])),
    extra: extra.map(e => ({ ...e, ...(e.code === from ? { code: to } : {}), ...(e.parentCode === from ? { parentCode: to } : {}) })),
    po: po.map(renPO), plans: plans.map(renPO),
    hidden: hidden.map(c => c === from ? to : c),
    poCount: po.filter(touches).length, planCount: plans.filter(touches).length,
  };
};
// ย้ายข้อมูลเมื่อเปลี่ยนรหัสบัญชี (ข้ามทุกโครงการ) — renameMap = { oldCode: newCode }
async function migrateAccountCodes(renameMap) {
  const map = Object.fromEntries(Object.entries(renameMap || {}).filter(([o, n]) => o && n && o !== n));
  if (!Object.keys(map).length) return;
  const ren = (code) => map[code] || code;
  const renObjKeys = (obj) => {  // คีย์ที่เป็น "code" หรือ "code:col" ให้เปลี่ยนฐาน (ข้ามคีย์ meta $…)
    if (!obj || typeof obj !== "object") return obj;
    const out = {};
    for (const [k, v] of Object.entries(obj)) {
      if (k.startsWith("$")) { out[k] = v; continue; }
      const ci = k.indexOf(":"); const base = ci >= 0 ? k.slice(0, ci) : k; const nb = map[base];
      out[nb ? (ci >= 0 ? nb + k.slice(ci) : nb) : k] = v;
    }
    return out;
  };
  // ── ทำเป็น 2 เฟส กัน "ย้ายไม่ครบเงียบ ๆ" ──────────────────────────────────
  //  เฟส 1: อ่านทุกคีย์ของทุกโครงการ + สร้าง payload ที่เปลี่ยนรหัสแล้วเก็บไว้ในหน่วยความจำ
  //         ใช้ sgOrThrow — ถ้าอ่านพลาดแม้แต่คีย์เดียวจะ throw ทันที (ยังไม่เขียนอะไรเลย)
  //  เฟส 2: เขียนทุก payload ด้วย ssOrThrow — ถ้าพลาดจะ throw ให้ผู้เรียกรู้และหยุด
  //         ก่อนไปเขียน tcs-accounts ใหม่ (ไม่ปล่อยให้รหัสใหม่โผล่ทั้งที่ข้อมูลยังไม่ย้าย)
  const projects = (await sgOrThrow("tcs-projects")) || [];
  const writes = []; // { key, value }
  for (const proj of projects) {
    const id = proj?.id; if (!id) continue;
    const t = await sgOrThrow(`tcs-tenders-${id}`);   if (t && typeof t === "object") writes.push({ key:`tcs-tenders-${id}`, value: renObjKeys(t) });
    const ad = await sgOrThrow(`tcs-additions-${id}`); if (ad && typeof ad === "object") {
      const nad = {}; for (const [m, mo] of Object.entries(ad)) nad[m] = (m.startsWith("$") || typeof mo !== "object") ? mo : renObjKeys(mo);
      writes.push({ key:`tcs-additions-${id}`, value: nad });
    }
    const po = await sgOrThrow(`tcs-po-${id}`);  if (Array.isArray(po))  writes.push({ key:`tcs-po-${id}`,  value: po.map(p => ({ ...p, items: (p.items || []).map(it => ({ ...it, code: ren(it.code) })) })) });
    const ex = await sgOrThrow(`tcs-extra-${id}`); if (Array.isArray(ex)) writes.push({ key:`tcs-extra-${id}`, value: ex.map(e => ({ ...e, code: ren(e.code), ...(e.parentCode ? { parentCode: ren(e.parentCode) } : {}) })) });
    const hid = await sgOrThrow(`tcs-hidden-${id}`); if (Array.isArray(hid)) writes.push({ key:`tcs-hidden-${id}`, value: hid.map(ren) });
    const inp = await sgOrThrow(`tcs-inplan-${id}`); if (Array.isArray(inp)) writes.push({ key:`tcs-inplan-${id}`, value: inp.map(pl => ({ ...pl, items: (pl.items || []).map(it => ({ ...it, code: ren(it.code) })) })) });
  }
  // เฟส 2: เขียนจริง (อ่านครบทุกอย่างแล้วเท่านั้นถึงเริ่มเขียน)
  for (const w of writes) await ssOrThrow(w.key, w.value);
}

// ─── เวอร์ชัน / บิลด์ ──────────────────────────────────────────────────────────
// APP_VERSION = เลขที่ส่งมอบ (เปลี่ยนทุกครั้งที่ปล่อยไฟล์ชุดใหม่)
// build       = รหัสไฟล์ JS ที่ Vite สร้าง (index-XXXX.js) — ต่างกันทุกครั้งที่ deploy จึงใช้เทียบว่า "ทุกคนเปิดตัวเดียวกันไหม"
// commit      = commit ของ Git จาก Vercel (มีเมื่อเปิด "Automatically expose System Environment Variables")
const APP_VERSION = "1.0.036";   // รูปแบบ 1.0.xxx — เพิ่มทีละ 1 ทุกครั้งที่ส่งไฟล์ชุดใหม่ (ใส่รายการใน APP_CHANGELOG ด้วย)
// ประวัติการอัปเดต (ใหม่สุดอยู่บน) — แสดงในเมนูผู้ใช้ → "ประวัติการอัปเดต"
const APP_CHANGELOG = [
  { v: "1.0.036", date: "2026-12-21", th: ["QS รายเดือน: ลบคอลัมน์สุดท้ายของเดือนแล้ว ค่าในคอลัมน์ที่ลบหายไปจากยอดเหมือนลบคอลัมน์อื่น เหลือเฉพาะยอดในช่อง \"อื่น ๆ\" (เดิมยอดรวมก่อนลบกลับมาเต็มจำนวน แล้วถูกบันทึกเข้างบของทุกฝ่าย) · ลบคอลัมน์หมดแล้วเพิ่มคอลัมน์ใหม่ ยอดเก่าไม่กลับมาและยอด \"อื่น ๆ\" ไม่ถูกนับสองครั้ง · กล่องยืนยันการลบบอกยอดที่จะถูกหัก และเตือนเมื่อเป็นคอลัมน์สุดท้ายหรือคอลัมน์ \"รายการหลัก\"", "QS รายเดือน บันทึกพร้อมกัน 2 เครื่อง: ถ้าอีกเครื่องลบคอลัมน์ของเดือนจนหมดก่อน ยอดเดือนยึดช่องเดียวของเครื่องนั้น ค่าคอลัมน์ที่ไม่มีแล้วไม่ย้อนกลับมาเป็นยอด"],
    en: ["QS Monthly: deleting a month's last column now removes its values like any other column, keeping only the \"Other\" amount (the old total used to come back in full and was saved into every department's budget) · deleting all columns then adding a new one no longer brings the old total back or counts \"Other\" twice · the delete prompt shows the amount being removed and warns for the last column or the \"Main item\" column", "QS Monthly, two devices saving at once: if the other device deleted all of a month's columns first, the month keeps that device's single amount and values of the removed columns no longer come back as a total"] },
  { v: "1.0.035", date: "2026-12-17", th: ["บัญชี \"ตารางรวมเดือน\" บนมือถือ (จอแคบกว่า 768px): ตรึงแค่ Acc. Code — Acc. Name เลื่อนไปกับตัวเลข เลื่อนขวาแล้วเห็น Tender Cost, Stock, Issue PO, Balance PO และเดือนต่าง ๆ ได้ (เดิมตรึง 2 ช่องกินจอ เหลือที่ให้ตัวเลขแค่ขอบ) · แถว TOTAL แยกเป็น 2 ช่องตามคอลัมน์ · จอคอม/แท็บเล็ตเหมือนเดิม"],
    en: ["Accounting \"Monthly matrix\" on phones (narrower than 768px): only Acc. Code stays pinned — Acc. Name scrolls with the figures, so Tender Cost, Stock, Issue PO, Balance PO and the months are readable when you scroll right (the 2 pinned columns used to fill the screen) · the TOTAL row is split to match the columns · desktop/tablet unchanged"] },
  { v: "1.0.034", date: "2026-12-17", th: ["จอ < 1024px ตารางที่ปัดซ้าย-ขวาได้ (บัญชี, QS ราคาเดิม/รายเดือน, จัดซื้อ) มีที่ว่างท้ายตาราง 74px ปัดสุดขวาแล้วคอลัมน์สุดท้ายและยอดรวมไม่ถูกปุ่มลอย ↑ / เครื่องคิดเลขบัง · ตารางที่ไม่ล้นไม่เปลี่ยน", "แท็บติดตาม หัวกลุ่ม \"ตาม Acc. Code\": จอแคบตัวเลข (งบ, ต้องสั่งเพิ่ม/เกินงบ, PO %, Stock %, N PO, ล่าช้า) ลงบรรทัดที่สองครบทุกตัว (เดิมบรรทัดเดียว ตัวเลขขวาถูกตัดหาย) · จอคอมบรรทัดเดียวเท่าเดิม", "QS รายการเพิ่มรายเดือน โหมดแก้ไข: แถบจัดรูปแบบ (B / I / สี) และปุ่ม คัดลอก/ล้างที่เลือก จองที่ไว้ตลอด (จางจนกว่าจะเลือก) ตารางไม่เลื่อนลงตอนกดเซลล์ · การลากคลุมนับเฉพาะเมื่อเมาส์ขยับจริง — เดิมกดที่ขอบบนเซลล์แล้วตารางเลื่อนลง 30px ใต้เมาส์ เลือกแถวบนติดไปด้วย กด Delete แล้วตัวเลขแถวบนหายด้วย"],
    en: ["Screens < 1024px: sideways-scrolling tables (Accounting, QS Baseline/Monthly, Procurement) end with a 74px gap, so the last column and totals are no longer hidden behind the floating ↑ / calculator buttons when scrolled right · tables that fit are unchanged", "Tracking tab, \"by Acc. Code\" group header: on narrow screens every figure (budget, to order/over budget, PO %, Stock %, N PO, late) moves to a second line instead of being cut off on the right · desktop stays on one line", "QS Monthly additions, edit mode: the formatting bar (B / I / colours) and the Copy/Clear selection buttons keep their space at all times (faded until you select), so the table no longer drops when you press a cell · drag-select only grows when the mouse actually moves — pressing near the top of a cell used to push the table down 30px under the pointer, select the row above too, and Delete then wiped that row's figure as well"] },
  { v: "1.0.033", date: "2026-12-17", th: ["QS \"เฉพาะที่มีค่า\" (ราคาเดิม + รายเดือน): ลบตัวเลขจนช่องว่างแล้วแถวไม่หายระหว่างแก้ แถวที่บันทึกไว้หรือที่กำลังพิมพ์มีค่ายังขึ้นจนกดบันทึก (เดิมแถวหายทันทีและเคอร์เซอร์หลุด) · ป้าย \"รวม N รายการ\" นับเฉพาะแถวที่เห็น (เดิมนับรหัสที่ซ่อนด้วย)", "QS รายเดือนบนมือถือ: ป้าย \"รวม N รายการ\" อยู่ในช่อง Acc. Code ที่ตรึงไว้ ปัดตารางไปขวาแล้วยังเห็น", "แถบหัวทุกฝ่าย: ปุ่มไอคอน (กลับ · หน้าโครงการ · สลับแผนก · ผู้ใช้) ขนาด 44px กดด้วยนิ้วง่ายขึ้น · จอแคบ (≤ 760px) ชื่อโครงการลงแถวล่างเต็มความกว้าง (เดิมจอ 320px เหลือ ~71px) · จอ ≤ 1100px ป้าย \"ดูอย่างเดียว · แก้ไขไม่ได้\" ลงแถวล่างพร้อมข้อความเต็ม (เดิมเหลือแค่รูปตา)"],
    en: ["QS \"With value only\" (Baseline + Monthly): clearing a figure no longer drops the row while editing — rows with a saved or typed value stay until you save (the row used to vanish and lose the cursor) · the \"N items\" label counts only the rows shown (it used to include hidden codes)", "QS monthly on phones: the \"Total N items\" label sits in the pinned Acc. Code cell, so it stays visible when you scroll the table right", "Header on every department: icon buttons (Back · Projects · Switch department · User) are 44px for easier tapping · narrow screens (≤ 760px) put the project name on its own full-width row (it was ~71px at 320px) · at ≤ 1100px the \"View only · editing is off\" badge moves to the lower row with full text (it used to be just an eye icon)"] },
  { v: "1.0.032", date: "2026-12-17", th: ["จัดซื้อ ฟอร์มแผนของเข้า: กล่องสรุปงบไม่หัก \"มีใน store\" ของแผนที่กำลังกรอก (ระบบนับ Stock จาก PO เท่านั้น) คงเหลือที่เห็นจึงเท่ากับ Pending PO หลังบันทึก — ฟอร์ม PO ยังหักเหมือนเดิม","ฟอร์ม PO/แผน: \"คงเหลือหลังใบนี้\" และ \"ต้องสั่งสุทธิ\" ปัดสตางค์ — ยอดที่หักกันพอดี (เช่น 1,000.30 − 100.10 − 900.20) ไม่ขึ้น \"เกินงบ ฿0.00\" หรือ \"-0 (เกิน)\" สีแดงอีก เกินจริง 0.01 ยังเตือนสีแดง","ภายใน: สูตรซ้ำ 5 จุดสุดท้ายย้ายเข้าสูตรกลาง (formBalance · netToOrder · codeBalance) ทั้งแอปไม่เหลือสูตรซ้ำ"],
    en: ["Procurement incoming-plan form: the budget summary no longer deducts the plan's own \"In store\" (Stock only counts from POs), so the remaining figure equals Pending PO after saving — the PO form still deducts it","PO/plan form: \"Left after this\" and \"Net to order\" are rounded to cents — amounts that cancel exactly (e.g. 1,000.30 − 100.10 − 900.20) no longer show a red \"Over budget ฿0.00\" or \"-0 (over)\"; a real 0.01 overrun is still red","Internal: the last 5 duplicate formulas moved to the shared core (formBalance · netToOrder · codeBalance) — none left in the app"] },
  { v: "1.0.031", date: "2026-12-16", th: ["จัดซื้อ: การ์ด \"งบคงเหลือ\" หัก Stock ด้วย = Tender Cost − Stock − PO (เท่ากับ Balance Cost รวมทุกรหัส และผลรวม \"ต้องสั่งเพิ่ม\" ของหัวกลุ่ม) ใต้การ์ดแสดงสูตรพร้อมตัวเลข · \"ใช้ไป\" นับ Stock + PO", "ฟอร์ม PO สรุปงบ \"ทั้งโครงการ\": เพิ่มบรรทัด Stock และหัก Stock ก่อนบอกคงเหลือ/เกินงบ เหมือนส่วนรายรหัสด้านล่าง"],
    en: ["Procurement: the \"Budget remaining\" card now deducts Stock = Tender Cost − Stock − PO (same as total Balance Cost and the group headers' \"To order\") and shows the formula with figures underneath · \"used\" counts Stock + PO", "PO form budget summary \"Whole project\": adds a Stock line and deducts Stock before showing left/over budget, like the per-code part below"] },
  { v: "1.0.030", date: "2026-12-16", th: ["QS ตาราง \"รายการเพิ่มรายเดือน\" บนมือถือ (จอแคบกว่า 768px): ตรึงแค่ Acc. Code — Group, Account Name และยอดก่อนหน้าเลื่อนไปกับตัวเลข เลื่อนขวาแล้วเห็นคอลัมน์รายการ, เพิ่มเดือนนี้ และรวมสะสมได้ (เดิม 4 ช่องที่ตรึงบังตัวเลขทุกช่อง) · จอคอมเหมือนเดิม"],
    en: ["QS \"Monthly additions\" table on phones (narrower than 768px): only Acc. Code stays pinned — Group, Account Name and Previous scroll with the figures, so the item columns, Add this month and Total are readable when you scroll right (the 4 pinned columns used to cover every figure) · desktop unchanged"] },
  { v: "1.0.029", date: "2026-12-16", th: ["QS รายการเพิ่มรายเดือน: เดือนที่บันทึกยอดไว้ก่อนแยกคอลัมน์ ยอดเดิมขึ้นในคอลัมน์ล็อก \"อื่น ๆ / รายการย่อย\" (ตัวเลขเดียวกับ Excel) และนับในการ์ด/ท้ายตาราง — เดิมจอขึ้น 0","กดแก้ไขแล้วบันทึกเดือนแบบนี้ ยอดเดิมไม่หายแล้ว (เดิมถูกลบเป็น 0 งบทุกฝ่ายลดลง) รวมถึงตอนเพิ่ม/ลบคอลัมน์ เพิ่มรายการย่อยแรก และตอนอีกเครื่องบันทึกเดือนเดียวกันพร้อมกัน"],
    en: ["QS Monthly additions: in a month saved before it used columns, the earlier amount now shows in a read-only \"Other / sub-items\" column (same figure as Excel) and counts in the cards and table total — it used to show 0","Editing and saving such a month no longer deletes that amount (it used to drop to 0 and lower every department's budget), also when adding/removing a column, adding the first sub-item, or when another device saves the same month at the same time"] },
  { v: "1.0.028", date: "2026-12-16", th: ["จัดซื้อ ตาราง \"รายการของเข้ารายเดือน\" และชีต Excel เดียวกัน: เงินในงวดของรายการที่ยอดสั่งเป็น 0 ไม่หายแล้ว — รหัสขึ้นแถวพร้อมป้ายส้ม \"ยอดสั่ง 0\" ให้ตรวจ PO และนับรวมในแถว TOTAL (เดิมทั้งแถวและยอดหายเงียบ)","ฟอร์ม PO/แผน: ยอดสั่งที่ปัดสตางค์แล้วเป็น 0.00 (เช่น 0.004) บันทึกไม่ได้ เหมือนยอด 0"],
    en: ["Procurement \"Monthly incoming\" table and its Excel sheet: money in the rounds of an item whose order amount is 0 no longer disappears — the code shows as a row with an orange \"Order 0\" tag to check the PO, and counts in the TOTAL row","PO/plan form: an order amount that rounds to 0.00 (e.g. 0.004) can't be saved, same as 0"] },
  { v: "1.0.027", date: "2026-12-16", th: ["ปรับปรุงภายใน: เพิ่มการตรวจคุณภาพโค้ด (คอมเมนต์ที่เป็นโค้ดค้าง, TODO, คำสั่งปิดการตรวจที่ไม่มีเหตุผล) — ไม่มีผลกับตัวเลขหรือหน้าจอ"],
    en: ["Internal: stricter code checks (commented-out code, TODOs, lint switches without a reason) — no change to figures or screens"] },
  { v: "1.0.026", date: "2026-12-16", th: ["จัดซื้อ ตาราง \"รายการของเข้ารายเดือน\": แสดงทุกรหัสที่มีงบ PO Stock หรือแผน (เดิมเฉพาะรหัสที่มีของเข้า) — ชุดรหัสและแถว TOTAL ตรงกับชีต Excel และการ์ดงบด้านบน ยอดต่อรหัสปัดสตางค์จากสูตรกลาง ไม่ขึ้น (0.00)","มือถือ: ตารางของเข้ารายเดือนตรึงแค่ Acc. Code ชื่อบัญชีเลื่อนไปกับตัวเลข · ค้นหาไม่เจอแสดงข้อความแทนตารางว่าง"],
    en: ["Procurement \"Monthly incoming\" table: shows every code with a budget, PO, stock or plan (it used to show only codes with incoming) — codes and the TOTAL row match the Excel sheet and the budget card; per-code figures come from the shared rounded formula, no (0.00)","Mobile: the monthly incoming table pins only Acc. Code; the account name scrolls with the figures · a search with no match shows a message"] },
  { v: "1.0.025", date: "2026-12-15", th: ["QS ปุ่ม \"เฉพาะที่มีค่า\": แท็บราคาเดิมแสดงทุกรหัสที่มีราคาเดิม งานเพิ่ม หรืองบรวม ตรงกับไฟล์ Excel QS — แถวที่เห็นรวมกันเท่าท้ายตาราง (เดิมซ่อนรหัสที่มีแต่งานเพิ่ม ยอดแถวไม่เท่าท้ายตาราง)","QS แท็บรายเดือน ปุ่ม \"เฉพาะที่มีค่า\": ใช้กติกาเดียวกับ Export เดือนนี้ — รหัสที่ยอดสะสมหักกันเหลือ 0 ขึ้นเฉพาะเดือนที่มีการพิมพ์ยอด ไม่มีแถวว่างจากเศษทศนิยม"],
    en: ["QS \"With value only\": the Baseline tab shows every code with a baseline, additions or total budget, matching the QS Excel — visible rows add up to the footer (codes with additions only used to be hidden)","QS Monthly \"With value only\": same rule as Export this month — a code whose running total nets to 0 shows only in months where an amount was typed; no empty rows from rounding residue"] },
  { v: "1.0.024", date: "2026-12-15", th: ["บัญชี: ส่วนต่างท้ายตารางงบรายหมวดและข้อความ \"คงเหลือ / เกินงบ\" บนการ์ดผูกพันแล้ว คิดจากยอดที่ปัดสตางค์แล้ว — งบกับ PO เท่ากันพอดีขึ้น 0.00 สีปกติและ \"คงเหลือ ฿0\" (เดิมเศษทศนิยมทำให้ขึ้น \"-0.00\" สีแดง หรือ \"เกินงบ ฿0\")","บัญชี: กดเรียงตามส่วนต่างใช้ส่วนต่างที่ปัดสตางค์แล้ว ตรงกับตัวเลขที่เห็นในคอลัมน์"],
    en: ["Accounting: the variance total under the code table and the \"left / over by\" line on the Committed card use cent-rounded amounts — when budget equals PO it shows 0.00 in normal colour and \"left ฿0\" (rounding residue used to show a red \"-0.00\" or \"over by ฿0\")","Accounting: sorting by variance uses the cent-rounded variance shown in the column"] },
  { v: "1.0.023", date: "2026-12-15", th: ["Excel QS: รหัสงบติดลบ (งานเพิ่มหักจนติดลบ) ขึ้นเป็นแถวแล้ว — TOTAL บาทกับ USD ในแถวเดียวกันตรงกัน และการ์ด \"งานเพิ่ม\" แสดงยอดจริง (เดิมขึ้น \"-\")","ทุกหน้าและทุกไฟล์ Excel ใช้กติกาเดียวว่ารหัสไหนเป็นแถว: QS = ราคาเดิม/งานเพิ่ม/งบรวม · บัญชี = งบ/PO/Stock/แผน มียอดไม่เป็น 0 หลังปัดสตางค์ — เศษทศนิยมและ PO 0 บาทไม่เป็นแถวว่าง รหัสที่มีแต่แผนเป็นแถว","บัญชี: \"เกินงบ\" เทียบหลังปัดสตางค์ (งบ 1,000.30 · PO 100.10 + 900.20 = OK ไม่ใช่เกินงบ) ทั้งชิปหมวดเกินงบบนจอและสถานะใน Excel","บัญชี: กราฟตามกลุ่มแสดงกลุ่มที่งบติดลบเป็นแท่งติดลบ (เดิมไม่ขึ้น)","บัญชี: ส่วนต่าง / Balance PO / Pending PO ทั้งบนจอและ Excel คิดจากยอดที่ปัดสตางค์แล้ว — ไม่ขึ้น (0.00) หรือ -0.00 จากเศษทศนิยมอีก · จอมือถือกราฟตามกลุ่มเต็มความกว้าง ป้ายไม่ทับกัน"],
    en: ["QS Excel: codes with a negative budget are now rows — baht and USD totals on the same row agree, and the \"Additions\" card shows the real amount (was \"-\")","Every page and Excel file uses one rule for which codes are rows: QS = original price/additions/budget · Accounting = budget/PO/stock/plan, non-zero after rounding to cents — no blank rows from float residue or 0-baht POs; plan-only codes are rows","Accounting: \"over budget\" compares after rounding to cents (budget 1,000.30 · PO 100.10 + 900.20 = OK), on the over-budget chip and in Excel","Accounting: the by-group chart shows groups with a negative budget as a negative bar (was missing)","Accounting: variance / Balance PO / Pending PO on screen and in Excel use amounts rounded to cents — no more (0.00) or -0.00 from float residue · on phones the group chart is full width so labels no longer overlap"] },
  { v: "1.0.022", date: "2026-12-15", th: ["Excel: ช่องเงินทุกช่องเก็บเป็นตัวเลขจริง ช่องที่เป็นศูนย์แสดง \"-\" ด้วยรูปแบบตัวเลข (เดิมชีตตารางรวมเดือนพิมพ์ \"-\" เป็นตัวอักษร เขียนสูตรต่อแล้วขึ้น #VALUE!) · แถว TOTAL ช่องเดือนในชีตของเข้ารายเดือนเป็นตัวเลข", "Excel: เงินบาทแสดงทศนิยม 2 ตำแหน่ง ติดลบใส่วงเล็บแบบเดียวกับหน้าบัญชี เช่น (฿5,000.40) และไม่มี \"-฿0\" จากเศษทศนิยมอีก", "จัดซื้อ: หน้าต่างสรุปรหัส และหัวกลุ่มในรายการ PO / แท็บติดตาม ยอดที่ลงตัวพอดีงบ (เช่น งบ 1,000.30 · Stock 100.10 · PO 900.20) ไม่ขึ้น \"เกินงบ ฿0\" อีก — ทุกจุดใช้ยอดคงเหลือชุดเดียวกัน (สูตรคงเหลือที่เขียนซ้ำนอกศูนย์กลางลดจาก 34 เหลือ 30 จุด)", "ระบบตรวจอัตโนมัติ: ตรวจช่องเงินทุกช่องของ Excel ทุกฝ่าย (QS / จัดซื้อ / บัญชี) ว่าเป็นตัวเลขปัดสตางค์ ไม่เป็น -0 และใช้รูปแบบเงินชุดเดียว — รวมคอลัมน์ USD ด้วย"], en: ["Excel: every money cell is a real number; zero shows \"-\" through the number format (the monthly matrix sheet used to write \"-\" as text, so formulas gave #VALUE!) · the TOTAL row of month columns in the incoming-monthly sheet is now numeric", "Excel: baht shows 2 decimals and negatives in brackets like the accounting screen, e.g. (฿5,000.40); no more \"-฿0\" from rounding residue", "Procurement: the code summary and the group headers in the PO list / tracking tab no longer show \"Over budget ฿0\" when a code is exactly on budget (e.g. budget 1,000.30, stock 100.10, PO 900.20); duplicated balance formulas outside the core went from 34 to 30", "Automated checks: every money cell in every Excel export (QS / procurement / accounting) must be a number rounded to cents, never -0, with the single money format, including the USD columns"] },
  { v: "1.0.021", date: "2026-12-15", th: ["มือถือ/แท็บเล็ต: ปุ่ม \"ดูจัดซื้อ\" / \"กลับหน้าบัญชี\" และป้ายดูอย่างเดียวบนแถบหัวเหลือแค่ไอคอน — ไม่ทับสถานะ sync และปุ่มผู้ใช้ และเห็นชื่อโครงการ (เดิมภาษาอังกฤษชื่อโครงการหายและปุ่มทับกัน)"],
    en: ["Phone/tablet: the \"View procurement\" / \"Back to Accounting\" button and the view-only tag in the header are icon-only — no longer covering the sync status and user button, and the project name shows again"] },
  { v: "1.0.020", date: "2026-12-15", th: ["บัญชี: รหัสที่งบติดลบ (งานเพิ่มหักจนติดลบ) แต่ยังไม่มี PO แสดงในตารางงบรายรหัสและ Excel แล้ว — ยอดงบรวมท้ายตาราง ชีตสรุปงบประมาณ และชีตสรุปตามกลุ่ม ตรงกับการ์ดงบประมาณ"],
    en: ["Accounting: codes with a negative budget (additions below zero) and no PO now appear in the code table and Excel — budget totals match the budget card"] },
  { v: "1.0.019", date: "2026-12-15", th: ["จัดซื้อ: กดที่รหัสเพื่อดู \"สรุปรหัส\" — มีกี่ PO, ยอดและ Stock เป็นกี่ % ของ Tender, คงเหลือเท่าไร", "รายละเอียด PO: งวดที่จ่ายแล้วย่อเป็นแถวเดียว กดดินสอเพื่อแก้", "\"ติดตามของเข้า / จ่ายเงิน\" แยกเป็นแท็บของตัวเอง"],
    en: ["Procurement: tap a code for its summary — number of POs, orders and stock as % of Tender, and what remains", "PO details: paid rounds collapse to one line; tap the pencil to edit", "\"Track incoming / payments\" is now its own tab"] },
  { v: "1.0.018", date: "2026-10-02", th: ["จัดซื้อ: รวมการ์ด Tender Cost เข้ากับการ์ดงบคงเหลือ (เหลือ 3 การ์ด)"],
    en: ["Procurement: Tender Cost card merged into the budget-remaining card (3 cards)"] },
  { v: "1.0.017", date: "2026-10-02", th: ["\"% Take off\" = % ที่จัดซื้อพิมพ์เองในแต่ละ PO รวมกันต่อรหัส (ไม่คำนวณจากยอดเงินแล้ว) — PO เดิมที่ยังไม่ได้พิมพ์ % ให้เข้าไปแก้ PO แล้วกรอก"],
    en: ["\"% Take off\" = the % procurement types on each PO, summed per code (no longer calculated from amounts) — for existing POs, edit them and type the %"] },
  { v: "1.0.016", date: "2026-10-01", th: ["% เดิมของ PO ที่สร้างไปแล้ว = ยอด PO ÷ Take off (สั่งไปกี่ % ของ Take off) แทนการเทียบ Tender — รวมไม่เกิน 100%", "เพดาน 100% ในฟอร์มนับรวม % เดิมด้วย"],
    en: ["Earlier % of existing POs = PO amount ÷ Take off (how much of the take-off is ordered) instead of vs Tender — never over 100%", "The 100% cap in the form now includes the earlier %"] },
  { v: "1.0.015", date: "2026-10-01", th: ["\"% Take off\" = ผลรวม \"% ของยอดสั่ง\" ทุก PO ของรหัสนั้น — PO ที่สร้างไปแล้วใช้ % เดิม (Take off ÷ Tender) · PO ที่สร้างใหม่ใช้ % ที่กรอกเอง", "ฟอร์ม PO: ช่อง \"% ของยอดสั่ง (กรอกเอง)\" — % ที่กรอกรวมทุก PO ไม่เกิน 100% (ไม่นับ % เดิมของ PO เก่า)", "หน้ารายละเอียด PO: แสดง % ของยอดสั่งของแต่ละรายการ และ % ย่อยของแต่ละงวดเมื่อแบ่งหลายงวด"],
    en: ["\"% Take off\" = sum of \"% of order\" over all POs of the code — existing POs use the earlier % (Take off ÷ Tender) · new POs use the typed %", "PO form: \"% of order (manual)\" — typed % across POs max 100% (earlier % of old POs not counted)", "PO detail: shows each line's % of order, and each round's share when split into rounds"] },
  { v: "1.0.014", date: "2026-10-01", th: ["\"% Take off\" ในตารางและ Excel = % ที่กรอกเองในฟอร์ม PO รวมทุก PO ของรหัสนั้น (ไม่เทียบกับ Tender แล้ว · ไม่เกิน 100%)", "ฟอร์ม PO: ช่องชื่อ \"% Take off ที่สั่ง (กรอกเอง)\" · เอาแถบเทียบ Tender ออก"],
    en: ["\"% Take off\" in the table and Excel = the % typed on the PO form, summed over all POs of the code (no longer vs Tender · max 100%)", "PO form: field named \"% Take off ordered (manual)\" · Tender comparison strip removed"] },
  { v: "1.0.013", date: "2026-09-30", th: ["ฟอร์ม PO: ช่อง \"% ของยอดสั่ง\" กลับเป็นกรอกเอง (ไม่คำนวณอัตโนมัติ)", "% ของยอดสั่ง รวมทุก PO ของรหัสเดียวกันต้องไม่เกิน 100% — ใต้ช่องบอกยอดรวม/ที่เหลือ และบันทึกไม่ได้ถ้าเกิน"],
    en: ["PO form: the \"% of order\" field is manual entry again (not auto-calculated)", "% of order across all POs of a code can't exceed 100% — shows total/left under the field and blocks saving when over"] },
  { v: "1.0.012", date: "2026-09-30", th: ["\"% Take off\" กลับมาคำนวณจาก Take off ที่กรอกตอนสร้าง PO ÷ Tender (ตาราง, ฟอร์ม PO, Excel) — ตัวเลขเดิมกลับมาครบ", "ฟอร์ม PO: แถบใต้รายการบอก % Take off ของรหัสนั้นทันทีตอนกรอก"],
    en: ["\"% Take off\" is calculated again from the Take off entered on POs ÷ Tender (table, PO form, Excel) — the earlier figures are back", "PO form: the strip under each line shows the code's % Take off live"] },
  { v: "1.0.011", date: "2026-09-30", th: ["\"% Take off\" ใช้ตัวเลขที่จัดซื้อกรอกในฟอร์ม PO (ช่อง % Take off) — รวมทุกบรรทัดของรหัสนั้น ทั้งในตาราง, ฟอร์ม และ Excel", "การ์ด Tender Cost แสดงเฉพาะยอด Tender (เอาบรรทัด Take off ออก)"],
    en: ["\"% Take off\" now uses the % procurement enters on each PO line (the % Take off field) — summed per code in the table, form and Excel", "Tender Cost card shows the Tender total only (take-off line removed)"] },
  { v: "1.0.010", date: "2026-09-30", th: ["ฟอร์ม PO: ใต้ช่อง Take off บอกทันทีว่า Take off ของรหัสนั้นรวมแล้วกี่ % ของ Tender (รวมที่กำลังกรอก)"],
    en: ["PO form: under Take off, shows live how much of the Tender is taken off for that code (incl. what you are typing)"] },
  { v: "1.0.009", date: "2026-09-30", th: ["จัดซื้อ: เพิ่มการ์ด \"Tender Cost\" บอกยอด Tender รวม และ Take off มาแล้วกี่ % ของ Tender", "ตารางของเข้ารายเดือน + Excel: เพิ่มคอลัมน์ \"% Take off\" (Take off ÷ Tender Cost) ต่อรหัส และรวม"],
    en: ["Procurement: new \"Tender Cost\" card with the total tender and how much is taken off (%)", "Monthly incoming table + Excel: new \"% Take off\" column (Take off ÷ Tender Cost) per code and in total"] },
  { v: "1.0.008", date: "2026-09-30", th: ["ตารางรวมเดือน (บัญชี) และของเข้ารายเดือน (จัดซื้อ): ล็อกหัวตารางและแถว TOTAL ตอนเลื่อนลง ไม่หลุดขึ้นไปแล้ว"],
    en: ["Monthly matrix (Accounting) and monthly incoming (Procurement): header and TOTAL row stay in place while scrolling down"] },
  { v: "1.0.007", date: "2026-09-30", th: ["บัญชีกด \"ดูจัดซื้อ\" เพื่อดูรายการ PO / แผนของเข้า / ติดตาม / รายละเอียด PO และ Export ของจัดซื้อได้ — ดูอย่างเดียว แก้ไขไม่ได้"],
    en: ["Accounting can press \"View procurement\" to see POs, incoming plans, tracking, PO details and the procurement export — view only, no editing"] },
  { v: "1.0.006", date: "2026-09-30", th: ["บัญชี → ตารางรวมเดือน: เรียงคอลัมน์ใหม่ Tender Cost · Stock · Issue PO · Balance PO (= Tender − Stock − Issue PO) ทั้งในแอปและ Excel", "เอาคอลัมน์ซ้ำ (Balance Pending PO / Pending PO / Total PO / Balance Cost) ออก"],
    en: ["Accounting → Monthly matrix: columns now Tender Cost · Stock · Issue PO · Balance PO (= Tender − Stock − Issue PO), in the app and Excel", "Removed duplicate columns (Balance Pending PO / Pending PO / Total PO / Balance Cost)"] },
  { v: "1.0.005", date: "2026-09-28", th: ["เลขเวอร์ชันเป็นตัวเลข (1.0.xxx) แทนรหัส build", "เพิ่มหน้าต่าง \"ประวัติการอัปเดต\" ในเมนูผู้ใช้"],
    en: ["Numeric version (1.0.xxx) instead of the build code", "Added \"Update history\" in the user menu"] },
  { v: "1.0.004", date: "2026-09-28", th: ["แสดงเวอร์ชันในหน้าเข้าสู่ระบบและเมนูผู้ใช้ · แจ้งเตือนเมื่อมีเวอร์ชันใหม่", "Admin → \"เวอร์ชันที่ใช้\" ดูว่าทุกคนเปิดเวอร์ชันเดียวกันไหม", "บัญชี: \"ครบกำหนดเดือนนี้\" ไม่นับของที่ยังไม่เข้า (แยกแสดงไว้)", "ฟอร์ม PO: ถามยืนยันเมื่อยอดสูงกว่าปกติของรหัสนั้นมาก"],
    en: ["Version shown on the login screen and user menu · new-version notice", "Admin → \"Versions in use\" shows whether everyone is on the same version", "Accounting: \"Due this month\" excludes goods not received yet (shown separately)", "PO form: confirm when an amount is far above the usual for that code"] },
  { v: "1.0.003", date: "2026-09-28", th: ["ชิป \"รับบางส่วน\" นับ PO ที่รับของแล้วบางงวดถูกต้อง", "ตารางบัญชีแสดงงบติดลบ", "Excel \"ของเข้ารายเดือน\" ครบทุกรหัส", "รายการใหม่ที่ยังไม่มีรหัสแสดง \"—\" ทุกหน้า"],
    en: ["\"Partly received\" chip counts POs with some goods in", "Accounting table shows negative budgets", "Excel \"Incoming by month\" lists every code", "New items without a code show \"—\" everywhere"] },
  { v: "1.0.002", date: "2026-09-28", th: ["QS ใส่/แก้ Acc. Code ของรายการใหม่ได้", "ตารางรายเดือน: หัวตารางกับคอลัมน์ตรงกัน เต็มความกว้าง"],
    en: ["QS can set/edit the Acc. Code of new items", "Monthly table: header and columns line up, full width"] },
  { v: "1.0.001", date: "2026-09-28", th: ["แผนจ่ายแยก จ่ายแล้ว / รอจ่าย / รอรับของ (ไม่ขึ้นเกินกำหนดเกินจริง)", "จัดซื้อ: ชิป \"ข้อมูลที่ควรตรวจ\" + คำเตือนในฟอร์ม PO", "Excel: ไม่มี 999% · รหัสภายในแสดง \"(เพิ่มเอง)\""],
    en: ["Payment plan splits paid / to pay / waiting for goods", "Procurement: \"to check\" chip + PO form warnings", "Excel: no 999% · internal codes shown as \"(เพิ่มเอง)\""] },
];
const _envOf = () => { try { return (import.meta && import.meta.env) || {}; } catch { return {}; } };
const buildFromScripts = (doc) => {
  try {
    const srcs = [...(doc || document).querySelectorAll('script[type="module"][src], script[src]')].map(s => s.getAttribute("src") || "");
    for (const src of srcs) { const m = src.match(/\/assets\/index[.-]([A-Za-z0-9_-]{6,})\.js/); if (m) return m[1]; }
  } catch { /* ไม่มี document (ทดสอบ) */ }
  return "";
};
// หา build จากข้อความ HTML (ใช้ตอนเช็กว่ามีเวอร์ชันใหม่บนเซิร์ฟเวอร์)
const buildFromHtml = (html) => { const m = String(html || "").match(/\/assets\/index[.-]([A-Za-z0-9_-]{6,})\.js/); return m ? m[1] : ""; };
let _buildCache = null;
const appBuild = () => {
  if (_buildCache) return _buildCache;
  const env = _envOf();
  const commit = String(env.VITE_VERCEL_GIT_COMMIT_SHA || env.VITE_GIT_COMMIT || "").slice(0, 7);
  const build = (typeof window !== "undefined" && window.__APP_BUILD) || (typeof document !== "undefined" ? buildFromScripts(document) : "");   // __APP_BUILD = ใช้ในชุดทดสอบเท่านั้น
  _buildCache = { version: APP_VERSION, build: build || "dev", commit, env: env.VITE_VERCEL_ENV || env.MODE || "" };
  return _buildCache;
};
const appBuildLabel = () => `v${appBuild().version}`;
// รหัส build/commit ไว้ดูละเอียด (tooltip / หน้า Admin)
const appBuildDetail = () => { const b = appBuild(); return `build ${b.build}${b.commit ? ` · commit ${b.commit}` : ""}`; };
const changelogText = () => APP_CHANGELOG.map(c => `v${c.v} · ${fmtDate(c.date)}\n${(_LANG === "en" ? c.en : c.th).map(x => "• " + x).join("\n")}`).join("\n\n");

// ─── Incoming / Payment tracking status ────────────────────────────────────
// A PO's incoming status is derived from its planned/actual dates rather than
// stored directly, so it's always in sync with today's date.
// วันนี้ตาม "ปฏิทินท้องถิ่น" (ไม่ใช้ UTC เพื่อไม่ให้ข้ามวันตอนเช้ามืดในโซน UTC+7)
const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
};

// ─── กันข้อมูลหาย: ธง "มีการแก้ไขที่ยังไม่บันทึก" (โมดูลเดียวทั้งแอป) ───────────────
// หน้าจอที่แก้แบบ draft (QS ราคาเดิม/รายเดือน) จะตั้งค่า .dirty ระหว่างพิมพ์ค้าง
// แล้วปุ่มออกจากหน้า/สลับโครงการ/ล็อกเอาต์/รีเฟรชเบราว์เซอร์ จะถามยืนยันก่อนทิ้ง
const UnsavedGuard = { dirty: false };
// ─── กล่องข้อความในแอป (แทน alert / confirm / prompt ของเบราว์เซอร์) ───────────
// หน้าตาเข้าชุดกับแอป อ่านง่ายบนมือถือ และไม่บล็อกทั้งหน้า · คืน Promise
//   uiAlert(msg)            → รอจนกด "ตกลง"
//   uiConfirm(msg, opts)    → true / false      opts: { title, okLabel, cancelLabel, danger }
//   uiPrompt(msg, opts)     → ข้อความที่พิมพ์ / null   opts: { placeholder, match }
const DialogStore = {
  q: [], subs: new Set(),
  push(d) { this.q = [...this.q, d]; this.subs.forEach(f => f(this.q)); },
  shift() { this.q = this.q.slice(1); this.subs.forEach(f => f(this.q)); },
};
const uiAlert   = (message, opts = {}) => new Promise(res => DialogStore.push({ kind: "alert",   message, ...opts, resolve: () => res() }));
const uiConfirm = (message, opts = {}) => new Promise(res => DialogStore.push({ kind: "confirm", message, ...opts, resolve: res }));
const uiPrompt  = (message, opts = {}) => new Promise(res => DialogStore.push({ kind: "prompt",  message, ...opts, resolve: res }));
// ออกจากหน้าตอนมีค่าที่ยังไม่บันทึก → ถามในแอปก่อน แล้วค่อยทำ fn
const leaveIfDirty = (fn) => {
  if (!UnsavedGuard.dirty) { fn(); return; }
  uiConfirm(t("มีการแก้ไขที่ยังไม่บันทึก — ออกจากหน้านี้โดยไม่บันทึก?","You have unsaved changes — leave without saving?"),
    { okLabel: t("ออกโดยไม่บันทึก","Leave without saving"), cancelLabel: t("อยู่ต่อ","Stay"), danger: true })
    .then(ok => { if (ok) { UnsavedGuard.dirty = false; fn(); } });
};
// "2026-07-02" + 30 -> "2026-08-01" — คำนวณด้วย UTC ล้วนทั้งไปและกลับ กัน bug timezone
// (ของเดิม parse เป็น local แต่อ่านกลับเป็น UTC ทำให้ในไทยคลาดไป 1 วันและตกเดือนผิด)
const addDays = (dateStr, days) => {
  if (!dateStr) return "";
  const [y,m,dd] = String(dateStr).split("-").map(Number);
  if (!y || !m || !dd) return "";
  const d = new Date(Date.UTC(y, m-1, dd));
  d.setUTCDate(d.getUTCDate()+days);
  return d.toISOString().slice(0,10);   // eslint-disable-line tc/no-utc-day -- d สร้างด้วย Date.UTC จึงไม่เลื่อนวัน
};

// ─── Multi-code / multi-batch PO helpers ───────────────────────────────────
// A single PO can now be split across several Account Codes (each with its
// own amount that rolls up into the PO total) and can arrive in several
// delivery batches instead of a single date. Older records saved before this
// existed still carry a single `code`/`amount` and a single
// `incomingPlan`/`actualReceived` — these getters transparently upgrade them
// so both old and new records work everywhere without a one-off migration.
// ─── PO data model + migration ─────────────────────────────────────────────
// New shape: ONE supplier per PO. Each account-code line item carries its own
// `store` (qty already on hand, netted out of the % base) and its own list of
// delivery/payment `rounds`, so one material can arrive in several shipments.
// Payment is automatic — a round counts as paid once its due date (received
// date + credit term) has arrived. migratePO() upgrades every older record
// (multi-supplier, supplier-level rounds, item.supplierId, PO-level
// deliveries, paymentType "credit30") on read, so old + new records work
// everywhere with no destructive one-off migration.
const DEFAULT_CREDIT_DAYS = 30;

const isNewPO = (p) => !!(p && p.supplier && typeof p.supplier === "object" &&
  Array.isArray(p.items) && p.items.length > 0 && Array.isArray(p.items[0].rounds));

const migratePO = (p) => {
  if (!p) return p;
  if (isNewPO(p)) return { creditDays: DEFAULT_CREDIT_DAYS, ...p };
  // --- upgrade a legacy record ---
  const legacySuppliers = (p.suppliers && p.suppliers.length)
    ? p.suppliers
    : [{ name: (typeof p.supplier === "string" ? p.supplier : "") || "", poNumber: p.poNumber || "",
         rounds: (p.deliveries && p.deliveries.length
                   ? p.deliveries
                   : (p.incomingPlan || p.actualReceived ? [{ plan:p.incomingPlan||"", actual:p.actualReceived||"" }] : []))
                 .map(d => ({ amount:"", plan:d.plan||"", actual:d.actual||"" })) }];
  const first = legacySuppliers[0] || { name:"", poNumber:"", rounds:[] };
  const supplier = { name: first.name || (typeof p.supplier === "string" ? p.supplier : "") || "", poNumber: first.poNumber || p.poNumber || "" };
  const paymentType = p.paymentType === "credit30" ? "credit" : (p.paymentType || "");
  const creditDays  = p.creditDays || (p.paymentType === "credit30" ? 30 : DEFAULT_CREDIT_DAYS);
  const legacyRounds = legacySuppliers.flatMap(s => s.rounds || []);
  // Treat old data as fully received if it was ever marked delivered/paid or
  // carried an actual date, so received totals don't suddenly read as zero.
  const wasReceived = p.status === "Delivered" || p.status === "Paid" || legacyRounds.some(r => r.actual);
  const recvDate = legacyRounds.map(r=>r.actual).filter(Boolean).sort()[0] || p.date || "";
  const planDate = legacyRounds.map(r=>r.plan).filter(Boolean).sort()[0] || p.incomingPlan || "";
  const legacyItems = (p.items && p.items.length) ? p.items : [{ id:"legacy", code:p.code||"", amount:p.amount||"" }];
  const items = legacyItems.map(it => ({
    id: it.id && it.id !== "legacy" ? it.id : uid(),
    code: it.code || "", store: it.store || "", amount: it.amount || "",
    rounds: [{
      id: uid(), planDate, planAmount: it.amount || "",
      actualAmount: wasReceived ? (it.amount || "") : "",
      actualDate:  wasReceived ? recvDate : "",
    }],
  }));
  return { ...p, supplier, paymentType, creditDays, items };
};

// ปัดเป็นสตางค์ (2 ตำแหน่ง) — ตัวเดียวทั้งระบบ · ผลเป็น 0 ให้เป็น 0 ธรรมดาเสมอ (Math.round(-0.3) ได้ -0 → Excel แสดง "(0.00)" หรือ "-฿0")
const roundCents = (v) => { const x = Math.round((parseFloat(v) || 0) * 100) / 100; return x === 0 ? 0 : x; };
// ─── แถวไหนขึ้นตาราง/ชีต: กติกาเดียวทุกหน้า (ผู้ใช้ตัดสิน 2026-12-15) ─────────────
// นับเฉพาะยอดที่ไม่เป็น 0 หลังปัดสตางค์ทุกตัว — เศษ 0.10 + 0.20 − 0.30 ไม่นับ · PO ยอด 0 บาทไม่นับ · งบติดลบนับ
const hasCents = (...vals) => vals.some(v => roundCents(v) !== 0);
// QS ดูฝั่งงบอย่างเดียว: ราคาเดิม · งานเพิ่มเดือนใดเดือนหนึ่ง · งบรวม (รหัสที่มีแต่ PO ไม่ขึ้นในไฟล์ QS)
const qsRowShown = ({ baseline = 0, monthAdds = [], budget = 0 } = {}) => hasCents(baseline, budget, ...monthAdds);
// QS รายเดือน (จอแท็บรายเดือน + Excel "Export เดือนนี้" ใช้ตัวเดียวกัน): ราคาเดิม · รวมสะสมถึงเดือนนี้ · ยอดที่พิมพ์ในเดือนนี้
// (ยอดรวมของรหัส + ค่ารายคอลัมน์) — รหัสที่ยอดสะสมหักกันเหลือ 0 ยังขึ้นในเดือนที่มีคนพิมพ์ยอด แต่ไม่ขึ้นในเดือนที่ไม่มีอะไรเลย
const qsMonthRowShown = ({ baseline = 0, cumulative = 0, monthValues = [] } = {}) => hasCents(baseline, cumulative, ...monthValues);
// บัญชี: งบ · Issue PO · Stock · แผน — ส่งผลของ codeBalance() หรือยอดรวมทั้งกลุ่มเข้ามาได้เลย
const acctRowShown = ({ budget = 0, committed = 0, stock = 0, planned = 0 } = {}) => hasCents(budget, committed, stock, planned);
// เกินงบ = มีงบ (> 0) และ PO เกินงบ เทียบหลังปัดสตางค์ (100.10 + 900.20 ใน JS = 1,000.3000000000001 ไม่ใช่เกินงบ 1,000.30)
const isOverBudget = (budget, committed) => { const b = roundCents(budget), c = roundCents(committed); return b > 0 && c > b; };
// ส่วนต่าง (บัญชี) ของยอดรวม = Tender Cost − Issue PO ปัดสตางค์ — ท้ายตารางงบรายหมวดและการ์ด "ผูกพันแล้ว" ใช้ตัวนี้
// (งบ 1,000.30 + 500 + 200 กับ PO 1,000 + 500.10 + 200.20 ใน JS ได้ −0.0000000000000568 → ไม่ปัดจะขึ้น "-0.00" สีแดง / "เกินงบ ฿0")
const budgetVariance = (budget, committed) => roundCents(roundCents(budget) - roundCents(committed));
// งบคงเหลือทั้งโครงการ (การ์ดจัดซื้อ + ฟอร์ม PO "ทั้งโครงการ") = Tender Cost − Stock − Issue PO เจ้าของเลือก 2026-12-16 ให้ตรงกับ Balance Cost
// บัญชียังใช้ budgetVariance (ไม่หัก Stock) · ตัวอย่าง 1,030,000 − 50,000 − 600,000 = 380,000 · formLines = บรรทัดในฟอร์มที่ยังไม่บันทึก
const projectBalance = (budget, poEntries = [], formLines = []) => {
  const lines = [...(poEntries || []).flatMap(poItems), ...(formLines || [])], sumOf = (f) => lines.reduce((s, it) => s + (parseFloat(it[f]) || 0), 0);
  const b = parseFloat(budget) || 0, stock = sumOf("store"), committed = sumOf("amount");
  return { budget: roundCents(b), stock: roundCents(stock), committed: roundCents(committed), balance: roundCents(b - stock - committed) };
};
const poItems = (p) => migratePO(p).items;
const poTotal = (p) => poItems(p).reduce((s,it) => s + (parseFloat(it.amount)||0), 0);
// "% Take off" = % ที่จัดซื้อพิมพ์เองในแต่ละบรรทัด PO/แผน (ช่อง "% ของยอดสั่ง (กรอกเอง)" → it.pct)
// รวมทุกบรรทัดของรหัสเดียวกัน = รหัสนั้นเทคมาแล้วกี่ % · ไม่คำนวณจากยอดเงินใด ๆ · ยังไม่มีใครพิมพ์ = null ("-")
const hasTypedPct = (it) => it && it.pct != null && String(it.pct).trim() !== "" && !isNaN(parseFloat(it.pct));
const linePct = (it) => hasTypedPct(it) ? parseFloat(it.pct) : null;
const takeoffPctOf = (entries, code) => {
  let any = false, sum = 0;
  (entries || []).forEach(p => poItems(p).forEach(it => { if (it.code !== code) return; const v = linePct(it); if (v != null) { any = true; sum += v; } }));
  return any ? sum : null;
};
const poAmountForCode = (p, code) => poItems(p).filter(it => it.code===code).reduce((s,it) => s + (parseFloat(it.amount)||0), 0);

// ─── Supplier helpers (now exactly one supplier per PO) ─────────────────────
const poSupplier      = (p) => migratePO(p).supplier || { name:"", poNumber:"" };
const poSupplierName   = (p) => poSupplier(p).name || "—";
const poSupplierText   = (p) => poSupplier(p).name || "";
const poSupplierLabel  = (p) => poSupplier(p).name || "—";
const poNumbersLabel   = (p) => poSupplier(p).poNumber || "—";
const itemSupplierName = (p) => poSupplierName(p);
// Back-compat: some views still map over a suppliers[] array. There's now
// always exactly one supplier, so return it as a single-element list.
const poSuppliers = (p) => { const s = poSupplier(p); return [{ id:"main", name:s.name, poNumber:s.poNumber, rounds:[] }]; };

// Every round across every item, tagged with its item code. `plan`/`actual`/
// `amount` aliases are kept so older readers (tracking tab, exports) still work.
const poRounds = (p) => migratePO(p).items.flatMap(it =>
  (it.rounds && it.rounds.length ? it.rounds : []).map(r => ({
    ...r,
    plan: r.planDate, actual: r.actualDate, amount: r.planAmount,
    itemId: it.id, code: it.code,
  })));
const poDeliveries = poRounds;

// ─── Auto-pay: a round is paid once its due date has arrived ────────────────
// Cash pays on the received date; credit adds the PO's credit term (in days).
const roundPayDate  = (p, r) => {
  const P = migratePO(p);
  if (!r.actualDate) return "";
  if (P.paymentType === "cash") return r.actualDate;
  const d = parseInt(P.creditDays,10);
  return addDays(r.actualDate, isNaN(d) ? DEFAULT_CREDIT_DAYS : d);
};
// Received once the actual date has really arrived (a future date typed ahead
// of time doesn't count yet) and a quantity was recorded.
const roundReceived = (r) => !!r.actualDate && r.actualDate <= todayStr() && (parseFloat(r.actualAmount)||0) > 0;
// ตั้งสถานะ PO เป็น "Paid" เอง = ถือว่าจ่ายครบทุกงวดทันที (ไม่ต้องรอวันครบกำหนดเครดิต)
const roundPaid     = (p, r) => { if (migratePO(p).status === "Paid") return true; const d = roundPayDate(p,r); return !!d && d <= todayStr(); };
const itemOrdered   = (it) => parseFloat(it.amount)||0;
const itemReceived  = (it) => (it.rounds||[]).filter(roundReceived).reduce((s,r)=>s+(parseFloat(r.actualAmount)||0),0);
const itemEntered   = (it) => (it.rounds||[]).reduce((s,r)=>s+(parseFloat(r.actualAmount)||0),0);
// ปัดเป็นสตางค์ (2 ตำแหน่ง) กันเศษย่อยกว่าสตางค์ทำให้ "เหลือรับ 0.00" แต่ระบบยังคิดว่าไม่ครบ
const itemRemaining = (it) => Math.max(roundCents(itemOrdered(it) - itemEntered(it)), 0);

// ─── Edit history / audit log ──────────────────────────────────────────────
// Every PO keeps a short log of who changed what and when, so procurement
// can update a status in one click and everyone can still see the trail
// later (e.g. "ใครเปลี่ยนเป็น Delivered เมื่อไหร่"). Capped at 40 entries per
// PO so it never grows unbounded.
const HISTORY_ICON = { created:"🆕", status:"🔄", edited:"✏️" };
const historyEntry = (session, action, message) => ({
  id: uid(), at: new Date().toISOString(),
  user: session?.name || "—", role: session?.role ? (ROLE_LABELS[session.role] || session.role) : "",
  action, message,
});
const poHistory     = (p) => (p.history && p.history.length) ? p.history.slice().sort((a,b)=>(b.at||"").localeCompare(a.at||"")) : [];
const poLastUpdate  = (p) => poHistory(p)[0] || null;
const withHistory   = (po, entry) => ({ ...po, history: [entry, ...(po.history||[])].slice(0,40) });

// "2026-07-31T09:12:00Z" -> "2 วันที่แล้ว" — short, glanceable, always in Thai.
const relativeTime = (iso) => {
  if (!iso) return "";
  const diffMs = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diffMs/60000);
  if (min < 1)  return t("เมื่อสักครู่","just now");
  if (min < 60) return `${min} ${t("นาทีที่แล้ว","min ago")}`;
  const hr = Math.floor(min/60);
  if (hr < 24)  return `${hr} ${t("ชม.ที่แล้ว","hr ago")}`;
  const day = Math.floor(hr/24);
  if (day < 30) return `${day} ${t("วันที่แล้ว","days ago")}`;
  return new Date(iso).toLocaleDateString(_LANG==="en"?"en-US":"th-TH",{day:"numeric",month:"short",year:"2-digit"});
};
const uiLocale = () => (_LANG === "en" ? "en-US" : "th-TH");   // วันที่/เวลาบนหน้าจอให้ตามภาษาที่เลือก
const formatDateTime = (iso) => iso ? new Date(iso).toLocaleString(uiLocale(),{day:"numeric",month:"short",year:"2-digit",hour:"2-digit",minute:"2-digit"}) : "—";

// ─── Actual received / paid dates ──────────────────────────────────────────
// Every round already carries its own "received" date; a PO's overall
// received date(s) are just the distinct actual dates across every round.
const poReceivedDates = (p) => [...new Set(poRounds(p).filter(roundReceived).map(r=>r.actualDate).filter(Boolean))].sort();
// Paid date = วันจ่ายที่กำหนดเอง (ถ้าตั้งสถานะ Paid เอง) มิฉะนั้นใช้วันครบกำหนดอัตโนมัติ
const poPaidDate = (p) => {
  const P = migratePO(p);
  if (P.status === "Paid" && P.paidDate) return P.paidDate;
  const paid = poRounds(P).filter(r=>roundPaid(P,r)).map(r=>roundPayDate(P,r)).filter(Boolean).sort();
  return paid.length ? paid[paid.length-1] : null;
};
// วันครบกำหนดจ่าย "แบบพยากรณ์" ของงวด — ใช้วันรับจริงถ้ามี ไม่มีก็ใช้วันแผน (+เทอมเครดิต)
// ต่างจาก roundPayDate (ที่ใช้วันจริงเท่านั้น เพื่อคุมตรรกะ "จ่ายแล้ว") — อันนี้ใช้ "แสดงผล"
// เท่านั้น (หน้าติดตาม/Export) ให้ตรงกับหน้าแผนจ่ายเงินที่คิดจากวันแผนด้วย
const roundDueForecast = (p, r) => {
  const P = migratePO(p);
  const incoming = r.actualDate || r.planDate;
  if (!incoming) return "";
  if (P.paymentType === "cash") return incoming;
  const d = parseInt(P.creditDays,10);
  return addDays(incoming, isNaN(d) ? DEFAULT_CREDIT_DAYS : d);
};
// Earliest upcoming/known payment due date across all rounds (for list/export display).
// Falls back to the plan date so a PO that only has a plan (no actual receipt yet)
// still shows its forecast due date, matching the Payment-plan page.
const poNextDueDate = (p) => {
  const due = poRounds(p).map(r=>roundDueForecast(p,r)).filter(Boolean).sort();
  return due.length ? due[0] : "";
};
// วันที่แบบอ่านง่ายตามภาษา: "18 ก.ย. 69" / "18 Sep 26" — ใช้แทน 2026-09-18 ในตาราง/ป๊อปอัพ
// (สร้างจากเวลาท้องถิ่น กันวันเลื่อน; ค่าที่ไม่ใช่วันที่คืนตามเดิม)
const fmtDate = (iso) => {
  if (!iso) return "";
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return String(iso);
  // เว้นวรรคแบบไม่ตัดบรรทัด — วันที่ไม่แตกเป็นหลายบรรทัดในคอลัมน์แคบ (มือถือ)
  return new Date(y, m - 1, d).toLocaleDateString(_LANG === "en" ? "en-GB" : "th-TH", { day: "numeric", month: "short", year: "2-digit" }).replace(/ /g, "\u00A0");
};
// ช่อง "วันจ่าย": จ่ายแล้ว = วันที่จ่าย (เขียว) · ยังไม่จ่าย = "ครบ <วันครบกำหนด>" (เดิมโชว์ "—" ทั้งที่รู้วันครบกำหนดแล้ว)
function PayDateText({ po }) {
  const paid = poPaidDate(po);
  if (paid) return <span style={{ color: T.green, fontWeight: 600 }}>{fmtDate(paid)}</span>;
  const due = poNextDueDate(po);
  if (!due) return <span style={{ color: T.textMuted }}>—</span>;
  return <span style={{ color: T.textSecondary }} title={t("วันครบกำหนดจ่าย (ยังไม่จ่าย)", "Payment due date (not paid yet)")}>{t("ครบ", "due")} {fmtDate(due)}</span>;
}

// ─── แผนจ่ายเงิน (Payment forecast lines) ───────────────────────────────────
// คืน "งวดจ่าย" ของ PO หนึ่งใบ สำหรับหน้าแผนจ่าย/Export. ปกติแตกตามงวดส่งของ
// (แต่ละงวดมียอด planAmount/actualAmount ของตัวเอง ซึ่งควรรวมกัน = ยอด item)
// แต่ถ้ายอดรวมของงวดไม่ตรงกับยอด item (เช่นมีงวดซ้ำยอดเต็ม) จะยุบเหลือ "หนึ่ง
// บรรทัดต่อ item" โดยยึดยอด item.amount เป็นหลัก เพื่อกันการนับซ้ำ. วันครบกำหนด
// จ่าย = วันรับของ (จริงถ้ามี ไม่มีใช้วันแผน) + เทอมเครดิต; เงินสดจ่ายวันรับของ.
const poPayLines = (p) => {
  const P = migratePO(p);
  // ตั้งสถานะ "Paid" เอง (มีหน้าต่างให้กรอกวันจ่าย) = จ่ายครบทั้งใบแล้ว แม้ของยังไม่เข้า (เช่นจ่ายล่วงหน้า)
  // → แผนจ่ายต้องไม่ขอให้จ่ายซ้ำ (เดิมยังโผล่ในรายการ "ต้องจ่าย" และยอด "ครบกำหนดเดือนนี้")
  const manualPaid = P.status === "Paid";
  const isCash = P.paymentType === "cash";
  const _cd = parseInt(P.creditDays,10);
  const term = isCash ? 0 : (isNaN(_cd) ? DEFAULT_CREDIT_DAYS : _cd); // นับ 0 วันเป็น 0 จริง (ให้ตรงกับ roundPayDate) — เฉพาะค่าว่าง/NaN ถึงใช้ค่าเริ่มต้น
  const method = isCash ? "เงินสด" : `เครดิต ${term} วัน`;
  const dueOf = (incoming) => incoming ? (isCash ? incoming : addDays(incoming, term)) : "";
  const roundAmt = (r) => (parseFloat(r.actualAmount)||0) || (parseFloat(r.planAmount)||0);
  const out = [];
  poItems(P).forEach((it, itemIdx) => {
    const itemAmt = parseFloat(it.amount)||0;
    const rounds  = it.rounds || [];
    const roundSum = rounds.reduce((s,r)=>s+roundAmt(r), 0);
    // งวดกระทบยอดตรงกับ item → เชื่อถือได้ ให้แตกเป็นรายงวดจริง
    const reconciled = rounds.length>0 && itemAmt>0 && Math.abs(roundSum - itemAmt) <= 0.5;
    if (reconciled) {
      rounds.forEach(r => {
        const amount = roundAmt(r);
        if (amount <= 0) return;
        const incoming = r.actualDate || r.planDate || "";
        // "จ่ายแล้ว" ต้อง (1) รับของจริงแล้ว และ (2) ถึงวันครบกำหนดจ่าย — ถ้ามีแต่
        // วันรับของแต่ยังไม่กรอกจำนวนที่รับจริง ถือว่ายังไม่รับ = ยังไม่จ่าย
        const received = roundReceived(r);
        const paid = manualPaid || (received && roundPaid(P, r));
        out.push({ itemIdx, code: it.code||"", incoming, incomingType: r.actualDate?"จริง":(r.planDate?"แผน":""),
          payDate: dueOf(incoming), amount, received, paid, paidAmount: paid ? amount : 0 });
      });
    } else if (itemAmt > 0 && manualPaid) {
      // ตั้ง Paid เอง = จ่ายครบทั้งรายการ → แถวเดียว
      const actualDates = rounds.map(r=>r.actualDate).filter(Boolean).sort();
      const planDates   = rounds.map(r=>r.planDate).filter(Boolean).sort();
      const incoming = actualDates[0] || planDates[0] || "";
      out.push({ itemIdx, code: it.code||"", incoming, incomingType: actualDates.length?"จริง":(planDates.length?"แผน":""),
        payDate: dueOf(incoming), amount: itemAmt, received: rounds.some(roundReceived), paid: true, paidAmount: itemAmt });
    } else if (itemAmt > 0) {
      // ยอดงวดรวมไม่ตรงกับยอดรายการ (ส่วนใหญ่เพราะยอดรับของยังไม่ครบ หรือมีงวดซ้ำยอดเต็ม)
      // (1) งวดที่ "รับของแล้ว" → แถวละงวด ตามวันรับจริง (จ่ายแล้ว / รอจ่าย) รวมกันไม่เกินยอดรายการ (กันนับซ้ำ)
      // (2) ส่วนที่ยังไม่ได้รับของ → แถว "รอรับของ" แยก ไม่นับเป็นเกินกำหนดจ่าย
      // (เดิมยุบทั้งก้อนเป็นแถวเดียวตามวันรับครั้งแรก → ของที่ยังไม่มาขึ้น "เกินกำหนดจ่าย" เต็มยอด)
      let left = itemAmt;
      const recv = rounds.filter(roundReceived).sort((a,b)=>a.actualDate.localeCompare(b.actualDate));
      recv.forEach(r => {
        const amount = roundCents(Math.min(parseFloat(r.actualAmount)||0, left));
        if (amount <= 0.005) return;
        left -= amount;
        const paid = roundPaid(P, r);
        out.push({ itemIdx, code: it.code||"", incoming: r.actualDate, incomingType: "จริง",
          payDate: dueOf(r.actualDate), amount, received: true, paid, paidAmount: paid ? amount : 0 });
      });
      left = roundCents(left);
      if (left > 0.005) {
        const next = rounds.filter(r=>!roundReceived(r)).map(r=>r.actualDate||r.planDate).filter(Boolean).sort();
        const incoming = next[0] || "";
        out.push({ itemIdx, code: it.code||"", incoming, incomingType: incoming ? "แผน" : "",
          payDate: dueOf(incoming), amount: left, received: false, paid: false, paidAmount: 0,
          short: recv.length > 0 });   // short = รับของมาแล้วบางส่วน แต่ยอดรับรวมยังไม่ถึงยอดรายการ
      }
    }
  });
  const today = todayStr();
  return out.map(l => ({
    ...l, isCash, method, term,
    supplier: poSupplierName(P), poNo: poNumbersLabel(P),
    accName: accountOf(l.code)?.name || "",
    month: l.payDate ? l.payDate.slice(0,7) : "",
    // "เกินกำหนดจ่าย" เฉพาะของที่รับแล้วแต่ยังไม่จ่ายและเลยกำหนด; ของที่ยังไม่รับ = "รอจ่าย"
    status: l.paid ? "paid" : (l.received && l.payDate && l.payDate < today ? "late" : "pending"),
  }));
};

// ยอด "จ่ายแล้ว" ของ PO — ใช้ตัวเดียวกันทุกที่ (การ์ดจัดซื้อ/บัญชี · แผนจ่าย · Excel · ป๊อปอัพ PO)
// = ผลรวม paidAmount ของแผนจ่าย: ไม่เกินยอดสั่งของแต่ละรายการ และสถานะ Paid เอง = จ่ายครบ
// (เดิมการ์ดรวม actualAmount ของทุกงวดที่ถึงกำหนด → งวดซ้ำ/กรอกเกินทำให้ "ชำระแล้ว" เกินยอด PO
//  และ PO ที่ตั้ง Paid เองแต่ยังไม่กรอกของเข้า นับเป็น 0 ขณะที่ป้ายบอกว่าจ่ายแล้ว)
const poPaidAmount = (p) => poPayLines(p).reduce((s, l) => s + (l.paidAmount || 0), 0);
// ต่อรายการ (ตามลำดับใน PO — PO แบบเก่าได้ id ใหม่ทุกครั้งที่อ่าน จึงอ้างด้วยลำดับ)
const itemPaidAmount = (p, idx) => poPayLines(p).filter(l => l.itemIdx === idx).reduce((s, l) => s + (l.paidAmount || 0), 0);

// ยอด "วางบิลแล้ว" ของ PO — ทีมไม่ได้เปลี่ยนสถานะเป็น "วางบิลแล้ว" ทีละใบ (จ่ายเงินคิดอัตโนมัติจากวันของเข้า)
// จึงนับจาก "ของที่รับแล้ว" (ถึงรอบวางบิล) ไม่เกินยอดสั่งของแต่ละรายการ · ถ้าตั้งสถานะ วางบิลแล้ว/จ่ายแล้ว เอง = ทั้งใบ
// และไม่น้อยกว่ายอดที่จ่ายแล้ว (จ่ายแล้วย่อมวางบิลแล้ว) — เดิมนับเฉพาะสถานะ จึงขึ้น 0 ทั้งที่จ่ายไปแล้วหลายสิบล้าน
const poBilledAmount = (p) => {
  const P = migratePO(p);
  if (P.status === "Invoiced" || P.status === "Paid") return poTotal(P);
  const recv = poItems(P).reduce((s, it) => s + Math.min(itemReceived(it), itemOrdered(it)), 0);
  return Math.max(recv, poPaidAmount(P));
};

// ขั้นของ PO ที่ "ระบบคิดเอง" จากวันของเข้า/วันจ่าย (ไม่ต้องให้คนเปลี่ยนสถานะทีละใบ) — ใช้กับชิปกรองในหน้ารายการ PO
//   waiting = ยังไม่ได้รับของ (รวมที่ล่าช้า) · partial = รับบางส่วน · received = รับครบ รอจ่าย · paid = จ่ายแล้ว
const PO_STAGES = ["waiting","partial","received","paid"];
const poStage = (p) => {
  if (paymentStatus(p) === "paid") return "paid";
  const inc = incomingStatus(p);
  if (inc === "received") return "received";
  // รับของมาแล้วบางส่วน = "รับบางส่วน" เสมอ แม้งวดที่เหลือจะล่าช้า (เดิมสถานะ "ล่าช้า" มาก่อน → ไปอยู่ "รอของเข้า"
  // ทั้งที่รับของแล้ว ตัวเลขชิปจึงไม่ตรงความหมาย) — ความล่าช้ายังนับในชิป "ของเข้าล่าช้า" ตามเดิม
  return poRounds(p).some(roundReceived) ? "partial" : "waiting";
};
const poStageLabel = (k) => ({
  All: t("ทั้งหมด","All"), waiting: t("รอของเข้า","Awaiting goods"), partial: t("รับบางส่วน","Partly received"),
  received: t("รับครบ · รอจ่าย","Received · to pay"), paid: t("จ่ายแล้ว","Paid"),
}[k] || k);

// ─── Lock completed POs ─────────────────────────────────────────────────────
// Once a PO has been fully received AND fully paid, its numbers are final —
// only an admin can still edit or delete it, so the paper trail for a closed
// PO can't quietly change after the fact.
const isPOLocked = (p) => incomingStatus(p)==="received" && paymentStatus(p)==="paid";

// ─── ตรวจข้อมูล PO ที่น่าสงสัย (เตือนเท่านั้น ไม่บังคับ) ───────────────────────
// มาจากการตรวจข้อมูลจริง (28 ก.ย. 2569): PO เลขซ้ำ · ยอดเดียวกันลง 2 รหัส · ปีผิด (2025 แทน 2026) ·
// วันเปิด PO ไม่ตรงเดือนในเลข PO · ยอดรับของไม่ครบแต่ไม่มีงวดรอ · ทศนิยมเกิน 2 ตำแหน่ง · ชื่อ Supplier สะกดหลายแบบ
const normPoNo = (s) => String(s || "").trim().toLowerCase().replace(/[\s.,;:]+$/, "");
// วรรณยุกต์/สระลอยที่ไม่มีพยัญชนะไทยนำหน้า (เช่น "๋Jame") = พิมพ์ติดมา → ตัดทิ้งตอนเทียบ
const THAI_ORPHAN_MARKS = /(^|[^\u0E01-\u0E4E])[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]+/g;
const normSupplier = (s) => String(s || "").normalize("NFKC").replace(THAI_ORPHAN_MARKS, "$1").toLowerCase()
  .replace(/\b(co|ltd|limited|company|inc|corp|plc)\b\.?/g, "").replace(/บริษัท|จำกัด|\(มหาชน\)/g, "")
  .replace(/[^a-z0-9\u0E01-\u0E4E]/g, "");
const editDistance = (a, b) => {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
};
const suppliersLookAlike = (a, b) => {
  const x = normSupplier(a), y = normSupplier(b);
  if (!x || !y) return false;
  if (x === y) return true;
  if (Math.min(x.length, y.length) < 4) return false;
  if (x.startsWith(y) || y.startsWith(x)) return true;
  return editDistance(x, y) <= (Math.max(x.length, y.length) >= 8 ? 2 : 1);
};
const hasOrphanMarks = (s) => { THAI_ORPHAN_MARKS.lastIndex = 0; const r = THAI_ORPHAN_MARKS.test(String(s || "")); THAI_ORPHAN_MARKS.lastIndex = 0; return r; };
// จำนวน PO ต่อชื่อ Supplier (สะกดตามที่กรอก)
const supplierCounts = (pos = []) => { const c = {}; pos.forEach(p => { const n = (poSupplier(p).name || "").trim(); if (n) c[n] = (c[n] || 0) + 1; }); return c; };
// ชื่อที่ "น่าจะหมายถึง" — คืนชื่อที่ใช้บ่อยกว่าชื่อที่พิมพ์ (ถ้าไม่มีคืน null)
const similarSupplier = (name, counts = {}) => {
  const raw = String(name || "").trim(); if (!raw) return null;
  const mine = counts[raw] || 0;
  let best = null;
  Object.entries(counts).forEach(([k, n]) => {
    if (k === raw || hasOrphanMarks(k) || !suppliersLookAlike(raw, k)) return;
    if (n > mine || (n === mine && k < raw)) { if (!best || n > best.count) best = { name: k, count: n }; }
  });
  return best;
};
const moreThan2dp = (v) => { const s = String(v ?? "").trim(); const m = s.match(/\.(\d+)$/); return !!m && m[1].replace(/0+$/, "").length > 2; };
const monthsBetween = (a, b) => (parseInt(b.slice(0, 4), 10) * 12 + parseInt(b.slice(5, 7), 10)) - (parseInt(a.slice(0, 4), 10) * 12 + parseInt(a.slice(5, 7), 10));
// วันที่ในงวด "ห่างจากวันเปิด PO ผิดปกติ" — ก่อนวันเปิดเกิน 60 วัน หรือหลังเกิน 18 เดือน (มักพิมพ์ปีผิด)
const FAR_BEFORE = 60, FAR_AFTER = 540;
const farFromPODate = (poDate, d) => {
  if (!poDate || !d || !/^\d{4}-\d{2}-\d{2}/.test(poDate) || !/^\d{4}-\d{2}-\d{2}/.test(d)) return false;
  return d < addDays(poDate, -FAR_BEFORE) || d > addDays(poDate, FAR_AFTER);
};
// บริบทของทั้งโครงการ (สร้างครั้งเดียว) — เลข PO → id ที่ใช้ · จำนวนต่อชื่อ Supplier
const poDataContext = (pos = []) => {
  const byNo = {};
  pos.forEach(p => { const k = normPoNo(poSupplier(p).poNumber); if (k) (byNo[k] = byNo[k] || []).push(p.id); });
  return { byNo, counts: supplierCounts(pos), today: todayStr() };
};
// ยอดสูงผิดปกติเมื่อเทียบกับ PO อื่นของรหัสเดียวกัน (มีอย่างน้อย 2 ใบให้เทียบ) — ใช้ในฟอร์ม PO เพื่อถามยืนยันเท่านั้น
// (ยอดใหญ่ที่ถูกต้องเกิดขึ้นได้ เช่น PO ค่าขนส่งทั้งโครงการ — กดยืนยันแล้วบันทึกได้)
const UNUSUAL_X = 10, UNUSUAL_MIN = 100000;
const unusualAmountIssues = (items = [], otherPOs = []) => {
  const hist = {};
  otherPOs.forEach(p => poItems(p).forEach(it => { const a = parseFloat(it.amount) || 0; if (a > 0 && it.code) (hist[it.code] = hist[it.code] || []).push(a); }));
  const median = (arr) => { const s = arr.slice().sort((x, y) => x - y), m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const out = [];
  items.forEach(it => {
    const a = parseFloat(it.amount) || 0, h = hist[it.code] || [];
    if (!it.code || a < UNUSUAL_MIN || h.length < 2) return;
    const m = median(h);
    if (m > 0 && a >= UNUSUAL_X * m) out.push({ kind: "unusual", msg: t(
      `รายการ ${it.code} ยอด ${fmt(a)} สูงกว่าปกติของรหัสนี้ประมาณ ${Math.round(a / m)} เท่า (ปกติ ≈ ${fmt(m)}) — ตรวจว่ายอดถูกต้อง`,
      `Line ${it.code} amount ${fmt(a)} is about ${Math.round(a / m)}× the usual for this code (usually ≈ ${fmt(m)}) — check the amount`) });
  });
  return out;
};
// รายการเรื่องที่ควรตรวจของ PO หนึ่งใบ → [{ kind, msg }]
const poDataIssues = (p, ctx = poDataContext([])) => {
  const P = migratePO(p), out = [];
  const add = (kind, th, en) => out.push({ kind, msg: t(th, en) });
  const no = (poSupplier(P).poNumber || "").trim();
  const others = (ctx.byNo[normPoNo(no)] || []).filter(id => id !== P.id);
  if (no && others.length) add("dup-no", `เลข PO ${no} ซ้ำกับอีก ${others.length} ใบ`, `PO no. ${no} is also used by ${others.length} other PO(s)`);
  if (/[.,;:]$/.test(no)) add("po-no-punct", `เลข PO "${no}" มีเครื่องหมายติดท้าย`, `PO no. "${no}" ends with punctuation`);
  const m = no.match(/^(\d{2})(\d{2})-\d+$/);
  if (m && P.date && +m[2] >= 1 && +m[2] <= 12) {
    const noMonth = `20${m[1]}-${m[2]}`;
    if (Math.abs(monthsBetween(noMonth, P.date.slice(0, 7))) >= 3)
      add("po-no-month", `เลข PO ขึ้นต้น ${m[1]}${m[2]} (${monthShortLabel(noMonth)}) แต่วันเปิด PO เป็น ${monthShortLabel(P.date.slice(0, 7))} — วันเปิด PO ถูกไหม`,
        `PO no. starts ${m[1]}${m[2]} (${monthShortLabel(noMonth)}) but the PO date is ${monthShortLabel(P.date.slice(0, 7))} — is the PO date right?`);
  }
  const items = poItems(P);
  const amtKey = (it) => Math.round((parseFloat(it.amount) || 0) * 100);
  items.forEach((it, i) => items.forEach((jt, j) => {
    if (j <= i || amtKey(it) < 100000 || amtKey(it) !== amtKey(jt)) return;
    add("same-amount", `รายการ ${it.code || "?"} และ ${jt.code || "?"} ยอดเท่ากัน ${fmt(parseFloat(it.amount))} — ลงซ้ำหรือเปล่า`,
      `Lines ${it.code || "?"} and ${jt.code || "?"} have the same amount ${fmt(parseFloat(it.amount))} — entered twice?`);
  }));
  const far = [];
  items.forEach(it => (it.rounds || []).forEach(r => [r.planDate, r.actualDate].forEach(d => { if (farFromPODate(P.date, d)) far.push(`${it.code || "?"} ${d}`); })));
  if (far.length) add("far-date", `วันที่ห่างจากวันเปิด PO (${P.date}) ผิดปกติ: ${[...new Set(far)].join(", ")} — ปีหรือเดือนถูกไหม`,
    `Date far from the PO date (${P.date}): ${[...new Set(far)].join(", ")} — is the year/month right?`);
  const today = ctx.today || todayStr();
  items.forEach(it => {
    const rs = it.rounds || [];
    const noAmt = rs.filter(r => r.actualDate && r.actualDate <= today && !((parseFloat(r.actualAmount) || 0) > 0));
    if (noAmt.length) add("no-amount", `${it.code || "?"}: มีวันรับของ ${noAmt.map(r => r.actualDate).join(", ")} แต่ยังไม่กรอกยอดรับ`,
      `${it.code || "?"}: received on ${noAmt.map(r => r.actualDate).join(", ")} but no amount entered`);
    const ordered = itemOrdered(it), recv = itemReceived(it);
    const waiting = rs.filter(r => !roundReceived(r) && (r.planDate || r.actualDate));
    const lastRecv = rs.filter(roundReceived).map(r => r.actualDate).sort().pop();
    if (recv > 0 && recv < ordered - 0.5 && !waiting.length && lastRecv && lastRecv < addDays(today, -30))
      add("short", `${it.code || "?"}: รับของแล้ว ${fmt(recv)} จาก ${fmt(ordered)} — ขาด ${fmt(ordered - recv)} และไม่มีงวดที่รออยู่ (ลืมกรอกยอดรับ?)`,
        `${it.code || "?"}: received ${fmt(recv)} of ${fmt(ordered)} — ${fmt(ordered - recv)} short with no round pending (amount not entered?)`);
  });
  if (items.some(it => moreThan2dp(it.amount) || (it.rounds || []).some(r => moreThan2dp(r.actualAmount) || moreThan2dp(r.planAmount))))
    add("decimals", "มียอดทศนิยมเกิน 2 ตำแหน่ง — ปัดให้ตรงกับใบแจ้งหนี้", "An amount has more than 2 decimals — round it to match the invoice");
  if (hasOrphanMarks(poSupplier(P).name)) add("supplier-mark", `ชื่อ Supplier "${(poSupplier(P).name || "").trim()}" มีวรรณยุกต์/สระติดมาข้างหน้า`, `Supplier "${(poSupplier(P).name || "").trim()}" has a stray Thai mark`);
  const sim = similarSupplier(poSupplier(P).name, ctx.counts);
  if (sim) add("supplier", `ชื่อ Supplier "${(poSupplier(P).name || "").trim()}" ใกล้กับ "${sim.name}" (ใช้ใน ${sim.count} ใบ) — ใช้ชื่อเดียวกันไหม`,
    `Supplier "${(poSupplier(P).name || "").trim()}" looks like "${sim.name}" (used on ${sim.count} POs) — same company?`);
  return out;
};
const canEditPO  = (p, session) => !isPOLocked(p) || session?.role==="admin";

const deliveryStatus = (d) => {
  // Works on a round object (planDate/actualDate) or its aliases (plan/actual).
  const plan = d.planDate ?? d.plan, actual = d.actualDate ?? d.actual;
  if (actual) return actual <= todayStr() ? "received" : "pending";
  if (plan && plan < todayStr()) return "late";
  if (plan) return "pending";
  return "unset";
};
// PO-level incoming status by value received across all item rounds: fully
// received once received ≥ ordered; "partial" once some (but not all) is in.
const incomingStatus = (p) => {
  const rounds = poRounds(p);
  if (!rounds.length) return "unset";
  // เช็ค "รับครบ" ต่อ item — ถ้ารับเกินใน item หนึ่งจะได้ไม่ไปกลบ item ที่ยังรับไม่ครบ
  // (ก่อนหน้านี้เทียบยอดรวมกับ poTotal จึงล็อก PO เร็วเกินจริง)
  const items = poItems(p).filter(it => itemOrdered(it) > 0);
  const allReceived = items.length > 0 && items.every(it => Math.round(itemReceived(it)*100) >= Math.round(itemOrdered(it)*100)); // เทียบระดับสตางค์ ให้ตรงกับที่แสดง
  const anyReceived = rounds.some(roundReceived);
  // "ล่าช้า" เฉพาะงวดที่ยังไม่รับ และ "ยังไม่ได้ใส่วันรับ" และเลยวันแผนแล้ว
  // (ถ้าใส่วันรับไว้ล่วงหน้า = นัดไว้แล้ว ยังไม่ถือว่าล่าช้าจนกว่าจะเลยวันรับ)
  const anyLate  = rounds.some(r => !roundReceived(r) && !r.actualDate && r.planDate && r.planDate < todayStr());
  if (allReceived) return "received";
  if (anyLate) return "late";
  if (anyReceived) return "partial";
  // มีนัด (วันแผน) หรือมีวันรับล่วงหน้าที่ยังไม่ถึง = "รอของเข้า" (ให้ตรงกับป้ายระดับงวด)
  if (rounds.some(r=>r.planDate || r.actualDate)) return "pending";
  return "unset";
};
// Auto-pay: reaching a round's due date is what marks it paid, so payment is
// never "late" — it's "pending" until the due date, then "paid".
const paymentStatus = (p) => {
  if (migratePO(p).status === "Paid" && poTotal(p) > 0) return "paid";   // ตั้ง Paid เอง = จ่ายครบ (ให้ตรงกับแผนจ่าย/การ์ด)
  const rounds = poRounds(p);
  const recvRounds = rounds.filter(roundReceived);
  if (!recvRounds.length) return "unset";
  // จ่ายครบต่อ item: งวดที่ทั้งรับแล้วและถึงกำหนดจ่าย ต้องครอบคลุมยอด item ทุก item
  // (กันไม่ให้ "จ่ายแล้ว" เกิดขึ้นทั้งที่บาง item ยังจ่ายไม่ครบ)
  const items = poItems(p).filter(it => itemOrdered(it) > 0);
  const itemPaid = (it) => (it.rounds||[]).filter(r => roundReceived(r) && roundPaid(p,r)).reduce((s,r)=>s+(parseFloat(r.actualAmount)||0),0);
  const allPaid = items.length > 0 && items.every(it => Math.round(itemPaid(it)*100) >= Math.round(itemOrdered(it)*100)); // เทียบระดับสตางค์
  if (allPaid) return "paid";
  return "pending";
};
const INCOMING_LABEL = { received:"รับแล้ว", partial:"รับบางส่วน", late:"ของเข้าล่าช้า", pending:"รอของเข้า", unset:"ยังไม่กำหนด" };
const INCOMING_CLR   = { received:"#10b981", partial:"#3b82f6", late:"#ef4444", pending:"#f59e0b", unset:"#94a3b8" };
const INCOMING_BG    = { received:"#f0fdf4", partial:"#eff6ff", late:"#fef2f2", pending:"#fffbeb", unset:"#f1f5f9" };
const PAYMENT_LABEL  = { paid:"จ่ายแล้ว", late:"เกินกำหนดจ่าย", pending:"รอจ่ายเงิน", unset:"ยังไม่กำหนด" };
const PAYMENT_CLR    = { paid:"#10b981", late:"#ef4444", pending:"#f59e0b", unset:"#94a3b8" };
const PAYMENT_BG     = { paid:"#f0fdf4", late:"#fef2f2", pending:"#fffbeb", unset:"#f1f5f9" };
// Payment method — cash pays right away, credit gives suppliers a 30-day term,
// so a credit PO's payment due date is auto-suggested as order date + 30 days.
const PAYMENT_TYPE_CLR   = { cash:"#10b981", credit:"#2563eb", credit30:"#2563eb" };
const PAYMENT_TYPE_BG    = { cash:"#f0fdf4", credit:"#eff6ff", credit30:"#eff6ff" };
// Label for a PO's payment method including its credit term, e.g. "เครดิต 45 วัน".
const creditTermDays = (P) => { const cd = parseInt(P.creditDays,10); return isNaN(cd) ? DEFAULT_CREDIT_DAYS : cd; }; // เทอมเครดิตแบบสอดคล้องกันทุกที่ (นับ 0 เป็น 0, เฉพาะว่าง/NaN ใช้ค่าเริ่มต้น)
// Bilingual runtime labels for the on-screen UI (the *_LABEL maps above stay Thai
// for Excel exports). These call t() at render time so they follow the toggle.
const INCOMING_LABEL_EN = { received:"Received", partial:"Partial", late:"Late", pending:"Awaiting", unset:"Unset" };
const PAYMENT_LABEL_EN  = { paid:"Paid", late:"Overdue", pending:"Awaiting pay", unset:"Unset" };
const incLabel = (k) => t(INCOMING_LABEL[k]||k, INCOMING_LABEL_EN[k]||k);
const payLabel = (k) => t(PAYMENT_LABEL[k]||k, PAYMENT_LABEL_EN[k]||k);
const payTypeLabelT = (p) => { const P = migratePO(p); if (P.paymentType==="cash") return t("เงินสด","Cash"); if (P.paymentType==="credit") { const n = creditTermDays(P); return t(`เครดิต ${n} วัน`,`Credit ${n}d`); } return "—"; };
const fmt  = n => new Intl.NumberFormat("th-TH",{minimumFractionDigits:2,maximumFractionDigits:2}).format(n||0);
// ในตารางอ่านอย่างเดียว: ค่า 0 แสดงเป็น "–" (ลดตัวเลขรก ช่องที่มียอดจริงจะเด่นขึ้น)
const fmtZ = n => (Math.abs(parseFloat(n) || 0) < 0.005 ? "–" : fmt(n));
// บาทเต็ม (ไม่มีทศนิยม) — ใช้กับตัวเลขพาดหัวการ์ด/ยอดรวม ให้กวาดตาอ่านง่าย
const fmt0 = n => new Intl.NumberFormat("th-TH",{maximumFractionDigits:0}).format(Math.round(n||0));
// รองรับค่าติดลบ (งานลด) — เดิม -12,000 แสดงเป็น "-12000" แทน "-12K"
const fmtK = n => { const a = Math.abs(n||0), sg = (n||0) < 0 ? "-" : ""; return sg + (a>=1e6?`${(a/1e6).toFixed(1)}M`:a>=1e3?`${(a/1e3).toFixed(0)}K`:Math.round(a).toString()); };
// "2026-08" -> "ส.ค. 69" (TH, Buddhist year) or "Aug 25" (EN, Gregorian) — used
// wherever a month key needs a short label (QS Monthly tab's chips/headers, chart
// X-axis, and sub-item "เพิ่มเมื่อ ..." badges). Follows the current UI language.
// สร้างวันที่แบบเวลาท้องถิ่น (เดิม new Date("2026-08-01") = เที่ยงคืน UTC → ผู้ใช้ที่อยู่ฝั่งตะวันตกของ UTC เห็นเป็นเดือนก่อนหน้า)
const monthShortLabel = (m) => { const [y, mo] = String(m).split("-").map(Number); return new Date(y, (mo||1)-1, 1).toLocaleDateString(_LANG==="en"?"en-US":"th-TH",{month:"short",year:"2-digit"}); };
const uid  = () => Math.random().toString(36).slice(2,10);

// ─── Design Tokens ────────────────────────────────────────────────────────────
const T = {
  // Layout
  bg:        "#f0f4f8",
  sidebar:   "#1e293b",
  card:      "#ffffff",
  cardBorder:"#e2e8f0",
  // Text
  textPrimary:  "#0f172a",
  textSecondary:"#475569",   // ≥ 7:1 บนพื้นขาว
  textMuted:    "#5f6b7e",   // ≥ 4.5:1 (WCAG AA) ทั้งบนพื้นขาวและพื้นหน้า — เดิม #94a3b8 = 2.56:1 อ่านยาก
  // Brand blue
  blue:     "#2563eb",
  blueDark: "#1d4ed8",
  blueLight:"#eff6ff",
  blueMid:  "#dbeafe",
  // Accent
  green:    "#10b981",
  greenBg:  "#f0fdf4",
  amber:    "#f59e0b",
  amberBg:  "#fffbeb",
  purple:   "#8b5cf6",
  purpleBg: "#f5f3ff",
  red:      "#ef4444",
  redBg:    "#fef2f2",
  // Header gradient
  headerGrad: "linear-gradient(135deg, #1e40af 0%, #2563eb 50%, #3b82f6 100%)",
};

// ─── ภาษา (2 ภาษา: ไทย / English) — สลับได้ทั้งแอป ─────────────────────────────
//  ใช้ t("ไทย", "English") ทุกที่ที่แสดงข้อความ · เก็บภาษาที่เลือกไว้ใน localStorage
//  toggleLang() แจ้งทุก component ที่ subscribe (useLang) ให้ re-render ทันที
let _LANG = "th";
try { const s = localStorage.getItem("tcs-lang"); if (s === "en" || s === "th") _LANG = s; } catch { /* ignore */ }
const _langSubs = new Set();
const t = (th, en) => (_LANG === "en" ? (en ?? th) : th);
// ไฟล์ Excel ออกแบบเป็นภาษาไทยเสมอ — ระหว่างสร้างไฟล์ให้ตัวช่วยทุกตัว (ชื่อเดือน, วันที่, สถานะ PO, t())
// ทำงานเป็นไทย แล้วคืนภาษาเดิม (การสร้างไฟล์เป็น synchronous จึงไม่มีการวาดหน้าจอแทรกระหว่างนี้)
const inThai = (fn) => { const prev = _LANG; _LANG = "th"; try { return fn(); } finally { _LANG = prev; } };
const setLang = (l) => {
  if (l !== "en" && l !== "th") return;
  _LANG = l;
  try { localStorage.setItem("tcs-lang", l); } catch { /* ignore */ }
  _langSubs.forEach(fn => { try { fn(l); } catch { /* ignore */ } });
};
const toggleLang = () => setLang(_LANG === "th" ? "en" : "th");
// subscribe a component to language changes (re-render on toggle)
function useLang() {
  const [, force] = useState(0);
  useEffect(() => {
    const fn = () => force(x => x + 1);
    _langSubs.add(fn);
    return () => { _langSubs.delete(fn); };
  }, []);
  return _LANG;
}

// ─── Global CSS ───────────────────────────────────────────────────────────────
const FAB_SIZE = 54, FAB_GAP = 20;   // ปุ่มลอยมุมขวาล่าง (ใช้ใน CSS ด้านล่างด้วย จึงต้องประกาศก่อน)
const BNAV_H = 62;                    // แถบแท็บด้านล่าง (มือถือ) — ของลอยมุมล่างทั้งหมดยกขึ้นตามนี้
const bnavH = () => (typeof document !== "undefined" && document.body && document.body.classList.contains("has-bnav")) ? BNAV_H : 0;
const BOTTOM = (px) => `calc(var(--bnav, 0px) + var(--bnav-safe, 0px) + ${px}px)`;
const GLOBAL_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300..800&family=IBM+Plex+Sans+Thai:wght@400;500;600;700&display=swap');
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Inter', 'IBM Plex Sans Thai', 'Leelawadee UI', Tahoma, sans-serif; background: ${T.bg}; color: ${T.textPrimary}; font-variant-numeric: tabular-nums; }
  input, select, textarea, button { font-family: inherit; font-variant-numeric: tabular-nums; }
  input[type=number]::-webkit-inner-spin-button { opacity: 0.4; }
  ::-webkit-scrollbar { width: 16px; height: 16px; }
  ::-webkit-scrollbar-track { background: #eef2f7; border-radius: 10px; }
  ::-webkit-scrollbar-thumb { background: #94a3b8; border-radius: 10px; border: 3px solid #eef2f7; min-height: 48px; min-width: 48px; }
  ::-webkit-scrollbar-thumb:hover { background: #64748b; }
  * { scrollbar-color: #94a3b8 #eef2f7; scrollbar-width: auto; }
  @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.3} }
  @keyframes fadeIn { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
  .calc-pop button:active { transform: scale(0.96); }
  .fab-btn:hover { background: #1d4ed8 !important; }
  .fab-btn:active { transform: scale(0.94) !important; }
  @media print { .fab-btn, .calc-pop, [data-table-top] { display: none !important; } body.has-fab { padding: 0 !important; } }
  /* แถบหัวบนจอเล็ก: เหลือบรรทัดเดียว (ซ่อนข้อความรอง) */
  @media (max-width: 760px) {
    .shell-bar { padding: 6px 12px !important; gap: 2px 6px !important; min-height: 52px !important; }
    .shell-bar nav { gap: 4px !important; }   /* 320px อังกฤษ: ป้าย Procurement + ปุ่ม 44px เกือบล้นแถว (screens.js "ของบนแถบหัวไม่ทับกัน") */
    .shell-bar .hdr-meta, .shell-bar .crumb-txt, .shell-bar .um-name, .shell-bar .crumb-sep, .shell-bar .hdr-lbl, .shell-bar .um-chev { display: none !important; }
    .shell-bar [data-user-menu] { padding: 3px !important; }
  }
  @media (max-width: 760px) { .shell-bar .sync-badge { font-size: 0 !important; gap: 0 !important; } }
  /* จอไม่เกิน 1100px (มือถือ/แท็บเล็ต): ปุ่มบนแถบหัวกดด้วยนิ้วได้ ≥ 44px · จอคอมคงขนาดเดิม ชื่อโครงการไม่แคบลง (screens.js "ปุ่มไอคอน ≥ 44px")
     ปุ่มสลับแผนก (บัญชี ↔ จัดซื้อ) เหลือแค่ไอคอน ให้ชื่อโครงการมีที่ และไม่ทับ sync/ปุ่มผู้ใช้ */
  @media (max-width: 1100px) {
    .shell-bar .ds-icon .ds-lbl { display: none !important; }
    .shell-bar .ds-icon { padding: 0 !important; width: 44px; height: 44px; justify-content: center; }
    .shell-bar [data-tap] { width: 44px !important; height: 44px !important; }
    .shell-bar .crumb-root, .shell-bar .dept-btn, .shell-bar [data-user-menu] { min-width: 44px !important; justify-content: center; }
    .shell-bar button { min-height: 44px !important; }
  }
  /* เว้นพื้นที่ให้ปุ่มลอยมุมขวาล่าง — ไม่ให้ทับตาราง: จอกว้าง = แถบว่างด้านขวา · จอแคบ = เว้นท้ายหน้า */
  @media (min-width: 1024px) {
    body.has-fab { padding-right: ${FAB_SIZE + FAB_GAP * 2}px; }
    /* แถบหัวสียังยาวเต็มจอ (ยื่นเข้าไปในแถบว่าง) แต่ปุ่มในแถบหัวอยู่แนวเดียวกับเนื้อหา */
    body.has-fab .app-header { margin-right: -${FAB_SIZE + FAB_GAP * 2}px; padding-right: ${FAB_SIZE + FAB_GAP * 2 + 30}px !important; }
  }
  @media (max-width: 767.98px) { .grp-figs { justify-content: flex-start !important; margin-left: 0 !important; } }
  @media screen and (max-width: 1023.98px) { [data-fab-gutter] [data-fab-edge] { padding-right: calc(var(--fab-pad, 16px) + ${FAB_SIZE + FAB_GAP}px) !important; } }
  @media (max-width: 1023.98px) { body.has-fab { padding-bottom: ${(FAB_SIZE + 12) * 2 + FAB_GAP + 8}px; } }
  body.has-bnav { --bnav: ${BNAV_H}px; --bnav-safe: env(safe-area-inset-bottom, 0px); }
  body.has-fab.has-bnav { padding-bottom: calc(${(FAB_SIZE + 12) * 2 + FAB_GAP + 8 + BNAV_H}px + env(safe-area-inset-bottom, 0px)); }
  @media print { [data-bottom-nav] { display: none !important; } }
  .card-hover { transition: box-shadow 0.18s, transform 0.18s; }
  .icon-danger:hover { color: ${T.red} !important; background: ${T.redBg} !important; }
  .card-hover:hover { box-shadow: 0 8px 24px rgba(37,99,235,0.12); transform: translateY(-2px); }
  .btn-primary { background: ${T.blue}; color: #fff; border: none; border-radius: 10px; padding: 10px 22px; font-size: 13px; font-weight: 600; cursor: pointer; transition: background 0.15s, box-shadow 0.15s; }
  .btn-primary:hover { background: ${T.blueDark}; box-shadow: 0 4px 12px rgba(37,99,235,0.3); }
  .btn-ghost { background: transparent; color: ${T.textSecondary}; border: 1.5px solid ${T.cardBorder}; border-radius: 10px; padding: 9px 18px; font-size: 13px; font-weight: 500; cursor: pointer; transition: border-color 0.15s, color 0.15s; }
  .btn-ghost:hover { border-color: ${T.blue}; color: ${T.blue}; }
  /* แท็บแบบแถบเลือก (segmented): พื้นเทา แท็บที่เลือกเป็นการ์ดขาว — สีเรียบเหมือนกันทุกแผนก */
  /* การ์ดสรุปที่มีตัวหลัก: ตัวแรกกว้างกว่า (จอกว้าง) · เต็มแถว (มือถือ) */
  .stat-grid.has-lead { grid-template-columns: 1.6fr 1fr 1fr !important; }
  .stat-grid.has-lead.four { grid-template-columns: 1.5fr 1fr 1fr 1fr !important; }   /* จัดซื้อ: งบคงเหลือ · Tender · ผูกพัน · ชำระ */
  @media (max-width: 900px) { .stat-grid.has-lead, .stat-grid.has-lead.four { grid-template-columns: 1fr 1fr !important; } .stat-grid.has-lead .stat-lead, .stat-grid.has-lead .stat-card:last-child:nth-child(even) { grid-column: 1 / -1; } }
  /* ฟอร์ม PO บนมือถือ: ช่องหลักเรียงทีละช่อง · ช่องตัวเลขของแต่ละรายการ 2 คอลัมน์ (ช่องสุดท้ายเต็มแถว) */
  @media (max-width: 600px) {
    .po-form-grid { grid-template-columns: 1fr !important; }
    .po-item-grid { grid-template-columns: 1fr 1fr !important; }
    .po-item-grid > :last-child { grid-column: 1 / -1; }
  }
  .att-chip { display: inline-flex; align-items: center; gap: 6px; border: 1px solid #f5c2bd; background: #fff5f4; color: #b42318; border-radius: 999px; padding: 5px 12px; font-size: 13px; font-weight: 600; cursor: pointer; font-family: inherit; min-height: 32px; }
  .att-chip b { font-weight: 800; }
  .att-chip:hover { background: #feeae8; }
  .att-chip[aria-pressed="true"] { background: #b42318; color: #fff; border-color: #b42318; }
  .att-chip:focus-visible { outline: 2px solid #b42318; outline-offset: 1px; }
  .seg-tabs { display: inline-flex; gap: 2px; background: #e6ebf2; border-radius: 10px; padding: 3px; flex-wrap: wrap; }
  .seg-tab { background: transparent; border: none; border-radius: 8px; padding: 7px 16px; font-size: 13px; font-weight: 500; color: ${T.textSecondary}; cursor: pointer; white-space: nowrap; font-family: inherit; min-height: 34px; }
  .seg-tab:hover { color: ${T.textPrimary}; }
  .seg-tab.on { background: #fff; color: ${T.textPrimary}; font-weight: 650; box-shadow: 0 1px 2px rgba(15,23,42,0.08), 0 1px 6px rgba(15,23,42,0.06); }
  .seg-tab:focus-visible { outline: 2px solid ${T.blue}; outline-offset: 1px; }
  .date-th-text { font-size: 13px; }
  .po-row:hover { background: #fafbfd; }
  .po-grp:hover { background: #f1f5f9 !important; }
  .sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border: 0; }
  .input-base { background: ${T.bg}; border: 1.5px solid ${T.cardBorder}; border-radius: 10px; padding: 10px 13px; color: ${T.textPrimary}; font-size: 13px; outline: none; transition: border-color 0.15s, box-shadow 0.15s; width: 100%; }
  .input-base:focus { border-color: ${T.blue}; box-shadow: 0 0 0 3px rgba(37,99,235,0.1); }
  .tag { display: inline-flex; align-items: center; padding: 2px 9px; border-radius: 6px; font-size: 11px; font-weight: 600; }
  /* กล่องเลื่อนแนวนอน (ใช้กับตารางที่คอลัมน์เยอะ) — สกรอลบาร์เห็นชัดเสมอ */
  .hscroll { overflow-x: auto; overflow-y: hidden; }
  .hscroll::-webkit-scrollbar { height: 24px; }
  .hscroll::-webkit-scrollbar-track { background: #e2e8f0; border-radius: 12px; }
  .hscroll::-webkit-scrollbar-thumb { background: #64748b; border-radius: 12px; border: 4px solid #e2e8f0; min-width: 56px; }
  .hscroll::-webkit-scrollbar-thumb:hover { background: #475569; }
  .hscroll { scrollbar-color: #64748b #e2e8f0; scrollbar-width: auto; }
  /* ตารางรายเดือน: เลื่อนในกล่องเอง (สูงไม่เกิน 70vh) + ตรึงหัวตาราง + สกรอลบาร์เห็นชัด */
  .mscroll { overflow: auto; max-height: 70vh; }
  .mscroll::-webkit-scrollbar { height: 24px; width: 24px; }
  .mscroll::-webkit-scrollbar-track { background: #e2e8f0; border-radius: 12px; }
  .mscroll::-webkit-scrollbar-thumb { background: #64748b; border-radius: 12px; border: 4px solid #e2e8f0; min-width: 56px; min-height: 56px; }
  .mscroll::-webkit-scrollbar-thumb:hover { background: #475569; }
  .mscroll::-webkit-scrollbar-corner { background: #e2e8f0; }
  .mscroll { scrollbar-color: #64748b #e2e8f0; scrollbar-width: auto; }
  .mscroll thead th { position: sticky; background: #f8fafc; z-index: 4; box-shadow: inset 0 -1px 0 ${T.cardBorder}; }
  .mscroll thead tr:first-child th { top: 0; }
  .mscroll thead tr:nth-child(2) th { top: var(--mh1, 33px); z-index: 4; }
  /* สกรอลบาร์แนวนอนแบบใหญ่ คลิก/ลากง่าย — ใช้กับตารางรายเดือน (กว้างมาก) */
  .fatscroll { overflow: auto; -webkit-overflow-scrolling: touch; scrollbar-color: #64748b #e2e8f0; scrollbar-width: auto; }
  .fatscroll::-webkit-scrollbar { height: 28px; width: 28px; }
  .fatscroll::-webkit-scrollbar-track { background: #dbe2ec; border-radius: 14px; }
  .fatscroll::-webkit-scrollbar-thumb { background: #556274; border-radius: 14px; border: 5px solid #dbe2ec; min-width: 64px; min-height: 64px; }
  .fatscroll::-webkit-scrollbar-thumb:hover { background: #3b4756; }
  .fatscroll::-webkit-scrollbar-corner { background: #e2e8f0; }
  /* ตารางรวมเดือน (บัญชี) / ของเข้ารายเดือน (จัดซื้อ): ล็อกหัวตาราง + แถว TOTAL ตอนเลื่อนลง
     กล่องตารางสูงไม่เกินหน้าจอ → เลื่อนในกล่อง หัวตารางจึงติดอยู่ด้านบนเสมอ (เดิมเลื่อนทั้งหน้า หัวตารางหลุดขึ้นไป) */
  .lockhead { max-height: calc(100vh - 120px); min-height: 320px; overscroll-behavior: contain; }
  .lockhead thead th { position: sticky; z-index: 2; }
  /* ของเข้ารายเดือน (จัดซื้อ) จอแคบ: ตรึงแค่ Acc. Code — Acc. Name เลื่อนไปกับตัวเลข (ตรึง 2 ช่องกิน 320 จาก 332px ที่ 390px) */
  @media (max-width: 767px) {
    .im-table tbody td.im-name { position: static !important; }
    .im-table th.im-name, .im-table tfoot td.im-name { left: auto !important; z-index: 2 !important; }
  }
  .lockhead tfoot td { position: sticky; bottom: 0; z-index: 2; box-shadow: inset 0 1px 0 #cbd5e1; }
  .lockhead tfoot td:first-child { z-index: 3 !important; }
  /* เลื่อนลื่นบน iOS */
  .hscroll, .mscroll { -webkit-overflow-scrolling: touch; }
  /* ── มือถือ/จอแคบ: ปุ่มแตะง่ายขึ้น + ช่องกรอกไม่โดน iOS ซูมอัตโนมัติ (ต้อง ≥16px) ── */
  @media (max-width: 640px) {
    .btn-primary, .btn-ghost { min-height: 40px; padding-top: 10px; padding-bottom: 10px; }
    .input-base, .date-th-text { font-size: 16px !important; }
    .due-box { flex: 1 1 130px; min-width: 0 !important; }
    .chip-scroll { flex-wrap: nowrap !important; overflow-x: auto; flex-basis: 100% !important; padding-bottom: 2px; scrollbar-width: none; }
    .chip-scroll::-webkit-scrollbar { display: none; }
    .pay-h { flex-basis: 100%; }
    .hscroll::-webkit-scrollbar, .mscroll::-webkit-scrollbar { height: 18px; width: 18px; }
    .fatscroll::-webkit-scrollbar { height: 22px; width: 22px; }
    /* การ์ดสรุป: 2×2 แบบกะทัดรัด (เดิมเรียงลงมาทีละใบ ต้องเลื่อน ~600px กว่าจะถึงตาราง) */
    .stat-grid { grid-template-columns: 1fr 1fr !important; gap: 10px !important; margin-bottom: 14px !important; }
    .stat-card { padding: 12px !important; }
    .stat-card .stat-val { font-size: 16px !important; letter-spacing: -0.3px !important; word-break: break-all; }
    .stat-card .stat-icon { display: none !important; }
    /* หน้าต่างป๊อปอัพ PO: ช่องกรอกงวดเรียง 1 คอลัมน์ (เดิม 2 คอลัมน์แคบจนตัวเลขขาด) */
    .round-grid { grid-template-columns: 1fr !important; }
  }
`;

// ─── Excel Export ─────────────────────────────────────────────────────────────
// Every department gets its own styled workbook — xlsx-js-style (a SheetJS
// fork) lets us actually write cell colors/fonts/borders, which the plain
// community "xlsx" package silently drops on write.
// ยอดเพิ่มของ Acc. Code ในเดือน m = ค่าธรรมดา (code) ซึ่งคือ "ยอดรวมที่ roll-up
// ไว้แล้ว" ของเดือนนั้น (handleSave ตั้ง code = ผลรวมคอลัมน์ย่อย/รายการย่อยเสมอ)
// จึงอ่านตัวเดียว — ไม่บวกคีย์คอลัมน์ย่อย ":" ซ้ำ (กันนับซ้ำ) และคอลัมน์ที่ลบไป
// แล้วก็ไม่ถูกนับ เพราะยอด roll-up ถูกคำนวณใหม่โดยไม่รวมคอลัมน์นั้น
const monthAddValue = (additions, m, code) => parseFloat(additions?.[m]?.[code]) || 0;
// เผื่อเศษ/สูญเสีย: คิดจาก "ราคาเดิม" ของแต่ละ Acc. Code แล้วนับเป็นงบ (ทุน) จริง — บวกเข้าแต่ละรหัส
// ทำให้งบคงเหลือ / เกินงบ ของจัดซื้อและบัญชีรวมส่วนเผื่อนี้ด้วย (ตัดสินใจ 2026-09-26) · งานเพิ่มรายเดือนไม่ถูกบวก %
const WASTE_RATE = 0.03;
const WASTE_LBL  = "3%";
const wasteOf   = (v) => roundCents((parseFloat(v) || 0) * WASTE_RATE);   // ปัดเป็นสตางค์ ให้จอ/Excel/เทียบ PO ตรงกัน
const withWaste = (v) => (parseFloat(v) || 0) + wasteOf(v);
// คำนวณ "ยอดแม่" ใหม่จากข้อมูลย่อย — ใช้หลังรวมการแก้จาก 2 เครื่อง (ยอดแม่เก็บเป็นค่าสรุป ถ้ารวมทีละช่อง
// ยอดแม่จะเป็นของเครื่องใดเครื่องหนึ่ง ไม่ตรงกับผลรวมลูก) · กติกาเดียวกับตอนกดบันทึกในหน้า QS
const rollupTenders = (tn, extra = []) => {
  if (!tn || typeof tn !== "object" || Array.isArray(tn)) return tn;
  const out = { ...tn }, kidsOf = {};
  (extra || []).forEach(e => { if (e && e.parentCode && !e.addedInMonth) (kidsOf[e.parentCode] = kidsOf[e.parentCode] || []).push(e.code); });
  Object.entries(kidsOf).forEach(([p, kids]) => {
    const v = kids.reduce((s, k) => s + (parseFloat(out[k]) || 0), 0);
    if (v > 0) out[p] = v; else delete out[p];
  });
  return out;
};
// ref = ค่าที่เครื่องนี้กำลังเขียน (ข้อมูลครบชุด) ใช้หายอดที่ไม่อยู่ในคอลัมน์ใด (ล็อก แก้บนจอไม่ได้ จึงเท่ากันทุกเครื่อง)
// เพราะค่าหลังรวมสองเครื่องมีคอลัมน์ปนกัน คิดส่วนนี้จากตัวมันเองไม่ได้ — ไม่ส่ง ref = ข้อมูลชุดเดียว ยอดคงเดิม
// server = ค่าบนเซิร์ฟเวอร์ก่อนรวม: อีกเครื่องลบคอลัมน์ของเดือนจนหมด ค่าคอลัมน์ของเราไม่มีที่อยู่ จึงยึดช่องเดียวของเครื่องนั้น
const rollupAdditions = (ad, extra = [], ref = ad, server = null) => {
  if (!ad || typeof ad !== "object" || Array.isArray(ad)) return ad;
  const colsOfRef = (m) => Array.isArray(ref?.[m]?.$columns) ? ref[m].$columns : Array.isArray(ref?.$columns) ? ref.$columns : [];
  const out = { ...ad };
  const rows = [...ACCOUNTS.map(a => a.code), ...(extra || []).filter(e => e && !e.parentCode).map(e => e.code)];
  Object.keys(ad).forEach(m => {
    const mo0 = ad[m];
    if (m.startsWith("$") || !mo0 || typeof mo0 !== "object" || Array.isArray(mo0)) return;
    const mo = { ...mo0 }, cols = Array.isArray(mo.$columns) ? mo.$columns : Array.isArray(ad.$columns) ? ad.$columns : [];
    rows.forEach(code => {
      const kids = (extra || []).filter(e => e && e.parentCode === code && (!e.addedInMonth || e.addedInMonth <= m));
      let v;
      if (kids.length) v = kids.reduce((s, k) => s + (parseFloat(mo[k.code]) || 0), 0);
      else if (cols.length && cols.some(c => `${code}:${c.id}` in mo)) v = monthColsTotal(monthRowBreakdown(ref, m, code, colsOfRef(m)).other, mo, code, cols);
      else if (!cols.length && server && colsOfRef(m).length) {
        colsOfRef(m).forEach(c => { delete mo[`${code}:${c.id}`]; });
        v = parseFloat(server[m]?.[code]) || 0;
      }
      else return;
      if (v) mo[code] = v; else delete mo[code];
    });
    out[m] = mo;
  });
  return out;
};
const buildCombinedBudget = (tenderCosts, additions) => {
  const combined = {};
  Object.entries(tenderCosts || {}).forEach(([k, v]) => { combined[k] = k.startsWith("$") ? v : withWaste(v); });
  Object.entries(additions || {}).forEach(([mKey, monthObj]) => {
    if (mKey.startsWith("$")) return;
    Object.entries(monthObj || {}).forEach(([code, val]) => {
      // ข้ามคีย์ meta ($…) และคีย์คอลัมน์ย่อย (code:colId) — ค่าเหล่านี้ถูก roll-up
      // เข้าไปในค่าธรรมดา (code) แล้ว การบวกอีกจะนับซ้ำ
      if (code.startsWith("$") || code.includes(":")) return;
      combined[code] = (parseFloat(combined[code]) || 0) + (parseFloat(val) || 0);
    });
  });
  return combined;
};
// ยอดเพิ่มของ Acc. Code ในเดือน m แยกตามคอลัมน์ของเดือนนั้น สำหรับชีตรายเดือนใน Excel
// ยอดรวมยึด "ค่าหลัก" (roll-up ที่บันทึกไว้ = ตัวเดียวกับชีตสรุป/งบของทุกฝ่าย) — ส่วนที่ไม่อยู่ใน
// คอลัมน์ใด (เช่นแถวที่มีรายการย่อย ซึ่งรายการย่อยกรอกเป็นช่องเดียว) แยกไว้ใน other
// (เดิมอ่านเฉพาะ code:colId ทำให้แถวที่มีรายการย่อยได้ 0 แล้วหายจากชีต และ TOTAL ต่ำกว่าสรุป)
const monthRowBreakdown = (additions, m, code, cols) => {
  const obj = (additions && additions[m]) || {};
  const plainRaw = parseFloat(obj[code]);
  if (!cols.length) { const total = isNaN(plainRaw) ? 0 : plainRaw; return { vals: [total], other: 0, total }; }
  const vals = cols.map(c => parseFloat(obj[`${code}:${c.id}`]) || 0);
  const sumCols = vals.reduce((s, v) => s + v, 0);
  const total = isNaN(plainRaw) ? sumCols : plainRaw;
  const other = roundCents(total - sumCols);
  return { vals, other, total };
};
const OTHER_COL_LABEL = "อื่น ๆ / รายการย่อย";
// ยอดเดือนของแถวที่มีคอลัมน์ = ยอดที่ไม่อยู่ในคอลัมน์ใด (other ของ monthRowBreakdown เช่นยอดที่บันทึกก่อนมีคอลัมน์)
// + ผลรวมคอลัมน์ — เดิมนับแค่คอลัมน์ ยอดเก่า 50,000 ขึ้น 0 บนจอ แล้วกดบันทึกยอดหาย (flows "QS ยอดก่อนแยกคอลัมน์")
const monthColsTotal = (other, obj, code, cols) => roundCents((parseFloat(other) || 0) + cols.reduce((s, c) => s + (parseFloat(obj?.[`${code}:${c.id}`]) || 0), 0));
const exportAccountList = (extraItems=[], hiddenAccounts=[], poEntries=null, plans=null) => {
  const list = [
    ...ACCOUNTS.filter(a => !hiddenAccounts.includes(a.code)),
    ...extraItems.filter(e => !e.parentCode).map(e => ({ code:e.code, name:e.name, group:e.group||"Other" })),
  ];
  if (!poEntries && !plans) return list;
  // รหัสที่มี PO/แผนผูกอยู่ แต่ไม่อยู่ในรายการแล้ว (เช่นลบรายการเพิ่มทิ้ง) — ต้องยังแสดงในหน้าบัญชี/Excel
  // ไม่งั้นยอด PO ของรหัสนั้นอยู่ในการ์ดรวม แต่ไม่มีแถวในตาราง → ผลรวมตารางไม่เท่าการ์ด
  const have = new Set(list.map(a => a.code)), orphans = [];
  [...(poEntries || []), ...(Array.isArray(plans) ? plans : [])].forEach(p => poItems(p).forEach(it => {
    if (!it.code || have.has(it.code) || !(parseFloat(it.amount) || 0)) return;
    have.add(it.code);
    const e = extraItems.find(x => x.code === it.code);
    orphans.push({ code: it.code, name: (e && e.name) || ORPHAN_NAME, group: "Other", orphan: true });
  }));
  return [...list, ...orphans];
};
const ORPHAN_NAME = "(รหัสนี้ไม่อยู่ในรายการแล้ว)";
// เซตของ Acc.Code ที่ยังมี PO ผูกอยู่ (ยอด ≠ 0)
const poCodeSet = (poEntries=[]) => { const s = new Set(); (poEntries||[]).forEach(p => poItems(p).forEach(it => { if (it.code && (parseFloat(it.amount)||0) !== 0) s.add(it.code); })); return s; };
// หน้าบัญชี/จัดซื้อ: ถ้า QS เผลอซ่อน Acc.Code ที่ยังมี PO อยู่ ต้องไม่ซ่อนในมุมมองเหล่านี้
// (ไม่งั้นยอด committed/งบของ code นั้นหายจากยอดรวมเงียบ ๆ) — คืนรายการ "ซ่อนได้จริง" คือที่ไม่มี PO
const hiddenSafeForPO = (hiddenAccounts=[], poEntries=[]) => { const withPO = poCodeSet(poEntries); return (hiddenAccounts||[]).filter(c => !withPO.has(c)); };
// ยอดคงเหลือของ 1 รหัส — สูตรกลางที่เดียวของทั้งแอป (หน้าจอ/Excel ใหม่ต้องเรียกตัวนี้ ห้ามลบเลขเอง · ESLint: tc/balance-in-core)
//   balance = "Balance Cost" = Tender Cost − Stock − Issue PO · pending = "Pending PO" = balance − แผน · variance = "ส่วนต่าง" (บัญชี) = Tender Cost − Issue PO
const codeBalance = (code, { budget = 0, poEntries = [], plans = [] } = {}) => {
  const sumItems = (list, field) => (list || []).reduce((s, p) => s + poItems(p).filter(it => it.code === code).reduce((a, it) => a + (parseFloat(it[field]) || 0), 0), 0);
  const b = parseFloat(budget) || 0, stock = sumItems(poEntries, "store"), committed = sumItems(poEntries, "amount"), planned = sumItems(plans, "amount");
  // ปัดสตางค์ทุกผลลัพธ์: 1,000.30 − 100.10 − 900.20 ใน JS = −0.00000000000011 → ไม่ปัดจะขึ้น "เกินงบ ฿0.00"
  return { budget: roundCents(b), stock: roundCents(stock), committed: roundCents(committed), planned: roundCents(planned),
    variance: roundCents(b - committed), balance: roundCents(b - stock - committed), pending: roundCents(b - stock - committed - planned) };
};
// สรุปงบข้างฟอร์ม PO/แผน (code = null คือทั้งโครงการ) · ฟอร์มแผนไม่หัก Stock ของแผนเอง เพราะ Stock นับจาก PO เท่านั้น — เจ้าของเลือก 2026-12-17
// ให้ตรงกับ Pending PO หลังบันทึก: งบ 100,000 · PO อื่น 40,000 Stock 5,000 · ใบนี้ 20,000 Stock 3,000 → แผน 35,000 · PO 32,000 (invariants: formBalance)
const formBalance = ({ budget = 0, code = null, otherPOs = [], formLines = [], isPlan = false } = {}) => {
  const mine = (formLines || []).filter(it => code == null || it.code === code), counted = isPlan ? mine.map(it => ({ ...it, store: "" })) : mine;
  const others = code == null ? projectBalance(budget, otherPOs) : codeBalance(code, { budget, poEntries: otherPOs });
  const own = counted.length ? [{ supplier: {}, items: counted.map(it => ({ rounds: [], ...it })) }] : [];   // items ว่าง migratePO จะเติมบรรทัดรหัสว่างให้
  const all = code == null ? projectBalance(budget, otherPOs, counted) : codeBalance(code, { budget, poEntries: [...(otherPOs || []), ...own] });
  return { budget: all.budget, stock: all.stock, other: others.committed, mine: projectBalance(0, [], mine).committed, balance: all.balance };
};
// "ต้องสั่งสุทธิ" ของบรรทัดในฟอร์ม = Take off − Stock บรรทัดนี้ − Stock/PO อื่น − แผนอื่น ของรหัสเดียวกัน (อิง Take off ไม่ใช่งบ QS)
// ปัดสตางค์ครั้งเดียวท้ายสุด: Take off 1,000.30 − 100.10 − 900.20 ใน JS = −0.00000000000011 → 0 ไม่ขึ้น "(เกิน) -0.00"
const netToOrder = (line, { otherPOs = [], otherPlans = [] } = {}) => {
  // ยังไม่เลือกรหัส: หักเฉพาะ Stock บรรทัดนี้ ไม่ไปหักบรรทัดรหัสว่างของ PO อื่น/ข้อมูลเก่า (invariants: netToOrder ไม่มีรหัส)
  if (!line?.code) return roundCents((parseFloat(line?.takeoff) || 0) - (parseFloat(line?.store) || 0));
  const own = { supplier: {}, items: [{ code: line?.code, store: line?.store, amount: "", rounds: [] }] };
  return codeBalance(line?.code, { budget: line?.takeoff, poEntries: [...(otherPOs || []), own], plans: otherPlans }).pending;
};
// ยอดของเข้ารายเดือนจากงวด (จอจัดซื้อ + ชีต Excel ใช้ตัวเดียวกัน) · ช่อง = { paid, recv, po, plan, poLate, planLate }
//   รับแล้ว = ยอดรับจริง ลงเดือนที่รับ · PO ยังไม่รับ = ยอดจริงที่กรอกไว้ ไม่มีใช้ยอดแผน · แผน = ยอดแผน
//   zeroOrder = รหัสที่มีรายการยอดสั่งปัดแล้วเป็น 0 แต่ยอดของรายการนั้นในเดือนใดเดือนหนึ่งปัดแล้วไม่เป็น 0 (ตรวจ PO) — กติกาเดียวกับแถว: 0.004 + 0.004 เดือนเดียว = 0.01 ติดป้าย
const incomingMonthCells = ({ poEntries = [], plans = [], today = todayStr() } = {}) => {
  const cells = {}, zeroOrder = new Set();
  const lateOf = (r) => !!(r.planDate && r.planDate < today && !r.actualDate);
  const bucket = (code, mk) => { const c = (cells[code] = cells[code] || {}); return (c[mk] = c[mk] || { paid: 0, recv: 0, po: 0, poLate: false, plan: 0, planLate: false }); };
  const walk = (list, isPlan) => (list || []).forEach(p => poItems(p).forEach(it => {
    if (!it.code) return;
    const mine = {}, add = (mk, a) => { mine[mk] = (mine[mk] || 0) + a; };
    (it.rounds || []).forEach(r => {
      if (isPlan) { const a = parseFloat(r.planAmount) || 0; if (!a) return; const mk = (r.planDate || p.date || "").slice(0, 7), c = bucket(it.code, mk); c.plan += a; if (lateOf(r)) c.planLate = true; add(mk, a); return; }
      if (roundReceived(r)) { const a = parseFloat(r.actualAmount) || 0; if (!a) return; const mk = r.actualDate.slice(0, 7), c = bucket(it.code, mk); if (roundPaid(p, r)) c.paid += a; else c.recv += a; add(mk, a); return; }
      const a = parseFloat(r.actualAmount) || parseFloat(r.planAmount) || 0; if (!a) return;
      const mk = (r.actualDate || r.planDate || p.date || "").slice(0, 7), c = bucket(it.code, mk); c.po += a; if (lateOf(r)) c.poLate = true; add(mk, a);
    });
    if (!hasCents(it.amount) && Object.values(mine).some(v => hasCents(v))) zeroOrder.add(it.code);
  }));
  walk(plans, true); walk(poEntries, false);
  return { cells, zeroOrder };
};
const incomingCellTotal = (c) => c ? c.paid + c.recv + c.po + c.plan : 0;
// ตาราง "ของเข้ารายเดือน" (จอจัดซื้อ + ชีต Excel ใช้ตัวเดียวกัน) · ยอดต่อรหัสจาก codeBalance (ปัดสตางค์)
//   แถว = กติกาบัญชี acctRowShown (งบ · PO · Stock · แผน) หรือมีเดือนใดเดือนหนึ่งที่ยอดของเข้าปัดสตางค์แล้วไม่เป็น 0
//   (ดูทีละเดือน ไม่ใช่ผลรวม — +1,000 ต.ค. กับ −1,000 พ.ย. ต้องขึ้นแถว) · ผู้ใช้ตัดสิน 2026-12-16 (audit: "ท้ายตารางแต่ละเดือน = เงินในงวดทุกรหัส")
const incomingTable = ({ tenderCosts = {}, additions = {}, extraItems = [], hiddenAccounts = [], poEntries = [], plans = [], today = todayStr() } = {}) => {
  const { cells, zeroOrder } = incomingMonthCells({ poEntries, plans, today });
  const months = [...new Set(Object.values(cells).flatMap(c => Object.keys(c)))].filter(Boolean).sort();
  const hasMonth = (code) => months.some(mk => hasCents(incomingCellTotal(cells[code]?.[mk])));
  const combined = buildCombinedBudget(tenderCosts, additions);
  const list = exportAccountList(extraItems, hiddenSafeForPO(hiddenAccounts, poEntries), poEntries, plans);
  const have = new Set(list.map(a => a.code));
  // รหัสที่มีแต่รายการยอดสั่ง 0 ไม่อยู่ในรายการบัญชี (รายการตัดรหัสที่ยอด PO เป็น 0) → เติมจากงวด
  const extraCodes = Object.keys(cells).filter(c => c && !have.has(c) && hasMonth(c)).map(code =>
    ({ code, name: ACCOUNTS.find(a => a.code === code)?.name || extraItems.find(e => e.code === code)?.name || ORPHAN_NAME }));
  // แถวที่เติมจากงวดไม่ดึงงบกลับมา (ผู้ใช้ตัดสิน 2026-12-16 Option ข): รหัสที่ QS ซ่อนไว้ งบ 103,000 + PO ยอดสั่ง 0 มีงวด 5,000 → Tender "-" ช่องเดือน 5,000
  const extraSet = new Set(extraCodes.map(a => a.code));
  const rows = [...list, ...extraCodes]
    .map(a => ({ code: a.code, name: a.name, zeroOrder: zeroOrder.has(a.code), ...codeBalance(a.code, { budget: extraSet.has(a.code) ? 0 : combined[a.code], poEntries, plans }) }))
    .filter(r => acctRowShown(r) || hasMonth(r.code));
  return { rows, cells, months };
};
// ตัวเลขสรุปของโครงการสำหรับการ์ดหน้ารายการโครงการ — สูตรเดียวกับการ์ดสรุปหน้าบัญชี
// (งบรวม = เฉพาะรหัสระดับบน, ผูกพัน = มูลค่า PO ทั้งหมด, ต้องจ่ายเดือนนี้ = คงเหลือถึงเดือนนี้ รวมค้างจ่าย)
const projectSummary = ({ tenders = {}, additions = {}, extra = [], hidden = [], po = [] }) => {
  const combined = buildCombinedBudget(tenders || {}, additions || {});
  const effHidden = hiddenSafeForPO(hidden || [], po || []);
  const codes = [...ACCOUNTS.filter(a => !effHidden.includes(a.code)).map(a => a.code), ...(extra || []).filter(e => !e.parentCode).map(e => e.code)];
  const budget = codes.reduce((s, c) => s + (parseFloat(combined[c]) || 0), 0);
  const committed = (po || []).reduce((s, p) => s + poTotal(p), 0);
  // ต้องจ่ายเดือนนี้ (รวมค้าง) — สูตรเดียวกับหน้าบัญชี: ไม่นับของที่เลยวันแผนแล้วแต่ยังไม่เข้า (ยังไม่ต้องจ่าย)
  const thisMonth = todayStr().slice(0, 7), today = todayStr();
  const dueNow = (po || []).flatMap(poPayLines)
    .filter(l => l.month && l.month <= thisMonth && !(!l.received && !l.paid && l.payDate && l.payDate < today))
    .reduce((s, l) => s + Math.max(0, (l.amount || 0) - (l.paidAmount || 0)), 0);
  const late = (po || []).filter(p => incomingStatus(p) === "late").length;
  const overCodes = codes.filter(c => { const b = parseFloat(combined[c]) || 0; const u = (po || []).reduce((s, p) => s + poAmountForCode(p, c), 0); return isOverBudget(b, u); }).length;
  return { budget, committed, pct: budget > 0 ? committed / budget * 100 : 0, dueNow, poCount: (po || []).length, late, overCodes };
};

export { hasCents, qsRowShown, qsMonthRowShown, acctRowShown, incomingTable, incomingCellTotal, isOverBudget, budgetVariance, ACCOUNTS, GROUPS, PO_STATUS, PO_STATUS_TH, poStatusLabel, STATUS_CLR, STATUS_BG, GRP_COLORS, applyAccountList, _EXTRA_ITEMS, setExtraRegistry, accountOf, codeText, APP_VERSION, APP_CHANGELOG, appBuild, appBuildLabel, appBuildDetail, changelogText, buildFromHtml, extraCodeError, renameProjectCode, migrateAccountCodes, todayStr, UnsavedGuard, DialogStore, uiAlert, uiConfirm, uiPrompt, leaveIfDirty, addDays, DEFAULT_CREDIT_DAYS, isNewPO, migratePO, poItems, poTotal, poAmountForCode, takeoffPctOf, hasTypedPct, linePct, poSupplier, poSupplierName, poSupplierText, poSupplierLabel, poNumbersLabel, itemSupplierName, poSuppliers, poRounds, poDeliveries, roundPayDate, roundReceived, roundPaid, itemOrdered, itemReceived, itemEntered, itemRemaining, HISTORY_ICON, historyEntry, poHistory, poLastUpdate, withHistory, relativeTime, uiLocale, formatDateTime, poReceivedDates, poPaidDate, roundDueForecast, poNextDueDate, fmtDate, PayDateText, poPayLines, poPaidAmount, itemPaidAmount, poBilledAmount, PO_STAGES, poStage, poStageLabel, isPOLocked, canEditPO, normPoNo, normSupplier, suppliersLookAlike, supplierCounts, similarSupplier, farFromPODate, poDataContext, poDataIssues, unusualAmountIssues, deliveryStatus, incomingStatus, paymentStatus, INCOMING_LABEL, INCOMING_CLR, INCOMING_BG, PAYMENT_LABEL, PAYMENT_CLR, PAYMENT_BG, PAYMENT_TYPE_CLR, PAYMENT_TYPE_BG, creditTermDays, INCOMING_LABEL_EN, PAYMENT_LABEL_EN, incLabel, payLabel, payTypeLabelT, fmt, fmtZ, fmt0, fmtK, monthShortLabel, uid, T, _LANG, _langSubs, t, inThai, setLang, toggleLang, useLang, FAB_SIZE, FAB_GAP, BNAV_H, bnavH, BOTTOM, GLOBAL_CSS, monthAddValue, WASTE_RATE, WASTE_LBL, roundCents, wasteOf, withWaste, rollupTenders, rollupAdditions, buildCombinedBudget, monthRowBreakdown, monthColsTotal, OTHER_COL_LABEL, exportAccountList, ORPHAN_NAME, poCodeSet, hiddenSafeForPO, codeBalance, formBalance, netToOrder, projectBalance, projectSummary };
