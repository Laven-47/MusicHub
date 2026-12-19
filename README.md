# MusicHub

一个用 Vue 3、Pinia、Vue Router 和 Vite 构建的中文音乐站点，支持 Apple 试听和 Audius、Jamendo 整曲播放。界面使用原生 CSS 和 Lucide 图标。

## 本地运行

需要 Node.js 18.18 或以上版本，建议使用当前的 Node.js LTS。

```sh
npm ci
npm run dev
```

默认访问 `http://127.0.0.1:8080`。端口被占用时可用 `npm run dev -- --port 3000`。Vite 的开发和预览服务器都挂载与线上一致的备用接口。纯静态文件服务器不提供此能力。

| 命令                   | 用途                 |
| ---------------------- | -------------------- |
| `npm test`             | 运行 Vitest 测试     |
| `npm run lint`         | 检查 JS / Vue        |
| `npm run format:check` | 检查格式             |
| `npm run build`        | 构建到 dist          |
| `npm run preview`      | 本地预览已构建的版本 |

## 音源开关

- 打开或刷新首页默认使用 **Apple 试听**。该模式提供歌曲、歌手、专辑查询，以及 Apple 提供的试听片段。
- 切到 **多源整曲** 后，首页、搜索和推荐改用 Audius 与 Jamendo。搜索支持歌名、音乐人和风格。每两首 Audius 歌曲穿插一首 Jamendo 歌曲，某一来源结果不足由另一来源补齐。只使用提供可播放流的曲目，不能保证搜到某首商业录音。不会把同名上传自动当成 Apple 歌曲的完整版。
- 切换时停止旧音频，清空待播队列。搜索页保留当前关键词，从第一页重新查询。播放页、歌曲详情页切换后返回首页。站内跳转保留当前模式，直接访问歌曲链接按歌曲来源加载，例如 `/song/audius:G0wyE`。
- 两个模式的收藏、最近播放和搜索历史独立存储。整曲模式使用带 `:full` 后缀的键，歌曲 ID 带 `audius:` 或 `jamendo:` 前缀。

### 整曲音源配置

| 配置                  | 用途                                                                                                                                                                               |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_AUDIUS_API_KEY` | 可选的浏览器公开 API Key。未设置时通过公开接口请求，受公共额度限制。可在 [Audius 开发者平台](https://api.audius.co/plans) 申请。不要把 Bearer Token 或任何私密凭据写入 VITE 变量。 |
| `JAMENDO_CLIENT_ID`   | 在 [Jamendo 开发者平台](https://devportal.jamendo.com/) 为项目注册应用后取得。由服务端读取。未设置时整曲模式仅展示 Audius，Apple 不受影响。                                        |

本地将配置写入仓库根目录的 `.env.local` 后重启 Vite。该文件不进入版本控制。线上在 Cloudflare Pages 项目设置的 Variables and Secrets 中为 Preview 和 Production 分别添加 `JAMENDO_CLIENT_ID` 并重新部署。访问 `/api/jamendo?limit=2` 确认返回 `configured: true` 和实际歌曲。若返回 `configured: false`，请检查部署对应环境是否已绑定变量。

- Audius 使用浏览器直连。整曲模式优先筛选可公开流播的曲目，排除有播放门槛、隐藏或下架的记录。
- Pages Function 仅代理 Jamendo 曲目元数据。GET `/api/jamendo` 返回热门，`?q=Jazz` 搜索，`?id=1848357` 查详情。列表可传 `limit`（1–200）。浏览器直接播放来源方的音频流，不提供音频下载或离线缓存。
- 在歌曲卡片、详情和播放器中保留音乐人署名和原曲链接。遵守 [Jamendo API 条款](https://devportal.jamendo.com/api_terms_of_use) 和每首歌的授权，免费用途限非商业场景，含广告或分佣需另洽授权。Apple 试听素材受 [Apple 推广内容条款](https://performance-partners.apple.com/search-api) 约束。上线前需核实商店徽章、署名及使用场景。

## 功能

- Apple 首页按歌曲编号批量查找华语经典曲目，支持切换精选歌曲和换一批。专辑和歌手独立加载，失败时可以单独重试。
- 任意页面按 `/` 定位搜索框，回车提交。Apple 的歌曲、歌手、专辑三个标签按需加载，搜索词、标签和分页保存在 URL 中，例如 `/search?q=周杰伦&tab=songs&page=2`。
- 点击播放即可播放或试听，点击封面查看详情，点击底栏歌曲进入播放页。全站共用一个音频实例，可暂停、拖动、调节音量、手动切歌和移除待播歌曲。试听结束后停止。是否可试听及片段长度由 Apple 决定。
- 收藏、最近播放和搜索历史仅保存在当前浏览器中，分别上限 200、30、8 条。保留原有 `musichub:favorites` 和 `musichub:search-history`，新增 `musichub:recent`。禁用存储后可以在本页继续使用，刷新后更改可能丢失。
- 推荐根据收藏和搜索记录选择关键词，合并成功返回的结果，排除重复和已收藏歌曲。推荐规则在 `src/utils/recommendations.js`。

## Apple 请求与回退

1. 浏览器优先直连 `https://itunes.apple.com`。传输错误、跨域拦截、超时、5xx 或数据结构异常时，尝试一次同源 `/api` 接口。直连和备用接口分别处理限流。收到 429 后遵循 Retry-After，缺省冷却 30 秒。
2. 歌曲和专辑先查中国大陆区（CN），合法结果为空再查台湾区（TW），部分名称可能是繁体。歌手只查 CN。详情跟随歌曲的实际曲库，例如 `/song/535824738?region=TW`，未找到时再查另一区。旧收藏和没有地区的详情链接默认从 CN 开始。
3. 同一页面的重复并发请求合并，最多保留 100 个查询结果。浏览器内存和 Pages 边缘缓存对非空结果缓存 5 分钟、空结果 1 分钟。错误不缓存。
4. 封面从大图逐级回退到原图和占位图。音频和图片由浏览器直接加载 Apple 提供的地址，备用接口只处理元数据，不转发媒体流。

### Apple 备用接口

| GET 路径      | 参数                                                                                                                         |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `/api/search` | `term`（必填，最长 200 字符）、`entity`（song / musicArtist / album）、`media=music`、`country`（CN / TW）、`limit`（1–200） |
| `/api/lookup` | `id`（必填，最多 20 个逗号分隔的正整数）、`country`（CN / TW）                                                               |

成功返回包含 `resultCount` 和 `results` 的 JSON。代理仅允许请求固定的两个 Apple 接口。无效参数返回 400，不支持的请求方法返回 405，异常上游响应返回 502，超时返回 504，上游 HTTP 错误保留状态码。

## 部署到 Cloudflare Pages

连接 GitHub 仓库，在仓库根目录执行 `npm run build`，构建输出目录填 `dist`。保留根目录下的 `functions/` 和静态资源中的 `_redirects`。只上传 dist 不会部署备用接口和 Jamendo 服务。

发布前在 Pages 分支预览中检查以下项目。

- 在两种音源间切换，确认停止旧音频、收藏相互隔离、刷新首页回到 Apple。测试整曲播放、拖动和详情链接，检查来源和可播放时长。

- 直接打开并刷新 `/search?q=周杰伦` 和 `/song/535824738`，确认 SPA 路由生效。
- 访问 `/api/lookup?id=535824738&country=CN`，应收到 JSON。若收到首页 HTML，检查 Pages 是否识别了 Functions 和项目根目录。若是 429，等待冷却后再测。
- 在开发者工具中阻止 `https://itunes.apple.com/*` 后刷新，确认同源路径能接手。解除阻止后检查直连、搜索分页、试听和收藏。图片及音频问题需单独查看 Apple CDN 的状态，音频分段返回 206 属正常情况。
