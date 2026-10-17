/**
 * 心链手机界面用到的游戏原生精灵（Unity SpriteAtlas 切图）。
 *
 * 数据结构来自 AssetRipper 导出工程里每个精灵的 `.asset`（YAML `Sprite`）：
 * `m_Rect{width,height}` 与 `m_Border{x=左, y=下, z=右, w=上}`（单位＝精灵像素）。
 * 精灵本体不在仓库内，运行时按名字走素材 API：api.ennead.cc/stella/assets/{name}.png。
 * border 全 0 表示该精灵不是九宫格，按普通图片使用。
 *
 * 更新方式：重跑解包元数据后手动补录（与 catalog.ts 同策略）。
 */

export interface UiSprite {
  /** 精灵名 = 素材 API 文件名（enneadAssetUrl 会自动补 .png） */
  name: string
  /** 精灵原始像素尺寸 */
  width: number
  height: number
  /** 九宫格边界：左 下 右 上（px，Unity m_Border） */
  border: [number, number, number, number]
}

/**
 * 精灵显示缩放：目标边框宽度 = 原始边框 × 本系数。
 *
 * 这个系数同时决定了**九宫格圆角大小**和**内容内边距**（border-image 的 border-width 二者合一）。
 * 精灵的 m_Border 把柔和阴影也算进去了（如 db_avg_phone_chat_1 上下各 40、精灵总高仅 106），
 * 所以直接按 1.0 或 0.5 用会得到远超视觉留白的内边距、气泡被撑胖。
 * 按实机截图反推：单行气泡高 ≈ 字号(14px) 的 2.4 倍 ≈ 34px，其中上下内边距各 ≈ 6px
 * → 6 / 40 ≈ 0.15。观感要更大/更小，只改这一个数即可。
 */
export const UI_SPRITE_SCALE = 0.32

export const UI_SPRITES: Record<string, UiSprite> = {
  /* ---- 聊天气泡 ---- */
  db_phone_chat_1: { name: 'db_phone_chat_1', width: 116, height: 104, border: [30, 38, 44, 40] },
  db_phone_chat_2: { name: 'db_phone_chat_2', width: 112, height: 104, border: [38, 38, 37, 38] },
  db_avg_phone_chat_1: { name: 'db_avg_phone_chat_1', width: 101, height: 106, border: [44, 40, 44, 40] },
  db_avg_phone_chat_2: { name: 'db_avg_phone_chat_2', width: 93, height: 106, border: [36, 40, 44, 40] },
  db_avg_phonethink: { name: 'db_avg_phonethink', width: 153, height: 139, border: [70, 32, 30, 63] },
  db_common_bubblearrow: { name: 'db_common_bubblearrow', width: 28, height: 16, border: [0, 0, 0, 0] },

  /* ---- 按钮 / 胶囊 ---- */
  btn_phone_list: { name: 'btn_phone_list', width: 175, height: 72, border: [40, 0, 40, 0] },
  btn_phone_list_press: { name: 'btn_phone_list_press', width: 175, height: 72, border: [42, 0, 39, 0] },
  btn_phone_close: { name: 'btn_phone_close', width: 76, height: 82, border: [0, 0, 0, 0] },
  zs_phone_dark: { name: 'zs_phone_dark', width: 129, height: 34, border: [0, 0, 0, 0] },
  zs_phone_light: { name: 'zs_phone_light', width: 129, height: 34, border: [0, 0, 0, 0] },
  tab_favor_phone_02: { name: 'tab_favor_phone_02', width: 152, height: 46, border: [26, 0, 23, 0] },
  db_avg_phone_3: { name: 'db_avg_phone_3', width: 116, height: 74, border: [47, 0, 47, 0] },

  /* ---- 选项面板（对照 Avg_5_Phone.prefab：btnSelection>imgBg=选项底、imgSelect=选中标记） ---- */
  db_phone_chat_3: { name: 'db_phone_chat_3', width: 71, height: 80, border: [16, 16, 16, 16] },
  choose_common_1: { name: 'choose_common_1', width: 100, height: 102, border: [49, 50, 49, 50] },

  /* ---- 「正在输入」三点（游戏用 zs_phone_point 叠三枚） ---- */
  zs_phone_point: { name: 'zs_phone_point', width: 18, height: 18, border: [0, 0, 0, 0] },

  /* ---- 头像框 / 分隔线 ---- */
  kuang_vestige_head: { name: 'kuang_vestige_head', width: 166, height: 166, border: [79, 0, 79, 0] },
  zs_common_line_6px: { name: 'zs_common_line_6px', width: 20, height: 10, border: [4, 0, 4, 0] },

  /* ---- 图标（非九宫格） ---- */
  icon_phone_pin: { name: 'icon_phone_pin', width: 49, height: 49, border: [0, 0, 0, 0] },
  icon_phone_pinned: { name: 'icon_phone_pinned', width: 51, height: 52, border: [0, 0, 0, 0] },
  icon_phone_search: { name: 'icon_phone_search', width: 38, height: 39, border: [0, 0, 0, 0] },
  icon_phone_new: { name: 'icon_phone_new', width: 49, height: 49, border: [0, 0, 0, 0] },
  icon_phone_list_1: { name: 'icon_phone_list_1', width: 37, height: 30, border: [0, 0, 0, 0] },
  icon_phone_done: { name: 'icon_phone_done', width: 49, height: 49, border: [0, 0, 0, 0] },
  icon_phone_ing: { name: 'icon_phone_ing', width: 49, height: 49, border: [0, 0, 0, 0] },

  /* ---- 联系人 / 朋友卡零件 ---- */
  db_friend_frame: { name: 'db_friend_frame', width: 88, height: 58, border: [43, 28, 43, 28] },
  db_friend_head: { name: 'db_friend_head', width: 52, height: 55, border: [19, 20, 19, 21] },
  db_friend_name_1: { name: 'db_friend_name_1', width: 72, height: 33, border: [18, 0, 18, 0] },
  db_friend_bluedi: { name: 'db_friend_bluedi', width: 84, height: 209, border: [58, 0, 18, 0] },
  zs_phone_card_2: { name: 'zs_phone_card_2', width: 53, height: 58, border: [26, 29, 26, 28] },
}
