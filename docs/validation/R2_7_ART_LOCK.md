# R2.7 Universal Board Art Lock

2026-11-29 사용자 승인으로 Universal Board의 미술 설계, 이식, 공통 UI 및 마감을 동결했다. 마지막 등록 화면 마감 R4의 사용자 검수 4개 항목이 모두 통과했다.

## 기준 식별 및 복구

| 항목 | 기록 |
|---|---|
| 브랜치와 기준 커밋 | `local/p7.1-universal-board` · `1c197ccb79d6e1d25f987d673aa945bac399dd12` |
| 제품 버전 | `1.4.4` · Windows x64 R4 검수용 빌드 |
| 승인 소스의 범위 | 위 HEAD에 승인 시점의 추적 파일 변경 및 새 에셋·소스를 포함한 작업본 |
| 소스 아카이브 | [approved-source.zip](../../artifacts/r2.7-art-lock/approved-source.zip) · SHA‑256 `6ad463d661d05119bca36e894b5b2747af2f7214e40da3434407d41640bea6e8` |
| 파일별 검증 | [전체 목록 및 R4 실행 파일·ASAR 해시](../../artifacts/r2.7-art-lock/source-manifest.json) · ZIP에서 직접 읽은 915개 파일의 바이트 길이와 SHA‑256 일치 |
| 미술 무결성 | [에셋·CSS 및 표현 계층 203개 SHA‑256](../../artifacts/r2.7-art-lock/art-and-css.sha256) |
| Git 기록 | [동결 시점 상태](../../artifacts/r2.7-art-lock/git-status-at-lock.txt) · [추적 제품 파일의 이진 diff](../../artifacts/r2.7-art-lock/git-tracked-product-diff.patch) |

HEAD에는 이전 P7.1 커밋이 있고, 미술 복원과 최종 마감은 당시 작업 트리에 반영되어 있었다. 승인된 전체 소스는 ZIP을 기준으로 확인한다. 새 Git 커밋이나 태그는 생성하지 않았다. 복구나 비교가 필요하면 새 폴더에 소스 ZIP을 풀고 파일 목록의 해시를 확인한다. 이 아카이브는 소스·설정·테스트·문서를 보존하며, 작업 폴더에 있던 사용자 데이터 사본과 과거 배포 ZIP은 제외했다. 현재 문서와 P7.4 계획은 동결 시점 기록을 위해 이후 작성했다.

## 보존한 렌더링과 테스트

- R4 검수 빌드에서 실제 Windows Electron으로 [Normal 1920×1080](../../artifacts/r2.7-art-lock/evidence/windows-r4/normal-1920x1080.png), [Bulk 1920×1080](../../artifacts/r2.7-art-lock/evidence/windows-r4/bulk-1920x1080.png), [Normal 최소 창](../../artifacts/r2.7-art-lock/evidence/windows-r4/normal-860x440.png), [Bulk 최소 창](../../artifacts/r2.7-art-lock/evidence/windows-r4/bulk-860x440.png)을 캡처했다.
- 카드 등록, 환경 설정, 관리 메뉴, 라이브러리, 백업·복원, 캐릭터·덱, 슬리브, 덱 JSON·ZIP 교환, 자원 관리, 일괄 복원과 테마·추가 필터·USED·DECK·캐릭터 선택 화면을 보존했다. [R4 캡처 21장 및 런타임 정보](../../artifacts/r2.7-art-lock/evidence/windows-r4/capture-index.json)
- 기준판 자동 검증은 **40개 파일, 553개 테스트 통과**다. 실제 Windows Universal 통합 회귀와 R4 등록 검증 결과, 기존 단계의 시각·동작·해상도 검증 결과도 함께 보존했다. 기록된 자료는 새 실행과 과거 결과를 구분하고, 개별 파일의 출처와 해시를 연결한다. [증거 목록](../../artifacts/r2.7-art-lock/evidence/evidence-index.json)

## 동결한 표현 사양

| 영역 | 현행 기준 및 원본 |
|---|---|
| 보드 및 공통 UI | P6 승인본에서 이식한 Normal 24:52:24와 승인된 Bulk 배치. 중앙 황동 명판, 목재·가죽·양피지·밀랍, 종횡비와 알파 보존. `approved.css`, `bulk.css`, `bridge.css`, `Interface.css`, `Board.tsx` |
| 글로우 | A‑G8 코어 `#fff3d6`, 카드 황금색 `#e0bb6e`, 외곽 2·5·9px 및 내부 3px, 80ms 점등과 130ms 소등. HAND 상태가 겹쳐도 단일 발광 레이어 사용. USED는 두 장의 통합 실루엣, DECK은 카드 외곽, 빈 더미는 대체 포커스. 더미 클릭 펄스 230ms. `approved.css`, `bridge.css`, `PileEffects.tsx`, `Interactions.ts` |
| 빛과 그림자 | 패널 기준 깊이 IN PLAY 13, HAND 8, 상세 4, 장부 5, 더미 6, 회복 3px. 창과 인접 패널 간격에 따라 깊이를 제한한다. 접촉 그림자 `rgba(8,4,2,.97)`와 2px 블러, 바닥 캐스트 색 `#080402`와 불투명도 .73. 패널·오브제·더미별 나머지 광원, 재질 및 필터는 해시로 보존한 `approved.css`, `lighting.svg`, `Lighting.ts`, `Interactions.ts`와 원본 에셋이 기준이다. |
| 카드 더미와 수량 | USED 비정형 두 장 적층, R2‑B 부유감, 46px Free Glow 기본 크기, 창·자릿수에 따른 축소와 수량 전환 240ms. R5 나침반 기본 뒷면과 덱별 지정 → 사용자 전체 기본값 → 테마 기본값 순서. `approved.css`, `PileEffects.tsx`, `appearance.ts` |
| 모션 | DECK 셔플 280ms, Transform-only, 종료 후 글로우 재정렬. 오브제 모션·중단 조건과 마스크 원본 유지. 카드 확대 전환 220ms, 기울임 최대 6°, 복귀 350ms. 모션 감소 및 강제 색상 분기는 코드가 기준이다. |
| 사운드 | 승인 WAV 10개, Web Audio 48kHz. 게인은 호버 `0.039905`, 클릭 `0.28`, HAND `0.1345096990329862`, USED `0.14058533129758727`, DECK `0.17666805645445413`, 각 오브제 `1`. `src/assets/universal-board/audio` 및 `Interactions.ts` |
| HAND 및 등록 마감 | 좌우 알파 페이드 28px/16px, 26px 상단 여유와 9px 상승, 상태별 글로우. 공유 Universal 카드 면을 확대에 재사용하고 완성 이미지는 원본으로 표시. 카드 등록의 미리보기와 이미지 조작부 사이 12px. |

## 수정 및 승인 이력

| 단계 | 동결에 반영한 내용 |
|---|---|
| P6 → P7 이식과 R1 복원 | P6 승인 DOM·재질을 바탕으로 메인 보드와 실제 앱 기능 연결. 승인된 시청각 요소 복원 |
| R1-R1 및 명판 마감 | 장부 색·스크롤, Bulk 조판, 조작부 간격, 자원 장부 명판 수평 중앙 정렬 |
| R2 계열 대표 UI | 공통 Universal 양식, 상단 선택창, 대표 모달, 더미 포커스, R5 슬리브를 사용자 확인 |
| R2.5-B 전체 확장 | 하위 모달·팝오버 및 HAND 좌우 알파 페이드. 인수 검수 17개 중 16개로 확인된 범위 유지 |
| R2.5-B-R1 | HAND 선택 글로우와 다른 포커스 상태의 결합. 사용자 검수 6개 통과 |
| R2.5-B-R2 | HAND 수직 클리핑 해소. 사용자 검수 5개 통과 |
| R2.5-B-R3 | 확대 표현을 HAND·IN PLAY의 Universal 카드와 통일. 사용자 검수 6개 통과 |
| R2.5-B-R4 | 등록 이미지 조작부를 미리보기 아래로 복원. 사용자 검수 4개 통과와 함께 전체 미술 승인 |

승인된 기준의 특이사항도 함께 기록한다. 세로 스크롤바가 생기는 HAND에서는 상단 트랙이 렌더링 여유만큼 확장되며, 주문 슬롯의 직접 색상 선택은 Chromium 기본 선택기를 사용한다.

이후 변경은 기능 결함, 렌더링 오류, 접근성, 실제 데이터에 따른 조판 오류, 성능 문제에 한정한다. 승인된 미술을 바꾸는 작업에는 재현 근거와 해당 영역의 전후 비교를 남긴다. 미적 개편과 신규 장식은 범위 밖이다. 제품 검증의 다음 단계는 [P7.4 조사 및 합격 기준](P7_4_STABILITY_PLAN.md)이다.
