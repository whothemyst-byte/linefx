export function standaloneHtml(title: string, javascript: string): string {
  const safeTitle = title.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]!);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${safeTitle} — LineFX</title>
  <style>
    :root { color-scheme: dark; font-family: system-ui, sans-serif; background: #101820; color: #f3eee4; }
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 2rem; }
    canvas { width: min(88vw, 760px); height: auto; background: #101820; box-shadow: 0 24px 80px #0008; }
  </style>
</head>
<body>
  <canvas aria-label="${safeTitle}"></canvas>
  <script>
${javascript}
    const canvas = document.querySelector("canvas");
    const duration = renderLineFX(canvas, 0);
    if (duration > 0) {
      const started = performance.now();
      const frame = (now) => {
        const elapsed = now - started;
        renderLineFX(canvas, Number.isFinite(duration) ? Math.min(elapsed, duration) : elapsed);
        if (!Number.isFinite(duration) || elapsed < duration) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    }
  </script>
</body>
</html>
`;
}
