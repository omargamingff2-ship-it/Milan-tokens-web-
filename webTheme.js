const config = require('../config');

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderBasePage({ title, subtitle, bodyHtml, extraScript = '' }) {
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)} — ${escapeHtml(config.brand.name)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap" rel="stylesheet" />
  <style>
    :root {
      --bg-0: #090406;
      --bg-1: #13070b;
      --card: rgba(23, 9, 14, 0.88);
      --card-2: rgba(34, 12, 20, 0.92);
      --border: rgba(239, 68, 68, 0.24);
      --border-strong: rgba(248, 113, 113, 0.52);
      --red: #ef4444;
      --red-bright: #ff3b5c;
      --red-dark: #7f1d1d;
      --text: #fff5f6;
      --muted: #c9a7ae;
      --ok: #22c55e;
      --warn: #f59e0b;
      --err: #fb7185;
    }

    * { box-sizing: border-box; }

    body {
      margin: 0;
      min-height: 100vh;
      font-family: 'Cairo', system-ui, -apple-system, sans-serif;
      color: var(--text);
      background:
        radial-gradient(circle at 18% 12%, rgba(239, 68, 68, 0.28), transparent 42%),
        radial-gradient(circle at 86% 24%, rgba(185, 28, 28, 0.26), transparent 46%),
        radial-gradient(circle at 50% 95%, rgba(127, 29, 29, 0.34), transparent 55%),
        linear-gradient(160deg, var(--bg-0) 0%, var(--bg-1) 55%, #070305 100%);
      overflow-x: hidden;
      position: relative;
    }

    /* خلفية هندسية مستوحاة من شعار M الأحمر والخطوط المائلة لـ Milan Store */
    .milan-bg-layer {
      position: fixed;
      inset: 0;
      pointer-events: none;
      z-index: 0;
      overflow: hidden;
    }

    .milan-bg-layer::before {
      content: "";
      position: absolute;
      inset: -20%;
      background-image:
        repeating-linear-gradient(
          -32deg,
          rgba(239, 68, 68, 0.055) 0px,
          rgba(239, 68, 68, 0.055) 2px,
          transparent 2px,
          transparent 28px
        );
      transform: translateZ(0);
    }

    .milan-watermark-m {
      position: absolute;
      left: -6vw;
      bottom: -10vh;
      font-size: clamp(220px, 42vw, 540px);
      font-weight: 900;
      line-height: 0.85;
      color: rgba(239, 68, 68, 0.06);
      letter-spacing: -0.06em;
      transform: skewX(-10deg);
      user-select: none;
    }

    .glow-orb {
      position: absolute;
      border-radius: 999px;
      filter: blur(80px);
      opacity: 0.45;
    }
    .glow-orb.one { width: 340px; height: 340px; top: -90px; right: -80px; background: #dc2626; }
    .glow-orb.two { width: 280px; height: 280px; bottom: 40px; left: 8%; background: #991b1b; }

    .container {
      position: relative;
      z-index: 1;
      max-width: 1060px;
      margin: 0 auto;
      padding: 28px 18px 64px;
    }

    .hero {
      border: 1px solid var(--border-strong);
      border-radius: 22px;
      padding: 26px 28px;
      background:
        linear-gradient(125deg, rgba(127, 29, 29, 0.36) 0%, rgba(19, 7, 11, 0.92) 48%, rgba(10, 4, 7, 0.96) 100%),
        var(--card);
      box-shadow: 0 24px 70px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(239, 68, 68, 0.14) inset;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 18px;
      margin-bottom: 22px;
    }

    .brand-lockup {
      display: flex;
      align-items: center;
      gap: 16px;
    }

    .m-badge {
      width: 64px;
      height: 64px;
      border-radius: 16px;
      background: linear-gradient(145deg, #ff3b5c, #991b1b);
      display: grid;
      place-items: center;
      font-size: 34px;
      font-weight: 900;
      color: #fff;
      box-shadow: 0 10px 30px rgba(239, 68, 68, 0.45);
      transform: skewX(-6deg);
      flex-shrink: 0;
    }

    .hero h1 {
      margin: 0;
      font-size: clamp(24px, 4vw, 34px);
      font-weight: 900;
      letter-spacing: 0.4px;
    }

    .hero p {
      margin: 4px 0 0;
      color: var(--muted);
      font-size: 14px;
    }

    .nav-pills {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
    }

    .btn {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 11px 18px;
      border-radius: 12px;
      font-family: inherit;
      font-weight: 700;
      font-size: 14px;
      text-decoration: none;
      border: 1px solid var(--border);
      background: var(--card-2);
      color: var(--text);
      cursor: pointer;
      transition: transform 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease;
    }

    .btn:hover {
      transform: translateY(-1px);
      border-color: var(--red);
    }

    .btn-red {
      background: linear-gradient(135deg, var(--red-bright), #b91c1c);
      border-color: rgba(255, 120, 140, 0.55);
      box-shadow: 0 10px 26px rgba(220, 38, 38, 0.35);
    }

    .panel {
      border: 1px solid var(--border);
      border-radius: 18px;
      padding: 20px 22px;
      background: var(--card);
      backdrop-filter: blur(10px);
      box-shadow: 0 14px 40px rgba(0, 0, 0, 0.45);
      margin-bottom: 18px;
    }

    .panel-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 10px;
      margin-bottom: 14px;
    }

    .panel-title {
      margin: 0;
      font-size: 18px;
      font-weight: 800;
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 5px 12px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 800;
      border: 1px solid rgba(255,255,255,0.14);
      background: rgba(255,255,255,0.05);
    }

    .pill.live { color: #ff8ea1; border-color: rgba(255, 59, 92, 0.5); background: rgba(239, 68, 68, 0.16); }
    .pill.done { color: #86efac; border-color: rgba(34, 197, 94, 0.45); background: rgba(34, 197, 94, 0.14); }
    .pill.warn { color: #fde68a; border-color: rgba(245, 158, 11, 0.45); background: rgba(245, 158, 11, 0.14); }

    .dot {
      width: 8px; height: 8px; border-radius: 50%;
      background: var(--red-bright);
      box-shadow: 0 0 10px var(--red-bright);
      animation: pulse 1.4s infinite;
    }
    @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }

    .meta-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 10px 16px;
      font-size: 14px;
    }
    .meta-item {
      padding: 10px 12px;
      border-radius: 12px;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid rgba(255, 255, 255, 0.06);
    }
    .meta-label { color: var(--muted); font-size: 12px; display: block; }
    .meta-val { font-weight: 700; word-break: break-all; }

    .stats-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
      gap: 14px;
      margin-bottom: 18px;
    }

    .stat-card {
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 16px 18px;
      background: linear-gradient(180deg, rgba(45, 14, 24, 0.65), rgba(16, 6, 10, 0.92));
    }
    .stat-num { font-size: 32px; font-weight: 900; line-height: 1.1; }
    .stat-label { color: var(--muted); font-size: 13px; margin-top: 4px; }
    .bar-wrap {
      margin-top: 12px;
      height: 7px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.08);
      overflow: hidden;
    }
    .bar-fill {
      height: 100%;
      width: 0%;
      background: linear-gradient(90deg, #991b1b, #ff3b5c);
      transition: width 0.35s ease;
    }

    .log-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
      max-height: 360px;
      overflow-y: auto;
      padding-left: 4px;
    }
    .log-row {
      padding: 10px 13px;
      border-radius: 11px;
      background: rgba(255, 255, 255, 0.03);
      border-right: 3px solid var(--red);
      font-size: 13px;
      display: flex;
      justify-content: space-between;
      gap: 12px;
    }
    .log-row.ok { border-right-color: var(--ok); }
    .log-row.warn { border-right-color: var(--warn); }
    .log-row.fail { border-right-color: var(--err); }
    .log-time { color: var(--muted); font-size: 11px; white-space: nowrap; }

    .jobs-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;
    }
    .jobs-table th, .jobs-table td {
      padding: 11px 10px;
      text-align: right;
      border-bottom: 1px solid rgba(255, 255, 255, 0.07);
    }
    .jobs-table th { color: var(--muted); font-weight: 700; }
    .jobs-table a { color: #ff758f; text-decoration: none; font-weight: 700; }
    .jobs-table a:hover { text-decoration: underline; }

    .banner-done {
      margin-top: 14px;
      padding: 13px 16px;
      border-radius: 13px;
      background: rgba(220, 38, 38, 0.16);
      border: 1px solid rgba(255, 59, 92, 0.45);
      font-weight: 700;
      text-align: center;
    }

    .footer {
      text-align: center;
      color: var(--muted);
      font-size: 12px;
      margin-top: 28px;
    }
  </style>
</head>
<body>
  <div class="milan-bg-layer">
    <div class="glow-orb one"></div>
    <div class="glow-orb two"></div>
    <div class="milan-watermark-m">M</div>
  </div>
  <div class="container">
    <header class="hero">
      <div class="brand-lockup">
        <div class="m-badge">M</div>
        <div>
          <h1>${escapeHtml(config.brand.name)}</h1>
          <p>${escapeHtml(subtitle || config.brand.subtitle)} — OAuth2 &amp; Live Join Tracker</p>
        </div>
      </div>
      <nav class="nav-pills">
        <a class="btn" href="/dashboard">الداشبورد</a>
        <a class="btn btn-red" href="/auth">ربط حساب Auth (OAuth2)</a>
      </nav>
    </header>
    ${bodyHtml}
    <div class="footer">${escapeHtml(config.brand.name)} • Live Order &amp; Auth2 Portal</div>
  </div>
  ${extraScript}
</body>
</html>`;
}

module.exports = { escapeHtml, renderBasePage };
