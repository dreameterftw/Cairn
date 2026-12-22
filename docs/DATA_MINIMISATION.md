# Data minimisation

| Data | Why | Kept |
|---|---|---|
| Audio | To write down what was said | Deleted after transcription, unless the worker chooses to keep it |
| Transcript and values | They are the record | Until the operator deletes the record |
| Accepted photos | Evidence | Until the operator deletes the record |
| Rejected photos | Only to explain the rejection | Measurements only. The image is not stored |
| Photo date and location | To spot old photos | Only if already in the file |
| Worker name or ID | Not needed | Never requested |

- **Faces:** Cairn looks for faces and asks the worker to blur or retake. The check can miss faces.
- **Offline:** unsent actions stay in the phone's browser until they are sent.
- **Other companies:** none by default. Audio goes to Sarvam only if the operator turns that on, and text goes to a language model only if one is configured. A hosted model means text leaves your server.
- **Demo site:** everything sent passes through Vercel and is stored on Render. Do not enter real records there.
- **Read-aloud:** uses the device's own voices. Some of those are cloud voices.
- **Proof files:** contain the transcript and photos. Share them like the record itself.
- **Spreadsheets:** a reviewer can export values with their trust labels. The files contain no transcripts or photos, apart from free-text answers.
- **Insights:** counts by checklist item, never by worker.
- **Training:** we trained no models and used no scraped data.

## Before real use
There is no automatic deletion or delete button yet, so the operator must remove records from the data folder. A pilot also needs user accounts, a retention period, a consent notice and a legal review under India's Digital Personal Data Protection Act.
