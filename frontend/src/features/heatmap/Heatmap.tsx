import { useState, useMemo } from "react";
import {
  attending,
  fmt,
  clock,
  minute,
  type Span,
} from "../../../../packages/availability-engine/index";
import type { Row } from "../availability/Planner";
import { Modal } from "../../components/ui";
import { Grid2x2 } from "lucide-react";
export function Heatmap({ rows, windows }: { rows: Row[]; windows: Span[] }) {
  const [step, change] = useState(60),
    [open, set] = useState(false),
    [selected, show] = useState<number>();
  const grid = useMemo(() => {
    if (!open || !windows.length) return [];
    const people = windows.map((_, i) =>
      rows.map((r) => ({ id: r.id, free: r.cells[i].free })),
    );
    return Array.from(
      {
        length: Math.ceil((windows[0].end - windows[0].start) / minute / step),
      },
      (_, j) =>
        windows.map((w, i) => {
          const start = w.start + j * step * minute,
            end = Math.min(w.end, start + step * minute);
<<<<<<< HEAD
          return {
            start,
            end,
            index: i,
            ids: attending(people[i], { start, end }),
          };
=======
          return { start, end, ids: attending(people[i], { start, end }) };
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
        }),
    );
  }, [open, windows, rows, step]);
  const active = selected
    ? grid.flat().find((x) => x.start === selected)
    : null;
  return (
    <section className="card pad">
      <details onToggle={(e) => set(e.currentTarget.open)}>
        <summary>
          <Grid2x2 />
          Bản đồ nhiệt
        </summary>
        <div className="line justify-between">
          <p>Số người rảnh trọn từng ô</p>
          <select
            className="max-w-32"
            aria-label="Độ phân giải"
            value={step}
            onChange={(e) => change(+e.target.value)}
          >
            {[15, 30, 60].map((n) => (
              <option key={n} value={n}>
                {n} phút
              </option>
            ))}
          </select>
        </div>
        <div className="scroll heat">
          <table>
            <thead>
              <tr>
                <th>Giờ</th>
                {windows.map((w) => (
                  <th key={w.start}>{fmt(w.start, "dd/MM")}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {grid.map((line) => (
                <tr key={line[0].start}>
                  <td>{clock(line[0].start)}</td>
                  {line.map(({ start, end, ids }) => {
                    const density = ids.length / Math.max(rows.length, 1);
                    const tip =
                      fmt(start, "dd/MM HH:mm") +
                      " – " +
                      clock(end) +
                      " · " +
                      ids.length +
                      "/" +
                      rows.length +
                      " rảnh";
                    return (
                      <td key={start}>
                        <button
                          title={tip}
                          aria-label={tip}
                          aria-pressed={selected === start}
                          style={{
                            backgroundColor:
                              "color-mix(in srgb, var(--heat) " +
                              (8 + 90 * density) +
                              "%, var(--paper))",
                            color: density > 0.58 ? "white" : "var(--text)",
                          }}
                          onClick={() => show(start)}
                        >
                          {ids.length}/{rows.length}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      {active && (
        <Modal
          title={fmt(active.start, "dd/MM HH:mm") + " – " + clock(active.end)}
          close={() => show(undefined)}
        >
          <h3>
            Rảnh · {active.ids.length}/{rows.length}
          </h3>
          <p>
            {rows
              .filter((r) => active.ids.includes(r.id))
              .map((x) => x.name)
              .join(", ") || "Không có"}
          </p>
<<<<<<< HEAD
          <h3>Bận</h3>
          <p>
            {rows
              .filter(
                (r) =>
                  r.cells[active.index].status && !active.ids.includes(r.id),
              )
              .map((x) => x.name)
              .join(", ") || "Không có"}
          </p>
          {rows.some((r) => !r.cells[active.index].status) && (
            <p>
              Không có dữ liệu ·{" "}
              {rows
                .filter((r) => !r.cells[active.index].status)
                .map((r) => r.name)
                .join(", ")}
            </p>
          )}
=======
          <h3>Bận hoặc chưa rõ</h3>
          <p>
            {rows
              .filter((r) => !active.ids.includes(r.id))
              .map((x) => x.name)
              .join(", ") || "Không có"}
          </p>
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
        </Modal>
      )}
    </section>
  );
}
