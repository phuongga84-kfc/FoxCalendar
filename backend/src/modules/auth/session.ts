import jwt from "jsonwebtoken";
import { Refresh } from "../../config/db.js";
export async function verifySession(raw: string, secret: string) {
  try {
    const data = jwt.verify(raw, secret, {
      algorithms: ["HS256"],
    }) as jwt.JwtPayload;
    if (
      data.sub &&
      data.jti &&
      (await Refresh.exists({
        _id: data.jti,
        user: data.sub,
        expires: { $gt: new Date() },
      }))
    )
      return data;
  } catch {}
  throw Object.assign(Error("Phiên đã hết hạn"), { codeHttp: 401 });
}
