# 한울 후불 상조 공식 홈페이지

`index.html` 한 장으로 동작하는 반응형 정적 홈페이지입니다. 빌드 도구 없이 어떤 정적 호스팅
(GitHub Pages, Netlify, Vercel, Cafe24/가비아 웹호스팅 등)에 **이 폴더의 내용을 그대로** 올리면 됩니다.

## 올릴 파일 (배포 대상)

```
index.html          ← 홈페이지 본문 + SEO 메타 + JSON-LD 구조화 데이터
photos.json         ← 고객 장례 진행 사진(갤러리) 데이터
gallery-videos.json ← 진행사례 '추모·의전 영상' 데이터
robots.txt          ← 네이버/구글 검색 로봇 안내
sitemap.xml         ← 사이트맵 (이미지 포함)
assets/
  css/style.css
  js/main.js
  icons/favicon.svg
  img/              ← 최적화 이미지 (히어로·섹션·쇼츠 포스터·og-image·hanul-logo.png·favicon.png·apple-touch-icon.png)
  video/            ← 추모·의전 영상(memorial-01~03.mp4)과 카드·모달용 포스터(memorial-01~03-poster.jpg)
```

검수용 이미지 생성·스크린샷 도구는 배포 폴더 밖 `work/hanul-homepage-qa/` 에 있습니다.

## 정렬 원칙 — 올리는 것은 항상 최신이 맨 앞 (필수)

이 홈페이지에 올리는 모든 것(사진 · 추모·의전 영상 · 쇼츠 · 글이나 목록)은 **최신 항목이 맨 앞(첫 번째)** 에 오도록 한다.
새 항목은 항상 해당 목록의 **배열 맨 앞에 추가**하고, 기존 항목은 뒤로 밀어 둔다.

- `photos.json` — 카테고리(`binso` · `ipgwan` · `jangji` · `vehicle`) 안에서 번호가 큰 사진이 맨 앞 (`binso-12` → `binso-01`).
  `categories[].cover` 도 최신 사진(없으면 그 카테고리의 첫 사진)으로 둔다.
- `gallery-videos.json` — `videos` 배열 맨 앞이 최신 영상이며 대표 카드 포스터·재생 대상이 된다 (`memorial-03` → `memorial-02` → `memorial-01`).
- 쇼츠(`index.html` `#videoList`) — 최신 편이 맨 앞 (`13편` → `1편`).
- `assets/js/main.js` 가 파일 이름·id 끝의 번호(`-12`, `8편`)를 보고 **큰 번호가 앞에 오도록 자동 정렬**하므로, 번호가 붙은 항목은 배열 순서를 어떻게 넣어도 최신순으로 보인다.
  번호가 없는 항목(날짜나 이름만 있는 경우)은 번호 붙은 항목과 섞이면 자동 정렬을 건너뛰고 **배열에 적힌 순서(맨 앞이 최신)** 를 그대로 보여 준다.

## 이용 후기 (아담한 한 섹터 · 작성은 팝업 모달 · 의전 현장 사진 갤러리 바로 위)

`index.html` 의 `#review` 섹션은 승인된 후기만 보여 주는 아담한 카드 한 장이고, `후기 남기기` 버튼을 누르면 작성 모달(`#reviewModal`)이 열립니다. 제출하면 페이지 이동 없이 Formsubmit(https://formsubmit.co) AJAX로 접수되어 `k01077617440@gmail.com` 으로 메일이 옵니다.

- 소스에는 이메일 원본 대신 Formsubmit가 발급한 고유 주소(`https://formsubmit.co/ajax/e05a3d0317110b54f7f7f5a1d7416ad3`)만 넣습니다.
- 받는 메일의 항목: `작성자` · `이용 상품`(무빈소 2일장 / 가족장 3일장 / 일반장 3일장 / VIP 3일장 / 잘 모르겠음) · `후기 내용` · `공개 동의`(동의함).
- 스팸 방지: 숨김 필드 `_honey`(값이 채워지면 전송하지 않음).
- 주소를 바꾸려면 `assets/js/main.js` 의 `ENDPOINT` 와 `index.html` 의 form `action` 두 곳을 같이 바꿉니다. Formsubmit 첫 접수 때 받는 편지의 확인 링크를 누르면 활성화됩니다.
- 후기 게시: 메일로 받은 내용을 확인한 뒤 `reviews.json` 배열에 추가합니다. 형식은 `[{ "name": "김OO님", "product": "일반장 3일장", "content": "후기 본문" }]` 이고, 배열 순서대로(맨 앞이 먼저) 가로 스크롤 카드로 표시됩니다. 0건(`[]`)이면 "유가족분들의 소중한 후기를 기다리고 있습니다." 안내 한 줄만 보입니다.

## 도메인 연결 시 바꿀 곳

현재 도메인은 `https://hanulsangjo.com/` 로 가정해 두었습니다. 실제 도메인이 정해지면 아래 파일에서
`https://hanulsangjo.com/` 를 실제 주소로 일괄 바꿔 주세요.

- `index.html` (canonical, og:url, og:image, twitter:image, JSON-LD)
- `robots.txt` (`Sitemap:` 줄)
- `sitemap.xml` (`<loc>`, `<image:loc>`)

## 고객 장례 진행 사진(갤러리) 추가 방법

갤러리 첫 화면에는 `photos.json` 의 `categories` 에 있는 **대표 앨범 카드 4개**(빈소 사진 · 입관 사진 · 장지 사진 · 발인·의전 차량)가 보이고,
앨범 카드를 누르면 그 카테고리의 사진만 앨범 뷰어(썸네일 스트립 · 좌우 화살표/스와이프 · 카운터)로 열립니다.

1. 사진을 `assets/img/gallery/` 폴더에 넣습니다. (가로 1200px 내외, JPEG 권장, 500KB 이하 · 파일 이름은 `카테고리-번호.jpg` 로 번호를 하나 올려서)
2. `photos.json` 의 `photos` 배열에서 해당 `category` 묶음의 **맨 앞**에 `category` · `image` · `alt` 를 추가합니다. (최신 사진이 앨범 첫 장)
3. 카드 대표 사진을 바꾸려면 `categories` 의 해당 항목 `cover` 경로를 최신 사진으로 바꿉니다.

```json
{
  "category": "binso",
  "image": "assets/img/gallery/binso-12.jpg",
  "alt": "빈소 사진 12 — 한울 후불 상조가 차린 빈소 제단 (영정 얼굴·성함 모자이크 처리)"
}
```

사진 수(`11장`, `17장` 등)는 `photos` 배열의 `category` 개수를 세어 자동으로 표시됩니다.
유족 동의를 받은 경건한 사진만 올려 주세요(얼굴·영정·열린 관 등은 제외하고, 영정 얼굴·성함·차량 번호판은 모자이크 처리).

## 추모·의전 영상 (진행사례 갤러리 5번째 카드)

진행사례 갤러리에는 사진 앨범 4개 옆에 `추모·의전 영상` 카드가 하나 더 있고, `gallery-videos.json` 으로 관리합니다.
카드를 누르면 영상 모달이 열리고, 사용자가 재생 버튼을 눌러야 재생됩니다(자동 재생 없음). 닫기(X·바깥 클릭·Esc) 시 즉시 정지합니다.

1. 영상(mp4, faststart, 세로 3:4 권장, 100MB 이하)을 `assets/video/` 폴더에 넣습니다.
2. `ffmpeg -ss 4.2 -i assets/video/파일.mp4 -frames:v 1 -vf "crop=720:900:0:30" -q:v 3 assets/video/파일-poster.jpg` 처럼 대표 프레임을 4:5 포스터로 뽑습니다.
3. `gallery-videos.json` 의 `videos` 배열 **맨 앞**에 `id` · `title` · `src` · `poster` · `duration` 을 추가합니다. (최신 영상이 대표 카드와 목록 첫 번째)

카드의 편수(`1편`)는 `videos` 배열 길이로 자동 표시되고, 2편 이상이면 모달 안에 영상 목록(썸네일 스트립·좌우 이동)이 자동으로 생깁니다.
모자이크 처리된 최종본만 올려 주세요.

## 쇼츠 영상

`index.html` 의 `#videos` 섹션에 유튜브 쇼츠 1~13편이 들어 있습니다. 카드를 누르면 재생 모달이 열리고,
새 영상을 추가할 때는 카드 한 개를 복사해 `href` · `data-video-id` · `data-video-title` · 이미지 경로만
바꿔 주면 됩니다. 목록(`#videoList`)은 **맨 앞에 추가**하고, 편수(`data-video-title` 의 `N편`)를 하나 올립니다 —
`main.js` 가 편수가 큰 것부터(최신 편이 맨 앞) 자동으로 정렬합니다.
