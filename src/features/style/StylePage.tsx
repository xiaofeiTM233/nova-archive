import { useState } from 'react'

import { GamePanel } from '@/core/ui/primitives/panel'
import { PageBanner, BannerTitle, BannerButton } from '@/core/ui/primitives/page-banner'
import { PillTabs } from '@/core/ui/primitives/pill-tabs'
import { PhoneFrame } from '@/core/ui/primitives/phone-frame'
import { ContactRow } from '@/core/ui/primitives/contact-row'
import { ChatBubble } from '@/core/ui/primitives/chat-bubble'
import { TimePill, TopoNode } from '@/core/ui/primitives/topo-node'
import { RecordDialog } from '@/core/ui/primitives/record-dialog'

// __STYLE_PART2__
const DEMO_ENTRIES = [
  { speaker: '联系人甲', text: '这是对话记录里的一条样例文本，用于检查排版与行距。' },
  { speaker: '联系人乙', tag: '示例', text: '第二条例子，名字为蓝色加粗，正文为深蓝常规。' },
  { speaker: '联系人甲', text: '第三条，分隔线与滚动条样式对照游戏内记录面板。' },
]

export function StylePage() {
  const [tab, setTab] = useState<'a' | 'b' | 'c'>('a')
  return (
    <div className="space-y-6">
      <PageBanner title="风格预览" />
      <p className="text-sm text-white/80">
        以下组件按 2026-10-09 游戏截图取样实现，规格见 docs/ui-spec.md；示例文案均为中性占位。
      </p>
      <div className="flex flex-wrap gap-2">
        <PillTabs
          items={[
            { value: 'a', label: '档案' },
            { value: 'b', label: '语音' },
            { value: 'c', label: '剧情' },
          ]}
          value={tab}
          onChange={setTab}
        />
      </div>
// __STYLE_PART3__
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <BannerButton label="返回" onClick={() => undefined}>
              <span className="text-lg">↺</span>
            </BannerButton>
            <BannerTitle text="主线剧情" />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <TimePill text="雾月 千塔日 13:10" />
            <TopoNode code="01A" title="示例节点" />
            <TopoNode code="BT01" title="战斗节点" variant="battle" />
            <TopoNode code="真·终局" title="窄门" variant="final" />
          </div>
          <RecordDialog entries={DEMO_ENTRIES} />
        </div>
        <PhoneFrame>
          <div className="space-y-1 p-3">
            <ContactRow name="联系人甲" preview="这是最近一条消息预览" badge={2} pinned active />
            <ContactRow name="联系人乙" preview="……" />
            <ContactRow name="联系人丙" preview="你好！" badge={1} />
          </div>
          <div className="space-y-2.5 border-t border-ss-row-line bg-ss-tint-deep/60 p-3">
            <ChatBubble side="recv" text="这是一条收到的消息。" />
            <ChatBubble side="send" text="这是一条发出的消息。" />
            <ChatBubble side="recv" text="再来一条收到的消息，检查换行与最大宽度。" />
          </div>
        </PhoneFrame>
      </div>
      <GamePanel className="p-4">
        <h3 className="mb-3 text-sm font-bold text-ss-ink-strong">色板令牌</h3>
        <div className="flex flex-wrap gap-2">
          {[
            ['primary', 'bg-ss-primary'],
            ['primary-deep', 'bg-ss-primary-deep'],
            ['primary-ink', 'bg-ss-primary-ink'],
            ['cyan', 'bg-ss-cyan'],
            ['cyan-deep', 'bg-ss-cyan-deep'],
            ['gold', 'bg-ss-gold'],
            ['pink', 'bg-ss-pink'],
            ['p-aur', 'bg-ss-p-aur'],
            ['p-ana', 'bg-ss-p-ana'],
            ['p-cha', 'bg-ss-p-cha'],
            ['tint', 'bg-ss-tint'],
            ['card', 'bg-ss-card'],
            ['deep', 'bg-ss-deep'],
            ['deep-2', 'bg-ss-deep-2'],
          ].map(([name, cls]) => (
            <span key={name} className="flex items-center gap-1.5 text-xs text-ss-ink-soft">
              <span className={`size-5 rounded-sm border border-ss-card-border ${cls}`} />
              {name}
            </span>
          ))}
        </div>
      </GamePanel>
    </div>
  )
}
