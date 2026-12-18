import { describe, expect, it } from 'vitest'
import { mergeEvents } from './api'
import type { EventRow } from './domain'

function event(sequence: number): EventRow {
  return { id: String(sequence), session_id: 'sample', sequence, timestamp: '2026-12-14T00:00:00Z',
    type: 'OBSERVATION', agent_id: 'analysis', iteration: 1, correlation_id: null,
    source: 'automated_fixture', summary: 'Observed image', payload: {} }
}

describe('event reconciliation', () => {
  it('deduplicates replayed events and orders gaps by the persisted sequence', () => {
    expect(mergeEvents([event(1), event(3)], [event(4), event(2), event(3)]).map(row => row.sequence))
      .toEqual([1, 2, 3, 4])
  })
})
