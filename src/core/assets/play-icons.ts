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
import { ChevronRight, FastForward, Pause, Play, RotateCcw, SkipForward } from 'lucide-react'

/** 播放 / 暂停（按 playing 二选一） */
export const IconPlay = Play
export const IconPause = Pause
/**
 * 步进到下一句。
 * 用单箭头（ChevronRight）而不是 StepForward——后者是「三角形+竖线」，
 * 与「跳过」的 SkipForward 几乎同形，并排放在一起分不清。
 */
export const IconStep = ChevronRight
/** 从头发送 / 重播 */
export const IconReplay = RotateCcw
/** 快进到底（跳过） */
export const IconSkip = SkipForward
/**
 * 倍速（双三角示意"加速"；档位数字由调用方渲染）。
 * 不用 ChevronsRight（双箭头）——与步进的单箭头 ChevronRight 太像。
 */
export const IconSpeed = FastForward
