const http = require('http');
const crypto = require('crypto');
const config = require('../config');
const AuthAccount = require('./models/AuthAccount');
const OAuthState = require('./models/OAuthState');
const { encryptText } = require('./cryptoAuth');
const { getJobRecord, getRecentJobs, subscribeJob } = require('./jobTracker');
const { escapeHtml, renderBasePage } = require('./webTheme');

const STATE_TTL_MS = 10 * 60 * 1000;

async function buildAuthUrl(discordId = '') {
  const state = crypto.randomBytes(24).toString('hex');
  await OAuthState.create({
    state,
    discordId: String(discordId || ''),
    expiresAt: new Date(Date.now() + STATE_TTL_MS),
  });

  const params = new URLSearchParams({
    client_id: config.clientId,
    response_type: 'code',
    redirect_uri: config.oauth.redirectUri,
    scope: 'identify guilds.join',
    state,
  });
  return `https://discord.com/api/oauth2/authorize?${params.toString()}`;
}

function buildOrderTrackerUrl(orderId) {
  const base = config.web.publicUrl.replace(/\/+$/, '');
  return `${base}/order/${encodeURIComponent(orderId)}`;
}

async function consumeState(state) {
  if (!state) return null;
  return OAuthState.findOneAndDelete({
    state,
    expiresAt: { $gt: new Date() },
  });
}

async function exchangeCodeForToken(code) {
  const body = new URLSearchParams({
    client_id: config.clientId,
    client_secret: config.oauth.clientSecret,
    grant_type: 'authorization_code',
    code,
    redirect_uri: config.oauth.redirectUri,
  });
  const res = await fetch('https://discord.com/api/v10/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!res.ok) throw new Error(`OAuth token exchange failed: ${res.status}`);
  return res.json();
}

async function refreshAccessToken(refreshToken) {
  const body = new URLSearchParams({
    client_id: config.clientId,
    client_secret: config.oauth.clientSecret,
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
  });
  const res = await fetch('https://discord.com/api/v10/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!res.ok) throw new Error(`OAuth refresh failed: ${res.status}`);
  return res.json();
}

async function fetchCurrentUser(accessToken) {
  const res = await fetch('https://discord.com/api/v10/users/@me', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`Failed to fetch user: ${res.status}`);
  return res.json();
}

function renderDashboardHtml(jobs, stats) {
  const rows = jobs.length
    ? jobs
        .map((j) => {
          const remaining = Math.max(0, (j.requested || 0) - (j.joined || 0) - (j.failed || 0));
          const badgeClass = j.status === 'running' ? 'live' : j.status === 'completed' ? 'done' : 'warn';
          const statusAr =
            j.status === 'running'
              ? 'مباشر'
              : j.status === 'completed'
              ? 'مكتمل'
              : j.status === 'cancelled'
              ? 'ملغي'
              : 'فشل';
          return `<tr>
            <td><a href="/order/${escapeHtml(j.orderId)}">${escapeHtml(j.orderId)}</a></td>
            <td>${escapeHtml(j.guildName || j.guildId)}</td>
            <td>${j.joined || 0} / ${j.requested || 0}</td>
            <td>${remaining}</td>
            <td><span class="pill ${badgeClass}">${statusAr}</span></td>
          </tr>`;
        })
        .join('')
    : `<tr><td colspan="5" style="text-align:center;color:var(--muted);">لا توجد مهام تدخيل مسجلة حتى الآن.</td></tr>`;

  return renderBasePage({
    title: 'الداشبورد',
    subtitle: 'لوحة تحكم الربط والمهام المباشرة',
    bodyHtml: `
      <section class="stats-grid">
        <div class="stat-card">
          <div class="stat-num">${stats.activeAuth}</div>
          <div class="stat-label">حسابات Auth النشطة</div>
        </div>
        <div class="stat-card">
          <div class="stat-num">${stats.runningJobs}</div>
          <div class="stat-label">المهام الجارية الآن</div>
        </div>
        <div class="stat-card">
          <div class="stat-num">${stats.totalJoined}</div>
          <div class="stat-label">إجمالي الأعضاء المضافين</div>
        </div>
      </section>
      <section class="panel">
        <div class="panel-header">
          <h2 class="panel-title">📡 سجل الطلبات والمهام المباشرة</h2>
          <span class="pill live"><span class="dot"></span> متصل بالبوت</span>
        </div>
        <div style="overflow-x:auto;">
          <table class="jobs-table">
            <thead>
              <tr>
                <th>رقم الطلب</th>
                <th>السيرفر</th>
                <th>اللي دخل / المطلوب</th>
                <th>الباقي</th>
                <th>الحالة</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </section>
    `,
  });
}

function renderOrderTrackerHtml(job) {
  const initialJson = JSON.stringify(job || null).replace(/</g, '\\u003c');
  return renderBasePage({
    title: `طلب ${job ? job.orderId : ''}`,
    subtitle: 'متابعة حالة الدخول لحظة بلحظة',
    bodyHtml: `
      <section class="panel">
        <div class="panel-header">
          <h2 class="panel-title">⚔️ تفاصيل الطلب</h2>
          <span id="status-pill" class="pill live"><span class="dot"></span> <span id="status-text">جاري التحميل...</span></span>
        </div>
        <div class="meta-grid">
          <div class="meta-item"><span class="meta-label">رقم الطلب</span><span class="meta-val" id="m-order">-</span></div>
          <div class="meta-item"><span class="meta-label">الشاري</span><span class="meta-val" id="m-buyer">-</span></div>
          <div class="meta-item"><span class="meta-label">السيرفر</span><span class="meta-val" id="m-guild">-</span></div>
          <div class="meta-item"><span class="meta-label">وضع Discovery</span><span class="meta-val" id="m-disc">-</span></div>
          <div class="meta-item"><span class="meta-label">النوع</span><span class="meta-val" id="m-mode">-</span></div>
          <div class="meta-item"><span class="meta-label">الستوك الحالي عند البدء</span><span class="meta-val" id="m-stock">-</span></div>
        </div>
      </section>

      <section class="stats-grid">
        <div class="stat-card">
          <div class="stat-num" id="s-req">0</div>
          <div class="stat-label">المطلوب — الكمية المطلوبة</div>
          <div class="bar-wrap"><div class="bar-fill" id="b-req" style="width:100%"></div></div>
        </div>
        <div class="stat-card">
          <div class="stat-num" id="s-joined">0</div>
          <div class="stat-label">اللي دخل — الأعضاء المضافين</div>
          <div class="bar-wrap"><div class="bar-fill" id="b-joined"></div></div>
        </div>
        <div class="stat-card">
          <div class="stat-num" id="s-rem">0</div>
          <div class="stat-label">الباقي — الأعضاء المتبقين</div>
          <div class="bar-wrap"><div class="bar-fill" id="b-rem"></div></div>
        </div>
      </section>

      <section class="panel">
        <div class="panel-header">
          <h2 class="panel-title">📜 سجل العمليات المباشر</h2>
          <span class="pill" id="refund-pill">مسترجع: 0</span>
        </div>
        <div class="log-list" id="log-list"></div>
        <div class="banner-done" id="done-banner" style="display:none;"></div>
      </section>
    `,
    extraScript: `
      <script>
        const INITIAL_JOB = ${initialJson};
        const orderId = ${JSON.stringify(job ? job.orderId : '')};

        function esc(s) {
          return String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
        }

        function renderJob(job) {
          if (!job) {
            document.getElementById('status-text').textContent = 'الطلب غير موجود';
            return;
          }
          const req = job.requested || 0;
          const joined = job.joined || 0;
          const failed = job.failed || 0;
          const rem = Math.max(0, req - joined - failed);
          const pctJoined = req > 0 ? Math.min(100, Math.round((joined / req) * 100)) : 0;
          const pctRem = req > 0 ? Math.min(100, Math.round((rem / req) * 100)) : 0;

          document.getElementById('m-order').textContent = job.orderId;
          document.getElementById('m-buyer').textContent = job.discordId;
          document.getElementById('m-guild').textContent = (job.guildName || 'Server') + ' (' + job.guildId + ')';
          document.getElementById('m-disc').textContent = job.discoveryLabel || (job.mode === 'fast' ? 'Discovery (Fast)' : 'Slow (90s)');
          document.getElementById('m-mode').textContent = job.mode === 'fast' ? 'fast' : 'slow';
          document.getElementById('m-stock').textContent = String(job.stockAtStart ?? 0);

          document.getElementById('s-req').textContent = String(req);
          document.getElementById('s-joined').textContent = String(joined);
          document.getElementById('s-rem').textContent = String(rem);
          document.getElementById('b-joined').style.width = pctJoined + '%';
          document.getElementById('b-rem').style.width = pctRem + '%';
          document.getElementById('refund-pill').textContent = 'مسترجع: ' + (job.refunded || 0) + ' كوين';

          const pill = document.getElementById('status-pill');
          const statusText = document.getElementById('status-text');
          pill.className = 'pill ' + (job.status === 'running' ? 'live' : job.status === 'completed' ? 'done' : 'warn');
          statusText.textContent = job.statusMessage || job.status;

          const logsEl = document.getElementById('log-list');
          const logs = Array.isArray(job.logs) ? [...job.logs].reverse() : [];
          logsEl.innerHTML = logs.length
            ? logs.map(l => '<div class="log-row ' + esc(l.type) + '"><span>' + esc(l.text) + '</span><span class="log-time">' + new Date(l.at).toLocaleTimeString('ar-EG') + '</span></div>').join('')
            : '<div class="log-row"><span>في انتظار بدء العمليات...</span></div>';

          const banner = document.getElementById('done-banner');
          if (job.status !== 'running') {
            banner.style.display = 'block';
            banner.textContent = (job.statusMessage || 'انتهت العملية') + ' — دخل: ' + joined + ' / ' + req + ' | مسترجع: ' + (job.refunded || 0) + ' كوين.';
          }
        }

        renderJob(INITIAL_JOB);

        if (orderId) {
          const es = new EventSource('/api/jobs/' + encodeURIComponent(orderId) + '/stream');
          es.onmessage = (ev) => {
            try {
              const msg = JSON.parse(ev.data);
              if (msg && msg.job) renderJob(msg.job);
            } catch (_) {}
          };
        }
      </script>
    `,
  });
}

function startOauthServer(client, sendLog) {
  if (!config.oauth.clientSecret) {
    console.warn('[OAUTH] OAUTH_CLIENT_SECRET not set; skipping callback server.');
    return null;
  }

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://127.0.0.1:${config.oauth.port}`);

    if (url.pathname === '/api/jobs/sync' && req.method === 'POST') {
      if (process.env.WEB_SYNC_SECRET) {
        const sig = req.headers['x-sync-secret'];
        if (sig !== process.env.WEB_SYNC_SECRET) {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ ok: false, error: 'Unauthorized' }));
        }
      }
      let raw = '';
      for await (const chunk of req) raw += chunk;
      try {
        const { job } = JSON.parse(raw || '{}');
        if (job && job.orderId) {
          const JoinJob = require('./models/JoinJob');
          await JoinJob.findOneAndUpdate(
            { orderId: job.orderId },
            { $set: job },
            { upsert: true }
          );
          const { subscribeJob } = require('./jobTracker');
          void subscribeJob;
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ ok: true }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ ok: false }));
      }
    }

    if (url.pathname === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ ok: true, service: config.brand.name }));
    }

    if (url.pathname === '/' || url.pathname === '/dashboard') {
      const [jobs, activeAuth] = await Promise.all([
        getRecentJobs(25),
        AuthAccount.countDocuments({ active: true }),
      ]);
      const runningJobs = jobs.filter((j) => j.status === 'running').length;
      const totalJoined = jobs.reduce((acc, j) => acc + (j.joined || 0), 0);
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(renderDashboardHtml(jobs, { activeAuth, runningJobs, totalJoined }));
    }

    if (url.pathname === '/auth') {
      const discordId = url.searchParams.get('uid') || '';
      const authUrl = await buildAuthUrl(discordId);
      res.writeHead(302, { Location: authUrl });
      return res.end();
    }

    if (url.pathname.startsWith('/order/')) {
      const orderId = decodeURIComponent(url.pathname.replace('/order/', '')).trim();
      const job = await getJobRecord(orderId);
      res.writeHead(job ? 200 : 404, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(renderOrderTrackerHtml(job));
    }

    if (url.pathname.startsWith('/api/jobs/') && url.pathname.endsWith('/stream')) {
      const orderId = decodeURIComponent(
        url.pathname.replace('/api/jobs/', '').replace('/stream', '')
      ).trim();
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      });
      const initialJob = await getJobRecord(orderId);
      res.write(`data: ${JSON.stringify({ type: 'snapshot', job: initialJob })}\n\n`);
      const unsubscribe = subscribeJob(orderId, res);
      req.on('close', unsubscribe);
      return;
    }

    if (url.pathname !== '/callback') {
      res.writeHead(404);
      return res.end('Not Found');
    }

    const code = url.searchParams.get('code');
    const state = url.searchParams.get('state');
    if (!code) {
      res.writeHead(400);
      return res.end('Missing code');
    }

    const stateEntry = await consumeState(state);
    if (!stateEntry) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Invalid or expired OAuth state (CSRF protection).');
    }

    try {
      const tokenData = await exchangeCodeForToken(code);
      const user = await fetchCurrentUser(tokenData.access_token);
      const encAccess = encryptText(tokenData.access_token);
      const encRefresh = tokenData.refresh_token ? encryptText(tokenData.refresh_token) : null;

      await AuthAccount.findOneAndUpdate(
        { discordId: user.id },
        {
          $set: {
            username: user.username || '',
            accessTokenEnc: encAccess.accessTokenEnc,
            refreshTokenEnc: encRefresh ? encRefresh.accessTokenEnc : '',
            iv: encAccess.iv,
            authTag: encAccess.authTag,
            expiresAt: new Date(Date.now() + (tokenData.expires_in || 604800) * 1000),
            failCount: 0,
            active: true,
          },
        },
        { upsert: true, new: true }
      );

      if (sendLog) {
        await sendLog(client, '🔗 ربط حساب Auth جديد (OAuth2)', [
          { name: 'المستخدم', value: `<@${user.id}> (\`${user.id}\`)`, inline: true },
        ]);
      }

      const html = renderBasePage({
        title: 'تم الربط بنجاح',
        subtitle: 'تأكيد ربط حساب OAuth2',
        bodyHtml: `
          <section class="panel" style="text-align:center;padding:42px 24px;">
            <div class="pill done" style="margin-bottom:14px;">✅ تم الربط بنجاح</div>
            <h2 style="margin:0 0 8px;">أهلاً ${escapeHtml(user.username || user.id)}</h2>
            <p style="color:var(--muted);margin:0 0 22px;">تم حفظ وتشفير حسابك في مخزون ${escapeHtml(config.brand.name)}. يمكنك إغلاق الصفحة أو متابعة الداشبورد.</p>
            <a class="btn btn-red" href="/dashboard">الذهاب إلى الداشبورد</a>
          </section>
        `,
      });
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(html);
    } catch (err) {
      console.error('[OAUTH_CALLBACK_ERR]', err);
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('فشل ربط الحساب.');
    }
  });

  server.listen(config.oauth.port, '0.0.0.0', () => {
    console.log(`[WEB/OAUTH] Listening on http://0.0.0.0:${config.oauth.port} (dashboard + /callback)`);
  });

  return server;
}

async function startStandaloneWebServer() {
  const { connectDb } = require('./db');
  config.validateConfig();
  await connectDb();
  return startOauthServer(null, null);
}

module.exports = { buildAuthUrl, buildOrderTrackerUrl, refreshAccessToken, startOauthServer, startStandaloneWebServer };
