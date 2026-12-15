import { createElement as h } from "react";
const Box = ({ children }) => h("div", { "data-chart": 1 }, children);
const Nil = () => null;
// BarChart เก็บข้อมูลแท่งไว้ใน data-bars ให้เทสต์ตรวจว่ากลุ่มไหนขึ้นกราฟ (ภาพจริงตรวจด้วย recharts จริงแยกต่างหาก)
const Bars = ({ children, data }) => h("div", { "data-chart": 1, "data-bars": JSON.stringify(data || []) }, children);
export const ResponsiveContainer = Box, BarChart = Bars, PieChart = Box;
export const Bar = Nil, XAxis = Nil, YAxis = Nil, Tooltip = Nil, Cell = Nil, Pie = Nil, Legend = Nil, CartesianGrid = Nil;
