"use client";

import { Badge, PageIntro } from "./ui";
import { useLocale } from "./locale";

const items = [
  {
    id: "FC", name: "Fluency and Coherence", short: ["Trôi chảy và mạch lạc", "Fluency and coherence"],
    text: ["Nói liền mạch, ít ngắt quãng dài hay lặp từ để câu giờ, và các ý nối với nhau rõ ràng.", "Speak without long pauses or filler words, and connect your ideas clearly."],
    questions: [
      ["Tôi có nói liên tục được gần hết thời gian không?", "Can I keep talking for almost the whole time?"],
      ["Tôi có bị dừng lâu để tìm từ hoặc nghĩ ý không?", "Do I stop for a long time to find words or ideas?"],
      ["Các ý có theo thứ tự dễ theo dõi (mở đầu, phát triển, kết)?", "Are my ideas in an order that is easy to follow?"],
    ],
  },
  {
    id: "LR", name: "Lexical Resource", short: ["Vốn từ", "Vocabulary"],
    text: ["Dùng từ chính xác, đa dạng và đúng ngữ cảnh; biết diễn đạt lại khi chưa tìm được từ.", "Use precise, varied words that fit the context, and rephrase when you cannot find a word."],
    questions: [
      ["Tôi có dùng đúng từ cho ý mình muốn nói?", "Do I use the right word for what I mean?"],
      ["Tôi có lặp một vài từ quá nhiều lần?", "Do I repeat a few words too often?"],
      ["Tôi có diễn đạt lại được khi quên từ?", "Can I rephrase when I forget a word?"],
    ],
  },
  {
    id: "GRA", name: "Grammatical Range and Accuracy", short: ["Ngữ pháp", "Grammar"],
    text: ["Dùng nhiều cấu trúc câu khác nhau và ít lỗi, đặc biệt là thì và cấu trúc câu phức.", "Use a range of sentence structures with few errors, especially tenses and complex sentences."],
    questions: [
      ["Tôi có chỉ dùng câu đơn ngắn không?", "Do I only use short simple sentences?"],
      ["Tôi có chọn đúng thì khi kể chuyện quá khứ, hiện tại, tương lai?", "Do I choose the right tense for past, present and future?"],
      ["Lỗi của tôi có làm người nghe khó hiểu không?", "Do my errors make me hard to understand?"],
    ],
  },
  {
    id: "PR", name: "Pronunciation", short: ["Phát âm", "Pronunciation"],
    text: ["Người nghe hiểu được bạn mà không phải cố: âm, trọng âm từ, ngữ điệu và nhịp nói.", "A listener can understand you without effort: sounds, word stress, intonation and rhythm."],
    questions: [
      ["Người nghe có hiểu mình ngay từ lần đầu?", "Can a listener understand me the first time?"],
      ["Tôi có nhấn đúng âm tiết trong các từ dài?", "Do I stress the right syllable in longer words?"],
      ["Giọng tôi có lên xuống tự nhiên, không đều đều?", "Does my voice rise and fall naturally rather than stay flat?"],
    ],
  },
] as const;

/** Bốn tiêu chí chấm Speaking, viết cho người học tự rà bản ghi của mình. */
export function SpeakingGuide() {
  const { t } = useLocale();
  return (
    <div className="container page-body">
      <PageIntro
        eyebrow={t("HỌC CÁCH NGHE LẠI BÀI NÓI", "LEARN TO LISTEN BACK TO YOUR SPEAKING")}
        title={t("Bốn tiêu chí của Speaking", "The four Speaking criteria")}
        description={t("Mỗi tiêu chí là một góc nghe lại bản ghi của bạn. Điểm trong ứng dụng chỉ là ước lượng từ máy, không thay cho giám khảo. Bản thử nghiệm chưa chấm phát âm (PR) và chưa có band tổng.", "Each criterion is one way to listen back to your recording. Scores in the app are machine estimates and do not replace an examiner. This version does not yet score pronunciation (PR) or give an overall band.")}
      />
      <div className="grid gap-5 mt-6">
        {items.map((item) => (
          <section key={item.id} className="panel p-6">
            <div className="flex items-center gap-3 flex-wrap">
              <Badge tone="green">{item.id}</Badge>
              <h2>{t(item.short[0], item.short[1])} <span className="muted text-sm">({item.name})</span></h2>
            </div>
            <p className="mt-3">{t(item.text[0], item.text[1])}</p>
            <ul className="mt-3">
              {item.questions.map((question) => <li key={question[0]}>{t(question[0], question[1])}</li>)}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
