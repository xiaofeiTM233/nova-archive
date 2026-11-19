# Nova Archive - 星塔旅人 剧情档案

《星塔旅人》（Stella Sora）粉丝工具：**剧情档案阅读器 + 心链短信模拟器**。

> **软件不内置任何游戏数据**。剧情文本、角色名、联系人等全部来自用户自备的外置数据包
> （本地导入或远程 URL）。版权归游戏原权利方所有，仅供学习研究。

## 文档

**[`docs/README.md`](docs/README.md) 是文档入口**（索引 + 阅读路径 + 维护规则）。

| 想知道 | 读 |
|---|---|
| 项目是什么 / 怎么跑 / 代码怎么摆 | [docs/overview.md](docs/overview.md) |
| 数据包格式、TS 类型、protobuf 解码 | [docs/data-model.md](docs/data-model.md) |
| 解析管线（Lua → Beat[]） | [解析管线文档](../nova-archive-data/docs/parser.md) |
| 视觉规格、设计令牌、素材政策 | [docs/ui-spec.md](docs/ui-spec.md) |
| 做到哪一步 / 还差什么 / 需求清单 | [docs/progress.md](docs/progress.md) |
| 部署与离线 | [docs/deployment.md](docs/deployment.md) |

## 技术栈

React 19 / Vite / TypeScript(strict) / Tailwind CSS v4 / Zustand / TanStack Query / zod / IndexedDB / PWA

## 数据包（外置）

格式规范见 [docs/data-model.md](docs/data-model.md)；解析管线见 [解析管线文档](../nova-archive-data/docs/parser.md)。

- manifest.json —— 入口：schemaVersion + 能力 + 路径
- catalog/collections.json —— 9 大类目录树
- stories/ —— 剧本命令流（无损）
- speakers.json —— 说话人名字表（id - 名字）
- contacts.json —— 手机联系人/群聊（姓名/签名/地标）
- text/zh-CN/*.json —— 文本表
- diagnostics.json —— 生成期诊断

## 使用

    npm install
    npm run dev        # 开发
    npm run build      # 构建（tsc --strict + vite build）
    npm run lint       # ESLint
    npm test           # 单元测试（vitest）

数据包由独立项目 [nova-archive-data](../nova-archive-data) 生产（解包 → 解析 → 出包 → 验收），
本仓库不含任何游戏数据，也不含构建脚本。需要数据包时到那个仓库跑：

    cd ../nova-archive-data
    npm install
    npm run pipeline        # 全链：解包 → 反编译 → 出包 → 验收
    npm run serve:data      # 本地静态 + CORS（4174），供应用远程连接

开发模式下在「设置 - 远程数据源」填 http://localhost:4174 连接；或用「本地数据包」选择文件夹。

## 路线图

进度与状态见 [docs/progress.md](docs/progress.md)。简述：Phase 0-4 均已完成，交付方式为本地使用；公网部署转为按需 P3。
