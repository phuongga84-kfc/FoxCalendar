import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { LogOut, Download } from "lucide-react";
import {
  api,
  save,
  useSession,
  write,
  download,
  withSessionLock,
} from "../../services/api";
import { Button, Modal, Loading, ErrorState } from "../../components/ui";
import { types } from "../../../../packages/shared-types/index";
import { lazy, Suspense, useState } from "react";
const WeatherSettings = lazy(() =>
  import("../weather/Weather").then((m) => ({ default: m.WeatherSettings })),
);
export function Account({
  close,
  inbox,
}: {
  close: () => void;
  inbox: boolean;
}) {
  const [erasing, setErasing] = useState(false);
  const [pending, setPending] = useState(false);
  const q = useQuery({ queryKey: ["inbox"], queryFn: () => api("inbox") }),
    p = q.data,
    user = useSession((s) => s.session!.user);
  const leave = () => {
    close();
    save();
  };
  return (
    <Modal title={inbox ? "Thông báo" : user.name} close={close}>
      {q.isLoading ? (
        <Loading />
      ) : q.isError ? (
        <ErrorState retry={q.refetch} />
      ) : inbox ? (
        p.notifications.length ? (
          p.notifications.map((n: any) => (
            <article key={n._id}>
              {n.message}
              <small>
                {new Date(n.createdAt).toLocaleString("vi", {
                  timeZone: "Asia/Ho_Chi_Minh",
                })}
              </small>
            </article>
          ))
        ) : (
          <p>Chưa có thông báo mới.</p>
        )
      ) : (
        <>
          <p>{user.email} · Giờ Việt Nam (UTC+7)</p>
          <details>
            <summary>Thời tiết</summary>
            <Suspense fallback={<Loading />}>
              <WeatherSettings />
            </Suspense>
          </details>
          <details>
            <summary>Nhận thông báo</summary>
            {types.map((t, i) => (
              <label key={t}>
                <input
                  type="checkbox"
                  checked={!p.disabled.includes(t)}
                  onChange={(e) =>
                    write("settings", {
                      ...p,
                      disabled: e.target.checked
                        ? p.disabled.filter((x: string) => x !== t)
                        : [...p.disabled, t],
                    })
                  }
                />
                {
                  [
                    "Lời mời",
                    "Bình chọn",
                    "Chốt giờ",
                    "Thay đổi",
                    "Nhắc lịch",
                    "Trùng lịch",
                  ][i]
                }
              </label>
            ))}
            {p.key &&
              "PushManager" in window &&
              "serviceWorker" in navigator && (
                <Button
                  onClick={async () => {
                    try {
                      if (
                        !p.pushEnabled &&
                        (await Notification.requestPermission()) !== "granted"
                      ) {
                        toast.error("Hãy cho phép thông báo trong trình duyệt");
                        return;
                      }
                      const reg = await navigator.serviceWorker.ready;
                      const previous = await reg.pushManager.getSubscription();
                      if (p.pushEnabled) {
                        await api("settings", {
                          disabled: p.disabled,
                          muted: p.muted,
                          push: null,
                        });
                        await previous?.unsubscribe();
                        await q.refetch();
                        toast.success("Đã tắt Web Push");
                        return;
                      }
                      if (previous) await previous.unsubscribe();
                      const sub = await reg.pushManager.subscribe({
                        userVisibleOnly: true,
                        applicationServerKey: p.key,
                      });
                      await api("settings", {
                        disabled: p.disabled,
                        muted: p.muted,
                        push: sub.toJSON(),
                      });
                      await q.refetch();
                      toast.success("Đã bật Web Push");
                    } catch {
                      toast.error("Chưa bật được thông báo trình duyệt");
                    }
                  }}
                >
                  {p.pushEnabled ? "Tắt Web Push" : "Bật Web Push"}
                </Button>
              )}
          </details>
          <details>
            <summary>Lịch ICS</summary>
            <Button
              onClick={() =>
                import("../../services/ics")
                  .then((m) => m.exportYear())
                  .catch(() => toast.error("Không xuất được lịch"))
              }
            >
              Xuất từng lần trong năm hiện tại
            </Button>
            <label>
              Nhập sự kiện đơn (UTC hoặc Việt Nam)
              <input
                type="file"
                accept=".ics"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f)
                    try {
                      if (
                        await (await import("../../services/ics")).importFile(f)
                      )
                        toast.success("Đã nhập lịch");
                    } catch {
                      toast.error(
                        "Cần ICS hợp lệ, tối đa 100 mục đơn có UID và thời gian chính xác đến phút.",
                      );
                    }
                }}
              />
            </label>
          </details>
          <Button
            onClick={async () =>
              download(
                "foxcalendar.json",
                JSON.stringify(await api("export"), null, 2),
              )
            }
          >
            <Download /> Xuất dữ liệu JSON
          </Button>
          <Button
            onClick={async () => {
              try {
                await withSessionLock(async () => {
                  await api("auth/logout", {});
                  leave();
                });
              } catch {
                toast.error("Không thể đăng xuất");
              }
            }}
          >
            <LogOut /> Đăng xuất
          </Button>
          {erasing ? (
            <form
              onSubmit={async (event) => {
                event.preventDefault();
                if (pending) return;
                const password = new FormData(event.currentTarget).get(
                  "password",
                );
                setPending(true);
                try {
                  await api("erase", { password });
                  leave();
                } catch (error) {
                  toast.error((error as Error).message);
                  setPending(false);
                }
              }}
            >
              <p>Tài khoản và lịch cá nhân sẽ bị xóa vĩnh viễn.</p>
              <label>
                Mật khẩu hiện tại
                <input
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                />
              </label>
              <Button
                type="button"
                disabled={pending}
                onClick={() => setErasing(false)}
              >
                Hủy
              </Button>
              <Button className="danger" type="submit" busy={pending}>
                Xác nhận xóa vĩnh viễn
              </Button>
            </form>
          ) : (
            <Button className="danger" onClick={() => setErasing(true)}>
              Xóa tài khoản
            </Button>
          )}
        </>
      )}
    </Modal>
  );
}
