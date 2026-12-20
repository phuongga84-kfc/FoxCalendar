import { useState, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Trash2, RotateCcw } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Button, Modal, Loading, ErrorState } from "../../components/ui";
import { api, scheduleSync } from "../../services/api";
import { day, fmt, at } from "../../../../packages/availability-engine/index";
import type { Item } from "../../../../packages/shared-types/index";
import { monday } from "./week";
import "./manage.css";

type Dates = { from: string; to: string };
type Entry = Pick<
  Item,
  "id" | "title" | "start" | "end" | "kind" | "repeat"
> & { expires?: number };
type Preview = {
  token: string;
  rows: Entry[];
  count: number;
  recurring: number;
  outside: boolean;
  full: boolean;
};
const key = (x: Entry) => x.id + "@" + x.start;
const label = (x: Entry) =>
  fmt(x.start, "dd/MM/yy HH:mm") +
  " – " +
  fmt(x.end, fmt(x.start) === fmt(x.end) ? "HH:mm" : "dd/MM/yy HH:mm");
const report = (e: unknown) =>
  toast.error(
    e instanceof TypeError
      ? "Mất kết nối. Kiểm tra lại lịch trước khi thử lại."
      : (e as Error).message,
  );
async function restore(ids: string[]) {
  const result = await api("bulk-restore", { ids });
  toast.dismiss("bulk-undo");
  toast.success("Đã khôi phục " + result.count + " mục");
  await scheduleSync();
}
export function Manage({
  initial,
  pick,
  initialScope,
  close,
}: {
  initial: Dates;
  pick?: Item;
  initialScope?: string;
  close: () => void;
}) {
  const [dates, setDates] = useState(initial),
    { from, to } = dates;
  const [mode, switchTo] = useState("Chọn nhiều"),
    trash = mode === "Thùng rác",
    manual = mode === "Chọn nhiều";
  const [scope, scopeAs] = useState(initialScope || "one"),
    [term, search] = useState(""),
    [kind, category] = useState("");
  const [flags, filter] = useState({
    busy: false,
    single: false,
    cross: !!pick,
  });
  const [chosen, select] = useState(new Set(pick ? [key(pick)] : []));
  const [preview, show] = useState<Preview>(),
    [confirm, ask] = useState(false),
    [confirmed, agree] = useState(false);
  const [pending, wait] = useState(false),
    lock = useRef(false);
  const valid = from && to && from <= to && at(to) - at(from) <= 365 * day;
  const query = useQuery<Entry[]>({
    queryKey: trash ? ["trash"] : ["events", dates],
    queryFn: () =>
      api(trash ? "events/trash" : "events?" + new URLSearchParams(dates)),
    enabled: trash || !!valid,
  });
  const entries = query.data || [];
  const rows = entries.filter(
    (x) =>
      trash ||
      ((flags.cross || (x.start >= at(from) && x.end <= at(to) + day)) &&
        (!flags.busy || (x as Item).busy) &&
        (!flags.single || x.repeat === "none") &&
        (!kind || kind === x.kind) &&
        x.title.toLowerCase().includes(term.toLowerCase())),
  );
  const selected = rows.filter((x) => chosen.has(key(x)));
  const targets = manual || trash ? selected : rows;
  const args = {
    ...dates,
    scope,
    term,
    kind,
    ...flags,
    selected: manual
      ? selected.map(({ id, start }) => ({ id, start }))
      : undefined,
  };
  const ids = selected.map((x) => x.id);
  function reset() {
    select(new Set());
    show(undefined);
    agree(false);
    ask(false);
  }
  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    try {
      await action();
    } catch (e) {
      report(e);
      show(undefined);
      ask(false);
      agree(false);
      void scheduleSync().catch(() => {});
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  async function remove() {
    const result = await api(
      trash ? "bulk-permanent" : "bulk-delete",
      trash ? { ids } : { ...args, token: preview!.token, confirmed },
    );
    reset();
    if (initialScope) close();
    toast.success(
      "Đã xóa " + result.count + " mục",
      trash
        ? {}
        : {
            id: "bulk-undo",
            position: matchMedia("(min-width: 768px)").matches
              ? "bottom-right"
              : "top-center",
            duration: 9000,
            action: {
              label: "Hoàn tác",
              onClick: () => void restore(result.ids).catch(report),
            },
          },
    );
    await scheduleSync().catch(() => toast.warning("Đang chờ đồng bộ"));
  }
  const today = fmt(Date.now()),
    now = at(today),
    month = at(today.slice(0, 7) + "-01");
  const presets: Record<string, number[]> = {
    "Hôm nay": [now, now],
    "Tuần này": [monday(today), monday(today) + 6 * day],
    "Tháng này": [month, at(fmt(month + 32 * day).slice(0, 7) + "-01") - day],
    "7 ngày tới": [now, now + 6 * day],
    "30 ngày tới": [now, now + 29 * day],
  };
  return (
    <Modal title="Quản lý sự kiện" close={close}>
      <fieldset className="manage" disabled={pending}>
        <div className="modes">
          {["Chọn nhiều", "Xóa theo khoảng ngày", "Thùng rác"].map((m) => (
            <button
              key={m}
              aria-pressed={mode === m}
              onClick={() => {
                reset();
                switchTo(m);
                scopeAs(m === "Chọn nhiều" ? "one" : "range");
                filter({ ...flags, cross: false });
              }}
            >
              {m}
            </button>
          ))}
        </div>
        {!trash && (
          <>
            <div className="pair">
              <label>
                Từ ngày
                <input
                  type="date"
                  value={from}
                  onChange={(e) => {
                    reset();
                    setDates({ from: e.target.value, to });
                  }}
                />
              </label>
              <label>
                Đến ngày
                <input
                  type="date"
                  min={from}
                  value={to}
                  onChange={(e) => {
                    reset();
                    setDates({ from, to: e.target.value });
                  }}
                />
              </label>
            </div>
            {!valid && (
              <p role="alert">
                Chọn ngày kết thúc từ ngày bắt đầu, tối đa 366 ngày.
              </p>
            )}
            <div className="pair">
              <select
                aria-label="Khoảng ngày"
                value={
                  Object.keys(presets).find(
                    (k) =>
                      fmt(presets[k][0]) === from && fmt(presets[k][1]) === to,
                  ) || ""
                }
                onChange={(e) => {
                  reset();
                  const p = presets[e.target.value];
                  setDates(p ? { from: fmt(p[0]), to: fmt(p[1]) } : initial);
                }}
              >
                <option value="">Khoảng ngày tùy chỉnh</option>
                {Object.keys(presets).map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
              <select
                aria-label="Loại sự kiện"
                value={kind}
                onChange={(e) => {
                  reset();
                  category(e.target.value);
                }}
              >
                <option value="">Tất cả loại</option>
                {[...new Set([...entries.map((x) => x.kind), kind])]
                  .filter(Boolean)
                  .map((k) => (
                    <option key={k}>{k}</option>
                  ))}
              </select>
            </div>
            <input
              type="search"
              aria-label="Tìm theo tên"
              placeholder="Tìm theo tên sự kiện"
              maxLength={100}
              value={term}
              onChange={(e) => {
                reset();
                search(e.target.value);
              }}
            />
            <div className="checks">
              {(["busy", "single", "cross"] as const).map((k, i) => (
                <label key={k}>
                  <input
                    type="checkbox"
                    checked={flags[k]}
                    onChange={() => {
                      reset();
                      filter({ ...flags, [k]: !flags[k] });
                    }}
                  />
                  {["Chỉ lịch bận", "Không lặp lại", "Giao khoảng ngày"][i]}
                </label>
              ))}
            </div>
            {targets.some((x) => x.repeat !== "none") && (
              <label>
                Phạm vi lịch lặp
                <select value={scope} onChange={(e) => scopeAs(e.target.value)}>
                  {manual && <option value="one">Chỉ những lần đã chọn</option>}
                  <option value="range">Các lần trong khoảng ngày</option>
                  <option value="future">Từ lần đầu đã chọn trở đi</option>
                  <option value="all">Toàn bộ chuỗi</option>
                </select>
              </label>
            )}
          </>
        )}

        <div className="checks">
          <b>{rows.length} sự kiện</b>
          {(manual || trash) && (
            <>
              <button
                className="link"
                disabled={query.isFetching || query.isError || !rows.length}
                onClick={() => select(new Set(rows.map(key)))}
              >
                Chọn tất cả
              </button>
              <button className="link" onClick={reset}>
                Bỏ chọn tất cả
              </button>
            </>
          )}
        </div>
        <div className="bulk-list">
          {query.isLoading ? (
            <Loading />
          ) : query.isError ? (
            <ErrorState retry={query.refetch} />
          ) : !rows.length ? (
            <p>Không có sự kiện</p>
          ) : null}
          <AnimatePresence initial={false}>
            {rows.map((x) => (
              <motion.label
                key={key(x)}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.16 }}
              >
                {(manual || trash) && (
                  <input
                    type="checkbox"
                    checked={chosen.has(key(x))}
                    onChange={() => {
                      const next = new Set(chosen);
                      if (!next.delete(key(x))) next.add(key(x));
                      select(next);
                    }}
                  />
                )}
                <span>
                  <b>{x.title}</b> · {x.kind}
                  {x.repeat !== "none" && " ↻"}
                  <small>
                    {label(x)}
                    {x.expires && " · Xóa hẳn " + fmt(x.expires, "dd/MM/yyyy")}
                  </small>
                </span>
              </motion.label>
            ))}
          </AnimatePresence>
        </div>
        <div className="bulk-actions">
          <b aria-live="polite" key={targets.length}>
            {targets.length} đã chọn
          </b>
          {trash && (
            <Button
              disabled={!ids.length}
              onClick={() =>
                run(async () => {
                  await restore(ids);
                  reset();
                })
              }
            >
              <RotateCcw />
              Khôi phục
            </Button>
          )}
          <Button
            busy={pending}
            variant="default"
            className={trash ? "remove" : ""}
            disabled={!targets.length || query.isError || (!trash && !valid)}
            onClick={() =>
              run(async () => {
                if (!trash) show(await api("bulk-preview", args));
                ask(true);
              })
            }
          >
            {trash ? "Xóa vĩnh viễn" : "Xem trước"}
          </Button>
        </div>
      </fieldset>
      {confirm && (
        <Modal
          title={trash ? "Xóa vĩnh viễn?" : "Xác nhận xóa"}
          close={() => {
            ask(false);
            agree(false);
          }}
        >
          <div className="manage">
            <b>
              {preview?.count ?? ids.length} mục{" "}
              {preview && " · " + preview.recurring + " chuỗi lặp"}
            </b>
            {preview && (
              <p>
                {fmt(at(from), "dd/MM/yyyy")} – {fmt(at(to), "dd/MM/yyyy")} ·
                Giờ Việt Nam
              </p>
            )}
            {preview?.recurring ? (
              <strong>
                {scope === "all"
                  ? "Xóa toàn bộ chuỗi"
                  : scope === "future"
                    ? "Xóa từ mốc hiển thị và tất cả lần tiếp theo"
                    : scope === "range"
                      ? "Xóa các lần trong khoảng"
                      : "Chỉ xóa những lần đã chọn"}
              </strong>
            ) : null}
            <div className="bulk-list">
              {(preview?.rows ?? selected).map((x, i) => (
                <p key={i}>
                  <b>{x.title}</b>
                  <small>{label(x)}</small>
                </p>
              ))}
            </div>
            <p>
              {trash
                ? "Không thể hoàn tác thao tác này."
                : "Sự kiện sẽ vào Thùng rác. Trạng thái bận/rảnh và giờ rảnh chung của nhóm có thể thay đổi."}
            </p>
            {preview?.outside && (
              <p role="alert">Có thể xóa cả thời gian ngoài khoảng đã chọn.</p>
            )}
            {preview?.full && (
              <label className="checks">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => agree(e.target.checked)}
                />
                Tôi xác nhận xóa toàn bộ lịch cá nhân
              </label>
            )}
            <div className="bulk-actions">
              <Button
                disabled={pending}
                onClick={() => {
                  ask(false);
                  agree(false);
                }}
              >
                Hủy
              </Button>
              <Button
                className="remove"
                busy={pending}
                disabled={(preview?.full && !confirmed) || preview?.count === 0}
                onClick={() => run(remove)}
              >
                <Trash2 />
                Xác nhận xóa
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </Modal>
  );
}
