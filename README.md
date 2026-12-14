# Kuss's Archive

一个受 Record Shelf 启发的拟物化实体杂志陈列架个人站与论文级多媒体博客，构建于 **React + Vite + Motion + Hono + Cloudflare Workers + D1 + R2 + Cloudflare Access**。

## 核心特性

- **实体杂志书架（All）**：暖奶油墙面、钴蓝 3D 悬浮层板、带书脊厚度与纸张颗粒的杂志封面；点击平滑飞入右侧深棕 3D 展台（支持倾角交互与 3D 翻转封底目录），左侧展示栏目信息与 3 列混合堆叠剪报文章区。
- **全站文章索引（Index）与关于页（About）**：`All ↔ Index ↔ About` 支持导航点击、鼠标滚轮/触控板边界感知纵向模糊切页与路由同步；Index 支持自动同步分类栏、5 列堆叠剪报与搜索/标签筛选。
- **论文级阅读器**：支持 KaTeX 数学公式（行内与自动编号公式块）、学术三线表、脚注与参考文献双向跳转、摘要/定理框、图片图注与点击灯箱放大、R2/B站/YouTube 视频嵌入（支持 HTTP Range 206）、自动目录大纲、阅读数与点赞、永久分享直链 `/post/:slug`。
- **前后台物理隔离与全量可视化编辑（`/admin`）**：
  - 独立打包为 `admin.html`，由 Cloudflare Access + Worker JWKS RS256 双重鉴权保护；
  - 支持可视化拖拽积木编辑器（直接拖入图片/视频/PDF/浏览器链接、上下拖动排布）与 8 套论文/研报多图视频自由拼版模板；
  - 全站所有文字、配色、主界面背景图、装饰叶片、栏目与文章均可在后台实时编辑。

## 本地配置与部署

1. 复制示例配置并填入你自己的 Cloudflare 资源信息（该文件已被 `.gitignore` 忽略，不会被提交）：
   ```bash
   cp cloudflare.local.example.json cloudflare.local.json
   ```
2. 安装依赖并运行本地开发：
   ```bash
   npm install
   npm run dev
   ```
3. 执行 D1 数据库迁移并部署到 Cloudflare Workers：
   ```bash
   npm run db:migrate:remote
   npm run deploy
   ```

## 协作开发说明

本项目支持 **Antigravity** 与 **Codex CLI** 同权协作开发，协作规范与安全红线见 [AGENTS.md](./AGENTS.md)。

## ????

?????????????? [????](../../commits/main/)???????????????????????????????
