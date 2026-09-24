// 스토리북 토큰 페이지(Tokens.mdx)가 쓰는 부품들. tokens.ts를 직접 읽어 그리므로
// 토큰을 추가하면 이 페이지도 자동으로 늘어난다(손으로 쓴 표 없음).
import { useState, type CSSProperties } from 'react'
import {
  tokens,
  color,
  material,
  type,
  typeRoleMap,
  shadcnMappings,
  flattenAll,
  flattenNode,
  countTokens,
  type FlatToken,
  type TokenSource,
} from './tokens'

const SOURCE_COLOR: Record<TokenSource, string> = {
  HIG: '#007AFF',
  하린: '#FF3B30',
  파생: '#8E8E93',
}

export function SourceTag({ source }: { source: TokenSource }) {
  return (
    <span
      style={{
        display: 'inline-block',
        fontSize: 11,
        fontWeight: 700,
        padding: '2px 7px',
        borderRadius: 999,
        color: '#fff',
        background: SOURCE_COLOR[source],
        whiteSpace: 'nowrap',
      }}
    >
      {source}
    </span>
  )
}

/** 전체 토큰 개수 배지. "토큰 페이지 항목 수 = 원본 항목 수" 확인용. */
export function TokenCount() {
  const total = countTokens()
  const springCount = flattenAll(tokens).filter((t) => t.isSpring).length
  return (
    <p style={{ fontSize: 14, color: '#666' }}>
      원본(<code>tokens.ts</code>) 총 <strong>{total}</strong>개 항목 — CSS 변수 {total - springCount}개 + JS 전용(스프링) {springCount}개.
      이 페이지의 표·견본은 전부 이 숫자에서 자동으로 그려진다.
    </p>
  )
}

const th: CSSProperties = { textAlign: 'left', fontSize: 12, color: '#888', padding: '6px 10px', borderBottom: '1px solid #e5e5ea' }
const td: CSSProperties = { fontSize: 13, padding: '6px 10px', borderBottom: '1px solid #f2f2f7', verticalAlign: 'top' }

/** 어떤 묶음이든 잎 목록을 받아 표로 그리는 공용 표. */
export function LeafTable({ leaves }: { leaves: FlatToken[] }) {
  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', margin: '8px 0 20px' }}>
      <thead>
        <tr>
          <th style={th}>변수</th>
          <th style={th}>라이트</th>
          <th style={th}>다크</th>
          <th style={th}>출처</th>
          <th style={th}>설명</th>
        </tr>
      </thead>
      <tbody>
        {leaves.map((l) => (
          <tr key={l.id}>
            <td style={{ ...td, fontFamily: 'monospace', fontSize: 12 }}>{l.cssVar}</td>
            <td style={{ ...td, fontFamily: 'monospace', fontSize: 12 }}>{String(l.value)}</td>
            <td style={{ ...td, fontFamily: 'monospace', fontSize: 12 }}>{l.dark !== undefined ? String(l.dark) : '—'}</td>
            <td style={td}>
              <SourceTag source={l.source} />
            </td>
            <td style={{ ...td, color: '#444' }}>{l.note}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** 색 견본(라이트/다크 나란히) + 아래 표. */
export function ColorGroupTable({ path, node }: { path: string; node: object }) {
  const leaves = flattenNode(node as never, path)
  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, margin: '12px 0' }}>
        {leaves.map((l) => (
          <div key={l.id} style={{ width: 132, fontSize: 11 }}>
            <div style={{ display: 'flex', height: 40, borderRadius: 8, overflow: 'hidden', border: '1px solid #e5e5ea' }}>
              <div style={{ flex: 1, background: String(l.value) }} title={`라이트 ${l.value}`} />
              <div style={{ flex: 1, background: l.dark !== undefined ? String(l.dark) : String(l.value) }} title={`다크 ${l.dark ?? l.value}`} />
            </div>
            <div style={{ marginTop: 4, fontFamily: 'monospace', color: '#444', wordBreak: 'break-all' }}>{l.cssVar}</div>
            <SourceTag source={l.source} />
          </div>
        ))}
      </div>
      <LeafTable leaves={leaves} />
    </div>
  )
}

/** 간격 막대. */
export function SpacingBars() {
  const leaves = flattenNode(tokens.space as never, 'space')
  const max = Math.max(...leaves.map((l) => parseFloat(String(l.value)) || 0))
  return (
    <div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, margin: '12px 0' }}>
        {leaves.map((l) => {
          const px = parseFloat(String(l.value)) || 0
          return (
            <div key={l.id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 130, fontFamily: 'monospace', fontSize: 12 }}>{l.cssVar}</div>
              <div style={{ height: 14, width: `${(px / max) * 240}px`, background: '#007AFF', borderRadius: 4 }} />
              <div style={{ fontSize: 12, color: '#666' }}>{l.value}</div>
              <SourceTag source={l.source} />
            </div>
          )
        })}
      </div>
      <LeafTable leaves={leaves} />
    </div>
  )
}

/** 글자 크기 단계. 실제 크기로 미리보기 + 표. */
export function TypeSpecimen() {
  const steps = Object.keys(type).filter((k) => k !== 'fontFamily' && k !== 'inputMinSize') as (keyof typeof type)[]
  const leaves = flattenNode(type as never, 'type')
  return (
    <div>
      <div style={{ margin: '12px 0' }}>
        {steps.map((step) => {
          const t = type[step] as { size: { value: string }; lineHeight: { value: string }; tracking: { value: string }; weight: { value: number } }
          const role = Object.entries(typeRoleMap).find(([, v]) => v.step === step)?.[0]
          return (
            <div key={step} style={{ display: 'flex', alignItems: 'baseline', gap: 14, padding: '8px 0', borderBottom: '1px solid #f2f2f7' }}>
              <div style={{ width: 110, fontSize: 12, color: '#888', fontFamily: 'monospace' }}>
                {step}
                {role ? <div style={{ color: '#007AFF' }}>= {role}</div> : null}
              </div>
              <div
                style={{
                  fontFamily: 'var(--type-font-family, -apple-system, sans-serif)',
                  fontSize: t.size.value,
                  lineHeight: t.lineHeight.value,
                  letterSpacing: t.tracking.value,
                  fontWeight: t.weight.value,
                }}
              >
                지도에서 노가리 까기 좋은 곳
              </div>
              <div style={{ fontSize: 11, color: '#aaa', whiteSpace: 'nowrap' }}>
                {t.size.value} / {t.lineHeight.value} / {t.tracking.value} / {t.weight.value}
              </div>
            </div>
          )
        })}
      </div>
      <LeafTable leaves={leaves} />
    </div>
  )
}

/** 역할 매핑(h3=카드 장소 이름 등). */
export function TypeRoleTable() {
  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', margin: '8px 0 20px' }}>
      <thead>
        <tr>
          <th style={th}>와이어프레임 역할</th>
          <th style={th}>실제 단계</th>
          <th style={th}>쓰임</th>
        </tr>
      </thead>
      <tbody>
        {Object.entries(typeRoleMap).map(([role, v]) => (
          <tr key={role}>
            <td style={{ ...td, fontFamily: 'monospace' }}>{role}</td>
            <td style={{ ...td, fontFamily: 'monospace' }}>{v.step}</td>
            <td style={td}>{v.note}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

const STRIPE_BG =
  'repeating-linear-gradient(45deg, #d9d9de 0 10px, #b9b9c0 10px 20px)'

/** 유리(재질) 패널 견본. 지도 대신 줄무늬 배경 위에 올려서 흐림·테두리를 눈으로 본다. */
export function GlassSpecimen() {
  const tiers = ['ultraThin', 'thin', 'regular', 'thick'] as const
  const [dark, setDark] = useState(false)
  return (
    <div>
      <label style={{ fontSize: 12, display: 'flex', gap: 6, alignItems: 'center', marginBottom: 8 }}>
        <input type="checkbox" checked={dark} onChange={(e) => setDark(e.target.checked)} /> 다크 값으로 보기
      </label>
      <div
        style={{
          display: 'flex',
          gap: 16,
          padding: 20,
          borderRadius: 12,
          background: STRIPE_BG,
        }}
      >
        {tiers.map((tier) => {
          const m = material[tier] as { blur: { value: string; dark?: string }; background: { value: string; dark?: string }; border: { value: string; dark?: string } }
          return (
            <div
              key={tier}
              style={{
                width: 110,
                height: 90,
                borderRadius: 14,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 12,
                color: dark ? '#fff' : '#1c1c1e',
                backdropFilter: `blur(${dark ? m.blur.dark ?? m.blur.value : m.blur.value})`,
                WebkitBackdropFilter: `blur(${dark ? m.blur.dark ?? m.blur.value : m.blur.value})`,
                background: dark ? m.background.dark ?? m.background.value : m.background.value,
                border: `1px solid ${dark ? m.border.dark ?? m.border.value : m.border.value}`,
              }}
            >
              {tier}
            </div>
          )
        })}
      </div>
      <LeafTable leaves={flattenNode(material as never, 'material')} />
    </div>
  )
}

/** 모서리 견본. */
export function RadiusSpecimen() {
  const leaves = flattenNode(tokens.radius as never, 'radius')
  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, margin: '12px 0' }}>
        {leaves.map((l) => (
          <div key={l.id} style={{ textAlign: 'center', fontSize: 11 }}>
            <div style={{ width: 72, height: 56, background: '#e5e5ea', borderRadius: String(l.value) }} />
            <div style={{ marginTop: 4, fontFamily: 'monospace' }}>{l.cssVar}</div>
          </div>
        ))}
      </div>
      <LeafTable leaves={leaves} />
    </div>
  )
}

/** 그림자 견본. */
export function ShadowSpecimen() {
  const leaves = flattenNode(tokens.shadow as never, 'shadow')
  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 28, margin: '20px 12px' }}>
        {leaves.map((l) => (
          <div key={l.id} style={{ textAlign: 'center', fontSize: 11 }}>
            <div style={{ width: 90, height: 60, background: '#fff', borderRadius: 12, boxShadow: String(l.value) }} />
            <div style={{ marginTop: 10, fontFamily: 'monospace' }}>{l.cssVar}</div>
          </div>
        ))}
      </div>
      <LeafTable leaves={leaves} />
    </div>
  )
}

/** 움직임: 지속시간·이징 표 + 스프링 값(JS 전용) 표. */
export function MotionSpecimen() {
  const all = flattenAll({ motion: tokens.motion })
  const springs = all.filter((l) => l.isSpring)
  const rest = all.filter((l) => !l.isSpring)
  return (
    <div>
      <LeafTable leaves={rest} />
      <p style={{ fontSize: 13, color: '#666', marginTop: -8 }}>
        스프링 값(motion 라이브러리 전용, CSS 변수 없음):
      </p>
      <table style={{ width: '100%', borderCollapse: 'collapse', margin: '8px 0 20px' }}>
        <thead>
          <tr>
            <th style={th}>이름</th>
            <th style={th}>값</th>
            <th style={th}>출처</th>
            <th style={th}>설명</th>
          </tr>
        </thead>
        <tbody>
          {springs.map((s) => (
            <tr key={s.id}>
              <td style={{ ...td, fontFamily: 'monospace' }}>{s.id}</td>
              <td style={{ ...td, fontFamily: 'monospace', fontSize: 12 }}>{s.value}</td>
              <td style={td}>
                <SourceTag source={s.source} />
              </td>
              <td style={td}>{s.note}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** 크기 견본: 폭·높이가 있는 값은 박스로, 나머지는 표만. */
export function SizeSpecimen() {
  const leaves = flattenNode(tokens.size as never, 'size')
  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end', margin: '12px 0' }}>
        {leaves
          .filter((l) => parseFloat(String(l.value)) <= 140)
          .map((l) => (
            <div key={l.id} style={{ textAlign: 'center', fontSize: 10 }}>
              <div
                style={{
                  width: Math.min(parseFloat(String(l.value)) || 20, 140),
                  height: Math.min(parseFloat(String(l.value)) || 20, 140),
                  background: '#e5e5ea',
                  borderRadius: 8,
                  margin: '0 auto',
                }}
              />
              <div style={{ marginTop: 4, fontFamily: 'monospace' }}>{l.cssVar}</div>
            </div>
          ))}
      </div>
      <LeafTable leaves={leaves} />
    </div>
  )
}

/** shadcn 변수 -> 애플 토큰 연결표. */
export function ShadcnMappingTable() {
  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', margin: '8px 0 20px' }}>
      <thead>
        <tr>
          <th style={th}>shadcn 변수</th>
          <th style={th}>애플 토큰</th>
          <th style={th}>설명</th>
        </tr>
      </thead>
      <tbody>
        {shadcnMappings.map((m) => (
          <tr key={m.shadcnVar}>
            <td style={{ ...td, fontFamily: 'monospace' }}>{m.shadcnVar}</td>
            <td style={{ ...td, fontFamily: 'monospace' }}>{m.appleVar}</td>
            <td style={td}>{m.note}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export { color }
