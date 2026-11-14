import { useState } from 'react'

import { GamePanel } from '@/core/ui/primitives/game-panel'
import { PageBanner } from '@/core/ui/primitives/page-banner'
import { pageTitle } from '@/app/nav-items'
import { PillTabs } from '@/core/ui/primitives/pill-tabs'
import { PhoneFrame } from '@/core/ui/primitives/phone-frame'
import { ContactRow } from '@/core/ui/primitives/contact-row'
import { ChatBubble } from '@/core/ui/primitives/chat-bubble'
import { TimePill } from '@/core/ui/primitives/time-pill'
import { TopoNode } from '@/core/ui/primitives/topo-node'
import { TopoLink } from '@/core/ui/primitives/topo-link'
import { RecordDialog } from '@/core/ui/primitives/record-dialog'
import { SceneHeadingCard } from '@/core/ui/primitives/scene-heading-card'
import { PhoneChoicePanel } from '@/core/ui/primitives/phone-choice'
import { TypingBubble } from '@/core/ui/primitives/typing-bubble'
import { SideTabs } from '@/core/ui/primitives/side-tabs'
import { SectionBar } from '@/core/ui/primitives/section-bar'
import { Chip } from '@/core/ui/primitives/chip'
import { StoryCard } from '@/core/ui/primitives/story-card'

const DEMO_ENTRIES = [
  { speaker: '联系人甲', text: '这是对话记录里的一条样例文本，用于检查排版与行距。' },
  { speaker: '联系人乙', tag: '示例', text: '第二条例子，名字为蓝色加粗，正文为深蓝常规。' },
  { speaker: '联系人甲', text: '第三条，分隔线与滚动条样式对照游戏内记录面板。' },
]

export function StylePage() {
  const [tab, setTab] = useState<'a' | 'b' | 'c'>('a')
  const [sideTab, setSideTab] = useState<'a' | 'b' | 'c'>('a')
  const [picked, setPicked] = useState<number | null>(null)
  return (
    <div className="space-y-6">
      <PageBanner title={pageTitle('/style')} />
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
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <PageBanner title="示例标题" />
          <div className="flex flex-wrap items-center gap-0">
            <TimePill text="雾月 千塔日 13:10" />
          </div>
          <div className="flex flex-wrap items-center">
            <TopoNode code="01A" title="示例节点" />
            <TopoLink className="w-12" />
            <TopoNode code="BT03" title="战斗节点" variant="battle" />
            <TopoLink className="w-12" />
            <TopoNode code="01C" title="下一节点" />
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
      <div className="grid gap-6 lg:grid-cols-2">
        <GamePanel className="relative h-56 overflow-hidden">
          <SceneHeadingCard time="17:00" month="雾月" day="18日" place="示例地点" subPlace="五十层" />
        </GamePanel>
        <GamePanel className="space-y-3 p-4">
          <div className="flex items-center gap-3">
            <SideTabs
              items={[
                { value: 'a', label: '分类一' },
                { value: 'b', label: '分类二' },
                { value: 'c', label: '分类三' },
              ]}
              value={sideTab}
              onChange={setSideTab}
            />
            <div className="flex-1 space-y-2">
              <SectionBar text="分节标题条" />
              <div className="flex items-center gap-2">
                <Chip label="计数" value="1029" />
                <Chip label="状态" value="示例" />
              </div>
            </div>
          </div>
          <div className="flex items-end gap-3">
            <TypingBubble />
            <PhoneChoicePanel
              options={['选项一', '选项二', '选项三']}
              onPick={(i) => setPicked(i)}
              className="w-56"
            />
            <span className="text-xs text-ss-ink-faint">{picked !== null ? `已选 ${picked + 1}` : ''}</span>
          </div>
        </GamePanel>
      </div>
      <GamePanel className="p-4">
        <h3 className="mb-3 text-sm font-bold text-ss-ink-strong">章节海报卡</h3>
        <div className="flex flex-wrap gap-4">
          <StoryCard no="07" chapter="第七章" title="示例篇章" subtitle="尾声·示例副题" />
          <StoryCard no="08" chapter="第八章" title="另一篇章" subtitle="12 示例" />
          <StoryCard no="09" chapter="第九章" title="锁定篇章" locked />
        </div>
      </GamePanel>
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
