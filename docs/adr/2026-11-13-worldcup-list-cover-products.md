# 소비자 월드컵 목록의 대표 상품(coverProducts)은 목록 전용 타입으로 읽고, 없거나 깨진 칸은 자리표시로 그린다

- 상태: 확정
- 날짜: 2026-11-13
- 범위: frontend
- 결정한 사람: 강태훈
- 관련: Jira ROC-324(선행 backend ROC-323), backend ADR `2026-11-12-consumer-world-cup-api.md` 6절, 공통 ADR-070(제안), [2026-11-10-worldcup-mock-first.md](2026-11-10-worldcup-mock-first.md), Figma 소비자 월드컵 목록 `173:1498`·`199:2600`, 대표 이미지 없음 상태 `815:5533`·`815:5578`

## 배경
backend ROC-323이 `GET /api/v1/world-cups` 목록 항목에 대표 상품 `coverProducts: [{ id, name, imageUrl }]`를 더했다. 소비자 목록 카드에 두 이미지를 VS로 보여 주려면 이 필드를 어떤 타입으로 받을지, 필드가 모자라거나 깨졌을 때 목록을 어떻게 그릴지 정해야 했다.
Jira 본문은 목록 요약 타입(`WorldCupSummary`)에 넣으라고 했지만, 대진 조회 응답 타입(`WorldCupDetail`)이 이 타입을 물려받고 backend 대진 조회에는 `coverProducts`가 없다. Jira·Figma와 backend가 다르면 backend 실제 응답을 따른다(ROC-291 이후 방침, 사용자 지시).

## 결정
- **목록 전용 타입**: `src/api/worldCups.ts`에 `WorldCupCoverProduct`(`id`·`name`·`imageUrl`만)와 `WorldCupListItem extends WorldCupSummary { coverProducts }`를 둔다. `getWorldCups`만 `WorldCupListItem[]`을 돌려준다. `WorldCupSummary`·`WorldCupDetail`·기업 월드컵 타입은 바꾸지 않는다.
- **순서**: 서버 배열 순서 그대로 `[0]`=왼쪽, `[1]`=오른쪽으로 그린다. 프론트에서 정렬하거나 섞지 않는다. 3개 이상 오면 앞 2개만 쓴다.
- **깨진 응답은 그 칸만 비운다**: `coverProducts`가 없거나 배열이 아니면 빈 배열로, 원소가 깨졌으면 그 칸을 `null`로 읽는다. `imageUrl`이 null이거나 문자열이 아니면 빈 문자열로 읽는다. 이 경우 월드컵 항목은 버리지 않는다. 목록 항목 하나라도 모양이 틀리면 목록 전체를 형식 오류로 보는 기존 규칙에서 `coverProducts`만 뺀다. `id`·`title`·`roundSize`가 깨지면 기존대로 목록 전체 오류다.
- **대표 이미지가 없으면 자리표시**: 2개 미만, `imageUrl` 빈 값, 이미지 로드 실패인 칸은 공통 `ProductImage`의 자리표시(`bg-sunk` 바탕, 글자 없음)로 그린다. 카드 크기와 VS 위치는 정상 카드와 같다. 그 상품의 다른 이미지로 대신 채우지 않는다(backend가 대표 이미지만 주고, 사용자가 자리표시를 의도로 확인함).
- **대체 텍스트**: 이미지가 있으면 `alt`=상품명. 상품명은 있는데 이미지가 없거나 실패하면 자리표시를 `role="img"` `aria-label`=상품명으로 둔다. 상품 정보가 없는 칸은 읽지 않는 장식 칸이다.
- 브랜드·회사명·상품 유형은 받지도 보이지도 않는다(BR-003). 목록 화면에서 `impression`을 보내지 않는다(공통 ADR-070).

## 고려한 대안
- `WorldCupSummary`에 필수 필드로 추가(Jira 본문): 대진 조회 타입이 이를 물려받아 backend 응답과 어긋나 제외.
- `coverProducts`가 깨지면 목록 전체를 형식 오류로 처리(기존 규칙 그대로): 배포 시차나 데이터 이상으로 표지 하나가 깨져도 목록 화면 전체가 막혀 제외.
- 대표 이미지가 없으면 그 상품의 다른 이미지로 대신 채우기: backend가 대표 이미지만 주고, 사용자가 자리표시를 원해 제외.
- 상품 정보가 없는 칸에 "대표 이미지 없음" 문구 읽어 주기: 칸마다 같은 문구가 반복돼 정보가 늘지 않아 장식 칸으로 했다.

## 영향
- 바뀌는 것: `src/api/worldCups.ts`, `src/pages/worldcup/WorldCupListPage.tsx`, `useWorldCups.ts`, 테스트 가짜 데이터(`src/test/worldCupFake*.ts`), Figma 소비자 월드컵 목록 프레임과 대표 이미지 없음 상태 프레임
- 수정해야 할 문서: 없음(backend ADR·README에 응답 모양이 이미 반영됨). 공통 ADR-070을 확정할 때 목록 응답에 `coverProducts`를 넣어야 한다.
- 후속 작업: 로딩 스켈레톤 카드가 실제 카드보다 약 10px 높은 기존 차이(ROC-324 리뷰에서 발견, 이번 범위 밖)

## 확인 필요
- 기업이 표지 상품을 직접 고르는 기능이 생기면 backend가 컬럼 저장으로 바꾼다(backend ADR 6절). 그때도 응답 모양이 같으면 이 처리는 그대로다.
