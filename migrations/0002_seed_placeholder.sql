-- Initial placeholder seed (idempotent: safe to re-run)

INSERT OR IGNORE INTO site_settings (id, data) VALUES (1, '{"siteName":"Kuss''s Archive","siteDescription":"A personal magazine shelf, collected slowly.","coverBrandLabel":"KUSS''S ARCHIVE","heroTitle":["Kuss’s","Archive"],"heroTagline":["A personal magazine shelf,","collected slowly."],"nav":{"all":"All","index":"Index","about":"About"},"theme":{"wallColor":"#EAE1D3","wallDeepColor":"#DED3C2","backgroundImageUrl":"","backgroundImageOpacity":0.35,"grainOpacity":0.35,"lightSpotOpacity":0.75,"shelfColor":"#2140A8","shelfTopColor":"#3958C6","shelfDarkColor":"#182F84","accentColor":"#2140A8","inkColor":"#1E1C1A","mutedColor":"#8C8274","paperColor":"#F7F1E4","showDecorLeaf":true,"decorLeafImageUrl":""},"ui":{"scrollToIndexHint":"Scroll to Index","scrollToAboutHint":"Scroll to About","scrollToAllHint":"Scroll to Shelf","indexTitle":"Index","indexSubtitle":"全站文章索引 · 按发布时间由新到旧排列","indexSidebarHeading":"SECTIONS","indexAllLabel":"All","searchPlaceholder":"搜索标题或摘要…","emptyPostsText":"没有找到匹配的文章。","magazineArticlesLabel":"ARTICLES","magazineSinceLabel":"SINCE","magazineUpdatedLabel":"UPDATED","magazineFlipHint":"CLICK TO FLIP · MOVE TO TILT","magazineBackTocTitle":"TABLE OF CONTENTS","magazineBackToShelfLabel":"Back to Shelf","readerBackLabel":"返回","shelfDragHint":"左右拖动或触控板滑动浏览书架"},"about":{"eyebrow":"ABOUT · PERSONAL ARCHIVE","heading":"Kuss","role":"个人杂志档案馆主理人（占位文案，可在后台修改）","avatarUrl":"","avatarMonogram":"K","bioParagraphs":["这里是 Kuss’s Archive 的关于页面。所有文字、头像、背景图与社交链接均可在后续的管理后台中自由编辑，无需改动代码。","这个站点把不同主题的写作整理成一本本独立的杂志——金融观察、AI 工具笔记、个人日记与长期研究，像实体书架一样慢慢收藏。"],"notesTitle":"COLOPHON","notesBody":"本页当前为阶段 A 结构展示占位内容。接入后台后可在此维护站点说明、更新日志或版权信息。","socialsTitle":"ELSEWHERE","socials":[{"label":"GitHub","handle":"@kuss","url":"https://github.com"},{"label":"X / Twitter","handle":"@kuss_archive","url":"https://x.com"},{"label":"RSS","handle":"即将开放","url":"#rss"}],"contactTitle":"CONTACT","contactEmail":"hello@example.com","contactNote":"欢迎就文章内容或想法来信交流（邮箱可在后台替换为真实地址）。","footerNote":"© Kuss''s Archive · All fields editable in Admin"}}');

INSERT OR IGNORE INTO sections (id, slug, title, subtitle, description, vol, sort_order, since, art, cover_image_url, paper, ink, accent, accent2, status) VALUES ('sec-finance', 'finance', 'Finance', '金融与投资观点', '关于金融市场、投资与宏观经济的观察与思考，以及个人实践记录（示例简介，可在后台修改）。', 1, 1, '2024', 'mountain', NULL, '#1F3B73', '#F3ECE1', '#F3ECE1', '#9DB4D9', 'published');
INSERT OR IGNORE INTO sections (id, slug, title, subtitle, description, vol, sort_order, since, art, cover_image_url, paper, ink, accent, accent2, status) VALUES ('sec-ai-tips', 'ai-tips', 'AI Tips', '人工智能使用技巧', '提示词、工作流与工具评测——把 AI 真正用进日常工作与研究的小技巧（示例简介）。', 2, 2, '2025', 'orbit', NULL, '#EFE6D6', '#1C1B19', '#2140A8', '#1C1B19', 'published');
INSERT OR IGNORE INTO sections (id, slug, title, subtitle, description, vol, sort_order, since, art, cover_image_url, paper, ink, accent, accent2, status) VALUES ('sec-diary', 'personal-diary', 'Personal Diary', '个人日记', '生活的切片与慢下来的记录，留给日后翻看（示例简介）。', 3, 3, '2023', 'sun', NULL, '#C8572E', '#F3ECE1', '#F3ECE1', '#1C1B19', 'published');
INSERT OR IGNORE INTO sections (id, slug, title, subtitle, description, vol, sort_order, since, art, cover_image_url, paper, ink, accent, accent2, status) VALUES ('sec-research', 'research', 'Research', '研究与思考', '长期问题的研究笔记、读书札记与尚未完全成形的想法（示例简介）。', 4, 4, '2024', 'leaf', NULL, '#E7DFCC', '#1C1B19', '#3F5A3A', '#2140A8', 'published');

INSERT OR IGNORE INTO posts (id, slug, section_id, title, kicker, date, excerpt, cover_image_url, preview_page_1, preview_page_2, body_markdown, status) VALUES ('p-1', 'rate-turning-point', 'sec-finance', '利率拐点之后', '观点', '2026-12-05', '当央行周期转向，资产定价的锚点会如何移动？把过去三轮周期放在一起对照观察。', NULL, '第一页摘录：历史上每一次利率见顶后的前六个季度，债券久期与现金流折现率的变化往往领先于盈利预期修复。', '第二页摘录：真正需要防范的不是降息本身，而是市场对降息路径的过度前置定价。', '当央行周期转向，资产定价的锚点会如何移动？这是一篇**占位示例文章**，接入后台后可替换为真实内容。

## 观察框架

把过去三轮周期放在一起对照，可以看到利率、信用利差与盈利预期三者并不同步。

> 周期不是预测工具，而是校准仓位与耐心的坐标系。

## 关键记录

- 利率拐点初期波动往往放大
- 现金流质量比叙事更能穿越周期
- 保留流动性即保留选择权', 'published');
INSERT OR IGNORE INTO posts (id, slug, section_id, title, kicker, date, excerpt, cover_image_url, preview_page_1, preview_page_2, body_markdown, status) VALUES ('p-2', 'us-stocks-next', 'sec-finance', '美股的下一步？', '市场', '2026-11-28', '估值、盈利与流动性三条线索，哪一条会先给出下阶段的方向信号。', NULL, '第一页摘录：拆分回报来源，过去两年的核心贡献来自头部科技企业的资本开支与利润率扩张。', '第二页摘录：如果广度无法扩散，指数层面的脆弱性会集中在财报季窗口。', '估值、盈利与流动性三条线索，哪一条会先给出方向信号？（占位示例正文）

## 三条线索

1. 估值分位与无风险利率的相对位置
2. 盈利增速是否从头部向中游扩散
3. 流动性边际变化', 'published');
INSERT OR IGNORE INTO posts (id, slug, section_id, title, kicker, date, excerpt, cover_image_url, preview_page_1, preview_page_2, body_markdown, status) VALUES ('p-3', 'my-investment-principles', 'sec-finance', '我的投资原则（2026 更新）', '原则', '2026-11-20', '每年重写一次的原则清单：哪些留下了，哪些被现实修正了。', NULL, '第一页摘录：原则的意义在于市场喧嚣时替自己做减法，而不是事后解释。', '第二页摘录：单笔仓位上限与止损纪律，比寻找十倍股更能决定长期复利。', '每年重写一次的原则清单：哪些留下了，哪些被现实修正了。（占位示例正文）

> 慢慢来，比较快。', 'published');
INSERT OR IGNORE INTO posts (id, slug, section_id, title, kicker, date, excerpt, cover_image_url, preview_page_1, preview_page_2, body_markdown, status) VALUES ('p-4', 'cycles-and-opportunity', 'sec-finance', '从周期看机会', '笔记', '2026-11-12', '周期不是用来精准择时的水晶球，而是让自己不慌张的坐标系。', NULL, '第一页摘录：情绪钟摆的极端位置通常伴随叙事高度一致。', '第二页摘录：逆向思考的前提是对基本面底线的独立核算。', '周期不是预测工具，而是一种让自己不慌的坐标系。（占位示例正文）', 'published');
INSERT OR IGNORE INTO posts (id, slug, section_id, title, kicker, date, excerpt, cover_image_url, preview_page_1, preview_page_2, body_markdown, status) VALUES ('p-5', 'asset-allocation-notes', 'sec-finance', '读书笔记：《资产配置》', '书评', '2026-11-06', '一本老书里仍然有效的三个观点，以及一个我在当下不同意的地方。', NULL, '第一页摘录：相关性在危机时刻趋近于 1，真正的分散需要跨越风险因子。', '第二页摘录：再平衡本质上是纪律化的低买高卖机制。', '一本老书里仍然有效的三个观点，以及一个我不同意的地方。（占位示例正文）', 'published');
INSERT OR IGNORE INTO posts (id, slug, section_id, title, kicker, date, excerpt, cover_image_url, preview_page_1, preview_page_2, body_markdown, status) VALUES ('p-6', 'risk-return-patience', 'sec-finance', '风险、回报与耐心', '随笔', '2026-10-30', '回报来自承担可理解的风险，而承担风险需要时间和耐心。', NULL, '第一页摘录：波动不等于永久性本金损失，但杠杆会让两者划上等号。', '第二页摘录：把时间维度拉长到五年，许多短期噪音会自动消失。', '回报来自承担风险，而承担风险需要的是时间和耐心。（占位示例正文）', 'published');
INSERT OR IGNORE INTO posts (id, slug, section_id, title, kicker, date, excerpt, cover_image_url, preview_page_1, preview_page_2, body_markdown, status) VALUES ('p-7', 'prompt-as-spec', 'sec-ai-tips', '把提示词当成需求文档来写', '技巧', '2026-12-01', '与其追求魔法咒语，不如像写需求文档一样写清楚目标、边界和验收标准。', NULL, '第一页摘录：先交代上下文与禁止事项，再给结构化输出示例，稳定性提升最明显。', '第二页摘录：把复杂任务拆成「分析 → 确认 → 执行」三步，避免一次跑偏。', '与其追求魔法咒语，不如像写需求一样写清楚目标、约束和验收标准。（占位示例正文）

## 三要素

- 明确输入与输出格式
- 写清楚不希望出现的内容
- 分阶段检查结果', 'published');
INSERT OR IGNORE INTO posts (id, slug, section_id, title, kicker, date, excerpt, cover_image_url, preview_page_1, preview_page_2, body_markdown, status) VALUES ('p-8', 'agent-workflow', 'sec-ai-tips', '我的 AI Agent 日常工作流', '工作流', '2026-11-18', '从资料整理到代码搭建，哪些环节适合交给 Agent，哪些必须自己把关。', NULL, '第一页摘录：信息检索与样板代码可以充分委托，架构取舍与审美判断必须留在自己手里。', '第二页摘录：给 Agent 清晰的检查清单，比事后返工省一半时间。', '从资料收集到代码实现，哪些环节交给 Agent，哪些必须自己把关。（占位示例正文）', 'published');
INSERT OR IGNORE INTO posts (id, slug, section_id, title, kicker, date, excerpt, cover_image_url, preview_page_1, preview_page_2, body_markdown, status) VALUES ('p-9', 'image-model-notes', 'sec-ai-tips', '图像模型使用笔记', '评测', '2026-10-22', '同一个视觉提示词在不同模型上的表现差异，以及如何稳定控制纸张与光影质感。', NULL, '第一页摘录：明确光线方向、材质肌理与取景比例，比堆砌风格形容词更有效。', '第二页摘录：建立自己的参考图库，能大幅减少抽卡次数。', '同一个提示词在不同模型上的差异，以及如何写出稳定的风格描述。（占位示例正文）', 'published');
INSERT OR IGNORE INTO posts (id, slug, section_id, title, kicker, date, excerpt, cover_image_url, preview_page_1, preview_page_2, body_markdown, status) VALUES ('p-10', 'local-knowledge-base', 'sec-ai-tips', '轻量级个人知识库整理法', '工具', '2026-10-08', '少折腾插件，用统一命名与固定结构让笔记三年后依然能被快速检索。', NULL, '第一页摘录：笔记系统最大的敌人不是工具不够强，而是维护成本太高。', '第二页摘录：先保证好写、好找，再谈自动化与标签体系。', '少折腾插件，用简单清晰的结构维持长期记录习惯。（占位示例正文）', 'published');
INSERT OR IGNORE INTO posts (id, slug, section_id, title, kicker, date, excerpt, cover_image_url, preview_page_1, preview_page_2, body_markdown, status) VALUES ('p-11', 'winter-morning', 'sec-diary', '冬天的早晨', '日记', '2026-12-09', '窗外下了第一场雪，光线落到书桌上，咖啡比平时多煮了一杯。', NULL, '第一页摘录：安静的早晨适合翻旧笔记，把一年里零散的想法串成线。', '第二页摘录：热气散开的时候，决定把个人网站认真搭起来。', '窗外下了第一场雪，咖啡比平时多煮了一杯。（占位示例正文）', 'published');
INSERT OR IGNORE INTO posts (id, slug, section_id, title, kicker, date, excerpt, cover_image_url, preview_page_1, preview_page_2, body_markdown, status) VALUES ('p-12', 'a-walk-by-the-river', 'sec-diary', '沿河散步', '日记', '2026-11-15', '傍晚沿着河岸走了很久，风很凉，反而把一件纠结的小事想明白了。', NULL, '第一页摘录：离开屏幕一小时，大脑会自动把优先级重新排好。', '第二页摘录：晚霞退去后，路灯一盏盏亮起来。', '走了很久，想明白了一件小事。（占位示例正文）', 'published');
INSERT OR IGNORE INTO posts (id, slug, section_id, title, kicker, date, excerpt, cover_image_url, preview_page_1, preview_page_2, body_markdown, status) VALUES ('p-13', 'reading-list-2026', 'sec-research', '2026 年读书清单', '札记', '2026-12-02', '今年读完的书，按对思维方式的影响程度排列，每本附一句简短笔记。', NULL, '第一页摘录：好书值得隔两年重读，每次划线的句子都不一样。', '第二页摘录：跨学科阅读往往在不经意间解开本领域卡住的问题。', '今年读过的书，按影响程度排序，附一句话评价。（占位示例正文）', 'published');
INSERT OR IGNORE INTO posts (id, slug, section_id, title, kicker, date, excerpt, cover_image_url, preview_page_1, preview_page_2, body_markdown, status) VALUES ('p-14', 'on-attention', 'sec-research', '关于注意力的几点思考', '研究', '2026-11-09', '注意力既是稀缺资源，也是可以被日常环境重新塑形的习惯。', NULL, '第一页摘录：信息过载时代，过滤机制的价值高于获取速度。', '第二页摘录：慢媒体与个人档案的意义，是替自己保留一块低噪空间。', '注意力是被分配的，也是被训练的。（占位示例正文）', 'published');
INSERT OR IGNORE INTO posts (id, slug, section_id, title, kicker, date, excerpt, cover_image_url, preview_page_1, preview_page_2, body_markdown, status) VALUES ('p-15', 'designing-calm-software', 'sec-research', '安静软件的设计笔记', '设计', '2026-10-16', '为什么带有实体纸张触感和克制节奏的界面，会让人更愿意停留阅读。', NULL, '第一页摘录：克制不是空洞，而是把视觉重点留给真正承载内容的部分。', '第二页摘录：物理世界的光影、纸张厚度与阻尼感，能建立自然的空间记忆。', '为什么带有实体触感与克制节奏的界面，会让人更愿意停留阅读。（占位示例正文）', 'published');
