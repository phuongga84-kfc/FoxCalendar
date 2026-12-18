import { Activities } from "../activities/Activities";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { QRCodeSVG } from "qrcode.react";
import { UsersRound, Plus, Settings } from "lucide-react";
import { useSession, api, write } from "../../services/api";
import { Button, Modal, Loading, ErrorState } from "../../components/ui";
import { Planner, type Row } from "../availability/Planner";
export type Group = {
  id: string;
  name: string;
  role: string;
  description: string;
  avatar: string;
  share: string;
};
export default function Groups({ invite }: { invite: string }) {
  const [selected, select] = useState(""),
    [mode, show] = useState(invite ? "join" : "");
  const q = useQuery<Group[]>({
    queryKey: ["groups"],
    queryFn: () => api("groups"),
  });
  const items = q.data || [],
    g = items.find((x) => x.id === selected) || items[0];
  const close = () => show("");
  return (
    <>
      <div className="toolbar">
        <h1>Lịch nhóm</h1>
        <div className="line">
          <Button onClick={() => show("join")}>Tham gia</Button>
          <Button variant="default" onClick={() => show("create")}>
            <Plus /> Tạo nhóm
          </Button>
        </div>
      </div>
      {q.isLoading ? (
        <Loading />
      ) : q.isError ? (
        <ErrorState retry={q.refetch} />
      ) : g ? (
        <>
          <section className="card pad line flex-wrap groupbar">
            {g.avatar && (
              <img
                src={g.avatar}
                referrerPolicy="no-referrer"
                width={42}
                alt=""
              />
            )}
            <select
              className="max-w-60"
              aria-label="Nhóm"
              value={g.id}
              onChange={(e) => select(e.target.value)}
            >
              {items.map((x) => (
                <option value={x.id} key={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
            {g.description && <span className="grow">{g.description}</span>}
            <Button onClick={() => show("manage")}>
              <Settings /> Quản lý
            </Button>
          </section>
          <Planner
            key={g.id}
            group={g.id}
            render={(rows) => (
              <>
                {mode === "manage" && (
                  <Manage g={g} rows={rows} close={close} />
                )}
                <Activities g={g} rows={rows} />
              </>
            )}
          />
        </>
      ) : (
        <section className="card welcome">
          <UsersRound />
          <h2>Bắt đầu với nhóm đầu tiên</h2>
          <p>Tạo nhóm hoặc nhập mã mời để tìm giờ rảnh chung.</p>
        </section>
      )}
      {["join", "create"].includes(mode) && (
        <Modal
          title={mode === "join" ? "Tham gia nhóm" : "Tạo nhóm"}
          close={close}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const data = Object.fromEntries(new FormData(e.currentTarget));
              write(
                mode === "join" ? "join" : "groups",
                mode === "join"
                  ? { code: String(data.code).trim().split("#join=").at(-1) }
                  : data,
                (r) => {
                  select(r.id);
                  close();
                },
              );
            }}
          >
            {mode === "join" ? (
              <label>
                Mã hoặc liên kết mời
                <input name="code" defaultValue={invite} required />
              </label>
            ) : (
              <Fields />
            )}
            <Button variant="default">
              {mode === "join" ? "Tham gia" : "Tạo nhóm"}
            </Button>
          </form>
        </Modal>
      )}
    </>
  );
}
function Fields({ g }: { g?: Group }) {
  return (
    <>
      <label>
        Tên nhóm
        <input name="name" defaultValue={g?.name} required />
      </label>
      <label>
        Mô tả
        <textarea name="description" defaultValue={g?.description} />
      </label>
      <label>
        Ảnh đại diện (HTTPS)
        <input name="avatar" type="url" defaultValue={g?.avatar} />
      </label>
    </>
  );
}
function Manage({
  g,
  rows,
  close,
}: {
  g: Group;
  rows: Row[];
  close: () => void;
}) {
  const [code, set] = useState(""),
    me = useSession((s) => s.session!.user.id),
    owner = g.role === "owner",
    manager = g.role !== "member";
  const act = (type: string, data = {}, done?: (r: any) => void) =>
    write("action", { group: g.id, type, ...data }, done);
  const { data: p } = useQuery({
    queryKey: ["inbox"],
    queryFn: () => api("inbox"),
  });
  return (
    <Modal title={"Quản lý · " + g.name} close={close}>
      <label>
        Chia sẻ lịch của tôi
        <select
          value={g.share}
          onChange={(e) => act("share", { share: e.target.value })}
        >
          <option value="status">Chỉ bận/rảnh</option>
          <option value="hidden">Không chia sẻ</option>
          <option value="details">Chi tiết được cho phép</option>
        </select>
      </label>
      {p && (
        <label>
          <input
            type="checkbox"
            checked={p.muted.includes(g.id)}
            onChange={(e) =>
              write("settings", {
                disabled: p.disabled,
                muted: e.target.checked
                  ? [...p.muted, g.id]
                  : p.muted.filter((x: string) => x !== g.id),
              })
            }
          />{" "}
          Tắt thông báo nhóm
        </label>
      )}
      {manager && (
        <>
          <details>
            <summary>Chỉnh sửa nhóm</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                act("edit", Object.fromEntries(new FormData(e.currentTarget)));
              }}
            >
              <Fields g={g} />
              <Button>Lưu</Button>
            </form>
          </details>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              act(
                "invite",
                { email: new FormData(e.currentTarget).get("email") },
                (r) => set(r.code),
              );
            }}
          >
            <label>
              Email người nhận (tùy chọn)
              <input name="email" type="email" />
            </label>
            <Button>Tạo liên kết mời</Button>
          </form>
          {code && (
            <>
              <input
                aria-label="Liên kết mời"
                readOnly
                value={location.origin + "/#join=" + code}
                onFocus={(e) => e.target.select()}
              />
              <p>{code}</p>
              <QRCodeSVG
                value={location.origin + "/#join=" + code}
                size={160}
              />
            </>
          )}
          <Button
            onClick={() =>
              confirm("Thu hồi tất cả liên kết?") &&
              act("revoke", {}, () => set(""))
            }
          >
            Thu hồi liên kết
          </Button>
        </>
      )}
      {rows
        .filter((r) => r.id !== me)
        .map((r) => (
          <article key={r.id}>
            <b>
              {r.name} · {r.role}
            </b>
            <div className="line flex-wrap">
<<<<<<< HEAD
=======
              <Button onClick={() => act("nudge", { target: r.id })}>
                Nhắc cập nhật
              </Button>
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
              {owner && (
                <>
                  <Button
                    onClick={() =>
                      act("role", {
                        target: r.id,
                        role: r.role === "admin" ? "member" : "admin",
                      })
                    }
                  >
                    {r.role === "admin" ? "Hạ quyền" : "Đặt admin"}
                  </Button>
                  <Button
                    onClick={() =>
                      confirm("Chuyển quyền chủ nhóm?") &&
                      act("transfer", { target: r.id }, close)
                    }
                  >
                    Chuyển quyền
                  </Button>
                </>
              )}
              {(owner || (manager && r.role === "member")) && (
                <Button
                  onClick={() =>
                    confirm("Xóa thành viên?") &&
                    act("remove", { target: r.id })
                  }
                >
                  Loại
                </Button>
              )}
            </div>
          </article>
        ))}
      <Button
        className="danger"
        onClick={() =>
          confirm("Bạn chắc chắn?") &&
          act(owner ? "delete" : "leave", {}, close)
        }
      >
        {owner ? "Xóa nhóm" : "Rời nhóm"}
      </Button>
    </Modal>
  );
}
