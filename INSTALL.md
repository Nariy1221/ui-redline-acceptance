# 安装及试用 UI 红线验收 · 1.4.7

解压后复制整个 `ui-redline-acceptance` 文件夹。当前项目独用时放进项目可发现的 `.agents/skills/`。个人跨项目使用时放进现有 Codex Skills 目录，例如 `~/.agents/skills/` 或设置了 `CODEX_HOME` 时的 `$CODEX_HOME/skills/`。打开新聊天输入 `$ui-redline-acceptance`，并提供路由、设计稿、目标平台和验收视口。若当前客户端尚未列出 Skill，重新加载当前工作区后查看 Skills 列表。也可以直接引用该文件夹的 `SKILL.md`。

保留 `SKILL.md`、`references/`、`scripts/` 和 `assets/` 的相对位置。核心比较器需要 Node.js 18 或更新版本，无第三方依赖。Web 演示需本地静态服务器和能运行 ES modules 的浏览器。小程序适配需实际项目与微信开发者工具，模板示例使用 WebView 渲染器。组件、字体、品牌与 Token 按目标项目绑定。

## 独立 Web 试用

若从 GitHub 仓库源码开始，可先运行[状态胶囊示例](examples/status-pill/README.md)，在同一页面查看修前修后、开关辅助线和下载实测数据。

从解压出的分发目录运行以下命令。静态服务器可用任意等价工具。

```sh
python -m http.server 48725 --bind 127.0.0.1 --directory ui-redline-acceptance/assets/web
```

负责人可直接打开同一服务的 /review.html，在固定宽度的真实页面上验收。独立量测时，在浏览器设备工具中设 375 × 667 CSS px，打开 `http://127.0.0.1:48725/example.html?guides=1`。页面应用里可切换线路与错误。打开浏览器控制台运行 `copy(JSON.stringify(window.redlineExample.sample(), null, 2))`，把剪贴板另存为 `sample.json`。

```sh
node ui-redline-acceptance/scripts/compare.mjs ui-redline-acceptance/assets/web/plan.json sample.json
```

预期比较器退出 0。运行 `window.redlineExample.fault('padding')`，重新取样后应退出 1，其中 `cardInset` 为 28，目标为 16。依次试 `override`、`font`、`horizontal`、`vertical`、`whitespace`。负责人验收期间保留无故障带线页面。取得明确通过后，常态样本保存前运行 `window.redlineExample.fault('')` 和 `window.redlineExample.guides(false)`。要验证平台适配，沿用 [运行时适配说明](ui-redline-acceptance/references/runtime.md) 将量测输出交给同一个比较器。

## 交给其他项目

分发 ZIP 可整包复制。包内提供通用规则、比较器、Web 示例和原生小程序测量与绘制模板。实际项目另备各状态的设计目标、单位倍率、页面结构、组件选择器及稳定实例标识。接入时先走查一张卡的四边、相邻卡间距和一行的图标与文字，分别标出起止边，再把同一类关系扩展到每个实例。验收目录可以和项目分开存放，命令中传自己的计划及样本路径。Skill 可以在项目自己的设计、技术和发布流程中独立调用。

## 复杂页面对照

本地服务打开 `/pair.html` 可同时看同一宽度的正常页与带线页，两侧滚动同步。用 `/nested.html` 单独打开可按浏览器宽度切换双栏与堆叠。在带线实页上依次观察两张卡之间的留白、一张卡从外框到内容内缘的距离，以及每行的外框、内容边缘、图标和文字列。窄屏再查文字换行后行高是否随之变化。每段间距都有双端点小标尺，无字小尺代表 1×（本示例为 8 CSS px），其余直接读尺旁倍率。列表的同类间距逐行显示，姓名、方向等说明留在量测记录。在示例控制台运行 `window.reviewOmitEdge="flour.content.bottom"; window.reviewRender()`，检查第 5 行内容下边线是否缺失，并从 `window.reviewStructure` 读取实测结果。执行 `delete window.reviewOmitEdge; window.reviewRender()` 恢复。分别核对几何、画线覆盖和现场可读性。正常预览独立于主验收页，负责人确认通过后才关闭主验收页的线。

解压后在分发目录运行 `node ui-redline-acceptance/scripts/self-test.mjs`，可独立验证缺项、同数量错绑、重复标记、几何误差及旧契约兼容。

复杂示例和接入了倍率按钮的隔离小程序默认显示倍率。点带线页右上角“隐藏倍率”，小尺、两端刻度、结构边线和居中线继续显示。再点“显示倍率”恢复数字。显示倍率时，无字小尺代表 1×。

截图前从真实页面反查清单，接入方法见 [反查步骤与示例](ui-redline-acceptance/references/reading-flow.md)。

整块容器覆盖核对可选用 Python 3 标准库工具 scripts/audit-containers.py，输入与验收方法见反查说明。

逐层核对嵌套实例时使用包内 ui-redline-acceptance/scripts/audit-subtrees.py，输入格式及可运行的漏测示例见[反查说明](ui-redline-acceptance/references/reading-flow.md)。
