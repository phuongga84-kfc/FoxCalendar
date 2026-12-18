import {
  useState,
  useEffect,
  useRef,
  createContext,
  useContext,
  type ReactNode,
} from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Cloud,
  Sun,
  CloudSun,
  CloudRain,
  CloudDrizzle,
  CloudSnow,
  CloudLightning,
  CloudFog,
  Moon,
  CloudMoon,
  CloudOff,
  MapPin,
  LocateFixed,
  Star,
  ChevronDown,
  Droplets,
  Wind,
  Umbrella,
  Sunrise,
  Sunset,
  Settings2,
} from "lucide-react";
import { Button, Modal } from "../../components/ui";
import { at, day, fmt } from "../../../../packages/availability-engine/index";
import type {
  Place,
  WeatherDay,
} from "../../../../packages/shared-types/weather";
import {
  usePlaces,
  useWeatherSettings,
  useForecast,
  unit,
  temp,
  wind,
  eventSummary,
  label,
  type Prefs,
} from "./forecast";
import "./weather.css";
function condition(code?: number, night = false) {
  if (code == null) return [CloudOff, "Thiếu dữ liệu"] as const;
  if (code === 0)
    return [night ? Moon : Sun, night ? "Trời quang" : "Trời nắng"] as const;
  if (code < 3) return [night ? CloudMoon : CloudSun, "Ít mây"] as const;
  if (code === 3) return [Cloud, "Nhiều mây"] as const;
  if (code <= 48) return [CloudFog, "Sương mù"] as const;
  if (code <= 57) return [CloudDrizzle, "Mưa phùn"] as const;
  if (code >= 95) return [CloudLightning, "Mưa dông"] as const;
  if ((code >= 71 && code <= 77) || code === 85 || code === 86)
    return [CloudSnow, "Tuyết rơi"] as const;
  return [CloudRain, code >= 80 ? "Mưa rào" : "Trời mưa"] as const;
}
export function Sky({
  code,
  night = false,
}: {
  code?: number;
  night?: boolean;
}) {
  const [Icon, text] = condition(code, night);
  return (
    <Icon
      role="img"
      aria-label={text}
      className={
        "sky " +
        (night
          ? "moon"
          : code != null && code < 3
            ? "sunny"
            : code != null && code >= 51
              ? "rainy"
              : "cloudy")
      }
    />
  );
}
export function Credit() {
  return (
    <a
      className="wx-credit"
      href="https://open-meteo.com/"
      target="_blank"
      rel="noreferrer"
    >
      Dữ liệu Open-Meteo ↗
    </a>
  );
}
function Places({ pick }: { pick: (v: Place) => void }) {
  const [term, set] = useState(""),
    [message, say] = useState("");
  const q = usePlaces(term);
  const { settings: p, update } = useWeatherSettings();
  function gps() {
    const fail = () =>
      say("Không lấy được vị trí. Hãy tìm tên tỉnh hoặc thành phố.");
    if (!navigator.geolocation) return fail();
    say("Đang xác định vị trí…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const lat = +coords.latitude.toFixed(2),
          lon = +coords.longitude.toFixed(2);
        pick({ name: "Vị trí thiết bị (" + lat + ", " + lon + ")", lat, lon });
        say("");
      },
      fail,
      { timeout: 8000, maximumAge: 600000 },
    );
  }
  function option(v: Place) {
    const saved = p.favorites.some((x) => x.lat === v.lat && x.lon === v.lon);
    return (
      <div className="line" key={v.lat + "," + v.lon}>
        <button
          type="button"
          className="wx-pick"
          onClick={() => {
            pick(v);
            set("");
            say("");
          }}
        >
          <MapPin />
          {v.name}
        </button>
        <Button
          type="button"
          variant="ghost"
          aria-label={(saved ? "Bỏ yêu thích " : "Yêu thích ") + v.name}
          aria-pressed={saved}
          onClick={() =>
            update({
              favorites: saved
                ? p.favorites.filter((x) => x.lat !== v.lat || x.lon !== v.lon)
                : [...p.favorites, v],
            })
          }
        >
          <Star fill={saved ? "currentColor" : "none"} />
        </Button>
      </div>
    );
  }
  return (
    <div className="wx-places">
      <b>{p.place?.name || "Chọn vị trí mặc định"}</b>
      {p.place && (
        <button
          type="button"
          className="link"
          onClick={() => update({ place: undefined })}
        >
          Xóa vị trí mặc định
        </button>
      )}
      <p>
        Vị trí lưu trên thiết bị này. Tọa độ làm tròn và từ khóa tìm kiếm được
        gửi đến Open-Meteo.
      </p>
      <Button type="button" onClick={gps}>
        <LocateFixed />
        Dùng vị trí thiết bị
      </Button>
      <input
        aria-label="Tìm địa điểm"
        placeholder="Tỉnh, thành phố hoặc địa điểm"
        maxLength={120}
        value={term}
        onChange={(e) => set(e.target.value)}
      />
      <div aria-live="polite">
        {message ||
          (term.trim().length >= 2
            ? q.isFetching
              ? "Đang tìm…"
              : q.isError
                ? "Không tìm được địa điểm"
                : q.isEnabled && !q.data?.length
                  ? "Không có kết quả"
                  : ""
            : "")}
      </div>
      {term.trim().length >= 2 ? (
        q.data?.map(option)
      ) : (
        <>
          {p.place && option(p.place)}
          {p.favorites.filter((x) => x.name !== p.place?.name).map(option)}
        </>
      )}
      <Credit />
    </div>
  );
}
export function WeatherSettings() {
  const { settings: p, update } = useWeatherSettings();
  return (
    <div className="wx-settings">
      {(
        [
          ["enabled", "Hiển thị thời tiết"],
          ["hourly", "Dự báo theo giờ"],
          ["warnings", "Cảnh báo cho sự kiện"],
          ["expanded", "Mở rộng thẻ thời tiết"],
        ] as const
      ).map(([k, v]) => (
        <label key={k}>
          <input
            type="checkbox"
            checked={p[k]}
            onChange={() => update({ [k]: !p[k] })}
          />
          {v}
        </label>
      ))}
      <div className="pair">
        <label>
          Nhiệt độ
          <select
            value={+p.fahrenheit}
            onChange={(e) => update({ fahrenheit: !!+e.target.value })}
          >
            <option value="0">°C</option>
            <option value="1">°F</option>
          </select>
        </label>
        <label>
          Tốc độ gió
          <select
            value={+p.mph}
            onChange={(e) => update({ mph: !!+e.target.value })}
          >
            <option value="0">km/h</option>
            <option value="1">mph</option>
          </select>
        </label>
      </div>
      <Places pick={(place) => update({ place, enabled: true })} />
    </div>
  );
}
const OpenSettings = createContext<() => void>(() => {});
export function WeatherControls({ children }: { children: ReactNode }) {
  const [open, set] = useState(false);
  return (
    <OpenSettings.Provider value={() => set(true)}>
      {children}
      {open && (
        <Modal title="Thời tiết" close={() => set(false)}>
          <WeatherSettings />
          <Button variant="default" onClick={() => set(false)}>
            Xong
          </Button>
        </Modal>
      )}
    </OpenSettings.Provider>
  );
}
export function LocationButton() {
  const show = useContext(OpenSettings);
  const { settings: p } = useWeatherSettings();
  return (
    <>
      <button className="wx-location" onClick={show}>
        <MapPin />
        <span>
          {p.enabled
            ? p.place?.name || "Chọn địa điểm thời tiết"
            : "Bật thời tiết"}
        </span>
        <Settings2 />
      </button>
    </>
  );
}
export type Forecast = ReturnType<typeof useForecast>;
export function missing(date: string, q: Forecast) {
  if (date > fmt(at(q.today) + 15 * day)) return "Chưa có dự báo";
  if (q.isFetching) return "Đang tải thời tiết…";
  if (q.isError) return "Không tải được thời tiết";
  return date > q.today ? "Chưa có dự báo" : "Không có dữ liệu thời tiết";
}
function Hourly({ d, p, now }: { d: WeatherDay; p: Prefs; now: number }) {
  const active = useRef<HTMLDivElement>(null);
  const hour = fmt(now, "yyyy-MM-dd'T'HH");
  useEffect(() => {
    const el = active.current;
    if (el?.parentElement) el.parentElement.scrollLeft = el.offsetLeft - 80;
  }, [hour, d.date]);
  return (
    <div className="wx-hours" tabIndex={0} aria-label="Thời tiết theo giờ">
      {d.hours.map((h) => {
        const current = h.time.startsWith(hour);
        return (
          <div
            key={h.time}
            ref={current ? active : undefined}
            aria-current={current ? "time" : undefined}
          >
            <span>{h.time.slice(11, 16)}</span>
            <Sky code={h.code} night={h.light === 0} />
            <b>{temp(h.temp, p)}</b>
            {h.chance != null && <small>{h.chance}%</small>}
          </div>
        );
      })}
    </div>
  );
}
export function WeatherCard({
  date,
  q,
  detail = false,
}: {
  date: string;
  q: Forecast;
  detail?: boolean;
}) {
  const { settings: p, update } = useWeatherSettings();
  const d = q.days.find((x) => x.date === date);
  const live = d?.current,
    night = live?.light === 0,
    code = live?.code ?? d?.code;
  const h = d?.hours.find((x) =>
    x.time.startsWith(fmt(q.now, "yyyy-MM-dd'T'HH")),
  );
  const expanded = detail || p.expanded;
  if (!p.enabled && !detail) return null;
  if (!d || !p.place)
    return (
      <div className="wx-empty">
        {!p.place && (
          <span>
            <CloudSun />
            Thời tiết trong ngày
          </span>
        )}
        {!detail && <LocationButton />}
        {p.place && (
          <span role="status" className={q.isFetching ? "wx-skeleton" : ""}>
            {missing(date, q)}
          </span>
        )}
        {q.isError && <Button onClick={() => q.refetch()}>Thử lại</Button>}
      </div>
    );
  const humidity = d.hours.flatMap((x) =>
    x.humidity == null ? [] : [x.humidity],
  );
  const humid =
    live?.humidity ??
    (humidity.length
      ? Math.round(humidity.reduce((a, b) => a + b) / humidity.length)
      : undefined);
  const tone = night
    ? "night"
    : code != null && code < 3
      ? "clear"
      : code != null && code >= 51
        ? "rain"
        : "cloud";
  return (
    <motion.section
      className={"wx-card " + tone}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.22 }}
    >
      <div className="wx-top">
        {detail ? <b>{p.place.name}</b> : <LocationButton />}
        {!detail && (
          <button
            aria-label={expanded ? "Thu gọn thời tiết" : "Mở rộng thời tiết"}
            aria-expanded={expanded}
            onClick={() => update({ expanded: !expanded })}
          >
            <ChevronDown />
          </button>
        )}
      </div>
      <div className="wx-summary">
        <div className="wx-main">
          <Sky code={code} night={night} />
          <motion.strong
            key={live?.temp ?? d.high}
            initial={{ opacity: 0.5 }}
            animate={{ opacity: 1 }}
          >
            {temp(live?.temp ?? d.high, p)}
            {p.fahrenheit ? "F" : "C"}
          </motion.strong>
          <div>
            <b>{condition(code, night)[1]}</b>
            <small>
              {label(date, q.today)} ·{" "}
              {live?.temp != null ? "Hiện tại" : "Cao nhất"}
            </small>
          </div>
        </div>
        <div className="wx-metrics">
          <span>
            ↑ {temp(d.high, p)} &nbsp; ↓ {temp(d.low, p)}
          </span>
          <span title="Xác suất mưa cao nhất">
            <Umbrella />
            {unit(d.chance, "%")}
          </span>
          <span title={live?.humidity == null ? "Độ ẩm trung bình" : "Độ ẩm"}>
            <Droplets />
            {unit(humid, "%")}
          </span>
          <span title={live?.wind == null ? "Gió mạnh nhất" : "Tốc độ gió"}>
            <Wind />
            {wind(live?.wind ?? d.wind, p)}
          </span>
        </div>
      </div>
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            className="wx-more"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
          >
            {p.hourly && d.hours.length > 0 && (
              <Hourly d={d} p={p} now={q.now} />
            )}
            <div className="wx-sub">
              {live?.feels != null && (
                <span>Cảm nhận {temp(live.feels, p)}</span>
              )}
              <span>Mưa {unit(d.rain, " mm")}</span>
              <span>
                {h?.uv != null ? "UV" : "UV tối đa"} {h?.uv ?? d.uv ?? "—"}
              </span>
              <span>
                <Sunrise aria-label="Mặt trời mọc" />
                {d.sunrise || "—"}
              </span>
              <span>
                <Sunset aria-label="Mặt trời lặn" />
                {d.sunset || "—"}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <Credit />
    </motion.section>
  );
}
export function EventWeather({
  start,
  end,
  location,
}: {
  start: number;
  end: number;
  location: string;
}) {
  const { settings: p } = useWeatherSettings();
  const [pick, set] = useState<Place>(),
    [search, find] = useState("");
  useEffect(() => {
    set(undefined);
    find("");
  }, [location]);
  const places = usePlaces(search);
  const valid = Number.isFinite(start) && Number.isFinite(end) && start < end;
  const from = valid ? fmt(start) : "",
    to = valid ? fmt(end - 1) : "";
  const long = valid && at(to) - at(from) >= 16 * day;
  const place = pick ?? p.place;
  const q = useForecast(place, from, to, p.enabled && valid && !long);
  if (!valid || !p.enabled || (!place && !location)) return null;
  const summary = eventSummary(q.days, start, end);
  return (
    <div className="wx-event">
      <b>
        {label(from, q.today)} · {place?.name || "Chọn vị trí"}
      </b>
      {place &&
        (summary.count ? (
          <>
            <div className="line flex-wrap">
              <Sky code={summary.code} />
              {condition(summary.code)[1]} · {temp(summary.low, p)} –{" "}
              {temp(summary.high, p)} · Mưa tối đa {unit(summary.chance, "%")}
            </div>
            {summary.partial && (
              <small>Chỉ có dữ liệu một phần thời gian.</small>
            )}
            {p.warnings && summary.alerts.length > 0 && (
              <p>Có thể gặp {summary.alerts.join(", ").toLowerCase()}.</p>
            )}
            <Credit />
          </>
        ) : (
          <p>{long ? "Khoảng sự kiện vượt 16 ngày" : missing(from, q)}</p>
        ))}
      {location.trim().length >= 2 && (
        <button
          type="button"
          className="link"
          onClick={() => find(location.trim().slice(0, 120))}
        >
          Tìm thời tiết tại {location}
        </button>
      )}
      {search && (
        <>
          {places.isError
            ? "Không thể tìm địa điểm"
            : places.isEnabled && places.data?.length === 0
              ? "Không có kết quả"
              : places.data?.map((x) => (
                  <button
                    key={x.lat + "," + x.lon}
                    type="button"
                    onClick={() => {
                      set(x);
                      find("");
                    }}
                  >
                    {x.name}
                  </button>
                ))}
        </>
      )}
      {pick && (
        <button type="button" onClick={() => set(undefined)}>
          Dùng vị trí mặc định
        </button>
      )}
    </div>
  );
}
