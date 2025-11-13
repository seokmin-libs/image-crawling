# 이미지 크롤러 (Playwright)

Playwright를 사용하여 웹사이트에서 이미지를 크롤링하고 자동으로 다운로드하는 프로젝트입니다.

## 주요 기능

- 🌐 웹페이지 접속 및 이미지 수집
- 📜 동적 자동 스크롤 (목표 이미지 수량에 맞춰 충분히 스크롤)
- 🖼️ 고해상도 이미지 필터링 (200x200 이상)
- ⬇️ 자동 이미지 다운로드
- 📁 `downloaded_images` 폴더에 자동 저장
- 💬 터미널에서 URL과 이미지 수량 입력받기

## 설치 방법

### 1. Node.js 설치 확인

```bash
node --version
npm --version
```

### 2. 의존성 패키지 설치

```bash
npm install
```

또는 pnpm 사용 시:

```bash
pnpm install
```

### 3. Playwright 브라우저 설치

```bash
npm run install-browser
```

또는

```bash
npx playwright install chromium
# pnpm 사용 시: pnpm exec playwright install chromium
```

## 사용 방법

### 기본 실행

```bash
node main.js
```

프로그램을 실행하면 터미널에서 다음 정보를 입력받습니다:

1. **크롤링할 URL**: 이미지를 수집할 웹페이지 주소
2. **다운로드할 이미지 수량**: 다운로드할 이미지 개수 (기본값: 50)

### 실행 예시

```bash
$ node main.js
📝 크롤링 설정을 입력해주세요.

크롤링할 URL을 입력하세요: https://unsplash.com/s/photos/nature
다운로드할 이미지 수량을 입력하세요 (기본값: 50): 100

📋 설정 정보:
   URL: https://unsplash.com/s/photos/nature
   이미지 수량: 100
```

### 헤드리스 모드 설정

브라우저 화면을 보고 싶지 않으면 `main.js`에서 다음을 수정하세요:

```javascript
const browser = await chromium.launch({
  headless: true, // false → true로 변경
});
```

## 출력 예시

```
📝 크롤링 설정을 입력해주세요.

크롤링할 URL을 입력하세요: https://unsplash.com/s/photos/nature
다운로드할 이미지 수량을 입력하세요 (기본값: 50): 100

📋 설정 정보:
   URL: https://unsplash.com/s/photos/nature
   이미지 수량: 100

🚀 브라우저를 시작합니다...
📱 페이지 접속 중: https://unsplash.com/s/photos/nature
📜 페이지 스크롤 중...
   목표 이미지 수량: 100개
   📊 현재 발견된 이미지: 25개 (목표: 100개)
   📊 현재 발견된 이미지: 48개 (목표: 100개)
   📊 현재 발견된 이미지: 72개 (목표: 100개)
   📊 현재 발견된 이미지: 95개 (목표: 100개)
   ✓ 목표 이미지 수량 도달: 102개
🔍 이미지를 찾는 중...
✅ 총 102개의 이미지를 찾았습니다.
⬇️  100개의 이미지를 다운로드합니다...
  ✓ [1/100] image_1_1730380000000.jpg (1920x1080)
  ✓ [2/100] image_2_1730380001000.jpg (2560x1440)
  ...
🎉 완료! 이미지가 저장된 폴더: /path/to/downloaded_images
```

## 폴더 구조

```
image_crawling/
├── main.js            # 메인 크롤링 스크립트
├── package.json       # 프로젝트 설정 및 의존성
├── README.md         # 사용 설명서
├── .gitignore        # Git 무시 파일
└── downloaded_images/ # 다운로드된 이미지 저장 폴더 (자동 생성)
```

## 커스터마이징

### 이미지 크기 필터 조정

최소 이미지 크기를 변경하려면 다음 부분을 수정하세요:

```javascript
if (img.naturalWidth > 200 && img.naturalHeight > 200) {
  // 200을 원하는 값으로 변경
}
```

### 특정 CSS 선택자로 이미지 수집

특정 클래스나 ID의 이미지만 수집하려면:

```javascript
const imgElements = document.querySelectorAll('.specific-class img');
```

### 스크롤 설정 조정

스크롤 동작을 조정하려면 `autoScroll` 함수에서 다음 값들을 수정하세요:

```javascript
const maxScrollAttempts = 50; // 최대 스크롤 시도 횟수
const scrollDistance = 500; // 한 번에 스크롤할 거리
const waitTime = 1500; // 이미지 로딩 대기 시간 (ms)
```

프로그램은 목표 이미지 수량에 도달할 때까지 자동으로 스크롤하며, 필요한 만큼 충분히 스크롤합니다.

## 주의사항

- 웹사이트의 이용약관을 확인하고 크롤링이 허용되는지 확인하세요
- robots.txt 파일을 존중하세요
- 과도한 요청으로 서버에 부담을 주지 마세요
- 저작권이 있는 이미지는 적절한 허가 없이 사용하지 마세요

## 라이선스

ISC

## 문제 해결

### Playwright 설치 오류

```bash
npx playwright install-deps
npm run install-browser
```

### 이미지가 다운로드되지 않는 경우

1. 대상 URL이 올바른지 확인
2. 인터넷 연결 확인
3. 웹사이트의 구조가 변경되었을 수 있으니 CSS 선택자 수정
4. 목표 이미지 수량이 페이지에 있는 실제 이미지 수보다 많을 수 있습니다

### 목표 이미지 수량에 도달하지 못하는 경우

- 프로그램은 목표 이미지 수량에 도달할 때까지 자동으로 스크롤합니다
- 3번 연속 새로운 이미지가 로드되지 않으면 자동으로 중단됩니다
- 페이지에 실제로 존재하는 이미지 수가 목표 수량보다 적을 수 있습니다
