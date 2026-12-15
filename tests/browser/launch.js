// ใช้ Chromium ของ Playwright ถ้ามี ไม่มีก็ใช้ Google Chrome ในเครื่อง
const { chromium } = require("playwright");
module.exports = () => chromium.launch().catch(() => chromium.launch({ channel: "chrome" }));
