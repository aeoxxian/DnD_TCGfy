# P7.4.5-R2 사용자 인수 검수 UI 수정

Windows 10.0.26300, Electron 45.3.3의 실제 x64 앱에서 직전 R1 후보와 수정본을 비교했다. 1440×900과 최소 860×440 앱 창에서 동일한 시험 캐릭터와 자원 구성을 사용했다. 실제 사용자 프로필과 설치본은 열지 않았다.

## 수정 전후 자료

| 항목 | 수정 및 검증 | 수정 전 → 수정 후 Windows 화면 |
|---|---|---|
| 01 HAND 빈 상태 | 아이콘·제목·안내를 HAND 조작부 아래 영역 한가운데 배치했다. 빈 덱과 검색 결과 없음 각각을 2개 창 크기, Normal·Bulk, 손패·격자에서 확인했다. 수정 후 16개 조합의 수평 중심 오차는 0 CSS px, 수직 오차는 0.01 CSS px 미만이었다. | [빈 덱·Bulk 격자 전](../../artifacts/p7.4.5-r2/before/empty-bulk-grid-860.png) → [후](../../artifacts/p7.4.5-r2/after/empty-bulk-grid-860.png) · [검색 결과 없음 전](../../artifacts/p7.4.5-r2/before/filtered-normal-hand-1440.png) → [후](../../artifacts/p7.4.5-r2/after/filtered-normal-hand-1440.png) |
| 02 자원 부족 경고 | 비용 영역의 경고에 짙은 적갈색을 적용했다. 두 창 크기에서 일반 확정이 비활성 상태였고, 슬롯 부족과 미차감 안내를 읽을 수 있었다. | [전](../../artifacts/p7.4.5-r2/before/resource-warning-860.png) → [후](../../artifacts/p7.4.5-r2/after/resource-warning-860.png) |
| 03 Undo | 회복 조작부 아래에 가로 버튼과 방향 아이콘을 배치했다. 활성·비활성·호버·누르는 중·키보드 포커스 상태를 확인했다. 버튼 가장자리까지 클릭 영역이며 Normal·Bulk에서 회복 버튼과 카드 더미에 겹치지 않았다. | [최소 창 전](../../artifacts/p7.4.5-r2/before/undo-off-860.png) → [비활성 후](../../artifacts/p7.4.5-r2/after/undo-off-860.png) · [호버](../../artifacts/p7.4.5-r2/after/undo-hover-860.png) · [누르는 중](../../artifacts/p7.4.5-r2/after/undo-pressed-860.png) · [키보드 포커스](../../artifacts/p7.4.5-r2/after/undo-focus-860.png) |
| 04 추가 필터 | Universal 양피지 배경의 주요·보조·경고·비활성 색상을 구분했다. 행동 경제, 주문 속성, 카드 유형, 사거리, 태그의 다섯 제목과 보조 안내를 측정했다. | [전](../../artifacts/p7.4.5-r2/before/filters-1440.png) → [후](../../artifacts/p7.4.5-r2/after/filters-1440.png) · [최소 창](../../artifacts/p7.4.5-r2/after/filters-860.png) |
| 05 테마 선택 | 다섯 항목의 이름·설명 시작점을 같은 좌측 기준선에 맞췄다. 우측 체크 영역을 분리해 선택 여부에 따라 글자가 움직이지 않는다. 한 행 전체로 선택할 수 있었다. | [전](../../artifacts/p7.4.5-r2/before/themes-1440.png) → [후](../../artifacts/p7.4.5-r2/after/themes-1440.png) |
| 06 자원 장부 | 굵기, 구분선, 보석 간격과 잔여량·화살표 기준선을 구분했다. 단일 기본 슬롯 트랙의 중복 제목을 줄이고, 긴 자원명과 많은 보석은 필요한 공간을 따로 확보했다. | [Universal 전](../../artifacts/p7.4.5-r2/before/ledger-universal-matched-1440.png) → [Universal 후](../../artifacts/p7.4.5-r2/after/ledger-universal-matched-1440.png) · [동일 데이터 레거시](../../artifacts/p7.4.5-r2/after/ledger-oxblood-1440.png) |
| 07 캐릭터·덱 선택 | 시각적 외곽 전체를 기존 선택 컨트롤 하나가 덮는다. 2개 창 크기에서 컨트롤마다 5지점, 총 20지점을 실제 클릭해 모두 열리는 것을 확인했다. 열린 상태에서 화살표 방향이 바뀌었다. Enter·방향키 선택, Escape, Tab, 바깥 클릭과 포커스 복귀를 확인했다. | [일반 창 캐릭터 전](../../artifacts/p7.4.5-r2/before/select-character-1440-keyboard.png) → [일반 창 캐릭터 후](../../artifacts/p7.4.5-r2/after/select-character-1440.png) · [최소 창 덱 후](../../artifacts/p7.4.5-r2/after/select-deck-860.png) |

## 가독성 수치와 구조

| 항목 | 수정 전 | 수정 후 |
|---|---:|---:|
| 양피지 위 자원 부족 경고 | 1.28:1 | 7.23:1 |
| 추가 필터 분류 제목 | 1.79:1 | 10.16:1 |
| 추가 필터 보조 및 빈 태그 안내의 최저 대비 | 1.79:1 | 6.15:1 |
| Undo 비활성 글자 | 12.48:1 | 8.16:1 |
| Undo 호버 / 누르는 중 | [수정 전 상태 기록](../../artifacts/p7.4.5-r2/before.json) | 8.18:1 / 14.02:1 |

두 창 크기의 Windows 계산 스타일을 사용했다. 텍스처가 있는 곳에서는 공통 양피지 바탕색 `#eed9b4`를 기준으로 산출하고 실제 캡처와 함께 기록했다. Undo는 균일한 버튼 배경과 글자색으로 측정했다. 비활성 버튼의 글자 대비는 4.5:1 이상이며 가로 면적, 배경 및 테두리로 상태를 식별한다. 한국어 자원 그룹명의 굵은 글꼴이 Windows에서 실제 `MalgunGothicBold`로 렌더링되는 것을 확인했다. 자원명과 레벨은 600, 그룹명과 잔여량은 700을 적용했다. 잔여량에 고정 폭 숫자 옵션을 적용했다.

클레릭의 일반 슬롯과 신성 변환, 긴 사용자 정의 자원명, 워락의 계약 슬롯을 확인했다. 이전 Universal에서 공통 글자색에 가려졌던 슬롯/횟수 보석 색상은 저장한 값대로 나타난다. 일반 2레벨의 사용자 지정 초록색과 계약 슬롯의 사용자 지정 자주색을 포함했다. 채워진 보석, 빈 보석, 수치와 소진 텍스트를 함께 제공한다. 장부 외곽 실측은 일반 창 약 300.67×310.11, 최소 창 약 189.13×121.81 CSS px이며 수정 전후 일치했다.

[최소 창 Universal 전](../../artifacts/p7.4.5-r2/before/ledger-universal-matched-860.png) · [최소 창 Universal 후](../../artifacts/p7.4.5-r2/after/ledger-universal-matched-860.png) · [최소 창 같은 데이터 레거시](../../artifacts/p7.4.5-r2/after/ledger-oxblood-860.png) · [워락 계약 슬롯](../../artifacts/p7.4.5-r2/after/ledger-warlock.png)

## 회귀 및 검수 실행

- 실제 Windows 플레이 **60건** 재통과. 저장·재실행·백업 복원 상태도 일치했다. 기존 4개 테마를 실제로 전환했고 장부 텍스트 색상은 전후 일치했다. [플레이 결과](../../artifacts/p7.4.5-r2/play.json) · [테마 포함 수정 전](../../artifacts/p7.4.5-r2/before.json) · [수정 후](../../artifacts/p7.4.5-r2/after.json)
- 선택 상자의 외곽 좌표와 크기는 전후 일치했다. 하나의 글로우 레이어에서 기존 색·강도와 80/130ms 전환을 사용한다. 실제 버튼 가장자리에서 호버·클릭 사운드가 각각 1회만 재생되는 것을 확인했다. [키보드·Bulk·사운드 결과](../../artifacts/p7.4.5-r2/bulk-and-select.json) · [최소 창 Bulk 조작부](../../artifacts/p7.4.5-r2/after/bulk-controls-860-grid.png)
- 자동 테스트 564개, 타입 검사, 린트 통과. Art Lock 203개를 대조했고 승인 범위의 CSS 2개만 기준 해시와 다르다. 배경·카드·사운드 등을 포함한 패키지 에셋 134개 및 Electron 메인과 preload는 직전 후보와 동일하다. [테스트](../../artifacts/p7.4.5-r2/test-verified.log) · [타입·린트](../../artifacts/p7.4.5-r2/type-lint.txt) · [무결성](../../artifacts/p7.4.5-r2/integrity.json)
- 변경 파일은 [App.tsx](../../src/App.tsx), [ResourcePanel.tsx](../../src/components/ResourcePanel.tsx), [bridge.css](../../src/universal/bridge.css), [Interface.css](../../src/universal/Interface.css)다. 자원 엔진, DB, 복원 시스템 및 제품 버전은 변경하지 않았다. Windows 사용자 주관 평가와 별도 접근성 종합 검증은 인수 및 후속 검증 범위에 둔다.

[Open-Review.cmd](../../artifacts/p7.4.5-r2/Open-Review.cmd)를 더블 클릭하면 세 캐릭터가 담긴 새 격리 프로필로 검수용 Windows x64 앱이 열린다. 일반 사용자 권한에서 실제 앱 창이 열리는 것을 검증했다. 실패하면 창과 런처 로그에 원인이 표시된다. [런처 실행 기록](../../artifacts/p7.4.5-r2/launcher-windows.json)

P7.4.6은 이 검수판의 사용자 인수 이후에 진행한다.
