import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, write, useSession } from "../../services/api";
import { Button, Modal, Loading, ErrorState } from "../../components/ui";
import {
  fmt,
  at,
  type Span,
} from "../../../../packages/availability-engine/index";
import type { Row } from "../availability/Planner";
import type { Group } from "../groups/Groups";
import { toggleChoice } from "../polls/choices";
export function Activities({ g, rows }: { g: Group; rows: Row[] }) {
  const me = useSession((s) => s.session!.user.id),
    [n, set] = useState(0);
  const q = useQuery<any[]>({
    queryKey: ["activities", g.id],
    queryFn: () => api("groups/" + g.id + "/activities"),
  });
  const act = (type: string, data: object) =>
    write("action", { group: g.id, type, ...data }, () => set(0));
  return (
    <section className="card pad stack">
      <div className="line justify-between">
        <h2>Hoạt động nhóm</h2>
        <Button onClick={() => set(2)}>Đề xuất</Button>
      </div>
      {q.isError ? (
        <ErrorState retry={q.refetch} />
      ) : q.isLoading ? (
        <Loading />
      ) : !q.data?.length ? (
        <p>Chưa có cuộc bình chọn.</p>
      ) : (
        q.data.map((a) => {
          const activity = a.id,
            choices: number[] =
              a.votes.find((v: any) => v.user === me)?.choices || [],
            manage = a.creator === me || g.role !== "member";
          return (
            <article key={activity}>
              <h3>{a.title}</h3>
              {a.cancelled ? (
                "Đã hủy"
              ) : (
                <>
                  {a.options.map((o: Span, i: number) => (
                    <div key={i} className="line flex-wrap">
                      {a.chosen == null && (
                        <input
                          type="checkbox"
                          aria-label={"Bình chọn " + (i + 1)}
                          checked={choices.includes(i)}
                          onChange={(e) =>
                            act("vote", {
                              activity,
                              choices: toggleChoice(
                                choices,
                                i,
                                e.target.checked,
                              ),
                            })
                          }
                        />
                      )}
                      {fmt(o.start, "dd/MM HH:mm")} –{" "}
                      {fmt(o.end, "dd/MM HH:mm")} ·{" "}
                      {a.votes.filter((v: any) => v.choices.includes(i)).length}{" "}
                      phiếu
                      {a.chosen === i ? (
                        <b>Đã chốt</b>
                      ) : (
                        manage && (
                          <Button
                            onClick={() =>
                              act("final", { activity, chosen: i })
                            }
                          >
                            {a.chosen == null ? "Chốt" : "Đổi sang giờ này"}
                          </Button>
                        )
                      )}
                    </div>
                  ))}
                  {a.chosen != null && (
                    <div className="line flex-wrap">
                      {["yes", "maybe", "no"].map((response, i) => (
                        <Button
                          key={response}
                          aria-pressed={a.responses.some(
                            (r: any) =>
                              r.user === me && r.response === response,
                          )}
                          onClick={() => act("respond", { activity, response })}
                        >
                          {["Tham gia", "Chưa chắc", "Từ chối"][i]} ·{" "}
                          {rows
                            .filter((r) =>
                              a.responses.some(
                                (p: any) =>
                                  p.user === r.id && p.response === response,
                              ),
                            )
                            .map((r) => r.name)
                            .join(", ")}
                        </Button>
                      ))}
                    </div>
                  )}
                  {manage && (
                    <Button
                      className="danger"
                      onClick={() =>
                        confirm("Hủy hoạt động?") && act("cancel", { activity })
                      }
                    >
                      Hủy hoạt động
                    </Button>
                  )}
                </>
              )}
            </article>
          );
        })
      )}
      {n > 0 && (
        <Modal title="Đề xuất hoạt động" close={() => set(0)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const read = (v: FormDataEntryValue) =>
                at(String(v).slice(0, 10), String(v).slice(11));
              act("propose", {
                title: f.get("title"),
                options: f.getAll("start").map((v, i) => ({
                  start: read(v),
                  end: read(f.getAll("end")[i]),
                })),
              });
            }}
          >
            <label>
              Hoạt động
              <input name="title" required />
            </label>
            {Array.from({ length: n }, (_, i) => (
              <article key={i}>
                <label>
                  Bắt đầu {i + 1}
                  <input type="datetime-local" name="start" required />
                </label>
                <label>
                  Kết thúc
                  <input type="datetime-local" name="end" required />
                </label>
              </article>
            ))}
            <div className="line">
              <Button
                type="button"
                disabled={n >= 20}
                onClick={() => set(n + 1)}
              >
                Thêm giờ
              </Button>
              <Button
                type="button"
                disabled={n <= 1}
                onClick={() => set(n - 1)}
              >
                Bớt giờ
              </Button>
            </div>
            <Button variant="default">Mở bình chọn</Button>
          </form>
        </Modal>
      )}
    </section>
  );
}
