import { useState } from "react";
import { useForm } from "react-hook-form";

import { Button, Modal } from "../../components/ui";
import { client, write } from "../../services/api";
import { event, type Item } from "../../../../packages/shared-types/index";
import {
  fmt,
  at,
  day,
  minute,
  starts,
  overlaps,
} from "../../../../packages/availability-engine/index";
export function Editor({
  date,
  item: e,
  close,
}: {
  date: string;
  item?: Item;
  close: () => void;
}) {
  const [scope, choose] = useState(e && e.repeat !== "none" ? "one" : "all");
  const original =
      e && scope === "all" ? e.origin : (e?.start ?? at(date, "09:00")),
    finish = original + (e ? e.end - e.start : 60 * minute);
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { isSubmitting },
  } = useForm({
    defaultValues: {
      title: e?.title || "",
      kind: e?.kind || "Cá nhân",
      color: e?.color || "#225de2",
      location: e?.location || "",
      notes: e?.notes || "",
      allDay: e?.allDay ?? false,
      busy: e?.busy ?? true,
      start: fmt(original),
      end: fmt(finish - (e?.allDay ? day : 0)),
      from: fmt(original, "HH:mm"),
      to: fmt(finish, "HH:mm"),
      repeat: e?.repeat || "none",
      weekdays: e?.weekdays.map(String) || [],
      until: e?.until || "",
      count: e?.count?.toString() || "",
      before: e?.before || 0,
      after: e?.after || 0,
      reminder: e?.reminder?.toString() || "",
      privacy: e?.privacy || "status",
    },
  });
  const all = watch("allDay"),
    repeat = watch("repeat");
  function change(next: string) {
    choose(next);
    if (e) {
      const t = next === "all" ? e.origin : e.start;
      setValue("start", fmt(t));
      setValue("end", fmt(t + e.end - e.start - (all ? day : 0)));
      if (e.count)
        setValue(
          "count",
          String(
            e.count -
              (next === "future"
                ? [...starts({ ...e, start: e.origin }, e.start)].length
                : 0),
          ),
        );
    }
  }
  const [issue, warn] = useState("");
  const send = (
    data?: Omit<Item, "id" | "origin" | "version" | "activity">,
  ) => {
    // Only predict single events. The server resolves recurring edits and exceptions.
    const preview = async () => {
      if ((e && e.repeat !== "none") || (data && data.repeat !== "none"))
        return () => {};
      const filter = { queryKey: ["events"], type: "active" as const };
      await client.cancelQueries(filter);
      const previous = client.getQueriesData<Item[]>(filter);
      const snapshots = previous.map(([key, items]) => {
        const range = key[1] as { from: string; to: string };
        const next = (items || []).filter((x) => x.id !== e?.id);
        if (
          data &&
          overlaps(data, { start: at(range.from), end: at(range.to) + day })
        )
          next.push({
            ...data,
            id: e?.id || crypto.randomUUID(),
            version: e?.version || 0,
            origin: data.start,
          });
        const saved = client.setQueryData(
          key,
          next.sort((a, b) => a.start - b.start),
        );
        return () => {
          if (client.getQueryData(key) === saved)
            client.setQueryData(key, items);
        };
      });
      return () => snapshots.forEach((restore) => restore());
    };
    return e
      ? write(
          "edit",
          { id: e.id, version: e.version, scope, start: e.start, data },
          close,
          preview,
        )
      : write("events", data, close, preview);
  };
  if (e?.activity)
    return (
      <Modal title={e.title} close={close}>
        <p>
          {fmt(e.start, "dd/MM HH:mm")} – {fmt(e.end, "dd/MM HH:mm")}
        </p>
        Thay đổi phản hồi trong Lịch nhóm.
      </Modal>
    );
  return (
    <Modal title={e ? "Sửa sự kiện" : "Tạo sự kiện"} close={close}>
      <form
        onSubmit={handleSubmit((v) => {
          const start = at(v.start, all ? "00:00" : v.from),
            end = at(v.end, all ? "00:00" : v.to) + (all ? day : 0);
          const recurring = scope !== "one" && repeat !== "none";
          const data = event.safeParse({
            ...v,
            start,
            end,
            repeat: recurring ? repeat : "none",
            weekdays:
              recurring && repeat === "weekly" ? v.weekdays.map(Number) : [],
            before: +v.before,
            after: +v.after,
            reminder: v.reminder === "" ? undefined : +v.reminder,
            until: (recurring && v.until) || undefined,
            count: recurring && v.count ? +v.count : undefined,
          });
          if (!data.success) {
            warn(
              "Kiểm tra thông tin, ngày lặp và giờ kết thúc. Qua đêm cần chọn ngày kế tiếp.",
            );
            return;
          }
          warn("");
          return send(data.data);
        })}
      >
        {e && e.repeat !== "none" && (
          <label>
            Phạm vi
            <select value={scope} onChange={(x) => change(x.target.value)}>
              <option value="one">Chỉ sự kiện này</option>
              <option value="future">Lần này và tiếp theo</option>
              <option value="all">Toàn bộ chuỗi</option>
            </select>
          </label>
        )}
        <label>
          Tên sự kiện
          <input
            {...register("title")}
            required
            maxLength={100}
            placeholder="Ví dụ: Học tiếng Anh"
          />
        </label>
        <div className="line">
          <label className="grow">
            Loại
            <input {...register("kind")} required list="kinds" />
          </label>
          <datalist id="kinds">
            {["Cá nhân", "Lịch học", "Làm việc", "Ngủ", "Di chuyển"].map(
              (x) => (
                <option key={x}>{x}</option>
              ),
            )}
          </datalist>
          <label>
            Màu
            <input type="color" {...register("color")} />
          </label>
        </div>
        <div className="line">
          <label>
            <input type="checkbox" {...register("allDay")} /> Cả ngày
          </label>
          <label>
            <input type="checkbox" {...register("busy")} /> Tính là bận
          </label>
        </div>
        <div className="pair">
          <label>
            Bắt đầu
            <input type="date" required {...register("start")} />
            {!all && <input required type="time" {...register("from")} />}
          </label>
          <label>
            Kết thúc
            <input required type="date" {...register("end")} />
            {!all && <input required type="time" {...register("to")} />}
          </label>
        </div>
        {scope !== "one" && (
          <>
            <label>
              Lặp lại
              <select {...register("repeat")}>
                {["none", "daily", "weekly", "monthly", "yearly"].map(
                  (x, i) => (
                    <option key={x} value={x}>
                      {
                        [
                          "Không lặp",
                          "Hằng ngày",
                          "Hằng tuần",
                          "Hằng tháng",
                          "Hằng năm",
                        ][i]
                      }
                    </option>
                  ),
                )}
              </select>
            </label>
            {repeat === "weekly" && (
              <div className="line flex-wrap">
                {[1, 2, 3, 4, 5, 6, 0].map((n) => (
                  <label key={n}>
                    <input
                      type="checkbox"
                      {...register("weekdays")}
                      value={n}
                    />
                    {n ? "T" + (n + 1) : "CN"}
                  </label>
                ))}
              </div>
            )}
            {repeat !== "none" && (
              <div className="pair">
                <label>
                  Đến hết ngày
                  <input type="date" {...register("until")} />
                </label>
                <label>
                  Hoặc số lần
                  <input type="number" min={1} {...register("count")} />
                </label>
              </div>
            )}
          </>
        )}
        <details>
          <summary>Địa điểm, ghi chú, nhắc và thời gian đệm</summary>
          <label>
            Địa điểm
            <input {...register("location")} />
          </label>
          <label>
            Ghi chú
            <textarea {...register("notes")} />
          </label>
          <datalist id="mins">
            {[0, 15, 30, 60].map((m) => (
              <option key={m}>{m}</option>
            ))}
          </datalist>
          <div className="pair">
            {(["before", "after"] as const).map((k) => (
              <label key={k}>
                Đệm {k === "before" ? "trước" : "sau"} (phút)
                <input
                  list="mins"
                  type="number"
                  min={0}
                  max={1440}
                  {...register(k)}
                />
              </label>
            ))}
          </div>
          <label>
            Nhắc trước (phút)
            <input
              type="number"
              list="mins"
              min={0}
              max={10080}
              placeholder="Không nhắc"
              {...register("reminder")}
            />
          </label>
        </details>
        <label>
          Quyền chia sẻ tối đa
          <select {...register("privacy")}>
            <option value="status">Chỉ bận/rảnh</option>
            <option value="details">Chi tiết nếu nhóm được phép</option>
            <option value="hidden">Ẩn trạng thái</option>
          </select>
        </label>
        <div className="line justify-between">
          {e && (
            <Button
              type="button"
              className="danger"
              onClick={() => confirm("Xóa trong phạm vi đã chọn?") && send()}
            >
              Xóa
            </Button>
          )}
          {issue && (
            <p role="alert" className="danger">
              {issue}
            </p>
          )}
          <Button className="grow" variant="default" busy={isSubmitting}>
            Lưu sự kiện
          </Button>
        </div>
      </form>
    </Modal>
  );
}
