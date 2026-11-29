import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";

const root = "src/app/api";
const routes = readdirSync(root, { recursive: true, encoding: "utf8" })
  .map((file) => file.replaceAll("\\", "/"))
  .filter((file) => file.endsWith("route.ts"));

/** Thư mục đầu của đường dẫn quyết định ai được gọi. Route mới mà dùng sai lớp chặn sẽ làm test này lỗi. */
const guardFor = (file: string) => file.startsWith("admin/") ? "withAdmin" : file.startsWith("me/") ? "withUser" : "withLearner";

test("every API handler checks the role that its path requires", () => {
  assert(routes.length > 25);
  for (const file of routes) {
    if (file.startsWith("auth/")) continue; // Better Auth tự kiểm tra.
    const source = readFileSync(`${root}/${file}`, "utf8");
    const handlers = source.match(/export (async )?function (GET|POST|PUT|PATCH|DELETE)\b/g) ?? [];
    const shared = source.match(/export const (GET|POST|PUT|PATCH|DELETE)\b/g) ?? [];
    assert(handlers.length + shared.length > 0, file);
    const guard = guardFor(file);
    for (const other of ["withUser", "withLearner", "withAdmin"].filter((name) => name !== guard))
      assert(!new RegExp(`\\b${other}\\(`).test(source), `${file} must not use ${other}`);
    const guarded = (source.match(new RegExp(`\\b${guard}\\(`, "g")) ?? []).length;
    assert(guarded >= handlers.length + shared.length, `${file} has a handler without ${guard}`);
  }
});
