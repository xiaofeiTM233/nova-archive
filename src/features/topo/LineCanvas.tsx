import { useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { TopoNode, TimePill } from '@/core/ui/primitives/topo-node'
import { enneadAssetUrl } from '@/core/assets/cdn'
import { useDragScroll } from './useDragScroll'
import type { MainlineChapter, MainlineNode } from '@/core/data/types'

const COL_W = 236
const ROW_H = 75
const CARD_W = 160
const CARD_H = 58
const PAD = 28
const TOP_H = 52 // 画布顶部时间胶囊区（竖排可容 2 个）

/** BE/终局小卡：叠在所属剧情卡正下方（游戏 BE 卡素材底 + 贴左编号徽标占满高） */
function BeCard(props: { b: MainlineNode; onOpen: (id: string) => void }) {
  const b = props.b
  const inner = (
    // 底图改用游戏 BE 卡素材 db_stage_story_3（366×85，自带深蓝底/描边/人字纹），按卡面拉伸铺满
    <div
      className="flex h-8 w-full items-stretch overflow-hidden"
      style={{
        backgroundImage: `url(${enneadAssetUrl('db_stage_story_3')})`,
        backgroundSize: '100% 100%',
        backgroundRepeat: 'no-repeat',
      }}
    >
      <span className="flex shrink-0 items-center bg-ss-deep/45 px-1.5 text-xs font-black text-white/90">
        {b.code}
      </span>
      <span className="flex min-w-0 flex-1 items-center px-2 text-xs font-bold text-white/95">
        <span className="truncate">{b.title}</span>
      </span>
    </div>
  )
  if (b.storyId !== undefined) {
    return (
      <button
        type="button"
        onClick={() => props.onOpen(b.storyId!)}
        className="block w-full cursor-pointer text-left transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-ss-cyan"
        title={b.title}
      >
        {inner}
      </button>
    )
  }
  return (
    <div className="w-full cursor-default opacity-90" title={b.title + '（无剧本存档）'}>
      {inner}
    </div>
  )
}

/**
 * 单章线路画布：节点直接铺在页面渐变底上（风格页同款），支持按住拖动平移。
 * 主线选章页（/mainline）与通用线路图页（/graph）共用。
 */
export function LineCanvas(props: { ch: MainlineChapter; onOpen: (id: string) => void }) {
  const { ch } = props
  const nodes = ch.nodes
  const maxDepth = Math.max(0, ...nodes.map((n) => n.depth))
  const minLane = Math.min(0, ...nodes.map((n) => n.lane))
  const maxLane = Math.max(0, ...nodes.map((n) => n.lane))
  // BE 终局卡叠在主卡下方（每张 mt-1 + h-8 ≈ 36px）：最低车道带终局卡时画布高度需包含，
  // 否则终局卡被底边裁掉、容器出现竖向滚动条
  const beBottom = nodes.reduce((mx, n) => {
    if (n.be === undefined || n.be.length === 0) return mx
    const y = TOP_H + PAD + (n.lane - minLane) * ROW_H
    return Math.max(mx, y + CARD_H + n.be.length * 36 + 8)
  }, 0)
  const width = PAD * 2 + (maxDepth + 1) * COL_W
  const height = Math.max(TOP_H + PAD * 2 + (maxLane - minLane + 1) * ROW_H, beBottom)
  const pos = (n: MainlineNode): { x: number; y: number } => ({
    x: PAD + n.depth * COL_W,
    y: TOP_H + PAD + (n.lane - minLane) * ROW_H,
  })
  const byScript = useMemo(() => new Map(nodes.map((n) => [n.script, n])), [nodes])

  // 顶部时间胶囊：直接用落盘的列时间（colTimes[depth]），与节点自身 time（tooltip 实际时间）解耦
  const colPills = new Map<number, string[]>()
  for (let d = 0; d <= maxDepth; d++) {
    const arr = ch.colTimes?.[d] ?? []
    if (arr.length > 0) colPills.set(d, arr)
  }

  // 拖拽平移（共用 hook：window 级监听 + 拖过吞 click）
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const ds = useDragScroll(scrollRef)
  const [hover, setHover] = useState<{ n: MainlineNode; rect: DOMRect } | null>(null)

  return (
    <div
      ref={scrollRef}
      onPointerDown={ds.onPointerDown}
      onClickCapture={ds.onClickCapture}
      className={
        'overflow-x-auto rounded-game py-1 select-none ' + (ds.dragging ? 'cursor-grabbing ' : 'cursor-grab ')
      }
    >
      <div className="relative" style={{ width, height, minWidth: '100%' }}>
        {[...colPills.entries()].map(([d, times]) => (
          <div
            key={'t' + String(d)}
            className="absolute top-2 flex flex-col items-center gap-0.5"
            style={{
              left: PAD + d * COL_W + CARD_W / 2,
              transform: 'translateX(-50%)',
            }}
          >
            {times.map((t, k) => (
              <TimePill key={k} text={t} />
            ))}
          </div>
        ))}
        <svg className="absolute inset-0" width={width} height={height}>
          {(ch.edges ?? []).map((e, i) => {
            const a = byScript.get(e.from)
            const b = byScript.get(e.to)
            if (a === undefined || b === undefined) return null
            const pa = pos(a)
            const pb = pos(b)
            // 游戏样式：父卡右中 → 子卡左中。相邻列直接斜线连（汇合呈 < > 形）；
            // 跨列（中间隔空列/其它卡）异车道才水平出走、靠近目标再折（45° 进卡），
            // 分支沿自己车道水平直行、到汇合卡前面才折上去/下。同车道保持直线。
            // 线端与卡边留出间隙（圆珠悬在间隙处，不贴卡）。
            const GAP = 10
            const x1 = pa.x + CARD_W + GAP
            const y1 = pa.y + CARD_H / 2
            const x2 = pb.x - GAP
            const y2 = pb.y + CARD_H / 2
            const dy = y2 - y1
            const crossCol = b.depth - a.depth > 1
            const segments: Array<[number, number, number, number]> = []
            if (Math.abs(dy) < 1 || !crossCol) {
              segments.push([x1, y1, x2, y2])
            } else {
              const xj = Math.max(x1 + 24, x2 - Math.abs(dy))
              segments.push([x1, y1, xj, y1], [xj, y1, x2, y2])
            }
            return (
              <g key={i}>
                {/* 连线规格对齐 TopoLink 原语：2px 白线(70%) + 两端 8px 圆珠(80%) */}
                {segments.map(([sx, sy, ex, ey], k) => (
                  <line key={k} x1={sx} y1={sy} x2={ex} y2={ey} stroke="rgba(255,255,255,0.7)" strokeWidth={2} />
                ))}
                <circle cx={x1} cy={y1} r={4} fill="rgba(255,255,255,0.8)" />
                <circle cx={x2} cy={y2} r={4} fill="rgba(255,255,255,0.8)" />
              </g>
            )
          })}
        </svg>
        {nodes.map((n) => {
          const p = pos(n)
          const clickable = n.storyId !== undefined
          const card = <TopoNode code={n.code} title={n.title} variant={n.kind === 'battle' ? 'battle' : 'story'} />
          return (
            <div
              key={n.script}
              className="absolute"
              style={{ left: p.x, top: p.y, width: CARD_W }}
              onMouseEnter={(e) => setHover({ n, rect: e.currentTarget.getBoundingClientRect() })}
              onMouseLeave={() => setHover(null)}
            >
              {/* BE 白框：向外扩一圈（-inset-1）、向下包住终局区，垫在主卡后面；
                  游戏内无描边，仅圆角半透明背景；主卡原样摆放不受白框影响 */}
              {n.be !== undefined && n.be.length > 0 && (
                <div className="absolute -inset-1 rounded-card bg-white/10" aria-hidden />
              )}
              {clickable ? (
                <button
                  type="button"
                  onClick={() => {
                    props.onOpen(n.storyId!)
                  }}
                  className="relative block w-full cursor-pointer text-left transition-transform hover:scale-[1.04] focus-visible:outline-2 focus-visible:outline-ss-cyan"
                >
                  {card}
                </button>
              ) : (
                <div className="relative w-full cursor-default opacity-90 [filter:grayscale(0.4)]">{card}</div>
              )}
              {n.be?.map((b) => (
                <div
                  key={b.script}
                  className="relative mt-1"
                  onMouseEnter={(e) => setHover({ n: b, rect: e.currentTarget.getBoundingClientRect() })}
                  onMouseLeave={() => setHover(null)}
                >
                  <BeCard b={b} onOpen={props.onOpen} />
                </div>
              ))}
            </div>
          )
        })}
      </div>
      {hover !== null && <NodeTooltip n={hover.n} rect={hover.rect} />}
    </div>
  )
}

/** 节点详情浮层（Portal，固定定位不被滚动容器裁剪）：预览图 + 编号/关卡名 + 时间 + 介绍 */
function NodeTooltip(props: { n: MainlineNode; rect: DOMRect }) {
  const { n, rect } = props
  // 预览图：该章横幅（banner_avg_chapterX）；09-01-d（第九章 ED 后日谈）特用 chapter9_ed
  const imageUrl =
    n.storyId === 'stm09_01_d'
      ? enneadAssetUrl('banner_avg_chapter9_ed')
      : n.banner !== undefined
        ? enneadAssetUrl(n.banner)
        : null
  const placeAbove = rect.top > 280
  const left = Math.min(Math.max(rect.left + rect.width / 2, 140), window.innerWidth - 140)
  const style: React.CSSProperties = placeAbove
    ? { left, bottom: window.innerHeight - rect.top + 4 }
    : { left, top: rect.bottom + 4 }
  return createPortal(
    <div
      role="tooltip"
      className="fixed z-50 w-48 -translate-x-1/2 rounded-card bg-ss-deep/95 px-2.5 py-2 text-white shadow-pop ring-1 ring-white/20 backdrop-blur-sm"
      style={style}
    >
      {imageUrl !== null && (
        /* 横幅素材 388×164：四边自带 2px 深蓝描边 + 2px 白线，且底部另有 8 行投影留白
           （白线距下缘 12px、距上缘仅 3px，裁剪量不对称）。这里按插图区（源 y≈6~150）
           铺满 16:9 框：h=113.5% 使插图高度对应整框高度，top=-4.1% 把上缘描边白线切掉，
           水平居中后两侧描边自然落在框外 —— 四边描边一起消失。 */
        <div className="relative mb-1.5 aspect-video w-full overflow-hidden rounded-[5px]">
          <img
            src={imageUrl}
            alt=""
            className="absolute left-1/2 top-[-4.1%] h-[113.5%] max-w-none -translate-x-1/2"
          />
        </div>
      )}
      <div className="flex items-baseline gap-1">
        <span className="text-sm font-black text-ss-cyan">{n.code}</span>
        <span className="min-w-0 truncate text-xs font-bold">{n.title}</span>
      </div>
      {n.time !== undefined && (
        <div className="mt-1">
          <TimePill text={n.time} />
        </div>
      )}
      {n.desc !== undefined && n.desc !== '' && (
        <p className="mt-1 text-[13px] leading-snug text-white/80">{n.desc}</p>
      )}
      {n.storyId === undefined && <p className="mt-1 text-10px text-white/50">（无剧本存档）</p>}
    </div>,
    document.body,
  )
}
