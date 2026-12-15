// เก็บชีตไว้ใน window.__SHEETS (แถวดิบ) และ window.__WS (ช่องหลังจัดรูปแบบ) แทนการเขียนไฟล์ Excel
export const SHEETS = (globalThis.__SHEETS = globalThis.__SHEETS || []);
const put = (ws, rows, r0 = 0, c0 = 0) => rows.forEach((row, r) => (row || []).forEach((v, c) => { ws[`${c0 + c},${r0 + r}`] = { v, t: typeof v === "number" ? "n" : "s" }; }));
export const utils = {
  book_new: () => ({ Sheets: {}, SheetNames: [] }),
  aoa_to_sheet: (rows) => {
    SHEETS.push(rows); const ws = {}; (globalThis.__WS = globalThis.__WS || []).push(ws); put(ws, rows);
    ws["!ref"] = `0,0:${Math.max(...rows.map(r => (r || []).length))},${rows.length}`; return ws;
  },
  book_append_sheet: (wb, ws, name) => { wb.SheetNames.push(name); Object.defineProperty(ws, "__name", { value: name }); },   // ชื่อชีต ไว้ตามสูตรข้ามชีต
  encode_cell: ({ r, c }) => `${c},${r}`,
  encode_col: (c) => { let s = ""; for (let n = c + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; },   // ตัวอักษรจริง (A, B, …, AA) ให้สูตรอ่านได้
  sheet_add_aoa: (ws, rows, o) => { const { r = 0, c = 0 } = (o && o.origin) || {}; put(ws, rows, r, c); return ws; },
  encode_range: () => "A1:A1",
  decode_range: () => ({ s: { r: 0, c: 0 }, e: { r: 0, c: 0 } }),
};
export const writeFile = () => {};
