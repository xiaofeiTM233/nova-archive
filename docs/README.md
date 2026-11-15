# 文档索引（nova-archive）

> 本项目全部文档的入口与维护规则。新增文档先在此登记，再写正文。

## 活跃文档（顶层）

| 文档 | 是什么 | 什么时候读 |
|---|---|---|
| [`overview.md`](./overview.md) | 项目定位、技术栈、六层架构、目录结构、常用命令 | 新接手、跑起来之前 |
| [`data-model.md`](./data-model.md) | **数据包规范唯一权威**：manifest 契约、9 大类目录、`Beat[]`/`BranchGraph` 等 TS 类型、protobuf `.bytes` 破解、线路图模型 | 动 `core/data`、改数据包；数据包生产侧改动在 [nova-archive-data](../../nova-archive-data) |
| [`ui-spec.md`](./ui-spec.md) | **视觉规格唯一权威**：设计令牌 ↔ 截图对照、组件映射、设计语言规律、心链终局结论、素材政策 | 动样式 / 加组件 / 换素材 |
| [`progress.md`](./progress.md) | **项目状态唯一权威**：阶段进度、已交付能力清单、风险登记、需求清单与状态、工程纪律 | 想知道「做了什么/还差什么」、开工前对齐优先级 |
| [`deployment.md`](./deployment.md) | 纯静态托管（CF Pages / Vercel / GH Pages）、数据包 CORS、PWA 离线 | 部署前 |

## 归档（`archive/`）

只读留档，不代表现状。每份文首已标注状态。

> 解析管线相关的三份文档（`parser.md` / `parser-universal.md` / `parser-bytes.md`）已随解析代码迁至
> [nova-archive-data/docs](../../nova-archive-data/docs/README.md) —— 解析发生在构建期，属于数据生产侧。

| 文档 | 内容 |
|---|---|
| [`archive/plan.md`](./archive/plan.md) | Plan v3 计划书原文（早于代码；需求清单已在 progress.md 重构） |
| [`archive/user-prompts.md`](./archive/user-prompts.md) | 128 条用户提问原文，按轮次归档 |
| [`archive/proposal-heartlink-game-style-alignment.md`](./archive/proposal-heartlink-game-style-alignment.md) | 心链按实机截图做 8 项样式对齐（结论已并入 ui-spec §7） |
| [`archive/proposal-asset-library-integration.md`](./archive/proposal-asset-library-integration.md) | ss-assets 素材库接入方案（已被 ennead 方案取代） |
| [`archive/proposal-cghead-preview-and-chapter-poster.md`](./archive/proposal-cghead-preview-and-chapter-poster.md) | cghead 预览图 + 选章海报卡章节图方案（已被 f9 横幅方案取代） |
| [`archive/proposal-heartlink-sprite-assets.md`](./archive/proposal-heartlink-sprite-assets.md) | 心链手机界面精灵化方案（已整体回退，九宫格元数据发现仍有效） |

## 阅读路径

- **新接手**：overview → progress → 按需读 data-model / parser / ui-spec
- **接数据**：overview（数据包命令）→ data-model → parser
- **接界面**：ui-spec → progress
- **查一个需求的来龙去脉**：progress 需求清单 → archive/user-prompts 原文 → archive/proposal-* 方案

## 维护规则

1. **一fact一权威**：同一事实只在一处写全，其他文档引用不复制（尤其 plan.md 已归档，勿再从它抄状态）。
2. **改代码不改文档 = 没做完**：行为/接口/令牌/状态变化，先在对应权威文档落地，再写 commit。
3. **一任务一 commit**：每完成一个任务/功能就立即提交，不攒批。颗粒度与命名细则见 [`progress.md`](./progress.md) §4 工程纪律。
4. **新提案先落 archive/**：被采纳的结论再提炼进活跃文档，文首标注其来源与结论归属。
5. **归档不回写**：archive 内容只追加状态标注与勘误，不动正文。
6. **交叉引用用相对链接**：同级 `./x.md`，上极 `../x.md`；引用具体章节时写到小节号（如 `§4.8`）。
