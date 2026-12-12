import type { SpeakingPrompt } from "@/domain/speaking";

// Phải khớp mã đề và nội dung với CARDS trong scripts/speaking_ai.py (có test kiểm tra),
// vì dịch vụ chấm từ chối mã đề không biết.
const source = "Đề do nhóm biên soạn cho bản demo BandCraft, chờ duyệt · không phải đề thi chính thức";

const card = (code: string, topic: string, title: string, text: string, points: string[]): SpeakingPrompt =>
  ({ code, part: 2, topic, title, text, points, source });

export const speakingPrompts: SpeakingPrompt[] = [
  card("useful-skill", "Education", "Một kỹ năng hữu ích mới học", "Describe a useful skill you learned recently.", ["What the skill is", "How you learned it", "When you use it", "And explain why it is useful to you"]),
  card("quiet-place", "Places", "Một nơi yên tĩnh bạn thích đến", "Describe a quiet place you like to visit.", ["Where it is", "When you go there", "What you usually do during your visit", "And explain why you enjoy spending time there"]),
  card("helpful-person", "People", "Người đã giúp bạn giải quyết vấn đề", "Describe a person who helped you solve a problem.", ["Who the person is", "What the problem was", "How they helped", "And explain how you felt about their help"]),
  card("memorable-meal", "Food", "Một bữa ăn đáng nhớ", "Describe a meal you remember well.", ["Where you had it", "Who was with you", "What you ate", "And explain why it was memorable"]),
  card("future-project", "Plans", "Một dự án bạn muốn hoàn thành", "Describe a project you would like to complete.", ["What the project is", "Why you want to do it", "What you would need to get started", "And explain how you would know it was successful"]),
];

export const speakingPrompt = (code: string) => speakingPrompts.find((item) => item.code === code);
