import { useState, type ReactNode } from 'react'

import { enneadAssetUrl } from '@/core/assets/cdn'

/**
 * 从 ennead 素材 API 按名加载一张图片（url = enneadAssetUrl(name)）。
 * 素材缺失（ennead 404）或网络失败时，`onError` 触发回退，改渲染 `fallback`。
 * 这样首页 / 顶栏可以直接引用游戏素材而不必把图片打进仓库——软件不内置任何游戏数据。
 *
 * 不新增任何 `rounded-*` / `text-*` / `shadow-*` 自定义令牌：尺寸、圆角、投影都由调用方
 * 用已登记令牌通过 `className` 传入，故无需改动 src/lib/cn.ts 的 twMerge 登记（docs/ui-spec.md §11）。
 */
export interface AssetImageProps {
  /** ennead friendlyName（不含扩展名） */
  name: string
  alt?: string
  className?: string
  /** 图片不可用时的兜底节点（如对应功能的 Lucide 图标）。缺省则整块不渲染 */
  fallback?: ReactNode
}

export function AssetImage({ name, alt = '', className, fallback = null }: AssetImageProps) {
  const [failed, setFailed] = useState(false)
  if (failed) return <>{fallback}</>
  return (
    <img
      src={enneadAssetUrl(name)}
      alt={alt}
      loading="lazy"
      draggable={false}
      onError={() => setFailed(true)}
      className={className}
    />
  )
}
