/**
 * 템플릿이 화면에 표시하는(또는 표시 가능한) place 필드의 단일 소스.
 *
 * - validate-page-data.js: 이 목록에 없는 필드가 데이터에 있으면 displayCoverage WARNING
 * - templates/travel-planner.html (renderExtraFields): 이 목록에 있지만 EXTRA_FIELD_LABELS에
 *   없는 필드는 전용 마크업으로 이미 렌더링된 것으로 보고 자동 렌더링에서 제외.
 *   EXTRA_FIELD_LABELS에 있는 필드는 전용 마크업이 없어도 라벨을 붙여 자동 렌더링한다.
 *
 * @module types/rendered-fields
 */

export const KNOWN_RENDERED_FIELDS = [
  'id', 'name', 'displayName', 'address', 'formattedAddress', 'roadAddress',
  'lat', 'lng', 'location', 'rating', 'reviewCount', 'place_url', 'placeUrl',
  'phone', 'category', 'categoryCode', 'categoryGroupName', 'detailCategory',
  'tags', 'suitability', 'openNow', 'hours', 'openingHours', 'website',
  'photoUrl', 'provider', 'distance', 'closingWarning', 'dayGroup', 'areaGroup',
  'tripRole', 'priceHint', 'editorialSummary', '_raw',
  'trialPrice', 'trialDetail', 'dropIn', 'classDuration', 'pricingNote',
  'trialInfo', 'recommendReason',
];

/** 전용 마크업 없이 renderExtraFields()가 라벨을 붙여 자동 렌더링하는 필드 */
export const EXTRA_FIELD_LABELS = {
  trialInfo: '체험 정보',
  recommendReason: '추천 이유',
  dropIn: '드롭인',
  pricingNote: '가격 참고',
  website: '웹사이트',
};

export default {
  KNOWN_RENDERED_FIELDS,
  EXTRA_FIELD_LABELS,
};
