# 급여 계산기 V2 · wage_calculator_v2

규칙을 직접 보고 고칠 수 있는 월급 계산기입니다. 근로기준법·기간제법의 공식 규정 두 가지(5인 이상 / 5인 미만)가 기본 제공되며, 기존 `wage_calculator`의 계산 방식은 `presets/legacy-calculator.config.json`으로 가져올 수 있습니다.

## 실행

### Firebase 모드 (Google 로그인)

```bash
npm install
cp src/data/config.example.ts src/data/config.ts   # Firebase 값 입력 (wage_calculator와 같은 프로젝트)
npm run dev
```

데이터는 Firebase Realtime Database의 `users/{uid}/v2` 아래에 저장됩니다. (`config.ts`는 git에 올라가지 않습니다.)

### 로컬 모드 (로그인 없이)

```bash
npm install
npm run dev:local
```

Firebase 설정 파일이 없어도 실행됩니다. 로그인 화면에서 "로컬 모드로 시작"을 누르면 설정, 직원, 근무표가 이 브라우저의 localStorage에만 저장됩니다. 다른 브라우저나 기기와 공유되지 않으며, 브라우저 데이터를 지우면 사라지므로 중요한 설정은 내보내기로 백업하세요.

## 검사

```bash
npm run typecheck
npm test
npm run build
```

`src/engine/__tests__/scenarios.test.ts`에 법률 리서치 문서의 다섯 가지 시나리오가 기대 금액과 함께 들어 있습니다.

## 구조

- `src/engine/` 순수 계산 로직. React·Firebase 의존 없음.
- `src/data/` 저장소(Firebase 또는 로컬 모드의 localStorage)와 React Query 훅. Firebase 경로는 `users/{uid}/v2/...`.
- `src/features/` 화면: 설정, 규칙 만들기, 직원, 근무표, 급여 계산.
- `presets/` 가져올 수 있는 설정 파일과 공휴일 목록.

설계 문서: `docs/specs/2026-10-12-design.md`
