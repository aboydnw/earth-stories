# Upload batch cancellation

User-approved scope: the Data library's Add data modal submits one fixed batch.
Once submitted, show progress/configuration and one Cancel action. Cancel, X and
Escape confirm removal of the entire batch, including ready datasets. Reopening
starts fresh. Source files selected from the author's computer and pre-existing
library datasets remain untouched. Story attachment flows retain their existing
behavior; datasets referenced by stories remain protected by service deletion
checks.

## Implementation

- Add local-service upload sessions. Register each request before copying and
  record every committed dataset before preparing or returning its response.
  Cancellation rejects subsequent requests, interrupts active streams, waits for
  committed results, stops associated workers and removes only session-owned IDs.
- Preserve per-project/reference locks and deletion checks. Wait for worker
  cleanup, not merely its cancelled status. Queued cancellation settles promptly
  without allowing later workers to overtake the running worker.
- Make cancellation retryable and idempotent, retaining failed cleanup targets.
  Completion releases the session's cancellation capability. Terminal records
  expire after an hour; the service caps tracked sessions at 1,024. Sessions are
  in memory; after restart the UI reports the missing session and directs authors
  to review retained files in Data.
- Hide selection/source switching after submission. Render preparation inline,
  retain needed configuration/retry controls, and confirm destructive cancellation.
  Do not close until cleanup succeeds. Keep-uploading dismissal changes nothing.
  Ignore stale library refresh results for removed upload IDs.
- Reuse ConfirmDialog with a contextual safe-action label; preserve existing
  confirmation defaults and provide a Storybook fixture.

## Verification

Cover upload/response races, partial streams, complete files, worker shutdown,
queued cancellation ordering, independent batches, retryable cleanup failures,
all dismissal paths, inline progress and fresh reopening. Use a disposable browser
workspace with a controlled worker to verify actual pointer/keyboard interaction,
390-pixel layout, reduced motion and original-file preservation. Run repository
checks and record their outcomes in PR #63.
