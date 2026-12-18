import { useEffect, useRef, memo, useCallback } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { motion } from "motion/react";
import { Avatar, Marker } from "../../components/motion";
import { Heatmap } from "../heatmap/Heatmap";
import { Results, CellDetail, labels as status, icons } from "./Results";
import { keepPreviousData } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  type ColumnDef,
} from "@tanstack/react-table";
import {
  type Span,
  fmt,
  at,
  day,
  minute,
  windowOf,
} from "../../../../packages/availability-engine/index";
import { search } from "../../../../packages/shared-types/index";
<<<<<<< HEAD
import { api, useSession } from "../../services/api";
import { Button, Modal, ErrorState, Loading } from "../../components/ui";
import { toast } from "sonner";
type Cell = {
  status: keyof typeof status | null;
  unavailable?: "private" | "missing";
=======
import { api, write, useSession } from "../../services/api";
import { Button, Modal, ErrorState, Loading } from "../../components/ui";
import { toast } from "sonner";
type Cell = {
  status: keyof typeof status;
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
  busy: Span[];
  free: Span[];
  longest: number;
  details: (Span & { title: string; location: string; notes: string })[];
};
export type Row = {
  id: string;
  name: string;
  updated?: string;
  role: string;
  cells: Cell[];
};
<<<<<<< HEAD
type Match = Span & { ids: string[]; missing: string[]; unavailable: string[] };
const weekday = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  weekday: "long",
});
function DayHeader({ start }: { start: number }) {
  const isoDay = Number(fmt(start, "i"));
  const full = isoDay === 7 ? "Chủ nhật" : "Thứ " + (isoDay + 1);
  return (
    <>
      <span className="weekday" data-weekend={isoDay >= 6}>
        {full}
      </span>
      <b>{fmt(start, "dd/MM")}</b>
    </>
  );
}
=======
type Match = Span & { ids: string[]; missing: string[] };
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
const presets = [
  "06:00–12:00",
  "12:00–18:00",
  "18:00–23:00",
  "00:00–06:00",
  "00:00–00:00",
];
const StateCell = memo(function StateCell({
  cell,
  selected,
  onSelect,
  id,
  date,
}: {
  cell: Cell;
  selected: boolean;
  id: string;
  date: string;
  onSelect: (id: string, date: string) => void;
}) {
<<<<<<< HEAD
  if (!cell.status)
    return (
      <span className="access-note">
        {cell.unavailable === "private" ? "Không chia sẻ" : "Không có dữ liệu"}
      </span>
    );
=======
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
  const Icon = icons[cell.status];
  return (
    <button
      className={cell.status}
      aria-pressed={selected}
<<<<<<< HEAD
      title={status[cell.status] + " · Liên tục " + cell.longest + " phút"}
=======
      title={
        status[cell.status] +
        (cell.status === "unknown"
          ? ""
          : " · Liên tục " + cell.longest + " phút")
      }
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
      onClick={() => onSelect(id, date)}
    >
      <span key={cell.status}>
        <Icon />
      </span>
      {status[cell.status]}
    </button>
  );
});
export function Planner({
  group,
  render,
}: {
  group: string;
  render: (rows: Row[]) => ReactNode;
}) {
  const today = fmt(Date.now()),
    key = "slots-" + useSession((s) => s.session!.user.id);
  const [args, apply] = useState({
    from: today,
    to: fmt(at(today) + 6 * day),
    a: "08:00",
    b: "22:00",
    threshold: 1,
    min: 60,
    required: [] as string[],
  });
  const [draft, update] = useState(args),
    [fav, favorites] = useState<string[]>(
      JSON.parse(localStorage.getItem(key) || "[]"),
    ),
    [filter, set] = useState(""),
    [role, limit] = useState(""),
    [detail, show] = useState<{ id: string; date: string }>(),
    [focus, selectDay] = useState(today),
    [all, every] = useState(false),
    [appliedAll, setAppliedAll] = useState(false);
  const q = useQuery({
    queryKey: ["search", group, args],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const data: { rows: Row[]; windows: Span[]; matches: Match[] } =
        await api("groups/" + group + "/search", args);
      return { ...data, criteria: args };
    },
  });
  const {
    rows = [],
    windows = [],
    matches: rawMatches = [],
    criteria = args,
  } = q.data || {};
  const matches = appliedAll
    ? rawMatches.filter((x) => x.ids.length === rows.length)
    : rawMatches;
  const activeIndex = Math.max(
    0,
    windows.findIndex((w) => fmt(w.start) === focus),
  );
  const active = windows[activeIndex];
<<<<<<< HEAD
  const member = q.isError ? undefined : rows.find((r) => r.id === detail?.id);
=======
  const member = rows.find((r) => r.id === detail?.id);
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
  const index = windows.findIndex((w) => fmt(w.start) === detail?.date);
  const criteriaValid =
    search.safeParse(draft).success &&
    draft.min * minute <=
      windowOf(draft.from, draft.a, draft.b).end - at(draft.from, draft.a);
  useEffect(() => {
    if (!criteriaValid) return;
    const timer = setTimeout(() => {
      setAppliedAll(all);
      apply({ ...draft, threshold: all ? 1 : draft.threshold });
    }, 300);
    return () => clearTimeout(timer);
  }, [draft, all, criteriaValid]);
  const inspect = useCallback((id: string, date: string) => {
    selectDay(date);
    show({ id, date });
  }, []);
  const columns: ColumnDef<Row>[] = [
    {
      accessorKey: "name",
      header: "Thành viên",
      cell: ({ row: { original: r } }) => (
        <div className="line">
          <Avatar name={r.name} />
          <div>
            <b>{r.name}</b>
            <small>
              {r.updated
                ? fmt(new Date(r.updated), "dd/MM HH:mm")
                : "Chưa cập nhật"}
            </small>
          </div>
        </div>
      ),
    },
    ...windows.map((w, i) => ({
      id: String(i),
      header: () => (
        <button
<<<<<<< HEAD
          aria-label={
            weekday.format(w.start) + ", " + fmt(w.start, "dd/MM/yyyy")
          }
=======
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
          aria-pressed={i === activeIndex}
          className={fmt(w.start) === today ? "now" : ""}
          onClick={() => selectDay(fmt(w.start))}
        >
<<<<<<< HEAD
          <DayHeader start={w.start} />
=======
          {fmt(w.start, "dd/MM")}
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
        </button>
      ),
      cell: ({ row: { original: r } }: { row: { original: Row } }) => (
        <StateCell
          cell={r.cells[i]}
          selected={detail?.id === r.id && index === i}
          id={r.id}
          date={fmt(w.start)}
          onSelect={inspect}
        />
      ),
    })),
  ];
  const table = useReactTable({
    autoResetPageIndex: false,
    getRowId: (r) => r.id,
    data: rows.filter(
      (r) =>
        r.name.toLowerCase().includes(filter.toLowerCase()) &&
        (!role || r.role === role),
    ),
    columns,
    getCoreRowModel: getCoreRowModel(),
  });
  const scroll = useRef<HTMLDivElement>(null);
  const visible = table.getRowModel().rows;
  const virtual = useVirtualizer({
    count: visible.length,
    getScrollElement: () => scroll.current,
    estimateSize: () => 66,
    overscan: 7,
    enabled: visible.length > 50,
  });
  const items = virtual.getVirtualItems();
  const start = items[0]?.start || 0,
    end = items.length
      ? virtual.getTotalSize() - items[items.length - 1].end
      : 0;
  const display = items.length ? items.map((x) => visible[x.index]) : visible;
  const slot = draft.a + "–" + draft.b;
  function run() {
    if (
      !search.safeParse(draft).success ||
      draft.min * minute >
        windowOf(draft.from, draft.a, draft.b).end - at(draft.from, draft.a)
    )
      return toast.error("Chọn tối đa 62 ngày và thời lượng vừa khung giờ");
    setAppliedAll(all);
    apply({ ...draft, threshold: all ? 1 : draft.threshold });
  }
  const choose = (i: number) => {
    const d = at(draft.from || today);
    if (i === 2) {
      const first = fmt(d).slice(0, 7) + "-01",
        next = new Date(first + "T00:00:00Z");
      next.setUTCMonth(next.getUTCMonth() + 1);
      update({ ...draft, from: first, to: fmt(+next - day) });
    } else update({ ...draft, to: fmt(d + (i ? 6 : 0) * day) });
  };
  return (
    <>
      <section className="card pad stack groupfilters">
        <div className="line flex-wrap range-bar">
          {["Ngày", "Tuần", "Tháng"].map((s, i) => (
            <Button
              key={s}
              aria-pressed={
                !!draft.from &&
                !!draft.to &&
                (i === 0
                  ? draft.from === draft.to
                  : i === 1
                    ? at(draft.to) - at(draft.from) === 6 * day
                    : draft.from.endsWith("-01") &&
                      at(draft.to) - at(draft.from) >= 27 * day)
              }
              onClick={() => choose(i)}
            >
              {s}
            </Button>
          ))}
<<<<<<< HEAD
=======
          <Button
            className="ml-auto"
            onClick={() => write("confirm", { date: args.from, days: 1 })}
          >
            Xác nhận {fmt(at(args.from), "dd/MM")}
          </Button>
          <Button
            onClick={() => write("confirm", { date: args.from, days: 7 })}
          >
            Xác nhận 7 ngày
          </Button>
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run();
          }}
        >
          <div className="chips">
            {presets.map((x, i) => (
              <button
                type="button"
                key={x}
                title={x}
                aria-pressed={slot === x}
                onClick={() => {
                  const [a, b] = x.split("–");
                  update({ ...draft, a, b });
                }}
              >
                {slot === x && <Marker id="timeSlot" />}
                {["Sáng", "Chiều", "Tối", "Đêm", "Cả ngày"][i]}
              </button>
            ))}
          </div>
          <div className="filters">
            {(["from", "to", "a", "b", "min", "threshold"] as const).map(
              (k, i) => (
                <label key={k}>
                  {
                    [
                      "Từ ngày",
                      "Đến ngày",
                      "Từ giờ",
                      "Đến giờ",
                      "Tối thiểu (phút)",
                      "Ít nhất (người)",
                    ][i]
                  }
                  <input
                    type={i < 2 ? "date" : i < 4 ? "time" : "number"}
                    required
                    min={i >= 4 ? 1 : undefined}
                    disabled={k === "threshold" && all}
                    list={i === 4 ? "durations" : undefined}
                    value={draft[k] || ""}
                    onChange={(e) =>
                      update({
                        ...draft,
                        [k]: i < 4 ? e.target.value : +e.target.value,
                      })
                    }
                  />
                </label>
              ),
            )}
          </div>
          {!criteriaValid && (
            <p role="alert" className="danger">
              Kiểm tra khoảng ngày (tối đa 62 ngày) và số phút liên tục trong
              khung giờ.
            </p>
          )}
          <datalist id="durations">
            {[15, 30, 60, 90, 120, 180, 240].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </datalist>
          <div className="line flex-wrap">
            <select
              className="max-w-52"
              aria-label="Khung giờ"
              value={slot}
              onChange={(e) => {
                const [a, b] = e.target.value.split("–");
                update({ ...draft, a, b });
              }}
            >
              {![...presets, ...fav].includes(slot) && (
                <option value={slot}>Tùy chỉnh</option>
              )}
              {[...presets, ...fav].map((s, i) => (
                <option key={s} value={s}>
                  {["Sáng", "Chiều", "Tối", "Đêm", "Cả ngày"][i] || "★"} {s}
                </option>
              ))}
            </select>
            {!presets.includes(slot) && (
              <Button
                type="button"
                onClick={() => {
                  const v = fav.includes(slot)
                    ? fav.filter((x) => x !== slot)
                    : [...fav, slot];
                  favorites(v);
                  localStorage.setItem(key, JSON.stringify(v));
                }}
              >
                {fav.includes(slot) ? "Bỏ yêu thích" : "Lưu khung giờ"}
              </Button>
            )}
            <label>
              <input
                type="checkbox"
                checked={all}
                onChange={(e) => every(e.target.checked)}
              />{" "}
              Tất cả cùng rảnh
            </label>
            <Button className="ml-auto" variant="default">
              Tìm giờ rảnh
            </Button>
          </div>
          <details>
            <summary>Thành viên bắt buộc ({draft.required.length})</summary>
            <div className="line flex-wrap">
              {rows.map((r) => (
                <label key={r.id}>
                  <input
                    type="checkbox"
                    checked={draft.required.includes(r.id)}
                    onChange={(e) =>
                      update({
                        ...draft,
                        required: e.target.checked
                          ? [...draft.required, r.id]
                          : draft.required.filter((id) => id !== r.id),
                      })
                    }
                  />
                  {r.name}
                </label>
              ))}
            </div>
          </details>
        </form>
      </section>
      {q.isLoading ? (
        <Loading rows={6} />
      ) : q.isError ? (
        <ErrorState retry={q.refetch} />
      ) : (
        <>
          <section className="card pad stack">
            <h2>
              Bảng bận/rảnh · {criteria.a} – {criteria.b} · {criteria.min} phút
            </h2>
            {active && (
              <>
                <div className="line justify-between">
                  <b>Thống kê ngày {fmt(active.start, "dd/MM")}</b>
                  <small role="status">
                    {q.isFetching ? "Đang tính…" : "Chọn cột để đổi ngày"}
                  </small>
                </div>
                <div className="stats">
                  {(Object.keys(status) as (keyof typeof status)[]).map((k) => {
                    const Icon = icons[k],
                      count = rows.filter(
                        (r) => r.cells[activeIndex].status === k,
                      ).length;
                    return (
                      <div key={k} className={k}>
                        <Icon />
                        {status[k]}
                        <motion.b
                          key={count}
                          initial={{ opacity: 0, y: 3 }}
                          animate={{ opacity: 1, y: 0 }}
                        >
                          {count}
                        </motion.b>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
            <div className="pair">
              <input
                placeholder="Tìm thành viên"
                value={filter}
                onChange={(e) => set(e.target.value)}
              />
              <select
                aria-label="Vai trò"
                value={role}
                onChange={(e) => limit(e.target.value)}
              >
                <option value="">Mọi vai trò</option>
                <option value="owner">Chủ nhóm</option>
                <option value="admin">Quản trị viên</option>
                <option value="member">Thành viên</option>
              </select>
            </div>
            <div
              className="scroll matrix"
              ref={scroll}
              aria-busy={q.isFetching}
              onPointerOver={(e) => {
                const cell = (e.target as Element).closest(
                  "td,th",
                ) as HTMLTableCellElement | null;
                if (cell) {
                  const table = e.currentTarget;
                  if (table.dataset.column === String(cell.cellIndex)) return;
                  table.dataset.column = String(cell.cellIndex);
                  table
                    .querySelectorAll(".col-focus")
                    .forEach((x) => x.classList.remove("col-focus"));
                  table
                    .querySelectorAll(
                      "tr > :nth-child(" + (cell.cellIndex + 1) + ")",
                    )
                    .forEach((x) => x.classList.add("col-focus"));
                }
              }}
              onPointerLeave={(e) => {
                delete e.currentTarget.dataset.column;
                e.currentTarget
                  .querySelectorAll(".col-focus")
                  .forEach((x) => x.classList.remove("col-focus"));
              }}
            >
              <table>
                <thead>
                  {table.getHeaderGroups().map((h) => (
                    <tr key={h.id}>
                      {h.headers.map((x) => (
                        <th key={x.id}>
                          {flexRender(
                            x.column.columnDef.header,
                            x.getContext(),
                          )}
                        </th>
                      ))}
                    </tr>
                  ))}
                </thead>
                <tbody>
                  {start > 0 && (
                    <tr aria-hidden>
                      <td style={{ height: start }} />
                    </tr>
                  )}
                  {display.map((r) => (
                    <tr key={r.id}>
                      {r.getVisibleCells().map((c) => (
<<<<<<< HEAD
                        <td
                          key={c.id}
                          className={
                            c.column.id === String(activeIndex)
                              ? "chosen-column"
                              : undefined
                          }
                        >
=======
                        <td key={c.id}>
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
                          {flexRender(c.column.columnDef.cell, c.getContext())}
                        </td>
                      ))}
                    </tr>
                  ))}
                  {end > 0 && (
                    <tr aria-hidden>
                      <td style={{ height: end }} />
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {!table.getRowModel().rows.length && (
              <p>Không tìm thấy thành viên</p>
            )}
<<<<<<< HEAD
            <p>Bộ lọc thành viên chỉ thay đổi bảng.</p>
=======
            <p>
              Bộ lọc thành viên chỉ thay đổi bảng. Lịch chưa xác nhận đủ ngày sẽ
              hiển thị “Chưa rõ”.
            </p>
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
          </section>

          <Results matches={matches} rows={rows} />
          <Heatmap rows={rows} windows={windows} />
        </>
      )}
      {render(rows)}
      {detail && (
        <Modal title="Chi tiết khung giờ" close={() => show(undefined)}>
          {member && index >= 0 ? (
            <CellDetail row={member} index={index} w={windows[index]} />
          ) : (
            <p>Không còn dữ liệu cho ngày này.</p>
          )}
        </Modal>
      )}
    </>
  );
}
