# LineFX project workflow

## Phase completion reports

- A phase is complete only when every requested phase deliverable is
  implemented, tested, documented, and committed.
- A completion report may list a risk only when it is genuinely external,
  unavoidable, or an intentional design constraint.
- Every listed risk must include:
  - why it remains,
  - the mitigation already in place,
  - the concrete exit criterion or follow-up that would remove it.
- Do not describe a fixable code/tooling gap as a risk. Fix it before reporting
  the phase complete.
- External system dependencies (for example Chrome/Chromium/Edge or ffmpeg)
  are acceptable risks only when the dependency is optional, detected,
  documented, and reported with a clear install/probe path.
- Browser/platform limits (for example URL length or localStorage availability)
  are acceptable risks only when the app detects or mitigates them and
  continues to operate without silent failure.
