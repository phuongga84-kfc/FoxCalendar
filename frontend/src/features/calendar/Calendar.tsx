import { Marker } from "../../components/motion";
import { motion } from "motion/react";
import { useState, useRef, useMemo } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGrid from "@fullcalendar/daygrid";
<<<<<<< HEAD
import { lazy, Suspense } from "react";
import { monday } from "./week";
const Schedule = lazy(() => import("./Schedule"));
=======
import timeGrid from "@fullcalendar/timegrid";
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
import multiMonth from "@fullcalendar/multimonth";
import interaction from "@fullcalendar/interaction";
import vi from "@fullcalendar/core/locales/vi";
import { dayInfo } from "vietnamese-lunar";
import { useQuery } from "@tanstack/react-query";
import {
<<<<<<< HEAD
=======
  CalendarCheck,
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Plus,
  Search,
  Sun,
  Flag,
  CalendarPlus,
} from "lucide-react";
import {
  fmt,
  at,
  day,
  clock,
  overlaps,
} from "../../../../packages/availability-engine/index";
import type { Item } from "../../../../packages/shared-types/index";
<<<<<<< HEAD
import { api, useSession } from "../../services/api";
=======
import { api, useSession, write } from "../../services/api";
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
import { Button, Modal, ErrorState, Loading } from "../../components/ui";
import { Editor } from "../events/Editor";
const views = {
  timeGridDay: "Ngày",
  timeGridWeek: "Tuần",
  dayGridMonth: "Tháng",
  multiMonthYear: "Năm",
};
const cache = new Map<
  string,
  { moon: string; year: string; holidays: string[] }
>();
function info(d: string) {
  if (!cache.has(d)) {
    const v = dayInfo(d.split("-").reverse().join("/")),
      l = v.lunarDate;
    const extra: Record<string, string> = {
      "02-14": "Lễ Tình nhân",
      "03-08": "Quốc tế Phụ nữ",
      "04-22": "Ngày Trái Đất",
      "10-31": "Halloween",
      "12-24": "Đêm Giáng sinh",
    };
    const holidays = v.holidays.map((h) => h.name);
    if (!holidays.length && extra[d.slice(5)]) holidays.push(extra[d.slice(5)]);
    cache.set(d, {
      moon: l.date + "/" + l.month + (l.isLeap ? " N" : ""),
      year: String(v.lunarDateText.year),
      holidays,
    });
  }
  return cache.get(d)!;
}
<<<<<<< HEAD
const plugins = [dayGrid, multiMonth, interaction];
=======
const plugins = [dayGrid, timeGrid, multiMonth, interaction];
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
const asDate = (d: Date) => d.toISOString().slice(0, 10);
export function Calendar({ login }: { login: () => void }) {
  const session = useSession((s) => s.session),
    today = fmt(Date.now()),
    ref = useRef<FullCalendar>(null);
  const [selected, set] = useState(today),
    [view, viewAs] = useState("dayGridMonth"),
<<<<<<< HEAD
    [gridRange, bounds] = useState({ from: today, to: today }),
    [slot, setSlot] = useState<{
      start?: number;
      allDay?: boolean;
      copy?: Item;
    }>({}),
=======
    [range, bounds] = useState({ from: today, to: today }),
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
    [editor, open] = useState<Item | true>(),
    [search, find] = useState(false),
    [term, type] = useState(""),
    [jump, show] = useState(false);
<<<<<<< HEAD
  const schedule = view.startsWith("time"),
    week = view === "timeGridWeek";
  const range = week
    ? { from: fmt(monday(selected)), to: fmt(monday(selected) + 6 * day) }
    : schedule
      ? { from: selected, to: selected }
      : gridRange;
=======
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
  const q = useQuery<Item[]>({
    queryKey: ["events", range],
    enabled:
      (!!session && range.from !== range.to) ||
      (!!session && view === "timeGridDay"),
    queryFn: () => api("events?" + new URLSearchParams(range)),
  });
<<<<<<< HEAD
=======
  const confirmed = useQuery<string[]>({
    queryKey: ["confirmed", selected],
    enabled: !!session,
    queryFn: () => api("confirmed?date=" + selected),
  });
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
  const events = q.data || [],
    date = at(selected),
    lunar = info(selected),
    year = view === "multiMonthYear";
  const focus = events.filter((e) =>
    overlaps(e, { start: date, end: date + day }),
  );
  const touch = useRef([0, 0]);
  const slide = (dir: number) => {
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      document.querySelector(".fc-view-harness")?.animate(
        [
          { opacity: 0.52, transform: "translateX(" + dir * 22 + "px)" },
          { opacity: 1, transform: "translateX(0)" },
        ],
        { duration: 225, easing: "ease-out" },
      );
  };
  const move = (dir: number) => {
<<<<<<< HEAD
    if (schedule) {
      go(fmt(date + dir * day * (week ? 7 : 1)));
      return;
    }
=======
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
    const c = ref.current!.getApi();
    if (dir === 1) c.next();
    else c.prev();
    set(asDate(c.getDate()));
    slide(dir);
  };
  const go = (d: string) => {
    if (d >= "1970-01-01" && d < "2100-01-01") {
      ref.current?.getApi().gotoDate(d);
      set(d);
    }
  };
<<<<<<< HEAD
  const add = () => {
    setSlot({});
    if (session) open(true);
    else login();
  };
=======
  const add = () => (session ? open(true) : login());
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
  const upcoming = useMemo(() => {
    const result = [];
    for (let i = 1; i <= 365 && result.length < 3; i++) {
      const d = fmt(date + i * day),
        name = info(d).holidays[0];
      if (name) result.push({ d, name });
    }
    return result;
  }, [selected]);
  const title = year
    ? "Năm " + selected.slice(0, 4)
    : "Tháng " + Number(selected.slice(5, 7)) + ", " + selected.slice(0, 4);
  const list = (items: Item[]) =>
    items.map((e) => (
      <button
        className="event-row"
        key={e.id + e.start}
        onClick={() => {
          find(false);
          open(e);
        }}
      >
        <i style={{ background: e.color }} />
        <div>
          <b>{e.title}</b>
          <small>
            {fmt(e.start, "dd/MM")} ·{" "}
            {e.allDay
              ? "Cả ngày"
              : clock(e.start) +
                " – " +
                fmt(
                  e.end,
                  fmt(e.start) === fmt(e.end) ? "HH:mm" : "dd/MM HH:mm",
                )}
          </small>
        </div>
      </button>
    ));
  return (
    <>
      <div className="toolbar">
        <div className="line month">
          <button onClick={() => show(true)}>
            <h1>{title}</h1>
            <ChevronDown size={18} />
          </button>
          {[-1, 1].map((x) => (
            <Button
              key={x}
              variant="ghost"
              aria-label={x === 1 ? "Tiếp theo" : "Trước đó"}
              onClick={() => move(x)}
            >
              {x === 1 ? <ChevronRight /> : <ChevronLeft />}
            </Button>
          ))}
          <Button className="today" onClick={() => go(today)}>
            Hôm nay
          </Button>
        </div>
        <div className="line controls">
          <div className="segments">
            {Object.entries(views).map(([k, v]) => (
              <button
                key={k}
                aria-pressed={view === k}
                onClick={() => {
                  viewAs(k);
<<<<<<< HEAD
                  if (!k.startsWith("time"))
                    ref.current?.getApi().changeView(k, selected);
=======
                  ref.current!.getApi().changeView(k, selected);
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
                }}
              >
                {view === k && <Marker id="view" />}
                {v}
              </button>
            ))}
          </div>
          {session && (
            <Button aria-label="Tìm sự kiện" onClick={() => find(true)}>
              <Search />
            </Button>
          )}
          <Button
            variant="default"
            aria-label="Tạo sự kiện"
            className="add"
            onClick={add}
          >
            <Plus /> <span>Tạo sự kiện</span>
          </Button>
        </div>
      </div>
<<<<<<< HEAD
      {schedule ? (
        <>
          {q.isError && <ErrorState retry={q.refetch} />}
          <Suspense fallback={<Loading />}>
            <Schedule
              key={view}
              selected={selected}
              week={week}
              events={events}
              go={go}
              moon={(d) => info(d).moon}
              edit={open}
              add={(start, allDay) => {
                if (!session) return login();
                setSlot({ start, allDay });
                open(true);
              }}
            />
          </Suspense>
        </>
      ) : (
        <div className="layout">
          <section
            className="card gridbox"
            data-view={view}
            onTouchStart={(e) => {
              touch.current = [e.touches[0].clientX, e.touches[0].clientY];
            }}
            onTouchEnd={(e) => {
              const x = e.changedTouches[0].clientX - touch.current[0],
                y = e.changedTouches[0].clientY - touch.current[1];
              if (!year && Math.abs(x) > 70 && Math.abs(x) > Math.abs(y) * 2)
                move(x < 0 ? 1 : -1);
            }}
          >
            <FullCalendar
              ref={ref}
              plugins={plugins}
              initialDate={selected}
              locale={vi}
              timeZone="UTC"
              now={() => fmt(Date.now(), "yyyy-MM-dd'T'HH:mm:ss") + "Z"}
              firstDay={1}
              initialView={view}
              headerToolbar={false}
              validRange={{ start: "1970-01-01", end: "2100-01-01" }}
              height={year ? "auto" : "100%"}
              fixedWeekCount={false}
              moreLinkContent={(v) => "+" + v.num}
              eventDidMount={(v) => {
                v.el.title =
                  v.event.title +
                  " · " +
                  fmt(v.event.extendedProps.item.start, "HH:mm");
                v.el.setAttribute("aria-label", v.el.title);
              }}
              dayMaxEvents={2}
              eventTimeFormat={{
                hour: "2-digit",
                minute: "2-digit",
                hour12: false,
              }}
              datesSet={(v) =>
                bounds({
                  from: asDate(v.start),
                  to: asDate(new Date(+v.end - day)),
                })
              }
              dayHeaderContent={(a) => (
                <span>
                  {["CN", "T2", "T3", "T4", "T5", "T6", "T7"][a.dow]}
                  {view.startsWith("time") ? " " + a.date.getUTCDate() : ""}
                </span>
              )}
              dayCellDidMount={({ el }) => {
                const number = el.querySelector(".fc-daygrid-day-number");
                if (number) {
                  number.removeAttribute("aria-label");
                  number.removeAttribute("title");
                  el.removeAttribute("aria-labelledby");
                }
              }}
              dayCellClassNames={(a) =>
                asDate(a.date) === selected ? ["selected"] : []
              }
              dayCellContent={(a) => {
                const d = asDate(a.date),
                  v = info(d);
                return (
                  <button
                    tabIndex={0}
                    aria-description={
                      fmt(at(d), "dd/MM/yyyy") +
                      " · Âm lịch " +
                      v.moon +
                      " " +
                      v.holidays.join(", ")
                    }
                    aria-pressed={d === selected}
                    title={v.holidays.join(", ") || "Âm lịch " + v.moon}
                    onClick={(e) => {
                      e.stopPropagation();
                      go(d);
                    }}
                    className="daynum"
                  >
                    {d === selected && !year && <Marker id="chosenDay" />}
                    <strong>{Number(d.slice(-2))}</strong>{" "}
                    {!year && (
                      <small>
                        {v.moon.startsWith("1/") || d.endsWith("01")
                          ? v.moon
                          : v.moon.split("/")[0]}
                      </small>
                    )}{" "}
                    {!year && v.holidays.length > 0 && (
                      <em title={v.holidays.join(", ")}>{v.holidays[0]}</em>
                    )}
                  </button>
                );
              }}
              dateClick={(a) => go(a.dateStr.slice(0, 10))}
              events={events.map((e) => ({
                title: e.title,
                start: fmt(e.start, "yyyy-MM-dd'T'HH:mm"),
                end: fmt(e.end, "yyyy-MM-dd'T'HH:mm"),
                allDay: e.allDay,
                color: e.color,
                display: "block",
                extendedProps: { item: e },
              }))}
              eventClick={(a) => open(a.event.extendedProps.item)}
            />
          </section>
          <aside>
            <section className="card agenda">
              <motion.div
                key={selected}
                initial={{ opacity: 0.65 }}
                animate={{ opacity: 1 }}
                className="scene"
              >
                <div className="line">
                  <Sun size={17} />
                  {
                    [
                      "Chủ nhật",
                      "Thứ hai",
                      "Thứ ba",
                      "Thứ tư",
                      "Thứ năm",
                      "Thứ sáu",
                      "Thứ bảy",
                    ][new Date(date + 7 * 3600000).getUTCDay()]
                  }
                </div>
                <strong>{selected.slice(-2)}</strong>
                <span> tháng {Number(selected.slice(5, 7))}</span>
                <p>
                  Âm lịch {lunar.moon} · {lunar.year}
                </p>
              </motion.div>
              <div key={"agenda" + selected} className="pad dayagenda">
                <div className="line justify-between">
                  <h2>Lịch trong ngày</h2>
                  <button aria-label="Thêm sự kiện" onClick={add}>
                    <Plus />
                  </button>
                </div>
                {lunar.holidays.map((h) => (
                  <p key={h} className="holiday">
                    {h}
                  </p>
                ))}
                {q.isLoading ? (
                  <Loading />
                ) : q.isError ? (
                  <ErrorState retry={q.refetch} />
                ) : focus.length ? (
                  list(focus)
                ) : (
                  <div className="empty">
                    <CalendarPlus />
                    <b>{session ? "Chưa có sự kiện" : "Lịch cá nhân"}</b>
                    <p>
                      {session
                        ? "Thêm sự kiện đầu tiên trong ngày."
                        : "Đăng nhập để lưu sự kiện và nhận lời nhắc."}
                    </p>
                    <button className="link" onClick={add}>
                      {session ? "+ Tạo sự kiện" : "Đăng nhập"}
                    </button>
                  </div>
                )}
              </div>
            </section>
            <section className="card pad">
              <h2>
                <Flag /> Ngày lễ sắp tới
              </h2>
              {upcoming.map((x) => (
                <button className="festival" key={x.d} onClick={() => go(x.d)}>
                  <b>
                    {x.d.slice(-2)}
                    <small>Thg {Number(x.d.slice(5, 7))}</small>
                  </b>
                  <span>{x.name}</span>
                </button>
              ))}
            </section>
          </aside>
        </div>
      )}
=======
      <div className="layout">
        <section
          className="card gridbox"
          data-view={view}
          onTouchStart={(e) => {
            touch.current = [e.touches[0].clientX, e.touches[0].clientY];
          }}
          onTouchEnd={(e) => {
            const x = e.changedTouches[0].clientX - touch.current[0],
              y = e.changedTouches[0].clientY - touch.current[1];
            if (!year && Math.abs(x) > 70 && Math.abs(x) > Math.abs(y) * 2)
              move(x < 0 ? 1 : -1);
          }}
        >
          <FullCalendar
            ref={ref}
            plugins={plugins}
            initialDate={today}
            locale={vi}
            timeZone="UTC"
            now={() => fmt(Date.now(), "yyyy-MM-dd'T'HH:mm:ss") + "Z"}
            firstDay={1}
            initialView={view}
            headerToolbar={false}
            validRange={{ start: "1970-01-01", end: "2100-01-01" }}
            height={year ? "auto" : "100%"}
            fixedWeekCount={false}
            moreLinkContent={(v) => "+" + v.num}
            eventDidMount={(v) => {
              v.el.title =
                v.event.title +
                " · " +
                fmt(v.event.extendedProps.item.start, "HH:mm");
              v.el.setAttribute("aria-label", v.el.title);
            }}
            dayMaxEvents={2}
            eventTimeFormat={{
              hour: "2-digit",
              minute: "2-digit",
              hour12: false,
            }}
            datesSet={(v) =>
              bounds({
                from: asDate(v.start),
                to: asDate(new Date(+v.end - day)),
              })
            }
            dayHeaderContent={(a) => (
              <span>
                {["CN", "T2", "T3", "T4", "T5", "T6", "T7"][a.dow]}
                {view.startsWith("time") ? " " + a.date.getUTCDate() : ""}
              </span>
            )}
            dayCellDidMount={({ el }) => {
              const number = el.querySelector(".fc-daygrid-day-number");
              if (number) {
                number.removeAttribute("aria-label");
                number.removeAttribute("title");
                el.removeAttribute("aria-labelledby");
              }
            }}
            dayCellClassNames={(a) =>
              asDate(a.date) === selected ? ["selected"] : []
            }
            dayCellContent={(a) => {
              const d = asDate(a.date),
                v = info(d);
              return (
                <button
                  tabIndex={0}
                  aria-description={
                    fmt(at(d), "dd/MM/yyyy") +
                    " · Âm lịch " +
                    v.moon +
                    " " +
                    v.holidays.join(", ")
                  }
                  aria-pressed={d === selected}
                  title={v.holidays.join(", ") || "Âm lịch " + v.moon}
                  onClick={(e) => {
                    e.stopPropagation();
                    go(d);
                  }}
                  className="daynum"
                >
                  {d === selected && !year && <Marker id="chosenDay" />}
                  <strong>{Number(d.slice(-2))}</strong>{" "}
                  {!year && (
                    <small>
                      {v.moon.startsWith("1/") || d.endsWith("01")
                        ? v.moon
                        : v.moon.split("/")[0]}
                    </small>
                  )}{" "}
                  {!year && v.holidays.length > 0 && (
                    <em title={v.holidays.join(", ")}>{v.holidays[0]}</em>
                  )}
                </button>
              );
            }}
            dateClick={(a) => go(a.dateStr.slice(0, 10))}
            events={events.map((e) => ({
              title: e.title,
              start: fmt(e.start, "yyyy-MM-dd'T'HH:mm"),
              end: fmt(e.end, "yyyy-MM-dd'T'HH:mm"),
              allDay: e.allDay,
              color: e.color,
              display: "block",
              extendedProps: { item: e },
            }))}
            eventClick={(a) => open(a.event.extendedProps.item)}
          />
        </section>
        <aside>
          <section className="card agenda">
            <motion.div
              key={selected}
              initial={{ opacity: 0.65 }}
              animate={{ opacity: 1 }}
              className="scene"
            >
              <div className="line">
                <Sun size={17} />
                {
                  [
                    "Chủ nhật",
                    "Thứ hai",
                    "Thứ ba",
                    "Thứ tư",
                    "Thứ năm",
                    "Thứ sáu",
                    "Thứ bảy",
                  ][new Date(date + 7 * 3600000).getUTCDay()]
                }
              </div>
              <strong>{selected.slice(-2)}</strong>
              <span> tháng {Number(selected.slice(5, 7))}</span>
              <p>
                Âm lịch {lunar.moon} · {lunar.year}
              </p>
            </motion.div>
            <div key={"agenda" + selected} className="pad dayagenda">
              <div className="line justify-between">
                <h2>Lịch trong ngày</h2>
                <button aria-label="Thêm sự kiện" onClick={add}>
                  <Plus />
                </button>
              </div>
              {lunar.holidays.map((h) => (
                <p key={h} className="holiday">
                  {h}
                </p>
              ))}
              {q.isLoading ? (
                <Loading />
              ) : q.isError ? (
                <ErrorState retry={q.refetch} />
              ) : focus.length ? (
                list(focus)
              ) : (
                <div className="empty">
                  <CalendarPlus />
                  <b>{session ? "Chưa có sự kiện" : "Lịch cá nhân"}</b>
                  <p>
                    {session
                      ? "Thêm sự kiện đầu tiên trong ngày."
                      : "Đăng nhập để lưu sự kiện và nhận lời nhắc."}
                  </p>
                  <button className="link" onClick={add}>
                    {session ? "+ Tạo sự kiện" : "Đăng nhập"}
                  </button>
                </div>
              )}
              {session && (
                <details>
                  <summary>
                    <CalendarCheck />{" "}
                    {confirmed.data?.includes(selected)
                      ? "Đã xác nhận"
                      : "Xác nhận lịch"}
                  </summary>
                  <p>Xác nhận lịch đã đầy đủ để nhóm tính giờ rảnh.</p>
                  <div className="line">
                    {[1, 7].map((n) => (
                      <Button
                        key={n}
                        onClick={() =>
                          write("confirm", { date: selected, days: n })
                        }
                      >
                        {n === 1 ? "Ngày này" : "7 ngày từ đây"}
                      </Button>
                    ))}
                  </div>
                </details>
              )}
            </div>
          </section>
          <section className="card pad">
            <h2>
              <Flag /> Ngày lễ sắp tới
            </h2>
            {upcoming.map((x) => (
              <button className="festival" key={x.d} onClick={() => go(x.d)}>
                <b>
                  {x.d.slice(-2)}
                  <small>Thg {Number(x.d.slice(5, 7))}</small>
                </b>
                <span>{x.name}</span>
              </button>
            ))}
          </section>
        </aside>
      </div>
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
      {jump && (
        <Modal title="Đến ngày" close={() => show(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              go(String(new FormData(e.currentTarget).get("date")));
              show(false);
            }}
          >
            <input
              type="date"
              aria-label="Ngày"
              name="date"
              min="1970-01-01"
              max="2099-12-31"
              required
              defaultValue={selected}
            />
            <Button variant="default">Đến ngày</Button>
          </form>
        </Modal>
      )}
      {search && (
        <Modal title="Tìm trong khoảng đang xem" close={() => find(false)}>
          <input
            placeholder="Tên, địa điểm hoặc ghi chú"
            value={term}
            onChange={(e) => type(e.target.value)}
          />
          {list(
            events.filter((e) =>
              (e.title + e.location + e.notes)
                .toLowerCase()
                .includes(term.toLowerCase()),
            ),
          )}
          {!events.some((e) =>
            (e.title + e.location + e.notes)
              .toLowerCase()
              .includes(term.toLowerCase()),
          ) && <p>Không có kết quả</p>}
        </Modal>
      )}
      {editor && (
        <Editor
<<<<<<< HEAD
          key={editor === true ? "new" : editor.id}
          date={selected}
          slot={editor === true ? slot : {}}
          duplicate={(copy) => {
            setSlot({ copy });
            open(true);
          }}
=======
          date={selected}
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
          item={editor === true ? undefined : editor}
          close={() => open(undefined)}
        />
      )}
    </>
  );
}
