import { GamePanel } from '@/core/ui/primitives/panel'

export function SearchPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-lg text-ss-text">全文检索</h1>
      <GamePanel className="p-6 text-sm text-ss-text-dim">
        Phase 3 实现：本地建立句级倒排索引（Web Worker + IndexedDB），命中任意台词可跳转回放。
      </GamePanel>
    </div>
  )
}
