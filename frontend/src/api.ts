import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { EventRow, Session } from './domain'
import { running, terminal } from './domain'

export type MessagePacket = { event: EventRow; receivedAt: number }
const noPackets: MessagePacket[] = []

export const prefix = '/api/v1'
export const imageUrl = (id: string) => `${prefix}/images/${id}/preview`
export const sampleUrl = (id: string) => `${prefix}/datasets/${id}/preview`
export const downloadUrl = (id: string, acknowledge = false) => `${prefix}/images/${id}/download?acknowledge=${acknowledge}`

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(prefix + path, {
    ...init,
    headers: init?.body instanceof FormData ? init.headers : { 'Content-Type': 'application/json', ...init?.headers },
  })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    if (Array.isArray(body.detail)) {
      throw new Error(body.detail.map((error: { loc: string[]; msg: string }) => `${error.loc.slice(1).join('.')}: ${error.msg}`).join(' · '))
    }
    throw new Error(typeof body.detail === 'string' ? body.detail : `Request failed (${response.status}).`)
  }
  return response.json() as Promise<T>
}

export const post = <T>(path: string, value?: unknown) =>
  api<T>(path, { method: 'POST', body: value === undefined ? undefined : JSON.stringify(value) })

export function useApi<T>(path: string, enabled = true) {
  return useQuery({ queryKey: [path], queryFn: () => api<T>(path), enabled, retry: 1 })
}

export function useSession(id?: string) {
  const path = `/sessions/${id}`
  return useQuery({
    queryKey: [path], queryFn: () => api<Session>(path), enabled: Boolean(id),
    refetchOnMount: 'always', staleTime: 0, retry: 1,
  })
}

export function mergeEvents(before: EventRow[], incoming: EventRow[]): EventRow[] {
  const bySequence = new Map(before.map((event) => [event.sequence, event]))
  incoming.forEach(event => bySequence.set(event.sequence, event))
  return [...bySequence.values()].sort((first, second) => first.sequence - second.sequence)
}

export function useTimeline(id: string | undefined, status: string | undefined) {
  const [data, setData] = useState<{ id: string; events: EventRow[] }>()
  const [messages, setMessages] = useState<{ id: string; items: MessagePacket[] }>()
  const [connection, setConnection] = useState('Loading')
  const query = useQueryClient()
  const isRunning = status !== undefined && running.has(status)
  const isTerminal = status !== undefined && terminal.has(status)
  useEffect(() => {
    if (!id || !status) return
    let stopped = false
    let socket: WebSocket | undefined
    let timeout: ReturnType<typeof setTimeout> | undefined
    let after = 0
    let complete = false
    let reconnect = 0
    const merge = (items: EventRow[]) => {
      if (!items.length || stopped) return
      setData(old => ({ id, events: mergeEvents(old?.id === id ? old.events : [], items) }))
      after = Math.max(after, ...items.map(event => event.sequence))
      if (items.some(event => ['SESSION_COMPLETED', 'SESSION_UNMET', 'SESSION_FAILED', 'SESSION_CANCELLED'].includes(event.type))) {
        complete = true
        setConnection('Recorded')
        void query.invalidateQueries({ queryKey: [`/sessions/${id}`] })
      }
    }
    const readMissed = async () => {
      let page: EventRow[]
      do {
        page = await api<EventRow[]>(`/sessions/${id}/events?after=${after}`)
        merge(page)
      } while (page.length === 500 && !stopped)
    }
    const connect = async () => {
      try {
        await readMissed()
        if (stopped) return
        if (isTerminal || complete || !isRunning) { setConnection(isTerminal || complete ? 'Recorded' : 'Ready'); return }
        const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:'
        socket = new WebSocket(`${scheme}//${location.host}/ws/v1/sessions/${id}?after=${after}`)
        socket.onopen = () => { reconnect = 0; setConnection('Live') }
        socket.onmessage = ({ data: raw }) => {
          const event = JSON.parse(raw) as EventRow
          if (event.type === 'HEARTBEAT') return
          if (event.sequence > after + 1) {
            socket?.close()
            return
          }
          if (event.sequence > after && ['MESSAGE_SENT', 'MESSAGE_RECEIVED'].includes(event.type)) {
            const packet = { event, receivedAt: Date.now() }
            setMessages(previous => ({ id, items: [...(previous?.id === id ? previous.items : []), packet].slice(-24) }))
          }
          merge([event])
        }
        socket.onclose = () => {
          if (!stopped && !complete) {
            setConnection('Reconnecting')
            timeout = setTimeout(() => void connect(), Math.min(5000, 500 * 2 ** reconnect++))
          }
        }
      } catch {
        if (!stopped) {
          setConnection('Reconnecting')
          timeout = setTimeout(() => void connect(), Math.min(5000, 500 * 2 ** reconnect++))
        }
      }
    }
    void connect()
    return () => { stopped = true; clearTimeout(timeout); socket?.close() }
  }, [id, isRunning, isTerminal, query, status])
  return { events: data?.id === id ? data?.events ?? [] : [], connection,
    messages: messages?.id === id ? messages?.items ?? noPackets : noPackets }
}
