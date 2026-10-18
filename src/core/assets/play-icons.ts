/**
 * 心链播放控制条的图标。
 *
 * 用 `lucide-react`（项目已依赖，`components/ui/select.tsx` 也在用），
 * **不再走 ennead 素材 API**：
 * - 素材 API 里那批图标是为游戏原生 UI 设计的位图（白色/青色、含烘焙阴影），
 *   缩放后线条发虚，且存在「文件名与内容错位」的坑
 *   （`btn_avg_quickplay_x1.png` 画的其实是 x2、`x2` 画的是 x4，且根本没有 x1）；
 * - 控制条是本工具自有的交互（游戏内没有这套按钮），用矢量图标更清晰、可控，
 *   也不必为几个小图标多打一次网络请求。
 */
import { ArrowRight, ChevronsRight, Pause, Play, RotateCcw } from 'lucide-react'

/** 播放 / 暂停（按 playing 二选一） */
export const IconPlay = Play
export const IconPause = Pause
/**
 * 步进到下一句：右箭头 `→`（ArrowRight）。
 *
 * 用户口径的"带线"= **箭头尾部有横线**（即完整的箭头形，不是裸尖角 ChevronRight，
 * 也不是 ArrowRightToLine 那种"箭头前方竖线"）。
 */
export const IconStep = ArrowRight
/** 从头发送 / 重播 */
export const IconReplay = RotateCcw
/**
 * 快进到底（跳过）：双箭头 ChevronsRight。
 *
 * 不用 SkipForward（▶|）——它与步进的 ArrowRightToLine（→|）都是"实心三角/箭头 + 竖线"，
 * 并排看几乎一样（用户反馈过）。双箭头与单箭头形状区分明显。
 */
export const IconSkip = ChevronsRight
