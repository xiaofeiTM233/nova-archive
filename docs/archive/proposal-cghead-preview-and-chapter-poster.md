# 线路图预览图改用 cghead + 选章海报卡章节图

> **归档留档**（原 `.trae/documents/cghead-preview-and-chapter-poster.md`）。
> **已被取代**：cghead 的定位判断几经推翻（先改 cghead → 误判为 CG 档案移除 → 章级回退 → 终局 `9dd50455 fix: 关卡预览图改为该章横幅`），
> 现统一用 storychapter f9 横幅素材（见 [`ui-spec.md`](../ui-spec.md) §10）。提案中「不做无据映射、映射失败即回退」的结论仍有效。

## Context

用户反馈两点：1) tooltip 预览图只有前几话有专属图、其余重复——排查确认 SetIntro 数据本身如此（全库剧本只引用 ep_mainline_001~004），用户指正预览图应使用 **cghead** 分类（`story_main_{章}_{话}[_变体]_{L|S}[_FP|MP].webp`，官方关卡插图，S=小图、FP/MP=主角性别变体）；2) 选章海报卡应显示 **mapchapter** 章节图（storychapter.bytes f8 已验证），且要求「不是背景图，就是有个图」——即卡片图片区直接渲染 `<img>`。

数据实况（不做无据映射）：181 个 topo 节点中 **22 个**能按脚本名精确命中 cghead（如 STm01_05 → story_main_01_005）；ch3 的 STm03_00_a 与 story_main_03_001_a 存在命名歧义、不做映射；其余节点回退 SetIntro 图（icon/mapepisode）。

## 模块 1：tooltip 预览图 cghead 优先

1. **`scripts/build-data-package.ts`** `toNode`：按脚本名推导 cghead 基名候选（有分叉后缀时 `[story_main_{ch}_{ep3}_{sfx}, story_main_{ch}_{ep3}]`，无后缀时 `[story_main_{ch}_{ep3}]`），节点新增 `cghead: string[]` 字段；现有 `image`（SetIntro → mapepisode）保留为回退。
2. **`src/core/assets/useAssets.ts`**：`AssetResolver` 新增 `cghead(bases: string[], gender: 'female' | 'male')`——按基名依次匹配索引内文件，变体优先级 `_S_{FP|MP}` → `_S` → `_L_{FP|MP}` → `_L`（S 优先，性别按设置），命中返回 URL，否则 null。
3. **`src/features/topo/LineCanvas.tsx`** `NodeTooltip`：先 `assets.cghead(n.cghead, playerGender)`，命中显示；否则回退 `n.image`；都无则不渲染 img。
4. **`src/core/data/types.ts`**：`MainlineNode` 加 `cghead?: string[]`。

## 模块 2：选章海报卡章节图

5. **`scripts/build-data-package.ts`**：新增 `decodeStoryChapterTable`（复用标准线格式解析器）读 `storychapter.bytes` f8（如 `Icon/MapChapter/chapter_stage_01`）→ topo 每章新增 `image: 'icon/mapchapter/<名>.webp'`（f8 前缀转小写）；topo 章对象加字段。
6. **`src/core/data/types.ts`**：`MainlineChapter` 加 `image?: string`。
7. **`src/core/ui/primitives/story-card.tsx`**：`StoryCard` 新增 `imageUrl?: string | null`——图片区（aspect-3/4）有图时直接渲染 `<img className="size-full object-cover">`（非 CSS 背景），无图回退现有渐变；编号、章名旗标、标题条叠层不变。
8. **`src/features/mainline/MainlinePage.tsx`**：海报卡传入 `assets.asset(c.image)` 解析的章节图（useAssetResolver），胶囊模式不变。

## 验证

- 重建数据包 → `npm run dev` 浏览器实测：hover STm01_05（有 cghead）显示专属插图；无 cghead 节点回退 ep_mainline 或无图；选章海报卡（切换到海报模式）显示各章 stage 图，特别篇显示 SP1；主角性别切换后 FP/MP 变体生效
- `tsc -b` + eslint 通过

## 提交

模块 1、2 各一笔 commit（顺序提交）。
