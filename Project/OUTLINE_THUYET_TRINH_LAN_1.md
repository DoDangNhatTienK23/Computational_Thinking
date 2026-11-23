# KỊCH BẢN & ĐỀ CƯƠNG THUYẾT TRÌNH BÁO CÁO LẦN 1 (PROPOSAL & PoC)

## Dự án: AI IELTS Writing Coach

**Thời lượng:** 15 phút Thuyết trình \+ 5 phút Q\&A  
**Trọng tâm chấm điểm của Giảng viên:**

1. **Phân tích bài toán sắc bén (Problem Analysis):** Nhu cầu người dùng là gì? Họ đang dùng công cụ gì? Vấn đề của các công cụ đó là gì? Ràng buộc của người dùng là gì?  
2. **Phân rã bài toán (Decomposition):** Áp dụng Tư duy tính toán để chia nhỏ vấn đề phức tạp thành các phần giải quyết được bằng thuật toán xác định (Deterministic) và AI.  
3. **Động lực & Tính hợp lý của Giải pháp / Proof of Concept (PoC):** Giải pháp giải quyết trực tiếp các vấn đề đã nêu như thế nào? Minh chứng bước đầu (PoC) cho thấy ý tưởng khả thi.

---

## 1\. CHIẾN LƯỢC PHÂN BỔ THỜI GIAN (15 PHÚT \= 12 SLIDES)

> \[\!WARNING\] **Sai lầm phổ biến cần tránh ở Báo cáo 1:**  
> Đừng dành quá nhiều thời gian nói về công nghệ (Next.js, FastAPI, Docker, Database bảng gì...). Giảng viên muốn nghe **Tư duy phân tích vấn đề (Problem Analysis)**, **Cách chia nhỏ bài toán (Decomposition)** và **Tại sao PoC của nhóm lại giải quyết được điểm yếu của các công cụ hiện tại**.

| Phần | Nội dung chính | Thời lượng | Số Slide | Người trình bày gợi ý |
| :---- | :---- | :---: | :---: | :---- |
| **Phần 1** | **Bối cảnh, Nhu cầu & Ràng buộc của Người dùng** | 3 phút | 2 slides | Thành viên 1 |
| **Phần 2** | **Công cụ hiện tại & Khoảng trống (Pain Points)** | 3 phút | 2 slides | Thành viên 2 |
| **Phần 3** | **Phân rã bài toán theo Tư duy Tính toán (Decomposition)** | 4 phút | 3 slides | Thành viên 3 (Team Lead) |
| **Phần 4** | **Giải pháp đề xuất & Trình diễn Proof of Concept (PoC)** | 4 phút | 4 slides | Thành viên 4 |
| **Phần 5** | **Cách đo lường thành công & Lộ trình thực hiện** | 1 phút | 1 slide | Thành viên 5 |

---

## 2\. NỘI DUNG CHI TIẾT TỪNG PHẦN & TỪNG SLIDE

### PHẦN 1: PHÂN TÍCH NGƯỜI DÙNG – NHU CẦU & RÀNG BUỘC (3 Phút)

*Mục tiêu: Trả lời câu hỏi "What need users have?" và "What constraints users have?"*

#### Slide 1: Trang bìa & Câu hỏi đặt vấn đề (30 giây)

- **Tên đề tài:** AI IELTS Writing Coach – Hệ thống rèn luyện IELTS Writing có kiểm chứng bằng chứng và lộ trình thích ứng.  
- **Hook mở đầu:** Trong 4 kỹ năng IELTS, **Writing luôn là kỹ năng có điểm trung bình thấp nhất** đối với thí sinh Việt Nam (đa số kẹt ở mức 5.5 – 6.0). Tại sao người học viết hàng chục bài luận nhưng điểm vẫn dậm chân tại chỗ?

#### Slide 2: Chân dung Người dùng, Nhu cầu cốt lõi & Ràng buộc thực tế (2 phút 30 giây)

- **Đối tượng mục tiêu (Target User):** Người tự học IELTS (sinh viên, người mới đi làm) ở trình độ 5.0–6.0, mục tiêu đạt 6.5–7.0+ cho IELTS Writing Task 2\.  
- **Nhu cầu thực sự của người học (User Needs):**  
  1. *Không chỉ cần một con số dự đoán:* Con số "Band 6.0" không giúp họ viết tốt hơn vào ngày mai. Họ cần biết **câu nào, đoạn nào** đang kéo điểm xuống và **vì sao** theo đúng chuẩn giám khảo (Rubric).  
  2. *Cần hành động cụ thể ngay lập tức:* Sau khi biết mình yếu ở cách phát triển luận điểm hay dùng từ nối, họ cần bài tập nhỏ (micro-practice) để sửa ngay lỗi đó.  
  3. *Cần môi trường rèn luyện sát thực tế:* Cần áp lực 40 phút và theo dõi được lỗi sai nào đang lặp đi lặp lại qua nhiều bài viết.  
- **4 Ràng buộc lớn của người học (User Constraints):**  
  1. **Ràng buộc Tài chính (Cost):** Phí chấm chữa chi tiết 1 bài Writing bởi giáo viên/cựu giám khảo dao động từ **150.000đ – 300.000đ/bài** $\rightarrow$ Sinh viên không đủ khả năng tài chính để luyện 3–4 bài/tuần.  
  2. **Ràng buộc Thời gian phản hồi (Turnaround Latency):** Gửi bài cho giáo viên thường phải chờ **2 – 5 ngày** mới nhận lại bài sửa. Khi nhận được thì người học đã quên mất mạch tư duy lúc viết.  
  3. **Ràng buộc Nhận thức (Cognitive Overload):** Nhận một bài chữa chi chít mực đỏ từ ngữ pháp đến ý tưởng khiến người học bị ngợp, không biết nên ưu tiên sửa lỗi nào trước để tăng band nhanh nhất.  
  4. **Ràng buộc Tự giác (Environment):** Khi tự viết trên Word/Google Docs, người học hay tra từ điển, dùng công cụ tự động sửa lỗi hoặc viết quá giờ mà không nhận ra.

---

### PHẦN 2: CÔNG CỤ HIỆN TẠI & VẤN ĐỀ CỦA CHÚNG (3 Phút)

*Mục tiêu: Trả lời câu hỏi "What tools are they currently using?" và "What are the problems in those tools?"*

#### Slide 3: Người học đang dùng công cụ gì và tại sao chúng thất bại? (2 phút)

Trình bày dưới dạng **Bảng so sánh 4 nhóm công cụ hiện hành**:

| Công cụ hiện tại | Mục đích sử dụng | Vấn đề cốt lõi (Problems / Limitations) |
| :---- | :---- | :---- |
| **1\. Word / Google Docs \+ Grammarly / QuillBot** | Soạn thảo và bắt lỗi ngữ pháp, paraphrase câu. | \- **Chỉ chữa ngọn (Surface-level):** Chỉ bắt được lỗi chính tả/ngữ pháp câu, hoàn toàn **mù trước tiêu chí Task Response (TR)** (lạc đề, luận điểm yếu) và **Coherence (CC)** (mạch logic đoạn).<br>\- **Phản tác dụng khi thi:** Tạo thói quen ỷ lại vào gợi ý tự động, vào phòng thi thật không có công cụ sẽ bị khớp. |
| **2\. ChatGPT / Claude / Gemini (Raw Chatbots)** | Copy đề và bài viết vào hỏi *"Chấm điểm IELTS giúp tôi"*. | \- **Ảo giác & Thiếu nhất quán (Hallucination & Variance):** Cùng 1 bài hỏi 2 lần cho 2 mức band khác nhau; hay bịa ra lỗi hoặc trích dẫn câu không hề tồn tại trong bài.<br>\- **Viết hộ thay vì dạy (Over-rewriting):** Thường tự viết lại một bài mẫu Band 8.0 hoàn toàn mới thay vì hướng dẫn người học sửa trên chính ý tưởng của họ.<br>\- **Mất trí nhớ dài hạn (Stateless):** Không theo dõi được lỗi lặp lại qua 5–10 bài viết để tạo lộ trình học. |
| **3\. Các Web chấm IELTS tự động (Write & Improve, v.v.)** | Luyện đề và lấy điểm dự đoán nhanh. | \- **Phản hồi đóng khung (Generic Feedback):** Nhận xét chung chung kiểu *"Hãy dùng thêm từ vựng học thuật"*, không gắn rõ câu văn bằng chứng với Band Descriptors.<br>\- **Đứt gãy sau khi chấm (Dead-end Assessment):** Chấm điểm xong là kết thúc phiên, không có bài luyện tập thực hành (Practice) nối tiếp để khắc phục ngay điểm yếu vừa phát hiện. |
| **4\. Giáo viên / Trung tâm** | Chấm bài chuyên sâu. | \- Đắt đỏ, phản hồi chậm (vài ngày), khó duy trì tần suất luyện tập dày đặc. |

#### Slide 4: Khoảng trống cốt lõi trên thị trường (The Core Gap) (1 phút)

- Tóm lại bằng 1 sơ đồ trực quan: Các công cụ hiện tại hoặc là **Nhanh & Rẻ nhưng Phản hồi hời hợt/Ảo giác (ChatGPT, Web chấm điểm)**, hoặc là **Chuyên sâu nhưng Chậm & Đắt (Giáo viên)**, và hầu hết đều **thiếu bước chuyển hóa từ "Chấm điểm" sang "Bài tập khắc phục có mục tiêu"**.

---

### PHẦN 3: PHÂN RÃ BÀI TOÁN THEO TƯ DUY TÍNH TOÁN – DECOMPOSITION (4 Phút)

*Mục tiêu: Trả lời yêu cầu "Focus on the problems you want to solve (sharply apply decomposition)" – ĐÂY LÀ PHẦN QUAN TRỌNG NHẤT ĐỂ LẤY ĐIỂM MÔN HỌC\!*

#### Slide 5: Phân rã Bài toán lớn thành 4 Bài toán con (Problem Decomposition) (1 phút 30 giây)

Thay vì coi *"Xây dựng trợ lý luyện viết IELTS"* là một khối đen duy nhất ("ném bài vào LLM lấy điểm"), nhóm phân rã bài toán thành **4 Sub-problems** theo vòng lặp học tập:

```mermaid
flowchart LR
    P0["Bài toán gốc:\nLàm sao giúp người tự học\ncải thiện band Writing\nđáng tin cậy & chi phí thấp?"]
    
    P1["Sub-problem 1:\nMô phỏng & Thu thập\n(Controlled Capture)\nLàm sao tạo môi trường thi\nthật 40p, chống mất bài?"]
    P2["Sub-problem 2:\nPhân tích & Chấm điểm\n(Rubric Scoring)\nLàm sao đánh giá độc lập\n4 tiêu chí bám sát chuẩn?"]
    P3["Sub-problem 3:\nKiểm chứng & Chống bịa đặt\n(Evidence Grounding)\nLàm sao đảm bảo mọi lời chê\nđều có bằng chứng thật?"]
    P4["Sub-problem 4:\nChuyển hóa thành Bài tập\n(Adaptive Routing)\nLàm sao chọn đúng bài tập\nưu tiên kỹ năng yếu nhất?"]

    P0 --> P1
    P0 --> P2
    P0 --> P3
    P0 --> P4
```

&nbsp;

#### Slide 6: Phân tách trách nhiệm: Deterministic Logic vs. AI Capability (1 phút 30 giây)

*Nhấn mạnh triết lý của môn học: "AI chỉ là một thành phần tính toán, không phải toàn bộ kiến trúc. Cái gì cần chính xác tuyệt đối thì dùng thuật toán xác định, cái gì cần hiểu ngôn ngữ thì dùng AI."*

| Bài toán con | Thành phần Tính toán Xác định (Deterministic Logic / Rules) | Thành phần Trí tuệ Nhân tạo (AI / LLM \+ RAG) |
| :---- | :---- | :---- |
| **1\. Đầu vào & Thống kê cơ bản** | \- Kiểm soát đồng hồ 40p, tự động lưu nháp.<br>\- Bộ đếm từ, tách đoạn, kiểm tra bố cục (Mở/Thân/Kết).<br>\- Chặn bài quá ngắn (\<50 từ), sai ngôn ngữ, hoặc chứa mã độc/Prompt Injection. | *(Không cần AI – tiết kiệm chi phí & phản hồi tức thì 0ms)* |
| **2\. Đánh giá chuyên môn theo Rubric** | \- Lọc Metadata để chọn đúng tài liệu Rubric của Task 2 và dạng câu hỏi (Opinion, Discussion...). | \- **RAG:** Truy xuất mô tả Band Descriptors chuẩn và các ví dụ bài viết đã kiểm duyệt.<br>\- **LLM:** Phân tích ngữ nghĩa lập luận (TR), mạch lạc (CC), từ vựng (LR), ngữ pháp (GRA) theo JSON Schema cố định. |
| **3\. Kiểm chứng bằng chứng (Verification)** | \- **Thuật toán Substring / Fuzzy Span Matching:** Quét bài viết gốc để kiểm tra câu trích dẫn (`evidence`) của AI có tồn tại thật 100% không. Nếu AI bịa câu $\rightarrow$ Bác bỏ hoặc yêu cầu tạo lại.<br>\- Kiểm tra điểm số hợp lệ (bước nhảy 0.5 band). | *(Không dùng AI kiểm tra AI – dùng code xác định để khóa chặt đầu ra)* |
| **4\. Lộ trình Bài tập thích ứng** | \- **Heuristic Priority Formula:** Tính điểm ưu tiên kỹ năng dựa trên tần suất lỗi lặp lại trong lịch sử học tập để chọn 2–4 bài tập từ ngân hàng có sẵn. | \- Cá nhân hóa lời giải thích hoặc gợi ý sửa câu dựa trên ngữ cảnh bài viết của học viên. |

#### Slide 7: Giới hạn phạm vi rõ ràng (Problem Boundary & Non-Goals) (1 phút)

- **Trong phạm vi (MVP Scope):** Tập trung sâu vào **IELTS Writing Task 2** (vì chiếm 2/3 trọng số điểm Writing và có cơ sở nghiên cứu từ paper *arXiv:2603.06424*).  
- **Ngoài phạm vi (Explicit Non-Goals):** Không cam kết thay thế điểm thi thật của BC/IDP; không viết hộ bài luận hoàn chỉnh cho học sinh; chưa mở rộng sang Task 1 hay Speaking/Listening trong giai đoạn MVP.

---

### PHẦN 4: GIẢI PHÁP ĐỀ XUẤT & PROOF OF CONCEPT (PoC) (4 Phút)

*Mục tiêu: Trả lời yêu cầu "Concisely motivate your proposed proof-of-concept based on the identified problems" và "How you creatively and reasonably aim to address identified problems".*

#### Slide 8: Từ Vấn đề đến Thiết kế Giải pháp Sáng tạo (1 phút)

Ánh xạ trực tiếp từng vấn đề của công cụ cũ sang thiết kế của nhóm:

1. **Giải quyết "Nhận xét chung chung, không biết sửa đâu":** Thiết kế cấu trúc Feedback 5 thành phần bắt buộc cho mỗi lỗi: *(1) Nhận định lỗi $\rightarrow$ (2) Trích dẫn câu gốc trong bài $\rightarrow$ (3) Giải thích theo Rubric IELTS $\rightarrow$ (4) Hướng dẫn sửa cụ thể $\rightarrow$ (5) Nút bấm dẫn thẳng tới Bài tập thực hành kỹ năng đó*.  
2. **Giải quyết "AI chấm ảo, thiếu căn cứ":** Áp dụng kiến trúc RAG kết hợp Prompt phân tách từng tiêu chí (dựa trên nghiên cứu so sánh LLM Automated Essay Scoring \- *arXiv:2603.06424*) kèm tầng kiểm duyệt bằng chứng bằng code.  
3. **Giải quyết "Chấm xong rồi bỏ đấy":** Xây dựng **Taxonomy Kỹ năng 2 tầng** (4 tiêu chí lớn $\rightarrow$ 18 kỹ năng con như *Topic Sentence, Supporting Explanation, Hedging, Cohesion Device...*). Mỗi lỗi AI tìm ra đều được gắn thẻ (`skill_id`) để nối trực tiếp với kho bài tập nhỏ (Micro-practice).

#### Slide 9: Kiến trúc Luồng xử lý của Proof of Concept (1 phút)

Trình bày sơ đồ Pipeline từ lúc nộp bài đến lúc ra bài tập: `Bài viết của User` $\rightarrow$ `[Bước 1: Deterministic Pre-check (Độ dài, Bố cục, Chống Injection)]` $\rightarrow$ `[Bước 2: RAG lấy Band Descriptors + Mẫu chuẩn]` $\rightarrow$ `[Bước 3: LLM chấm độc lập 4 tiêu chí ra JSON]` $\rightarrow$ `[Bước 4: Code kiểm tra trích dẫn Evidence có thật trong bài]` $\rightarrow$ `[Bước 5: Thuật toán chọn 2-3 bài tập Micro-practice theo lỗi nặng nhất]` $\rightarrow$ `Hiển thị UI`.

#### Slide 10 & 11: TRÌNH DIỄN PROOF OF CONCEPT (PoC Demo) (2 phút)

*(Đây là phần thuyết phục hội đồng mạnh nhất – Nhóm chỉ cần chuẩn bị 1 kịch bản chạy thử trên 1 bài Essay mẫu thật)*:

- **Slide 10 – So sánh thực tế (ChatGPT thường vs. PoC Pipeline của nhóm):**  
  - Đưa lên màn hình 1 đoạn văn thật của học sinh viết ở mức Band 6.0 (ví dụ: có luận điểm *"Technology saves time"* nhưng không giải thích cho ai và như thế nào).  
  - **Bên trái (ChatGPT thường):** Nhận xét chung chung *"Bạn cần phát triển ý sâu hơn và dùng từ vựng cao cấp hơn"*, sau đó viết lại một đoạn văn mới hoàn toàn xa lạ.  
  - **Bên phải (PoC của nhóm):** Trả về đúng JSON có cấu trúc:  
    - `criterion`: `"Task Response"`, `estimated_band`: `6.0`  
    - `evidence`: `"Technology saves time and makes life easier."` *(Đã được hàm Python kiểm tra khớp 100% tại câu số 4 đoạn 2\)*.  
    - `issue`: \`"Luận điểm đưa ra nhưng thiếu bước giải thích cơ chế và ví dụ cụ thể (theo Band 6.0 TR descriptor)."\*  
    - `action`: `"Hãy trả lời câu hỏi: Tiết kiệm thời gian cho nhóm đối tượng nào và trong hoạt động cụ thể nào?"`  
    - `practice_skill_id`: `"tr_develop_supporting_ideas"` $\rightarrow$ Gợi ý ngay bài tập nhỏ 5 phút: *"Thực hành mở rộng câu chủ đề theo công thức Claim $\rightarrow$ Explanation $\rightarrow$ Example"*.  
- **Slide 11 – Giao diện Prototype / Luồng màn hình PoC:**  
  - Chụp 2–3 màn hình giao diện (hoặc Figma/Web prototype):  
    1. Màn hình viết bài tối giản có đồng hồ đếm ngược 40 phút và trạng thái `Đã tự động lưu`.  
    2. Màn hình báo cáo: Khi bấm vào lỗi ở cột bên phải, câu văn tương ứng ở bài viết bên trái **tự động sáng màu vàng (highlight)**, kèm thẻ bài tập gợi ý ngay bên dưới.

---

### PHẦN 5: TIÊU CHÍ ĐÁNH GIÁ & KẾ HOẠCH TIẾP THEO (1 Phút)

#### Slide 12: Làm sao chứng minh giải pháp hiệu quả? (Evaluation & Roadmap) (1 phút)

- **Các chỉ số đo lường chất lượng (Metrics):**  
  1. **Độ tin cậy của trích dẫn (Evidence Validity Rate):** Mục tiêu 100% nhận xét hiển thị cho người dùng có trích dẫn tồn tại thật trong bài viết.  
  2. **Độ sát với người chấm (Scoring Agreement):** Đo sai số trung bình (MAE) và độ đồng thuận (QWK) trên bộ Benchmark 30 bài viết đã được chấm chuẩn.  
  3. **Tính hữu ích của phản hồi (Actionability):** Tỷ lệ nhận xét dẫn tới đúng bài tập kỹ năng tương ứng.  
- **Kế hoạch 10 tuần & Phân công nhóm 5 người:** Nêu ngắn gọn 3 Mini-team (FE/UX, Backend & Deterministic Engine, AI/RAG & Evaluation) đang triển khai theo đúng lộ trình.

---

## 3\. DỰ ĐOÁN CÂU HỎI PHẢN BIỆN (5 PHÚT Q\&A) & CÁCH TRẢ LỜI

Giảng viên môn Tư duy tính toán thường sẽ hỏi xoáy vào lý do thiết kế. Dưới đây là 4 câu hỏi rất dễ gặp và cách trả lời ghi điểm:

1. **Câu hỏi 1: *"Tại sao người dùng không mở thẳng ChatGPT rồi copy một cái Prompt thật dài vào mà phải dùng hệ thống của nhóm?"***

   - **Trả lời:** Có 4 lý do người học không thể tự làm hiệu quả bằng ChatGPT rời rạc:  
     - *Thứ nhất (Môi trường):* ChatGPT không có môi trường phòng thi đếm ngược 40 phút, đếm từ và khóa công cụ hỗ trợ.  
     - *Thứ hai (Kiểm chứng chống ảo giác):* ChatGPT thường xuyên trích dẫn sai câu hoặc bịa lỗi; hệ thống của nhóm có tầng **Deterministic Evidence Validator** bằng code kiểm tra câu trích dẫn có thật trong bài mới cho hiển thị, và dùng RAG nạp đúng chuẩn Band Descriptors.  
     - *Thứ ba (Hành động tiếp theo):* ChatGPT chấm xong là hết; hệ thống của nhóm tự động ánh xạ lỗi vào ngân hàng bài tập nhỏ (Micro-practice) để người học rèn ngay kỹ năng yếu.  
     - *Thứ tư (Tính liên tục):* Hệ thống lưu trạng thái kỹ năng qua nhiều bài để ưu tiên sửa lỗi lặp đi lặp lại – điều mà các đoạn chat rời rạc không làm được.  
2. \*\*Câu hỏi 2: *"Trong hệ thống của nhóm, phần nào là thuật toán/logic xác định (Deterministic), phần nào là AI? Tại sao lại chia như vậy?"AI (LLM \+ RAG)* chỉ được gọi ở khâu duy nhất mà thuật toán thường không làm&nbsp;  
   - **Trả lời:** Nhóm tuân thủ nguyên tắc: **Không gửi mọi thứ cho LLM**.  
     - Các tác vụ đòi hỏi độ chính xác tuyệt đối, chi phí bằng 0 và tốc độ tức thì được xử lý bằng **Deterministic Logic**: Kiểm tra điều kiện đầu vào (độ dài, ngôn ngữ, chống prompt injection), thống kê cấu trúc đoạn/câu, hàm so khớp chuỗi kiểm chứng `evidence span` trong bài gốc, và công thức tính trọng số ưu tiên chọn bài tập từ lịch sử lỗi.  
3. tốt: Đọc hiểu ngữ nghĩa luận điểm, đánh giá tính mạch lạc và sinh lời khuyên sửa bài theo ngữ cảnh.  
4. **Câu hỏi 3: *"Làm sao nhóm biết AI chấm Band 6.0 hay 6.5 là đáng tin cậy khi nhóm không phải là giám khảo IELTS?"***

   - **Trả lời:**  
     - *Về mặt sản phẩm:* Hệ thống định vị rõ là **công cụ đánh giá hình thành phục vụ luyện tập (Formative Assessment Coach)**, không phải kỳ thi cấp chứng chỉ. Giá trị lớn nhất nằm ở việc chỉ ra đúng lỗi kèm bằng chứng và bài tập sửa, chứ không phải cam kết con số điểm thi thật.  
     - *Về mặt kỹ thuật:* Nhóm sử dụng bộ dữ liệu Benchmark các bài viết đã có điểm chấm chuẩn từ giáo viên/chuyên gia và thực hiện **Ablation Study** (so sánh giữa Prompt cơ bản $\rightarrow$ Prompt có Rubric Schema $\rightarrow$ RAG có bài mẫu đối chiếu) để chọn cấu hình có sai số MAE thấp nhất.  
5. **Câu hỏi 4: *"Nếu khi người dùng bấm nộp bài mà API của LLM bị quá tải (timeout) hoặc trả về định dạng sai thì sao?"***

   - **Trả lời:** Nhóm thiết kế luồng chấm bất đồng bộ qua hàng đợi (Queue/Worker) và có cơ chế Fallback 3 lớp:  
     - Bài viết của người học luôn được khóa và lưu an toàn vào Database trước khi gọi AI (đảm bảo không bao giờ mất bài).  
     - Nếu LLM trả về JSON sai cấu trúc hoặc trích dẫn sai câu, bộ Validator sẽ tự động yêu cầu retry.  
     - Nếu API sập hoàn toàn, hệ thống vẫn trả về ngay các chỉ số phân tích xác định (số từ, bố cục đoạn, độ đa dạng từ vựng) và thông báo bài đang chờ chấm lại ngầm, người dùng không bị treo màn hình.