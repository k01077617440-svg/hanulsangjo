# 한울 후불 상조 공식 홈페이지

`index.html` 한 장으로 동작하는 반응형 정적 홈페이지입니다. 빌드 도구 없이 어떤 정적 호스팅
(GitHub Pages, Netlify, Vercel, Cafe24/가비아 웹호스팅 등)에 **이 폴더의 내용을 그대로** 올리면 됩니다.

## 올릴 파일 (배포 대상)

```
index.html      ← 홈페이지 본문 + SEO 메타 + JSON-LD 구조화 데이터
photos.json     ← 고객 장례 진행 사진(갤러리) 데이터
robots.txt      ← 네이버/구글 검색 로봇 안내
sitemap.xml     ← 사이트맵 (이미지 포함)
assets/
  css/style.css
  js/main.js
  icons/favicon.svg
  img/          ← 최적화 이미지 (히어로·섹션·쇼츠 포스터·og-image·hanul-logo.png·favicon.png·apple-touch-icon.png)
```

검수용 이미지 생성·스크린샷 도구는 배포 폴더 밖 `work/hanul-homepage-qa/` 에 있습니다.

## 도메인 연결 시 바꿀 곳

현재 도메인은 `https://hanulsangjo.com/` 로 가정해 두었습니다. 실제 도메인이 정해지면 아래 파일에서
`https://hanulsangjo.com/` 를 실제 주소로 일괄 바꿔 주세요.

- `index.html` (canonical, og:url, og:image, twitter:image, JSON-LD)
- `robots.txt` (`Sitemap:` 줄)
- `sitemap.xml` (`<loc>`, `<image:loc>`)

## 고객 장례 진행 사진(갤러리) 추가 방법

1. 사진을 `assets/img/gallery/` 폴더에 넣습니다. (가로 1200px 내외, JPEG 권장, 500KB 이하)
2. `photos.json` 의 해당 항목에 `image` 경로와 `alt` 를 적습니다.

```json
{
  "id": "binso",
  "label": "빈소 의전",
  "caption": "빈소 제단과 조문 맞이",
  "image": "assets/img/gallery/binso-01.jpg",
  "alt": "한울 후불 상조가 차린 빈소 제단"
}
```

`image` 가 `null` 인 항목은 "사진 등록 예정" 안내 카드로 표시됩니다. 항목을 더 추가하거나 줄여도
그대로 갤러리에 반영됩니다. 유족 동의를 받은 경건한 사진만 올려 주세요(얼굴·영정·열린 관 등은 제외).

## 쇼츠 영상

`index.html` 의 `#videos` 섹션에 유튜브 쇼츠 1~7편이 들어 있습니다. 카드를 누르면 재생 모달이 열리고,
새 영상을 추가할 때는 카드 한 개를 복사해 `href` · `data-video-id` · `data-video-title` · 이미지 경로만
바꿔 주면 됩니다.
