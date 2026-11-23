import type { Evaluation, LearningState, Submission } from "@/domain/models";

export const demoEssay = `Artificial intelligence is increasingly being used in education, raising questions about the future role of teachers. While some believe that intelligent software could eventually replace classroom educators, I argue that teachers will remain essential because learning involves more than the delivery of information.

On the one hand, AI can make education more accessible and responsive to individual needs. A digital tutor can identify a student's mistakes and immediately offer additional practice, whereas a teacher responsible for thirty students may struggle to provide the same level of individual attention. For example, adaptive mathematics software allows learners to revisit difficult concepts at their own pace. This can be particularly useful in communities where qualified teachers are scarce, although access to reliable technology is still necessary.

On the other hand, teachers play a very important role in students' lives. They help students in many ways and give them good advice. A teacher can recognise when a learner has lost confidence and offer encouragement that responds to their circumstances. However, technology cannot fully understand these feelings. Students also learn to cooperate and resolve disagreements through classroom activities led by a teacher, experiences that an automated tutor alone would struggle to provide.

In conclusion, AI offers valuable opportunities to personalise instruction and widen access to learning, but it should support rather than replace human teachers. Schools should combine the efficiency of digital tools with the judgement and personal relationships that teachers bring to the classroom. This approach would help students benefit from technological advances while preserving the social purpose of education.`;

const evaluation: Evaluation = {
  provider: "curated-demo",
  rubricVersion: "task2-reference-1.0",
  overall: 7,
  scores: { TR: 6.5, CC: 7.5, LR: 6.5, GRA: 7.5 },
  summary:
    "Bài mẫu có lập trường rõ và bố cục dễ theo dõi. Ưu tiên lúc này: phát triển luận điểm ở đoạn thân bài thứ hai bằng một tình huống cụ thể, thay vì chỉ thêm từ vựng khó.",
  findings: [
    {
      id: "demo-argument",
      criterion: "TR",
      title: "Một ý đúng, nhưng còn thiếu bước giải thích",
      evidence: "They help students in many ways and give them good advice.",
      explanation:
        "“In many ways” và “good advice” chưa nói rõ giáo viên giúp như thế nào. Ý tiếp theo có hướng phát triển tốt, nhưng cần một tình huống cho thấy vì sao sự hỗ trợ này quan trọng.",
      action:
        "Chọn một tình huống học sinh gặp khó khăn. Giải thích hành động của giáo viên và kết quả đối với việc học.",
      kind: "reflection",
      skill: "argument",
    },
    {
      id: "demo-precision",
      criterion: "LR",
      title: "Ưu tiên từ đúng ngữ cảnh",
      evidence: "teachers play a very important role in students' lives.",
      explanation:
        "Cụm từ này đúng ngữ pháp nhưng còn chung. Không cần thay “important” bằng một từ khó; hãy gọi tên vai trò cụ thể của giáo viên.",
      action:
        "Viết lại câu để nêu rõ vai trò hỗ trợ cảm xúc hoặc phát triển kỹ năng xã hội.",
      kind: "reflection",
      skill: "precision",
    },
    {
      id: "demo-cohesion",
      criterion: "CC",
      title: "Làm rõ mối liên hệ giữa hai câu",
      evidence: "However, technology cannot fully understand these feelings.",
      explanation:
        "“However” có thể khiến người đọc chờ một ý đối lập với câu về sự hỗ trợ của giáo viên. Cần làm rõ bạn đang đối chiếu giáo viên với công nghệ.",
      action:
        "Đọc hai câu cùng nhau rồi chọn cách liên kết thể hiện đúng sự đối chiếu.",
      kind: "reflection",
      skill: "cohesion",
    },
    {
      id: "demo-sentence",
      criterion: "GRA",
      title: "Giữ sự đa dạng mà vẫn rõ nghĩa",
      evidence:
        "Schools should combine the efficiency of digital tools with the judgement and personal relationships that teachers bring to the classroom.",
      explanation:
        "Mệnh đề quan hệ gắn rõ với danh từ đứng trước. Đây là cấu trúc tham khảo để bạn thử áp dụng vào một ý mới.",
      action:
        "Viết một câu mới có mệnh đề quan hệ; kiểm tra danh từ mà mệnh đề bổ nghĩa.",
      kind: "observation",
      skill: "sentence",
    },
  ],
};

const seedDate = (daysAgo: number) => {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(16, 42, 0, 0);
  return d.toISOString();
};
export function createSeed(): LearningState {
  const sample = (
    id: string,
    promptId: string,
    daysAgo: number,
    score: number,
  ): Submission => ({
    id,
    promptId,
    essay: demoEssay,
    createdAt: seedDate(daysAgo),
    elapsedSeconds: 2280,
    mode: "exam",
    isDemo: true,
    evaluation: {
      ...evaluation,
      overall: score,
      scores: {
        TR: score - 0.5,
        CC: score + 0.5,
        LR: score - 0.5,
        GRA: score + 0.5,
      },
    },
  });
  return {
    version: 1,
    profile: { name: "Minh Anh", targetBand: 7.5, examDate: "", language: "vi", privateProfile: true },
    draft: null,
    submissions: [
      sample("demo-03", "education-ai", 1, 7),
      sample("demo-02", "education-ai", 4, 6.5),
      sample("demo-01", "education-ai", 8, 6),
    ],
    attempts: [],
    bookmarks: ["education-ai", "climate-growth"],
    feedbackVotes: {},
    feedbackNotes: {},
    practiceStatuses: {},
    archivedDrafts: [],
    roadmapPlans: {},
    exerciseDrafts: {},
    reportViews: [],
  };
}
