# GURU — Design Studio (Web + Android)

Canva-jaisa design app: templates, canvas editor, Magic Layers, BG Remove —
**sab kuch free, koi premium system nahi.** Ek hi codebase se Web app aur
Android app dono bante hain.

## Stack

- **Frontend:** Vite + React 19 + TypeScript + Tailwind CSS v4
- **Canvas editor:** Fabric.js
- **State:** Zustand · **Routing:** React Router · **Icons:** Lucide
- **Export:** jsPDF (PDF) + canvas PNG/JPG
- **Backend:** Supabase (login, cloud save, My Projects) — keys milne par
- **Android:** Capacitor 9 (`com.guru.designer`, app name GURU)
  - Plugins: Camera, Filesystem, Share

## Web chalana

```bash
npm install
npm run dev      # development server
npm run build    # production build -> dist/
npm run preview  # build ko locally dekhna
```

## Android build

Android project `android/` folder me ready hai (Capacitor se generated).

```bash
npm run build
npx cap sync android
npx cap open android   # Android Studio me khulega
```

APK/AAB banane ke liye machine par **JDK 17+ aur Android SDK** (Android Studio)
chahiye. Is PC par abhi Java/SDK nahi hai, isliye APK compile yahan nahi hua —
project folder aur sync dono ho gaye hain.

## Supabase setup (user se chahiye)

Login aur cloud save ke liye user ko apna Supabase account banana hoga:

1. supabase.com par free account + naya project banao
2. Project Settings → API se **Project URL** aur **anon public key** lo
3. `.env` file me dalo (`.env.example` dekho):

```
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key
```

Keys na hon to app local mode me chalta hai (`src/lib/supabase.ts` gracefully
handle karta hai). `.env` git me commit nahi hota.

## Folder structure

```
public/icons, public/templates
src/assets, src/canvas
src/components/{ui,layout,dashboard,editor}
src/features/{auth,projects,uploads,ai}
src/platform   (isNative helpers — web vs Android)
src/pages, src/store, src/lib, src/types
supabase/{migrations,functions}
android/       (Capacitor Android project)
```

## Status / Next steps

- ✅ Step-1: scaffold, packages, Tailwind, folder structure, Android project
- ✅ Step-2: Fabric.js canvas editor (drag/resize/rotate, snapping, layers
  panel, undo/redo, text/shapes/photo, PNG/JPG/SVG/PDF export, autosave)
- ✅ Step-3: IndexedDB storage (localStorage se one-time migration),
  10 ready templates + gallery page + editor Templates tab, Magic Resize
  (Copy & Resize / Smart Fit / Fill Frame), photo filters/Adjust panel,
  AI BG Remove + Magic Layers (Beta, on-device @imgly + tesseract OCR)
- ✅ Step-4: Multi-page designs (per-page history, PageStrip + Grid view,
  add/duplicate/delete/move/rename page), Templates Replace / Add as New
  Page, Magic Resize saare pages par, multi-page export (Current/All —
  PDF ek file me, PNG/JPG/SVG ZIP me), align/group/ungroup, Ctrl+C/V
  clipboard (pages ke beech bhi), right-click menu, text line-height /
  letter-spacing / UPPERCASE / shadow, SVG icon pack, Space+drag pan,
  Ctrl+scroll zoom, safe-area margin, Toast/ConfirmModal, ErrorBoundary,
  dashboard Backup export/import (JSON), storage usage, sample projects,
  Android status bar + hardware back button, native Camera/Gallery prompt,
  app icon + splash (capacitor-assets), GitHub Actions APK workflow
  (`.github/workflows/android-apk.yml`)
- ⏭️ Supabase login + cloud save (user ki keys chahiye)
- ⏭️ JDK/Android SDK install karke APK build (ya GitHub Actions se)

### AI features ki notes (Step-3)

- BG Remove / Magic Layers pehli baar internet se AI model download karte
  hain (@imgly isnet_quint8, IMG.LY CDN), phir browser cache se offline
  chalte hain. Photo device se bahar nahi jati.
- OCR (tesseract.js) language data bhi pehli baar download hota hai
  (English / Hindi alag-alag).
- Magic Layers ka background "blur-fill" approximation hai — subject ke
  peeche ka asli hissa guess hota hai, perfect inpainting nahi.
- ONNX WASM runtime (~24MB) build me bundle hota hai, isliye Android APK
  size bada hoga; chaahe to baad me CDN se load kar sakte hain.


## Architecture (Step-4)

- **Document model:** `DesignDocument.pages[]` — har page ka apna size,
  background, Fabric JSON, naam aur thumbnail. Editor ek samay par ek
  page canvas par load karta hai; page switch par current page serialize
  hota hai aur uski undo/redo history alag save hoti hai
  (`CanvasHistory.exportStacks/importStacks`, store me per-page map).
- **Export:** offscreen `StaticCanvas` har page ko render karta hai
  (`document.fonts.ready` ke baad) — editor canvas export se disturb
  nahi hota. PDF = ek file, har design page = ek PDF page; baaki
  formats All Pages par JSZip se ZIP bante hain. File save web par
  download, Android par Filesystem + Share sheet (`platform/saveFile`).
- **Platform layer:** `src/platform/` — `isNative`, `saveFile`,
  `pickImage` (Android par Capacitor Camera prompt, web par file input),
  `androidInit` (status bar + hardware back button priority:
  modal → drawer → editor se dashboard autosave → exit).
- **Storage:** IndexedDB (`idb-keyval`) local-first; dashboard se poora
  backup JSON export/import ho sakta hai. Supabase layer baad me
  `DesignRepository` interface ke peeche jud sakti hai.
- **Android:** Capacitor 9, `com.guru.designer`, versionCode 1 /
  versionName 1.0.0, icon+splash `assets/` se `capacitor-assets` dwara
  generated. APK ke liye JDK 21 + Android SDK chahiye, ya repo ko
  GitHub par push karke Actions workflow chalao — APK artifact milega.
