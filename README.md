# KaamHisab

**Your work. Your earnings. Just speak.**

KaamHisab is a voice-first work and payment diary prototype for daily-wage workers and small businesses in India. Users can speak in Marathi, Hindi or English, review the detected details, save a work entry, and track received and pending payments.

## Features

- Voice input using the browser Web Speech API (`mr-IN`, `hi-IN`, `en-IN`)
- Text input fallback if speech recognition is unsupported or permission is denied
- Review and edit customer, work, hours and payment details before saving
- Calculates pending payment automatically
- Dashboard totals and recent work history
- Edit and delete records
- Voice response for the pending-payment total
- LocalStorage persistence; no account or secret key required

## Run locally

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run dev
```

Open http://localhost:5173.

## Run with Docker

Requirements: Docker Engine and Docker Compose plugin.

```bash
docker compose up --build
```

Open http://localhost:3000.

To stop:

```bash
docker compose down
```

## Voice support notes

The app uses the browser's built-in Web Speech API. Browser support and available recognition languages vary. Use a Chromium-based browser such as current Google Chrome for the best chance of speech recognition support. Microphone access generally requires `localhost` or HTTPS. If speech recognition is unavailable, users can type or edit the transcript and still complete the full work-record flow.

Speech recognition may process audio using the browser vendor's speech service; this prototype does not operate its own speech server. No OpenAI, Google Cloud, or other paid API key is required by this code.

## Data and privacy

Work records are stored in LocalStorage in the current browser profile on the current device. They are not synced to a server. Clearing browser storage can delete the records. Do not use this prototype for sensitive financial or identity information.

## Project structure

```text
kaamhisab/
├── public/
├── src/
│   ├── App.jsx
│   ├── index.css
│   └── main.jsx
├── .dockerignore
├── .env.example
├── .gitignore
├── Dockerfile
├── docker-compose.yml
├── index.html
├── nginx.conf
├── package.json
├── README.md
└── vite.config.js
```

## Prototype limitations

- Speech-to-field extraction is a lightweight client-side parser, not a full AI model. Review every field before saving.
- Amount parsing supports common numeric amounts and a small set of Marathi/Hindi/English number phrases. Users can correct fields manually.
- LocalStorage is device- and browser-specific. A production release would need secure cloud storage, consent, backups and authentication.
- Speech recognition availability, language quality and privacy behavior depend on the browser.

## Suggested demo flow

1. Open the app and select Marathi.
2. Tap **Try example 1** or use the microphone and speak a work entry.
3. Show the transcript and extracted details.
4. Correct any field if necessary and save the record.
5. Show the dashboard totals and pending amount.
6. Tap **Ask: How much money is pending?** to hear the spoken response.
