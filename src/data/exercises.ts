import type { Finding, LevelId } from "@/domain/models";
import { lessons } from "./lessons";

export const exercises: Record<
  Finding["skill"],
  {
    title: string;
    intro: string;
    steps: string[];
    starter: string;
    checklist: string[];
    example: string;
    transferPrompt: string;
  }
> = {
  argument: {
    title: "Đưa một luận điểm đi xa hơn",
    intro:
      "Một ý thuyết phục giúp người đọc thấy vì sao điều bạn nói là hợp lý. Tập trung vào cách giải thích, thay vì thêm nhiều ý mới.",
    steps: [
      "Viết lại luận điểm trong một câu cụ thể.",
      "Giải thích vì sao hoặc bằng cách nào điều đó xảy ra.",
      "Thêm một tình huống minh họa và nối lại với luận điểm.",
    ],
    starter:
      "Write 3–5 sentences. Make a point, explain the reason, and give a concrete example…",
    checklist: [
      "Tôi đã nêu một luận điểm cụ thể.",
      "Tôi đã giải thích vì sao hoặc bằng cách nào.",
      "Ví dụ của tôi hỗ trợ trực tiếp cho luận điểm.",
    ],
    example:
      "Public parks can improve residents' wellbeing by giving them an accessible place to exercise. When outdoor activity is free and close to home, people with limited time or income can participate more easily. For example, a neighbourhood walking group can meet in a local park without paying for a gym. This makes regular physical activity more achievable for a wider range of residents.",
    transferPrompt:
      "Public libraries should receive more government funding. Write a short paragraph explaining one reason for this view, using an example you create yourself.",
  },
  cohesion: {
    title: "Kết nối ý, không chỉ thêm từ nối",
    intro:
      "Hai câu liên kết tốt khi người đọc hiểu được quan hệ giữa chúng: giải thích, ví dụ, đối chiếu hay kết quả.",
    steps: [
      "Chọn hai ý liên quan trong dẫn chứng.",
      "Xác định mối quan hệ giữa chúng.",
      "Viết lại 3–4 câu theo trình tự rõ ràng, chỉ dùng từ nối khi cần.",
    ],
    starter:
      "Write a short paragraph where each sentence follows naturally from the previous one…",
    checklist: [
      "Mỗi câu có một vai trò rõ trong đoạn.",
      "Người đọc hiểu được mối quan hệ giữa các ý.",
      "Các từ tham chiếu như this / they có đối tượng rõ ràng.",
    ],
    example:
      "Many commuters drive because buses are unreliable. Improving bus frequency could therefore make public transport a more practical option. This change would be particularly helpful for people whose working hours vary, as they could travel without planning around a limited timetable.",
    transferPrompt:
      "Write 3–4 connected sentences about how a local sports club might benefit a neighbourhood. Make each sentence build on the last.",
  },
  precision: {
    title: "Chọn từ chính xác trong ngữ cảnh",
    intro:
      "Không phải từ dài hơn là từ tốt hơn. Hãy giúp người đọc hình dung được đúng đối tượng, hành động và tác động bạn muốn nói.",
    steps: [
      "Tìm một cụm mang nghĩa rộng trong dẫn chứng.",
      "Xác định cụ thể ai làm gì hoặc tác động nào xảy ra.",
      "Viết lại câu và thêm một câu giải thích; giữ nguyên ý bạn muốn diễn đạt.",
    ],
    starter:
      "Rewrite the sentence with a specific action or effect. Then add one sentence explaining it…",
    checklist: [
      "Tôi đã giữ nguyên ý chính muốn diễn đạt.",
      "Từ ngữ mới làm đối tượng hoặc tác động cụ thể hơn.",
      "Tôi hiểu nghĩa của từng từ và không dùng từ khó chỉ để gây ấn tượng.",
    ],
    example:
      "Instead of: 'Public transport brings many good things.'\nTry: 'Reliable bus services give people without a car access to jobs across the city.'\nThe second sentence names the service, the people affected and the practical benefit.",
    transferPrompt:
      "Rewrite 'Technology has a big effect on work' to describe one specific change. Add a sentence explaining who benefits or faces a difficulty.",
  },
  sentence: {
    title: "Câu đa dạng, ý rõ ràng",
    intro:
      "Một cấu trúc phức chỉ có ích khi nó thể hiện đúng quan hệ giữa các ý. Bắt đầu từ nghĩa, sau đó mới chọn cấu trúc.",
    steps: [
      "Xác định chủ ngữ và động từ của ý chính.",
      "Thêm một mệnh đề giải thích, điều kiện hoặc đối chiếu.",
      "Đọc lại dấu câu và kiểm tra mệnh đề phụ gắn với ý nào.",
    ],
    starter:
      "Write two connected sentences. Use one subordinate or relative clause, then check that the meaning is clear…",
    checklist: [
      "Mỗi mệnh đề có cấu trúc chủ ngữ – động từ phù hợp.",
      "Mệnh đề phụ bổ sung ý đúng chỗ.",
      "Tôi đã đọc lại dấu câu và sự hòa hợp chủ ngữ – động từ.",
    ],
    example:
      "Although online courses offer flexibility, learners still need regular opportunities to ask questions. A tutor who responds to these questions can help students stay engaged.\nThe first sentence contrasts flexibility with a continuing need. The second identifies which tutor is being discussed.",
    transferPrompt:
      "Write two sentences about community gardens. Use a subordinate or relative clause to explain a benefit, condition or contrast.",
  },
};

export function exerciseFor(skill: Finding["skill"], level: LevelId) {
  return { ...exercises[skill], ...lessons[skill][level] };
}
