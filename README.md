# Hospital rounds

[Open the interactive demo](https://paproctor8.github.io/rounds-handoff/)

Practice a hospital handoff with six fictional inpatients. All three clinician roles run in one tab. This public demonstration does not connect to real accounts, other devices, an EHR or the production AI service. Use only fictional information. Do not use this for care or urgent requests.

## A one-minute walkthrough

1. As Maya Chen, NP, open room 401. Tap **Dictate request**, allow the microphone and wait for **Listening**. Say "Alex, please call her daughter after rounds and let me know when you reach her."
2. Select **Stop & review**. Check the recipient and wording. **Send request** creates a simulated request in this tab. If the microphone is unavailable, use **Type request** or **Use example**.
3. Select **View as Alex** and **Open request**. The status changes from **Sent** to **Seen**.
4. Tap **Dictate reply**. Say "I left a voicemail. I'll try again after lunch." Review the proposed **Tried** status and send the update.
5. Switch back to Maya. Choose **Next morning** in the patient list to see unfinished work carry over. As Alex, dictate "I spoke with her daughter and answered her questions." Confirm **Done**.
6. Optionally turn on **Chart notes**. Dictate a separate clinical update and preview or copy the example note. The chart uses only the patient header, clinical summary and clinical update. It cannot read requests, replies or the team's typed internal communication.

## What runs locally

- Speech recognition loads about 66 MB of [bundled assets](voice/NOTICE.md) on first use. Wait for the recording indicator. Use a current browser with microphone permission over HTTPS or localhost. Clips stop after 90 seconds. Short English dictations work best.
- The local request classifier compares spoken clauses with fictional examples to separate the main request, context and follow-up. An editable recipient picker matches names from this roster. Speak one request for one person at a time.
- A small English reply classifier and checks against the requested outcome propose a status. For example, leaving a voicemail can fulfill a request to leave a message, while a request to reach someone stays open. The speaker confirms. Speech and intent recognition can make mistakes.
- The chart preview uses a fixed sample layout. The production hospital note writer and its physician-specific formatting settings are separate.
- Audio is processed in memory. Confirmed work and typed handoff drafts use this tab's session storage with an in-memory fallback. No audio files are saved or uploaded. Reset restores all examples. Switching roles demonstrates who sees a request and does not provide real access control.

## Development

Serve the directory over localhost, for example with `python3 -m http.server 8000 --bind 127.0.0.1`. No build or API key is needed. Run `node --test *.test.cjs` for the request, reply, handoff and chart tests. The request and typed handoff panels have independent switches in `rounds.js`.
