import { motion } from "motion/react";
import { Avatar } from "../../components/motion";
<<<<<<< HEAD
import { CalendarSearch, Check, Clock3, X } from "lucide-react";
=======
import { CalendarSearch, Check, Clock3, CircleHelp, X } from "lucide-react";
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
import {
  type Span,
  fmt,
  minute,
} from "../../../../packages/availability-engine/index";
import type { Row } from "./Planner";
export const labels = {
  free: "Rảnh",
<<<<<<< HEAD
  partial: "Rảnh một phần",
  busy: "Bận",
=======
  partial: "Một phần",
  busy: "Bận",
  unknown: "Chưa rõ",
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
};
export const icons = {
  free: Check,
  partial: Clock3,
  busy: X,
<<<<<<< HEAD
=======
  unknown: CircleHelp,
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
};
export const period = (x: Span) =>
  fmt(x.start, "dd/MM HH:mm") +
  " – " +
  fmt(x.end, fmt(x.end) === fmt(x.start) ? "HH:mm" : "dd/MM HH:mm");
export function CellDetail({
  row,
  index,
  w,
}: {
  row: Row;
  index: number;
  w: Span;
}) {
  const c = row.cells[index];
<<<<<<< HEAD
  if (!c.status) return <p>Không có dữ liệu</p>;
=======
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
  return (
    <>
      <div className="line">
        <Avatar name={row.name} />
        <b>{row.name}</b>
        <span className={c.status + " badge"}>{labels[c.status]}</span>
      </div>
      <p>{period(w)}</p>
<<<<<<< HEAD
      <>
        <div className="pair">
          <div>
            Tổng thời gian rảnh
            <b className="block">
              {c.free.reduce((n, x) => n + (x.end - x.start) / minute, 0)} phút
            </b>
          </div>
          <div>
            Liên tục dài nhất<b className="block">{c.longest} phút</b>
          </div>
        </div>
        <div className="timeline" aria-hidden>
          {[...c.free, ...c.busy]
            .sort((a, b) => a.start - b.start)
            .map((x) => (
              <i
                key={x.start}
                className={c.free.includes(x) ? "free" : "busy"}
                style={{ flex: x.end - x.start }}
              />
            ))}
        </div>
        {[...c.free, ...c.busy]
          .sort((a, b) => a.start - b.start)
          .map((x) => (
            <div className="line justify-between" key={x.start}>
              <span
                className={(c.free.includes(x) ? "free" : "busy") + " badge"}
              >
                {c.free.includes(x) ? "Rảnh" : "Bận"}
              </span>
              {period(x)}
            </div>
          ))}
        {c.details.map((e, j) => (
          <article key={j}>
            {e.title} · {period(e)}
            <p>
              {e.location} {e.notes}
            </p>
          </article>
        ))}
      </>
=======
      {c.status === "unknown" ? (
        <p>Chưa xác nhận đủ ngày hoặc giới hạn chia sẻ.</p>
      ) : (
        <>
          <div className="pair">
            <div>
              Tổng thời gian rảnh
              <b className="block">
                {c.free.reduce((n, x) => n + (x.end - x.start) / minute, 0)}{" "}
                phút
              </b>
            </div>
            <div>
              Liên tục dài nhất<b className="block">{c.longest} phút</b>
            </div>
          </div>
          <div className="timeline" aria-hidden>
            {[...c.free, ...c.busy]
              .sort((a, b) => a.start - b.start)
              .map((x) => (
                <i
                  key={x.start}
                  className={c.free.includes(x) ? "free" : "busy"}
                  style={{ flex: x.end - x.start }}
                />
              ))}
          </div>
          {[...c.free, ...c.busy]
            .sort((a, b) => a.start - b.start)
            .map((x) => (
              <div className="line justify-between" key={x.start}>
                <span
                  className={(c.free.includes(x) ? "free" : "busy") + " badge"}
                >
                  {c.free.includes(x) ? "Rảnh" : "Bận"}
                </span>
                {period(x)}
              </div>
            ))}
          {c.details.map((e, j) => (
            <article key={j}>
              {e.title} · {period(e)}
              <p>
                {e.location} {e.notes}
              </p>
            </article>
          ))}
        </>
      )}
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
    </>
  );
}
export function Results({
  matches,
  rows,
}: {
<<<<<<< HEAD
  matches: (Span & {
    ids: string[];
    missing: string[];
    unavailable: string[];
  })[];
=======
  matches: (Span & { ids: string[]; missing: string[] })[];
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
  rows: Row[];
}) {
  const names = (ids: string[]) =>
    rows
      .filter((r) => ids.includes(r.id))
      .map((r) => r.name)
      .join(", ") || "Không có";
  const item = (m: (typeof matches)[number]) => {
    const ratio = m.ids.length / rows.length,
      best = m === matches[0];
    return (
      <motion.div
        layout="position"
        key={m.start}
        className={"result " + (best ? "best" : "")}
      >
        <details>
          <summary>
            <div className="grow">
              <div className="line flex-wrap">
                <b>{period(m)}</b>
                {best && <span className="badge">Phù hợp nhất</span>}
              </div>
              <p>
                {(m.end - m.start) / minute} phút · {m.ids.length}/{rows.length}{" "}
                người rảnh · {Math.round(ratio * 100)}%
              </p>
              <div className="progress">
                <motion.i
                  initial={false}
                  animate={{ scaleX: ratio }}
                  transition={{ duration: 0.25 }}
                />
              </div>
            </div>
            <div className="faces">
              {rows
                .filter((r) => m.ids.includes(r.id))
                .slice(0, 4)
                .map((r) => (
                  <Avatar key={r.id} name={r.name} />
                ))}
            </div>
          </summary>
          <p>Rảnh · {names(m.ids)}</p>
<<<<<<< HEAD
          <p>
            Bận · {names(m.missing.filter((id) => !m.unavailable.includes(id)))}
          </p>
          {m.unavailable.length > 0 && (
            <p>Không có dữ liệu · {names(m.unavailable)}</p>
          )}
=======
          <p>Bận hoặc chưa rõ · {names(m.missing)}</p>
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
        </details>
      </motion.div>
    );
  };
  return (
    <section className="card pad stack">
      <h2>
        <CalendarSearch />
        Giờ phù hợp nhất
      </h2>
      {matches.length ? (
        matches.slice(0, 3).map(item)
      ) : (
        <div className="empty">
          <CalendarSearch />
          <b>Chưa có giờ chung phù hợp</b>
<<<<<<< HEAD
          <p>Thử mở rộng khung giờ hoặc giảm thời lượng tối thiểu.</p>
=======
          <p>Thử mở rộng khung giờ hoặc nhắc nhóm xác nhận lịch.</p>
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
        </div>
      )}
      {matches.length > 3 && (
        <details>
          <summary>Thêm {matches.length - 3} kết quả</summary>
          {matches.slice(3).map(item)}
        </details>
      )}
    </section>
  );
}
