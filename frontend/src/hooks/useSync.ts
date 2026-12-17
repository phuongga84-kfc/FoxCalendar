import { useState, useEffect } from "react";
import { io } from "socket.io-client";
import { scheduleSync, refresh, base } from "../services/api";
export function useSync(token?: string) {
  const [state, set] = useState("Đang đồng bộ");
  useEffect(() => {
    if (!token) return;
    let alive = true,
      generation = 0;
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
