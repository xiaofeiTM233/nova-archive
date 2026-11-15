// 映射页「魔术字」Tab 的数据层：引擎台词里的魔术字 / 占位符 / 富文本标签 → 引擎语义 + 本项目的处理方式。
// 语义依据引擎 Lua（Avg_4_TalkCtrl / AvgUIText / utils.ProcAvgTextContent / CalcTextAnimDuration），
// 与 src/core/parse/markup.ts 的解析规则一一对应。
export type MarkupGroup = '台词控制' | '占位符' | '富文本标签' | '日志与计时'

export interface MarkupMappingRow {
  // 归类，用于表格里分组阅读
  group: MarkupGroup
  // 标记本体（原文照抄，便于在数据里检索）
  mark: string
  // 引擎里的含义
  meaning: string
  // 本项目（纯文本阅读器）的处理方式
  reader: string
}

export const MARKUP_MAPPINGS: MarkupMappingRow[] = [
  {
    group: '台词控制',
    mark: '==RT==',
    meaning: '换行符（ProcAvgTextContent 里替换成 \\n）',
    reader: '渲染为换行',
  },
  {
    group: '台词控制',
    mark: '==P==',
    meaning: '段落符：需点击继续；当前段文字正常色，之前段落文字压暗压透明',
    reader: '渲染为换行（不保留压暗效果）',
  },
  {
    group: '台词控制',
    mark: '==B==',
    meaning: '中断符：需点击继续（段落切换点）',
    reader: '渲染为换行',
  },
  {
    group: '台词控制',
    mark: '==W==',
    meaning: '等待符：需执行「续播指令」才继续',
    reader: '忽略，不显示',
  },
  {
    group: '台词控制',
    mark: '==Off==',
    meaning: '居中字幕（TalkType 8）关闭文字底板',
    reader: '忽略',
  },
  {
    group: '台词控制',
    mark: '==A<n>==',
    meaning:
      '全屏字幕自动播放标记，值为秒数：正数＝整段淡入滑入后停留 n 秒自动翻页，负数＝停留 |n| 秒后停下等点击；TalkType 8 时改为覆盖字幕显示时长',
    reader: '忽略（渲染时隐藏）',
  },
  {
    group: '占位符',
    mark: '==PLAYER_NAME==',
    meaning: '主角昵称占位（按玩家设置替换）',
    reader: '替换为设置页的主角名',
  },
  {
    group: '占位符',
    mark: '==SEXn==',
    meaning: '性别代词占位（词表 AvgUIText.SEX，编号对应他/她、哥哥/姐姐等）',
    reader: '按「主角性别」取词，缺失编号回退「TA」',
  },
  {
    group: '占位符',
    mark: '==SEX==',
    meaning: '无编号性别占位（空占位）',
    reader: '忽略',
  },
  {
    group: '占位符',
    mark: '【…】',
    meaning: '名词表占位（ContentWord.xlsx，引擎按名词表替换或直接删除）',
    reader: '剥离',
  },
  {
    group: '富文本标签',
    mark: '<r=注音>本体</r>',
    meaning: 'Ruby 注音：注音从标记自身位置居中上浮，不包裹周围文字；本体可为空',
    reader: '按位置型注音渲染',
  },
  {
    group: '富文本标签',
    mark: '<size=N>',
    meaning: '字号',
    reader: '依「允许魔术字改变字号」设置',
  },
  {
    group: '富文本标签',
    mark: '<color=#xxxxxx>',
    meaning: '文字颜色',
    reader: '保留',
  },
  {
    group: '富文本标签',
    mark: '<align=left|center|right>',
    meaning: '对齐方式',
    reader: '保留',
  },
  {
    group: '富文本标签',
    mark: '<alpha=#xx>',
    meaning: '透明度',
    reader: '保留（透明包裹）',
  },
  {
    group: '富文本标签',
    mark: '<margin-left=…> / <margin-right=…> / <margin=…>',
    meaning: '外边距',
    reader: '保留（透明包裹）',
  },
  {
    group: '富文本标签',
    mark: '<b> / <i>',
    meaning: '粗体 / 斜体',
    reader: '保留（透明包裹）',
  },
  {
    group: '富文本标签',
    mark: '<br>',
    meaning: '换行',
    reader: '渲染为换行',
  },
  {
    group: '日志与计时',
    mark: '_NOT_IN_LOG_',
    meaning: '非入日志帧前缀（裸标记，没有 ==），该帧不写入回顾日志',
    reader: '剥掉前缀',
  },
  {
    group: '日志与计时',
    mark: '<.->',
    meaning: '计时占位：CalcTextAnimDuration 逐字计时时把它排除，不占字符数',
    reader: '忽略',
  },
]

// 搜索：命中标记本体 / 引擎含义 / 本项目处理。
export function filterMarkupMappings(rows: MarkupMappingRow[], query: string): MarkupMappingRow[] {
  const q = query.trim().toLowerCase()
  if (q === '') return rows
  return rows.filter(
    (r) =>
      r.mark.toLowerCase().includes(q) ||
      r.meaning.toLowerCase().includes(q) ||
      r.reader.toLowerCase().includes(q) ||
      r.group.includes(q),
  )
}
