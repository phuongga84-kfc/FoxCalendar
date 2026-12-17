export function check(
  ok: unknown,
  status = 400,
  msg = "Dữ liệu không hợp lệ",
): asserts ok {
  if (!ok) throw Object.assign(new Error(msg), { codeHttp: status });
}
