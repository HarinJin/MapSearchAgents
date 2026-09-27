// 토큰 원본(SSOT). 값을 여기서만 고친다.
//
// 이 파일에서 CSS 변수(라이트·다크, tokens.css)·Tailwind v4 @theme·shadcn 변수 연결·
// 스토리북 토큰 페이지(Tokens.mdx)가 전부 자동으로 생성된다.
// 생성기: web/scripts/checks/build-tokens.mjs (npm run tokens)
//
// 값마다 source를 붙인다.
//   'HIG'  = 애플 Human Interface Guidelines 문서에 실제로 나오는 수치(시스템 색·텍스트 단계·44pt 터치 등).
//   '하린' = 하린이 시안(와이어프레임)이나 발주서에서 직접 못박은 값. 바꾸지 않는다.
//   '파생' = 위 둘에 정확히 없어서, 기존 자산(app.css·app.js·eye-rig.js·와이어프레임 CSS)을 계승하거나
//            애플 지도/재질 느낌을 흉내 내려고 새로 판단한 값. note에 근거를 적는다.
//
// docs/frontend-build-spec.md 3절, docs/redesign-plan-2026-09-24.md 2-2절,
// docs/wireframe-2026-09-24.md 6절이 정본이다.

export type TokenSource = 'HIG' | '하린' | '파생'

/** 일반 토큰 잎. value/dark는 CSS 값 문자열(단위 포함) 또는 숫자(단위 없는 값: z-index, font-weight 등)다. */
export interface TokenLeaf {
  value: string | number
  dark?: string | number
  source: TokenSource
  note: string
}

/** motion 라이브러리(motion/framer-motion)에 그대로 넣는 스프링 값. CSS 변수로는 만들지 않는다. */
export interface SpringLeaf {
  value: { stiffness: number; damping: number; mass: number }
  source: TokenSource
  note: string
}

export type TokenNode = TokenLeaf | SpringLeaf | { [key: string]: TokenNode }

export function isTokenLeaf(node: TokenNode): node is TokenLeaf | SpringLeaf {
  return typeof node === 'object' && node !== null && 'value' in node && 'source' in node && 'note' in node
}

export function isSpringLeaf(node: TokenLeaf | SpringLeaf): node is SpringLeaf {
  return typeof node.value === 'object' && node.value !== null
}

// ---------------------------------------------------------------------------
// 색 (라이트/다크)
// ---------------------------------------------------------------------------

export const color = {
  // 애플 시스템 색 (HIG "Color" 페이지, iOS 팔레트). 라이트/다크 두 값 다 HIG 문서값.
  system: {
    blue: { value: '#007AFF', dark: '#0A84FF', source: 'HIG', note: '시스템 파랑. 우리 앱의 primary(버튼·강조·포커스 링)' },
    red: { value: '#FF3B30', dark: '#FF453A', source: 'HIG', note: '시스템 빨강. 경고·오류·삭제(destructive)' },
    green: { value: '#34C759', dark: '#30D158', source: 'HIG', note: '시스템 초록. 성공·영업중' },
    orange: { value: '#FF9500', dark: '#FF9F0A', source: 'HIG', note: '시스템 주황. 주의' },
    yellow: { value: '#FFCC00', dark: '#FFD60A', source: 'HIG', note: '시스템 노랑. 별점·강조' },
    pink: { value: '#FF2D55', dark: '#FF375F', source: 'HIG', note: '시스템 분홍' },
    indigo: { value: '#5856D6', dark: '#5E5CE6', source: 'HIG', note: '시스템 남색. 경로선 계열과 어울림' },
    teal: {
      value: '#30B0C7',
      dark: '#40C8E0',
      source: 'HIG',
      note: 'iOS 15+ HIG 팔레트의 systemTeal 값. 구버전 문서(청록 #5AC8FA 계열)와 다르므로 하린 확인 필요 — 보고의 판단 필요 목록 참조',
    },
  },

  // 텍스트 색 1~4단. rgba 알파값까지 HIG 문서 그대로.
  label: {
    primary: { value: 'rgba(0, 0, 0, 1)', dark: 'rgba(255, 255, 255, 1)', source: 'HIG', note: '본문 글자색 1단(가장 진함)' },
    secondary: { value: 'rgba(60, 60, 67, 0.6)', dark: 'rgba(235, 235, 245, 0.6)', source: 'HIG', note: '보조 글자색 2단' },
    tertiary: { value: 'rgba(60, 60, 67, 0.3)', dark: 'rgba(235, 235, 245, 0.3)', source: 'HIG', note: '흐린 글자색 3단(placeholder 등)' },
    quaternary: { value: 'rgba(60, 60, 67, 0.18)', dark: 'rgba(235, 235, 245, 0.16)', source: 'HIG', note: '가장 흐린 글자색 4단' },
  },

  separator: { value: 'rgba(60, 60, 67, 0.29)', dark: 'rgba(84, 84, 88, 0.6)', source: 'HIG', note: '반투명 구분선(리스트 줄 사이 등, 배경 위에 겹쳐 씀)' },
  opaqueSeparator: { value: '#C6C6C8', dark: '#38383A', source: 'HIG', note: '불투명 구분선(입력창 테두리처럼 또렷해야 할 때)' },

  // systemFill 1~4단(컨트롤 위에 겹쳐 쓰는 채움색).
  fill: {
    primary: { value: 'rgba(120, 120, 128, 0.2)', dark: 'rgba(120, 120, 128, 0.36)', source: 'HIG', note: '채움색 1단(가장 진함, 슬라이더 트랙 등)' },
    secondary: { value: 'rgba(120, 120, 128, 0.16)', dark: 'rgba(120, 120, 128, 0.32)', source: 'HIG', note: '채움색 2단' },
    tertiary: { value: 'rgba(118, 118, 128, 0.12)', dark: 'rgba(118, 118, 128, 0.24)', source: 'HIG', note: '채움색 3단(칩·버튼 hover/accent에 사용)' },
    quaternary: { value: 'rgba(116, 116, 128, 0.08)', dark: 'rgba(118, 118, 128, 0.18)', source: 'HIG', note: '채움색 4단(가장 옅음)' },
  },

  // 화면 배경 3단 + 그룹형 배경 3단.
  background: {
    system: { value: '#FFFFFF', dark: '#000000', source: 'HIG', note: '기본 배경' },
    secondary: { value: '#F2F2F7', dark: '#1C1C1E', source: 'HIG', note: '보조 배경(패널·muted)' },
    tertiary: { value: '#FFFFFF', dark: '#2C2C2E', source: 'HIG', note: '3단 배경(카드·팝오버처럼 떠 있는 표면)' },
    groupedSystem: { value: '#F2F2F7', dark: '#000000', source: 'HIG', note: '그룹형 목록의 기본 배경' },
    groupedSecondary: { value: '#FFFFFF', dark: '#1C1C1E', source: 'HIG', note: '그룹형 목록의 보조 배경' },
    groupedTertiary: { value: '#F2F2F7', dark: '#2C2C2E', source: 'HIG', note: '그룹형 목록의 3단 배경' },
  },

  // 캐릭터 강조색 4개. web/public/agents/*.png에서 알파 200 이상, 채도(max-min) 40 이상인 픽셀의 평균값으로 추출(파생).
  agent: {
    interpreter: { value: '#64AAF4', source: '파생', note: '통역사(하늘색). interpreter.png 픽셀 평균 추출값' },
    inspector: { value: '#F7CB39', source: '파생', note: '검수원(해바라기 노랑). inspector.png 픽셀 평균 추출값' },
    advisor: { value: '#F88267', source: '파생', note: '조언가(코랄). advisor.png 픽셀 평균 추출값' },
    recorder: { value: '#B3EBB9', source: '파생', note: '기록원(민트). recorder.png 픽셀 평균 추출값' },
  },

  // 카테고리 색. app/public/app.css의 --cat-* 값을 그대로 계승(파생 = 새로 정하지 않고 기존 값 이어받음).
  // 다크 값은 app.css에 없어서 명도를 올려 새로 판단(파생).
  // 채움(마커·아이콘 배경)은 이 값 그대로 쓴다. 글자(배지 라벨 등)로 쓸 때는 아래 *Text 값을 쓴다
  // (검수 결과 AA 미달 — 하린 확인 필요 목록 참조).
  category: {
    restaurant: { value: '#EF4444', dark: '#F87171', source: '파생', note: '음식점(FD6). app.css --cat-fd6 계승, 다크는 명도 상향. 채움 전용(글자로 쓰지 않는다)' },
    cafe: { value: '#10B981', dark: '#34D399', source: '파생', note: '카페(CE7). app.css --cat-ce7 계승. 채움 전용' },
    attraction: { value: '#0EA5E9', dark: '#38BDF8', source: '파생', note: '관광명소(AT4). app.css --cat-at4 계승. 채움 전용' },
    culture: { value: '#8B5CF6', dark: '#A78BFA', source: '파생', note: '문화시설(CT1). app.css --cat-ct1 계승. 채움 전용' },
    lodging: { value: '#F59E0B', dark: '#FBBF24', source: '파생', note: '숙박(AD5). app.css --cat-ad5 계승. 채움 전용' },
    default: { value: '#94A3B8', dark: '#CBD5E1', source: '파생', note: '기타/미분류. app.css --cat-default 계승. 채움 전용' },
    // 글자용(카테고리 라벨 텍스트) — 흰/검정 배경 기준 WCAG AA(4.5:1) 이상으로 어둡게/밝게 새로 판단(파생).
    // 위 채움색을 글자로 쓰면 흰 배경에서 2.15~3.76:1로 미달한다(검수 지적, 2026-09-25).
    restaurantText: { value: '#C81E1E', dark: '#F87171', source: '파생', note: '카테고리 글자색(음식점). 흰 배경 5.74:1(WCAG 공식 계산). 다크는 채움과 동일(검정 배경 7.59:1로 이미 충분)' },
    cafeText: { value: '#047857', dark: '#34D399', source: '파생', note: '카테고리 글자색(카페). 흰 배경 5.48:1. 다크는 채움과 동일(검정 배경 10.92:1)' },
    attractionText: { value: '#0369A1', dark: '#38BDF8', source: '파생', note: '카테고리 글자색(관광명소). 흰 배경 5.93:1. 다크는 채움과 동일(검정 배경 9.80:1)' },
    cultureText: { value: '#7C3AED', dark: '#A78BFA', source: '파생', note: '카테고리 글자색(문화시설). 흰 배경 5.70:1. 다크는 채움과 동일(검정 배경 7.72:1)' },
    lodgingText: { value: '#A15C07', dark: '#FBBF24', source: '파생', note: '카테고리 글자색(숙박). 흰 배경 5.19:1. 다크는 채움과 동일(검정 배경 12.58:1)' },
    defaultText: { value: '#475569', dark: '#CBD5E1', source: '파생', note: '카테고리 글자색(기타). 흰 배경 7.58:1. 다크는 채움과 동일(검정 배경 14.14:1)' },
  },

  // 글자로 쓸 때만 쓰는 강조·보조 색(검수 지적, 2026-09-25 — WCAG AA 4.5:1 미달 수정).
  // 채움(버튼 배경 등)은 HIG 원래 값(system.blue, label.secondary)을 그대로 쓴다. 이 값은
  // 유리판 위의 실제 글자(링크·캡션·보조 설명)에만 쓴다. 계산은 WCAG relative luminance 공식,
  // 배경은 라이트 흰(#FFFFFF)·다크 검정(#000000) 기준(파생, 여유 있게 4.5 이상 확보).
  text: {
    link: {
      value: '#0066CC',
      dark: '#409CFF',
      source: '파생',
      note: '텍스트 강조색(버튼 variant="text"·링크). system.blue(#007AFF)는 흰 배경 4.02:1로 글자로 쓰기엔 부족해 어둡게 조정. 흰 배경 5.57:1, 검정 배경 7.42:1',
    },
    secondary: {
      value: '#636366',
      dark: '#AEAEB2',
      source: '파생',
      note: 'label.secondary(rgba(60,60,67,.6))는 흰 배경 3.44:1로 AA 미달이라, 실제 글자(캡션·보조 설명)에는 불투명한 이 값을 쓴다. 흰 배경 5.99:1, 검정 배경 9.50:1',
    },
  },

  // 조건 배지 4상태. 라이트는 app.css .condition-badge 규칙 계승(파생). 다크는 app.css에 없어 새로 설계(파생).
  condition: {
    met: {
      bg: { value: '#ECFDF5', dark: 'rgba(16, 185, 129, 0.16)', source: '파생', note: '충족 배지 배경. app.css .condition-badge.met 계승' },
      text: { value: '#047857', dark: '#34D399', source: '파생', note: '충족 배지 글자' },
      border: { value: '#A7F3D0', dark: 'rgba(16, 185, 129, 0.4)', source: '파생', note: '충족 배지 테두리' },
      dot: { value: '#10B981', dark: '#34D399', source: '파생', note: '충족 배지 점' },
    },
    partial: {
      bg: { value: '#FFFBEB', dark: 'rgba(245, 158, 11, 0.16)', source: '파생', note: '부분 충족 배지 배경. app.css .condition-badge.partial 계승' },
      text: { value: '#92400E', dark: '#FBBF24', source: '파생', note: '부분 충족 배지 글자' },
      border: { value: '#FDE68A', dark: 'rgba(245, 158, 11, 0.4)', source: '파생', note: '부분 충족 배지 테두리' },
      dot: { value: '#F59E0B', dark: '#FBBF24', source: '파생', note: '부분 충족 배지 점' },
    },
    unknown: {
      bg: { value: '#F1F5F9', dark: 'rgba(148, 163, 184, 0.16)', source: '파생', note: '확인 필요 배지 배경. app.css .condition-badge.unknown 계승' },
      text: { value: '#475569', dark: '#CBD5E1', source: '파생', note: '확인 필요 배지 글자' },
      border: { value: '#E2E8F0', dark: 'rgba(148, 163, 184, 0.4)', source: '파생', note: '확인 필요 배지 테두리' },
      dot: { value: '#94A3B8', dark: '#CBD5E1', source: '파생', note: '확인 필요 배지 점' },
    },
    unmet: {
      bg: { value: '#FEF2F2', dark: 'rgba(239, 68, 68, 0.16)', source: '파생', note: '불충족 배지 배경. app.css .condition-badge.unmet 계승' },
      text: { value: '#B91C1C', dark: '#F87171', source: '파생', note: '불충족 배지 글자' },
      border: { value: '#FECACA', dark: 'rgba(239, 68, 68, 0.4)', source: '파생', note: '불충족 배지 테두리' },
      dot: { value: '#EF4444', dark: '#F87171', source: '파생', note: '불충족 배지 점' },
    },
  },

  // 지도 스타일 색(OpenFreeMap positron을 애플 지도처럼 차분하게 덮어쓸 때 쓸 값). 전부 새로 판단(파생) — 판단 필요 목록 참조.
  // 2026-09-25 검수 반려 반영: 라이트 땅색이 세피아(#F2EFE9)로 보인다는 지적 → 중립 회색으로,
  // 큰길은 라이트=흰색/다크=짙은 회색으로, 공항 활주로 색(aeroway) 신설.
  mapStyle: {
    water: { value: '#AAD3DF', dark: '#0E1E2B', source: '파생', note: '물(강·바다). 애플 지도 느낌으로 차분하게 새로 판단' },
    park: { value: '#C8E6C0', dark: '#16241A', source: '파생', note: '공원·녹지' },
    land: {
      value: '#F2F2F7',
      dark: '#17181A',
      source: '파생',
      note: '땅(기본 지면). 검수 반려로 세피아(#F2EFE9)에서 중립 회색으로 변경(color.background.secondary와 같은 계열 판단)',
    },
    road: { value: '#FFFFFF', dark: '#2C2E33', source: '파생', note: '일반 도로' },
    roadMajor: {
      value: '#FFFFFF',
      dark: '#3A3A3C',
      source: '파생',
      note: '큰길(간선도로) 안쪽 선. 검수 지시대로 라이트=흰색, 다크=#3a3a3c급으로 변경(이전 값 #E4DCC8/#2E2B22는 반려)',
    },
    roadMajorCasing: {
      value: 'rgba(60, 60, 67, 0.29)',
      dark: 'rgba(84, 84, 88, 0.6)',
      source: '파생',
      note: '큰길 테두리(casing). color.separator 값을 그대로 옮김(검수 지시 "테두리는 separator 계열")',
    },
    building: { value: '#E3E0D8', dark: '#1F2023', source: '파생', note: '건물(fill만, 테두리 없음, 줌 16 이상에서만 — MapStage.tsx 참조)' },
    aeroway: {
      value: '#E8E8ED',
      dark: '#161719',
      source: '파생',
      note: '공항 활주로. 검수 지시대로 땅(mapStyle.land)보다 약 4% 어둡게 계산(라이트 F2F2F7→E8E8ED, 다크 17181A→161719)',
    },
    label: { value: '#3C3C43', dark: '#EBEBF5', source: '파생', note: '지도 라벨 글자. color.label.secondary와 톤 맞춤' },
    labelHalo: { value: '#FFFFFF', dark: '#000000', source: '파생', note: '지도 라벨 테두리(가독성용 halo)' },
  },
} satisfies Record<string, TokenNode>

// ---------------------------------------------------------------------------
// 재질(유리 패널) — HIG의 재질(Material) 개념을 웹 값으로 파생
// ---------------------------------------------------------------------------

export const material = {
  ultraThin: {
    blur: { value: '10px', dark: '10px', source: '파생', note: 'HIG ultraThinMaterial 개념 → 웹 blur 반경' },
    background: { value: 'rgba(255, 255, 255, 0.55)', dark: 'rgba(28, 28, 30, 0.45)', source: '파생', note: '가장 얇은 유리. 배경이 많이 비침' },
    border: { value: 'rgba(255, 255, 255, 0.35)', dark: 'rgba(255, 255, 255, 0.08)', source: '파생', note: '유리 위쪽 얇은 밝은 테두리' },
  },
  thin: {
    blur: { value: '16px', dark: '16px', source: '파생', note: 'HIG thinMaterial 개념 → 웹 blur 반경' },
    background: { value: 'rgba(255, 255, 255, 0.65)', dark: 'rgba(28, 28, 30, 0.55)', source: '파생', note: '' },
    border: { value: 'rgba(255, 255, 255, 0.37)', dark: 'rgba(255, 255, 255, 0.09)', source: '파생', note: '' },
  },
  regular: {
    blur: { value: '24px', dark: '24px', source: '파생', note: 'HIG regularMaterial 개념 → 웹 blur 반경. 기본으로 쓰는 등급' },
    background: { value: 'rgba(255, 255, 255, 0.78)', dark: 'rgba(28, 28, 30, 0.72)', source: '파생', note: '' },
    border: { value: 'rgba(255, 255, 255, 0.4)', dark: 'rgba(255, 255, 255, 0.1)', source: '파생', note: '' },
  },
  thick: {
    blur: { value: '34px', dark: '34px', source: '파생', note: 'HIG thickMaterial 개념 → 웹 blur 반경. 답변 시트처럼 뒤 내용을 많이 가릴 때' },
    background: { value: 'rgba(255, 255, 255, 0.88)', dark: 'rgba(28, 28, 30, 0.85)', source: '파생', note: '' },
    border: { value: 'rgba(255, 255, 255, 0.45)', dark: 'rgba(255, 255, 255, 0.12)', source: '파생', note: '' },
  },
  // 저사양 기기 / prefers-reduced-transparency 대체값 (4등급 공통으로 이 값을 씀).
  lowPower: {
    blur: { value: '0px', dark: '0px', source: '파생', note: '흐림 없음(GPU 절약)' },
    background: { value: '#F2F2F7', dark: '#1C1C1E', source: '파생', note: 'color.background.secondary와 동일한 불투명 배경' },
    border: { value: '#C6C6C8', dark: '#38383A', source: '파생', note: 'color.opaqueSeparator와 동일한 또렷한 테두리' },
  },
  maxPanelsPerScreen: { value: 6, source: '파생', note: '한 화면에 동시에 보이는 유리 패널 상한(성능). 예시값이라 하린 확인 필요' },
} satisfies Record<string, TokenNode>

// ---------------------------------------------------------------------------
// 글자 — iOS 텍스트 크기 단계(HIG Typography, 기본 크기 등급)
// ---------------------------------------------------------------------------

export const type = {
  largeTitle: {
    size: { value: '34px', source: 'HIG', note: '' },
    lineHeight: { value: '41px', source: 'HIG', note: '' },
    tracking: { value: '0.37px', source: 'HIG', note: '' },
    weight: { value: 400, source: 'HIG', note: '' },
  },
  title1: {
    size: { value: '28px', source: 'HIG', note: '' },
    lineHeight: { value: '34px', source: 'HIG', note: '' },
    tracking: { value: '0.36px', source: 'HIG', note: '' },
    weight: { value: 400, source: 'HIG', note: '' },
  },
  title2: {
    size: { value: '22px', source: 'HIG', note: '' },
    lineHeight: { value: '28px', source: 'HIG', note: '' },
    tracking: { value: '0.35px', source: 'HIG', note: '' },
    weight: { value: 400, source: 'HIG', note: '' },
  },
  title3: {
    size: { value: '20px', source: 'HIG', note: '카드 장소 이름(h3 역할) 등에 씀' },
    lineHeight: { value: '25px', source: 'HIG', note: '' },
    tracking: { value: '0.38px', source: 'HIG', note: '' },
    weight: { value: 400, source: 'HIG', note: '' },
  },
  headline: {
    size: { value: '17px', source: 'HIG', note: '' },
    lineHeight: { value: '22px', source: 'HIG', note: '' },
    tracking: { value: '-0.41px', source: 'HIG', note: '' },
    weight: { value: 600, source: 'HIG', note: 'semibold(강조형 body)' },
  },
  body: {
    size: { value: '17px', source: 'HIG', note: '본문 역할' },
    lineHeight: { value: '22px', source: 'HIG', note: '' },
    tracking: { value: '-0.41px', source: 'HIG', note: '' },
    weight: { value: 400, source: 'HIG', note: '' },
  },
  callout: {
    size: { value: '16px', source: 'HIG', note: '' },
    lineHeight: { value: '21px', source: 'HIG', note: '' },
    tracking: { value: '-0.32px', source: 'HIG', note: '' },
    weight: { value: 400, source: 'HIG', note: '' },
  },
  subheadline: {
    size: { value: '15px', source: 'HIG', note: '' },
    lineHeight: { value: '20px', source: 'HIG', note: '' },
    tracking: { value: '-0.24px', source: 'HIG', note: '' },
    weight: { value: 400, source: 'HIG', note: '' },
  },
  footnote: {
    size: { value: '13px', source: 'HIG', note: '보조 설명(annotation) 역할' },
    lineHeight: { value: '18px', source: 'HIG', note: '' },
    tracking: { value: '-0.08px', source: 'HIG', note: '' },
    weight: { value: 400, source: 'HIG', note: '' },
  },
  caption1: {
    size: { value: '12px', source: 'HIG', note: '캡션 역할' },
    lineHeight: { value: '16px', source: 'HIG', note: '' },
    tracking: { value: '0px', source: 'HIG', note: '' },
    weight: { value: 400, source: 'HIG', note: '' },
  },
  caption2: {
    size: { value: '11px', source: 'HIG', note: '' },
    lineHeight: { value: '13px', source: 'HIG', note: '' },
    tracking: { value: '0.06px', source: 'HIG', note: '' },
    weight: { value: 400, source: 'HIG', note: '' },
  },
  // 입력창 글자는 16px 이상이어야 iOS 사파리가 포커스 시 화면을 확대하지 않는다.
  inputMinSize: { value: '16px', source: '파생', note: 'HIG 수치는 아니고 iOS 사파리 동작 때문에 필요한 최소값' },
  fontFamily: {
    value: '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Pretendard Variable", Pretendard, sans-serif',
    source: '하린',
    note: '발주서 3절 확정 글꼴 스택. 애플 기기는 시스템 글꼴, 그 외는 Pretendard(CDN)',
  },
} satisfies Record<string, TokenNode>

/** 와이어프레임 6절의 역할 이름 → 실제 타이포 단계 별칭. CSS 변수는 만들지 않고 문서/스토리북 표시용. */
export const typeRoleMap: Record<string, { step: keyof typeof type; note: string }> = {
  h3: { step: 'title3', note: '카드 장소 이름' },
  body: { step: 'body', note: '본문' },
  annotation: { step: 'footnote', note: '보조 설명' },
  caption: { step: 'caption1', note: '캡션' },
}

// ---------------------------------------------------------------------------
// 간격 — 4px 격자. xs/s/m은 하린이 와이어프레임 6절에서 못박은 값, 나머지는 같은 격자를 확장(파생).
// ---------------------------------------------------------------------------

export const space = {
  xs: { value: '4px', source: '하린', note: '와이어프레임 6절 {space-xs}' },
  s: { value: '8px', source: '하린', note: '와이어프레임 6절 {space-s}' },
  m: { value: '12px', source: '하린', note: '와이어프레임 6절 {space-m}' },
  l: { value: '16px', source: '파생', note: '4px 격자 확장' },
  xl: { value: '20px', source: '파생', note: '4px 격자 확장' },
  xxl: { value: '24px', source: '파생', note: '4px 격자 확장' },
  xxxl: { value: '32px', source: '파생', note: '4px 격자 확장' },
  floatGap: { value: '10px', source: '하린', note: '떠 있는 모듈 사이 간격. 계획서 2-2·와이어프레임 6절 {float-gap}, 바꾸지 않는다' },
  floatInset: { value: '10px', source: '하린', note: '화면 가장자리 여백. {float-inset}, 바꾸지 않는다' },
} satisfies Record<string, TokenNode>

// ---------------------------------------------------------------------------
// 모서리 — 애플 연속 곡률 느낌으로 새로 판단(파생). 와이어프레임 map-shell.html의 값을 계승.
// ---------------------------------------------------------------------------

export const radius = {
  chip: { value: '999px', source: '파생', note: '칩·필(pill). 와이어프레임 .understood/.chip 계승' },
  button: { value: '12px', source: '파생', note: '아이콘 버튼. 와이어프레임 .icon-btn 계승' },
  field: { value: '12px', source: '파생', note: '입력창. 와이어프레임 .field 계승' },
  panel: { value: '16px', source: '파생', note: '유리 패널·독. 와이어프레임 --radius 계승' },
  photo: { value: '14px', source: '파생', note: '카드 안 사진. 와이어프레임 .card .photo 계승' },
  card: { value: '20px', source: '파생', note: '장소 카드·안내 카드·결정 카드. 와이어프레임 .card/.note-card/.chosen 계승' },
  sheet: { value: '16px', source: '파생', note: '좁은 화면 바텀시트 위쪽 모서리. 와이어프레임 --radius 계승' },
  bubbleTail: { value: '16px 16px 16px 4px', source: '파생', note: '말풍선(왼쪽 아래가 뾰족). 와이어프레임 .bubble 계승' },
} satisfies Record<string, TokenNode>

// ---------------------------------------------------------------------------
// 그림자·높이 — 떠 있는 층 3단(파생)
// ---------------------------------------------------------------------------

export const shadow = {
  elevation1: {
    value: '0 1px 2px rgba(0, 0, 0, 0.08), 0 1px 1px rgba(0, 0, 0, 0.04)',
    dark: '0 1px 2px rgba(0, 0, 0, 0.5), 0 1px 1px rgba(0, 0, 0, 0.3)',
    source: '파생',
    note: '1단(가장 얕음). 칩·인라인 버튼',
  },
  elevation2: {
    value: '0 4px 12px rgba(0, 0, 0, 0.12), 0 2px 4px rgba(0, 0, 0, 0.06)',
    dark: '0 4px 12px rgba(0, 0, 0, 0.6), 0 2px 4px rgba(0, 0, 0, 0.35)',
    source: '파생',
    note: '2단. 유리 패널·독·카드',
  },
  elevation3: {
    value: '0 12px 28px rgba(0, 0, 0, 0.18), 0 4px 8px rgba(0, 0, 0, 0.08)',
    dark: '0 12px 28px rgba(0, 0, 0, 0.7), 0 4px 8px rgba(0, 0, 0, 0.4)',
    source: '파생',
    note: '3단(가장 깊음). 끌리는 카드·전체 열린 시트·팝오버',
  },
} satisfies Record<string, TokenNode>

// ---------------------------------------------------------------------------
// 크기
// ---------------------------------------------------------------------------

export const size = {
  hitMin: { value: '44px', source: 'HIG', note: '최소 터치 영역 44pt' },
  dockW: { value: '560px', source: '하린', note: '가운데 줄(명령창) 최대 폭. {dock-w}' },
  listW: { value: '340px', source: '파생', note: '결과 목록창 폭(1024px 이상). 와이어프레임 map-shell.html --list-w 계승' },
  listWMd: { value: '300px', source: '파생', note: '결과 목록창 폭(1023px 이하). 와이어프레임 같은 파일의 매체 질의 계승' },
  cardW: { value: '320px', source: '하린', note: '장소 카드 폭' },
  cardH: { value: '380px', source: '하린', note: '장소 카드 높이' },
  cardWSm: { value: '290px', source: '하린', note: '좁은 화면 장소 카드 폭' },
  cardHSm: { value: '300px', source: '하린', note: '좁은 화면 장소 카드 높이' },
  charLg: { value: '132px', source: '하린', note: '지금 말하는 캐릭터 크기' },
  charLgSm: { value: '88px', source: '하린', note: '좁은 화면에서 지금 말하는 캐릭터 크기' },
  charSm: { value: '44px', source: '하린', note: '같이 일하는(보조) 캐릭터 크기' },
  charWork: { value: '176px', source: '하린', note: '답변 전 작업 무대에서 지금 일하는 캐릭터 크기 — 장소 카드(320×380) 넓이의 약 30%' },
  charWorkSm: { value: '120px', source: '하린', note: '좁은 화면 작업 무대에서 지금 일하는 캐릭터 크기' },
  charPeer: { value: '120px', source: '파생', note: '작업 무대에서 기다리거나 일을 넘긴 캐릭터 크기(지금 일하는 캐릭터보다 한 단계 작게)' },
  charPeerSm: { value: '84px', source: '파생', note: '좁은 화면 작업 무대의 기다리는 캐릭터 크기 — 390 폭(좌우 여백 16)에 셋과 지도 검색 줄이 한 줄로 들어가는 값' },
  agentOverlap: { value: '18px', source: '하린', note: '캐릭터가 명령창 윗변에 걸치는 깊이' },
  markerSize: { value: '28px', source: '파생', note: '지도 기본 마커 지름. 와이어프레임 마커(26~34px) 범위 안에서 판단' },
  markerClusterSize: { value: '36px', source: '파생', note: '20m 묶음 마커 지름' },
  routeLineWidth: { value: '4px', source: '파생', note: '경로선 두께. app.js routeLine weight:4 계승' },
  radiusRingWidth: { value: '2px', source: '파생', note: '반경 원 선 두께' },
} satisfies Record<string, TokenNode>

// ---------------------------------------------------------------------------
// 화면 폭 기준점 — sm은 휴대폰 기준. 계획서 2-2 + 와이어프레임 4절 래더(390/768/1024/1280/1440)에서
// 4단계만 채택(1280은 lg~xl 사이로 흡수). 새로 판단한 값이라 파생, 확인 필요 목록 참조.
// ---------------------------------------------------------------------------

export const breakpoint = {
  sm: { value: '390px', source: '파생', note: '좁은 화면(휴대폰) 기준. 와이어프레임 4절 래더 계승' },
  md: { value: '768px', source: '파생', note: '중간 화면' },
  lg: { value: '1024px', source: '파생', note: '넓은 화면 시작' },
  xl: { value: '1440px', source: '파생', note: '아주 넓은 화면' },
} satisfies Record<string, TokenNode>

// ---------------------------------------------------------------------------
// 움직임 — 와이어프레임 map-shell.html의 실제 transition/cubic-bezier 값을 계승(파생).
// ---------------------------------------------------------------------------

export const motion = {
  duration: {
    short: { value: '200ms', source: '파생', note: '마커·아이콘처럼 즉각 반응. 와이어프레임 .marker transition 계승' },
    medium: { value: '300ms', source: '파생', note: '시트 열림, 카드 opacity. 와이어프레임 .sheet/.card opacity 계승' },
    long: { value: '450ms', source: '파생', note: '카드 리셋, 지도 이동. 와이어프레임 .map/.card transform 계승' },
    cardFly: { value: '500ms', source: '파생', note: '카드가 날아가는 동작. 와이어프레임 fly() 계승' },
    cardReturn: { value: '350ms', source: '파생', note: '카드가 제자리로 돌아오는 동작. 와이어프레임 계승' },
    workLoop: { value: '1400ms', source: '파생', note: '작업 무대 반복 움직임 한 바퀴(일하는 캐릭터 들썩임·지도 검색 점 흐름)' },
    handoff: { value: '700ms', source: '파생', note: '작업 무대에서 꾸러미가 다음 담당에게 건너가는 시간' },
  },
  easing: {
    standard: { value: 'cubic-bezier(0.2, 0.8, 0.2, 1)', source: '파생', note: '지도 이동·카드 기본 움직임. 와이어프레임 계승' },
    flyOut: { value: 'cubic-bezier(0.5, 0, 0.3, 1)', source: '파생', note: '카드가 날아갈 때. 와이어프레임 계승' },
    easeIn: { value: 'ease-in', source: '파생', note: '카드 복귀. 와이어프레임 계승' },
  },
  // motion(framer-motion) 라이브러리에 바로 넣는 스프링 값. iOS 스프링 느낌을 근사(파생) — CSS 변수로 만들지 않는다.
  spring: {
    sheet: { value: { stiffness: 300, damping: 30, mass: 1 }, source: '파생', note: '바텀시트 열림' },
    cardFly: { value: { stiffness: 260, damping: 24, mass: 0.9 }, source: '파생', note: '카드 날아가기' },
    characterEnter: { value: { stiffness: 220, damping: 18, mass: 1 }, source: '파생', note: '캐릭터 등장' },
  },
  swipeThreshold: { value: '110px', source: '하린', note: '카드가 넘어가는 끌기 거리. {swipe-threshold}, 바꾸지 않는다' },
} satisfies Record<string, TokenNode>

// ---------------------------------------------------------------------------
// 겹침 순서(z-index) — 숫자 자체는 임의 간격, 순서만 지정됨(파생)
// ---------------------------------------------------------------------------

export const z = {
  map: { value: 0, source: '파생', note: '지도(맨 아래)' },
  float: { value: 10, source: '파생', note: '떠 있는 모듈(독·목록창·독 위 캐릭터)' },
  sheet: { value: 20, source: '파생', note: '바텀시트·히스토리 패널' },
  popover: { value: 30, source: '파생', note: '팝오버·툴팁' },
  notice: { value: 40, source: '파생', note: '알림(맨 위)' },
} satisfies Record<string, TokenNode>

// ---------------------------------------------------------------------------
// 캐릭터 — 눈 크기는 하린이 web/wireframes/eye-rig.js 주석에서 직접 못박은 값(그대로 계승, 바꾸지 않는다).
// 나머지는 그 프로토타입의 동작을 관찰해 새로 판단(파생).
// ---------------------------------------------------------------------------

export const character = {
  eye: {
    w: { value: '7.35%', source: '하린', note: '캐릭터 박스 폭 대비 눈 너비. eye-rig.js 주석 "하린: twice the area of the anchor-sized eye" 그대로' },
    h: { value: '11.6%', source: '하린', note: '캐릭터 박스 높이 대비 눈 높이. eye-rig.js 그대로' },
    gap: { value: '23%', source: '하린', note: '두 눈 사이 간격. eye-rig.js 그대로' },
  },
  wobble: {
    tilt: { value: '6deg', source: '파생', note: '몸 기울기 최대값. eye-rig.js STATES.sheepish.tilt 관찰값' },
    bobAmplitude: { value: '1.2%', source: '파생', note: '위아래 흔들림 폭(기본). eye-rig.js bob 계산의 기준 진폭' },
  },
  expression: {
    transitionMs: { value: '330ms', source: '파생', note: '표정 전환 체감 시간. eye-rig.js의 프레임당 보간 계수(k=0.14, 60fps)에서 95% 도달 시간을 역산' },
    blinkMs: { value: '130ms', source: '파생', note: '눈 깜빡임 길이. eye-rig.js blinkUntil 값 그대로 계승' },
  },
  // 캐릭터 머리 그림은 라이트/다크와 무관하게 항상 "검정 굵은 손그림 선 + 흰 채움"(계획서
  // 3-4절)이라, 눈도 라이트/다크에 안 뒤집히는 고정 색을 써야 흰 머리 위에서 사라지지 않는다.
  // dark를 일부러 안 넣는다 — build-tokens.mjs가 dark 없는 잎은 다크 모드에서도 같은 값을
  // 그대로 둔다(color.label.primary처럼 다크에서 흰색으로 뒤집히는 토큰과는 다른 용도).
  eyeColor: {
    value: '#1C1C1E',
    source: '파생',
    note: '눈(SVG) 채움색. eye-rig.js 원본의 고정값 #141414를 계승하되 색.label.primary 라이트값과 맞춤. 다크 모드에서도 뒤집히지 않아야 흰 머리 그림 위에서 보인다(2026-09-25 AgentCharacter 스토리 확인 중 발견)',
  },
  // web/public/agents/*.png 머리 그림 안의 실제 그린 부분(투명 여백 제외, 알파>50% 기준)이
  // 캐릭터 박스 대비 64~78%뿐이라 "132 틀에 머리가 85px로 보인다"는 검수 지적이 나왔다.
  // 원본 PNG는 자르지 않고(web/assets-src 보존, 연결공 cast.ts도 안 건드림) AgentCharacter가
  // 이 배율만큼 이미지를 확대해서 보여준다(transform-origin 중심이라 눈 SVG도 같이 확대돼
  // 얼굴 자리 값을 다시 계산할 필요가 없다 — AgentCharacter.tsx 주석 참조).
  // 측정(2026-09-25): 알파 임계값 128로 자른 실제 그림 최대 변(가로/세로 중 큰 쪽) 비율 →
  // 통역사 69.1% · 검수원 66.6%(가장 작아 보임, 20% 작다는 지적과 일치) · 조언가 78.5%(가장 큼) ·
  // 기록원 74.6%. 목표 90%가 되도록 배율 = 90/실측%.
  headScale: {
    interpreter: { value: 1.3, source: '파생', note: '90/69.1 = 1.302, 소수 둘째 자리 반올림' },
    inspector: { value: 1.35, source: '파생', note: '90/66.6 = 1.351 — 네 캐릭터 중 배율이 가장 큼(가장 작아 보이던 문제 보정)' },
    advisor: { value: 1.15, source: '파생', note: '90/78.5 = 1.146' },
    recorder: { value: 1.2, source: '파생', note: '90/74.6 = 1.206' },
  },
} satisfies Record<string, TokenNode>

// ---------------------------------------------------------------------------
// 전체 묶음 + 유틸리티 (생성기·검사 스크립트·스토리북 페이지가 공통으로 쓴다)
// ---------------------------------------------------------------------------

export const tokens = {
  color,
  material,
  type,
  space,
  radius,
  shadow,
  size,
  breakpoint,
  motion,
  z,
  character,
} satisfies Record<string, Record<string, TokenNode>>

export type TokenGroupName = keyof typeof tokens

/** camelCase → kebab-case (연속 대문자 앞도 자연스럽게 끊는다). */
export function toKebab(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2')
    .toLowerCase()
}

export interface FlatToken {
  /** ['color','system','blue'] 처럼 묶음명부터 시작하는 전체 경로 */
  path: string[]
  /** '--color-system-blue' */
  cssVar: string
  /** 사람이 읽는 이름. 'color.system.blue' */
  id: string
  value: string | number
  dark?: string | number
  source: TokenSource
  note: string
  /** motion.spring처럼 CSS 변수로 만들 수 없는(JS 전용) 값이면 true */
  isSpring: boolean
}

function walk(node: TokenNode, path: string[]): FlatToken[] {
  if (isTokenLeaf(node)) {
    const spring = isSpringLeaf(node)
    return [
      {
        path,
        cssVar: '--' + path.map(toKebab).join('-'),
        id: path.join('.'),
        value: spring ? JSON.stringify(node.value) : (node.value as string | number),
        dark: !spring ? node.dark : undefined,
        source: node.source,
        note: node.note,
        isSpring: spring,
      },
    ]
  }
  return Object.entries(node).flatMap(([key, child]) => walk(child, [...path, key]))
}

/** tokens 전체(또는 부분 묶음)를 잎 단위로 펼친다. Tokens.mdx·build-tokens.mjs·check-tokens.mjs가 공용으로 쓴다. */
export function flattenAll(groups: Record<string, Record<string, TokenNode>> = tokens): FlatToken[] {
  return Object.entries(groups).flatMap(([groupName, group]) => walk(group, [groupName]))
}

/**
 * 묶음 중간 어디서든(예: 'color.system', 'character.eye') 시작해서 펼친다.
 * rootPath는 실제 생성된 CSS 변수 이름과 맞도록 점(.)으로 이어 적는다(예: 'color.system' → --color-system-*).
 * TokenTable.tsx가 표·견본을 그릴 때 쓴다.
 */
export function flattenNode(node: TokenNode, rootPath: string): FlatToken[] {
  return walk(node, rootPath.split('.'))
}

export function countTokens(groups: Record<string, Record<string, TokenNode>> = tokens): number {
  return flattenAll(groups).length
}

/** shadcn(new-york, neutral) 변수 → 애플 토큰 연결표. globals.css와 Tokens.mdx가 이 표를 그대로 쓴다. */
export interface ShadcnMapping {
  shadcnVar: string
  appleVar: string
  note: string
}

export const shadcnMappings: ShadcnMapping[] = [
  { shadcnVar: '--background', appleVar: '--color-background-system', note: '기본 배경' },
  { shadcnVar: '--foreground', appleVar: '--color-label-primary', note: '기본 글자색' },
  { shadcnVar: '--card', appleVar: '--color-background-tertiary', note: '카드·팝오버처럼 떠 있는 표면' },
  { shadcnVar: '--card-foreground', appleVar: '--color-label-primary', note: '' },
  { shadcnVar: '--popover', appleVar: '--color-background-tertiary', note: '' },
  { shadcnVar: '--popover-foreground', appleVar: '--color-label-primary', note: '' },
  { shadcnVar: '--primary', appleVar: '--color-system-blue', note: '버튼·강조' },
  { shadcnVar: '--primary-foreground', appleVar: '#FFFFFF (고정값, 파생)', note: '시스템 파랑 위 흰 글자는 항상 대비 통과' },
  { shadcnVar: '--secondary', appleVar: '--color-background-secondary', note: '' },
  { shadcnVar: '--secondary-foreground', appleVar: '--color-label-primary', note: '' },
  { shadcnVar: '--muted', appleVar: '--color-background-secondary', note: '' },
  { shadcnVar: '--muted-foreground', appleVar: '--color-label-secondary', note: '' },
  { shadcnVar: '--accent', appleVar: '--color-fill-tertiary', note: 'hover/선택 배경' },
  { shadcnVar: '--accent-foreground', appleVar: '--color-label-primary', note: '' },
  { shadcnVar: '--destructive', appleVar: '--color-system-red', note: '' },
  { shadcnVar: '--destructive-foreground', appleVar: '#FFFFFF (고정값, 파생)', note: '' },
  { shadcnVar: '--border', appleVar: '--color-separator', note: '' },
  { shadcnVar: '--input', appleVar: '--color-opaque-separator', note: '입력창 테두리는 또렷하게' },
  { shadcnVar: '--ring', appleVar: '--color-system-blue', note: '포커스 링' },
  { shadcnVar: '--radius', appleVar: '--radius-panel', note: 'shadcn 기본 반경(sm/md/lg/xl은 이 값에서 계산)' },
]
