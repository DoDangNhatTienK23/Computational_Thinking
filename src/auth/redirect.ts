export function safeReturnTo(value: unknown): string {
  if (
    typeof value !== "string" ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    /[\\\u0000-\u0020]/.test(value) ||
    /^\/(?:sign-in|sign-up|continue|forgot-password|reset-password|welcome|privacy|api)(?:[/?#]|$)/i.test(value)
  ) return "/";
  return value;
}
