# 复跑状态胶囊裁切检查

这个示例来自一次真实 Web 看板的回归。用户说「状态胶囊怎么还被遮住？」Agent 把这句话转成一条检查，状态胶囊在可用容器内的横向裁切应为 0 CSS px。

原项目在 1280 CSS px 视口下实测最大裁切 7.16 px。排查发现，一个隐藏的提示图标仍占用宽度，胶囊右侧超出了内部裁切容器。调整后，在相同视口下重新检查 60 个共同可识别的状态项，最大裁切为 0 px。原项目还做了需求表和缺陷表、两种主题、五档视口的复验。

这里的三条记录都是虚构数据，页面保留了「隐藏图标占位、胶囊被容器裁切」的机制。示例在同一个浏览器窗口里渲染两张表，修复后的状态列更宽。页面上的辅助线来自浏览器实际取得的边界。

## 看结果

从仓库根目录启动本地静态服务器。系统将 Python 3 命名为 `python3` 时替换命令名即可。

```sh
python -m http.server 48725 --bind 127.0.0.1
```

用浏览器打开 `http://127.0.0.1:48725/examples/status-pill/`。左侧应显示「最大裁切 7.16 px」，右侧应显示「最大裁切 0 px」。用「显示辅助线」在同一渲染结果上切换普通与带线视图。

## 用同一计划复核两次实测

使用页面底部的两个采样下载链接，将 `before.json` 和 `after.json` 保存到仓库根目录或在下面的命令中换成实际位置。两份样本均来自打开的浏览器页面。

```sh
node ui-redline-acceptance/scripts/compare.mjs examples/status-pill/plan.json before.json
node ui-redline-acceptance/scripts/compare.mjs examples/status-pill/plan.json after.json
```

| 样本 | 每行实测裁切 | 布局检查 | 退出码 |
| --- | ---: | --- | ---: |
| 修前 | 约 7.16 CSS px | 0/3 通过 | 1 |
| 修后 | 0 CSS px | 3/3 通过 | 0 |

[计划](plan.json)预先约定了三行和 0.5 CSS px 容差。[页面脚本](demo.mjs)使用通用浏览器取样器得到胶囊与裁切容器的真实边缘，再从渲染后的表体独立数清当前状态列的行并按实例核对采样。页面将采样覆盖和布局结果分别展示。上面的 CLI 调用只执行几何断言。修后报告的 `geometryPassed` 为 `true`，整体 `passed` 为 `null`，摘要显示「范围未核对」。示例覆盖两张表的状态列，其他列及交互属于本次未验范围。

## 用在不同项目

本地服务启动后，可按[局部裁切命令](../../ui-redline-acceptance/references/local-clipping.md)直接读取两张表并生成修前修后截图。示例配置位于 [local-clipping.json](local-clipping.json)。

先找到代表性页面和真实能看到问题的状态。沿实际边界确认需要比较的两个元素，为重复行保留稳定身份。验收报告同时记录实测偏差、已覆盖实例和未验范围。首次接入时只需要实现这次实际要查的关系。完整页交验时可再加逐层容器核对和同状态截图。[通用流程](../../ui-redline-acceptance/SKILL.md)
