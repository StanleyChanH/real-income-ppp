# Real Income PPP · 购买力平价汇率计算器

**基于世界银行数据、按实际购买力换算货币的工具。** 单个自包含的 HTML 文件，零依赖、离线可用、中英双语。

[![License: MIT](https://img.shields.io/badge/license-MIT-15140f.svg)](LICENSE)
[![Single file](https://img.shields.io/badge/build-single%20file-c4452c.svg)](index.html)
[![No dependencies](https://img.shields.io/badge/dependencies-none-15140f.svg)](#从源码构建)

[English](README.md) · [中文](README.zh-CN.md) · [Cloudflare Pages](https://real-income-ppp-771.pages.dev/) · [GitHub Pages](https://stanleychanh.github.io/real-income-ppp/)

---

## 它做什么

市场汇率回答“这笔钱能换多少美元”，购买力平价（PPP）回答“这笔钱能买多少东西”。这个项目取世界银行最新公布的 PPP 换算因子与价格水平指数，把它们做成一个真正能用的工具：

- **在 202 个经济体之间换算**，按买得到的东西而不是牌价。在任意一方输入金额，另一方随之对应。
- **看见差距。** 每次换算都把购买力汇率与市场汇率并排显示，并说明按牌价换汇后购买力会变化多少。
- **价格地图。** 用 Equal Earth 投影的世界地图，按价格水平（美国 = 100）深浅填色；面积过小的经济体用圆点标出，不会遗漏。
- **全部经济体，一张表。** 可排序、搜索，按地区与收入分组筛选；任意一行都能直接送入转换器。每一行都带十年价格水平走势。
- **方法写在前面。** PPP 是什么、怎么算、用了哪些指标、排除了谁以及为什么。
- **全程双语**——每个标签、句子和报错都有中英文两版，整页可就地切换。

## 快速开始

打开 `index.html` 就是整个应用。样式、脚本、数据和地图都内联在这一个文件里，双击即可，也可以放到任意静态托管上。

```bash
git clone https://github.com/StanleyChanH/real-income-ppp.git
cd real-income-ppp
start index.html           # Windows；或直接双击，或把文件拖进浏览器
# 可选：起一个本地服务，以便使用可分享的地址参数
npm start                  # http://127.0.0.1:8080
```

使用工具不需要构建，也不需要安装任何东西。仓库里已经带了当前的数据。

## 怎么用

| 操作 | 方法 |
|---|---|
| 换算 | 在来源或目标框中输入金额。支持 `1,234.56`、`1.5万`、`20k`、全角数字；在目标框输入会反推来源金额。 |
| 换经济体 | 点国家卡片打开可搜索的选择器（或在卡片上按 `↓`）。可用中文名、英文名、ISO 代码、货币代码或货币名称搜索。 |
| 交换 | `⇄` 按钮。若你最后编辑的是目标方，会保留你输入的数字并重算来源。 |
| 看差距 | 两根横条对比“按市场汇率兑换”与“按购买力折算”，下方一句话说明购买力缩水或多出多少。 |
| 当作收入看 | 打开“把它当作一年的收入”，可看到它相当于两个经济体人均 GDP（购买力平价）的多少倍。 |
| 价格地图 | 悬停或轻点经济体；点击可固定提示框，再点“设为来源”或“设为目标”。 |
| 浏览表格 | 点表头排序，输入关键词搜索，用地区 / 收入分组 / 数据年份标签筛选，再点任意行的“来源”或“目标”。 |
| 分享组合 | 地址栏参数实时同步：`#from=CHN&to=USA&amount=100&lang=zh`。复制地址即可分享。 |

键盘：`Tab` / `Shift+Tab` 在控件间移动；选择器列表内用 `↑` `↓` `Home` `End` 移动，`Enter` 选中，`Esc` 关闭。地图上的全部信息在表格里都有，不使用地图也能完成所有操作。

## 数据

所有数值来自**世界银行《世界发展指标》**，由 `npm run update-data` 拉取。

| 用途 | 指标 | 含义 |
|---|---|---|
| 购买力平价换算因子 | `PA.NUS.PPP` | 每 1 国际元所需的本币数量 |
| 价格水平指数 | `PA.NUS.GDP.PLI` | GDP 价格水平，美国 = 100 |
| 人均 GDP（购买力平价） | `NY.GDP.PCAP.PP.CD` | 当年国际元 |

界面里的市场汇率是推导出来的，不是另一个指标：`市场汇率 = PPP ÷ (价格水平指数 ÷ 100)`。这样它与 PPP 口径完全一致，也避开了部分经济体官方汇率的失真。

页面顶部的元数据条与方法章节会显示最新数据年份和世界银行的更新日期。

### 收录情况

- **202 个经济体**，每个都含 PPP、价格水平、推导市场汇率、人均 GDP（购买力平价）以及 2015 年以来的价格水平序列。
- **8 个数据年份较早**（2024 年或更早，界面中用虚线下划线标出，表格与地图皆有）：阿富汗、厄立特里亚、格陵兰、圣马力诺、南苏丹、叙利亚、英属维尔京群岛、美属维尔京群岛。
- **排除 3 个**，并在页面上写明原因：古巴（2011）、委内瑞拉（2011）、也门（2013）——最新 PPP 距今超过十年。数值量级明显异常的数据也会被自动排除。

### 为什么要校验货币单位

PPP 以本币表示，少数经济体很容易映射错单位。`scripts/update-data.mjs` 会对每条记录做交叉校验：官方发布的价格水平隐含了应有的市场汇率（`PPP ÷ PLI × 100`），脚本把它与官方汇率比对。这套校验实际抓到并修正了三处映射：

- **利比里亚、约旦河西岸和加沙、索马里**的 PPP 由世界银行以**美元**发布，而不是本币。
- **保加利亚**自 2025 年起以**欧元**发布（2026 年加入欧元区）。
- **伊朗**并非错误：其官方汇率长期偏离市场汇率，因此官方汇率比对仅作提示，市场汇率始终由发布的价格水平推导。

如果以后的刷新出现新的不一致，脚本会打印警告并点名该经济体。

### 刷新数据

```bash
npm run update-data        # 从世界银行 API 拉取、校验并写入 data/economies.json
npm run update-data -- --dry-run   # 只校验并打印，不写文件
npm run build-map          # 重新生成 data/map.json（只有需要重建地图时才用）
npm run build              # 把一切内联进 index.html
npm test                   # 37 个单元测试（计算、文案、数据、构建产物）
npm run audit              # 无头 Chrome 在 1440 和 390 宽度下检查
```

可以用 `WB_API` 覆盖 API 根地址（例如镜像站）；地图下载地址可用 `WORLD_ATLAS_URL` 覆盖。数据刷新是幂等且有护栏的：返回经济体不足 150 个、对照表缺少某个经济体、美国不是精确的 1、或货币代码不合法，都会直接失败。

自带的 GitHub Actions 工作流每月刷新一次，数据变化时自动创建 PR。`npm run audit` 需要本机安装 Chrome 或 Edge，若在非常规位置可用 `CHROME_PATH` 指定。

## 从源码构建

仓库是纯文件，没有需要安装的依赖。

```
index.html              交付物——由脚本生成，不要手改
src/
  template.html         页面结构与静态标记
  styles.css            全部样式；颜色、字体、尺度都在 :root 的变量里
  js/
    core.js             纯计算与格式化（不碰 DOM，Node 测试直接加载）
    i18n.js             全部文案的中英文两版，每个键一行
    data.js             读取内嵌数据块，按语言生成本地化货币名
    app.js              单一状态仓库、持久化、地址栏参数同步
    util.js             少量 DOM 辅助（转义、模板填充）
    guilloche.js        运行时绘制钞票上的纽索纹
    picker.js           可搜索的经济体选择器，支持键盘
    converter.js        转换器与洞察区
    map.js              可点击的价格水平地图
    table.js            搜索、筛选、排序与行操作
    boot.js             启动、应用语言、填充数据相关文案
scripts/
  update-data.mjs       拉取并校验世界银行数据
  build-map.mjs         Natural Earth → Equal Earth 的 SVG 路径（零依赖解码 TopoJSON）
  build.mjs             把 src/ 与数据内联进 index.html，写盘前先做语法校验
  audit.mjs             无头 Chrome：控制台报错、溢出、设计审计、截图
  serve.mjs             本地预览用的小型静态服务器
  lib/reference.mjs     经济体 → 名称（中/英）、货币、别名；地区与收入分组
  lib/iso-numeric.mjs   ISO 3166-1 数字代码 → alpha-3
data/
  economies.json        202 个经济体 + 元数据 + 排除名单
  map.json              176 个地图轮廓 + 71 个圆点，已投影
test/                   node:test 测试：计算、文案、数据与构建产物
```

页面遵循的设计规则：暖纸底配极淡的颗粒；一个印章朱红（`--accent`）只作印章与选中目标；墨色承担结构；标题用衬线字体并在中文下回落到宋体；数字用等宽字体；章节用罗马数字题线。所有颜色、字体、间距与圆角都是 `src/styles.css` 顶部的自定义属性。

### 新增或修正一个经济体

编辑 `scripts/lib/reference.mjs`：显示名称（英、中）、PPP 所采用的本币 ISO 4217 代码，以及可选的搜索别名。然后运行 `npm run update-data`。如果某经济体有 PPP 数据却不在对照表里，脚本会停下并点名。

## 部署

在线地址：

- **Cloudflare Pages** — <https://ppp.kittyhouse.top/>（每次 push 后由 Cloudflare 自动构建）
- **GitHub Pages** — <https://stanleychanh.github.io/real-income-ppp/>（从仓库根目录提供）

`index.html` 就是整个网站。要发布到 GitHub Pages，把仓库推上去，并在默认分支根目录开启 Pages 即可——站点本身不需要工作流。仓库自带的 `.github/workflows/update-data.yml` 只负责刷新数据。

### Cloudflare Pages

```bash
npm run deploy:cloudflare
```

这条命令会构建 `index.html`、把它复制到 `dist/`，再把该目录上传到名为 `real-income-ppp` 的 Pages 项目（可用 `CLOUDFLARE_PROJECT=my-site` 覆盖项目名）。wrangler 通过 `npx` 拉取，无需安装；首次使用需先运行 `npx wrangler login`（或配置 `CLOUDFLARE_API_TOKEN` 与 `CLOUDFLARE_ACCOUNT_ID`）。只上传构建产物，所以源码不会暴露在 Pages 域名上。该项目没有绑定 Git，每次改动后重跑上面的命令即可。

把 `package.json` 里的 `repository`、`homepage`、`bugs` 换成你自己的地址；只有设置了 `repository`，顶栏的 GitHub 图标与“源代码”链接才会显示。若托管在 `https://<user>.github.io/<repo>/` 这样的子路径下，页面里的链接要么是相对地址要么是外部地址，不需要额外改动。

## 许可证与致谢

代码采用 [MIT 许可证](LICENSE)。

- 数据：世界银行《世界发展指标》（`PA.NUS.PPP`、`PA.NUS.GDP.PLI`、`NY.GDP.PCAP.PP.CD`），CC BY 4.0。基础调查来自国际比较计划（ICP）。
- 地图：Natural Earth 1:110m（公有领域），经 `world-atlas` 分发。投影：Equal Earth（Šavrič, Patterson & Jenny, 2018）。
- ISO 3166-1 数字代码表：取自 `mledoze/countries`（ODbL）。
