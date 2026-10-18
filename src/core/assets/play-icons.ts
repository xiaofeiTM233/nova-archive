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
import { ArrowRightToLine, Pause, Play, RotateCcw, SkipForward } from 'lucide-react'

/** 播放 / 暂停（按 playing 二选一） */
export const IconPlay = Play
export const IconPause = Pause
/**
 * 步进到下一句：带竖线的右箭头（ArrowRightToLine）。
 *
 * 与「跳过」的 SkipForward（三角形+竖线）形状不同——一个是箭头、一个是三角，
 * 并排不会混；也比纯 ChevronRight 更能表达"前进到下一句"。
 */
export const IconStep = ArrowRightToLine
/** 从头发送 / 重播 */
export const IconReplay = RotateCcw
/** 快进到底（跳过） */
export const IconSkip = SkipForward
