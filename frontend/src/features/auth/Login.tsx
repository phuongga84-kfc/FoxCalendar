import { useState } from "react";
import { toast } from "sonner";
import { api, save, withSessionLock } from "../../services/api";
import { Button, Modal } from "../../components/ui";
import { credentials } from "../../../../packages/shared-types/index";
export function Login({ close }: { close: () => void }) {
  const [reg, toggle] = useState(false),
    [busy, pending] = useState(false);
  return (
    <Modal title={reg ? "Tạo tài khoản" : "Đăng nhập"} close={close}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const data = Object.fromEntries(new FormData(e.currentTarget));
          if (!credentials.safeParse(data).success)
            return toast.error(
              "Kiểm tra email và mật khẩu từ 10 ký tự, tối đa 72 byte.",
            );
          pending(true);
          try {
            await withSessionLock(async () =>
              save(await api(reg ? "auth/register" : "auth/login", data)),
            );
            close();
          } catch (err) {
            toast.error((err as Error).message);
          } finally {
            pending(false);
          }
        }}
      >
        {reg && (
          <label>
            Họ tên
            <input required name="name" autoComplete="name" />
          </label>
        )}
        <label>
          Email
          <input required type="email" name="email" autoComplete="email" />
        </label>
        <label>
          Mật khẩu
          <input
            type="password"
            name="password"
            autoComplete={reg ? "new-password" : "current-password"}
            minLength={10}
            required
            placeholder="Tối thiểu 10 ký tự"
          />
        </label>
        <Button variant="default" busy={busy}>
          {reg ? "Đăng ký" : "Đăng nhập"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => toggle(!reg)}>
          {reg ? "Đã có tài khoản? Đăng nhập" : "Chưa có tài khoản? Đăng ký"}
        </Button>
      </form>
    </Modal>
  );
}
