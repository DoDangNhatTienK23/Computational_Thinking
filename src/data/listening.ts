import type { ListeningExercise } from "@/domain/listening";

const POC_SOURCE = "BandCraft · nội dung tự soạn cho bản POC, không phải đề thi chính thức";

export const listeningExercises: ListeningExercise[] = [
  {
    id: "campus-library-card",
    part: 1,
    title: "Đăng ký thẻ thư viện & phòng tự học",
    titleEn: "Campus Library & Study-Room Pass",
    topic: "Education",
    difficulty: 1,
    minutes: 5,
    contextVi:
      "Một sinh viên mới trao đổi với nhân viên quầy thư viện để đăng ký thẻ mượn sách và đặt phòng học nhóm.",
    contextEn:
      "A new student speaks with a library desk assistant to register for a borrowing card and book a group study room.",
    instructionsVi:
      "Nghe đoạn hội thoại và hoàn thành câu 1–4 (điền đúng giới hạn từ) cùng câu 5–6 (chọn đáp án A, B hoặc C). Chú ý các chi tiết người nói tự đính chính.",
    instructionsEn:
      "Listen to the conversation and complete questions 1–4 (respect the word limit) and 5–6 (choose A, B or C). Watch for self-corrections.",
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
    ],
  },
  {
    id: "green-commute-hub",
    part: 2,
    title: "Giới thiệu trung tâm xe đạp & giao thông xanh",
    titleEn: "Northside Green Commute Hub Briefing",
    topic: "Environment",
    difficulty: 2,
    minutes: 6,
    contextVi:
      "Điều phối viên thành phố giới thiệu trung tâm trung chuyển xe đạp cộng đồng mới khai trương gần nhà ga trung tâm.",
    contextEn:
      "A city coordinator introduces residents to a newly opened community cycling and green-commute hub near the central station.",
    instructionsVi:
      "Nghe bài giới thiệu, chọn đáp án đúng cho câu 1–3 và nối từng khu vực với dịch vụ tương ứng ở câu 4–6.",
    instructionsEn:
      "Listen to the briefing, choose the correct answer for questions 1–3, and match each zone to its current service for questions 4–6.",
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
        text: "Now let's look at how the three zones inside the hub are organised. Zone A, right beside the main entrance, is where our quick-repair workshop operates. Mechanics there can fix punctures and adjust brakes while you grab a coffee.",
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
        text: "Finally, Zone C at the rear houses our cargo-bike lending scheme. Local families and small-business owners can borrow electric cargo bikes for errands at no charge for up to four hours.",
      },
      {
        id: "p2-s7",
        speaker: "Coordinator",
        voiceHint: "male",
        text: "A quick safety reminder before we set off: please dismount and walk your bicycle through the glass courtyard, as pedestrians from the train platform cross directly through that area.",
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
          { key: "D", text: "Community café and seating lounge" },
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
          { key: "D", text: "Community café and seating lounge" },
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
          { key: "D", text: "Community café and seating lounge" },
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
    ],
  },
  {
    id: "ai-tutor-research",
    part: 3,
    title: "Thảo luận nghiên cứu: Gia sư AI & giáo viên",
    titleEn: "Pilot Study Discussion: AI Tutors vs. Teachers",
    topic: "Technology",
    difficulty: 2,
    minutes: 7,
    contextVi:
      "Hai sinh viên ngành Giáo dục (Maya và Liam) trao đổi về kết quả nghiên cứu thử nghiệm ứng dụng gia sư AI trong lớp viết học thuật.",
    contextEn:
      "Two Education students, Maya and Liam, discuss findings from their pilot study on AI tutoring tools in an academic writing class.",
    instructionsVi:
      "Nghe cuộc thảo luận, xác định ai nêu quan điểm ở câu 1–3 và chọn đáp án đúng cho câu 4–6. Chú ý điểm hai người đồng thuận hay bất đồng.",
    instructionsEn:
      "Listen to the discussion, match each viewpoint to the speaker(s) in questions 1–3, and choose the best answer for questions 4–6.",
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
        text: "You're right, we should mention that limitation prominently in our presentation. How should we structure our recommendation slide?",
      },
      {
        id: "p3-s8",
        speaker: "Liam",
        voiceHint: "male",
        text: "Rather than framing it as AI replacing teachers, we should argue for a blended model where automated tools handle routine drills while human teachers coach critical thinking and motivation.",
      },
      {
        id: "p3-s9",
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
        id: "p3-q5",
        number: 5,
        kind: "mcq",
        prompt: "What role do the students recommend for human teachers in a blended model?",
        options: [
          { key: "A", text: "Marking spelling and grammar exercises manually." },
          { key: "B", text: "Coaching critical thinking and student motivation." },
          { key: "C", text: "Designing custom AI software for each department." },
        ],
        answer: "B",
        evidence: {
          segmentId: "p3-s8",
          evidenceQuote: "human teachers coach critical thinking and motivation.",
          explanationVi:
            "Công cụ tự động xử lý bài luyện cơ bản, còn giáo viên hướng dẫn tư duy phản biện và tạo động lực học tập.",
          explanationEn:
            "In their blended model, automated tools handle routine drills while human teachers coach critical thinking and motivation.",
        },
      },
      {
        id: "p3-q6",
        number: 6,
        kind: "mcq",
        prompt: "What will Maya add to the presentation before Friday's seminar?",
        options: [
          { key: "A", text: "Short quotes from student interviews." },
          { key: "B", text: "More statistical charts from another university." },
          { key: "C", text: "A live demonstration of the plagiarism checker." },
        ],
        answer: "A",
        evidence: {
          segmentId: "p3-s9",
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
    minutes: 7,
    contextVi:
      "Một bài giảng ngắn về khoa học môi trường phân tích hiện tượng đảo nhiệt đô thị và vai trò của mảng xanh trong thành phố.",
    contextEn:
      "A short environmental science lecture examining the urban heat island effect and how city green spaces regulate local temperatures.",
    instructionsVi:
      "Nghe bài giảng và hoàn thành ghi chú ở câu 1–4 (tối đa HAI từ hoặc một số) cùng câu 5–6 (chọn đáp án đúng).",
    instructionsEn:
      "Listen to the lecture and complete the notes in questions 1–4 (NO MORE THAN TWO WORDS AND/OR A NUMBER) and choose the correct answer for questions 5–6.",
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
        text: "Interestingly, field measurements show that park shape matters almost as much as total area. Rather than building one isolated park at the edge of town, creating a connected network of pocket parks and tree-lined corridors lowers street temperatures more evenly across residential districts.",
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
        text: "However, green infrastructure is not maintenance-free. Planners must select native drought-tolerant plants; otherwise, irrigation demand during dry summers can strain municipal water supplies and erase part of the environmental benefit.",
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
        id: "p4-q4",
        number: 4,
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
        id: "p4-q5",
        number: 5,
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
            "creating a connected network of pocket parks and tree-lined corridors lowers street temperatures more evenly across residential districts.",
          explanationVi:
            "Mạng lưới các công viên nhỏ kết nối với hành lang cây xanh làm mát đều khắp các khu dân cư hơn là một công viên tách biệt ngoài rìa.",
          explanationEn:
            "A connected network of pocket parks and tree-lined corridors lowers street temperatures more evenly than one isolated park.",
        },
      },
      {
        id: "p4-q6",
        number: 6,
        kind: "mcq",
        prompt: "What risk does the lecturer warn about if the wrong plants are chosen?",
        options: [
          { key: "A", text: "Heavy watering in dry summers could strain city water supplies." },
          { key: "B", text: "Tree roots may quickly damage underground train tunnels." },
          { key: "C", text: "Non-native plants always attract too many urban insects." },
        ],
        answer: "A",
        evidence: {
          segmentId: "p4-s6",
          evidenceQuote:
            "irrigation demand during dry summers can strain municipal water supplies",
          explanationVi:
            "Nếu không chọn cây bản địa chịu hạn, nhu cầu tưới nước mùa khô sẽ gây áp lực lên nguồn nước thành phố ('strain municipal water supplies').",
          explanationEn:
            "Without native drought-tolerant species, summer irrigation demand can strain municipal water supplies.",
        },
      },
    ],
  },
];

export function getListeningExercise(id: string): ListeningExercise | undefined {
  return listeningExercises.find((exercise) => exercise.id === id);
}
