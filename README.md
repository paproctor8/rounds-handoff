# Hospital rounds

[Open the interactive phone demo](https://paproctor8.github.io/rounds-handoff/)

Switch between two fictional hospitals with separate inpatient lists for one team. On a desktop the demo stays in a 390-pixel-wide phone view. On a phone it uses the available screen. No login or installation is required.

**Use fictional information only.** All three nurse practitioners are simulated in one tab. This demonstration has no live accounts, cross-device delivery, EHR connection or production AI service. Do not use it for patient care.

## Switch hospitals

Tap **Oak Hill Hospital** at the top to select **Valley Medical Center**. Each list has its own room order, search results, daily visit count and follow-ups. Both hospitals have a room 401. Evelyn Brooks at Oak Hill and Grace Turner at Valley have separate handoffs and visit histories. The selected hospital also appears on the patient screen, dictation review and sample chart. Tap the hospital name at the top of a patient screen to return to the same list and choose any patient.

## Walk through Oak Hill Hospital

1. Select **Oak Hill Hospital**. Two patients have already been seen. Their names are gray. Bold names still need a visit. An orange flag means a follow-up is open.
2. Tap **401 · Evelyn Brooks**. Review the team handoff and choose **Mark seen today**. Return to **Oak Hill Hospital** to see her name change. The NP who marked the visit can undo it. Visiting a patient leaves follow-ups open.
3. Reopen room 401. Under **Follow-up**, tap **Update**, then **Dictate update**. Allow microphone access and wait for **Listening**. Say “I left a voicemail. I’ll try again after lunch.” Choose **Stop & review**, check the draft and save it. The flag stays visible.
4. Tap **Demo** next to the logo to switch NPs or try **Next morning**. Visits reset each simulated morning. Handoffs and unfinished work carry over. Open room 401 and dictate a follow-up update saying “I spoke with her daughter and answered her questions.” Check the completion suggestion before saving. A completed follow-up can be reopened that day.
5. Try **Dictate update** in room 406. Say “Her sister is at the bedside. Please confirm the ride home before noon.” Review the handoff and optional follow-up together. You can also use **Type instead** and **Use example**.

Use **Edit** to revise the shared handoff directly. **Add patient** defaults to the current hospital. Select another hospital or choose **Add another hospital…** to start a new list with its first fictional patient. The **Demo** menu also offers reset and optional chart notes for the nine built-in patients. The sample progress note includes only the patient header, daily clinical summary and clinical update.

## Discharge and put back

Open a patient, tap **Discharge patient**, check the name, hospital and room, then tap **Yes, discharge**. Cancel leaves the patient on the list. If anything is still open, the confirmation tells you how many follow-ups will be hidden. Discharge only changes the demo roster. It does not complete follow-ups or send anything to a hospital.

The **Discharged** section opens below that hospital’s list. Tap **Put back on list** to undo a mistake. You can reopen the section later, even after changing NPs or reloading the same tab. A hospital stays selectable when its active list is empty.

Try it with room 401. Discharge Evelyn at Oak Hill, switch to Valley and check that Grace is still there. Switch back and restore Evelyn. Her handoff, follow-ups and any visit today are still there. **Next morning** starts a new visit count. The demo covers two mornings in one tab and does not simulate readmission or automatic deletion.

## What runs locally

- English speech recognition loads about 66 MB of [bundled assets](voice/NOTICE.md) on first use. Use a current browser with microphone permission over HTTPS or localhost. Clips stop after 90 seconds. Short dictations work best.
- Local classification separates a new update into handoff text and optional follow-up. Only the new input is classified. Existing handoff text is shown for review without being analyzed.
- When updating a specific follow-up, the demo compares the reported outcome to the requested action and suggests whether to check it off. An NP reviews the transcription and confirms the result. Speech and intent recognition can make mistakes.
- The optional chart preview uses a fixed sample layout. Production hospital note generation and physician formatting settings are separate.
- The demo processes audio in memory. It keeps confirmed work in the current tab’s session storage with an in-memory fallback. The role selector simulates attribution. It provides no real access control. Reset restores both original lists and removes any hospitals or patients added in the demo.

## Development

Serve this directory on localhost with `python3 -m http.server 8000 --bind 127.0.0.1`. No build or API key is needed. Run `node --test *.test.cjs` for visit, roster, discharge, restore, follow-up, handoff and chart tests. Demo feature switches live in `rounds.js`.
