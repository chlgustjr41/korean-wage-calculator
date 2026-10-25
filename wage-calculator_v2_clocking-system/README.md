# V2 근무 기록 (출퇴근) 시스템

iPad 키오스크와 직원 휴대폰으로 출퇴근을 기록하고, 그 기록으로 `wage_calculator_v2`의 근무표를 자동으로 채우는 모듈입니다.

상태: 설계 검토 중. 아직 코드가 없습니다.

- 설계: [docs/specs/2026-10-25-clocking-design.md](docs/specs/2026-10-25-clocking-design.md)
- 백엔드: Firebase Cloud Functions + Firestore (V2와 같은 Firebase 프로젝트, 서울 리전)
- 화면: iPad 키오스크(`/kiosk`), 직원 앱(`/me`), V2 안의 설정·알림·실시간 현황
