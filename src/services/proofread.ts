import { paragraphs, type Finding } from "../domain/models";

async function initialize() {
  const [{ Dialect, LocalLinter, SuggestionKind }, { binaryInlined }] = await Promise.all([import("harper.js"), import("harper.js/binaryInlined")]);
  return {
    british: new LocalLinter({ binary: binaryInlined, dialect: Dialect.British }),
    american: new LocalLinter({ binary: binaryInlined, dialect: Dialect.American }),
    remove: SuggestionKind.Remove,
  };
}
let engine: ReturnType<typeof initialize> | undefined;

const descriptions: Record<string, [string, string]> = {
  Agreement: ["Hòa hợp chủ ngữ và động từ", "Dạng động từ cần hòa hợp với chủ ngữ trong cụm này."],
  AnA: ["Mạo từ a/an", "Dùng ‘a’ trước âm phụ âm và ‘an’ trước âm nguyên âm."],
  BoundaryError: ["Ngắt câu", "Xem lại cách ngắt câu hoặc kết nối hai mệnh đề tại đây."],
  Capitalization: ["Viết hoa", "Kiểm tra chữ hoa ở vị trí này."],
  Everyday: ["Every day và everyday", "Dùng ‘every day’ để diễn đạt ‘mỗi ngày’. ‘Everyday’ là tính từ, như trong ‘everyday activities’."],
  Grammar: ["Dạng từ hoặc cấu trúc", "Kiểm tra dạng từ hoặc cấu trúc của cụm này theo cách sửa bên dưới."],
  RegularIrregulars: ["Dạng bất quy tắc", "Từ này có dạng bất quy tắc. Dùng dạng phù hợp với ngữ cảnh."],
  RepeatedWords: ["Lặp từ liền nhau", "Từ này xuất hiện hai lần liền nhau. Có thể bỏ một lần lặp."],
  Spelling: ["Chính tả", "Từ này có thể bị sai chính tả. Hãy đối chiếu với cách viết gợi ý."],
};

export async function proofread(essay: string): Promise<Finding[]> {
  const { british, american, remove } = await (engine ??= initialize());
  const findings: Finding[] = [];
  for (const [index, block] of paragraphs(essay).entries()) {
    const options = { language: "plaintext", dedup: false } as const;
    const [checks, usChecks] = await Promise.all([british.organizedLints(block, options), american.organizedLints(block, options)]);
    const usSpelling = new Set((usChecks.SpellCheck ?? []).map((lint) => lint.span().start));
    try {
      for (const [rule, lints] of Object.entries(checks)) {
        for (const lint of lints) {
          const kind = lint.lint_kind();
          const details = descriptions[rule] ?? descriptions[kind];
          if (!details) continue;
          const [title, explanation] = details;
          const span = lint.span();
          const evidence = lint.get_problem_text();
          if (!evidence.trim() || block.slice(span.start, span.end) !== evidence) continue;
          if (kind === "Spelling" && (!usSpelling.has(span.start) || /^[A-Z]/.test(evidence))) continue;
          const suggestions = lint.suggestions();
          const fix = suggestions[0];
          const suggestion = fix?.get_replacement_text();
          const action = fix?.kind() === remove ? "Bỏ cụm được tô sáng." : "";
          suggestions.forEach((entry) => entry.free());
          if ((!suggestion && !action) || suggestion === evidence) continue;
          const criterion = kind === "Spelling" || rule === "Everyday" || rule === "RepeatedWords" ? "LR" : "GRA";
          findings.push({
            id: `proof-${index + 1}-${span.start}-${rule}`, criterion, evidence, offset: span.start,
            paragraph: index + 1, title, explanation, explanationEn: lint.message(),
            action, suggestion, kind: "observation", skill: criterion === "LR" ? "precision" : "sentence",
          });
        }
      }
    } finally {
      for (const groups of [checks, usChecks]) Object.values(groups).flat().forEach((lint) => lint.free());
    }
    // Harper can miss this before adverbs, as in “It have already helped.”
    for (const match of block.matchAll(/(?:^|[.!?]\s+)(?:he|she|it)\s+(have)\b/gi)) {
      const evidence = match[1];
      const offset = match.index + match[0].length - evidence.length;
      if (findings.some((f) => f.paragraph === index + 1 && f.criterion === "GRA" && f.offset === offset)) continue;
      const [title, explanation] = descriptions.Agreement;
      findings.push({
        id: `proof-${index + 1}-${offset}-PronounHave`, criterion: "GRA", evidence, offset,
        paragraph: index + 1, title, explanation, explanationEn: "Use ‘has’ with he, she, or it in this sentence.",
        action: "", suggestion: evidence === "HAVE" ? "HAS" : "has", kind: "observation", skill: "sentence",
      });
    }
  }
  return findings;
}
