// Works 탭에 표시할 유튜브 영상 목록 (묶음별로 나눠서 보여줌).
// 각 묶음의 videos 에 유튜브 주소를 한 줄씩 추가하면 썸네일이 자동으로 만들어지고,
// 썸네일을 누르면 이 사이트 안에서 영상이 팝업으로 재생됩니다. (위에서부터 순서대로 표시)
// 지원 형식: watch?v=..., youtu.be/..., /shorts/..., /embed/...  (뒤에 &t=41s 를 붙이면 그 지점부터 재생)
//
// 새 묶음이 필요하면 { title: "...", sub: "...", videos: [ ... ] } 를 하나 더 추가하면 됩니다.
// 묶음의 videos 가 비어 있으면 빈 슬롯(자리 표시)이 보입니다.
window.VIDEO_GROUPS = [
  {
    title: "AI",
    sub: "ElevenLabs · Suno 활용 사운드 디자인",
    videos: [
      "https://www.youtube.com/watch?v=4z-VXR3mw5Q", //       퍼스트 디센던트 × 니어 오토마타
    ],
  },
  {
    title: "Trailer",
    sub: "트레일러 사운드 디자인",
    videos: [
      "https://www.youtube.com/watch?v=qvUGuGsBuiA&t=41s", // 포 아너
      "https://www.youtube.com/watch?v=fcwEFkh7s1Y", //       발로르 모르티스
      "https://www.youtube.com/watch?v=SNClrTHupKg", //       블러드 메시지
      "https://www.youtube.com/watch?v=SoOGr1NrDVM", //       리애니멀
    ],
  },
  {
    title: "In-game",
    sub: "인게임 사운드 디자인",
    videos: [
      "https://www.youtube.com/watch?v=f3ys7c31-N4", //       팬텀 블레이드 제로
      "https://www.youtube.com/watch?v=mPiz2rEvh2Q", //       갓 오브 워
      "https://www.youtube.com/watch?v=aBb8b4xjY7Q", //       애니메이션 릴
    ],
  },
  {
    title: "UI",
    sub: "UI 사운드 디자인",
    videos: [
      "https://www.youtube.com/watch?v=CRm5EHwePfA", //       리그 오브 레전드
    ],
  },
  {
    title: "Composition",
    sub: "작곡",
    videos: [
      "https://www.youtube.com/watch?v=hGcpKlSyI9I", //       작곡 1
      "https://www.youtube.com/watch?v=i517DqGzhvk", //       작곡 2
    ],
  },
];
