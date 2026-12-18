import "@fontsource-variable/inter/index.css";
import { useSync } from "./hooks/useSync";
import { Avatar, Marker } from "./components/motion";
import { Monitor, CloudCheck, CloudOff, RefreshCw, Globe2 } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { Login } from "./features/auth/Login";
import { Account } from "./features/notifications/Account";
import { useState, useEffect, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { motion, MotionConfig } from "motion/react";
import { Toaster } from "sonner";
import { CalendarDays, UsersRound, Moon, Sun, Bell, LogIn } from "lucide-react";
import { Calendar } from "./features/calendar/Calendar";
import { Button, Loading } from "./components/ui";
import { client, refresh, save, useSession } from "./services/api";
import "./style.css";
import "./design.css";
const Groups = lazy(() => import("./features/groups/Groups"));
const invite = location.hash.startsWith("#join=") ? location.hash.slice(6) : "";
if (invite) history.replaceState(null, "", "/");
function App() {
  const [group, set] = useState(!!invite),
    [mode, show] = useState(""),
    [theme, setTheme] = useState(localStorage.theme || "system"),
    { session, restoring, unavailable } = useSession();
  useEffect(() => {
    document.documentElement.classList.toggle(
      "dark",
      theme === "dark" ||
        (theme === "system" &&
          matchMedia("(prefers-color-scheme: dark)").matches),
    );
    localStorage.theme = theme;
  }, [theme]);
  useEffect(() => {
    void refresh();
    const online = () => {
      if (useSession.getState().unavailable) void refresh();
    };
    window.addEventListener("online", online);
    const storage = (e: StorageEvent) => {
      if (e.key === "session" && !e.newValue) {
        show("");
        save();
      }
    };
    window.addEventListener("storage", storage);
    return () => {
      window.removeEventListener("storage", storage);
      window.removeEventListener("online", online);
    };
  }, []);
  const sync = useSync(session?.token);
  const Cloud =
    sync === "Đã đồng bộ"
      ? CloudCheck
      : sync === "Mất kết nối"
        ? CloudOff
        : RefreshCw;
  const login = () =>
      restoring || unavailable ? void refresh() : show("login"),
    close = () => show("");
  return (
    <MotionConfig reducedMotion="user">
      <header>
        <div className="wrap">
          <button className="brand" onClick={() => set(false)}>
            <img src="/fox.svg" alt="" />
            Fox<span>Calendar</span>
          </button>
          <nav>
            {["Xem lịch", "Lịch nhóm"].map((x, i) => (
              <button
                key={x}
                aria-current={group === !!i ? "page" : undefined}
                onClick={() => set(!!i)}
              >
                {group === !!i && <Marker id="nav" />}
                {i ? <UsersRound /> : <CalendarDays />}
                {x}
              </button>
            ))}
          </nav>
          <div className="line">
            {session ? (
              <span role="status" title={sync} className="sync">
                <Cloud />
                <span>{sync}</span>
              </span>
            ) : (
              <span className="sync">
                <Globe2 />
                <span>GMT+7</span>
              </span>
            )}
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <button aria-label="Đổi giao diện" className="ghost">
                  {theme === "dark" ? (
                    <Moon />
                  ) : theme === "light" ? (
                    <Sun />
                  ) : (
                    <Monitor />
                  )}
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  className="menu"
                  align="end"
                  sideOffset={7}
                >
                  {["system", "light", "dark"].map((k, i) => (
                    <DropdownMenu.Item
                      key={k}
                      data-active={theme === k}
                      onSelect={() => setTheme(k)}
                    >
                      {
                        [
                          <Monitor key="m" />,
                          <Sun key="s" />,
                          <Moon key="d" />,
                        ][i]
                      }
                      {["Theo hệ thống", "Sáng", "Tối"][i]}
                    </DropdownMenu.Item>
                  ))}
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
            {session ? (
              <>
                <Button
                  variant="ghost"
                  aria-label="Thông báo"
                  onClick={() => show("inbox")}
                >
                  <Bell />
                </Button>
                <Button aria-label="Tài khoản" onClick={() => show("account")}>
                  <Avatar name={session.user.name} />
                </Button>
              </>
            ) : restoring || unavailable ? (
              <Button disabled={restoring} onClick={() => void refresh()}>
                {restoring ? "Đang tải…" : "Thử lại"}
              </Button>
            ) : (
              <Button variant="default" onClick={login}>
                <LogIn />
                Đăng nhập
              </Button>
            )}
          </div>
        </div>
      </header>
      <motion.main
        className="wrap"
        key={String(group) + session?.user.id}
        initial={{ opacity: 0, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
      >
        {!session && unavailable && (
          <p role="alert">
            Chưa kết nối được máy chủ để khôi phục phiên. Hệ thống sẽ tự thử
            lại.
          </p>
        )}
        {restoring ? (
          <Loading />
        ) : group ? (
          session ? (
            <Suspense fallback={<Loading />}>
              <Groups invite={invite} />
            </Suspense>
          ) : (
            <section className="card welcome">
              <UsersRound />
              <h1>Tìm giờ rảnh cùng nhau</h1>
              <p>
                Đăng nhập để tạo hoặc tham gia nhóm và chọn thời gian gặp mặt.
              </p>
              <Button variant="default" onClick={login}>
                Đăng nhập
              </Button>
            </section>
          )
        ) : (
          <Calendar login={login} />
        )}
      </motion.main>
      {mode === "login" ? (
        <Login close={close} />
      ) : mode && session ? (
        <Account inbox={mode === "inbox"} close={close} />
      ) : null}
      <Toaster
        richColors
        position="top-center"
        theme={
          theme === "system" ? "system" : theme === "dark" ? "dark" : "light"
        }
        visibleToasts={2}
      />
    </MotionConfig>
  );
}
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={client}>
    <App />
  </QueryClientProvider>,
);
if ("serviceWorker" in navigator && import.meta.env.PROD)
  void navigator.serviceWorker.register("/sw.js");
