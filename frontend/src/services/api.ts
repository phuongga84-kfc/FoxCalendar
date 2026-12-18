import { useSession, type Session } from "../stores/session";
import { QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
export { useSession } from "../stores/session";
export { download } from "../utils/download";
export const base = import.meta.env.VITE_API_URL || "";
export const client = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 15000 } },
});
export function save(session?: Session) {
  clearTimeout(retryTimer);
  retryDelay = 2000;
  if (session?.user.id !== useSession.getState().session?.user.id)
    client.clear();
  useSession.setState({ session, restoring: false, unavailable: false });
  if (session) localStorage.setItem("session", "1");
  else localStorage.removeItem("session");
}
class RequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
let refreshing: Promise<void> | undefined;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let retryDelay = 2000;
export function withSessionLock<T>(work: () => Promise<T>): Promise<T> {
  return navigator.locks
    ? navigator.locks.request("fox-session", work).then((v) => v)
    : work();
}
export function refresh() {
  if (refreshing) return refreshing;
  clearTimeout(retryTimer);
  const renew = async () => {
    const previous = useSession.getState().session;
    try {
      const result = await api("auth/refresh", { restore: !previous });
      if (useSession.getState().session !== previous) return;
      save(result.guest ? undefined : result);
    } catch (error) {
      if (useSession.getState().session !== previous) return;
      if (error instanceof RequestError && error.status === 401) {
        save();
        return;
      }
      useSession.setState({ unavailable: true, restoring: false });
      retryTimer = setTimeout(() => void refresh(), retryDelay);
      retryDelay = Math.min(60000, retryDelay * 2);
    }
  };
  return (refreshing = withSessionLock(renew).finally(() => {
    refreshing = undefined;
  }));
}
export async function api(
  path: string,
  body?: unknown,
  retry = true,
): Promise<any> {
  const current = useSession.getState().session;
  const res = await fetch(base + "/api/" + path, {
    credentials: "include",
    keepalive: path === "auth/refresh",
    method: body ? "POST" : "GET",
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(current ? { Authorization: "Bearer " + current.token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401 && retry && !path.startsWith("auth/") && current) {
    if (useSession.getState().session?.token === current.token) await refresh();
    if (useSession.getState().session?.user.id === current.user.id)
      return api(path, body, false);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data)
    throw new RequestError(
      data?.error || "Không kết nối được máy chủ",
      res.status,
    );
  return data;
}
// Merge the Socket.IO invalidation and REST completion for one mutation.
let batch: { promise: Promise<void> } | undefined;
export function scheduleSync() {
  if (batch) return batch.promise;
  const promise = new Promise<void>((resolve, reject) => {
    setTimeout(() => {
      batch = undefined;
      void client
        .invalidateQueries({ refetchType: "active" }, { throwOnError: true })
        .then(resolve, reject);
    }, 120);
  });
  batch = { promise };
  return promise;
}
const inFlight = new Set<string>();
export async function write(
  path: string,
  body: unknown,
  onDone?: (data: any) => void,
  optimistic?: () => Promise<() => void>,
) {
  const key = path + JSON.stringify(body);
  if (inFlight.has(key)) return;
  inFlight.add(key);
  let rollback: (() => void) | undefined;
  try {
    rollback = await optimistic?.();
    const result = await api(path, body);
    await scheduleSync().catch(() => toast.warning("Đã lưu, đang chờ đồng bộ"));
    onDone?.(result);
    toast.success("Đã cập nhật");
  } catch (e) {
    rollback?.();
    toast.error((e as Error).message);
    void client.invalidateQueries();
  } finally {
    inFlight.delete(key);
  }
}
