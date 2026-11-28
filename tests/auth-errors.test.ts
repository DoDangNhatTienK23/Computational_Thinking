import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { emailAuthError } from "../src/auth/form-errors";
import { safeReturnTo } from "../src/auth/redirect";
import { AuthForm } from "../src/components/auth-form";

test("each email failure gets its own message", () => {
  assert.match(emailAuthError("sign-up", { status: 422, code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL" }), /Email đã được sử dụng/);
  assert.match(emailAuthError("sign-up", { status: 429 }), /thử lại sau/);
  assert.match(emailAuthError("sign-in", { status: 403, message: "Account is not available" }), /không thể đăng nhập/);
  assert.match(emailAuthError("sign-in", { status: 500 }), /Máy chủ/);
  assert.equal(emailAuthError("sign-in", { status: 401 }), "Email hoặc mật khẩu không đúng.");
});

test("sign-in and sign-up label the Google button for what it does", () => {
  const render = (mode: "sign-in" | "sign-up") =>
    renderToStaticMarkup(createElement(AuthForm, { mode, googleEnabled: true, returnTo: "/" }));
  assert(render("sign-in").includes("Đăng nhập bằng Google"));
  assert(render("sign-up").includes("Đăng ký bằng Google"));
});

test("the role landing page is never used as a return address", () => {
  assert.equal(safeReturnTo("/continue"), "/");
});
