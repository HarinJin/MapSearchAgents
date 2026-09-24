// 지도 화면 조립도(스토리북 문서 페이지 Assembly.mdx)가 쓰는 표시 부품.
// registry.ts(componentRegistry)의 parent/slot 필드를 읽어 트리를 그린다 — 손으로 쓴 표가
// 아니라 대장이 바뀌면 이 페이지도 같이 바뀐다.
//
// src/tokens/TokenTable.tsx(토큰 페이지 전용 표시 부품)와 같은 자리 — 실제 화면 부품이
// 아니라 스토리북 문서 전용이라 src/components(check:orphans 대상)가 아니라 여기(screens)에 둔다.

import type { ComponentRegistryEntry } from '@/components/registry'

function childrenOf(entries: ComponentRegistryEntry[], parentName: string): ComponentRegistryEntry[] {
  return entries.filter((e) => e.parent === parentName)
}

const OWNER_LABEL: Record<ComponentRegistryEntry['owner'], string> = {
  A: 'A(foundation·shell·search·answer·history)',
  B: 'B(results·place·guide)',
  C: 'C(map-layer·map-control·route·agent)',
}

function Node({ entries, entry }: { entries: ComponentRegistryEntry[]; entry: ComponentRegistryEntry }) {
  const kids = childrenOf(entries, entry.name)
  return (
    <li style={{ marginBottom: 4 }}>
      <span style={{ fontFamily: 'monospace', fontSize: 13 }}>
        <b>{entry.name}</b>
      </span>{' '}
      <span style={{ color: 'var(--color-label-tertiary)', fontSize: 11 }}>
        {entry.group} · {entry.owner}
        {entry.slot ? ` · 자리:${entry.slot}` : ''}
      </span>
      <div style={{ color: 'var(--color-label-secondary)', fontSize: 11, marginLeft: 2 }}>{entry.briefElement}</div>
      {kids.length > 0 ? (
        <ul style={{ marginLeft: 18, paddingLeft: 12, borderLeft: '1px solid var(--color-separator)' }}>
          {kids.map((k) => (
            <Node key={k.name} entries={entries} entry={k} />
          ))}
        </ul>
      ) : null}
    </li>
  )
}

export interface AssemblyTreeProps {
  entries: ComponentRegistryEntry[]
}

/**
 * MapScreen을 뿌리로 한 조립 트리. parent가 'MapScreen'인 항목은 MapScreen.tsx가 직접
 * import해서 그 자리에 놓은 부품(예: ShellOverlayFrame·SearchDock·AgentStage·ResultsSwipeDeck)
 * 이고, 그 아래로 이어지는 항목은 그 부품이 안에서 또 부르는 부품이다(예: AgentStage 아래
 * AgentCharacter·AgentBubble). MapLayer*는 MapStage의 children으로만 동작해 MapStage 아래 있다.
 */
export function AssemblyTree({ entries }: AssemblyTreeProps) {
  const roots = childrenOf(entries, 'MapScreen')
  const standalone = entries.filter((e) => e.parent === null)

  return (
    <div>
      <ul>
        <li>
          <span style={{ fontFamily: 'monospace', fontSize: 14 }}>
            <b>MapScreen</b>
          </span>{' '}
          <span style={{ color: 'var(--color-label-tertiary)', fontSize: 11 }}>
            src/screens/MapScreen.tsx (화면 조립, 대장에는 없음)
          </span>
          <ul style={{ marginLeft: 18, paddingLeft: 12, borderLeft: '1px solid var(--color-separator)' }}>
            {roots.map((r) => (
              <Node key={r.name} entries={entries} entry={r} />
            ))}
          </ul>
        </li>
      </ul>

      {standalone.length > 0 ? (
        <>
          <h4>어디에도 매이지 않음 (parent: null) — foundation 원본, 부품 안에서 골라 씀</h4>
          <ul>
            {standalone.map((s) => (
              <Node key={s.name} entries={entries} entry={s} />
            ))}
          </ul>
        </>
      ) : null}
    </div>
  )
}

export function AssemblyStats({ entries }: AssemblyTreeProps) {
  const byOwner: Record<ComponentRegistryEntry['owner'], number> = { A: 0, B: 0, C: 0 }
  for (const e of entries) byOwner[e.owner] += 1
  return (
    <ul>
      <li>전체 부품 {entries.length}개</li>
      {(Object.keys(byOwner) as ComponentRegistryEntry['owner'][]).map((owner) => (
        <li key={owner}>
          {OWNER_LABEL[owner]}: {byOwner[owner]}개
        </li>
      ))}
    </ul>
  )
}
