# V2 Clocking System: Design

Date: 2026-10-25
Status: design for review. No code yet.
Location: `wage-calculator_v2_clocking-system/` (a module separate from `wage_calculator_v2/`, which it feeds)
Decisions taken with the owner: Firebase Functions + Firestore backend; rotating QR as the kiosk identity method; worker sign-in by Korean phone OTP, email code, or Google.

## 1. Goal

Workers clock in and out at an iPad kiosk in the store. Their timesheet in V2 fills itself, so the owner no longer types shifts. The owner keeps full control: every automatic record can be overridden in V2. Workers can fix their own mistakes from their phone within limits the owner sets, and every such fix is logged and reported to the owner.

The system compares each punch with the worker's expected schedule and records late arrivals, early or late departures and absences. Those records are informative, not alarms. Owners often accept shift swaps and verbal notices without updating the schedule, so the system groups and quiets them and offers one-click resolutions.

Non-goals for the first release: face recognition, payroll deductions, multiple stores per account, a native iOS app, integration with CCTV hardware or POS systems.

## 2. Pieces

```mermaid
flowchart LR
  subgraph Store
    K["iPad kiosk<br/>(PWA, Guided Access)"]
    P["Worker phone<br/>(worker web app)"]
  end
  subgraph Firebase["Firebase project korean-wage-calculator (asia-northeast3, Seoul)"]
    F["Cloud Functions<br/>punch · verify · edit · invite · auto-close · notify"]
    FS[("Firestore<br/>clock module data")]
    RT[("Realtime DB<br/>V2 data: users/{uid}/v2")]
    A["Firebase Auth<br/>phone · custom token · Google"]
    M["Cloud Messaging<br/>web push"]
  end
  O["Owner browser<br/>V2 web app"]
  E["Email provider<br/>(own domain, Seoul region)"]

  P -- "shows rotating QR / number" --> K
  K -- "punch(code)" --> F
  P -- "sign-in, self-edit" --> F
  F <--> FS
  F -- "project shifts" --> RT
  O <--> RT
  O -- "settings, overrides" --> F
  F -- "notifications" --> FS
  FS -. "live feed" .-> O
  F --> M --> O
  F --> E
  A --- F
```

| Piece | Where | Job |
|---|---|---|
| Kiosk | `web/` route `/kiosk`, added to the iPad home screen | Scans the worker's QR or takes the typed number, shows the result, queues punches when offline. |
| Worker app | `web/` route `/me`, phone browser or home-screen PWA | Sign-in, rotating QR and number, own records, self-edits and requests. |
| Functions | `functions/` | The only writer of clock data. Verifies codes, stamps server time, runs the state machine in transactions, projects shifts into V2, raises notifications, auto-closes forgotten shifts, sends email codes. |
| Firestore | same Firebase project | Append-only punch and edit events, derived shifts, worker clock accounts, kiosks, notifications, settings mirror. |
| V2 additions | `wage_calculator_v2/` | Settings page "자동 근무 기록", live board, notification centre, review queue, overrides on clock-sourced shifts. |
| Shared code | `shared/` | TOTP, time-offset maths, punch state machine, schedule comparison and flag rules. Pure TypeScript, used by functions, web and V2. |

Why Firestore beside V2's Realtime Database: the clock module is an event log that is queried by worker, date range and flag, and it needs per-document security rules for three kinds of client (owner, kiosk, worker). Firestore does that well. V2 stays on Realtime Database and receives finished shifts, so the payroll engine does not change.

## 3. Container review

Production needs no container you operate. Cloud Functions gen 2 already runs on Cloud Run. Firebase manages time, scaling, TLS and backups.

A container is useful in three cases:

- **Local development and CI.** The Firebase Emulator Suite needs Java and a fixed set of versions. `docker/emulators.Dockerfile` plus `docker-compose.yml` gives every machine the same Auth, Firestore, Functions and Realtime Database emulators, with seed data. This is part of the plan.
- **Server-side face recognition.** Model inference does not fit Functions' limits well. It would be a separate Cloud Run service. Deferred with face recognition itself (section 13).
- **Self-hosting or an in-store box.** If you later want the system to work during an internet outage with no data loss, a small in-store server with its own time source is the robust answer. Not planned. Section 6.3 covers outages from the iPad alone.

The folder is laid out so any of these can be added without moving code. Reliability and the option of a fuller GCP deployment are covered in section 12.

## 4. Identity and sign-in

### 4.1 Worker accounts

The owner invites a worker from the V2 worker record ("앱 초대"). The function creates a one-time invite code valid for 7 days and the owner sends the link by KakaoTalk or text. The worker opens it and signs in with one or more methods. The function links each sign-in to the same clock account. The owner sees the linked methods and devices and can unlink any of them.

| Method | How | Notes |
|---|---|---|
| Phone OTP | Firebase phone auth with +82 numbers. | The project must be on the Blaze plan and the SMS region policy must allow KR; new projects allow no regions by default. Google's own FAQ puts typical SMS delivery at 70–85%, so the screen offers "다시 보내기" after 30 s and points to the other methods. SMS is billed per message. Numbers are stored in E.164 (`+821012345678`); the form accepts `010-1234-5678`. |
| Email code | 6-digit code, 10-minute expiry, 5 attempts, sent by a Function through a transactional email provider; on success the Function mints a Firebase custom token. | Firebase's built-in email sign-in sends a one-time **link**, not a code. Mail scanners at some providers open links in advance and can consume them, so a code is used instead. Mail is sent from your own domain with SPF, DKIM and DMARC set, which matters most for naver.com and daum.net. Pick a provider with a Seoul or Tokyo region. Before launch, measure delivery time to naver.com, daum.net/hanmail.net and gmail.com; a target is under 30 s. |
| Google sign-in | Firebase Google provider. | Same account, same rotating code. Useful for workers who prefer it. |

All three end in the same place: the worker app holds that worker's rotating credential.

### 4.2 Rotating code

Each clock account has a 20-byte random secret. The worker app receives it after sign-in and keeps it in IndexedDB, so the code works with no signal at the counter.

- Code: TOTP (RFC 6238), SHA-1, 6 digits, 30-second step, computed from **server-corrected time** (section 6.1) so a phone with a wrong clock still produces valid codes.
- QR payload: `wcv2c:1:{storeId}:{workerNo}:{code}`. `workerNo` is a short number unique in the store, not a name.
- Typed fallback: `{workerNo}{code}`, for example 07 + 482913, entered on the kiosk keypad when the camera cannot read the screen.
- Verification: the Function accepts the current step and one step on either side. Each (worker, step) pair works once; a second use is refused and flagged "코드 재사용 시도".
- Rotation of the secret: the owner can regenerate it at any time (lost phone). Old codes stop at once.

### 4.3 No working phone

The kiosk has "휴대폰이 없어요". The worker picks their name and the kiosk records a punch marked "확인 필요". If photo capture is enabled (section 9), the kiosk takes a photo with it. The owner gets an attention-level notification. There is deliberately no static PIN, because a PIN is easily shared and leaves no trace.

### 4.4 Kiosk pairing

The owner clicks "키오스크 추가" in V2 settings and gets an 8-character pairing code valid for 10 minutes. On the iPad, the kiosk page asks for it. The Function returns a custom token with claims `{ role: "kiosk", storeId, kioskId }`. The kiosk stays signed in. Disabling a kiosk in V2 revokes its tokens immediately.

### 4.5 Who may do what

| Actor | Reads | Writes |
|---|---|---|
| Owner (V2 uid) | Everything in their store | Settings, overrides, approvals, through Functions |
| Kiosk | Store name, worker names and numbers, its own queue status | Punches, through the `punch` Function only |
| Worker | Own account, own events, own derived shifts, own notifications | Self-edits and requests, through Functions only |

Firestore security rules deny all direct client writes to clock data. Every write goes through a Function, which enforces the policy and stamps server time.

## 5. Punch flow and state

### 5.1 State machine

Each worker has one state document per store, changed only inside a Firestore transaction.

```mermaid
stateDiagram-v2
  [*] --> OFF
  OFF --> ON: 출근 punch
  ON --> BREAK: 휴게 시작 (optional)
  BREAK --> ON: 휴게 종료
  ON --> OFF: 퇴근 punch
  BREAK --> OFF: 퇴근 punch (break closed at the same time)
  ON --> OFF: auto-close (flagged)
  BREAK --> OFF: auto-close (flagged)
```

A punch toggles the state. The kiosk always shows what it did and the comparison with the schedule. For example: "김○○ · 출근 14:02 · 예정 14:00, 2분 늦음". The screen also shows "잘못 찍었어요" for 10 seconds, which cancels the punch and logs the cancellation.

Two protections against the wrong toggle:

- A punch within 5 minutes of the worker's last punch is not toggled automatically. The kiosk asks "퇴근하시겠어요?" and needs a tap.
- If the worker has been ON for more than the auto-close limit, the earlier shift was already closed and the new punch starts a new shift.

### 5.2 Sequence

```mermaid
sequenceDiagram
  participant W as Worker phone
  participant K as Kiosk
  participant F as punch Function
  participant S as Firestore
  participant R as V2 Realtime DB
  W->>K: shows QR (code from server-corrected time)
  K->>F: punch {code, kioskId, idempotencyKey, kioskObservedAt, deviceWallClock}
  F->>F: verify TOTP against server time, check (worker, step) not used
  F->>S: transaction: create punchKey, append event, update state, update derived shift
  S-->>F: committed (serverTime)
  F-->>K: result {worker, action, serverTime, comparison}
  F->>S: flags and notifications (deterministic ids)
  S-->>F: trigger on derived shift
  F->>R: upsert V2 shift clk-{shiftId} unless owner-locked
```

### 5.3 Projection into V2

The derived shift is copied to `users/{ownerUid}/v2/shifts/{YYYY-MM}/clk-{shiftId}` in V2's existing format, so V2's engine and screens work unchanged. V2's `Shift` gains three optional fields:

```ts
source?: "manual" | "clock" | "admin";   // missing = "manual" (all existing data)
clock?: { shiftId: string; inAt: number; outAt: number | null; flags: string[] };
locked?: boolean;                        // set when the owner edits a clock shift
```

Rules:

- The month bucket follows the clock-in date in KST. A shift that crosses midnight belongs to its start date, matching V2.
- An open shift (no clock-out yet) is projected with `end` equal to the expected end and the flag "근무 중". It is not paid until closed; the engine skips shifts that carry this flag.
- Breaks: if the worker punched breaks, they become V2 break intervals. If not, the store's break policy applies (section 7.4).
- When the owner edits a clock shift in V2, V2 writes `source: "admin"` and `locked: true`. The projector never overwrites a locked shift. A later punch for that shift is still logged and raises a notice "관리자 수정 후 들어온 출퇴근 기록".
- Period lock: V2 settings gain `lockedThrough` (a date). The projector refuses changes on or before it and raises "마감된 기간 수정 시도".

## 6. Time

### 6.1 One clock: the server's

Every stored instant is UTC milliseconds. Korea has no daylight saving time, so dates and clock times are derived from a fixed +09:00 offset.

- **Server time is authoritative.** A punch's time is the moment the Function commits the transaction (`serverTime`). Device clocks are recorded as evidence, never trusted.
- **Offset sync.** The kiosk and the worker app call a `time` Function every 10 minutes and on wake. They compute `offset = serverTime − (t0 + t1) / 2` from the request's send and receive times, NTP-style, and keep the sample with the smallest round trip out of three.
- **Displayed time** on the kiosk is device time plus offset, so the screen matches what will be stored.
- **Skew check.** Each punch carries `deviceWallClock`. If it differs from server time by more than 2 minutes, the event is flagged "키오스크 시간 오차". This catches an iPad whose clock was changed by hand.
- **TOTP on phones** uses device time plus the last offset, so a wrong phone clock does not break codes.

### 6.2 Network latency

A punch's server time can be a second or two later than the moment of the scan. That does not matter for pay. The kiosk also sends `kioskObservedAt`, the corrected time at the scan. If the two differ by more than 60 seconds, the punch is marked "지연 기록" and the scan time is shown beside it. Payroll still uses server time.

### 6.3 Kiosk offline

If the punch call fails or times out after 5 seconds, the kiosk stores the punch in IndexedDB. The stored punch holds the code, `kioskObservedAt` and the idempotency key. The kiosk shows "오프라인 저장됨" with the time, and retries with backoff when the network returns.

- The Function verifies an offline code against the step of `kioskObservedAt`, not the upload time.
- It rejects an observed time in the future or more than 48 hours old.
- It uses `kioskObservedAt` as the punch time, because the server never saw the moment, and flags the event "오프라인 기록".
- iPad wall-clock changes while offline are visible as a jump between the offset-corrected clock and a monotonic counter kept since the last sync. Either a jump or a stale sync raises the flag's severity.

Offline punches are rare and flagged. An owner who sees them often should fix the store Wi-Fi.

## 7. Schedule comparison

### 7.1 Expected schedule

For each worker and date, the expected shift is:

1. a schedule override for that date in the clock module, if any (swap, day off, extra shift); else
2. the V2 contract day for that weekday (start, end, break); else
3. none, meaning an unscheduled day.

### 7.2 Comparisons and default tolerances

All values are settings in V2 (section 8).

| Check | Rule | Default | Level |
|---|---|---|---|
| Late arrival | clock-in after expected start + grace | grace 5 min | notice; info within grace |
| Early arrival | clock-in before expected start − threshold | 15 min | info |
| Early departure | clock-out before expected end − threshold | 10 min | notice |
| Late departure | clock-out after expected end + threshold | 15 min | notice, plus "5인 이상이면 연장 가산 대상" when the active config pays overtime |
| Absence | no clock-in by expected start + 30 min | 30 min | notice |
| Unscheduled work | clock-in on a day with no expected shift | — | notice |
| Forgotten clock-out | still ON at expected end + 3 h, or after 16 h | 3 h / 16 h | attention, shift auto-closed |
| Missing break | shift ≥ 4 h with no break punched and policy "기록" | — | info |

### 7.3 Swaps and verbal notices

The system infers likely swaps. A swap notice is raised when all of these hold:

- Worker A clocks in within 60 minutes of worker B's expected start.
- A had no expected shift that day.
- B has not clocked in by B's start plus 30 minutes.

Instead of separate "A unscheduled" and "B absent" notices, the owner gets one: "A가 B 대신 근무한 것 같습니다 (14:00–20:00)". It offers these actions:

- **교대로 처리.** This records a schedule override: A works the hours, B is off. The owner picks whether B's day counts as 휴가 (attended for weekly rest pay) or 결근 (weekly rest lost). The notice states the pay effect: at a 5+ store, A's hours beyond A's contract are paid as overtime at 1.5×.
- **사전 연락 받음.** This marks the late or absent flag as known, with an optional note. The flag stays in the log, greyed.
- **확인.** This dismisses the notice.

### 7.4 Breaks and rounding

- **Break policy.** Option "기록": workers punch breaks, and a missing break is flagged. Option "자동 공제": 30 minutes for shifts of 4 hours or more and 60 for 8 hours or more, the legal minimum under 근로기준법 제54조, applied only when no break was punched. Auto-deduction assumes the break was actually given; the setting page says so.
- **Rounding.** Default "분 단위 그대로". Options: start pay from the expected start when the worker arrives early; round to 5, 10 or 15 minutes. The page warns that rounding which always favours the employer can underpay worked time. Time before the start counts as working time if the worker is under the employer's direction then. Rounding is applied in the projection and recorded on the shift, so the raw punch times stay visible.

## 8. V2 settings page "자동 근무 기록"

- **Switch.** Turns automatic records on. When off, punches are still logged but nothing is projected.
- **Kiosks.** Lists each kiosk with add, rename and disable controls, plus its last contact, its time offset and its pending offline queue.
- **Workers.** Shows each worker's number, invite status, linked sign-in methods and devices, and buttons to regenerate the code secret or unlink a device.
- **Schedule comparison.** The grace and threshold values from section 7.2, the absence delay and the auto-close limits.
- **Breaks and rounding.** The options from section 7.4.
- **Worker self-edits.**
  - Allowed: add a missing punch, move a punch by at most ±30 minutes, add a note.
  - Window: punches from the last 3 days, before the period lock.
  - Anything beyond these limits becomes a request that waits for approval.
  - Toggle: "본인 수정도 승인 필요", which makes every self-edit a request.
- **Presence signals.** Each signal is off, recorded only, or required. The signals are phone location within the geofence, the store Wi-Fi public IP, and a photo at the punch (section 9).
- **Notifications.** For each level, choose where it goes: the in-app list, web push or a daily email digest. The digest time defaults to store closing time.
- **Period lock.** The `lockedThrough` date.

The page shows a short summary of what each option changes in pay, in the same style as V2's rule builder.

## 9. Presence signals and geolocation

The kiosk scan is the primary proof of presence. A worker has to be in front of the iPad with a code that is at most a minute old. The other signals are optional, are recorded as evidence and only block a punch when the owner sets them to "required".

| Signal | How | Strength | Limits |
|---|---|---|---|
| Kiosk scan | QR read by the store's iPad | Strong for "someone with a valid code was at the kiosk" | Does not prove that the someone is the worker. |
| Phone geofence | Worker app asks for location (`enableHighAccuracy`) when showing the code and fetches a 2-minute presence token from a Function; the punch includes it | Medium | Indoor accuracy is often 20–100 m in dense buildings. Rule: inside if `distance − accuracy ≤ radius`; if `accuracy > 100 m` the result is "불확실", never a failure. Android mock-location apps can fake it. |
| Store Wi-Fi IP | The presence-token request comes from the store's public IP | Medium | Works only when the phone is on store Wi-Fi; the IP can change with the ISP; V2 shows the last seen IP for one-click update. |
| Photo at punch | Kiosk front camera, 320 px JPEG, kept 30 days | Strong for spotting buddy punching | Personal information: needs notice and consent (section 13). Not used for recognition. |

Kiosk location: the iPad sends a coarse location with its hourly heartbeat. If it moves more than 300 m from the store, the owner is told. This catches an iPad taken home.

Precise geolocation is not promised. The geofence radius defaults to 150 m and the result appears in the log as distance and accuracy, for example "가게에서 40 m (정확도 ±25 m)", rather than a bare pass or fail.

## 10. Races and failure cases

| Case | Handling |
|---|---|
| Camera reads the same QR twice | Same idempotency key (`kioskId` + payload), created inside the transaction. The second call returns the first result. |
| Same worker, two kiosks or kiosk plus phone at once | The state document is read and written in one transaction. The second commit sees the new state and becomes a no-op with "이미 출근 처리됨 (방금 전)". |
| Retry after a timeout | The idempotency key makes retries safe. The kiosk keeps the key until it gets a definite answer. |
| Notification raised twice by retries | Notification ids are deterministic: `{rule}:{workerId}:{date}:{subject}`. Writes are upserts. |
| Auto-close fires, then the real clock-out arrives | The real clock-out replaces the auto-close end if it arrives within 12 hours. The flag changes to "자동 마감 후 수정됨". |
| Owner edits a shift while a punch for it arrives | The projector sees `locked` and skips V2. The event is logged with the notice from section 5.3. |
| Worker self-edit and owner edit at once | Derived shifts carry a version number. A self-edit names the version it saw and is refused if it changed: "관리자가 먼저 수정했습니다". |
| Offline punch arrives after the owner typed a manual shift | If a manual or admin shift overlaps, the punch is logged but not projected. Notice "오프라인 기록이 기존 근무와 겹칩니다". |
| Month boundary | Projection uses the clock-in date. Moving a shift across months deletes it from the old bucket in the same multi-path update. |
| Function cold start | The kiosk shows "처리 중" immediately. Functions run with `minInstances: 1` during opening hours (a scheduled setting) to keep scans under about 1 s. |
| Clock changed on the iPad | Server time is stored. The skew flag shows the difference. |

## 11. Cheating review

The system cannot prove who stood at the kiosk. It can make cheating leave traces the owner can check, cheaply, against the restaurant's cameras.

| Attempt | What stops or reveals it | What remains |
|---|---|---|
| A coworker punches with my phone (buddy punching) | Photo at punch. Pattern flag: two different workers punched on one kiosk within 10 s. Phone geofence shows where my phone was. | A coworker holding my phone in the store. Photo or CCTV needed. |
| I send a screenshot of my QR by messenger | The code expires in 30 to 60 seconds and works once. A presence token from my phone's location, when required, fails if I am away. | A friend in the store using it within a minute. Photo or CCTV. |
| Arrive early to pad hours | Early-arrival flag. Rounding option to pay from the expected start. | Owner decides; see the legal note in 7.4. |
| Friend clocks me out later | Same as buddy punching. Late-departure flag. | Photo or CCTV. |
| Leave mid-shift without a break punch | Not detectable by the system. | CCTV or sales records. |
| Change the phone or iPad clock | Server time is stored. Skew flag. Offline punches are flagged. | None. |
| Abuse self-edits | Limits and window. Every self-edit notifies the owner. A weekly count of self-edits per worker appears on the board. One-click revert. | Small edits within limits, all visible. |
| Sign in on a friend's phone | Linked devices list. Notice on a new device sign-in. | Owner review. |
| Fake GPS | GPS is never the only proof. Uncertain results are labelled, not passed. | Location is weak evidence by nature. |

**CCTV correlation.** Each kiosk has a "CCTV 시간 보정" field. The owner sets it once by comparing the DVR clock with the kiosk clock; DVR clocks often drift by minutes. Every log entry then shows the punch time on the CCTV's clock, for example "CCTV 기준 14:03:40". The owner can jump to that moment in the recorder.

**Weekly integrity summary.** Once a week, V2 shows one quiet card with counts per worker: no-phone punches, self-edits, offline punches, rapid punch pairs and uncertain locations. A rising count is the signal. A single event usually is not.

## 12. Reliability and availability

The clocking system decides what people are paid. An outage that loses punches is a wage dispute, not an inconvenience. Reliability is therefore a requirement of the first release, not a later improvement. This section sets the targets and the built-in measures. Moving to a fuller Google Cloud (GCP) deployment is noted at the end for later discussion.

### 12.1 Targets

| Target | Value | Meaning |
|---|---|---|
| Punch durability | No accepted punch is ever lost | Once the kiosk shows "출근" or "오프라인 저장됨", the punch reaches the database eventually. |
| Punch acceptance during store hours | 100% at the kiosk | The kiosk accepts every scan even when the backend is down, by queueing (section 6.3). |
| Online confirmation | 99.9% of punches confirmed by the server within 3 s during store hours | Measured from kiosk logs. |
| Backend availability | Bounded by Google's published SLAs (below) | About 4.3 minutes of downtime a month at 99.99%. |
| Recovery | Lost data: none for punches; at most 5 minutes for settings. Time to restore: under 1 hour | Backups and point-in-time recovery (section 12.4). |

The key design decision is that **availability of punching does not depend on availability of the backend**. The kiosk is offline-first. A Firebase, network or ISP outage delays confirmation; it does not stop clock-in. The worker's code is generated on the phone without a network. The kiosk stores the code and its observed time, and the server verifies it on upload (section 6.3).

### 12.2 What the platform guarantees

- **Firestore** publishes a monthly uptime target of at least 99.99% for a regional database and at least 99.999% for a multi-region database. Credits are the only remedy if Google misses it.
- **Location.** Seoul (asia-northeast3) is available only as a regional location. The multi-region locations are in the US and Europe. The recommendation is a Seoul regional database for low kiosk latency and Korean data residency. Its 99.99% target is covered by the kiosk's offline queue. A US multi-region would raise the target but add about 150 ms to every punch and move worker data abroad. The database location cannot be changed after it is created, so this is decided before Phase 1.
- **Cloud Functions gen 2** run on Cloud Run, which publishes its own SLA. **Firebase Authentication** without the Identity Platform upgrade may carry no SLA. Confirm both on Google's current SLA pages, and decide whether to upgrade to Identity Platform.
- The existing V2 Realtime Database is in the US default location. It is not on the punch path, so a V2 outage delays the timesheet view, not punching.

### 12.3 Built-in measures

- **Offline-first kiosk.** The kiosk keeps a durable IndexedDB queue with idempotent replay. On screen it shows a queue counter and the time of the oldest pending punch. If the queue holds anything older than 15 minutes during store hours, the owner is alerted.
- **Token expiry during an outage.** Kiosk ID tokens expire hourly. A failed refresh moves the kiosk to queue mode. It never blocks the scan.
- **Dependency isolation.** The punch Function needs only Firestore and its own secrets. Projection into V2, notifications, email and push are separate triggers. A failure in any of them never fails a punch; each retries on its own with deterministic ids.
- **Warm instances.** Run `minInstances: 1` on the punch and time Functions during store hours, as in section 10.
- **Monitoring and alerts** through Cloud Monitoring:
  - uptime checks on the `time` endpoint from more than one region;
  - punch error rate and latency;
  - a kiosk heartbeat missing for 10 minutes during store hours;
  - an offline queue backlog;
  - projector failures;
  - SMS and email delivery errors;
  - billing budget alerts, which also catch SMS abuse.

  Alerts go to the owner and to whoever maintains the system.
- **Daily reconciliation.** A nightly job counts the day's punch events, derived shifts and projected V2 shifts. Any mismatch is an attention notice. Closing a pay period in V2 requires that no attention items are open for that period.
- **Release safety.**
  - A separate staging Firebase project. Every release passes the emulator test suite and a staging smoke test first.
  - Deploys happen outside store hours only.
  - Rollback means redeploying the previous tagged version.
  - Firestore rule changes are tested in the emulator before deploy.
- **Kiosk hardware.** Keep the iPad on power, in Guided Access, on store Wi-Fi with a phone hotspot as backup. Keep a second paired device, such as an old phone or tablet, as a spare kiosk.

### 12.4 Backups and recovery

- **Point-in-time recovery.** Firestore PITR is enabled, so any minute of the last 7 days can be restored.
- **Daily exports.** A scheduled daily export of Firestore goes to a Cloud Storage bucket in Seoul, kept 3 years to match the wage-record retention in section 13. Old exports move to colder storage classes.
- **Rebuilds.** Derived shifts and V2 projections can be rebuilt from the append-only events, so a projection bug is fixed by replaying, not by hand.
- **Restore drill.** A restore into the staging project is rehearsed before launch and once a quarter after.

### 12.5 For later discussion: deeper GCP deployment

Firebase already runs on Google Cloud. If the stakeholders want stronger guarantees than Firebase-managed services give, these are the options, roughly in order of cost and effort:

1. **Same architecture, GCP controls.** Add an Identity Platform upgrade for an auth SLA, a paid support plan, Cloud Monitoring SLOs with error budgets, and Cloud Armor in front of the endpoints.
2. **Punch API as Cloud Run services** in Seoul and Tokyo behind a global HTTPS load balancer. Firestore stays as the single database, so the regional database remains the bound.
3. **Multi-region data.** Choose a multi-region database location accepting the latency and residency trade-off, or use a database with an Asia-Pacific multi-region configuration, such as Spanner, at a much higher cost.
4. **In-store fallback server** with its own time source that keeps verifying punches during a long internet outage, as described in section 3.

The offline-first kiosk already covers the most common failures for one store: Wi-Fi loss, ISP outage and a short backend outage. Options 2 to 4 matter mainly when the system serves many stores or a contract demands a stated uptime.

## 13. Legal and privacy notes

These are design constraints, not legal advice. Have a 노무사 review the consent forms before launch.

- **Consent.** Workers get a written notice of what is collected, why, how long it is kept, and their right to refuse (개인정보보호법 제15조). The basic items are name, phone or email, punch times and device information. Phone location needs a separate consent, and refusal must not block clock-in. In that case geofence stays "기록만" for that worker. Whether a store using location for its own attendance must also file as a location-based service provider under the 위치정보법 was not settled by the sources found. Confirm this before enabling the geofence.
- **Photos at punch.** These are personal information. Consent, a visible notice at the kiosk and 30-day retention are required. They are not used for recognition.
- **Face recognition** is deferred. Biometric data used to identify a person is 민감정보 (개인정보보호법 제23조, 시행령 제18조 제3호). It needs separate consent and a non-biometric alternative for anyone who refuses; the 국가인권위원회 recommended the alternative in a 2019 fingerprint attendance case. If it is added later, matching would run on the iPad and only consented templates would be stored.
- **CCTV.** Cameras installed for security may not be repurposed for routine attendance monitoring without notice and consent (개인정보보호법 제25조). The design therefore treats CCTV as something the owner checks when a log entry raises a question, not as a feed the system reads.
- **Retention.** Punch and edit events are the basis of wage records. Keep them 3 years, matching the period for wage documents under 근로기준법 제42조. Photos: 30 days. Location results: kept with the event, raw coordinates dropped after 30 days.

## 14. Data model (Firestore)

```
stores/{storeId}                    ownerUid, name, timezone "Asia/Seoul", geofence {lat, lng, radiusM}, wifiIps[], settings (mirror of section 8)
stores/{storeId}/kiosks/{kioskId}   name, enabled, lastSeenAt, offsetMs, cctvOffsetSec, location {lat, lng, at}
stores/{storeId}/workers/{wid}      v2WorkerId, workerNo, totpSecretRef, authUids[], devices[], inviteStatus
stores/{storeId}/state/{wid}        status OFF|ON|BREAK, openShiftId, lastPunchAt, version
stores/{storeId}/events/{eid}       type punch|cancel|selfEdit|request|adminEdit|autoClose|offlineUpload, wid, at (server), kioskObservedAt, deviceWallClock, presence {...}, before/after, reason, actor
stores/{storeId}/shifts/{sid}       wid, inAt, outAt, breaks[], flags[], source, locked, version, v2Path
stores/{storeId}/punchKeys/{key}    eventId, createdAt (TTL 2 days)
stores/{storeId}/usedSteps/{wid_step} createdAt (TTL 10 min)
stores/{storeId}/overrides/{date_wid} expected shift or off, reason, actor
stores/{storeId}/notifications/{id} level info|notice|attention, rule, wid, date, text, actions[], state open|done|known
secrets/{wid}                       TOTP secret (Functions only; workers receive it once per sign-in)
emailCodes/{hash}                   code hash, expiresAt, attempts (TTL)
```

Events are append-only. Shifts are a projection of events and can be rebuilt from them.

## 15. Module layout

```
wage-calculator_v2_clocking-system/
  README.md
  docs/specs/2026-10-25-clocking-design.md
  docs/plans/                      implementation plans (next step)
  shared/                          TOTP, time sync, state machine, comparison and flag rules + Vitest
  functions/                       Cloud Functions (TypeScript, region asia-northeast3) + emulator tests
  web/                             one Vite app, two entry routes: /kiosk and /me
  firestore.rules  firestore.indexes.json  firebase.json  .firebaserc
  docker/emulators.Dockerfile  docker-compose.yml   local emulator suite with seed data
```

Changes inside `wage_calculator_v2/`: the `Shift` fields from section 5.3; the engine skips "근무 중" shifts; the settings page "자동 근무 기록"; a notification centre (header badge and list); a live board ("지금 근무 중"); clock details and override in the shift dialog; `lockedThrough` in settings.

## 16. Testing

- **`shared/`.** Vitest covers TOTP against the RFC 6238 test vectors, offset estimation, every state-machine transition, each comparison rule with its tolerance edges, swap inference and rounding.
- **`functions/`.** Tests run against the emulators in the container and cover:
  - concurrent punches for one worker (20 parallel calls produce exactly one transition);
  - idempotent retries;
  - code reuse;
  - offline uploads, including future and stale times;
  - auto-close followed by a late real clock-out;
  - an owner lock racing the projector;
  - period-lock refusal.
- **`web/`.** Playwright with WebKit at iPad size covers the kiosk scan by number, the cancel window, the offline queue and its replay, and the worker app's code display with a skewed device clock.
- **On a real iPad.** A manual checklist covers camera permission in the home-screen app, Guided Access, screen wake lock, behaviour after an overnight sleep, and Wi-Fi loss and return.
- **Before launch.** Measure SMS delivery on SKT, KT and LG U+ numbers, and email delivery to naver.com, daum.net and gmail.com.

## 17. Phases

1. **Core punch.** Emulator container, `shared/`, kiosk pairing, invites with phone, email and Google sign-in, rotating code, the punch Function with transactions, projection into V2, the V2 live board and event log, admin override with lock. Reliability baseline from section 12: offline kiosk queue with idempotent replay, staging project, Seoul Firestore with PITR and daily exports, monitoring and alerts, daily reconciliation.
2. **Comparison and notices.** Expected schedule, flags and tolerances, the notification centre with levels and digests, swap inference and quick actions, auto-close, break and rounding policies, the V2 settings page.
3. **Self-edits.** The worker app shows own records, self-edits within limits, requests and approvals, revert, version checks and the period lock.
4. **Evidence.** Photo at punch, phone geofence and presence token, store IP, CCTV time correction, the weekly integrity summary.

Each phase is usable on its own. Phase 1 already removes manual timesheet entry.

## 18. Open questions for the owner

1. The store's public IP and Wi-Fi: is the iPad on the same network the workers' phones use?
2. Is opening-hours `minInstances: 1` acceptable? It costs a small fixed amount each month, so kiosk scans don't wait for a cold start.
3. Which email domain should codes be sent from? Codes need a domain you control, with DNS access.
4. Should the break policy default to "자동 공제" or "기록"?
5. What uptime do the stakeholders expect, and is it written into any agreement? This decides whether section 12.5 is needed before launch.
6. Who receives reliability alerts outside store hours?
7. Is the Firestore database to be in Seoul (regional), as recommended in section 12.2? This must be settled before Phase 1, because the location is permanent.
