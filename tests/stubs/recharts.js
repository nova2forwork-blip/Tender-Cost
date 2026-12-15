import { createElement as h } from "react";
const Box = ({ children }) => h("div", { "data-chart": 1 }, children);
const Nil = () => null;
export const ResponsiveContainer = Box, BarChart = Box, PieChart = Box;
export const Bar = Nil, XAxis = Nil, YAxis = Nil, Tooltip = Nil, Cell = Nil, Pie = Nil, Legend = Nil, CartesianGrid = Nil;
