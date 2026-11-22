import { enneadAssetUrl } from '@/core/assets/cdn'
import { cn } from '@/lib/cn'

/**
 * `banner_*` 卡面素材（388×164）是**带硬边框的卡面**（描边 + 白线 + 底部投影留白），直接铺会露出一圈框；裁法照抄线路图 `NodeTooltip` 那一套（放大到 113.5% 再上移 4.1%），纵向比例只跟框高有关，任意宽高比的画框通用。
 * 像素实测只用来解释「为什么必须放大裁掉边框」，不是让你据此重算公式（按像素另算过 `calc(103.7%/112.3%)`，线路图反而露了白边）。
 */

// 放大到 113.5% 后上移 4.1%，上下边框一起出框
const BANNER_H_FRAC = 113.5
const BANNER_TOP_FRAC = -4.1

export interface BannerImageProps {
  // ennead friendlyName（`banner_*` 素材名，不含扩展名）
  asset: string
  alt?: string
  className?: string
  // 缺省不写 `loading`（浮层是 hover 才出现的，小图随用随取）
  loading?: 'lazy' | 'eager'
  /** 素材加载失败时的回调（浮层用它改用兜底图） */
  onError?: () => void
  /**
   * 裁法：`framed`（缺省）= 带硬边框的卡面，按上面那套放大裁切露出框；
   * `cover` = 满幅插画（如 `outfit_*_d`），铺满画框，素材自带的透明边裁掉。
   */
  fit?: 'framed' | 'cover'
}

/**
 * 一张按「卡面裁法」渲染的 `banner_*` 图。
 * 必须放在 `relative` + `overflow-hidden` 的画框里：画框底色用实心 `--color-ss-deep`，圆角处素材盖不满，靠底色兜底才不透底。
 */
export function BannerImage(props: BannerImageProps) {
  if (props.fit === 'cover') {
    return (
      <img
        src={enneadAssetUrl(props.asset)}
        alt={props.alt ?? ''}
        loading={props.loading}
        draggable={false}
        onError={props.onError}
        // 满幅插画（`outfit_*_d`）四边与四角的 alpha 不是满值：外沿留白 2px、四角圆角半径约 7px（逐像素实测）。
        // 直接铺会在画面四周留一圈画框底色的细边（看着像“海报镶了白边”），所以放大 5% 把透明边推出画框。
        className={cn('absolute inset-0 size-full scale-[1.05] object-cover', props.className)}
      />
    )
  }
  return (
    <img
      src={enneadAssetUrl(props.asset)}
      alt={props.alt ?? ''}
      loading={props.loading}
      draggable={false}
      onError={props.onError}
      className={cn('absolute left-1/2 block max-w-none -translate-x-1/2', props.className)}
      style={{ top: `${BANNER_TOP_FRAC}%`, height: `${BANNER_H_FRAC}%` }}
    />
  )
}
