import {
  countWords,
  paragraphs,
  type Evaluation,
  type Finding,
} from "../domain/models";

/** Replace this adapter with a server-only AI provider; never fabricate IELTS bands. */
export interface Evaluator {
  evaluate(essay: string, promptId: string): Promise<Evaluation>;
}

export function runBasicChecks(essay: string): Evaluation {
  const blocks = paragraphs(essay);
  const sentences =
    essay
      .match(/[^.!?\n]+[.!?]?/g)
      ?.map((s) => s.trim())
      .filter(Boolean) ?? [];
  const words = countWords(essay);
  const findings: Finding[] = [];
  const evidence = blocks.find((p) => p.length > 20) ?? essay.trim();
  findings.push({
    id: "structure",
    criterion: "TR",
    title:
      words < 250
        ? `Bài hiện có ${words} từ`
        : "Tự kiểm tra mức độ phát triển ý",
    evidence,
    explanation:
      words < 250
        ? "Độ dài đang dưới mốc hướng dẫn 250 từ của Task 2. Số từ là quan sát tự động, không xác định bài có trả lời đúng đề hay không."
        : "Bạn đã đạt mốc hướng dẫn về số từ. Bản kiểm tra cơ bản chưa đánh giá được lập trường hoặc chất lượng luận điểm; hãy tự kiểm tra một ý trong đoạn này.",
    action:
      "Chọn một luận điểm, bổ sung lý do và một ví dụ cụ thể để giải thích vì sao nó đúng.",
    kind: words < 250 ? "observation" : "reflection",
    skill: "argument",
  });
  findings.push({
    id: "paragraphs",
    criterion: "CC",
    title: `Nhận diện ${blocks.length} đoạn văn`,
    evidence: blocks[1] ?? evidence,
    explanation:
      "Các đoạn được đếm theo dòng trống. Số đoạn không phản ánh chất lượng liên kết; kiểm tra xem mỗi đoạn có một trọng tâm và ý sau có tiếp nối ý trước không.",
    action:
      "Tóm tắt mỗi đoạn bằng một câu, sau đó kiểm tra trình tự của các câu tóm tắt.",
    kind: "observation",
    skill: "cohesion",
  });
  const vague = essay.match(
    /\b(?:very important|a lot of|good things|bad things|many ways|big problem)\b/i,
  );
  const lexicalEvidence = vague
    ? (sentences.find((s) => s.includes(vague[0])) ?? vague[0])
    : (sentences[0] ?? evidence);
  findings.push({
    id: "precision",
    criterion: "LR",
    title: vague
      ? `Xem lại cụm “${vague[0]}” trong ngữ cảnh`
      : "Đọc lại cách chọn từ trong một câu",
    evidence: lexicalEvidence,
    explanation: vague
      ? "Tìm thấy một cụm có nghĩa khá rộng. Đây không tự động là lỗi: hãy kiểm tra xem ngữ cảnh đã làm rõ điều bạn muốn nói hay chưa."
      : "Chưa có mô hình ngôn ngữ để đánh giá collocation hay độ phù hợp từ vựng. Dùng câu trích dẫn để tự kiểm tra nghĩa và mức độ cụ thể.",
    action:
      "Viết lại câu bằng cách gọi tên đối tượng hoặc tác động cụ thể; giữ từ đơn giản nếu nó chính xác.",
    kind: "reflection",
    skill: "precision",
  });
  const longSentence = sentences.find((s) => countWords(s) > 35);
  findings.push({
    id: "sentences",
    criterion: "GRA",
    title: longSentence ? "Một câu dài cần đọc lại" : "Tự rà soát cấu trúc câu",
    evidence: longSentence ?? sentences.at(-1) ?? evidence,
    explanation: longSentence
      ? "Câu này dài hơn 35 từ. Câu dài không nhất thiết sai; hãy kiểm tra chủ ngữ, động từ và ranh giới mệnh đề."
      : "Bản kiểm tra cơ bản không kết luận độ chính xác ngữ pháp. Kiểm tra chủ ngữ, động từ, dấu câu và mệnh đề trong câu này.",
    action:
      "Viết một câu có hai mệnh đề liên quan, rồi giải thích quan hệ giữa chúng.",
    kind: "reflection",
    skill: "sentence",
  });
  return {
    provider: "basic-checks",
    rubricVersion: "task2-reference-1.0",
    overall: null,
    scores: { TR: null, CC: null, LR: null, GRA: null },
    summary:
      "Đây là kiểm tra cơ bản và câu hỏi tự rà soát, chưa phải phản hồi từ AI hay giáo viên. Không ước lượng band. Chọn một điểm dưới đây để luyện, rồi tự sửa bài của bạn.",
    findings: findings
      .map((f) => ({ ...f, evidence: f.evidence.slice(0, 450) }))
      .filter((f) => essay.includes(f.evidence)),
  };
}

export const basicEvaluator: Evaluator = {
  async evaluate(essay) {
    return runBasicChecks(essay);
  },
};
