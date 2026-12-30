# intel-dashboard

全球态势感知 · GitHub Pages 静态看板。

双视角：

- `index.html`：全球态势地图（内联 SVG 矢量底图，无外部瓦片）
- `assets.html`：金融市场影响与传导研判
- `domains.html`：九大领域浏览
- `opportunities.html`：AI 创业机会

数据每 10 分钟从 `flypenghyp/intel-feeds` 拉取。`latest.json`、`timeline.json`、`opportunities.json` 都以 `generated_at` 作为新鲜度键（缺失时回退到条目 `published_at`）：

1. 并行请求 GitHub Raw、`cdn.jsdelivr.net`、以及大陆可访问的 `fastly.jsdelivr.net` / `gcore.jsdelivr.net` `@main` 镜像，外加 commit SHA 固定的 jsDelivr
2. 第一个有效响应用于快速首屏；其余仍在进行的请求不会在 700ms 后被丢弃
3. 仅当新 payload 的时间戳严格更新时，才升级页面状态和 `localStorage` 缓存
4. 全部在线源失败时回退本地缓存，再回退 `snapshot-data.js`

页面提供多源信源面板、按地理位置自动选择的界面语言，以及原文/译文切换。浏览与刷新只拉静态 JSON，不消耗 AI token。

若线上仍是旧字段，前端会推断领域、坐标与金融链接。回归测试：`node --test tests/stale-mirror.test.js`。

深链：`index.html?event=<id>`、`assets.html?event=<id>`。
