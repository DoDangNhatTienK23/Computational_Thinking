import "server-only";

import { authConfiguration } from "@/auth/config";
import { languageFromCookies } from "@/domain/language";
import { systemText } from "@/domain/system-text";
import { isAdmin, isLearner } from "@/auth/roles";
import { getAuth } from "@/auth/server";

const headers = { "Cache-Control": "no-store" };

export function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers });
}
export function failure(status: number, code: string, message: string) {
  return json({ error: { code, message } }, status);
}

/** Thông báo lỗi viết bằng tiếng Việt; đổi sang ngôn ngữ người dùng đang chọn trước khi gửi. */
async function localized(request: Request, response: Response) {
  const language = languageFromCookies(request.headers.get("cookie"));
  if (response.status < 400 || language === "vi") return response;
  const body = await response.json();
  if (body?.error?.message) body.error.message = systemText(body.error.message, language);
  return json(body, response.status);
}

/**
 * Kiểm tra nguồn gửi, phiên và trạng thái tài khoản trước khi chạy xử lý.
 * Dùng trực tiếp chỉ cho hồ sơ của chính mình (mọi vai trò); còn lại dùng withLearner hoặc withAdmin.
 */
export async function withUser(
  request: Request,
  handle: (userId: string, user: { role?: unknown; status?: unknown }) => Promise<Response>,
) {
  return localized(request, await guarded(request, handle));
}

async function guarded(
  request: Request,
  handle: (userId: string, user: { role?: unknown; status?: unknown }) => Promise<Response>,
) {
  try {
    const origin = request.headers.get("origin");
    if (request.method !== "GET" && origin && origin !== new URL(authConfiguration(process.env).baseURL).origin)
      return failure(403, "invalid_origin", "Nguồn yêu cầu không hợp lệ.");
    const session = await getAuth().api.getSession({ headers: request.headers });
    if (!session) return failure(401, "unauthenticated", "Vui lòng đăng nhập.");
    if (session.user.status !== "active") return failure(403, "account_unavailable", "Tài khoản không còn hoạt động.");
    return await handle(session.user.id, session.user);
  } catch (error) {
    console.error("API request failed", error);
    return failure(503, "unavailable", "Máy chủ chưa xử lý được. Hãy thử lại.");
  }
}

/** Dùng cho mọi API học tập: quản trị viên nhận 403. */
export function withLearner(request: Request, handle: (userId: string) => Promise<Response>) {
  return withUser(request, async (userId, user) =>
    isLearner(user) ? handle(userId) : failure(403, "learner_only", "Chức năng này chỉ dành cho học viên."));
}

/** Dùng cho mọi API /api/admin/...: 401 nếu chưa đăng nhập, 403 nếu không phải quản trị viên. */
export function withAdmin(request: Request, handle: (adminId: string) => Promise<Response>) {
  return withUser(request, async (userId, user) =>
    isAdmin(user) ? handle(userId) : failure(403, "forbidden", "Chỉ quản trị viên được dùng chức năng này."));
}
