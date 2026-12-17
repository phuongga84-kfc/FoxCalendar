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
  if (session?.user.id !== useSession.getState().session?.user.id)
    client.clear();
  useSession.setState({ session });
  if (session) localStorage.setItem("session", "1");
  else localStorage.removeItem("session");
}
let refreshing: Promise<void> | undefined;
export function refresh() {
  const renew = async () => {
    try {
      if (localStorage.session) save(await api("auth/refresh", {}));
    } catch {
      save();
    }
  };
  return (refreshing ??= (
    navigator.locks ? navigator.locks.request("fox-session", renew) : renew()
  )
    .then(() => {})
    .finally(() => (refreshing = undefined)));
}
export async function api(
  path: string,
  body?: unknown,
  retry = true,
): Promise<any> {
  const current = useSession.getState().session;
  const res = await fetch(base + "/api/" + path, {
    credentials: "include",
    method: body ? "POST" : "GET",
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(current ? { Authorization: "Bearer " + current.token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401 && retry && !path.startsWith("auth/") && current) {
    await refresh();
    if (useSession.getState().session?.user.id === current.user.id)
      return api(path, body, false);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data)
    throw Error(data?.error || "Không kết nối được máy chủ");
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
