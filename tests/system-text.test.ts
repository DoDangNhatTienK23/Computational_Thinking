import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { languageFromCookies } from "../src/domain/language";
import { systemText } from "../src/domain/system-text";

const vietnamese = /[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]/i;

test("every message the API can send has an English version", () => {
  const files = [
    ...readdirSync("src/app/api", { recursive: true, encoding: "utf8" }).filter((file) => file.endsWith("route.ts")).map((file) => `src/app/api/${file}`),
    "src/server/api.ts", "src/server/admin-prompts.ts", "src/server/admin-practice-items.ts", "src/domain/admin.ts", "src/domain/submissions.ts",
  ];
  let found = 0;
  for (const file of files) {
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      if (/^\s*(\/\/|\/\*|\*)/.test(line)) continue;
      for (const [, quoted, template] of line.matchAll(/"((?:[^"\\]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)) {
        // Phần thay thế trong mẫu câu: thử với một số.
        const message = (quoted ?? template).replace(/\$\{field \? `[^`]*` : ""\}/g, "").replace(/\$\{[^}]*\}/g, "5");
        if (!vietnamese.test(message) || !message.trim().endsWith(".")) continue;
        found++;
        assert.doesNotMatch(systemText(message, "en"), vietnamese, `${file}: ${message}`);
      }
    }
  }
  assert(found > 50, `chỉ tìm thấy ${found} thông báo`);
});

test("stored study-plan sentences are shown in the chosen language", () => {
  assert.equal(systemText("Luyện theo nhận xét mạch lạc & liên kết: Rà lại tiêu chí CC", "en"),
    "Practise the Coherence & Cohesion feedback: Review criterion CC");
  assert.equal(systemText("Cải thiện vốn từ vựng và áp dụng vào một bài viết mới.", "en"),
    "Improve Lexical Resource and apply it in a new essay.");
  assert.equal(systemText("Vui lòng đăng nhập.", "vi"), "Vui lòng đăng nhập.");
  assert.equal(systemText("Câu không có trong danh sách.", "en"), "Câu không có trong danh sách.");
});

test("the language cookie is read from the request header", () => {
  assert.equal(languageFromCookies("a=1; bc-lang=en; b=2"), "en");
  assert.equal(languageFromCookies("bc-lang=vi"), "vi");
  assert.equal(languageFromCookies("xbc-lang=en"), "vi");
  assert.equal(languageFromCookies(null), "vi");
});
