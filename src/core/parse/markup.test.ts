// markup 解析的不变量：魔术字剥离、占位符、Ruby、透明包裹、未知标记保字面。
import { describe, expect, it } from 'vitest'

import { parseMarkup, type RtkNode } from '@/core/parse/markup'

/** 把节点树压成可读文本，便于断言"用户最终看到什么"。 */
function flattenText(nodes: RtkNode[]): string {
  let out = ''
  for (const n of nodes) {
    if (n.t === 'text') out += n.v
    else if (n.t === 'br') out += '\n'
    else if (n.t === 'ph') out += '==' + n.key + '=='
    else if (n.t === 'sex') out += '==SEX' + String(n.n) + '=='
    else if (n.t === 'ruby') out += flattenText(n.children)
    else out += flattenText(n.children)
  }
  return out
}

describe('parseMarkup', () => {
  it('剥离演出参数标记，只留正文', () => {
    expect(flattenText(parseMarkup('你好==A1==世界'))).toBe('你好世界')
    expect(flattenText(parseMarkup('停==A-0.5==一下'))).toBe('停一下')
    expect(flattenText(parseMarkup('a==B==b==P==c==Off==d'))).toBe('abcd')
  })

  it('==RT== 转成换行节点', () => {
    const nodes = parseMarkup('上==RT==下')
    expect(nodes.some((n) => n.t === 'br')).toBe(true)
    expect(flattenText(nodes)).toBe('上\n下')
  })

  it('占位符保留为 ph 节点，由调用方按上下文替换', () => {
    const nodes = parseMarkup('我是==PLAYER_NAME==')
    expect(nodes.some((n) => n.t === 'ph' && n.key === 'PLAYER_NAME')).toBe(true)
  })

  it('性别代词保留为 sex 节点并带编号', () => {
    const nodes = parseMarkup('==SEX1==笑了')
    const sex = nodes.find((n) => n.t === 'sex')
    expect(sex).toBeDefined()
    expect(sex !== undefined && sex.t === 'sex' ? sex.n : -1).toBe(1)
  })

  it('Ruby 注音保留本体与注音', () => {
    const nodes = parseMarkup('<r=かみ>神</r>様')
    const ruby = nodes.find((n) => n.t === 'ruby')
    expect(ruby).toBeDefined()
    if (ruby !== undefined && ruby.t === 'ruby') {
      expect(ruby.note).toBe('かみ')
      expect(flattenText(ruby.children)).toBe('神')
    }
  })

  it('空体 Ruby 保留注音（位置型，本体为空）', () => {
    const nodes = parseMarkup('<r=かな></r>')
    const ruby = nodes.find((n) => n.t === 'ruby')
    expect(ruby).toBeDefined()
    if (ruby !== undefined && ruby.t === 'ruby') {
      expect(ruby.note).toBe('かな')
      expect(flattenText(ruby.children)).toBe('')
    }
  })

  it('alpha / margin / b / i 是透明包裹，只留内容', () => {
    expect(flattenText(parseMarkup('<alpha=#80>半透明</alpha>'))).toBe('半透明')
    expect(flattenText(parseMarkup('<b>粗</b><i>斜</i>'))).toBe('粗斜')
    expect(flattenText(parseMarkup('<margin-left=2>缩进</margin-left>'))).toBe('缩进')
  })

  it('size / color / align 保留为带值节点', () => {
    const sized = parseMarkup('<size=30>大</size>')[0]
    expect(sized?.t).toBe('size')
    expect(sized !== undefined && sized.t === 'size' ? sized.v : -1).toBe(30)

    const colored = parseMarkup('<color=#ff0000>红</color>')[0]
    expect(colored?.t).toBe('color')

    const aligned = parseMarkup('<align=center>中</align>')[0]
    expect(aligned?.t).toBe('align')
  })

  it('未知标记按字面保留，不吞字符', () => {
    expect(flattenText(parseMarkup('前<unknown>后'))).toBe('前<unknown>后')
  })
})
