import { useState, useEffect } from "react";
import { io } from "socket.io-client";
import { scheduleSync, refresh, base } from "../services/api";
export function useSync(token?: string) {
  const [state, set] = useState("Đang đồng bộ");
  useEffect(() => {
    if (!token) return;
    let alive = true,
      generation = 0;
    if (import.meta.env.VITE_SYNC_MODE === "sse") {
      let since = "";
      let controller: AbortController | undefined;
      let timer: ReturnType<typeof setTimeout>;
      let retry = 1000;
      const listen = async () => {
        clearTimeout(timer);
        controller?.abort();
        const current = ++generation;
        if (!navigator.onLine) return set("Mất kết nối");
        if (document.hidden) return;
        controller = new AbortController();
        try {
          const res = await fetch(
            base + "/api/stream?since=" + encodeURIComponent(since),
            {
              signal: AbortSignal.any([
                controller.signal,
                AbortSignal.timeout(25000),
              ]),
              headers: {
                Authorization: "Bearer " + token,
                Accept: "text/event-stream",
              },
              cache: "no-store",
            },
          );
          if (!alive || current !== generation) return;
          if (res.status === 401) return void refresh();
          if (!res.ok) throw new Error();
          const message = await res.text();
          if (!alive || current !== generation) return;
          const version = /^id: ([a-z0-9-]+)$/m.exec(message)?.[1];
          if (!version) throw new Error();
          if (version !== since) await scheduleSync();
          if (!alive || current !== generation) return;
          since = version;
          retry = 1000;
          set("Đã đồng bộ");
          timer = setTimeout(listen, 100);
        } catch {
          if (!alive || current !== generation) return;
          set("Mất kết nối");
          since = "";
          void scheduleSync().catch(() => {});
          timer = setTimeout(listen, retry);
          retry = Math.min(15000, retry * 2);
        }
      };
      const renew = setTimeout(refresh, 13 * 60000);
      const reconnect = () => {
        since = "";
        void listen();
      };
      window.addEventListener("online", reconnect);
      window.addEventListener("offline", reconnect);
      document.addEventListener("visibilitychange", reconnect);
      void listen();
      return () => {
        alive = false;
        controller?.abort();
        clearTimeout(timer);
        clearTimeout(renew);
        window.removeEventListener("online", reconnect);
        window.removeEventListener("offline", reconnect);
        document.removeEventListener("visibilitychange", reconnect);
      };
    }
    if (import.meta.env.VITE_SYNC_MODE === "poll") {
      const update = async () => {
        const seq = ++generation;
        if (!navigator.onLine) return set("Mất kết nối");
        try {
          await scheduleSync();
          if (alive && seq === generation) set("Đã đồng bộ");
        } catch {
          if (alive && seq === generation) set("Mất kết nối");
        }
      };
      void update();
      const timer = setInterval(() => {
        if (!document.hidden) void update();
      }, 5000);
      const renew = setTimeout(refresh, 13 * 60000);
      window.addEventListener("offline", update);
      window.addEventListener("online", update);
      window.addEventListener("focus", update);
      return () => {
        alive = false;
        clearInterval(timer);
        clearTimeout(renew);
        window.removeEventListener("offline", update);
        window.removeEventListener("online", update);
        window.removeEventListener("focus", update);
      };
    }
    const socket = io(base || location.origin, { auth: { token } });

    const sync = async () => {
      const current = ++generation;
      set("Đang đồng bộ");

      try {
        await scheduleSync();
        if (alive && socket.connected && current === generation)
          set("Đã đồng bộ");
      } catch {
        if (alive && current === generation) set("Mất kết nối");
      }
    };
    socket.on("sync", sync);
    socket.on("connect", sync);
    socket.on("disconnect", (reason) => {
      if (alive) {
        set("Mất kết nối");
        if (reason === "io server disconnect") void refresh();
      }
    });
    socket.io.on("reconnect_attempt", () => set("Đang kết nối lại"));
    socket.on("connect_error", (err) => {
      set("Mất kết nối");
      if (err.message === "401") void refresh();
    });
    const offline = () => {
      ++generation;
      socket.disconnect();
      set("Mất kết nối");
    };
    const online = () => {
      set("Đang kết nối lại");
      socket.connect();
    };
    window.addEventListener("offline", offline);
    window.addEventListener("online", online);
    if (!navigator.onLine) offline();
    const renew = setTimeout(refresh, 13 * 60000);
    return () => {
      alive = false;
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", online);
      clearTimeout(renew);
      socket.io.off("reconnect_attempt");
      socket.disconnect();
    };
  }, [token]);
  return state;
}
