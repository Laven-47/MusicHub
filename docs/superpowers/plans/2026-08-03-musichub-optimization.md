# MusicHub 全面优化实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 一次性落地全部审查优化项：git 仓库瘦身（重写历史）、Element Plus 按需引入、Cloudflare 代理、代码/文档修复、测试与 lint 工具链。

**Architecture:** Vue 3 + Vite 6 前端，Element Plus 改为按需引入（unplugin-vue-components + unplugin-auto-import），API 请求统一走 `/api`（本地 Vite 代理 / 线上 Cloudflare Functions），最后用 git-filter-repo 重写历史移除构建产物与依赖目录并强推远程。

**Tech Stack:** Vue 3 / Vite 6 / Pinia / Element Plus 2 / Axios / Vitest / ESLint / Prettier / Cloudflare Pages Functions / git-filter-repo。

---

## 关键决策（已与用户确认）

- git 历史：取消跟踪 + `git filter-repo` 重写历史 + 强推远程 `origin/master`（GitHub: Laven-47/MusicHub）。
- 部署：重新加回 Cloudflare Pages Functions 代理（`/api` → itunes.apple.com）+ SPA fallback（`public/_redirects`）。
- 工作区：隔离 worktree `.worktrees/optimize-musichub`、分支 `codex/optimize-musichub`，完成后并入 master。
- 执行方式：executing-plans（inline，不开子代理）；每个代码改动遵循 TDD（先写失败测试）。

## 任务清单

- [x] **阶段 1：工具链与构建配置**
  - package.json：vite/@vitejs/plugin-vue 移入 devDependencies；新增 unplugin-auto-import、unplugin-vue-components、vitest、jsdom、eslint、prettier、eslint-plugin-vue、eslint-config-prettier；engines >=18；新增 test/lint/format 脚本。
  - vite.config.js：ElementPlusResolver 按需引入（dts: false）、/api 代理、vue-vendor manualChunks。
  - 新建 vitest.config.js（jsdom）、eslint.config.js（flat config + prettier）、.prettierrc.json、.prettierignore。
  - src/main.js：移除 ElementPlus 全量注册与全量 CSS。
  - 验证：npm install 后 `npm run build` 通过，主 chunk < 500KB。

- [x] **阶段 2：Cloudflare 代理与部署配置**
  - 新建 functions/api/search.js、functions/api/lookup.js（透传 query、透传 status、失败返回 502、CORS 头）。
  - src/api/music.js baseURL 改为 /api。
  - 新建 public/_redirects：`/* /index.html 200`。

- [x] **阶段 3：工具函数与 store（TDD）**
  - format.js：新增 formatSeconds；upscaleArtwork 正则改为 `/100x100bb/i`。
  - musicStore/userStore 重构为 setup 风格：收藏上限 200、storage 事件跨标签同步（onScopeDispose 清理）。
  - 先写测试观察失败，再实现，最后全绿（37 个测试）。

- [x] **阶段 4：组件与页面修复**
  - MusicPlayer：使用 utils.formatSeconds、play() try/catch。
  - 移除各文件手动 ElMessage import（由 AutoImport 注入，eslint globals 兜底）。
  - Detail：删除歌手 ID 行、loadFailed + 重试、rel="noopener noreferrer"。
  - Recommend：过滤已收藏歌曲。
  - Home/Search/Detail/Recommend catch 增加 console.error。
  - index.html：meta description、theme-color、preconnect。

- [x] **阶段 5：文档**
  - README.md 全文重写：修复截断标识符、更新技术栈/结构/API/部署章节。
  - .gitignore 补充 .worktrees/、coverage/、.eslintcache、*.local。
  - 计划存档到 docs/superpowers/plans/2026-08-03-musichub-optimization.md。

- [ ] **收尾验证**
  - npm test（37 个测试全绿）、npm run lint（0 error）、npm run format:check、npm run build（exit 0、主 chunk < 500KB）。
  - 可选：npm run preview + playwright 冒烟首页/搜索页。

- [ ] **合并与历史重写**
  - 合并 codex/optimize-musichub 到 master，删除分支与 worktree。
  - pip install git-filter-repo；fresh clone；`git filter-repo --invert-paths --path node_modules --path .npm-cache --path .playwright-cli --path dist --path .idea --path-glob '*.log' --force`。
  - 验证 ls-files ~55 个、count-objects 缩至几 MB、fsck 干净。
  - 强推 origin master（--force-with-lease 优先），本地 fetch + reset --hard 同步，清理临时 clone。

## 验证命令

```bash
npm test
npm run lint
npm run format:check
npm run build
git ls-files | Measure-Object
git count-objects -vH
git fsck --full
```

## 假设

- 仓库基本单人使用，强推 master 可接受。
- 新增 devDeps 与 git-filter-repo 需要临时网络权限。
- 收藏上限 200；Element Plus 生成的 dts 不产出。
- 搜索页保持"一次拉 60 条、前端分页"。
