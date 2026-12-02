# TCGFY v1.5.1 최종 검증

## 통합 기준

v1.5.0 기준 커밋 `2b7dd71eddc7081c28bccbc96a3d56be701defbe` 이후 승인된 카드·필터·조작 편의 수정, DECK 카운트업과 펄스, USS 1.0 / M02 및 SFX-001~008, UI-008-R3를 통합했습니다. UI-008-R3의 기존 6색, Normal·Bulk 렌더링, 음향 연동, 성능은 사용자 최종 승인 기록을 적용했습니다.

제품 표시명, 창 제목, 실행 파일과 NSIS 메타데이터를 TCGFY v1.5.1로 정리했습니다. 기존 앱 ID `local.dndtcgfy.desktop`, 내부 패키지 `dnd-tcg-fy`, 데이터 경로 `%APPDATA%\DnD TCG-fy`를 유지합니다. NSIS의 시작 메뉴 및 바탕 화면 바로가기 설정은 제품명 TCGFY를 사용합니다.

## 자동 검증과 패키지

- 자동 테스트 43개 파일, 582개 통과. 첫 실행에서 이전 함수 인자를 기대한 UI 테스트 한 건을 발견해, 승인된 무소모 주문 음향 분기에 필요한 카드 유형 인자를 검증하도록 테스트만 갱신했습니다. [전체 테스트](artifacts/v151-final/tests.log)
- 타입 검사와 린트 통과. Production Build 성공. Vite의 대형 청크 및 Zod 주석 경고가 기록됐습니다. [타입 검사](artifacts/v151-final/types.log) · [린트](artifacts/v151-final/lint.log) · [빌드](artifacts/v151-final/build-final.log)
- Node 24.22.3, Electron 45.3.3, electron-builder 26.18.0, Windows 10.0.26300 환경에서 x64 NSIS를 생성했습니다. 설치 EXE의 내장 앱 파일 124개가 빌드 출력과 SHA-256으로 일치합니다. 설치 EXE와 앱의 Windows 메타데이터는 TCGFY 1.5.1입니다. 코드 서명 상태는 NotSigned입니다. [설치 파일 검증](artifacts/v151-final/package-verified.json)
- 정식 패키지에는 검수 프로필, 검수 실행기, 시험 카드 및 검수 도구를 넣지 않았습니다. 이전 검수에서 썼던 대체 FLAC는 원본을 별도 보존하고 정식 패키지에서는 제외했습니다. 승인 원본 M02 WAV 155개와 g148_pair, Overtone Forge가 정식 패키지에서 원본 해시와 일치합니다. [음원 검증](artifacts/v151-final/verified-build.json)

## 실제 Windows 실행과 데이터

설치 EXE에서 추출한 정식 실행 파일로 빈 프로필에서 시작 및 재실행을 확인했습니다. 기존 프로필은 파일 350개의 사본을 확보하고 SHA-256을 대조했습니다. SQLite 무결성, 외래 키와 이미지 52개의 해시를 확인했습니다. 이 백업에서 별도로 격리한 데이터로 두 번 실행한 뒤 비교한 결과, DB 스키마 12의 논리 데이터 30개 테이블과 이미지 52개가 모두 동일했습니다. 원래 사용자 프로필과 설치본은 변경하지 않았습니다. [시작·호환성 결과](artifacts/v151-final/startup-check.json)

Windows에서 Normal·Bulk와 860×440, 기존 테마 4종, 기준 6색과 사용자 지정 색상, 소진·연소·수동 및 혼합 차감·회복·모션 줄이기를 확인했습니다. DECK은 실제 셔플에서 0부터 항목 수까지 전환했고 1.24 스케일과 100ms 펄스·80ms 호출 제한을 확인했습니다. 보석 12개 동시 차감 3회의 p95는 17.1·17.3·16.9ms였습니다. 검수판의 p95 16.9ms 대비 최대 0.4ms 차이가 있었으며 세 번 모두 임시 Canvas가 종료 후 제거됐습니다. Windows 실제 배율 100%에서 시험했고 125%·150%는 Electron 모의 배율을 사용했습니다. [화면·성능 실측](artifacts/v151-final/crystal-check.json)

USS는 Windows에서 인수 항목 18개를 통과했습니다. 실차감 주문 슬롯은 Razor, 포인트 주문과 비주문 자원은 Forge, 혼합 차감은 Razor 한 번을 확인했습니다. 수동 주문 슬롯과 비주문 차감은 독립된 매핑을 유지했고, 재요청·실패·취소·무소모 비주문 사용에는 전용 소리가 없었습니다. 신규 소비음과 수동 차감음은 앱이 요청한 에셋 경로, SHA-256과 디코딩 PCM을 대조했습니다. 토글 게인은 자동 테스트에서 0.66으로 확인했습니다. [음향 인수 결과](artifacts/v151-final/sound-check.json)

## 주요 변경 파일

- `package.json`, `package-lock.json`, `index.html`, `electron/main.ts`, `src/App.tsx`, `src/universal/Board.tsx`의 버전과 표시명
- `src/universal/PileEffects.tsx`, `approved.css`, `src/components/Appearance.tsx`의 덱·사용 더미 표현과 조작
- `src/universal/Sound.ts`, `SoundPolicy.ts`, `Interactions.ts`, `src/assets/uss-m02/`의 승인된 음향
- `src/components/ResourcePanel.tsx`, `src/universal/GemColors.ts`, `GemCombustion.ts`, `bridge.css`의 장부 보석, 연소 및 확정 이벤트 연결
- `src/components/Filters.tsx`, `CardUseRules.tsx`, `CardCostEditor.tsx`, `CardMetadataFields.tsx`와 관련 데이터 계약의 승인된 입력 및 필터 개선

## 잔여 위험과 보존본

같은 설치 ID를 사용하는 실제 설치본에 영향을 주지 않도록 이 PC에서는 NSIS 설치·업데이트·제거와 바로가기 생성 자체를 실행하지 않았습니다. 추출된 실행 파일과 설치 설정을 검증했습니다. 실제 Windows 125%·150% 배율과 장시간 메모리 추세는 미검증입니다. 이전 단계의 초기 GPU 합성 지연과 60분 응답성 p95 기준 미달 기록을 유지합니다. 실제 볼륨 포화, OS 및 전원 장애도 미검증입니다.

검증한 범위에서 릴리스를 차단할 결함은 발견되지 않았습니다. 기존 설치·검수본, 복구 사본과 최종 승인 명세를 별도 보존했습니다. 로컬 릴리스 태그는 `v1.5.1`입니다.

- [Windows x64 Setup](artifacts/v151-final/windows/TCGFY-Setup-1.5.1-x64.exe) · [소스 ZIP](artifacts/v151-final/TCGFY-v1.5.1-source.zip) · [SHA-256](artifacts/v151-final/SHA256SUMS.txt)
- [릴리스 노트](RELEASE_NOTES_v1.5.1.md) · [개발 인계 및 복귀 안내](HANDOFF_v1.5.1.md) · [UI-008-R3 승인 검수 자료](artifacts/v151-crystal/REVIEW.md)
