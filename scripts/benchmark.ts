import { performance } from "node:perf_hooks";
import { common, minute } from "../packages/availability-engine/index.js";
const people = Array.from({ length: 100 }, (_, i) => ({
  id: String(i),
  free: Array.from({ length: 12 }, (_, j) => ({
    start: (j * 120 + (i % 40)) * minute,
    end: (j * 120 + 110) * minute,
  })),
}));
const timings = [];
for (let n = 0; n < 40; n++) {
  const t = performance.now();
  const slots = common(people, 60, 50, ["1"]);
  if (slots[0]?.ids.length !== 100) throw Error("Unexpected ranking");
  timings.push(performance.now() - t);
}
console.log(
  "100 members x 12 intervals, 40 runs, p95 ms",
  timings.sort((a, b) => a - b)[37].toFixed(2),
);
