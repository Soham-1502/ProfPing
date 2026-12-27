# ProfPing: Real-Time Faculty Availability & Desk-Hour Telemetry

ProfPing is an institutional availability and telemetry platform. Faculty broadcast their live availability in one tap from their mobile devices, students view a real-time color-coded directory over WebSockets, and institutional administrators (Principal & HODs) monitor live rosters and audit desk-hour compliance on interactive web dashboards.

---

## 1. System Architecture

```
         Mobile App (Expo)                      Web Admin Portal (Next.js)
    [Faculty & Student Clients]                   [HOD & Principal Views]
                 \                                     /
                  \---- Live WebSocket Connection ----/
                                    |
                                    v
                     +-----------------------------+
                     |        Firebase Auth        |
                     |  (RBAC via Custom Claims)   |
                     +-----------------------------+
                     |  Firebase Realtime Database |
                     |   - /users    (Profiles)    |
                     |   - /faculty  (Directory)   |
                     |   - /status   (Live State)  |
                     |   - /logs     (Append-Only) |
                     +-----------------------------+
```

### Key Architectural Tenets:
- **Zero-Poll Real-Time Sync:** Real-time state synchronization over WebSockets via Firebase Realtime Database.
- **Atomic Multi-Path Writes:** A status broadcast updates `/status/{uid}` and appends an immutable `/logs/{uid}/{pushId}` record in a single atomic transaction.
- **Strict RBAC Security Rules:** Department scoping, self-only writes, append-only logs and student revocation are enforced in database rules and tested against the Firebase emulator. Admin APIs verify the caller's Firebase ID token.
- **Privacy by Design:** No biometrics, camera feeds, or GPS location tracking. Only faculty-initiated state reports and server timestamps are stored.

---

## 2. Try it in two minutes (demo mode)

No Firebase project or college account needed. With no environment variables set, both apps run on fictional in-memory data.

```bash
git clone https://github.com/Soham-1502/ProfPing.git
cd ProfPing
npm install
```

```bash
npm run dev:web
```

```bash
npm run dev:mobile
```

Web: open http://localhost:3000/login and enter as Principal or HOD. Mobile: press `w`, then explore as Student, Faculty or HOD.

Prerequisites: Node.js 24 and npm 11.

## 3. Repository layout

| Path | Contents |
|:---|:---|
| `apps/web` | Next.js admin portal and server API routes |
| `apps/mobile` | Expo app for students, faculty and HODs |
| `packages/shared` | Roles, status constants, desk-hour engine, demo data |
| `firebase` | Database rules, emulator tests, provisioning scripts |

## 4. Tests

```bash
npm test
```

```bash
npm run test:rules
```

The first runs the desk-hour and role-resolution unit tests. The second runs the security rules against the Firebase emulator (needs Java 21; run `npm ci` inside `firebase/` first). CI runs both, plus lint and builds.

## 5. Deploying

### Public demo (for a portfolio)

1. **Web:** import the repository in Vercel, set Root Directory to `apps/web`, set `NEXT_PUBLIC_DEMO_MODE=true`, deploy.
2. **Mobile in the browser:** import it a second time with Root Directory `apps/mobile`, set `EXPO_PUBLIC_DEMO_MODE=true`, deploy.

The demo contains no secrets and writes to no database.

### Live deployment

1. Create a Firebase project with Realtime Database, and enable Google and Email/Password sign-in.
2. Deploy the rules: `cd firebase` then `npx firebase deploy --only database --project <project-id>`.
3. Set the web variables from `.env.example` in Vercel, including `FIREBASE_SERVICE_ACCOUNT`, `PRINCIPAL_EMAILS` and `CRON_SECRET`.
4. Add your web domain to Firebase Authentication's authorised domains.
5. Build the Android app with `npx eas-cli build -p android --profile preview` from `apps/mobile`, with the `EXPO_PUBLIC_*` variables set.

The Principal signs in first, then adds HODs; HODs add faculty; students register by signing in.

## 6. Known limitations

- "Notify when free" stores the request but does not yet send a push notification.
- The evening reset runs at 17:01 IST (set in `apps/web/vercel.json`); the reset time in Settings does not reschedule it.
- HODs and the Principal can read all user profiles; per-department filtering of that list happens in the app.
- Desk hours are calculated in the viewer's local time zone.
