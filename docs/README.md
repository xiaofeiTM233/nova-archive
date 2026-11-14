# 文档索引（nova-archive）

> 本项目全部文档的入口与维护规则。新增文档先在此登记，再写正文。

## 活跃文档（顶层）

| 文档 | 是什么 | 什么时候读 |
|---|---|---|
| [`overview.md`](./overview.md) | 项目定位、技术栈、六层架构、目录结构、常用命令 | 新接手、跑起来之前 |
| [`data-model.md`](./data-model.md) | **数据包规范唯一权威**：manifest 契约、9 大类目录、`Beat[]`/`BranchGraph` 等 TS 类型、protobuf `.bytes` 破解、线路图模型 | 动 `core/data`、动 `scripts/build-data-package.ts`、改数据包 |
| [`parser.md`](./parser.md) | **解析管线唯一权威**：Lua 词法/语法 → 命令 IR → passes → 布局；帧栈、四套选项方言、魔术字清单 | 动 `core/parse`、`core/passes` |
| [`parser-universal.md`](./parser-universal.md) | 通用 `.bytes` 解析器切换记录 + LuaS 字节码标题提取 + LuaS→unluac 完整反编译链（2026-10-25；738/738 全过、208 篇 88775 条命令流；pkg-v2 在 verify-tmp，**不入库不进 public**） | 动 `core/parse/table-bytes.ts`、`core/parse/luas-strings.ts`、build 脚本表解析、重新出数据包 |
| [`ui-spec.md`](./ui-spec.md) | **视觉规格唯一权威**：设计令牌 ↔ 截图对照、组件映射、设计语言规律、心链终局结论、素材政策 | 动样式 / 加组件 / 换素材 |
| [`progress.md`](./progress.md) | **项目状态唯一权威**：阶段进度、已交付能力清单、风险登记、需求清单与状态、工程纪律 | 想知道「做了什么/还差什么」、开工前对齐优先级 |
| [`deployment.md`](./deployment.md) | 纯静态托管（CF Pages / Vercel / GH Pages）、数据包 CORS、PWA 离线 | 部署前 |

## 归档（`archive/`）

只读留档，不代表现状。每份文首已标注状态。

| 文档 | 内容 |
|---|---|
| [`archive/plan.md`](./archive/plan.md) | Plan v3 计划书原文（早于代码；需求清单已在 progress.md 重构） |
| [`archive/parser-bytes.md`](./archive/parser-bytes.md) | 旧 `.bytes` 表解析器正确性验证报告（2026-10-24，四张消费表全对、全库 4 种布局分类） |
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
