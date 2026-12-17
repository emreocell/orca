import { codexRelayContinuedItemId } from '../../app-server/codex-relay-item-continuation'
import { codexStructuredItemKey } from '../items/codex-structured-item-stream-bounds'
import type { CodexThreadItem } from '../items/codex-thread-item-identity'
import type { CodexActiveJournalItem } from './codex-structured-journal-contracts'

/** Codex parses a reply's end apart from its start, so a provider that sends no or changing item ids
 *  ends a streamed reply under another id: that end settles the turn's one streaming reply. */
export function codexStreamedReplyEnd(
  activeItems: ReadonlyMap<string, CodexActiveJournalItem>,
  threadId: string,
  turnId: string | null,
  item: CodexThreadItem
): CodexThreadItem {
  if (
    item.type !== 'agentMessage' ||
    !turnId ||
    codexRelayContinuedItemId(item.id) !== null ||
    activeItems.has(codexStructuredItemKey(threadId, item.id))
  ) {
    return item
  }
  const streaming = [...activeItems.values()].filter(
    (active) =>
      active.threadId === threadId &&
      active.turnId === turnId &&
      active.item.type === 'agentMessage' &&
      codexRelayContinuedItemId(active.item.id) === null
  )
  return streaming.length === 1 ? { ...item, id: streaming[0]!.item.id } : item
}
