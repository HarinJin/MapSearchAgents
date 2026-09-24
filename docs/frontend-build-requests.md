# 프론트엔드 → 백엔드 요청 목록

새 화면(`web/`) 작업 중 계약이 모자라거나 fixtures와 발주서가 다른 부분을 여기 적는다.
백엔드 파일(`app/`, `scripts/`, 루트 `package.json`)은 직접 고치지 않는다.

---

## 1. `GET /api/reviews` 응답 정식 필드 (fe-assembler, 2026-09-25)

`docs/frontend-brief/README.md` 3-3/4-1절에 `GET /api/reviews?placeId=&session=`가
"장소 리뷰 최대 5개 + 파생 신호(평점 양극화, 한국인 리뷰 경향, 키워드)"를 준다고
적혀 있는데, `docs/frontend-brief/fixtures/`에는 이 엔드포인트의 실제 응답 샘플이
없다(가이드 스트림의 `enriched`/`guide` 안 리뷰 evidence 모양은 있지만, `/api/reviews`
자체의 응답 봉투는 없음).

`web/src/lib/api/types.ts`의 `ReviewsResponse`는 우선 다음과 같이 옵셔널하게 만들어
뒀다:

```ts
interface ReviewsResponse {
  placeId: string
  reviews: PlaceReview[] // {author, rating, text, time, language?}
  signals?: { polarized?: boolean; koreanReviewTrend?: string; keywords?: string[] }
}
```

확인 요청:
1. 최상위 키가 `placeId`/`reviews`인지, 아니면 다른 이름인지.
2. "평점 양극화"·"한국인 리뷰 경향"·"키워드"의 정확한 필드명과 타입.
3. 리뷰 원문에 번역문(`translatedText`)이 같이 오는지, 아니면 원문만 오는지(가이드
   스트림의 `evidence[]`는 `translatedText`를 갖고 있어 일관성 확인 필요).

fixtures에 `reviews-response.example.json` 같은 샘플이 하나 추가되면 `ReviewsResponse`
타입을 그에 맞춰 확정하겠습니다.
