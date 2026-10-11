/**
 * 检索索引 Worker —— 把「Beat 提取 + 文本清洗」移出主线程，避免 596 篇建索引时的卡顿。
 * 协议（请求-响应，逐批）：
 *   主 → { type: 'batch', items: [{ ref, commands, speakerNames }] }
 *   Worker → { type: 'batchDone', docs }
 */
import type { SearchDoc, StoryCommand, StoryRef } from '@/core/data/types'
import { extractDocs } from '@/core/passes/beats'

interface BatchItem {
  ref: StoryRef
  commands: StoryCommand[]
  speakerNames: Record<string, string>
}

self.onmessage = (e: MessageEvent): void => {
  const msg = e.data as { type: 'batch'; items: BatchItem[] }
  if (msg.type !== 'batch') return
  const docs: SearchDoc[] = []
  for (const it of msg.items) {
    docs.push(...extractDocs(it.ref, it.commands, it.speakerNames))
  }
  self.postMessage({ type: 'batchDone', docs })
}
