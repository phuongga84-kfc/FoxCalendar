import ICAL from "ical.js";
import { fmt, at, day } from "../../../packages/availability-engine/index";
import { event, type Item } from "../../../packages/shared-types/index";
import { download, api, client } from "./api";
export async function exportYear() {
  const year = fmt(Date.now(), "yyyy");
  const events: Item[] = await api(
    "events?from=" + year + "-01-01&to=" + year + "-12-31",
  );
  const c = new ICAL.Component("vcalendar");
  c.addPropertyWithValue("version", "2.0");
  c.addPropertyWithValue("prodid", "-//FoxLabs//FoxCalendar//VI");
  for (const e of events) {
    const x = new ICAL.Event();
    x.uid = e.id + "-" + e.start + "@foxcalendar";
    x.summary = e.title;
    x.description = e.notes;
    x.location = e.location;
    const time = (v: number) =>
      e.allDay
        ? ICAL.Time.fromDateString(fmt(v))
        : ICAL.Time.fromJSDate(new Date(v), true);
    x.startDate = time(e.start);
    x.endDate = time(e.end);
    x.component.addPropertyWithValue("dtstamp", ICAL.Time.now());
    x.component.addPropertyWithValue(
      "transp",
      e.busy ? "OPAQUE" : "TRANSPARENT",
    );
    c.addSubcomponent(x.component);
  }
  download("FoxCalendar-" + year + ".ics", c.toString());
}
export async function importFile(f: File) {
  if (f.size > 500000) throw Error("Tệp tối đa 500 KB");
  const components = new ICAL.Component(
    ICAL.parse(await f.text()),
  ).getAllSubcomponents("vevent");
  if (!components.length || components.length > 100)
    throw Error("Cần 1–100 sự kiện");
  const entries = components.map((c) => {
    const e = new ICAL.Event(c);
    if (
      !c.hasProperty("dtend") &&
      !c.hasProperty("duration") &&
      !e.startDate.isDate
    )
      throw Error("Thiếu giờ kết thúc");
    if (
      !e.uid ||
      ["rrule", "rdate", "recurrence-id", "exdate"].some((k) =>
        c.hasProperty(k),
      )
    )
      throw Error("Chỉ hỗ trợ sự kiện đơn có UID");
    const convert = (prop: string, t: ICAL.Time) => {
      const tz = c.getFirstProperty(prop)?.getParameter("tzid");
      if (tz && tz !== "Asia/Ho_Chi_Minh" && tz !== "Asia/Saigon")
        throw Error("Chỉ hỗ trợ UTC hoặc giờ Việt Nam");
      return t.isDate
        ? at(t.toString())
        : Date.parse(
            t.toString() + (t.toString().endsWith("Z") ? "" : "+07:00"),
          );
    };
    if (e.uid.endsWith("@foxcalendar"))
      throw Error("Không nhập lại bản xuất FoxCalendar");
    const start = convert("dtstart", e.startDate);
    return {
      uid: e.uid,
      cancel: c.getFirstPropertyValue("status") === "CANCELLED",
      data: event.parse({
        title: e.summary || "Sự kiện ICS",
        kind: "ICS",
        location: e.location || "",
        notes: e.description || "",
        start,
        end:
          c.hasProperty("dtend") || c.hasProperty("duration")
            ? convert("dtend", e.endDate)
            : start + day,
        allDay: e.startDate.isDate,
        busy: c.getFirstPropertyValue("transp") !== "TRANSPARENT",
        before: 0,
        after: 0,
        repeat: "none",
        weekdays: [],
        color: "#2563eb",
        privacy: "status",
      }),
    };
  });
  if (
    confirm(
      "Nhập " +
        entries.length +
        " mục? UID đã có từ ICS sẽ được cập nhật, mục CANCELLED sẽ bị xóa.",
    )
  ) {
    await api("import", { entries });
    await client.invalidateQueries();
    return true;
  }
}
