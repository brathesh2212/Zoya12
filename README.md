# ZOYA — Ultimate AI Mobile Assistant & Android App Controller

**Created by Rathesh B & Palpandian I**  
**Tagline:** *Your Phone, Your Commands.*

## Architecture
1. **Web Application (React 19 + TypeScript + Tailwind CSS v4 + Express)** — Liquid Glass dual-theme UI, multilingual chat, Voice Assistant studio, 16-style Teen Girl & Teen Boy Voice Library, Phone Control console, Device Management, History, and Equal Two-Creator Super Admin Dashboard.
2. **Backend API (`server.ts`)** — Firebase Auth ID token verification (`firebase-admin`), Cloud SQL PostgreSQL persistence via Drizzle ORM (`src/db/schema.ts`), server-side Gemini Interactions API (`gemini-helium`, `gemini-3.8-flash-lite-tts`, `gemini-3.5-transcribe`), validated command registry, and SHA-256 device pairing token authentication.
3. **Android Companion App (Kotlin + Jetpack Compose)** — Downloadable directly from **Devices → Download Android Studio Project (.zip)** with your server URL pre-configured.

## Database Tables
- `profiles`, `conversations`, `messages`
- `connected_devices`, `command_history`, `device_permissions`
- `user_settings`, `voice_preferences`, `favourite_voices`
- `admin_roles`, `admin_audit_logs`

## Android Studio APK / AAB Build
1. Open **Devices** in ZOYA and click **Download Android Project (.zip)**.
2. Extract and open `ZOYA-Android-Companion` in Android Studio Ladybug or newer.
3. Let Gradle sync, attach an Android 8.0+ device, and run **Build → Build Bundle(s) / APK(s)**.
4. Generate a 6-digit pairing code inside ZOYA **Devices** and enter it inside the Android app.

## Transparent Security & Permissions
- **Official Android APIs first**: `Intent`, `CameraManager.setTorchMode`, `AudioManager.setStreamVolume`, `AlarmClock.ACTION_SET_ALARM`.
- **Optional Accessibility Service**: Disabled by default; enabled manually by the user for scrolling, Back/Home navigation, and explicitly confirmed text entry.
- **No arbitrary code execution**: Only commands in `COMMAND_REGISTRY` pass server validation.
- **No secret listening**: Microphone activates strictly on user button press with visible indicator.
- **Equal Two-Creator Super Admin**: Rathesh B & Palpandian I hold equivalent `SUPER_ADMIN` privileges verified server-side against `admin_roles`.
