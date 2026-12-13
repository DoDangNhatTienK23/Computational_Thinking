import type { ListeningExercise, ListeningFullTest } from "@/domain/listening";
import { youtube2026FullTest, youtube2026Parts } from "./listening-youtube-2026";

const POC_SOURCE = "BandCraft · nội dung tự soạn cho bản POC, không phải đề thi chính thức";

const pocListeningExercises: ListeningExercise[] = [
  {
    id: "campus-library-card",
    part: 1,
    title: "Đăng ký thẻ thư viện & phòng tự học",
    titleEn: "Campus Library & Study-Room Pass",
    topic: "Education",
    difficulty: 1,
    minutes: 7,
    contextVi:
      "Một sinh viên mới trao đổi với nhân viên quầy thư viện để đăng ký thẻ mượn sách, đặt phòng học nhóm và hỏi về tiện ích học tập.",
    contextEn:
      "A new student speaks with a library desk assistant to register for a borrowing card, book group study rooms, and ask about campus study services.",
    instructionsVi:
      "Nghe đoạn hội thoại và hoàn thành câu 1–4, 7–8 (điền đúng giới hạn từ) cùng câu 5–6, 9–10 (chọn đáp án A, B hoặc C). Chú ý các chi tiết người nói tự đính chính.",
    instructionsEn:
      "Listen to the conversation and complete the gap-fill items (respecting the word limit) and multiple-choice questions (A, B or C). Watch for self-corrections.",
    source: POC_SOURCE,
    transcript: [
      {
        id: "p1-s1",
        speaker: "Librarian",
        voiceHint: "female",
        text: "Good morning! Welcome to the Westgate University Library. How can I help you today?",
      },
      {
        id: "p1-s2",
        speaker: "Student",
        voiceHint: "male",
        text: "Hi, I just transferred here for the autumn term, and I'd like to activate my library pass and check how study-room bookings work.",
      },
      {
        id: "p1-s3",
        speaker: "Librarian",
        voiceHint: "female",
        text: "Of course. Let me set up your profile first. Could you give me your surname, please?",
      },
      {
        id: "p1-s4",
        speaker: "Student",
        voiceHint: "male",
        text: "Sure, it's Henderson. That's H-E-N-D-E-R-S-O-N.",
      },
      {
        id: "p1-s5",
        speaker: "Librarian",
        voiceHint: "female",
        text: "Got it. Now, for the standard pass, there is a small refundable deposit. It used to be fifteen pounds last year, oh sorry — we reduced it to twelve pounds this semester for all undergraduates.",
      },
      {
        id: "p1-s6",
        speaker: "Student",
        voiceHint: "male",
        text: "Twelve pounds? That's very reasonable. And how long can I keep textbooks?",
      },
      {
        id: "p1-s7",
        speaker: "Librarian",
        voiceHint: "female",
        text: "Regular books go out for fourteen days, while high-demand course textbooks are loaned for three days so everyone gets a chance. You can renew regular books online unless another student has reserved them.",
      },
      {
        id: "p1-s8",
        speaker: "Student",
        voiceHint: "male",
        text: "Great. What about the group study rooms? I have a seminar presentation next week.",
      },
      {
        id: "p1-s9",
        speaker: "Librarian",
        voiceHint: "female",
        text: "Those are on the third floor, right next to the media archive. We used to keep them on the second floor, but that space is now our silent reading zone.",
      },
      {
        id: "p1-s10",
        speaker: "Student",
        voiceHint: "male",
        text: "Good to know! Do I need to book a room in person at the desk?",
      },
      {
        id: "p1-s11",
        speaker: "Librarian",
        voiceHint: "female",
        text: "No, just use the student portal. Each group can book up to two hours a day, and please remember to confirm your arrival with your student card within ten minutes, otherwise the booking is automatically cancelled.",
      },
      {
        id: "p1-s12",
        speaker: "Student",
        voiceHint: "male",
        text: "And does the library stay open late on weekends?",
      },
      {
        id: "p1-s13",
        speaker: "Librarian",
        voiceHint: "female",
        text: "Monday to Friday we close at midnight. On Saturdays and Sundays we close earlier at eight in the evening, except during the final exam month when the ground floor stays open twenty-four hours.",
      },
      {
        id: "p1-s14",
        speaker: "Student",
        voiceHint: "male",
        text: "That's really helpful. One more thing — does the library offer printing or loan laptops if my battery dies?",
      },
      {
        id: "p1-s15",
        speaker: "Librarian",
        voiceHint: "female",
        text: "Yes! Every new account comes with five pounds of free printing credit each term, and you can borrow a laptop from the self-service lockers for up to four hours at a time, provided you keep it inside the building.",
      },
      {
        id: "p1-s16",
        speaker: "Student",
        voiceHint: "male",
        text: "Awesome. Is there a short tour or workshop for using the academic journal databases?",
      },
      {
        id: "p1-s17",
        speaker: "Librarian",
        voiceHint: "female",
        text: "We normally run that workshop on Tuesday mornings, though this week our trainer is at a conference, so it's been moved to Thursday afternoon at two o'clock.",
      },
      {
        id: "p1-s18",
        speaker: "Student",
        voiceHint: "male",
        text: "Thursday afternoon works perfectly for me. How do I pick up my activated card?",
      },
      {
        id: "p1-s19",
        speaker: "Librarian",
        voiceHint: "female",
        text: "You don't need to wait for an email — just take this receipt over to the photo counter by the east entrance and they'll print your card on the spot in about five minutes.",
      },
    ],
    questions: [
      {
        id: "p1-q1",
        number: 1,
        kind: "gap_fill",
        promptBefore: "Applicant's surname:",
        promptAfter: "",
        wordLimit: 1,
        acceptedAnswers: ["Henderson"],
        evidence: {
          segmentId: "p1-s4",
          evidenceQuote: "it's Henderson. That's H-E-N-D-E-R-S-O-N.",
          explanationVi:
            "Sinh viên đọc rõ họ và đánh vần từng chữ cái: H-E-N-D-E-R-S-O-N.",
          explanationEn:
            "The student states and spells out his surname letter by letter: H-E-N-D-E-R-S-O-N.",
        },
      },
      {
        id: "p1-q2",
        number: 2,
        kind: "gap_fill",
        promptBefore: "Refundable deposit this semester: £",
        promptAfter: "",
        wordLimit: 1,
        allowNumbers: true,
        acceptedAnswers: ["12", "twelve"],
        evidence: {
          segmentId: "p1-s5",
          evidenceQuote: "we reduced it to twelve pounds this semester",
          explanationVi:
            "Nhân viên nhắc mức cũ là 15 bảng nhưng tự đính chính ngay rằng học kỳ này đã giảm xuống còn 12 bảng.",
          explanationEn:
            "The librarian corrects herself after mentioning last year's £15 fee: it is reduced to £12 this semester.",
          distractorNoteVi: "Bẫy đính chính: 'fifteen pounds' là mức của năm ngoái, không phải học kỳ này.",
          distractorNoteEn: "Self-correction trap: 'fifteen pounds' was last year's fee, not this semester's.",
        },
      },
      {
        id: "p1-q3",
        number: 3,
        kind: "gap_fill",
        promptBefore: "Loan period for high-demand course textbooks:",
        promptAfter: "days",
        wordLimit: 1,
        allowNumbers: true,
        acceptedAnswers: ["3", "three"],
        evidence: {
          segmentId: "p1-s7",
          evidenceQuote: "high-demand course textbooks are loaned for three days",
          explanationVi:
            "Sách thường được mượn 14 ngày, nhưng giáo trình môn học nhu cầu cao chỉ cho mượn 3 ngày.",
          explanationEn:
            "Regular books are loaned for 14 days, whereas high-demand course textbooks have a 3-day loan period.",
          distractorNoteVi: "Tránh nhầm với 'fourteen days' dành cho sách thông thường (regular books).",
          distractorNoteEn: "Don't confuse with 'fourteen days', which applies to regular books.",
        },
      },
      {
        id: "p1-q4",
        number: 4,
        kind: "gap_fill",
        promptBefore: "Group study rooms are located on the",
        promptAfter: "floor.",
        wordLimit: 1,
        allowNumbers: true,
        acceptedAnswers: ["third", "3rd"],
        evidence: {
          segmentId: "p1-s9",
          evidenceQuote: "Those are on the third floor, right next to the media archive.",
          explanationVi:
            "Phòng học nhóm hiện đặt ở tầng ba (third floor); tầng hai nay đã đổi thành khu đọc yên tĩnh.",
          explanationEn:
            "Group study rooms are now on the third floor; the second floor was converted into the silent reading zone.",
          distractorNoteVi: "Bẫy thay đổi vị trí: 'second floor' là vị trí cũ trước đây.",
          distractorNoteEn: "Location-change trap: 'second floor' is where they used to be.",
        },
      },
      {
        id: "p1-q5",
        number: 5,
        kind: "mcq",
        prompt: "What happens if a group does not confirm their room booking within 10 minutes?",
        options: [
          { key: "A", text: "They have to pay a small late fee." },
          { key: "B", text: "The reservation is automatically cancelled." },
          { key: "C", text: "They must re-book at the library front desk." },
        ],
        answer: "B",
        evidence: {
          segmentId: "p1-s11",
          evidenceQuote:
            "confirm your arrival with your student card within ten minutes, otherwise the booking is automatically cancelled.",
          explanationVi:
            "Nếu không quẹt thẻ xác nhận trong vòng 10 phút, lượt đặt phòng sẽ bị hủy tự động (automatically cancelled).",
          explanationEn:
            "The librarian states that failing to confirm with a student card within ten minutes causes the booking to be automatically cancelled.",
        },
      },
      {
        id: "p1-q6",
        number: 6,
        kind: "mcq",
        prompt: "When does the library normally close on weekends?",
        options: [
          { key: "A", text: "At 8:00 p.m." },
          { key: "B", text: "At midnight." },
          { key: "C", text: "It stays open 24 hours every weekend." },
        ],
        answer: "A",
        evidence: {
          segmentId: "p1-s13",
          evidenceQuote: "On Saturdays and Sundays we close earlier at eight in the evening",
          explanationVi:
            "Thứ Bảy và Chủ Nhật thư viện đóng cửa lúc 8 giờ tối; nửa đêm là giờ đóng ngày thường, còn mở 24 giờ chỉ áp dụng vào tháng thi cuối kỳ.",
          explanationEn:
            "Weekend closing time is 8 p.m. Midnight is for weekdays, and 24-hour access is only during the final exam month.",
          distractorNoteVi: "Cả 'midnight' (thứ Hai–thứ Sáu) và '24 hours' (chỉ tháng thi) đều là phương án nhiễu.",
          distractorNoteEn: "Both 'midnight' (weekdays) and '24 hours' (final exam month only) are distractors.",
        },
      },
      {
        id: "p1-q7",
        number: 7,
        kind: "gap_fill",
        promptBefore: "Free printing credit included each term: £",
        promptAfter: "",
        wordLimit: 1,
        allowNumbers: true,
        acceptedAnswers: ["5", "five"],
        evidence: {
          segmentId: "p1-s15",
          evidenceQuote: "five pounds of free printing credit each term",
          explanationVi:
            "Mỗi tài khoản mới có sẵn 5 bảng hạn mức in ấn miễn phí mỗi học kỳ.",
          explanationEn:
            "Every new account includes five pounds of free printing credit each term.",
        },
      },
      {
        id: "p1-q8",
        number: 8,
        kind: "gap_fill",
        promptBefore: "Maximum loan time for a library laptop:",
        promptAfter: "hours (inside the building).",
        wordLimit: 1,
        allowNumbers: true,
        acceptedAnswers: ["4", "four"],
        evidence: {
          segmentId: "p1-s15",
          evidenceQuote: "borrow a laptop from the self-service lockers for up to four hours",
          explanationVi:
            "Sinh viên có thể mượn laptop từ tủ tự phục vụ tối đa 4 giờ mỗi lần và sử dụng trong tòa nhà.",
          explanationEn:
            "Students may borrow a laptop from the self-service lockers for up to four hours at a time inside the building.",
        },
      },
      {
        id: "p1-q9",
        number: 9,
        kind: "mcq",
        prompt: "When will this week's database workshop take place?",
        options: [
          { key: "A", text: "Tuesday morning." },
          { key: "B", text: "Wednesday evening." },
          { key: "C", text: "Thursday afternoon." },
        ],
        answer: "C",
        evidence: {
          segmentId: "p1-s17",
          evidenceQuote: "it's been moved to Thursday afternoon at two o'clock.",
          explanationVi:
            "Thông thường buổi hướng dẫn diễn ra sáng thứ Ba, nhưng tuần này dời sang chiều thứ Năm lúc 2 giờ.",
          explanationEn:
            "Although usually held on Tuesday mornings, this week's workshop was moved to Thursday afternoon at 2:00.",
          distractorNoteVi: "Bẫy đổi lịch: 'Tuesday mornings' là lịch thông thường, không phải tuần này.",
          distractorNoteEn: "Schedule-change trap: Tuesday morning is the usual slot, not this week's.",
        },
      },
      {
        id: "p1-q10",
        number: 10,
        kind: "mcq",
        prompt: "Where should the student collect the newly printed library card?",
        options: [
          { key: "A", text: "At the photo counter near the east entrance." },
          { key: "B", text: "From the campus post office after receiving an email." },
          { key: "C", text: "At the silent reading zone on the second floor." },
        ],
        answer: "A",
        evidence: {
          segmentId: "p1-s19",
          evidenceQuote: "take this receipt over to the photo counter by the east entrance",
          explanationVi:
            "Sinh viên mang biên nhận tới quầy chụp ảnh gần lối vào phía Đông để in thẻ ngay trong khoảng 5 phút.",
          explanationEn:
            "The student simply takes the receipt to the photo counter by the east entrance to have the card printed on the spot.",
        },
      },
    ],
  },
  {
    id: "green-commute-hub",
    part: 2,
    title: "Giới thiệu trung tâm xe đạp & giao thông xanh",
    titleEn: "Northside Green Commute Hub Briefing",
    topic: "Environment",
    difficulty: 2,
    minutes: 7,
    contextVi:
      "Điều phối viên thành phố giới thiệu trung tâm trung chuyển xe đạp cộng đồng mới khai trương gần nhà ga trung tâm.",
    contextEn:
      "A city coordinator introduces residents to a newly opened community cycling and green-commute hub near the central station.",
    instructionsVi:
      "Nghe bài giới thiệu, chọn đáp án đúng cho câu trắc nghiệm, nối từng khu vực A–D với dịch vụ tương ứng và hoàn thành thông tin vận hành.",
    instructionsEn:
      "Listen to the briefing, answer the multiple-choice questions, match zones A–D to their current services, and complete the operating notes.",
    source: POC_SOURCE,
    transcript: [
      {
        id: "p2-s1",
        speaker: "Coordinator",
        voiceHint: "male",
        text: "Welcome everyone to the opening tour of the Northside Green Commute Hub. Our main aim isn't just to store bicycles — it's to help commuters switch smoothly between cycling and rail without worrying about security or weather.",
      },
      {
        id: "p2-s2",
        speaker: "Coordinator",
        voiceHint: "male",
        text: "Before we walk around, a quick note on membership. Many people saw our early poster mentioning free parking for the first six months. Because demand was much higher than expected, only the first month is free now; after that, commuters pay a modest monthly pass.",
      },
      {
        id: "p2-s3",
        speaker: "Coordinator",
        voiceHint: "male",
        text: "One feature commuters ask about most is electric-bike charging. Our charging lockers are powered primarily by rooftop solar panels, with the city grid acting only as a backup on heavily overcast winter days.",
      },
      {
        id: "p2-s4",
        speaker: "Coordinator",
        voiceHint: "male",
        text: "Now let's look at how the four zones inside the hub are organised. Zone A, right beside the main entrance, is where our quick-repair workshop operates. Mechanics there can fix punctures and adjust brakes while you grab a coffee.",
      },
      {
        id: "p2-s5",
        speaker: "Coordinator",
        voiceHint: "male",
        text: "Moving further inside to Zone B, we originally considered putting a café there, but residents voted for shower rooms and drying lockers instead, so commuters cycling in the rain can freshen up before heading to the office.",
      },
      {
        id: "p2-s6",
        speaker: "Coordinator",
        voiceHint: "male",
        text: "Zone C at the rear houses our cargo-bike lending scheme. Local families and small-business owners can borrow electric cargo bikes for errands at no charge for up to four hours.",
      },
      {
        id: "p2-s7",
        speaker: "Coordinator",
        voiceHint: "male",
        text: "And just outside the south exit is Zone D, our self-service maintenance bay equipped with free air pumps and a low-water bicycle wash station for muddy winter trails.",
      },
      {
        id: "p2-s8",
        speaker: "Coordinator",
        voiceHint: "male",
        text: "Regarding opening hours: automated keycard access runs from five thirty in the morning until midnight, while our staffed helpdesk opens slightly later at seven o'clock on weekdays.",
      },
      {
        id: "p2-s9",
        speaker: "Coordinator",
        voiceHint: "male",
        text: "A quick safety reminder before we set off: please dismount and walk your bicycle through the glass courtyard, as pedestrians from the train platform cross directly through that area.",
      },
      {
        id: "p2-s10",
        speaker: "Coordinator",
        voiceHint: "male",
        text: "Looking ahead to next spring, we won't be expanding the car park — instead, we're launching weekend confidence classes for beginner cyclists who want guided practice on busy city lanes.",
      },
    ],
    questions: [
      {
        id: "p2-q1",
        number: 1,
        kind: "mcq",
        prompt: "What is the main purpose of the Northside Green Commute Hub?",
        options: [
          { key: "A", text: "To sell affordable electric bicycles to residents." },
          { key: "B", text: "To make combining cycling and train travel easier." },
          { key: "C", text: "To replace bus routes around the central station." },
        ],
        answer: "B",
        evidence: {
          segmentId: "p2-s1",
          evidenceQuote: "help commuters switch smoothly between cycling and rail",
          explanationVi:
            "Mục tiêu chính là giúp người đi làm chuyển tiếp thuận tiện giữa xe đạp và tàu hỏa ('cycling and rail' = 'cycling and train travel').",
          explanationEn:
            "The coordinator says the main aim is to help commuters switch smoothly between cycling and rail (paraphrased as train travel).",
        },
      },
      {
        id: "p2-q2",
        number: 2,
        kind: "mcq",
        prompt: "Why was the free-parking offer shortened to one month?",
        options: [
          { key: "A", text: "Construction costs exceeded the city budget." },
          { key: "B", text: "Fewer commuters signed up than planned." },
          { key: "C", text: "Demand turned out to be much greater than anticipated." },
        ],
        answer: "C",
        evidence: {
          segmentId: "p2-s2",
          evidenceQuote: "Because demand was much higher than expected, only the first month is free now",
          explanationVi:
            "Nhu cầu cao hơn dự kiến rất nhiều ('demand was much higher than expected') nên ưu đãi gửi xe miễn phí rút từ 6 tháng xuống 1 tháng.",
          explanationEn:
            "Free parking was reduced from six months to one month because demand was much higher than expected.",
        },
      },
      {
        id: "p2-q3",
        number: 3,
        kind: "mcq",
        prompt: "How are the electric-bike charging lockers mainly powered?",
        options: [
          { key: "A", text: "By solar panels installed on the roof." },
          { key: "B", text: "Exclusively by the city electricity grid." },
          { key: "C", text: "By kinetic energy from stationary exercise bikes." },
        ],
        answer: "A",
        evidence: {
          segmentId: "p2-s3",
          evidenceQuote: "powered primarily by rooftop solar panels",
          explanationVi:
            "Tủ sạc chạy chủ yếu bằng pin mặt trời trên mái; lưới điện thành phố chỉ dùng dự phòng khi trời quá âm u.",
          explanationEn:
            "The lockers run primarily on rooftop solar panels; the city grid is only a backup on overcast winter days.",
          distractorNoteVi: "Cụm 'city grid' chỉ là nguồn dự phòng (backup), không phải nguồn duy nhất.",
          distractorNoteEn: "The city grid is mentioned only as a backup, not the exclusive source.",
        },
      },
      {
        id: "p2-q4",
        number: 4,
        kind: "matching",
        prompt: "Zone A (beside the main entrance)",
        options: [
          { key: "A", text: "Quick bicycle repair workshop" },
          { key: "B", text: "Shower rooms and drying lockers" },
          { key: "C", text: "Free cargo-bike lending scheme" },
          { key: "D", text: "Air pumps and bicycle wash bay" },
          { key: "E", text: "Community café and seating lounge" },
        ],
        answer: "A",
        evidence: {
          segmentId: "p2-s4",
          evidenceQuote: "Zone A, right beside the main entrance, is where our quick-repair workshop operates.",
          explanationVi: "Khu A ngay cạnh lối vào chính là xưởng sửa xe đạp nhanh.",
          explanationEn: "Zone A, beside the main entrance, houses the quick-repair workshop.",
        },
      },
      {
        id: "p2-q5",
        number: 5,
        kind: "matching",
        prompt: "Zone B (middle section)",
        options: [
          { key: "A", text: "Quick bicycle repair workshop" },
          { key: "B", text: "Shower rooms and drying lockers" },
          { key: "C", text: "Free cargo-bike lending scheme" },
          { key: "D", text: "Air pumps and bicycle wash bay" },
          { key: "E", text: "Community café and seating lounge" },
        ],
        answer: "B",
        evidence: {
          segmentId: "p2-s5",
          evidenceQuote: "residents voted for shower rooms and drying lockers instead",
          explanationVi:
            "Ban đầu dự định mở quán cà phê ở Khu B, nhưng cư dân đã chọn phòng tắm và tủ sấy đồ thay thế.",
          explanationEn:
            "Although a café was originally considered for Zone B, residents voted for shower rooms and drying lockers instead.",
          distractorNoteVi: "Bẫy phương án bị loại: 'café' chỉ là ý tưởng ban đầu, không được chọn.",
          distractorNoteEn: "Rejected-plan trap: a café was only considered initially, not built.",
        },
      },
      {
        id: "p2-q6",
        number: 6,
        kind: "matching",
        prompt: "Zone C (at the rear)",
        options: [
          { key: "A", text: "Quick bicycle repair workshop" },
          { key: "B", text: "Shower rooms and drying lockers" },
          { key: "C", text: "Free cargo-bike lending scheme" },
          { key: "D", text: "Air pumps and bicycle wash bay" },
          { key: "E", text: "Community café and seating lounge" },
        ],
        answer: "C",
        evidence: {
          segmentId: "p2-s6",
          evidenceQuote: "Zone C at the rear houses our cargo-bike lending scheme.",
          explanationVi:
            "Khu C ở phía sau là nơi cho mượn xe đạp chở hàng điện miễn phí tối đa 4 giờ.",
          explanationEn:
            "Zone C at the rear runs the cargo-bike lending scheme at no charge for up to four hours.",
        },
      },
      {
        id: "p2-q7",
        number: 7,
        kind: "matching",
        prompt: "Zone D (outside the south exit)",
        options: [
          { key: "A", text: "Quick bicycle repair workshop" },
          { key: "B", text: "Shower rooms and drying lockers" },
          { key: "C", text: "Free cargo-bike lending scheme" },
          { key: "D", text: "Air pumps and bicycle wash bay" },
          { key: "E", text: "Community café and seating lounge" },
        ],
        answer: "D",
        evidence: {
          segmentId: "p2-s7",
          evidenceQuote: "equipped with free air pumps and a low-water bicycle wash station",
          explanationVi:
            "Khu D ngoài cửa Nam là trạm tự bảo dưỡng có bơm hơi miễn phí và khu rửa xe tiết kiệm nước.",
          explanationEn:
            "Zone D outside the south exit offers free air pumps and a low-water bicycle wash station.",
        },
      },
      {
        id: "p2-q8",
        number: 8,
        kind: "gap_fill",
        promptBefore: "The staffed helpdesk opens on weekdays at",
        promptAfter: "a.m.",
        wordLimit: 1,
        allowNumbers: true,
        acceptedAnswers: ["7", "seven", "7:00"],
        evidence: {
          segmentId: "p2-s8",
          evidenceQuote: "our staffed helpdesk opens slightly later at seven o'clock on weekdays.",
          explanationVi:
            "Cổng thẻ tự động mở từ 5:30 sáng, còn quầy hỗ trợ có nhân viên trực mở lúc 7 giờ sáng các ngày trong tuần.",
          explanationEn:
            "Automated keycard access begins at 5:30 a.m., whereas the staffed helpdesk opens at 7:00 a.m. on weekdays.",
          distractorNoteVi: "Tránh nhầm với 'five thirty' (giờ mở cửa tự động bằng thẻ).",
          distractorNoteEn: "Don't confuse with 5:30 a.m., which is for automated keycard entry.",
        },
      },
      {
        id: "p2-q9",
        number: 9,
        kind: "gap_fill",
        promptBefore: "Cyclists must dismount and walk their bikes across the",
        promptAfter: ".",
        wordLimit: 2,
        acceptedAnswers: ["glass courtyard", "courtyard"],
        evidence: {
          segmentId: "p2-s9",
          evidenceQuote: "please dismount and walk your bicycle through the glass courtyard",
          explanationVi:
            "Người đi xe đạp phải xuống xe dắt bộ qua khoảng sân kính ('glass courtyard') vì có người đi bộ từ sân ga cắt ngang.",
          explanationEn:
            "Cyclists are asked to dismount and walk through the glass courtyard because rail pedestrians cross there.",
        },
      },
      {
        id: "p2-q10",
        number: 10,
        kind: "mcq",
        prompt: "What new programme is the hub launching next spring?",
        options: [
          { key: "A", text: "An expanded multi-storey car park." },
          { key: "B", text: "Weekend confidence classes for beginner cyclists." },
          { key: "C", text: "Overnight train-ticket discounts for bike owners." },
        ],
        answer: "B",
        evidence: {
          segmentId: "p2-s10",
          evidenceQuote: "launching weekend confidence classes for beginner cyclists",
          explanationVi:
            "Mùa xuân tới trung tâm không mở rộng bãi ô tô mà sẽ mở lớp tập đi xe đạp tự tin cuối tuần cho người mới bắt đầu.",
          explanationEn:
            "Next spring, rather than expanding car parking, the hub is launching weekend confidence classes for beginner cyclists.",
        },
      },
    ],
  },
  {
    id: "ai-tutor-research",
    part: 3,
    title: "Thảo luận nghiên cứu: Gia sư AI & giáo viên",
    titleEn: "Pilot Study Discussion: AI Tutors vs. Teachers",
    topic: "Technology",
    difficulty: 2,
    minutes: 8,
    contextVi:
      "Hai sinh viên ngành Giáo dục (Maya và Liam) trao đổi về kết quả nghiên cứu thử nghiệm ứng dụng gia sư AI trong lớp viết học thuật.",
    contextEn:
      "Two Education students, Maya and Liam, discuss findings and methodology from their pilot study on AI tutoring tools in an academic writing class.",
    instructionsVi:
      "Nghe cuộc thảo luận, nối từng quan điểm với người nói phù hợp, trả lời câu hỏi trắc nghiệm và điền thông tin nghiên cứu.",
    instructionsEn:
      "Listen to the discussion, match each viewpoint to the speaker(s), answer the multiple-choice questions, and complete the research details.",
    source: POC_SOURCE,
    transcript: [
      {
        id: "p3-s1",
        speaker: "Maya",
        voiceHint: "female",
        text: "Liam, have you finished coding the survey responses from our AI tutoring pilot? I was surprised by how quickly the first-year students adopted the tool.",
      },
      {
        id: "p3-s2",
        speaker: "Liam",
        voiceHint: "male",
        text: "I have, and actually I'm a bit cautious about that number. Yes, eighty percent logged in during week one, but nearly half stopped using it regularly once the novelty wore off.",
      },
      {
        id: "p3-s3",
        speaker: "Maya",
        voiceHint: "female",
        text: "Fair point. Still, where both of us saw clear gains was instant grammar feedback on early drafts. Students fixed basic errors before their tutors even looked at the essays.",
      },
      {
        id: "p3-s4",
        speaker: "Liam",
        voiceHint: "male",
        text: "Definitely, I agree completely there. That freed up class time for deeper discussion about argument structure.",
      },
      {
        id: "p3-s5",
        speaker: "Maya",
        voiceHint: "female",
        text: "What worried me most was over-reliance. A few learners copied AI-suggested phrasing word for word without checking whether it actually answered the prompt.",
      },
      {
        id: "p3-s6",
        speaker: "Liam",
        voiceHint: "male",
        text: "Hmm, I didn't see copying as the biggest issue — our plagiarism checker caught very little of that. To me, the bigger flaw in our study was the sample size: twenty-four students from a single department isn't enough to generalise.",
      },
      {
        id: "p3-s7",
        speaker: "Maya",
        voiceHint: "female",
        text: "You're right, we should mention that limitation prominently in our presentation. And when Dr Patel reviewed our draft report, she advised adding a control group next time so we can separate AI gains from normal classroom progress.",
      },
      {
        id: "p3-s8",
        speaker: "Liam",
        voiceHint: "male",
        text: "That makes total sense. Speaking of writing scores, did you notice which area improved the most between draft one and draft two? Surprisingly, it wasn't vocabulary — it was paragraph cohesion.",
      },
      {
        id: "p3-s9",
        speaker: "Maya",
        voiceHint: "female",
        text: "Yes! Seeing their ideas highlighted sentence by sentence really helped students connect transitions. Do you think we should run follow-up interviews next semester?",
      },
      {
        id: "p3-s10",
        speaker: "Liam",
        voiceHint: "male",
        text: "I'm really keen on follow-up interviews next semester to see if those habits stick, even though you felt a short questionnaire would be faster.",
      },
      {
        id: "p3-s11",
        speaker: "Maya",
        voiceHint: "female",
        text: "True, I'm still worried about scheduling interviews during exams. Anyway, how should we frame our main recommendation slide?",
      },
      {
        id: "p3-s12",
        speaker: "Liam",
        voiceHint: "male",
        text: "Rather than framing it as AI replacing teachers, we should argue for a blended model where automated tools handle routine drills while human teachers coach critical thinking and motivation.",
      },
      {
        id: "p3-s13",
        speaker: "Maya",
        voiceHint: "female",
        text: "Yes! And before Friday's seminar, I'll add two short student interview quotes so the audience hears how learners felt, not just percentages.",
      },
    ],
    questions: [
      {
        id: "p3-q1",
        number: 1,
        kind: "matching",
        prompt: "Instant grammar feedback on early drafts was clearly helpful.",
        options: [
          { key: "A", text: "Maya only" },
          { key: "B", text: "Liam only" },
          { key: "C", text: "Both Maya and Liam" },
        ],
        answer: "C",
        evidence: {
          segmentId: "p3-s4",
          evidenceQuote: "Definitely, I agree completely there.",
          explanationVi:
            "Maya nêu lợi ích của phản hồi ngữ pháp tức thì ở bản nháp đầu và Liam xác nhận đồng ý hoàn toàn ('Definitely, I agree completely there').",
          explanationEn:
            "Maya highlights instant grammar feedback on early drafts, and Liam explicitly agrees ('Definitely, I agree completely there').",
        },
      },
      {
        id: "p3-q2",
        number: 2,
        kind: "matching",
        prompt: "Students copying AI phrasing without checking the prompt was the main concern.",
        options: [
          { key: "A", text: "Maya only" },
          { key: "B", text: "Liam only" },
          { key: "C", text: "Both Maya and Liam" },
        ],
        answer: "A",
        evidence: {
          segmentId: "p3-s5",
          evidenceQuote: "What worried me most was over-reliance. A few learners copied AI-suggested phrasing",
          explanationVi:
            "Maya cho rằng việc chép nguyên cụm từ AI là nỗi lo lớn nhất, còn Liam không coi đó là vấn đề lớn nhất.",
          explanationEn:
            "Maya identifies over-reliance and copying AI phrasing as her main worry, whereas Liam disagrees that copying was the biggest issue.",
        },
      },
      {
        id: "p3-q3",
        number: 3,
        kind: "matching",
        prompt: "The small sample size from one department limits how widely the findings apply.",
        options: [
          { key: "A", text: "Maya only" },
          { key: "B", text: "Liam only" },
          { key: "C", text: "Both Maya and Liam" },
        ],
        answer: "C",
        evidence: {
          segmentId: "p3-s7",
          evidenceQuote: "You're right, we should mention that limitation prominently in our presentation.",
          explanationVi:
            "Liam chỉ ra cỡ mẫu 24 sinh viên ở một khoa là hạn chế lớn, và Maya đồng tình ('You're right') sẽ nêu rõ hạn chế này khi thuyết trình.",
          explanationEn:
            "Liam raises the 24-student single-department limitation, and Maya agrees ('You're right') that they should highlight it.",
        },
      },
      {
        id: "p3-q4",
        number: 4,
        kind: "matching",
        prompt: "Running follow-up interviews next semester is worth the extra effort.",
        options: [
          { key: "A", text: "Maya only" },
          { key: "B", text: "Liam only" },
          { key: "C", text: "Both Maya and Liam" },
        ],
        answer: "B",
        evidence: {
          segmentId: "p3-s10",
          evidenceQuote: "I'm really keen on follow-up interviews next semester to see if those habits stick",
          explanationVi:
            "Chỉ Liam muốn làm phỏng vấn theo dõi kỳ sau; Maya nghiêng về bảng hỏi ngắn vì lo ngại lịch thi.",
          explanationEn:
            "Only Liam pushes for follow-up interviews next semester; Maya prefers a shorter questionnaire due to exam scheduling.",
        },
      },
      {
        id: "p3-q5",
        number: 5,
        kind: "mcq",
        prompt: "Why is Liam cautious about the 80% first-week adoption figure?",
        options: [
          { key: "A", text: "Many students forgot their login passwords." },
          { key: "B", text: "Almost half stopped using the tool regularly later on." },
          { key: "C", text: "Teachers required students to log in for attendance." },
        ],
        answer: "B",
        evidence: {
          segmentId: "p3-s2",
          evidenceQuote: "nearly half stopped using it regularly once the novelty wore off.",
          explanationVi:
            "Gần một nửa sinh viên ngừng dùng thường xuyên sau khi sự mới lạ qua đi ('once the novelty wore off').",
          explanationEn:
            "Liam notes that nearly half of the students stopped regular use once the initial novelty faded.",
        },
      },
      {
        id: "p3-q6",
        number: 6,
        kind: "mcq",
        prompt: "What methodology improvement did Dr Patel recommend for a future study?",
        options: [
          { key: "A", text: "Including a control group for comparison." },
          { key: "B", text: "Shortening the pilot period to two weeks." },
          { key: "C", text: "Replacing essay tasks with multiple-choice quizzes." },
        ],
        answer: "A",
        evidence: {
          segmentId: "p3-s7",
          evidenceQuote: "she advised adding a control group next time so we can separate AI gains from normal classroom progress.",
          explanationVi:
            "Tiến sĩ Patel khuyên bổ sung nhóm đối chứng ('control group') để tách biệt tác động của AI với tiến bộ thông thường trên lớp.",
          explanationEn:
            "Dr Patel recommended adding a control group next time to separate AI gains from regular classroom progress.",
        },
      },
      {
        id: "p3-q7",
        number: 7,
        kind: "gap_fill",
        promptBefore: "Number of students who participated in the pilot:",
        promptAfter: "",
        wordLimit: 1,
        allowNumbers: true,
        acceptedAnswers: ["24", "twenty-four"],
        evidence: {
          segmentId: "p3-s6",
          evidenceQuote: "twenty-four students from a single department",
          explanationVi:
            "Nghiên cứu thử nghiệm chỉ gồm 24 sinh viên đến từ một khoa duy nhất.",
          explanationEn:
            "Liam states the pilot included twenty-four students from a single department.",
        },
      },
      {
        id: "p3-q8",
        number: 8,
        kind: "gap_fill",
        promptBefore: "Writing area showing the biggest gain between draft 1 and draft 2:",
        promptAfter: ".",
        wordLimit: 2,
        acceptedAnswers: ["paragraph cohesion", "cohesion"],
        evidence: {
          segmentId: "p3-s8",
          evidenceQuote: "it wasn't vocabulary — it was paragraph cohesion.",
          explanationVi:
            "Hạng mục cải thiện rõ nhất giữa bản nháp 1 và 2 không phải từ vựng mà là độ mạch lạc của đoạn văn ('paragraph cohesion').",
          explanationEn:
            "Liam points out that the largest gain was not vocabulary, but paragraph cohesion.",
          distractorNoteVi: "Bẫy phủ định: 'vocabulary' được nhắc trước nhưng bị bác bỏ ('it wasn't vocabulary').",
          distractorNoteEn: "Negation trap: 'vocabulary' is explicitly ruled out before the answer.",
        },
      },
      {
        id: "p3-q9",
        number: 9,
        kind: "mcq",
        prompt: "What role do the students recommend for human teachers in a blended model?",
        options: [
          { key: "A", text: "Marking spelling and grammar exercises manually." },
          { key: "B", text: "Coaching critical thinking and student motivation." },
          { key: "C", text: "Designing custom AI software for each department." },
        ],
        answer: "B",
        evidence: {
          segmentId: "p3-s12",
          evidenceQuote: "human teachers coach critical thinking and motivation.",
          explanationVi:
            "Công cụ tự động xử lý bài luyện cơ bản, còn giáo viên hướng dẫn tư duy phản biện và tạo động lực học tập.",
          explanationEn:
            "In their blended model, automated tools handle routine drills while human teachers coach critical thinking and motivation.",
        },
      },
      {
        id: "p3-q10",
        number: 10,
        kind: "mcq",
        prompt: "What will Maya add to the presentation before Friday's seminar?",
        options: [
          { key: "A", text: "Short quotes from student interviews." },
          { key: "B", text: "More statistical charts from another university." },
          { key: "C", text: "A live demonstration of the plagiarism checker." },
        ],
        answer: "A",
        evidence: {
          segmentId: "p3-s13",
          evidenceQuote: "I'll add two short student interview quotes so the audience hears how learners felt",
          explanationVi:
            "Maya sẽ bổ sung hai trích dẫn phỏng vấn ngắn của sinh viên để người nghe hiểu cảm nhận thực tế, không chỉ con số phần trăm.",
          explanationEn:
            "Maya says she will add two short student interview quotes alongside the percentages.",
        },
      },
    ],
  },
  {
    id: "urban-microclimates",
    part: 4,
    title: "Bài giảng: Công viên đô thị & vi khí hậu",
    titleEn: "Lecture: Urban Parks and City Microclimates",
    topic: "Environment",
    difficulty: 3,
    minutes: 8,
    contextVi:
      "Một bài giảng khoa học môi trường phân tích hiện tượng đảo nhiệt đô thị, vai trò của mảng xanh và các vật liệu làm mát mặt đường.",
    contextEn:
      "An environmental science lecture examining the urban heat island effect, green infrastructure, and reflective cooling materials in dense cities.",
    instructionsVi:
      "Nghe bài giảng, hoàn thành ghi chú (tối đa HAI từ hoặc một số) và chọn đáp án đúng cho các câu trắc nghiệm.",
    instructionsEn:
      "Listen to the lecture, complete the lecture notes (NO MORE THAN TWO WORDS AND/OR A NUMBER), and answer the multiple-choice questions.",
    source: POC_SOURCE,
    transcript: [
      {
        id: "p4-s1",
        speaker: "Lecturer",
        voiceHint: "narrator",
        text: "Today we're examining why dense cities often feel noticeably hotter than the surrounding countryside, a phenomenon known as the urban heat island effect.",
      },
      {
        id: "p4-s2",
        speaker: "Lecturer",
        voiceHint: "narrator",
        text: "The primary driver is dark building surfaces — especially asphalt roads and concrete roofs — which absorb solar radiation all afternoon and release stored heat slowly throughout the night.",
      },
      {
        id: "p4-s3",
        speaker: "Lecturer",
        voiceHint: "narrator",
        text: "To counter this, urban planners rely on two biological mechanisms provided by trees. First, broad tree canopies cast direct shade over pavements. Second, leaves release moisture into the air through a process called transpiration, which cools the surrounding air much like natural air conditioning.",
      },
      {
        id: "p4-s4",
        speaker: "Lecturer",
        voiceHint: "narrator",
        text: "Interestingly, field measurements show that park shape matters almost as much as total area. Rather than building one isolated park at the edge of town, creating a connected network of pocket parks and tree-lined corridors lowers street temperatures more evenly across residential districts — by up to four degrees on peak summer afternoons.",
      },
      {
        id: "p4-s5",
        speaker: "Lecturer",
        voiceHint: "narrator",
        text: "In crowded business quarters where ground space is scarce, green roofs offer an effective alternative. Aside from cutting indoor cooling costs by up to twenty percent, their soil layers absorb heavy rainfall and reduce the risk of flash flooding.",
      },
      {
        id: "p4-s6",
        speaker: "Lecturer",
        voiceHint: "narrator",
        text: "Where planting trees is impossible due to underground utilities, engineers sometimes coat streets with pale pigments to raise surface albedo — that is, the fraction of sunlight bounced back into space instead of stored as heat.",
      },
      {
        id: "p4-s7",
        speaker: "Lecturer",
        voiceHint: "narrator",
        text: "Yet reflective pavements come with a surprising drawback in narrow skyscraper districts: sunlight bounced off bright streets can create uncomfortable glare for pedestrians and actually warm up nearby glass facades.",
      },
      {
        id: "p4-s8",
        speaker: "Lecturer",
        voiceHint: "narrator",
        text: "Moreover, green infrastructure is not maintenance-free. Planners must select native drought-tolerant plants; otherwise, irrigation demand during dry summers can strain municipal water supplies and erase part of the environmental benefit.",
      },
      {
        id: "p4-s9",
        speaker: "Lecturer",
        voiceHint: "narrator",
        text: "To conclude, recent case studies from Singapore and Melbourne show that the most durable cooling strategies pair tree corridors with long-term public funding for upkeep, rather than treating urban greening as a one-off construction project.",
      },
    ],
    questions: [
      {
        id: "p4-q1",
        number: 1,
        kind: "gap_fill",
        promptBefore: "Dark surfaces such as",
        promptAfter: "and concrete roofs trap heat and release it at night.",
        wordLimit: 2,
        acceptedAnswers: ["asphalt roads", "asphalt"],
        evidence: {
          segmentId: "p4-s2",
          evidenceQuote: "especially asphalt roads and concrete roofs — which absorb solar radiation",
          explanationVi:
            "Bài giảng nêu cụ thể 'asphalt roads' (đường nhựa) cùng với mái bê tông hấp thụ bức xạ mặt trời và tỏa nhiệt vào ban đêm.",
          explanationEn:
            "The lecturer specifically names 'asphalt roads' alongside concrete roofs as dark surfaces that absorb and slowly release heat.",
        },
      },
      {
        id: "p4-q2",
        number: 2,
        kind: "gap_fill",
        promptBefore: "Leaves cool city air by releasing moisture through",
        promptAfter: ".",
        wordLimit: 1,
        acceptedAnswers: ["transpiration"],
        evidence: {
          segmentId: "p4-s3",
          evidenceQuote: "leaves release moisture into the air through a process called transpiration",
          explanationVi:
            "Cụm báo hiệu 'a process called ...' dẫn trực tiếp tới thuật ngữ 'transpiration' (sự thoát hơi nước).",
          explanationEn:
            "The signposting phrase 'a process called' introduces the exact term 'transpiration'.",
        },
      },
      {
        id: "p4-q3",
        number: 3,
        kind: "gap_fill",
        promptBefore: "Tree-lined corridors can lower summer street temperatures by up to",
        promptAfter: "degrees.",
        wordLimit: 1,
        allowNumbers: true,
        acceptedAnswers: ["4", "four"],
        evidence: {
          segmentId: "p4-s4",
          evidenceQuote: "by up to four degrees on peak summer afternoons.",
          explanationVi:
            "Mạng lưới công viên nhỏ và hành lang cây xanh có thể hạ nhiệt độ mặt đường tới 4 độ vào buổi chiều hè cao điểm.",
          explanationEn:
            "Connected pocket parks and tree-lined corridors can reduce peak summer street temperatures by up to four degrees.",
        },
      },
      {
        id: "p4-q4",
        number: 4,
        kind: "gap_fill",
        promptBefore: "Green roofs can cut indoor cooling costs by up to",
        promptAfter: "percent.",
        wordLimit: 1,
        allowNumbers: true,
        acceptedAnswers: ["20", "twenty"],
        evidence: {
          segmentId: "p4-s5",
          evidenceQuote: "cutting indoor cooling costs by up to twenty percent",
          explanationVi:
            "Mái nhà xanh giúp giảm chi phí làm mát trong nhà tới 20% ('twenty percent').",
          explanationEn:
            "The lecturer states green roofs can cut indoor cooling costs by up to twenty percent.",
        },
      },
      {
        id: "p4-q5",
        number: 5,
        kind: "gap_fill",
        promptBefore: "Soil layers on green roofs also lower the risk of",
        promptAfter: "during storms.",
        wordLimit: 2,
        acceptedAnswers: ["flash flooding", "flooding"],
        evidence: {
          segmentId: "p4-s5",
          evidenceQuote: "their soil layers absorb heavy rainfall and reduce the risk of flash flooding.",
          explanationVi:
            "Lớp đất trên mái hấp thụ nước mưa lớn và giảm nguy cơ lũ quét đô thị ('flash flooding').",
          explanationEn:
            "The soil layers absorb heavy rainfall, reducing the risk of 'flash flooding'.",
        },
      },
      {
        id: "p4-q6",
        number: 6,
        kind: "gap_fill",
        promptBefore: "Pale street coatings are used to raise surface",
        promptAfter: "when trees cannot be planted.",
        wordLimit: 1,
        acceptedAnswers: ["albedo"],
        evidence: {
          segmentId: "p4-s6",
          evidenceQuote: "coat streets with pale pigments to raise surface albedo",
          explanationVi:
            "Sơn phủ mặt đường màu sáng giúp tăng suất phản chiếu bề mặt ('albedo') khi hạ tầng ngầm không cho phép trồng cây.",
          explanationEn:
            "Engineers apply pale pigments to increase surface 'albedo' where underground utilities prevent tree planting.",
        },
      },
      {
        id: "p4-q7",
        number: 7,
        kind: "mcq",
        prompt: "What do field measurements suggest about designing city parks for cooling?",
        options: [
          { key: "A", text: "One giant park on the outskirts cools the whole city best." },
          { key: "B", text: "Connected small parks and tree corridors cool neighbourhoods more evenly." },
          { key: "C", text: "Park shape has very little effect compared with total tree height." },
        ],
        answer: "B",
        evidence: {
          segmentId: "p4-s4",
          evidenceQuote:
            "creating a connected network of pocket parks and tree-lined corridors lowers street temperatures more evenly across residential districts",
          explanationVi:
            "Mạng lưới các công viên nhỏ kết nối với hành lang cây xanh làm mát đều khắp các khu dân cư hơn là một công viên tách biệt ngoài rìa.",
          explanationEn:
            "A connected network of pocket parks and tree-lined corridors lowers street temperatures more evenly than one isolated park.",
        },
      },
      {
        id: "p4-q8",
        number: 8,
        kind: "mcq",
        prompt: "What drawback of reflective pavements does the lecturer mention in dense skyscraper areas?",
        options: [
          { key: "A", text: "They wash away immediately after a single heavy rainstorm." },
          { key: "B", text: "Reflected sunlight can cause glare and heat nearby glass buildings." },
          { key: "C", text: "They prevent underground utility crews from repairing cables." },
        ],
        answer: "B",
        evidence: {
          segmentId: "p4-s7",
          evidenceQuote:
            "sunlight bounced off bright streets can create uncomfortable glare for pedestrians and actually warm up nearby glass facades.",
          explanationVi:
            "Ánh nắng phản xạ từ mặt đường sáng có thể gây chói mắt cho người đi bộ và làm nóng mặt kính các tòa nhà lân cận.",
          explanationEn:
            "Bounced sunlight from bright pavements can cause pedestrian glare and warm nearby glass facades.",
        },
      },
      {
        id: "p4-q9",
        number: 9,
        kind: "mcq",
        prompt: "What risk does the lecturer warn about if the wrong plants are chosen?",
        options: [
          { key: "A", text: "Heavy watering in dry summers could strain city water supplies." },
          { key: "B", text: "Tree roots may quickly damage underground train tunnels." },
          { key: "C", text: "Non-native plants always attract too many urban insects." },
        ],
        answer: "A",
        evidence: {
          segmentId: "p4-s8",
          evidenceQuote:
            "irrigation demand during dry summers can strain municipal water supplies",
          explanationVi:
            "Nếu không chọn cây bản địa chịu hạn, nhu cầu tưới nước mùa khô sẽ gây áp lực lên nguồn nước thành phố ('strain municipal water supplies').",
          explanationEn:
            "Without native drought-tolerant species, summer irrigation demand can strain municipal water supplies.",
        },
      },
      {
        id: "p4-q10",
        number: 10,
        kind: "mcq",
        prompt: "According to the conclusion, what makes urban cooling strategies durable over time?",
        options: [
          { key: "A", text: "Treating greening as a single one-off construction budget." },
          { key: "B", text: "Pairing tree corridors with ongoing public funding for maintenance." },
          { key: "C", text: "Replacing all residential parks with reflective pavements." },
        ],
        answer: "B",
        evidence: {
          segmentId: "p4-s9",
          evidenceQuote:
            "the most durable cooling strategies pair tree corridors with long-term public funding for upkeep",
          explanationVi:
            "Các nghiên cứu tại Singapore và Melbourne cho thấy chiến lược bền vững nhất kết hợp hành lang cây xanh với nguồn ngân sách duy tu dài hạn.",
          explanationEn:
            "Case studies from Singapore and Melbourne show durable cooling pairs tree corridors with long-term public funding for upkeep.",
        },
      },
    ],
  },
];

export const listeningExercises: ListeningExercise[] = [
  ...youtube2026Parts,
  ...pocListeningExercises,
];

export const listeningFullTests: ListeningFullTest[] = [
  youtube2026FullTest,
  {
    id: "full-test-1",
    title: "Đề thi IELTS Listening BandCraft POC · 4 Parts (40 câu)",
    titleEn: "BandCraft POC IELTS Listening Test · Parts 1–4 (40 Questions)",
    descriptionVi:
      "Làm trọn vẹn cả 4 phần (Part 1–4) gồm 40 câu hỏi tự soạn. Tự động lưu đáp án khi chuyển Part, có bảng điều hướng câu 1–40, bước rà soát trước khi nộp và chấm điểm tự động kèm ước lượng Band.",
    descriptionEn:
      "Take all 4 curated POC Parts (Part 1–4) in one 40-question test. Answers save automatically when switching Parts, with 1–40 navigation, a pre-submission review & edit screen, and instant 40-point grading with estimated IELTS Band.",
    minutes: 30,
    partIds: [
      "campus-library-card",
      "green-commute-hub",
      "ai-tutor-research",
      "urban-microclimates",
    ],
    source: POC_SOURCE,
  },
];

export function getListeningExercise(id: string): ListeningExercise | undefined {
  return listeningExercises.find((exercise) => exercise.id === id);
}

export function getListeningFullTest(id: string): ListeningFullTest | undefined {
  return listeningFullTests.find((test) => test.id === id);
}

export function resolveFullTestParts(test: ListeningFullTest): ListeningExercise[] {
  return test.partIds
    .map((id) => getListeningExercise(id))
    .filter((ex): ex is ListeningExercise => Boolean(ex));
}
