const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');
const readline = require('readline');

/**
 * 이미지를 다운로드하는 함수
 */
async function downloadImage(url, filepath) {
  return new Promise((resolve, reject) => {
    const protocol = url.startsWith('https') ? https : http;

    const file = fs.createWriteStream(filepath);
    protocol
      .get(url, (response) => {
        if (response.statusCode === 200) {
          response.pipe(file);
          file.on('finish', () => {
            file.close();
            resolve(filepath);
          });
        } else {
          file.close();
          fs.unlink(filepath, () => {}); // 실패한 파일 삭제
          reject(new Error(`Failed to download: ${response.statusCode}`));
        }
      })
      .on('error', (err) => {
        file.close();
        fs.unlink(filepath, () => {}); // 에러 발생 시 파일 삭제
        reject(err);
      });
  });
}

/**
 * 터미널에서 사용자 입력을 받는 함수
 */
function getUserInput(question) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

/**
 * 메인 크롤링 함수
 */
async function crawlImages(targetUrl, maxDownloads) {
  const TARGET_URL = targetUrl;

  // 이미지 저장 폴더 생성
  const downloadDir = path.join(__dirname, 'downloaded_images');
  if (!fs.existsSync(downloadDir)) {
    fs.mkdirSync(downloadDir, { recursive: true });
  }

  console.log('🚀 브라우저를 시작합니다...');

  // 브라우저 실행
  const browser = await chromium.launch({
    headless: false, // 브라우저 화면을 보고 싶으면 false, 백그라운드 실행은 true
  });

  const context = await browser.newContext({
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  });

  const page = await context.newPage();

  try {
    console.log(`📱 페이지 접속 중: ${TARGET_URL}`);
    await page.goto(TARGET_URL, {
      waitUntil: 'networkidle',
      timeout: 60000,
    });

    // 페이지 스크롤 (lazy loading 이미지를 위해)
    console.log('📜 페이지 스크롤 중...');
    await autoScroll(page, maxDownloads);

    // 이미지 수집
    console.log('🔍 이미지를 찾는 중...');
    const images = await page.evaluate(() => {
      const imgElements = document.querySelectorAll('img');
      const imageUrls = [];

      imgElements.forEach((img) => {
        // src 또는 srcset에서 이미지 URL 추출
        let src =
          img.src ||
          img.getAttribute('data-src') ||
          img.getAttribute('data-lazy-src');

        if (src && src.startsWith('http')) {
          // 이미지 크기 필터링 (너무 작은 아이콘 등 제외)
          if (img.naturalWidth > 200 && img.naturalHeight > 200) {
            imageUrls.push({
              url: src,
              alt: img.alt || 'no-alt',
              width: img.naturalWidth,
              height: img.naturalHeight,
            });
          }
        }
      });

      return imageUrls;
    });

    console.log(`✅ 총 ${images.length}개의 이미지를 찾았습니다.`);

    const imagesToDownload = images.slice(0, maxDownloads);

    console.log(
      `⬇️  ${imagesToDownload.length}개의 이미지를 다운로드합니다...`
    );

    for (let i = 0; i < imagesToDownload.length; i++) {
      const img = imagesToDownload[i];
      try {
        // 파일 확장자 추출
        const urlObj = new URL(img.url);
        let ext = path.extname(urlObj.pathname) || '.jpg';

        // 쿼리 파라미터 제거
        ext = ext.split('?')[0];

        // 유효한 확장자가 아니면 .jpg로 설정
        if (
          !['.jpg', '.jpeg', '.png', '.gif', '.webp'].includes(
            ext.toLowerCase()
          )
        ) {
          ext = '.jpg';
        }

        const filename = `image_${i + 1}_${Date.now()}${ext}`;
        const filepath = path.join(downloadDir, filename);

        await downloadImage(img.url, filepath);
        console.log(
          `  ✓ [${i + 1}/${imagesToDownload.length}] ${filename} (${
            img.width
          }x${img.height})`
        );
      } catch (error) {
        console.log(
          `  ✗ [${i + 1}/${imagesToDownload.length}] 다운로드 실패: ${
            error.message
          }`
        );
      }
    }

    console.log(`\n🎉 완료! 이미지가 저장된 폴더: ${downloadDir}`);
  } catch (error) {
    console.error('❌ 에러 발생:', error);
  } finally {
    await browser.close();
  }
}

/**
 * 페이지 자동 스크롤 함수 (lazy loading 대응)
 * 필요한 이미지 수량만큼 충분히 스크롤하도록 개선
 */
async function autoScroll(page, targetImageCount) {
  const maxScrollAttempts = 50; // 최대 스크롤 시도 횟수
  const scrollDistance = 500; // 한 번에 스크롤할 거리
  const waitTime = 1500; // 이미지 로딩 대기 시간 (ms)

  let previousImageCount = 0;
  let scrollAttempts = 0;
  let noNewImagesCount = 0; // 새로운 이미지가 로드되지 않은 연속 횟수

  console.log(`   목표 이미지 수량: ${targetImageCount}개`);

  while (scrollAttempts < maxScrollAttempts) {
    // 현재 이미지 개수 확인
    const currentImageCount = await page.evaluate(() => {
      const imgElements = document.querySelectorAll('img');
      let count = 0;
      imgElements.forEach((img) => {
        let src =
          img.src ||
          img.getAttribute('data-src') ||
          img.getAttribute('data-lazy-src');
        if (src && src.startsWith('http')) {
          if (img.naturalWidth > 200 && img.naturalHeight > 200) {
            count++;
          }
        }
      });
      return count;
    });

    // 목표 이미지 수량에 도달했으면 종료
    if (currentImageCount >= targetImageCount) {
      console.log(`   ✓ 목표 이미지 수량 도달: ${currentImageCount}개`);
      break;
    }

    // 새로운 이미지가 로드되지 않았으면 카운트 증가
    if (currentImageCount === previousImageCount) {
      noNewImagesCount++;
      // 3번 연속 새로운 이미지가 없으면 더 이상 스크롤하지 않음
      if (noNewImagesCount >= 3) {
        console.log(
          `   ⚠️  더 이상 새로운 이미지가 로드되지 않습니다. (현재: ${currentImageCount}개)`
        );
        break;
      }
    } else {
      noNewImagesCount = 0;
      console.log(
        `   📊 현재 발견된 이미지: ${currentImageCount}개 (목표: ${targetImageCount}개)`
      );
    }

    // 페이지 끝까지 스크롤
    await page.evaluate(async (distance) => {
      const scrollHeight = document.documentElement.scrollHeight;
      const currentScroll =
        window.pageYOffset || document.documentElement.scrollTop;
      const windowHeight = window.innerHeight;

      // 페이지 끝에 도달했는지 확인
      if (currentScroll + windowHeight >= scrollHeight - 100) {
        // 페이지 끝에 도달했으므로 조금 더 스크롤 (새 콘텐츠 로드 유도)
        window.scrollBy(0, distance);
        // 페이지 맨 아래로 이동
        window.scrollTo(0, document.documentElement.scrollHeight);
      } else {
        // 아직 끝이 아니면 계속 스크롤
        window.scrollBy(0, distance);
      }
    }, scrollDistance);

    // 이미지 로딩 대기
    await page.waitForTimeout(waitTime);

    previousImageCount = currentImageCount;
    scrollAttempts++;
  }

  // 최종 이미지 로딩 대기
  await page.waitForTimeout(2000);

  // 페이지 맨 위로 스크롤 (모든 이미지가 보이도록)
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(1000);
}

// 실행
(async () => {
  try {
    console.log('📝 크롤링 설정을 입력해주세요.\n');

    // URL 입력 받기
    const url = await getUserInput('크롤링할 URL을 입력하세요: ');
    if (!url || !url.trim()) {
      console.error('❌ URL이 입력되지 않았습니다.');
      process.exit(1);
    }

    // 이미지 수량 입력 받기
    const maxDownloadsInput = await getUserInput(
      '다운로드할 이미지 수량을 입력하세요 (기본값: 50): '
    );
    const maxDownloads =
      maxDownloadsInput && maxDownloadsInput.trim()
        ? parseInt(maxDownloadsInput.trim(), 10)
        : 50;

    if (isNaN(maxDownloads) || maxDownloads <= 0) {
      console.error('❌ 유효한 숫자를 입력해주세요.');
      process.exit(1);
    }

    console.log(`\n📋 설정 정보:`);
    console.log(`   URL: ${url}`);
    console.log(`   이미지 수량: ${maxDownloads}\n`);

    await crawlImages(url.trim(), maxDownloads);
  } catch (error) {
    console.error('❌ 에러 발생:', error);
    process.exit(1);
  }
})();
