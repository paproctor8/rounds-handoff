# Hospital rounds

[Open the interactive demo](https://paproctor8.github.io/rounds-handoff/)

Round on six fictional inpatients with a shared list for three nurse practitioners. All three NPs are simulated in one browser tab. Use only fictional information. This demonstration has no real accounts, cross-device delivery, EHR connection or production AI access. Do not use it for patient care.

## A one-minute walkthrough

1. Open room 401. Choose **Mark seen today** after the simulated visit. The patient list shows the NP and the day's progress. The NP who marked the visit can undo it.
2. Tap **Dictate request**, allow the microphone and wait for **Listening**. Say "Please call her daughter after rounds and let the team know when you reach her."
3. Choose **Stop & review** and check the draft. **Post request** shares it with everyone on the list. No recipient is needed. You can also type or try the example.
4. Choose **All requests** to see work across rooms. Select room 401. Any NP can add an update, including the person who posted the request. The demo user menu lets you see the same work from another NP's perspective.
5. **Dictate update** with "I left a voicemail. I'll try again after lunch." Review the proposed **Tried** status and post the update.
6. Select **Next morning** in the patient list. Visits reset for the new day. Open and Tried requests stay visible. Dictate "I spoke with her daughter and answered her questions." Confirm **Done** and check the earlier update.

Use **Team handoff** for shared details that need no action. **Chart notes** starts off. Switch it on to view the daily clinical summary, dictate a clinical update and preview or copy a sample progress note. Hiding chart notes preserves the work. Only the patient header, clinical summary and clinical update appear in the note.

## What runs locally

- Speech recognition loads about 66 MB of [bundled assets](voice/NOTICE.md) on first use. Wait for the recording indicator. Use a current browser with microphone permission over HTTPS or localhost. Clips stop after 90 seconds. Short English dictations work best.
- The local request classifier compares spoken clauses with fictional examples to separate the main request, context and follow-up. Speak one request at a time.
- A small English update classifier and checks against the requested outcome propose a status. For example, leaving a voicemail can fulfill a request to leave a message, while a request to reach someone stays open. The speaker confirms. Speech and intent recognition can make mistakes.
- The chart preview uses a fixed sample layout. The production hospital note writer and its physician-specific formatting settings are separate.
- Audio is processed in memory. Confirmed work and typed handoff drafts use this tab's session storage with an in-memory fallback. No audio files are saved or uploaded. Reset restores all examples. Each demo user sees the same posted work. The user menu simulates attribution and provides no real access control.

## Development

Serve the directory over localhost, for example with `python3 -m http.server 8000 --bind 127.0.0.1`. No build or API key is needed. Run `node --test *.test.cjs` for the visit, request, update, handoff and chart tests. Visit tracking, requests and the typed handoff have independent switches in `rounds.js`.
