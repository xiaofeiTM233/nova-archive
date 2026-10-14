/**
 * 素材源（ennead API）：所有游戏素材统一从 api.ennead.cc/stella/assets/{friendlyName}.png 加载。
 * friendlyName 为素材名（不含扩展名，统一 .png 提供），存在性校验依赖 catalog.ts 静态清单。
 */

export const ENNEAD_ASSET_BASE = 'https://api.ennead.cc/stella/assets/'

/** 拼接 ennead 素材 URL（friendlyName 可不含扩展名，自动补 .png） */
export function enneadAssetUrl(name: string): string {
  return ENNEAD_ASSET_BASE + encodeURIComponent(name.endsWith('.png') ? name : name + '.png')
}

/** ennead characters 接口（角色 id → 头像映射用） */
export const ENNEAD_CHARACTERS_URL = 'https://api.ennead.cc/stella/characters'
