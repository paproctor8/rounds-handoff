# Morning rounds

[Open the NovaScribe™ handoff demo](https://paproctor8.github.io/rounds-handoff/)

Six fictional internal medicine patients share a rounding list. Use fictional information only. This demonstration has no clinical connection, sign-in, AI service or cross-device sync.

## Try the workflow

1. Open room 401 as Maya Chen, NP. Add a sentence to **Internal communication** and select **Save**.
2. Choose Alex Reed, MD. The saved handoff appears under the summary with its author and time.
3. Use **Edit summary** and **Add sample update**, then save. Open **View note** and copy the text. Only the clinical summary and patient details enter the sample chart text.
4. Select **Try the next morning**. The daily summary changes and the handoff stays with the patient.
5. Clear the field and save to remove the handoff, or use **Reset demo** to restore all six cases.

For an edit conflict, leave one clinician's changes unsaved. Switch to the other clinician, edit the same patient's handoff and save. Switch back to compare both versions. **Use the saved text** takes the newer version. **Keep my text** retains the draft for an explicit save.

## Local use and checks

Open `index.html` or serve this directory on localhost. No installation or build is required. Run `node --test rounds.test.cjs` for the state and chart tests.

Data stays in this browser tab's session storage, with an in-memory fallback if unavailable. Reset clears the demo edits. Copying a note writes only its preview to the device clipboard. The site makes no application requests after loading its static files.

Set `HANDOFF_ENABLED` in `rounds.js` to false to hide the handoff field and its list indicators.
