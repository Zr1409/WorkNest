-- Cẩm nang biên tập trên Admin. Slug giữ nguyên khi sửa để bảo toàn liên kết và tương tác.
CREATE TABLE guide_articles (
    slug varchar(60) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
    audience varchar(12) NOT NULL,
    cover varchar(1000) NOT NULL,
    published_at datetime(6) DEFAULT NULL,
    updated_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    version int NOT NULL DEFAULT 0,
    INDEX idx_guides_latest (published_at, slug),
    CONSTRAINT chk_guide_audience CHECK (audience IN ('all', 'freelancer', 'client'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE guide_content (
    slug varchar(60) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    lang varchar(4) NOT NULL,
    title varchar(180) NOT NULL,
    summary varchar(500) NOT NULL,
    sections json NOT NULL,
    read_minutes int NOT NULL,
    PRIMARY KEY (slug, lang),
    CONSTRAINT fk_guide_content FOREIGN KEY (slug) REFERENCES guide_articles(slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Ba bài gốc và các bản dịch, nạp một lần cả trên DB đã có tài khoản.
INSERT INTO guide_articles (slug, audience, cover, published_at) VALUES
('gui-ho-so-ung-tuyen', 'freelancer', 'guideApply', NOW(6)),
('mo-ta-du-an', 'client', 'guideScope', NOW(6) - INTERVAL 1 SECOND),
('nghiem-thu-theo-moc', 'all', 'guideFeedback', NOW(6) - INTERVAL 2 SECOND);

INSERT INTO guide_content (slug, lang, title, summary, sections, read_minutes) VALUES
('gui-ho-so-ung-tuyen', 'vi', 'Gửi hồ sơ để bên thuê muốn đọc tiếp', 'Một đơn ứng tuyển tốt cho thấy bạn đã đọc việc và biết sẽ làm thế nào.',
 JSON_ARRAY(
   JSON_OBJECT('heading', 'Nói lại bài toán bằng lời của bạn', 'body', 'Mở đầu bằng một hoặc hai câu về kết quả bên thuê cần. Nếu tin còn thiếu thông tin, hãy nêu điều bạn muốn hỏi thay vì đoán.'),
   JSON_OBJECT('heading', 'Chọn CV và việc đã làm đúng với tin', 'body', 'Chọn CV phù hợp trong các CV bạn đã tải lên. Dẫn một hoặc hai dự án gần nhất với yêu cầu và nói rõ phần bạn trực tiếp làm.'),
   JSON_OBJECT('heading', 'Kết thúc bằng bước tiếp theo', 'body', 'Cho biết khi nào bạn bắt đầu được và khung giờ có thể trao đổi. Đọc lại một lần để bỏ câu chung chung trước khi gửi.')), 1),
('mo-ta-du-an', 'vi', 'Mô tả dự án để nhận đúng hồ sơ', 'Tin càng rõ kết quả, ngân sách và mốc, hai bên càng ít phải hỏi lại.',
 JSON_ARRAY(
   JSON_OBJECT('heading', 'Viết kết quả trước, công cụ sau', 'body', 'Nêu thứ bạn sẽ nhận được khi xong việc, người sẽ dùng nó và phần nào không thuộc phạm vi. Sau đó mới ghi kỹ năng bắt buộc.'),
   JSON_OBJECT('heading', 'Ghi một khoảng ngân sách thật', 'body', 'Khoảng ngân sách giúp người phù hợp tự quyết định có ứng tuyển hay không. Nếu còn thương lượng được, hãy nói rõ điều kiện.'),
   JSON_OBJECT('heading', 'Chia việc thành các mốc', 'body', 'Mỗi mốc có một sản phẩm kiểm tra được và một ngày hẹn. Mốc đầu nên nhỏ để hai bên làm quen cách làm việc.')), 1),
('nghiem-thu-theo-moc', 'vi', 'Nghiệm thu từng mốc không gây căng thẳng', 'Phản hồi tốt chỉ ra điều cần đổi và lý do, không phán xét người làm.',
 JSON_ARRAY(
   JSON_OBJECT('heading', 'So với điều đã thống nhất', 'body', 'Mở lại mô tả của mốc trước khi xem bàn giao. Yêu cầu mới phát sinh nên được tách thành thỏa thuận riêng.'),
   JSON_OBJECT('heading', 'Gom góp ý vào một lần', 'body', 'Ghi từng điểm kèm vị trí và kết quả mong muốn. Đánh dấu điểm nào bắt buộc sửa và điểm nào chỉ là gợi ý.'),
   JSON_OBJECT('heading', 'Xác nhận rồi mới sang mốc sau', 'body', 'Khi mốc đạt yêu cầu, hãy xác nhận trong trang dự án. Nếu chưa đạt, dùng yêu cầu chỉnh sửa kèm ghi chú để cả hai cùng lưu lại được.')), 1),
('gui-ho-so-ung-tuyen', 'en', 'Send an application clients keep reading', 'A good application shows you read the job and know how to do it.',
 JSON_ARRAY(
   JSON_OBJECT('heading', 'Restate the problem in your own words', 'body', 'Open with a sentence or two on the result the client needs. If something is missing, ask instead of guessing.'),
   JSON_OBJECT('heading', 'Match your CV and past work to the job', 'body', 'Pick the most suitable of your uploaded CVs. Point to one or two similar projects and say which part you did yourself.'),
   JSON_OBJECT('heading', 'End with the next step', 'body', 'Say when you can start and when you can talk. Read it once more and cut generic lines before sending.')), 1),
('mo-ta-du-an', 'en', 'Scope a project to get the right applicants', 'The clearer the outcome, budget and milestones, the fewer follow-up questions.',
 JSON_ARRAY(
   JSON_OBJECT('heading', 'Outcome first, tools second', 'body', 'Describe what you will receive, who will use it and what is out of scope. Then list the required skills.'),
   JSON_OBJECT('heading', 'State a real budget range', 'body', 'A range lets the right people decide whether to apply. If it is negotiable, say under which conditions.'),
   JSON_OBJECT('heading', 'Split the work into milestones', 'body', 'Give each milestone something checkable and a date. Keep the first small so both sides learn to work together.')), 1),
('nghiem-thu-theo-moc', 'en', 'Review milestones without friction', 'Good feedback says what to change and why, without judging the person.',
 JSON_ARRAY(
   JSON_OBJECT('heading', 'Compare with what was agreed', 'body', 'Reread the milestone before opening the delivery. Treat new requirements as a separate agreement.'),
   JSON_OBJECT('heading', 'Send feedback in one round', 'body', 'List each point with its location and the expected result. Mark what is required and what is a suggestion.'),
   JSON_OBJECT('heading', 'Approve before moving on', 'body', 'Approve in the project page when it meets the agreement. Otherwise request a revision with a note so both sides have a record.')), 1),
('gui-ho-so-ung-tuyen', 'ja', '依頼者が読み進める応募', '良い応募は、内容を理解し進め方が分かることを示します。',
 JSON_ARRAY(
   JSON_OBJECT('heading', '課題を自分の言葉で言い直す', 'body', '依頼者が求める成果を一、二文で書き始めます。不足情報は推測せずに質問しましょう。'),
   JSON_OBJECT('heading', '求人に合う履歴書と実績を選ぶ', 'body', '登録済みの履歴書から最適なものを選び、近い案件を一、二件と自分の担当範囲を示します。'),
   JSON_OBJECT('heading', '次の一歩で締める', 'body', '開始可能日と相談できる時間を伝え、送信前に一般的すぎる文を削ります。')), 1),
('mo-ta-du-an', 'ja', '適切な応募を集める案件説明', '成果、予算、節目が明確なほど確認の手間が減ります。',
 JSON_ARRAY(
   JSON_OBJECT('heading', '成果が先、道具は後', 'body', '受け取る成果物、利用者、範囲外を書いてから必須スキルを挙げます。'),
   JSON_OBJECT('heading', '実際の予算幅を書く', 'body', '予算幅があれば応募の判断ができます。交渉可能なら条件も明記します。'),
   JSON_OBJECT('heading', '仕事を節目に分ける', 'body', '各節目に確認できる成果と期日を置き、最初は小さくします。')), 1),
('nghiem-thu-theo-moc', 'ja', '揉めない節目ごとの検収', '良い指摘は人を評価せず、直す点と理由を伝えます。',
 JSON_ARRAY(
   JSON_OBJECT('heading', '合意内容と照らす', 'body', '納品を見る前に節目の説明を読み返し、新たな要望は別途合意します。'),
   JSON_OBJECT('heading', '指摘は一度にまとめる', 'body', '各項目に場所と期待する結果を書き、必須と提案を分けます。'),
   JSON_OBJECT('heading', '承認してから次へ', 'body', '基準を満たせば案件ページで承認し、未達ならメモ付きで修正を依頼して記録を残します。')), 1),
('gui-ho-so-ung-tuyen', 'ko', '의뢰인이 끝까지 읽는 지원서', '좋은 지원서는 공고를 이해했고 수행 방법을 안다는 것을 보여줍니다.',
 JSON_ARRAY(
   JSON_OBJECT('heading', '문제를 자신의 말로 정리하세요', 'body', '의뢰인이 원하는 결과를 한두 문장으로 시작하세요. 정보가 부족하면 추측하지 말고 질문하세요.'),
   JSON_OBJECT('heading', '공고에 맞는 이력서와 작업 선택', 'body', '업로드한 이력서 중 가장 적합한 것을 고르고, 비슷한 프로젝트 한두 개와 본인이 맡은 부분을 밝히세요.'),
   JSON_OBJECT('heading', '다음 단계로 마무리', 'body', '시작 가능일과 상담 가능 시간을 알리고, 보내기 전에 뻔한 문장을 지우세요.')), 1),
('mo-ta-du-an', 'ko', '적합한 지원자를 부르는 프로젝트 설명', '결과, 예산, 단계가 명확할수록 추가 질문이 줄어듭니다.',
 JSON_ARRAY(
   JSON_OBJECT('heading', '결과 먼저, 도구는 나중에', 'body', '받게 될 결과물, 사용자, 범위 밖의 내용을 적은 뒤 필수 기술을 쓰세요.'),
   JSON_OBJECT('heading', '실제 예산 범위를 적으세요', 'body', '예산 범위가 있으면 적합한 사람이 지원 여부를 판단할 수 있습니다. 협상 가능하면 조건을 밝히세요.'),
   JSON_OBJECT('heading', '작업을 단계로 나누기', 'body', '각 단계에 확인 가능한 결과물과 날짜를 정하고, 첫 단계는 작게 잡으세요.')), 1),
('nghiem-thu-theo-moc', 'ko', '마찰 없는 단계별 검수', '좋은 피드백은 사람을 평가하지 않고 바꿀 점과 이유를 말합니다.',
 JSON_ARRAY(
   JSON_OBJECT('heading', '합의 내용과 비교', 'body', '납품물을 보기 전에 단계 설명을 다시 읽고, 새 요구사항은 별도로 합의하세요.'),
   JSON_OBJECT('heading', '피드백은 한 번에', 'body', '각 항목에 위치와 기대 결과를 적고 필수 수정과 제안을 구분하세요.'),
   JSON_OBJECT('heading', '승인 후 다음 단계로', 'body', '요구를 충족하면 프로젝트 페이지에서 승인하고, 아니면 메모와 함께 수정을 요청해 기록을 남기세요.')), 1),
('gui-ho-so-ung-tuyen', 'zhcn', '写一份让雇主想读下去的申请', '好的申请表明你读懂了需求，也知道该怎么做。',
 JSON_ARRAY(
   JSON_OBJECT('heading', '用自己的话复述问题', 'body', '开头用一两句话说明雇主需要的结果。信息不全时，请提问而不要猜测。'),
   JSON_OBJECT('heading', '选择与职位匹配的简历和作品', 'body', '从已上传的简历中选最合适的一份，列出一两个相似项目并说明你负责的部分。'),
   JSON_OBJECT('heading', '以下一步结尾', 'body', '说明何时能开始、何时方便沟通，发送前删掉空泛的句子。')), 1),
('mo-ta-du-an', 'zhcn', '写清项目，吸引合适的人选', '成果、预算和里程碑越清楚，来回确认越少。',
 JSON_ARRAY(
   JSON_OBJECT('heading', '先写成果，再写工具', 'body', '先说明交付物、使用者和不包含的内容，再列出必备技能。'),
   JSON_OBJECT('heading', '写出真实的预算范围', 'body', '预算范围能帮助合适的人决定是否申请。可以商议时，请写明条件。'),
   JSON_OBJECT('heading', '把工作拆成里程碑', 'body', '每个里程碑都要有可检查的成果和日期，第一个里程碑宜小。')), 1),
('nghiem-thu-theo-moc', 'zhcn', '顺畅地逐个里程碑验收', '好的反馈指出要改什么和为什么，而不评判个人。',
 JSON_ARRAY(
   JSON_OBJECT('heading', '对照已约定的内容', 'body', '查看交付前先重读里程碑说明，新增需求应另行约定。'),
   JSON_OBJECT('heading', '一次性汇总反馈', 'body', '逐条写明位置和期望结果，并区分必须修改与建议。'),
   JSON_OBJECT('heading', '确认后再进入下一阶段', 'body', '达标时在项目页面确认，否则附上说明请求修改，让双方都有记录。')), 1);
