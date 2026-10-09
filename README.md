# Nova Archive - 星塔旅人 剧情档案

《星塔旅人》（Stella Sora）粉丝工具：**剧情档案阅读器 + Heartlink 短信模拟器**。

> **软件不内置任何游戏数据**。剧情文本、角色名、联系人等全部来自用户自备的外置数据包
> （本地导入或远程 URL）。版权归游戏原权利方所有，仅供学习研究。

## 技术栈

React 19 / Vite / TypeScript(strict) / Tailwind CSS v4 / Zustand / TanStack Query / zod / IndexedDB / PWA

## 数据包（外置）

格式规范见 docs/data-model.md；解析管线见 docs/parser.md。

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

从解包 Lua 生成数据包（开发脚本）：

    npm run build:data -- --lua <剧本目录> --preset <含 AvgCharacter/AvgContacts 的目录> --lang <zh_cn 文本表目录> --out <输出目录>
    npm run serve:data -- <数据包目录> 4173   # 本地静态 + CORS，供应用远程连接

开发模式下在「设置 - 远程数据源」填 http://localhost:4173 连接；或用「本地数据包」选择文件夹。

## 路线图

- Phase 0 基础设施（当前）：应用壳、数据层、解析器移植、构建脚本、PWA 基座
- Phase 1 剧情阅读器（打字机 / 选项分支 / 回放）
- Phase 2 Heartlink 短信模拟器（pm 剧本的手机视图）
- Phase 3 分支拓扑 + 全文检索
- Phase 4 打磨与部署
