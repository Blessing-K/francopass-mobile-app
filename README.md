# FrancoPass 🇫🇷

A cross-platform mobile application for French exam preparation, featuring interactive practice tests, vocabulary building, video lessons, and AI-powered speaking analysis.

**Platform:** iOS & Android | **Built with:** React Native + Expo

---

## Demo

**Try FrancoPass on Expo Go**

1. Install Expo Go on your mobile device
2. Scan this QR code:
   - Android: Open the Expo Go app and use the "Scan QR Code" button.
   - iOS: Open your built-in Camera app and scan the code; then tap the "Open in Expo Go" notification.
  <img width="220" height="226" alt="expo-qr_to_francopass" src="https://github.com/user-attachments/assets/d402b27a-9230-4c3e-b8d5-cc56304ba2e8" />


**Demo Video (enable audio for the listening and speaking features)**
Watch a short walkthrough of the app’s main features:


https://github.com/user-attachments/assets/35c6c3b1-42b3-4ca2-b5b3-398f23f2a0ac



---

## Key Features

**Practice Tests (DELF/TEF-style)**

- Listening: audio-based multiple choice practice
- Reading: comprehension passages + questions
- Speaking: record responses for evaluation + improvement

**Vocabulary Builder**

- Curated vocabulary + custom word additions
- Track learned words and link progress to user profile

**Video Lessons**

- Browse lessons by proficiency level (A1–B2)
- Embedded external video links

**AI Feedback System (OpenAI)**

- Whisper: speech-to-text transcription from user audio
- GPT: feedback generation + scoring (pronunciation/fluency/grammar)

**Dashboard & Profile**

- Real-time stats, CEFR level progression (A1→B2), achievement badges, and learning streaks

**Gamification & Progression**

FrancoPass drives engagement through a transparent progression system:

- **Badges:** Unlock milestones (first practice, streak achievements, high scores ≥80%, vocabulary mastery)
- **CEFR Levels:** Progress from A1 (beginner) → A2 → B1 → B2 based on cumulative performance
  - Average test scores + attempt count
  - Vocabulary words learned
  - Speaking proficiency (Whisper + GPT-3.5 analysis)

---

## Technology Stack

### Frontend

- **Framework:** React Native with Expo
- **Navigation:** Expo Router (file-based routing)
- **UI Library:** React Native Paper (Material Design)
- **State Management:** React Context API + Hooks
- **Storage:** AsyncStorage (local persistence)
- **Language:** TypeScript
- **Build Tool:** Expo EAS Build
- **Deployment:** EAS Submit (App Store & Google Play)
- **CI/CD:** Expo CLI

### Backend

- **Runtime:** Node.js
- **Framework:** Express.js
- **Database:** JSON (development), MongoDB (recommended for production)
- **Authentication:** JWT (JSON Web Tokens)
- **Deployed** on Render

### AI & APIs

- **Speech-to-Text:** OpenAI Whisper API (multilingual transcription)
- **Text Analysis:** OpenAI GPT-3.5 Turbo (pronunciation & grammar feedback)
- **Audio Processing:** Expo AV (recording & playback)
- **Speech Synthesis:** Expo Speech API
- **Audio Format:** Base64-encoded for API transmission

---

## Future Improvements

- Add OTP-based MFA for mobile version
- Add offline mode for reading/vocab practice
- Expand the learning content library with a wider and more diverse range of practice materials, vocabulary sets, and learning resources
- Build a professor portal for certified French tutors to upload video lessons directly to the platform, replacing external YouTube links.
- Publish as installable app using EAS Build (APK/TestFlight)

---

## 👩🏽‍💻 Author

**Boluwatito (Blessing) Kajopelaye-Ola**  
Solo full-stack mobile project (2025)

## License & Info

Proprietary — All rights reserved  
**FrancoPass v1.0.0** | Last Updated: January 2026
