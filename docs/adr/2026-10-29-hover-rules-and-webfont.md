# 공통 컴포넌트 hover 규칙과 웹폰트 포함 방식

- 상태: 확정
- 날짜: 2026-10-29
- 범위: frontend
- 결정한 사람: dannyk20
- 관련: Jira ROC-23, 관련 ADR [공통 UI 컴포넌트와 공통 UI 스타일 적용의 작업 경계](2026-10-29-common-ui-component-scope.md), [Figma 기반 UI 구현 및 시각적 검증 정책](2026-10-29-figma-based-ui-publishing.md)

## 배경

ROC-23은 공통 컴포넌트의 상태별 스타일을 통일하고 전역 글꼴을 Figma 기준(Noto Sans KR)으로 바꾸는 작업이다.
Figma에는 Primary 버튼의 hover 토큰(`action/primary-hover`) 말고는 hover 값이 없어서, 나머지 컴포넌트의 hover를 어떤 기준으로 만들지 정해야 했다. 웹폰트를 외부 CDN에서 받을지 저장소 빌드에 넣을지도 정해야 했다.

## 결정

### 1. hover는 기존 Foundations 토큰 안에서 규칙으로 정한다

새 색 값은 만들지 않는다. 아래 규칙을 순서대로 적용한다.

| 규칙                                                        | 대상                                                                                                           | hover                        | 쓰는 토큰              |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ---------------------------- | ---------------------- |
| 1. Figma hover 토큰이 있으면 그것을 쓴다                    | Button primary, Checkbox 체크 상자                                                                             | 바탕 → `primary-d`           | `action/primary-hover` |
| 2. 흰 바탕 조작 요소는 바탕을 한 단계 내린다                | Button default, TextField·SelectField·Textarea(입력 중에는 바꾸지 않음), Checkbox 미체크 상자, Modal 닫기 버튼 | 바탕 → `sunk`                | `bg/sunken`            |
| 3. 전용 hover 토큰이 없는 색 바탕은 어두운 색을 얇게 겹친다 | Button point                                                                                                   | `ink` 8%를 겹침(`state-dim`) | `action/ink`           |
| 4. 글자 링크는 글자색을 한 단계 진하게                      | 헤더 메뉴, 화면 안 글자 링크                                                                                   | `sub`·`fg2` → `fg`           | `text/*`               |
| 5. 정보 표시 요소에는 hover를 두지 않는다                   | Notice, Toast, Skeleton, Icon                                                                                  | 없음                         | 없음                   |

- 비활성 요소에는 hover를 걸지 않는다.
- 규칙 3의 투명도 8%만 이 결정에서 새로 정한 값이다.
- Figma에 hover가 정의되면 그 값으로 바꾸고 이 ADR을 대체한다.
- 컴포넌트별 사용법은 `src/components/ui/README.md`에 적는다.

### 2. 웹폰트는 npm 패키지로 저장소 빌드에 포함한다

- `@fontsource/noto-sans-kr`을 쓰고, Figma가 쓰는 굵기 400·700만 `src/main.tsx`에서 불러온다.
- 외부 CDN(Google Fonts 등)은 쓰지 않는다.

## 고려한 대안

- hover를 Figma 정의 전까지 보류: ROC-23의 "상태별 스타일 통일"을 끝낼 수 없어 제외.
- Point 버튼 hover를 투명도 낮추기(`bg-point/85`)로: 흰 바탕이 아닌 곳에서는 뒤 배경색이 섞여 제외.
- Point 버튼 hover에 다른 의미의 토큰(`status/star` 등) 빌려 쓰기: 토큰의 의미가 흐려져 제외.
- 웹폰트 Google Fonts CDN: 외부 요청이 생기고 배포 환경의 보안 정책(CSP)에서 Google 도메인을 허용해야 해 제외.

## 영향

- 바뀌는 것: 공통 컴포넌트 hover, 전역 글꼴(Noto Sans KR), `package.json` 의존성 1개.
- 트레이드오프: 빌드 CSS가 약 20 kB에서 약 192 kB(gzip 약 62 kB)로 커진다. 대부분 글자 범위별 `@font-face` 목록이다. 브라우저는 화면에 쓰인 글자 범위의 woff2 조각만 받는다. 빌드 결과물에는 오래된 브라우저용 woff 파일도 들어가지만 최신 브라우저는 받지 않는다.
- 수정해야 할 문서: 없음.
- 후속 작업: Figma에 hover가 정의되면 값 교체.

## 확인 필요

- Figma에 hover 상태를 정의할지(디자인 쪽 요청).
