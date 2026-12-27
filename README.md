# intel-dashboard

全球态势感知 · GitHub Pages 静态看板。

双视角：

- `index.html`：全球态势地图（内联 SVG 矢量底图，无外部瓦片）
- `assets.html`：金融市场影响与传导研判
- `domains.html`：九大领域浏览
- `opportunities.html`：AI 创业机会

数据每 10 分钟从 `flypenghyp/intel-feeds` 拉取：

1. `https://raw.githubusercontent.com/flypenghyp/intel-feeds/main/data/latest.json?t=<timestamp>`
2. 用 GitHub commit SHA 固定的 jsDelivr：`https://cdn.jsdelivr.net/gh/flypenghyp/intel-feeds@<sha>/data/latest.json`
3. `https://cdn.jsdelivr.net/gh/flypenghyp/intel-feeds@main/data/latest.json?t=<timestamp>`
4. 本地 `snapshot-data.js`

页面提供多源信源面板、按地理位置自动选择的界面语言，以及原文/译文切换。

`timeline.json` 使用同一回退链。若线上仍是旧字段，前端会推断领域、坐标与金融链接。

深链：`index.html?event=<id>`、`assets.html?event=<id>`。
