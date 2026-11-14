import { Link } from 'react-router-dom'

import { GamePanel } from '@/core/ui/primitives/game-panel'
import { PageBanner } from '@/core/ui/primitives/page-banner'

/**
 * 数据源未就绪时的占位面板。
 *
 * `title` 用于让「整页早返回」的调用方仍然显示页首标题条——否则这些页面在无数据源时
 * 页头会整条消失，与本页有数据时的布局不一致。在页面内部（已有 PageBanner 的
 * MainlinePage / GraphPage）条件渲染本组件时不要传 title，否则会出现两条标题。
 */
export function NeedSource({ error, status, title }: { error: string | null; status: string; title?: string }) {
  return (
    <div className={title !== undefined ? 'space-y-4' : undefined}>
      {title !== undefined && <PageBanner title={title} />}
      <GamePanel className="p-6 text-center">
        {status === 'error' ? (
          <>
            <p className="text-sm font-bold text-red-400">数据源加载失败</p>
            <pre className="mt-2 max-h-44 overflow-auto whitespace-pre-wrap rounded-card bg-ss-deep/60 p-2.5 text-left text-xs leading-relaxed text-red-300">
              {error ?? '未知错误'}
            </pre>
          </>
        ) : status === 'loading' ? (
          <p className="text-sm text-ss-ink-soft">正在连接数据源…</p>
        ) : (
          <p className="text-sm text-ss-ink-soft">尚未配置数据源。</p>
        )}
        <Link
          to="/settings"
          className="mt-3 inline-block rounded-game border border-ss-primary/70 px-4 py-2 text-sm text-ss-primary hover:border-ss-primary"
        >
          去配置 →
        </Link>
      </GamePanel>
    </div>
  )
}
