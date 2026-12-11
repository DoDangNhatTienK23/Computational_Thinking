import type { SpeakingPrompt } from "@/domain/speaking";

// Tạm để trong code cho bản demo; sau này chuyển vào database kèm trạng thái duyệt như đề Writing.
const source = "Đề do nhóm biên soạn cho bản demo BandCraft, chờ duyệt · không phải đề thi chính thức";

export const speakingPrompts: SpeakingPrompt[] = [
  {
    code: "sp2-person-helped",
    part: 2,
    topic: "People",
    title: "Một người đã giúp bạn",
    text: "Describe a person who helped you when you needed it.",
    points: ["who this person is", "how you know them", "what they did to help you", "and explain how you felt about their help."],
    source,
  },
  {
    code: "sp2-place-relax",
    part: 2,
    topic: "Places",
    title: "Nơi giúp bạn thư giãn",
    text: "Describe a place where you go to relax.",
    points: ["where it is", "how often you go there", "what you do there", "and explain why it helps you relax."],
    source,
  },
  {
    code: "sp2-skill-learned",
    part: 2,
    topic: "Education",
    title: "Một kỹ năng bạn đã học",
    text: "Describe a skill that you learned and found useful.",
    points: ["what the skill is", "how and when you learned it", "who or what helped you learn it", "and explain why it is useful to you."],
    source,
  },
  {
    code: "sp2-technology-item",
    part: 2,
    topic: "Technology",
    title: "Một thiết bị công nghệ bạn thường dùng",
    text: "Describe a piece of technology that you use often.",
    points: ["what it is", "when you started using it", "what you use it for", "and explain how it has changed your daily life."],
    source,
  },
];

export const speakingPrompt = (code: string) => speakingPrompts.find((item) => item.code === code);
