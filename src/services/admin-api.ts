export class AdminApiError extends Error {
  constructor(readonly code: string, message: string, readonly status: number) { super(message); }
}

/** Gọi API quản trị; lỗi của máy chủ được giữ nguyên thông báo. */
export async function adminRequest<T = unknown>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(`/api/admin/${path}`, {
    method,
    cache: "no-store",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  const result = await response.json().catch(() => null);
  if (response.ok && result) return result as T;
  throw new AdminApiError(
    result?.error?.code ?? "unavailable",
    result?.error?.message ?? "Máy chủ chưa xử lý được. Hãy thử lại.",
    response.status,
  );
}
