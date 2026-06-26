# 📝 NoteScan AI — Version 1.0.0

> **Tal. Gem. Handl.**

NoteScan AI er en hurtig, offline-klar Progressive Web App (PWA) til professionel notetagning med integreret prompt-generator.

Bygget med ren HTML5, CSS3 og vanilla JavaScript. Ingen frameworks. Ingen backend. Ingen servere.

---

## 🚀 Funktioner i v1.0

| Funktion              | Status |
|-----------------------|--------|
| Opret / rediger noter | ✅     |
| 9 kategorier          | ✅     |
| Søgning i realtid     | ✅     |
| Kategorifilter        | ✅     |
| Fastgør noter         | ✅     |
| Del / kopiér          | ✅     |
| Slet noter            | ✅     |
| Prompt-generator      | ✅     |
| Lokalt offline lager  | ✅     |
| Installérbar PWA      | ✅     |
| Offline funktionalitet| ✅     |
| Service Worker cache  | ✅     |
| Eksporter noter (JSON)| ✅     |
| GDPR-informationsside | ✅     |
| Mikrofon (deaktiveret)| ⏳ v1.1|
| AI resume             | ⏳ v1.1|
| Cloud sync            | ⏳ v2.0|

---

## 📦 Filstruktur

```
notescan-ai/
├── index.html          ← Hoved HTML-shell (alle modaler)
├── style.css           ← Komplet stylesheet (mobil-først)
├── app.js              ← Al JavaScript-logik
├── manifest.json       ← PWA-konfiguration
├── service-worker.js   ← Offline cache-strategi
├── icon-192.png        ← App-ikon (192×192)
├── icon-512.png        ← App-ikon (512×512)
└── README.md           ← Denne fil
```

---

## 📲 Installation på GitHub Pages

### 1. Opret repository

```bash
# Gå til github.com og opret et nyt repository
# Eksempel: notescan-ai
```

### 2. Upload filer

Upload alle filer direkte via GitHub UI:
- Tryk "Add file" → "Upload files"
- Træk og slip alle filer fra ZIP'en
- Commit til `main`

Eller via Git:

```bash
git clone https://github.com/DIT-BRUGERNAVN/notescan-ai.git
cd notescan-ai
# Kopiér alle filer hertil
git add .
git commit -m "NoteScan AI v1.0.0 – initial release"
git push origin main
```

### 3. Aktivér GitHub Pages

1. Gå til **Settings** → **Pages**
2. Source: **Deploy from a branch**
3. Branch: `main` / `/(root)`
4. Tryk **Save**

Appen er live på:
```
https://DIT-BRUGERNAVN.github.io/notescan-ai/
```

### 4. Service Worker og HTTPS

GitHub Pages serverer automatisk over HTTPS — Service Worker og PWA-installation virker uden konfiguration.

### 5. Installér som app

**iPhone/iPad (Safari):**
1. Åbn URL'en i Safari
2. Tryk "Del" (firkant med pil op)
3. Vælg "Tilføj til hjemmeskærm"

**Android (Chrome):**
1. Åbn URL'en i Chrome
2. Tryk menu (⋮) → "Tilføj til startskærm"
3. Eller acceptér installationsbanneret

**Desktop (Chrome/Edge):**
1. Klik installationsikon i adresselinjen
2. Bekræft installation

---

## 🏗️ Lokal udvikling

Ingen build-step nødvendig. Åbn bare i en browser:

```bash
# Med Python
python3 -m http.server 8000
# Åbn http://localhost:8000

# Med Node.js
npx serve .
# Åbn http://localhost:3000
```

> **NB:** Service Worker kræver HTTPS eller `localhost`. Brug en lokal server.

---

## 💾 Data & Opbevaring

Alle noter gemmes i browserens `localStorage` under nøglen `notescan_notes_v1`.

Format:
```json
[
  {
    "id": "note_1234567_abc",
    "title": "Min note",
    "body": "Indholdet her...",
    "category": "projekt",
    "createdAt": "2024-01-15T10:30:00.000Z",
    "updatedAt": "2024-01-15T10:30:00.000Z",
    "pinned": false
  }
]
```

Export-filen gemmes som:
```
notescan-export-YYYY-MM-DD.json
```

---

## 🗺️ Roadmap

### Version 1.1 – AI-integration
- 🎙️ Tale-til-tekst (OpenAI Whisper / Web Speech API)
- 🤖 AI-resume af noter
- ✨ AI-opgaveliste fra note
- 💡 Forbedret prompt-generator med Claude/GPT-integration
- 📧 Backend API (Node.js / Supabase)

### Version 2.0 – Cloud & Samarbejde
- 🔐 Login (Google / Apple / Email)
- ☁️ Cloud sync og backup
- 📂 Projekter og mapper
- ⏰ Påmindelser og kalenderintegration
- 🔎 Fuldtekst-søgning på server

### Version 3.0 – Platform
- 📱 App Store (iOS) via PWA wrapper
- 🤖 Google Play (Android) via TWA
- 🤝 Delte noter og teams
- 🧠 Personlig AI-assistent
- 📊 Statistik og indsigter

---

## 🔒 GDPR & Privatliv

NoteScan AI v1.0 er designet med privacy-by-default:

- ❌ Ingen cloud-lagring
- ❌ Ingen tracking eller analytics
- ❌ Ingen cookies
- ❌ Ingen persondata sendes til tredjeparter
- ✅ Alt data forbliver på brugerens enhed
- ✅ Brugeren kan eksportere og slette alle noter til enhver tid

---

## 🛠️ Teknisk

| Parameter          | Detalje                          |
|--------------------|----------------------------------|
| Cache-strategi     | Cache First + background revalidate |
| Cache-navn         | `notescan-ai-v1.0.0`            |
| Storage-nøgle      | `notescan_notes_v1`             |
| Maks noter         | Begrænset af localStorage (~5 MB) |
| Browser-support    | Chrome 80+, Safari 14+, Firefox 80+ |
| PWA-kategori       | productivity, utilities          |

---

## 📄 Licens

Alle rettigheder forbeholdes. Bygget til intern og kommerciel brug.

---

*Bygget med ❤️ – NoteScan AI v1.0.0*
