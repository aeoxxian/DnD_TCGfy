# P7.4.1 카드 호환성 검증

P7.4.0-R1에서 승인된 Windows x64 후보에서 검증했다. 카드 앞면의 9개 표시 경로와 저장·교환·복원은 통과했다. Universal 휴지통 목록에서 이전 카드 프레임을 사용하는 표시 일관성 결함 1건을 재현했다.

시험 환경은 Windows 빌드 10.0.26300, Electron 45.3.3, 1440×900 앱 뷰포트, DPR 1이다. 검증용 프로필과 파일 사본에서만 등록·삭제·복원을 수행했다. 기준 후보 ASAR의 SHA-256은 `59b34a849932146091d7a6fe81e3b3e3fe198db1c29fde2576a3db1f98a8015e`다.

## 카드 유형과 실제 Windows 화면

로컬의 이스마엘 TCG 카드 15장 ZIP에서 `01_죽음의 부름.png` 원본 한 장을 추출해 사용했다. 나머지는 이미지 특성을 통제한 시험 도형과 합성 텍스트를 사용했다. 혼합 언어 제목은 여섯 카드에, 5,278자 설명은 이미지 없는 카드에 입력했다. 표의 체크는 Windows 원본 캡처 링크다.

| 카드 유형 | 입력 크기 | 판정 | 등록 | 수정 | 손패 | 격자 | IN PLAY | USED | 확대 | 라이브러리 | Bulk |
|---|---:|---|---|---|---|---|---|---|---|---|---|
| 완성형 TCG · 실제 사용 에셋 | 1,031×1,526 | PASS | [✓](../../artifacts/p7.4.1/windows-33cISf/actual-full-registration.png "등록") | [✓](../../artifacts/p7.4.1/windows-33cISf/actual-full-edit.png "수정") | [✓](../../artifacts/p7.4.1/windows-33cISf/actual-full-hand.png "손패") | [✓](../../artifacts/p7.4.1/windows-33cISf/actual-full-grid.png "격자") | [✓](../../artifacts/p7.4.1/windows-33cISf/actual-full-in-play.png "IN PLAY") | [✓](../../artifacts/p7.4.1/windows-33cISf/actual-full-used.png "USED") | [✓](../../artifacts/p7.4.1/windows-33cISf/actual-full-zoom.png "확대") | [✓](../../artifacts/p7.4.1/windows-33cISf/actual-full-library.png "라이브러리") | [✓](../../artifacts/p7.4.1/windows-33cISf/actual-full-bulk.png "Bulk") |
| 외곽 투명 PNG · 완성형 | 460×690 | PASS | [✓](../../artifacts/p7.4.1/windows-33cISf/alpha-full-registration.png "등록") | [✓](../../artifacts/p7.4.1/windows-33cISf/alpha-full-edit.png "수정") | [✓](../../artifacts/p7.4.1/windows-33cISf/alpha-full-hand.png "손패") | [✓](../../artifacts/p7.4.1/windows-33cISf/alpha-full-grid.png "격자") | [✓](../../artifacts/p7.4.1/windows-33cISf/alpha-full-in-play.png "IN PLAY") | [✓](../../artifacts/p7.4.1/windows-33cISf/alpha-full-used.png "USED") | [✓](../../artifacts/p7.4.1/windows-33cISf/alpha-full-zoom.png "확대") | [✓](../../artifacts/p7.4.1/windows-33cISf/alpha-full-library.png "라이브러리") | [✓](../../artifacts/p7.4.1/windows-33cISf/alpha-full-bulk.png "Bulk") |
| 세로 고해상도 JPEG · 삽화 | 4,400×6,000 | PASS | [✓](../../artifacts/p7.4.1/windows-33cISf/portrait-high-registration.png "등록") | [✓](../../artifacts/p7.4.1/windows-33cISf/portrait-high-edit.png "수정") | [✓](../../artifacts/p7.4.1/windows-33cISf/portrait-high-hand.png "손패") | [✓](../../artifacts/p7.4.1/windows-33cISf/portrait-high-grid.png "격자") | [✓](../../artifacts/p7.4.1/windows-33cISf/portrait-high-in-play.png "IN PLAY") | [✓](../../artifacts/p7.4.1/windows-33cISf/portrait-high-used.png "USED") | [✓](../../artifacts/p7.4.1/windows-33cISf/portrait-high-zoom.png "확대") | [✓](../../artifacts/p7.4.1/windows-33cISf/portrait-high-library.png "라이브러리") | [✓](../../artifacts/p7.4.1/windows-33cISf/portrait-high-bulk.png "Bulk") |
| 가로 WebP · 삽화 | 1,000×380 | PASS | [✓](../../artifacts/p7.4.1/windows-33cISf/landscape-registration.png "등록") | [✓](../../artifacts/p7.4.1/windows-33cISf/landscape-edit.png "수정") | [✓](../../artifacts/p7.4.1/windows-33cISf/landscape-hand.png "손패") | [✓](../../artifacts/p7.4.1/windows-33cISf/landscape-grid.png "격자") | [✓](../../artifacts/p7.4.1/windows-33cISf/landscape-in-play.png "IN PLAY") | [✓](../../artifacts/p7.4.1/windows-33cISf/landscape-used.png "USED") | [✓](../../artifacts/p7.4.1/windows-33cISf/landscape-zoom.png "확대") | [✓](../../artifacts/p7.4.1/windows-33cISf/landscape-library.png "라이브러리") | [✓](../../artifacts/p7.4.1/windows-33cISf/landscape-bulk.png "Bulk") |
| 정사각 저해상도 PNG · 삽화 | 32×32 | PASS | [✓](../../artifacts/p7.4.1/windows-33cISf/square-low-registration.png "등록") | [✓](../../artifacts/p7.4.1/windows-33cISf/square-low-edit.png "수정") | [✓](../../artifacts/p7.4.1/windows-33cISf/square-low-hand.png "손패") | [✓](../../artifacts/p7.4.1/windows-33cISf/square-low-grid.png "격자") | [✓](../../artifacts/p7.4.1/windows-33cISf/square-low-in-play.png "IN PLAY") | [✓](../../artifacts/p7.4.1/windows-33cISf/square-low-used.png "USED") | [✓](../../artifacts/p7.4.1/windows-33cISf/square-low-zoom.png "확대") | [✓](../../artifacts/p7.4.1/windows-33cISf/square-low-library.png "라이브러리") | [✓](../../artifacts/p7.4.1/windows-33cISf/square-low-bulk.png "Bulk") |
| 이미지 없음 · 장문 설명 | 5,278자 | PASS | [✓](../../artifacts/p7.4.1/windows-33cISf/no-image-registration.png "등록") | [✓](../../artifacts/p7.4.1/windows-33cISf/no-image-edit.png "수정") | [✓](../../artifacts/p7.4.1/windows-33cISf/no-image-hand.png "손패") | [✓](../../artifacts/p7.4.1/windows-33cISf/no-image-grid.png "격자") | [✓](../../artifacts/p7.4.1/windows-33cISf/no-image-in-play.png "IN PLAY") | [✓](../../artifacts/p7.4.1/windows-33cISf/no-image-used.png "USED") | [✓](../../artifacts/p7.4.1/windows-33cISf/no-image-zoom.png "확대") | [✓](../../artifacts/p7.4.1/windows-33cISf/no-image-library.png "라이브러리") | [✓](../../artifacts/p7.4.1/windows-33cISf/no-image-bulk.png "Bulk") |

완성형 카드 이미지는 원본 프레임과 제목만 보였다. 투명 PNG 외곽에서는 뒤쪽 보드가 드러났고 앱의 알파 감지도 일치했다. 삽화는 비율을 유지하며 승인된 카드 표현 안에 표시됐다. 무이미지 카드는 기본 카드 표현을 사용했다. 장문 설명은 마지막 표식까지 스크롤할 수 있었고, 혼합 언어 제목은 등록 양식과 카드 상세에서 온전히 유지됐다. [장문 마지막 문단](../../artifacts/p7.4.1/windows-33cISf/long-description-tail.png)

## 원본과 데이터 왕복

| 검증 항목 | 판정 | 관측 |
|---|---|---|
| 원본 등록 | PASS | 최초 이미지 5개를 입력 파일과 관리 파일의 SHA-256·바이트 수·해상도·알파 채널로 대조했다. HAND 등의 썸네일은 화면용 캐시이며 확대와 IN PLAY는 관리 원본을 불러왔다. |
| 이미지 교체 및 모드·이름 변경 | PASS | 가로 삽화를 PNG로 교체하고 완성형으로 변경했다. 카드 ID 유지, 새 파일 SHA-256 일치, 이전 원본 보존을 확인했다. [교체 미리보기](../../artifacts/p7.4.1/windows-33cISf/edited-replacement-preview.png) |
| 휴지통·복원·영구 삭제 후 재등록 | PASS | 세로 카드 복원 시 원래 카드 ID와 이미지 ID가 유지됐다. 정사각 카드 영구 삭제 후 같은 원본으로 다시 등록할 때 새 카드 ID가 생겼고 원본 SHA-256은 일치했다. |
| 사용자 슬리브 및 재실행 | PASS | 투명 PNG 뒷면을 전체 기본값으로 지정했다. 재실행 후 실제 덱 더미에 적용됐고 앞면·설정과 관리 이미지 7개가 일치했다. [선택 화면](../../artifacts/p7.4.1/windows-33cISf/custom-sleeve-picker.png) · [재실행 화면](../../artifacts/p7.4.1/windows-33cISf/restarted-custom-sleeve.png) |
| 덱 ZIP 가져오기 | PASS | 격리 프로필에 새 덱으로 가져왔다. 원본 5개와 카드 이름·설명·이미지 모드가 일치했다. [가져오기 미리보기](../../artifacts/p7.4.1/windows-33cISf/deck-zip-preview.png) |
| 전체 ZIP 복원 | PASS | 별도 빈 프로필에 전체 복원했다. 관리 원본 7개, 카드 ID·정의·외형 및 슬리브 설정이 일치했다. [복원 후 화면](../../artifacts/p7.4.1/windows-33cISf/whole-backup-restored.png) |
| 손상·미지원·확장자 불일치 | PASS | 잘린 PNG, JPEG를 PNG로 바꾼 파일, GIF를 기존 카드 교체 화면에서 각각 거부했다. 기존 카드·설정·원본과 이미지 목록에 변화가 없었다. [손상](../../artifacts/p7.4.1/windows-33cISf/error-damaged.png) · [형식 불일치](../../artifacts/p7.4.1/windows-33cISf/error-wrong-extension.png) · [GIF](../../artifacts/p7.4.1/windows-33cISf/error-unsupported.png) |
| 관리 원본 물리 누락과 복귀 | PASS | 시험 사본에서 원본 PNG 한 장을 잠시 옮겼다. IN PLAY가 읽기 오류를 표시했고 카드 정의와 이미지 참조는 유지됐다. 파일을 돌려놓고 재시작하자 전체 복원 직후와 데이터·원본 해시가 다시 일치했다. [오류 표시](../../artifacts/p7.4.1/windows-33cISf/missing-original-safe-fallback.png) |

재실행한 원본 프로필과 덱 ZIP·전체 ZIP 수신 프로필에서 6장 모두 IN PLAY와 확대를 다시 열었다. 덱 순서, 이미지 표시 모드, 원본 해상도가 세 프로필에서 같았다. [덱 ZIP 복원 후 확대](../../artifacts/p7.4.1/windows-33cISf/display-exchange-actual-full.png) · [전체 ZIP 복원 후 투명 카드 확대](../../artifacts/p7.4.1/windows-33cISf/display-restored-alpha-full.png) · [세 프로필 렌더링 대조](../../artifacts/p7.4.1/windows-33cISf/display-after-roundtrip.json)

비교한 프로필의 SQLite 빠른 무결성 검사가 모두 정상이고 외래 키 위반은 0건이었다. 주 Windows 실행 중 렌더러 오류는 0건이었다. [원본 해시·해상도·렌더링 수치](../../artifacts/p7.4.1/windows-33cISf/results.json)

## 발견 결함

2026-11-30 후속 시험에서 P741-D01 수정과 구형 네 테마 회귀 검증을 완료했다. 아래 표는 최초 재현 기준이다. [수정 전후와 검증 결과](P7_4_1_R1_AND_P7_4_2_STRESS.md)

| ID | 등급 | 판정 | 범위와 권장 수정 |
|---|---|---|---|
| P741-D01 | P2 | FAIL | Universal에서 삽화 카드와 이미지 없는 카드를 휴지통으로 이동하면 목록 썸네일에 구형 테마 프레임이 나온다. 완성형 이미지 카드는 자기 프레임이 유지됐다. 같은 카드를 확대하면 Universal 프레임으로 돌아온다. `TrashManager.tsx`의 목록 `CardFace`가 활성 보드 표현을 전달받도록 하는 방향을 권장한다. 이미지와 복원 ID는 유지됐다. [휴지통 목록](../../artifacts/p7.4.1/windows-33cISf/portrait-high-trash.png) · [같은 카드 확대](../../artifacts/p7.4.1/windows-33cISf/portrait-high-trash-zoom.png) · [이미지 없는 휴지통 카드](../../artifacts/p7.4.1/windows-33cISf/trash-no-image.png) |

이번 시험에서 P0·P1 결함은 발견되지 않았다. 제품 코드 및 R2.7 미술 파일은 변경하지 않았다.

## 회귀 검증 및 후속 범위

- 자동 테스트 40개 파일 560개, 타입 검사와 린트가 통과했다. 같은 Windows 후보의 Universal 및 클래식 회귀 검사도 모두 통과했다. [자동 테스트](../../artifacts/p7.4.1/auto.log) · [타입](../../artifacts/p7.4.1/types.log) · [린트](../../artifacts/p7.4.1/lint.log) · [Windows 회귀 상태](../../artifacts/p7.4.1/regression-status.txt)
- R2.7 승인 목록 203개 SHA-256 및 P7.4.0-R1 적용 범위를 재확인했다. [무결성 대조](../../artifacts/p7.4.1/art-lock.json) · [재현 스크립트](../../artifacts/p7.4.1/card-compatibility.mjs)
- **NOT RUN** · 다른 실제 카드 제작 도구의 출력물, 실사용 최대 크기의 덱·출력 파일, 장시간 세션, 모든 테마·해상도·운영체제 배율을 조합한 카드 전수 검증. 다음 스트레스 단계에서는 큰 덱과 고해상도 파일을 함께 사용해 응답성·메모리·이미지 읽기 실패를 확인한다.
- 전체 교체 도중 강제 종료, 불완전한 복원 상태, 디스크 공간 부족은 [P7.4.4 필수 복원 장애 시험](P7_4_STABILITY_PLAN.md#p744-필수-복원-장애-시험)으로 이관했다. 구버전 위험과 복귀 절차는 [P7.4.0-R1 복귀 문서](P7_4_0_R1_DATA_SAFETY.md)에 있다.
