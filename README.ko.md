[English](README.md)

# X Review Crawler

X (Twitter) 검색 결과에서 트윗을 크롤링하는 Chrome 확장프로그램입니다. 텍스트, 작성자, 반응 수, 이미지, 영상 URL 등의 데이터를 수집하여 JSON으로 내보내거나 Webhook으로 전송합니다.

<video src="docs/demo.mp4" autoplay loop muted playsinline width="720"></video>

## 주요 기능

- **해시태그 검색 크롤링** — 해시태그를 입력하고 수집할 트윗 수를 설정하여 크롤링 시작
- **현재 페이지에서 수집** — 페이지 이동 없이 현재 보고 있는 검색 결과에서 바로 수집
- **데이터 필드 설정** — 수집할 필드를 개별 선택 (텍스트, 작성자, 작성일시, 좋아요, 리트윗, 이미지, 영상, 링크)
- **영상 URL 캡처** — 네트워크 요청 모니터링을 통한 실제 영상 URL 캡처 (실험적 기능)
- **JSON 내보내기** — 수집된 데이터를 JSON 파일로 다운로드
- **Webhook 전송** — 외부 API로 데이터를 청크 단위로 전송
- **스크롤 속도 조절** — 크롤링 속도를 조절하여 차단 방지

## 설치 방법

1. 이 저장소를 클론하거나 다운로드합니다
2. Chrome에서 `chrome://extensions/`로 이동합니다
3. 우측 상단의 **개발자 모드**를 활성화합니다
4. **압축해제된 확장 프로그램을 로드합니다** 버튼을 클릭하고 프로젝트 폴더를 선택합니다

![개발자 모드 활성화 및 확장프로그램 로드](docs/1.png)

5. 정상적으로 로드되면 목록에 확장프로그램이 나타납니다

![확장프로그램 로드 완료](docs/2.png)

## 사용 방법

### 기본 크롤링

1. 확장프로그램 아이콘을 클릭하여 사이드 패널을 엽니다
2. `#`을 포함한 해시태그를 입력합니다 (예: `#tesla`)
3. 수집할 트윗 수를 설정합니다
4. **New Search**를 클릭하면 X 검색 페이지로 이동 후 크롤링이 시작됩니다

![해시태그 입력 및 수량 설정](docs/search.png)

### 크롤링 진행

크롤링이 시작되면 실시간으로 수집 로그가 표시됩니다. 완료 후 설정에 따라 Webhook으로 전송되거나 JSON 파일로 다운로드됩니다.

![크롤링 로그](docs/search-result.png)

### 현재 페이지에서 수집

이미 X 검색 결과 페이지에 있는 경우:

1. 라벨링을 위한 해시태그를 입력합니다
2. **Collect from Here**를 클릭하면 페이지 이동 없이 바로 크롤링이 시작됩니다

### 설정

톱니바퀴 아이콘을 클릭하여 설정 패널을 엽니다.

![설정 패널](docs/settings.png)

| 섹션 | 설정 | 설명 |
|------|------|------|
| **Output** | Send via Webhook | Webhook 전송 on/off (기본: 비활성) |
| | Webhook URL | 트윗 데이터를 수신할 엔드포인트 URL |
| | Chunk Size | Webhook 요청당 트윗 수 |
| **Crawling** | Scroll Delay (ms) | 스크롤 간 최소 ~ 최대 딜레이 |
| **Data Fields** | Text, Author, Timestamp, ... | 출력에 포함할 필드를 개별 선택 |
| | Video | 네트워크 모니터링으로 영상 URL 캡처 (실험적, 기본: 비활성) |

> Webhook이 비활성이면 수집 완료 후 JSON 파일로 자동 다운로드됩니다.

### 출력 형식

```json
{
  "searchQuery": "#tesla",
  "exportedAt": "2026-03-17T03:20:20.282Z",
  "count": 10,
  "data": [
    {
      "text": "트윗 내용...",
      "author": "사용자명",
      "timestamp": "2026-03-15T17:32:50.000Z",
      "engagement": {
        "likes": "11",
        "retweets": "9"
      },
      "image": ["https://pbs.twimg.com/..."],
      "video": ["https://video.twimg.com/..."],
      "link": "https://x.com/user/status/123456"
    }
  ]
}
```

> `image`와 `video` 필드는 데이터가 있을 때만 포함됩니다.

## 영상 캡처 (실험적 기능)

**Video** 필드를 활성화하면 `video.twimg.com`에 대한 네트워크 요청을 모니터링하여 실제 영상 URL을 캡처합니다.

**제한 사항:**
- 크롤링 중 스크롤되어 로드된 영상만 캡처 가능
- X는 HLS 스트리밍을 사용하므로 일부 영상은 `.mp4` 대신 `.m3u8` 플레이리스트 URL로 반환될 수 있음
- 오디오 전용 세그먼트는 자동 필터링
- 기본적으로 비활성 상태

## 권한

| 권한 | 용도 |
|------|------|
| `activeTab` | 크롤링 대상 탭 접근 |
| `scripting` | X 페이지에 콘텐츠 스크립트 주입 |
| `tabs` | 검색 URL로 탭 이동 |
| `sidePanel` | 확장프로그램 UI 표시 |
| `storage` | 사용자 설정 저장 |
| `webRequest` | 영상 URL 캡처를 위한 네트워크 요청 모니터링 |

## 프로젝트 구조

```
x-review-crawler/
├── manifest.json
├── sidepanel.html
├── icons/
└── src/
    ├── background.js            # 서비스 워커 (Composition Root)
    ├── sidepanel.js             # 사이드 패널 진입점
    ├── models/
    │   ├── Settings.js          # 설정 기본값 및 영속화
    │   ├── CrawlState.js        # 크롤링 상태 관리
    │   └── Tweet.js             # 트윗 데이터 모델
    ├── services/
    │   ├── CrawlOrchestrator.js # 크롤링 흐름 조율
    │   ├── WebhookService.js    # 청크 단위 Webhook 전송
    │   └── VideoCapture.js      # 네트워크 기반 영상 URL 캡처
    ├── messaging/
    │   └── MessageBus.js        # Chrome 메시징 추상화
    ├── content/
    │   ├── TweetParser.js       # DOM → 트윗 데이터 추출
    │   ├── TweetCrawler.js      # 스크롤 + 수집 루프
    │   └── index.js             # 콘텐츠 스크립트 진입점
    └── ui/
        └── UIController.js      # 사이드 패널 DOM 및 인터랙션
```

## Author

**KooYS** — [GitHub](https://github.com/KooYS)
