# 인스타 DM 분석 웹앱

게시 주소는 <https://studio-hevv.com/insta-dm/>. 이 폴더는 소스이고(`_config.yml`에서 게시 제외),
빌드 결과는 저장소의 `insta-dm/`에 커밋합니다. GitHub Pages가 `main`을 그대로 게시하므로
**소스를 고치면 다시 빌드해서 `insta-dm/`도 함께 커밋해야 합니다.** `insta-dm/`는 손으로 고치지 않습니다.

```sh
cd apps/insta-dm
npm ci
npm test            # 분석 엔진·측정 모듈 테스트
npm run typecheck
npm run build       # ../../insta-dm/ 를 새로 씁니다
```

미리보기는 저장소 루트를 그대로 서빙합니다(`/brand/` 글꼴·색을 함께 쓰기 때문).

```sh
python3 -m http.server 8000 --bind 127.0.0.1   # 저장소 루트에서
open http://127.0.0.1:8000/insta-dm/
```

화면 확인용 합성 ZIP: `npm run sample-zip -- <출력 폴더>`. 실제 DM은 쓰지 않습니다.

## 생김새

원본 미니앱의 화면(색 번짐 히어로, 둥근 카드, 아래 큰 버튼, 바텀시트, 등장 효과)을 `src/style.css`에 직접 만들었습니다.
TDS·앱인토스 패키지와 토스 서버의 이미지·글꼴은 쓰지 않고, 그림은 시스템 이모지만 씁니다. 밝은 화면만 있습니다.

## 지켜야 할 것

- 대화 원문, 상대 이름·계정, 파일 이름, 분석 점수는 기기 밖으로 나가지 않고 저장하지 않습니다.
- DM에서 온 문자열은 `src/dom.ts`의 `h()`처럼 텍스트로만 넣습니다.
- 측정 이벤트는 `src/events.ts`에 있는 것뿐입니다. 측정 ID는 `src/config.ts`에 두고, 비어 있거나 `studio-hevv.com`이 아니면 아무것도 전송하지 않습니다.
- 구글 스크립트는 앱 페이지에 넣지 않습니다. 숨은 프레임 `ga/`에서만 실행해, GA의 자동 수집(향상된 측정 등)이 대화·이름·파일이 있는 화면에 닿지 않습니다.
- 광고를 넣지 않고, 제3자 스크립트는 `ga/`의 gtag.js뿐입니다. 앱·약관·처리방침 페이지의 CSP는 `connect-src 'none'`입니다.

엔진(`src/analysis/`)은 종료한 토스 미니앱 `studio-hevv/insta-dm`에서 옮겼습니다. 바꾼 것은 나뉜 대화 파일
(`message_2.json` …) 합치기, 대화가 하나일 때의 "나" 판별, 테스트의 이름을 가짜 이름으로 바꾼 것입니다.

## 업로드 한도

압축 파일 1GB(`src/load.ts`), zip 항목 200,000개, 푼 메시지 JSON은 파일 하나 50MB·전체 300MB(`src/analysis/unzip.ts`).
크기는 풀면서 실제로 센 값으로 판단하고, 사진·영상은 풀지 않습니다.
