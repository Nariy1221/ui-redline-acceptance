# Web 局部裁切取证

适合状态胶囊、图标、按钮等疑似被容器挡住的局部问题。用同一份配置指定页面、状态、重复项和两层边缘。入口使用 Python Playwright 与 Chromium。已有 Edge 时传 `--channel msedge`。也可使用 Playwright 安装的 Chromium。

```sh
python ui-redline-acceptance/scripts/local-clipping.py examples/status-pill/local-clipping.json evidence/pill --channel msedge
```

从源码仓库运行这条命令前，按仓库内的 `examples/status-pill/README.md` 启动本地服务。安装后的 Skill 可直接传入自己项目的配置和证据目录。

| 字段 | 用途 |
| --- | --- |
| `before` / `after` | 至少传 `after.url`，同一页面的两个版本可各自覆盖 `scope` |
| `viewport` / `state` | 固定视口。可用 `state.label` 标记状态，`state.hover` 和 `state.focus` 接受范围内唯一控件的选择器 |
| `scope` / `row` | 唯一范围根与重复项选择器。单个控件可以选择包容它的一行。行选择器应按结构列举，避免按目标是否存在过滤 |
| `key` / `keyNode` | 稳定的实例属性。属性在行内的某个元素上时，再传入相对行的唯一选择器 |
| `target` / `boundary` | 相对于行的目标和容器选择器，容器需要包住目标 |
| `tolerance` | 允许超过边界的 CSS px，默认 0.5 |

报告列出实测范围、未测行、最差溢出量、受影响的实例及限制它的边缘。红线表示约定边界，金线表示造成溢出的裁切容器，蓝线表示目标真实边框。截图限当前视口，报告包括该 DOM 范围中已有布局的重复项。两版相同视口下实例不一致、某行缺少目标或无法到达配置的状态时，回执为 `incomplete`。出口 0 为修后通过，1 为修后仍超出边界，2 为范围不完整。

命令检查 CSS 矩形和近邻 overflow 容器，范围从目标内部到指定的行。浏览器截图保留给圆角、字形、复杂裁剪、遮盖或特殊变换的视觉复核。虚拟列表按挂载状态取证，范围结论限于该次配置。完整交验另外核对逐层清单和状态。
