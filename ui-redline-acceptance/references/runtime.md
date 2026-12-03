# 运行时适配

## Web

`assets/web/runtime.mjs` 独立于框架。将其复制到项目隔离入口，通过 `showGuides(guides)` 显示竖、横两组线，通过 `clearGuides()` 关闭。使用 `measure(selectors, context)` 读取浏览器实际盒、最终样式和视口。测量前等待字体和布局稳定。需要基线时单独取同一行中尺寸为零、vertical-align 为 baseline 的探针。若行文本分段或换行，分别量各行。

从浏览器开发者工具或自动化取样，保持与截图同一视口和状态。调试层与应用内容同级，独立定位且忽略鼠标触控与无障碍树。关闭后对比量测和界面截图。独立演示说明在分发包根目录。

## 微信原生小程序

验收滚动长页时按实例取样：用 selectAll 量出每个章节、段落及重复行，检查数量与渲染数据一致。沿左侧留白标块间距，右侧标文字行高节距；行高倍率以字号为单位。左右量至可用视口边沿，页首页尾分别量至正文起止点，原生栏与底部安全区单列。保留页首、滚动中段和触底截图，在各位置核对标记与对应边缘。模板可接收 edges（水平边距）、padding（纵向页边距）、rulers（文字行高）和 marks（块间距）。传入内容坐标，由模板扣除滚动量。

需要比较间距时，可用 `spacing-marks.js` 的 `spacingMarks(plan, sample)`。为竖向间距声明可选 `spacingGroups`，例如 `[{"label":"1×","checks":["metaGap","paragraphGap"]}]`。每个 ID 指向同一份契约中的“后一个元素顶边减前一个元素底边”断言。标签跟随实测空白的中点，文字表达设计关系，超差加叹号。将结果作为模板的 marks 传入，取样和布局改变后更新。图例放在验收说明中；同类重复项按实例逐个取样和标尺。验证时逐项核对选定间距对应的标记存在且位于实测中点。水平列间距沿用同一标记方式，将标记放在列上方或下方，按 left/right 量测。

逐项对照间距断言和屏幕上的线。对提示、标题、段落等自然换行区域，验收开关打开时可用上下两道 inset box-shadow 标出实际行盒的起止边缘。相邻两条边线之间的空白就是要量的间距。用不同颜色保留设计参考线，偏差按契约独立计算。滚动内容中的设计坐标可向模板传入 scrollTop 以扣除滚动偏移，固定于视口的设计线保留零偏移。

`assets/miniapp/guides.wxml` 和 `guides.wxss` 是可复制的验收模板，`measure.js` 包装 SelectorQuery。将三个文件复制进小程序源码根的 `redline/`。在验收页 WXSS 中写 `@import "/redline/guides.wxss";`，WXML 引入模板并放在滚动容器外。

```html
<import src="/redline/guides.wxml" />
<!-- 原页面内容 -->
<template is="uiRedline" data="{{...redline}}" />
```

页面数据写 `redline: { enabled: true, x: [16, 359], y: [24, 48] }`，调试开关用 `this.setData({'redline.enabled': true})`。开关后在 `setData` 回调或下一布局周期取样。横纵坐标从原生内容视口起算。组件内测量需要组件实例作用域，或在隔离组件中提供诊断锚点。对多匹配选择器，默认测第一处。需要后续实例时，请为该实例加诊断选择器。

`measure(wx, selectors, context, scope?)` 返回 Promise。视口宽、高和 DPR 取平台 API，元素几何及计算样式取 SelectorQuery。记录模拟器档位、平台与渲染器。小程序内的内容量当 CSS px 输出。设计侧 rpx 按 `rpx × windowWidth / 750` 换算，绝对 px 与 rpx 混用时逐条换算。原生标题栏、胶囊、截图缩放与组件内部字形用截图另核。

覆盖层在当前渲染器上须实测不挡操作和滚动。原生覆盖场景或不同渲染器无法满足时，报告限制后使用工具截图参照线，记录运行时覆盖的未验部分。业务项目继续用自己的环境、权限、Token、字体、品牌、控件与验收流程。

## 小程序结构线输入

独立验收页面向通用模板传入 `structureLines`。每条线有稳定 `id`、内容坐标 `x` / `y`、长度 `length` 和绘制方向 `axis`（x 水平，y 垂直）。`kind` 可取 outer（容器外边）、inner（内容内边）、column（列边）。`scrollTop` 用来将页面内容坐标投影到当前窗口。小程序嵌入局部滚动容器时，适配器需按该容器的实际滚动和屏幕偏移转换。实际渲染线可用 `.ui-structure` 回读，`data-review-id` 对应稳定标识。

有头像与多行文字的行，先从布局读出整行矩形，再取头像与文字块最上和最下的边。默认将行上、内容上、内容下、行下画成横贯该行的四条边，头像左右和文字起点画短竖线；内容换行后重测。相邻行共用的边可合并。每一段非零间距都传入 assets/miniapp/scale-layout.js 的 layoutScales(dimensions,{unit,width,contentHeight,avoid})。尺寸项带 id、axis、x、y、length；avoid 提供文档坐标的文字和控件矩形。把返回值传给模板的 compactScales，1× 的小尺省略倍率文字，其余小尺显示纯倍率。保留真实页面的结构线，在同一个视图回读每一行 .ui-scale、.ui-scale__first、.ui-scale__last 和 .ui-scale__value。检查刻线对应实测边缘、倍率文字正确、相邻文字互不遮挡。

assets/web/ruler-lanes.js 提供两端共用的 rulerLanes()。用 define(group, axis, cross, ids) 注册每个比较组和稳定关系标识，cross 为文档坐标。get(id, axis) 取共同基准，audit(rendered) 使用从画面回读的实际坐标 Map 验证对齐。例如垂直组的四段分别为卡片顶部、标题到说明、段间和底部，读每把尺的 left 即可检查是否错列。

## 倍率开关

Web 复杂示例将是否显示倍率传给 paintDimensions 的最后一个参数。小程序结构线模式传入 ratioControl: true、hideRatios: false，由页面响应 toggleReviewRatios，调用 this.setData({'redline.hideRatios': !this.data.redline.hideRatios})。重测或滚动刷新时保留当前选择。按钮位于覆盖层外，可点击。验收截图以默认显示倍率的状态取证，验证隐藏后原地恢复。
