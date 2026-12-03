# Design Direction — Hakjun Lee Portfolio

**Mood:** 미래지향적인 테크 디자인 + 정교한 미니멀리즘
**Reference mix:** NVIDIA(강한 녹색 정체성) · Nothing(독특한 테크 미니멀) · Linear(정교한 다크 UI/레이아웃) · Vercel(절제된 다크 인터페이스)

방향: 녹색의 존재감을 높이고, 선명한 포인트 컬러와 어두운 배경의 대비를 적극 활용한다.
녹색은 버튼 색으로만 쓰지 않고 **데이터 시각화, 인터랙션, 활성 상태, 미세한 발광 효과**까지 일관되게 사용한다.

## Color system (중심: `#00E676` + `#080B09`)

| Token | Hex | 용도 |
|---|---|---|
| Background | `#080B09` | 메인 배경 |
| Surface | `#101713` | 카드 배경 |
| Elevated | `#18231C` | 강조 영역 |
| Primary | `#00E676` | 메인 포인트 (Digital Green) |
| Secondary | `#00B85C` | 보조 포인트 |
| Glow | `#123D28` | 은은한 녹색 효과 |
| Text | `#F2F5F2` | 기본 텍스트 |
| Muted | `#89958C` | 보조 텍스트 |

메인 그린 후보(채택: Digital Green): Cyber Lime `#76FF03`, Tech Emerald `#00C853`, Neon Mint `#39FF88`.

## Details

| 요소 | 스타일 |
|---|---|
| 폰트 | Geist / Inter (한글은 Pretendard Variable 폴백), 모노는 Geist Mono |
| 모서리 | 6–10px |
| 테두리 | 얇은 다크 그레이 |
| 버튼 | 선명한 녹색 |
| 차트 | 녹색 + 회색 |
| 애니메이션 | 부드러운 Fade / Glow |
| 배경 효과 | 은은한 Radial Gradient |

## Site structure

- `index.html` — Home
- `about.html` — About (사진 + 소개 문구 나란히 · 학력 · 자격증 · Tools)
- `works.html` — Works ("Video": 유튜브 썸네일 목록, `videos.js` 에 주소 추가)
- `analysis.html` — Analysis (Implementation: UE5 · Wwise 문서 카드 / Reverse Design: 역기획서 PDF 뷰어)
- `contact.html` — Contact (클릭 복사 연락처)

## Stack

빌드 도구 없는 정적 사이트: 순수 HTML / CSS / JS. 토큰은 `styles.css`의 `:root` CSS 변수로 관리.
`prefers-reduced-motion` 대응, 스킵 링크, 포커스 링 포함.

## Favicon

로고(`jun` + 소리 파동)는 파비콘에서만 사용. 파일은 `assets/favicon/`, 루트에 `favicon.ico`.

## Home — GREEN COSMOS (`engine.js`)

녹색빛 우주. 검은 공간 한가운데 천천히 도는 녹색 나선 은하, 그 뒤로 옅은 성운과 먼 별들.
기계 부품(기어·링·눈금)은 쓰지 않는다. 녹색은 빛으로만 쓴다.

**레이어**
1. Core — 은하 중심의 녹색 별빛 (항상 카메라를 향하는 빛, 천천히 맥동)
2. Galaxy — 나선팔 2개의 별 입자(약 26,000개, 휴대폰 12,000개) + 팔을 따라 흐르는 옅은 가스, 원반 전체의 은은한 빛
3. Nebula — 화면 뒤의 녹색·청록 성운 (셰이더 노이즈, 가장자리는 어둡게)
4. Stars — 아주 먼 별 + 가끔 십자 빛으로 반짝이는 별

**색** (빛으로만): 중심 `#F2FFF3` → 민트 `#8CFFBF` → 그린 `#1AFF80` → 청록 `#00CC9E` → 바깥 `#006B42`, 배경 Void Black `#080B09`.
드물게 시안·옅은 금빛 별을 섞어 반짝임을 준다.

**움직임**
- Load: 흩어진 별들이 2.4초 동안 모여 은하가 된다
- Idle: 은하가 천천히 회전(중심부는 조금 더 빠르게), 별이 반짝이고 성운이 아주 느리게 흐른다
- Mouse: 은하가 마우스 쪽으로 기울고, 중심에 가까울수록 코어가 밝아지고 회전이 빨라진다
- Click: 코어 점화 → 빛의 고리가 은하 면을 따라 퍼짐 → 별들이 소용돌이치며 퍼졌다가(0~0.32초) 0.85초부터 다시 모인다(~2.25초)
- Audio reactive(준비됨): low → 회전 속도, mid → 성운 밝기, high → 별 크기, volume → 코어 밝기

**소리 연결 지점**
- `window.SoundEngine.setLevels({ low, mid, high, volume })` — 0~1 값, Web Audio AnalyserNode에서 넣으면 됨 (아직 안 씀)
- 클릭 시 `engine:ignite` 이벤트 발생 → 작동음/임팩트 사운드 재생에 사용
- `window.SoundEngine.hover` — 마우스가 은하 중심에 가까운 정도 0~1

## Home — SOUND (`sound.js`, 소리 파일은 맨 위 폴더의 `01-…07-*.mp3`)

오른쪽 아래 `Sound` 버튼(모바일은 오른쪽 위)을 눌러야만 소리가 켜진다. 켠 상태는 `localStorage("hj-sound")`에 기억했다가
다음 방문 때 첫 클릭·터치·키 입력에 이어서 재생(브라우저 자동재생 규칙). 버튼 위에 마우스를 올리면 `헤드폰 권장`.

| 파일 | 소리 | 언제 · 제어 |
|---|---|---|
| `01-ambient-loop.mp3` (48.97초 루프) | 우주 배경음 (이학준 SPACE, E 드론) | 켜져 있는 동안 계속, Sound On 때 서서히 커짐 |
| `03-move-loop.mp3` (8초 루프, 모노) | 낮고 부드러운 숨결 (고음 없음) | 마우스 움직이는 속도만큼 커지고, HRTF로 마우스 쪽에서 들림 |
| `04-click.mp3` | 열림 (Magic Spell Magic Impact + 아주 긴 우주 리버브) | 클릭(`engine:ignite`) 즉시. 가장 큰 지점 0.33초 = 은하가 가장 크게 퍼지는 순간 |
| `05-reassemble.mp3` | 닫힘 (Bass Dive … Metallic Downer + 아주 긴 우주 리버브) | 클릭 0.8초 뒤. 1.57초 = 가장 빠르게 모이는 순간, 약 2.3초 '쿵' = 다 모임 |
| `06-sound-on.mp3` / `07-sound-off.mp3` | 몽글한 UI 화음 (E4+B4 / B3+E4) | 버튼. 끄면 루프를 0.2초 만에 줄이고 1.8초 뒤 오디오 정지 |

- `02-hover-loop.mp3`는 더 이상 쓰지 않는다 (배경음 + 마우스 소리만).
- 열림/닫힘 리버브: 약 6초 길이, 110~160 Hz 위에만 걸어서 저음은 단단하게, 고음은 어둡게.
- 루프 파일은 앞뒤 0.5초를 루프의 끝/처음으로 채워 두었다 → `loopStart = 0.5`, `loopEnd = 0.5 + 길이`로 반복하면 이음새 없음.
- 소리 파일을 바꾸면 `sound.js`의 `VER` 숫자를 올린다 (브라우저가 예전 파일을 쓰지 않게).
- 탭이 숨겨지거나 다른 페이지로 넘어갈 때 소리를 부드럽게 줄인다. 볼륨 밸런스는 `sound.js`의 `LEVEL`.

**레이아웃**: 좌상단 이름 · 우상단 메뉴 · 화면 정중앙 은하 · 좌하단 소개 문구 · 우하단 Sound 버튼 (격자·HUD 없음)
**기술**: Three.js 0.170 (CDN importmap) + UnrealBloom 후처리 + GLSL 셰이더. 빌드 도구 없음.
