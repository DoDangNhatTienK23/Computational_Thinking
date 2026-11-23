import type { PreviewAccount, Reviewable } from "@/domain/admin-preview";

export type PreviewContent = Reviewable & {
  id: string; title: string; content: string; topic: string; type: string; difficulty: string;
  minutes: number; weight: number; version: number; review: "draft" | "pending" | "approved" | "rejected";
  hidden: boolean; history: string[]; creator: string;
};

const common = { hidden: false, minutes: 40, weight: 1, version: 1, history: ["Bản minh họa ban đầu / Initial demo version"], creator: "DEMO-EDITOR", license: "owned" as const, source: "Bandcraft · Nội dung tự soạn minh họa", answerKey: "", skill: "" };

// shortcut: synthetic in-memory fixtures only, replace after a real authorized admin service exists.
export const previewContent: PreviewContent[] = [
  { ...common, id: "P-101", kind: "prompt", title: "Public libraries", content: "Some people believe public libraries are still essential. To what extent do you agree or disagree?", topic: "Community", type: "Opinion", difficulty: "Medium", review: "approved" },
  { ...common, id: "P-102", kind: "prompt", title: "Remote learning", content: "Discuss the advantages and disadvantages of learning from home.", topic: "Education", type: "Advantages / disadvantages", difficulty: "Easy", review: "pending" },
  { ...common, id: "P-103", kind: "prompt", title: "Urban transport", content: "What problems does traffic congestion cause, and what solutions could cities adopt?", topic: "Environment", type: "Problem / solution", difficulty: "Hard", source: "", license: "unknown", review: "pending" },
  { ...common, id: "E-201", kind: "exercise", title: "A clearer transition", content: "Join the ideas with a suitable connector: The journey was expensive. It was worthwhile.", answerKey: "Although the journey was expensive, it was worthwhile.", topic: "Community", type: "Rewrite", skill: "CC", difficulty: "Easy", minutes: 5, review: "pending" },
  { ...common, id: "E-202", kind: "exercise", title: "A specific example", content: "Add one relevant example to support the claim: Public libraries improve access to education.", answerKey: "Accept an example that identifies learners, a library resource, and its educational benefit.", topic: "Education", type: "Short answer", skill: "TR", difficulty: "Medium", minutes: 8, review: "approved" },
];

export type PreviewRubric = { id: string; name: string; source: string; active: boolean; used: boolean; criteria: Record<"TR" | "CC" | "LR" | "GRA", string> };
export const previewRubrics: PreviewRubric[] = [
  { id: "R-1", name: "Rubric demo v1", source: "Mô tả tiêu chí tự soạn, chỉ minh họa", active: false, used: true, criteria: { TR: "Address the question and support ideas.", CC: "Organize ideas logically.", LR: "Use appropriate vocabulary.", GRA: "Use clear, accurate sentences." } },
  { id: "R-2", name: "Rubric demo v2", source: "Mô tả tiêu chí tự soạn, chỉ minh họa", active: true, used: true, criteria: { TR: "Develop a relevant response with specific support.", CC: "Connect and sequence ideas clearly.", LR: "Use precise and varied vocabulary.", GRA: "Control a range of sentence structures." } },
];

export type PreviewUser = PreviewAccount & { created: string; submissions: number; reason: string };
export const previewUsers: PreviewUser[] = [
  { id: "DEMO-SELF", role: "admin", status: "active", created: "2026-10-01", submissions: 0, reason: "" },
  { id: "ANON-001", role: "learner", status: "active", created: "2026-11-01", submissions: 4, reason: "" },
  { id: "ANON-002", role: "learner", status: "locked", created: "2026-11-02", submissions: 2, reason: "Tình huống khóa minh họa" },
  { id: "ANON-003", role: "learner", status: "deleted", created: "2026-11-03", submissions: 0, reason: "Tình huống hồ sơ đã xóa" },
];

export type PreviewIssue = { id: string; anonymousId: string; date: string; criterion: string; type: "feedback" | "failed" | "deleted"; comment: string; excerpt: string; learnerNote: string; rubric: string; prompt: string; model: string; errorCode: string; retries: number; latency: number; status: "new" | "reviewed" | "noted"; note: string };
export const previewIssues: PreviewIssue[] = [
  { id: "ISS-301", anonymousId: "ANON-001", date: "2026-11-20", criterion: "CC", type: "feedback", comment: "The connector does not clearly show contrast.", excerpt: "However, the journey was worthwhile.", learnerNote: "Đoạn trước đã nêu mặt hạn chế (ghi chú minh họa).", rubric: "R-2", prompt: "P-101 · v1", model: "demo-model-v1", errorCode: "", retries: 0, latency: 1200, status: "new", note: "" },
  { id: "ISS-302", anonymousId: "ANON-002", date: "2026-11-21", criterion: "—", type: "failed", comment: "", excerpt: "", learnerNote: "", rubric: "R-2", prompt: "P-102 · v1", model: "demo-model-v1", errorCode: "DEMO_TIMEOUT", retries: 2, latency: 15000, status: "new", note: "" },
  { id: "ISS-303", anonymousId: "ANON-003", date: "2026-11-22", criterion: "TR", type: "deleted", comment: "The example needs more detail.", excerpt: "", learnerNote: "", rubric: "R-1", prompt: "P-101 · v1", model: "demo-model-v0", errorCode: "", retries: 0, latency: 1600, status: "reviewed", note: "Đoạn trích đã được bỏ vì bài minh họa đã xóa." },
];
