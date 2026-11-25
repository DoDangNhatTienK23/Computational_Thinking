import type { Finding, LevelId } from "@/domain/models";

export interface Lesson {
  focus: string[];
  example: string;
  transferPrompt: string;
  references?: { label: string; url: string }[];
}

const grammarProfile = {
  label: "English Grammar Profile (Cambridge)",
  url: "https://www.englishprofile.org/english-grammar-profile",
};

export const lessons: Record<Finding["skill"], Record<LevelId, Lesson>> = {
  argument: {
    foundation: {
      focus: [
        "Mỗi đoạn thân bài nêu một ý chính trong câu chủ đề.",
        "Dùng because / so that để nói rõ lý do.",
        "Thêm một ví dụ đời thường, viết bằng câu đơn rõ nghĩa.",
      ],
      example:
        "Many people prefer to cook at home because it is cheaper than eating out. For example, a family of four can make a healthy dinner for less than the price of one restaurant meal. This means they can save money every week.",
      transferPrompt:
        "Some people think children should learn to swim at school. Give one reason and one simple example in 3–4 sentences.",
    },
    developing: {
      focus: [
        "Giải thích cơ chế: điều gì dẫn tới kết quả nào.",
        "Ví dụ có người, nơi chốn hoặc tình huống cụ thể.",
        "Câu cuối nối ví dụ trở lại luận điểm.",
      ],
      example:
        "Flexible working hours can reduce stress for parents. When employees are allowed to start later, they can take their children to school without rushing through traffic. A nurse who begins her shift at ten, for instance, no longer has to choose between being punctual and being present for her family. As a result, workers are likely to arrive calmer and more focused.",
      transferPrompt:
        "Explain how free public Wi-Fi could affect small businesses. Develop one point with a cause, an effect and a specific example.",
    },
    advanced: {
      focus: [
        "Nêu điều kiện hoặc giới hạn của luận điểm (unless, provided that).",
        "Nhượng bộ rồi phản bác: While it is true that …, …",
        "Cân nhắc mức độ thay vì khẳng định tuyệt đối (tends to, in most cases).",
      ],
      example:
        "While it is true that online courses widen access to education, their benefits depend largely on learners' self-discipline. Students who already manage their time well tend to thrive, whereas those who rely on external structure may fall behind without regular contact with a tutor. Online provision is therefore most effective when it is combined with scheduled check-ins.",
      transferPrompt:
        "Argue that banning cars from city centres is beneficial, but state one condition under which the policy might fail and explain why.",
    },
  },
  cohesion: {
    foundation: {
      focus: [
        "Bố cục mở bài – thân bài – kết bài, các đoạn cách nhau một dòng trống.",
        "Từ nối cơ bản: first, also, however, so.",
        "Không mở đầu mọi câu bằng cùng một từ nối.",
      ],
      example:
        "There are two main reasons why people move to cities. First, cities offer more jobs. They also have better schools and hospitals. However, living costs are often higher, so newcomers need to plan their budget carefully.",
      transferPrompt:
        "Write four sentences about the advantages of learning a second language. Use first, also and however once each.",
    },
    developing: {
      focus: [
        "Dùng this / these / such + danh từ để nhắc lại ý trước.",
        "Chọn từ nối đúng quan hệ: đối lập, nguyên nhân, kết quả.",
        "Câu chủ đề báo trước nội dung của cả đoạn.",
      ],
      example:
        "Many cities are introducing bike-sharing schemes. This approach reduces short car journeys, which are a major source of congestion. Such schemes are particularly effective near train stations, where commuters need to cover the final kilometre of their trip.",
      transferPrompt:
        "Write a short paragraph about why museums should be free. Refer back to an earlier idea at least twice using this, these or such + a noun.",
    },
    advanced: {
      focus: [
        "Liên kết bằng mạch ý, hạn chế từ nối máy móc.",
        "Chuyển đoạn bằng một câu vừa khép ý cũ vừa mở ý mới.",
        "Dùng danh từ khái quát (this trend, the shift) thay vì lặp từ.",
      ],
      example:
        "Remote work has transformed how companies recruit, allowing them to hire talent regardless of location. The same flexibility, however, places new demands on managers, who must now build trust without daily face-to-face contact. It is this shift in leadership, rather than the technology itself, that determines whether remote teams succeed.",
      transferPrompt:
        "Write two linked paragraphs on online shopping: the first on its benefits, the second on its costs. Open the second paragraph with a sentence that bridges both ideas.",
    },
  },
  precision: {
    foundation: {
      focus: [
        "Thay good / bad / thing bằng danh từ, tính từ cụ thể.",
        "Học từ theo chủ đề của đề bài: education, environment, work…",
        "Kiểm tra dạng từ: danh từ, động từ hay tính từ.",
      ],
      example:
        "Instead of: 'Pollution is a bad thing for people.'\nTry: 'Air pollution causes breathing problems for children and older people.'\nThe second sentence names the type of pollution, the effect and who is affected.",
      transferPrompt:
        "Rewrite 'Phones are good for students' to say exactly how phones help with studying.",
    },
    developing: {
      focus: [
        "Collocation tự nhiên: make progress, raise awareness, meet demand.",
        "Paraphrase từ khoá của đề thay vì chép lại.",
        "Thay động từ chung (get, do, make) bằng động từ cụ thể.",
      ],
      example:
        "Instead of: 'The government should do more things to help the environment.'\nTry: 'The government should invest in renewable energy and tighten limits on factory emissions.'\nThe verbs invest and tighten describe specific actions, and each collocation sounds natural.",
      transferPrompt:
        "Paraphrase 'More people are working from home' in two different ways, then write one sentence about its effect on city traffic.",
    },
    advanced: {
      focus: [
        "Danh từ hoá để câu trang trọng hơn: the expansion of, a reduction in.",
        "Hedging: is likely to, tends to, to some extent.",
        "Phân biệt sắc thái từ gần nghĩa: affect / influence / shape.",
      ],
      example:
        "Instead of: 'When cities get bigger, people feel lonely.'\nTry: 'The rapid expansion of cities is likely to weaken traditional community ties, particularly among newcomers.'\nNominalisation and hedging make the claim more precise and suitably academic.",
      transferPrompt:
        "Rewrite 'Because tourists come, prices go up' in a formal style using a noun phrase and a hedging expression.",
    },
  },
  sentence: {
    foundation: {
      focus: [
        "Hiện tại đơn cho sự thật chung; chia đúng động từ ngôi thứ ba số ít.",
        "Quá khứ đơn với mốc thời gian cụ thể; hiện tại hoàn thành khi nối quá khứ với hiện tại.",
        "Câu ghép với and / but / because, mỗi mệnh đề có chủ ngữ và động từ.",
      ],
      example:
        "Many students use the internet every day. Ten years ago, most of them relied on printed books, but technology has changed this habit since then.",
      transferPrompt:
        "Write three sentences about how shopping habits have changed: one in present simple, one in past simple and one in present perfect.",
      references: [
        { label: "British Council – A1–A2 grammar", url: "https://learnenglish.britishcouncil.org/grammar/a1-a2-grammar" },
        grammarProfile,
      ],
    },
    developing: {
      focus: [
        "Mệnh đề quan hệ (who, which, where) để bổ sung thông tin.",
        "Câu bị động khi hành động quan trọng hơn người thực hiện.",
        "Câu điều kiện loại 1 và 2 để nêu hệ quả.",
      ],
      example:
        "Students who study abroad often become more independent. If universities offered more exchange programmes, more young people would have this experience. In many countries, these programmes are funded by the government.",
      transferPrompt:
        "Write two sentences about public transport: use a relative clause in the first and a second conditional in the second.",
      references: [
        { label: "British Council – B1–B2 grammar", url: "https://learnenglish.britishcouncil.org/grammar/b1-b2-grammar" },
        grammarProfile,
      ],
    },
    advanced: {
      focus: [
        "Đảo ngữ để nhấn mạnh: Not only …, Rarely …",
        "Câu chẻ: It is … that …, What … is …",
        "Mệnh đề phân từ: Having …, Faced with …",
      ],
      example:
        "Not only does regular exercise improve physical health, but it also reduces anxiety. Faced with rising healthcare costs, governments are now promoting activity in schools. What remains uncertain is whether these campaigns change long-term habits.",
      transferPrompt:
        "Write three sentences about climate policy using an inversion, a cleft sentence and a participle clause.",
      references: [
        { label: "British Council – C1 grammar", url: "https://learnenglish.britishcouncil.org/grammar/c1-grammar" },
        grammarProfile,
      ],
    },
  },
};
