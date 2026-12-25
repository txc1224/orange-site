/* Orange 官网交互脚本：零依赖，复用现有 Supabase latest.json 与 orange-latest */
(() => {
  'use strict';

  const SUPABASE_BASE = 'https://qsragxvsrsuctqfkarfg.supabase.co';
  const LATEST_JSON_URL = `${SUPABASE_BASE}/storage/v1/object/public/orange-downloads/latest.json`;
  const CHANGELOG_JSON_URL = `${SUPABASE_BASE}/storage/v1/object/public/orange-downloads/changelog.json`;
  const DOWNLOAD_ENTRY_URL = `${SUPABASE_BASE}/functions/v1/orange-latest`;
  const FALLBACK_VERSION = '1.31.1';
  const MONTHLY_BUDGET = 4000;
  const VISIBLE_RELEASES = 3;

  const state = {
    theme: 'day',
    masked: false,
    heroBaseTotal: 2684.50,
    heroExtraTotal: 0,
    heroTxCount: 42,
    activeDraft: 0,
    torn: false,
    activeChat: 0,
    activeShelf: 'watching',
    animeEp: 8,
    animeTotal: 12,
    activeTpl: 'clean',
    mascotTapCount: 0,
    olderExpanded: false,
    olderCount: 4,
  };

  const DRAFTS = [
    {
      serial: 'DRAFT · #043',
      time: '今天 14:20',
      title: '拿铁咖啡',
      amount: 18.00,
      meta: '餐饮 · 微信',
      icon: 'assets/plush-food.webp',
    },
    {
      serial: 'DRAFT · #044',
      time: '昨晚 19:40',
      title: '沙丘 2 电影票',
      amount: 68.00,
      meta: '娱乐 · 支付宝',
      icon: 'assets/plush-life.webp',
    },
    {
      serial: 'DRAFT · #045',
      time: '今天 12:15',
      title: '午饭拉面',
      amount: 34.00,
      meta: '餐饮 · 支付宝',
      icon: 'assets/plush-food.webp',
    },
  ];

  const CHATS = [
    {
      q: '这个月吃饭花了多少？',
      aNormal: '12 月餐饮一共记了 <strong>19 笔</strong>，合计 <strong class="tnum">¥ 842.00</strong>，占餐饮预算（¥ 1,200）的 70%，还没到八成提醒线。',
      aMasked: '小眼睛已开启，涉及账本金额的回答已为你自动遮罩：12 月餐饮共 <strong>19 笔</strong>，合计 <strong class="tnum">¥ ∗∗∗∗</strong>。',
      badge: '在本机直接算好 · 不上传账单明细',
    },
    {
      q: '翻翻去年今日写了啥',
      aNormal: '去年 12 月 22 日你写了一篇<strong>《冬至吃饺子》</strong>：记录了晚上煮了一锅玉米猪肉饺，并关联了电影《真爱至上》（★★★★★）。',
      aMasked: '去年 12 月 22 日你写了一篇<strong>《冬至吃饺子》</strong>：记录了晚上煮了一锅玉米猪肉饺，并关联了电影《真爱至上》（★★★★★）。',
      badge: '翻翻以前写的手帐 · 顺带找回那天的电影',
    },
    {
      q: '从稍后再看挑一条',
      aNormal: '你「稍后再看」里有 6 条，推荐先看这篇 8 分钟长文：<strong>《把日常留在自己手里》</strong>（来源：少数派），点一下就能切进清爽阅读模式。',
      aMasked: '你「稍后再看」里有 6 条，推荐先看这篇 8 分钟长文：<strong>《把日常留在自己手里》</strong>（来源：少数派），点一下就能切进清爽阅读模式。',
      badge: '翻看订阅「稍后再看」· 手机平板同步',
    },
  ];

  const MASCOT_LINES = [
    '嗨，我是橙子。点我一下试试果冻弹跳 🍊',
    '咕啾！说一句话就能帮你打出一张待确认票根～',
    '数据先留在本地，不登录也能把每天记踏实。',
    '右上角点「小眼睛」，全页金额一键打码防社死！',
  ];

  const $ = (id) => document.getElementById(id);

  // ── Toast ──
  let toastTimer = null;
  function showToast(msg) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-visible'), 2400);
  }

  // ── 金额格式化（严格联动全局小眼睛） ──
  function formatMoney(num, signed = false) {
    if (state.masked) return '¥ ∗∗∗∗';
    const abs = Math.abs(num).toLocaleString('zh-CN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    if (signed) return `${num < 0 ? '−' : '+'}¥ ${abs}`;
    return `¥ ${abs}`;
  }

  function refreshAllAmounts() {
    const total = state.heroBaseTotal + state.heroExtraTotal;
    const pct = Math.min(100, Math.round((total / MONTHLY_BUDGET) * 100));
    const avg = total / 22;

    $('heroMonthTotal').textContent = formatMoney(total, false);
    $('heroDailyAvg').textContent = formatMoney(avg, false);
    $('heroTxCount').textContent = `已记 ${state.heroTxCount} 笔`;
    $('heroBudgetPct').textContent = state.masked ? '预算已隐藏' : `已用 ${pct}%`;
    $('heroBudgetBar').style.width = state.masked ? '24%' : `${pct}%`;

    const d = DRAFTS[state.activeDraft];
    $('draftAmount').textContent = formatMoney(-d.amount, true);

    document.querySelectorAll('[data-amount]').forEach((el) => {
      if (el.id === 'heroMonthTotal' || el.id === 'heroDailyAvg' || el.id === 'draftAmount') return;
      const val = parseFloat(el.getAttribute('data-amount') || '0');
      el.textContent = formatMoney(val, val < 0);
    });

    renderChat();
    if (state.activeShelf === 'timeline') renderMedia();
  }

  // ── 主题切换（默认日场奶油毡） ──
  function applyTheme(theme) {
    state.theme = theme === 'night' ? 'night' : 'day';
    document.documentElement.setAttribute('data-theme', state.theme);
    const meta = $('metaThemeColor');
    if (meta) meta.setAttribute('content', state.theme === 'night' ? '#120E0C' : '#F5EFE6');

    const btn = $('btnThemeToggle');
    const label = $('themeLabel');
    const icon = $('themeIcon');
    const isNight = state.theme === 'night';
    btn.setAttribute('aria-pressed', String(isNight));
    label.textContent = isNight ? '切日场' : '切夜场';
    icon.innerHTML = isNight
      ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>'
      : '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>';

    try {
      localStorage.setItem('orange-site-theme', state.theme);
    } catch (_) { /* ignore */ }
  }

  // ── 全局小眼睛切换 ──
  function applyMask(masked) {
    state.masked = Boolean(masked);
    $('btnMaskToggle').setAttribute('aria-pressed', String(state.masked));
    $('maskLabel').textContent = state.masked ? '已打码' : '小眼睛';
    $('btnHeroEye').setAttribute('aria-pressed', String(state.masked));
    $('heroEyeText').textContent = state.masked ? '显示金额' : '隐藏金额';
    refreshAllAmounts();
  }

  // ── 演示 1：待确认票根与撕票动效 ──
  function renderDraft() {
    const d = DRAFTS[state.activeDraft];
    const ticket = $('draftTicket');
    ticket.classList.remove('is-torn', 'is-stamped');
    state.torn = false;

    $('draftSerial').textContent = d.serial;
    $('draftTime').textContent = d.time;
    $('draftTitle').textContent = d.title;
    $('draftMeta').textContent = d.meta;
    $('draftIcon').src = d.icon;
    $('draftAmount').textContent = formatMoney(-d.amount, true);

    document.querySelectorAll('[data-draft]').forEach((btn) => {
      const active = Number(btn.getAttribute('data-draft')) === state.activeDraft;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  function tearTicket() {
    if (state.torn) return;
    state.torn = true;
    const d = DRAFTS[state.activeDraft];
    const ticket = $('draftTicket');
    ticket.classList.add('is-torn');
    setTimeout(() => ticket.classList.add('is-stamped'), 140);

    state.heroExtraTotal += d.amount;
    state.heroTxCount += 1;
    refreshAllAmounts();
    showToast(`已撕票入账：${d.title}`);
  }

  // ── 演示 2：橙子助手对话 ──
  function renderChat() {
    const c = CHATS[state.activeChat];
    $('chatQuestion').textContent = c.q;
    $('chatAnswer').innerHTML = state.masked ? c.aMasked : c.aNormal;
    $('chatBadge').textContent = c.badge;

    document.querySelectorAll('[data-chat]').forEach((btn) => {
      const active = Number(btn.getAttribute('data-chat')) === state.activeChat;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  // ── 演示 3：影视 / 动漫墙与时间线 ──
  function renderMedia() {
    const container = $('mediaDemo');
    document.querySelectorAll('[data-shelf]').forEach((btn) => {
      const active = btn.getAttribute('data-shelf') === state.activeShelf;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    if (state.activeShelf === 'watching') {
      const pct = Math.round((state.animeEp / state.animeTotal) * 100);
      const isDone = state.animeEp >= state.animeTotal;
      container.innerHTML = `
        <div class="media-row">
          <div class="media-left">
            <div class="poster-swatch poster-sage">番剧</div>
            <div>
              <p class="media-name">葬送的芙莉莲 · 第二季</p>
              <p class="media-meta tnum">每周追番日历 · 周五更新 · 第 ${state.animeEp}/${state.animeTotal} 集</p>
            </div>
          </div>
          <button class="ep-btn tnum" id="btnNextEp" type="button">
            ${isDone ? '重看第 1 集' : '追到第 ' + (state.animeEp + 1) + ' 集'}
          </button>
        </div>
        <div class="ep-progress"><div class="ep-progress-bar" style="width:${pct}%"></div></div>
      `;
      $('btnNextEp').addEventListener('click', () => {
        state.animeEp = state.animeEp >= state.animeTotal ? 1 : state.animeEp + 1;
        renderMedia();
        if (state.animeEp === state.animeTotal) {
          showToast('全集看完啦，已自动汇入生活时间线！');
        }
      });
      return;
    }

    if (state.activeShelf === 'done') {
      container.innerHTML = `
        <div class="media-row">
          <div class="media-left">
            <div class="poster-swatch poster-butter">电影</div>
            <div>
              <p class="media-name">沙丘 2 · Dune: Part Two</p>
              <p class="media-meta">★★★★★ · 2026·12·21 盖章看过 · 已关联手帐</p>
            </div>
          </div>
          <span class="timeline-pill">已看过</span>
        </div>
        <p class="media-meta" style="margin:0;">“大银幕音效太震撼，散场喝了杯热拿铁。”</p>
      `;
      return;
    }

    container.innerHTML = `
      <div class="media-row">
        <span class="timeline-pill">休 · 元旦倒计时 10 天</span>
        <span class="media-meta">杭州 · 晴 12°C</span>
      </div>
      <div class="media-row">
        <span class="media-meta">🎬 看过《沙丘 2》 · 📓 手帐 1 篇</span>
        <strong class="tnum" style="font-size:13px;">${formatMoney(-86.00, true)}</strong>
      </div>
    `;
  }

  // ── 演示 4：手帐模板 ──
  function applyJournalTpl(tpl) {
    state.activeTpl = tpl;
    const card = $('journalDemo');
    card.classList.remove('tpl-tape', 'tpl-dots');
    if (tpl === 'tape') card.classList.add('tpl-tape');
    if (tpl === 'dots') card.classList.add('tpl-dots');

    document.querySelectorAll('[data-tpl]').forEach((btn) => {
      const active = btn.getAttribute('data-tpl') === tpl;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  // ── Supabase latest.json 实时版本联动 ──
  async function syncLatestVersion() {
    const dot = $('liveDot');
    const verText = $('versionText');
    const btnVer = $('downloadBtnVer');
    const footerVer = $('footerVersion');

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const res = await fetch(`${LATEST_JSON_URL}?t=${Date.now()}`, {
        cache: 'no-store',
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const raw = typeof data.version === 'string' ? data.version.trim() : '';
      if (!/^[0-9]+\.[0-9]+\.[0-9]+$/.test(raw)) throw new Error('invalid version');

      const label = `v${raw}`;
      verText.textContent = `最新版 ${label}`;
      btnVer.textContent = label;
      footerVer.textContent = label;
      dot.classList.remove('loading');
    } catch (_) {
      // 网络受限或离线时平滑回退到内置版本
      const fallback = `v${FALLBACK_VERSION}`;
      verText.textContent = `最新版 ${fallback}`;
      btnVer.textContent = fallback;
      footerVer.textContent = fallback;
      dot.classList.remove('loading');
    }
  }

  // ── Supabase changelog.json 实时更新日志联动 ──
  function updateOlderToggleLabel() {
    const btn = $('btnToggleOlder');
    if (!btn) return;
    if (state.olderCount <= 0) {
      btn.style.display = 'none';
      return;
    }
    btn.style.display = '';
    btn.textContent = state.olderExpanded
      ? '收起更早版本'
      : `展开更早版本（其余 ${state.olderCount} 个版本）`;
  }

  function renderChangelog(releases) {
    const list = $('changelogList');
    if (!list) return;
    const frag = document.createDocumentFragment();
    let olderCount = 0;

    releases.forEach((rel, idx) => {
      const version = typeof rel.version === 'string' ? rel.version.trim() : '';
      const title = typeof rel.title === 'string' ? rel.title.trim() : '';
      const changes = Array.isArray(rel.changes)
        ? rel.changes.filter((c) => typeof c === 'string' && c.trim().length > 0)
        : [];
      if (!version || !title || changes.length === 0) return;

      const article = document.createElement('article');
      article.className = 'release-item';
      if (idx >= VISIBLE_RELEASES) {
        olderCount += 1;
        article.setAttribute('data-older', 'true');
        if (!state.olderExpanded) article.classList.add('is-hidden');
      }

      const head = document.createElement('div');
      head.className = 'release-head';

      const verSpan = document.createElement('span');
      verSpan.className = 'release-ver tnum';
      verSpan.textContent = `v${version}`;

      const h4 = document.createElement('h4');
      h4.className = 'release-title';
      h4.textContent = title;

      head.appendChild(verSpan);
      head.appendChild(h4);

      const ul = document.createElement('ul');
      ul.className = 'release-ul';
      changes.forEach((line) => {
        const li = document.createElement('li');
        li.textContent = line;
        ul.appendChild(li);
      });

      article.appendChild(head);
      article.appendChild(ul);
      frag.appendChild(article);
    });

    if (!frag.childNodes.length) return;
    list.textContent = '';
    list.appendChild(frag);
    state.olderCount = olderCount;
    updateOlderToggleLabel();
  }

  async function syncChangelog() {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(`${CHANGELOG_JSON_URL}?t=${Date.now()}`, {
        cache: 'no-store',
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!data || !Array.isArray(data.releases) || data.releases.length === 0) {
        throw new Error('invalid changelog');
      }
      renderChangelog(data.releases);
    } catch (_) {
      // 网络受限或离线时保留静态 HTML 内嵌更新日志
    }
  }

  // ── 微信内置浏览器检测 & 复制链接 ──
  function isWeChatBrowser() {
    return /MicroMessenger/i.test(navigator.userAgent || '');
  }

  async function copyDownloadLink() {
    try {
      await navigator.clipboard.writeText(DOWNLOAD_ENTRY_URL);
      showToast('已复制固定下载链接');
    } catch (_) {
      const input = document.createElement('input');
      input.value = DOWNLOAD_ENTRY_URL;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      showToast('已复制固定下载链接');
    }
  }

  function toggleModal(id, open) {
    const el = $(id);
    if (!el) return;
    el.classList.toggle('is-open', open);
  }

  // ── 绑定事件 ──
  function init() {
    // 读取上次主题选择（默认日场）
    try {
      const saved = localStorage.getItem('orange-site-theme');
      applyTheme(saved === 'night' ? 'night' : 'day');
    } catch (_) {
      applyTheme('day');
    }

    $('btnThemeToggle').addEventListener('click', () => {
      applyTheme(state.theme === 'day' ? 'night' : 'day');
    });

    $('btnMaskToggle').addEventListener('click', () => {
      applyMask(!state.masked);
      showToast(state.masked ? '小眼睛已开启：全页金额已打码' : '已恢复显示金额');
    });

    $('btnHeroEye').addEventListener('click', () => {
      applyMask(!state.masked);
    });

    // 毛绒橙子果冻弹跳
    $('btnMascot').addEventListener('click', () => {
      const btn = $('btnMascot');
      btn.classList.remove('is-bouncing');
      void btn.offsetWidth;
      btn.classList.add('is-bouncing');
      state.mascotTapCount = (state.mascotTapCount + 1) % MASCOT_LINES.length;
      $('mascotSpeech').textContent = MASCOT_LINES[state.mascotTapCount];
    });

    // 撕票入账演示
    document.querySelectorAll('[data-draft]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeDraft = Number(btn.getAttribute('data-draft'));
        renderDraft();
      });
    });
    $('btnTearTicket').addEventListener('click', tearTicket);
    $('btnResetDraft').addEventListener('click', renderDraft);

    // 橙子对话演示
    document.querySelectorAll('[data-chat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeChat = Number(btn.getAttribute('data-chat'));
        renderChat();
      });
    });

    // 影视/动漫墙演示
    document.querySelectorAll('[data-shelf]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeShelf = btn.getAttribute('data-shelf');
        renderMedia();
      });
    });

    // 手帐模板演示
    document.querySelectorAll('[data-tpl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        applyJournalTpl(btn.getAttribute('data-tpl'));
      });
    });

    // 展开更早更新日志
    $('btnToggleOlder').addEventListener('click', () => {
      state.olderExpanded = !state.olderExpanded;
      document.querySelectorAll('[data-older="true"]').forEach((el) => {
        el.classList.toggle('is-hidden', !state.olderExpanded);
      });
      updateOlderToggleLabel();
    });

    // 下载按钮微信拦截引导
    $('btnDownloadApk').addEventListener('click', (e) => {
      if (isWeChatBrowser()) {
        e.preventDefault();
        toggleModal('wechatModal', true);
      }
    });

    // 二维码与微信弹层
    $('btnOpenQr').addEventListener('click', () => toggleModal('qrModal', true));
    $('btnCloseQr').addEventListener('click', () => toggleModal('qrModal', false));
    $('btnWechatPreview').addEventListener('click', () => toggleModal('wechatModal', true));
    $('btnCloseWechat').addEventListener('click', () => toggleModal('wechatModal', false));
    $('btnCopyLink').addEventListener('click', copyDownloadLink);
    $('btnModalCopy').addEventListener('click', copyDownloadLink);
    $('btnWechatCopy').addEventListener('click', copyDownloadLink);

    ['qrModal', 'wechatModal'].forEach((id) => {
      $(id).addEventListener('click', (e) => {
        if (e.target === $(id)) toggleModal(id, false);
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        toggleModal('qrModal', false);
        toggleModal('wechatModal', false);
      }
    });

    // 导航点到「更新日志」时自动展开
    document.querySelectorAll('a[href="#changelog"]').forEach((a) => {
      a.addEventListener('click', () => {
        const el = $('changelog');
        if (el) el.open = true;
      });
    });

    // 初始渲染
    renderDraft();
    renderChat();
    renderMedia();
    applyJournalTpl('clean');
    refreshAllAmounts();
    updateOlderToggleLabel();
    syncLatestVersion();
    syncChangelog();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
