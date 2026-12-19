import { useRef, useState, useEffect } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Popover } from "radix-ui";
import FullCalendar from "@fullcalendar/react";
import timeGrid from "@fullcalendar/timegrid";
import interaction from "@fullcalendar/interaction";
import vi from "@fullcalendar/core/locales/vi";
import {
  Bell,
  CalendarPlus,
  Clock3,
  List,
  MapPin,
  Plus,
  X,
} from "lucide-react";
import { Marker } from "../../components/motion";
import { Button, Modal } from "../../components/ui";
import {
  at,
  day,
  fmt,
  clock,
  overlaps,
} from "../../../../packages/availability-engine/index";
import { event, type Item } from "../../../../packages/shared-types/index";
import { write } from "../../services/api";
import { useForecast, useWeatherSettings, temp } from "../weather/forecast";
import {
  Credit,
  Sky,
  WeatherCard,
  WeatherControls,
  LocationButton,
  missing,
  type Forecast,
} from "../weather/Weather";
import "./schedule.css";

const plugins = [timeGrid, interaction];
const stamp = (t: number) => fmt(t, "yyyy-MM-dd'T'HH:mm");
const weekday = new Intl.DateTimeFormat("vi-VN", {
  weekday: "long",
  timeZone: "Asia/Ho_Chi_Minh",
});
import { monday } from "./week";
type Props = {
  selected: string;
  week: boolean;
  events: Item[];
  go: (d: string) => void;
  add: (start?: number, allDay?: boolean) => void;
  edit: (e: Item) => void;
  moon: (date: string) => string;
};
function Column({
  date,
  selected,
  go,
  moon,
  q,
  mobile,
}: { date: string; q: Forecast; mobile: boolean } & Pick<
  Props,
  "selected" | "go" | "moon"
>) {
  const { settings: p } = useWeatherSettings();
  const [open, set] = useState(false);
  const t = at(date),
    n = Number(fmt(t, "i")),
    d = q.days.find((x) => x.date === date);
  const trigger = (
    <button
      type="button"
      className="week-sky"
      aria-description={
        "Thời tiết " + fmt(t, "dd/MM") + (d ? "" : " · " + missing(date, q))
      }
      onClick={(e) => {
        e.stopPropagation();
        if (mobile) set(true);
      }}
    >
      {d ? (
        <>
          <Sky code={d.code} />
          <span>
            {temp(d.high, p)} <small>{temp(d.low, p)}</small>
          </span>
          {d.chance != null && <small>{d.chance}%</small>}
        </>
      ) : (
        <small>{q.isFetching ? "…" : mobile ? "—" : missing(date, q)}</small>
      )}
    </button>
  );
  return (
    <div
      className="week-cell"
      data-today={date === q.today}
      data-selected={date === selected}
    >
      <button
        type="button"
        className="week-date"
        aria-pressed={date === selected}
        aria-description={weekday.format(t) + " " + fmt(t, "dd/MM/yyyy")}
        onClick={(e) => {
          e.stopPropagation();
          go(date);
        }}
      >
        {n === 7 ? "CN" : "T" + (n + 1)}
        <strong>{Number(date.slice(-2))}</strong>
        <small>ÂL {moon(date)}</small>
      </button>
      {p.enabled &&
        p.place &&
        (mobile ? (
          <>
            {trigger}
            {open && (
              <Modal
                title={"Thời tiết " + fmt(t, "dd/MM")}
                close={() => set(false)}
              >
                <WeatherCard q={q} date={date} detail />
              </Modal>
            )}
          </>
        ) : (
          <Popover.Root>
            <Popover.Trigger asChild>{trigger}</Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                sideOffset={6}
                collisionPadding={12}
                className="wx-popup"
              >
                <div className="line justify-between">
                  <b>
                    {weekday.format(t)} · {fmt(t, "dd/MM")}
                  </b>
                  <Popover.Close aria-label="Đóng">
                    <X />
                  </Popover.Close>
                </div>
                <WeatherCard q={q} date={date} detail />
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        ))}
    </div>
  );
}
export default function Schedule({
  selected,
  week,
  events,
  go,
  add,
  edit,
  moon,
}: Props) {
  const screen = matchMedia("(max-width: 767px)");
  const [mobile, resize] = useState(screen.matches);
  useEffect(() => {
    const update = () => resize(screen.matches);
    screen.addEventListener("change", update);
    return () => screen.removeEventListener("change", update);
  }, []);
  const [choice, set] = useState<boolean>();
  const agenda = choice ?? mobile;
  const { settings: p } = useWeatherSettings();
  const date = at(selected),
    start = week ? monday(selected) : date,
    end = start + (week ? 6 : 0) * day;
  const q = useForecast(p.place, fmt(start), fmt(end), p.enabled);
  const days = Array.from({ length: week ? 7 : 1 }, (_, i) =>
    fmt(start + i * day),
  );
  const [range, setRange] = useState("00:00–24:00"),
    [custom, change] = useState(["06:00", "23:00"]);
  const [a, b] = range === "custom" ? custom : range.split("–");
  const valid = !!a && !!b && a < b;
  const focus = events
    .filter((e) => overlaps(e, { start: date, end: date + day }))
    .sort((a, b) => a.start - b.start);
  const outside =
    valid &&
    events.some(
      (e) =>
        !e.allDay &&
        days.some(
          (d) =>
            overlaps(e, { start: at(d), end: at(d) + day }) &&
            (Math.max(e.start, at(d)) < at(d, a) ||
              Math.min(e.end, at(d) + day) >
                (b === "24:00" ? at(d) + day : at(d, b))),
        ),
    );
  const touch = useRef<number[]>([]);
  const last = useRef(start),
    scroller = useRef<HTMLDivElement>(null),
    reduce = useReducedMotion();
  const calendar = useRef<FullCalendar>(null);
  useEffect(() => {
    const direction = Math.sign(start - last.current);
    last.current = start;
    const box = scroller.current;
    if (!agenda && calendar.current) {
      const y = box?.scrollTop ?? 0;
      calendar.current.getApi().gotoDate(fmt(start));
      if (box) box.scrollTop = y;
    }
    if (direction && !reduce)
      box?.animate(
        [
          { opacity: 0.5, transform: "translateX(" + direction * 20 + "px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 230, easing: "ease-out" },
      );
  }, [start, agenda, reduce]);
  useEffect(() => {
    if (!agenda && scroller.current)
      scroller.current.scrollTop = Math.max(0, (7 - parseInt(a)) * 60);
  }, [agenda, range, week]);
  useEffect(() => {
    const box = scroller.current;
    if (!box || agenda) return;
    const head = box.querySelector(".fc-scrollgrid-section-header");
    const observer = new ResizeObserver(() => {
      box.style.setProperty(
        "--week-top",
        (head?.getBoundingClientRect().height ?? 0) + "px",
      );
      calendar.current?.getApi().updateSize();
    });
    observer.observe(box);
    if (head) observer.observe(head);
    return () => observer.disconnect();
  }, [agenda, week]);
  const col = (d: string) => (
    <Column
      key={d}
      date={d}
      selected={selected}
      go={go}
      moon={moon}
      q={q}
      mobile={mobile}
    />
  );
  return (
    <WeatherControls>
      <div
        className="schedule"
        onTouchStart={(e) => {
          touch.current =
            e.touches.length !== 1 ||
            (e.target as HTMLElement).closest(
              ".wx-hours,.week-scroll,.fc-event,input,select,.wx-popup,.modal",
            )
              ? []
              : [e.touches[0].clientX, e.touches[0].clientY];
        }}
        onTouchEnd={(e) => {
          const dx = e.changedTouches[0].clientX - touch.current[0],
            dy = e.changedTouches[0].clientY - touch.current[1];
          if (Math.abs(dx) > 65 && Math.abs(dx) > 2 * Math.abs(dy))
            go(
              fmt(
                date -
                  Math.sign(dx) *
                    (week && !(e.target as HTMLElement).closest(".agenda-list")
                      ? 7
                      : 1) *
                    day,
              ),
            );
        }}
      >
        <div className="schedule-tools">
          <div>
            <b>
              {week
                ? fmt(start, "dd/MM") + " – " + fmt(end, "dd/MM/yyyy")
                : weekday.format(date) + " · " + fmt(date, "dd/MM/yyyy")}
            </b>{" "}
            <span>Âm lịch {moon(selected)}</span>
          </div>
          <div className="line">
            {week && <LocationButton />}
            <div className="segments">
              <button aria-pressed={!agenda} onClick={() => set(false)}>
                {!agenda && <Marker id="schedule-mode" />}
                <Clock3 />
                Trục giờ
              </button>
              <button aria-pressed={agenda} onClick={() => set(true)}>
                {agenda && <Marker id="schedule-mode" />}
                <List />
                Danh sách
              </button>
            </div>
          </div>
        </div>
        {!week &&
          (p.enabled ? (
            <WeatherCard date={selected} q={q} />
          ) : (
            <LocationButton />
          ))}
        {!agenda && (
          <div className="schedule-range">
            <label>
              Khung giờ
              <select value={range} onChange={(e) => setRange(e.target.value)}>
                {["00:00–24:00", "06:00–23:00", "08:00–22:00"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
                <option value="custom">Tùy chỉnh</option>
              </select>
            </label>
            {range === "custom" &&
              custom.map((v, i) => (
                <input
                  type="time"
                  aria-label={i ? "Giờ kết thúc" : "Giờ bắt đầu"}
                  key={i}
                  value={v}
                  onChange={(e) =>
                    change(custom.map((x, j) => (j === i ? e.target.value : x)))
                  }
                />
              ))}
            {!valid && (
              <span role="alert">Giờ kết thúc phải sau giờ bắt đầu.</span>
            )}
            {outside && (
              <button className="link" onClick={() => setRange("00:00–24:00")}>
                Có sự kiện ngoài khung giờ · Xem 24 giờ
              </button>
            )}
            {week && p.enabled && p.place && <Credit />}
          </div>
        )}
        <div
          ref={scroller}
          className={
            agenda
              ? "card agenda-list"
              : "card schedule-scroll " + (week ? "week-scroll" : "day-scroll")
          }
        >
          {agenda ? (
            <>
              {week && (
                <>
                  <div className="week-strip">{days.map(col)}</div>
                  {p.enabled && p.place && <Credit />}
                </>
              )}
              <div className="pad">
                <div className="line justify-between">
                  <h2>
                    {weekday.format(date)}, {fmt(date, "dd/MM")}
                  </h2>
                  <Button
                    aria-label="Thêm sự kiện"
                    variant="ghost"
                    onClick={() => add()}
                  >
                    <Plus />
                  </Button>
                </div>
                {focus.map((e) => (
                  <motion.button
                    layout="position"
                    whileTap={{ scale: 0.99 }}
                    className="agenda-item"
                    data-occur={e.id + "@" + e.start}
                    key={e.id + e.start}
                    onClick={() => edit(e)}
                  >
                    <span>
                      {e.allDay ? "Cả ngày" : clock(e.start)}
                      <small>
                        {e.allDay
                          ? fmt(e.end - 1, "dd/MM")
                          : fmt(
                              e.end,
                              fmt(e.start) === fmt(e.end)
                                ? "HH:mm"
                                : "dd/MM HH:mm",
                            )}
                      </small>
                    </span>
                    <div style={{ borderColor: e.color }}>
                      <b>{e.title}</b>
                      {e.location && (
                        <small>
                          <MapPin />
                          {e.location}
                        </small>
                      )}
                    </div>
                    {e.reminder != null && (
                      <small>
                        <Bell />
                        {e.reminder} phút
                      </small>
                    )}
                  </motion.button>
                ))}
                {!focus.length && (
                  <div className="empty">
                    <CalendarPlus />
                    <b>Chưa có sự kiện</b>
                    <button className="link" onClick={() => add()}>
                      + Tạo sự kiện
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <FullCalendar
              ref={calendar}
              plugins={plugins}
              locale={vi}
              timeZone="UTC"
              firstDay={1}
              initialDate={selected}
              initialView={week ? "timeGridWeek" : "timeGridDay"}
              headerToolbar={false}
              height="auto"
              now={() => fmt(Date.now(), "yyyy-MM-dd'T'HH:mm:ss") + "Z"}
              nowIndicator
              slotEventOverlap={false}
              allDayText="Cả ngày"
              dayHeaders={week}
              dayHeaderContent={(arg) =>
                col(arg.date.toISOString().slice(0, 10))
              }
              dayCellClassNames={(arg) =>
                arg.date.toISOString().slice(0, 10) === selected
                  ? ["chosen"]
                  : []
              }
              slotMinTime={valid ? a + ":00" : "00:00:00"}
              slotMaxTime={valid ? b + ":00" : "24:00:00"}
              slotLabelFormat={{
                hour: "2-digit",
                minute: "2-digit",
                hour12: false,
              }}
              eventTimeFormat={{
                hour: "2-digit",
                minute: "2-digit",
                hour12: false,
              }}
              eventInteractive
              events={events.map((e) => ({
                title: e.title,
                start: stamp(e.start),
                end: stamp(e.end),
                allDay: e.allDay,
                color: e.color,
                editable: !mobile && !e.activity,
                durationEditable: false,
                extendedProps: { item: e },
              }))}
              eventDidMount={(v) => {
                const x = v.event.extendedProps.item;
                v.el.dataset.occur = x.id + "@" + x.start;
              }}
              eventClick={(v) => edit(v.event.extendedProps.item)}
              dateClick={(v) => {
                if (
                  v.jsEvent.target instanceof Element &&
                  v.jsEvent.target.closest(".week-cell")
                )
                  return;
                const d = v.dateStr.slice(0, 10);
                go(d);
                add(
                  at(d, v.allDay ? "00:00" : v.dateStr.slice(11, 16)),
                  v.allDay,
                );
              }}
              eventAllow={(drop, drag) => drop.allDay === drag?.allDay}
              eventDrop={(v) => {
                const e: Item = v.event.extendedProps.item;
                const s = v.event.startStr;
                const start = at(
                  s.slice(0, 10),
                  e.allDay ? "00:00" : s.slice(11, 16),
                );
                const data = event.safeParse({
                  ...e,
                  start,
                  end: start + e.end - e.start,
                  repeat: "none",
                  until: undefined,
                  count: undefined,
                  weekdays: [],
                });
                v.revert();
                if (data.success)
                  void write("edit", {
                    id: e.id,
                    version: e.version,
                    scope: e.repeat === "none" ? "all" : "one",
                    start: e.start,
                    data: data.data,
                  });
              }}
            />
          )}
        </div>
      </div>
    </WeatherControls>
  );
}
