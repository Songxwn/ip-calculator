(() => {
  'use strict';
  const IPC = window.IPC;
  const { t, $, esc, net } = IPC;
  const { req, trace, geo, locText, ispText, ccBadge, latClass, errText, iataName } = net;

  IPC.addI18n({
    zh: {
      aiTitle: 'AI 访问检测',
      aiDesc: '检测当前浏览器访问 ChatGPT、Claude / Anthropic、Gemini、Copilot、Perplexity、Grok 等 AI 服务时使用的出口 IP，判断代理或分流规则是否生效',
      gAiMain: '主要服务', gAiApi: 'API 接口', gAiMore: '更多服务',
      colService: '服务', colDomain: '域名', colAiExit: '出口 IP',
      aiVerdictWait: '正在检测 AI 服务出口…',
      aiVerdictSame: '检测到的 AI 服务使用同一出口 IP：{ip}',
      aiVerdictSplit: 'AI 服务使用了 {n} 个不同的出口 IP',
      aiVerdictNone: '未能读取 AI 服务的出口 IP',
      aiVsWebSame: '与网页出口一致',
      aiVsWebSome: '部分服务与网页出口一致',
      aiVsWebDiff: '与网页出口不同（网页 {ip}）',
      aiVsWebUnknown: '网页出口未知',
      aiCidr: 'Google 网段', aiInferred: '推断', aiUnreachable: '无法访问',
      aiNote: '原理：请求各服务域名下的 /cdn-cgi/trace，读取该域名看到的出口 IP。Google 不提供精确回显，改用 dns.google 的 EDNS Client Subnet 获取 /24 网段；若网段内已有其他 AI 服务的出口 IP，则作为「推断」值显示。结果受代理、分流、CDN 与 Anycast 影响，仅供参考。'
    },
    en: {
      aiTitle: 'AI Access Check',
      aiDesc: 'Shows which egress IP each AI service sees for this browser — ChatGPT, Claude / Anthropic, Gemini, Copilot, Perplexity, Grok and more — so you can verify proxy or split-tunnel rules',
      gAiMain: 'Main services', gAiApi: 'API endpoints', gAiMore: 'More services',
      colService: 'Service', colDomain: 'Domain', colAiExit: 'Egress IP',
      aiVerdictWait: 'Checking AI service egress…',
      aiVerdictSame: 'All detected AI services use the same egress IP: {ip}',
      aiVerdictSplit: 'AI services use {n} different egress IPs',
      aiVerdictNone: 'Could not read any AI service egress IP',
      aiVsWebSame: 'matches your web egress',
      aiVsWebSome: 'some services match your web egress',
      aiVsWebDiff: 'differs from your web egress ({ip})',
      aiVsWebUnknown: 'web egress unknown',
      aiCidr: 'Google range', aiInferred: 'inferred', aiUnreachable: 'unreachable',
      aiNote: 'How it works: requests /cdn-cgi/trace on each service domain and reads the egress IP that domain sees. Google does not expose an exact echo, so dns.google EDNS Client Subnet is used to obtain the /24 range; if another AI service already reports an IP inside that range, it is shown as an inferred value. Results are affected by proxies, split tunnels, CDNs and anycast, so treat them as a guide.'
    }
  });

  const tr = (host) => () => trace(host).then((r) => ({ ip: r.data.ip, colo: r.data.colo, ms: r.ms }));

  let googleP = null;
  function googleEgress() {
    if (googleP) return googleP;
    googleP = req('https://dns.google/resolve?name=o-o.myaddr.l.google.com&type=TXT', { ms: 9000 }).then((r) => {
      const answers = (r.data.Answer || []).map((a) => a.data);
      let cidr = null;
      for (const a of answers) {
        const m = /edns0-client-subnet\s+([0-9a-fA-F:.]+)\/(\d+)/.exec(a);
        if (m) { cidr = m[1] + '/' + m[2]; break; }
      }
      return { cidr, ms: r.ms };
    }).catch((e) => { googleP = null; throw e; });
    return googleP;
  }

  async function reach(host) {
    const t0 = performance.now();
    await fetch('https://' + host + '/generate_204', {
      mode: 'no-cors', cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(9000)
    });
    return Math.round(performance.now() - t0);
  }

  const google = (host) => async () => {
    const [eg, rc] = await Promise.allSettled([googleEgress(), reach(host)]);
    const out = { reachable: rc.status === 'fulfilled', ms: rc.status === 'fulfilled' ? rc.value : null, cidr: null };
    if (eg.status === 'fulfilled') out.cidr = eg.value.cidr;
    if (!out.cidr && !out.reachable) throw new Error('unreachable');
    return out;
  };

  const SITES = [
    { g: 'gAiMain', name: 'ChatGPT', host: 'chatgpt.com', run: tr('chatgpt.com') },
    { g: 'gAiMain', name: 'OpenAI', host: 'openai.com', run: tr('openai.com') },
    { g: 'gAiApi', name: 'OpenAI API', host: 'api.openai.com', run: tr('api.openai.com') },
    { g: 'gAiMain', name: 'Claude', host: 'claude.ai', run: tr('claude.ai') },
    { g: 'gAiMain', name: 'Anthropic', host: 'www.anthropic.com', run: tr('www.anthropic.com') },
    { g: 'gAiApi', name: 'Anthropic API', host: 'api.anthropic.com', run: tr('api.anthropic.com') },
    { g: 'gAiMain', name: 'Gemini', host: 'gemini.google.com', run: google('gemini.google.com') },
    { g: 'gAiMain', name: 'Google AI Studio', host: 'aistudio.google.com', run: google('aistudio.google.com') },
    { g: 'gAiMain', name: 'Microsoft Copilot', host: 'copilot.microsoft.com', run: tr('copilot.microsoft.com') },
    { g: 'gAiMain', name: 'Perplexity', host: 'www.perplexity.ai', run: tr('www.perplexity.ai') },
    { g: 'gAiMain', name: 'Grok', host: 'grok.com', run: tr('grok.com') },
    { g: 'gAiMain', name: 'xAI', host: 'x.ai', run: tr('x.ai') },
    { g: 'gAiMore', name: 'Mistral', host: 'chat.mistral.ai', run: tr('chat.mistral.ai') },
    { g: 'gAiMore', name: 'Poe', host: 'poe.com', run: tr('poe.com') },
    { g: 'gAiMore', name: 'OpenRouter', host: 'openrouter.ai', run: tr('openrouter.ai') },
    { g: 'gAiMore', name: 'Together AI', host: 'together.ai', run: tr('together.ai') },
    { g: 'gAiMore', name: 'Character.AI', host: 'character.ai', run: tr('character.ai') },
    { g: 'gAiMore', name: 'Midjourney', host: 'www.midjourney.com', run: tr('www.midjourney.com') }
  ];

  let el, runId = 0, finalized = false;
  const res = {}, geos = {}, geoTried = new Set();
  let baseline = null;

  const uniq = (a) => a.filter((v, i, x) => v && x.indexOf(v) === i);
  function inCidr(ip, cidr) {
    const [net, p] = cidr.split('/');
    const a = IPC.parseAddr(ip), n = IPC.parseAddr(net);
    return !!(a && n && a.v === n.v && IPC.inNet(a.n, n.n, Number(p), a.v));
  }

  function loadGeo(ip) {
    if (!ip || geoTried.has(ip)) return;
    geoTried.add(ip);
    geo(ip).then((g) => { if (g) { geos[ip] = g; schedule(); } });
  }

  const exactIps = () => {
    const ips = [];
    SITES.forEach((s) => { const r = res[s.host]; if (r && r.ip && ips.indexOf(r.ip) < 0) ips.push(r.ip); });
    return ips;
  };

  function finalize() {
    if (finalized || !SITES.every((s) => res[s.host])) return;
    finalized = true;
    const ips = exactIps();
    // Prefer the most frequently seen IP inside Google's /24 range.
    const counts = {};
    ips.forEach((ip) => { counts[ip] = (counts[ip] || 0) + 1; });
    SITES.forEach((s) => {
      const r = res[s.host];
      if (r && r.cidr && !r.ip) {
        const cand = ips.filter((ip) => inCidr(ip, r.cidr)).sort((a, b) => counts[b] - counts[a])[0];
        if (cand) { r.ip = cand; r.inferred = true; loadGeo(cand); }
      }
    });
    schedule();
  }

  function render() {
    const ips = exactIps();
    const done = SITES.every((s) => res[s.host]);
    let cls = '', msg, sub = '';
    if (!done && !ips.length) msg = t('aiVerdictWait');
    else if (!ips.length) { cls = 'bad'; msg = t('aiVerdictNone'); }
    else if (ips.length > 1) { cls = 'warn'; msg = t('aiVerdictSplit', { n: ips.length }); }
    else { cls = 'good'; msg = t('aiVerdictSame', { ip: `<span class="ipv mono">${esc(ips[0])}</span>` }); }
    if (ips.length) {
      if (!baseline) sub = t('aiVsWebUnknown');
      else {
        const same = ips.filter((ip) => ip === baseline).length;
        sub = same === ips.length ? t('aiVsWebSame') : same ? t('aiVsWebSome') : t('aiVsWebDiff', { ip: esc(baseline) });
      }
    }
    el.verdict.className = 'verdict ' + cls;
    el.verdict.innerHTML = `<b>${msg}</b>${sub ? ` <span class="muted">· ${sub}</span>` : ''}` +
      (!done && ips.length ? ` <span class="muted">· ${t('loading')}</span>` : '') +
      (ips.length > 1 ? `<div class="exit-list">${ips.map((ip, i) => {
        const g = geos[ip];
        return `<span class="exit-chip c${i % 6}"><b>${t('exitN', { n: i + 1 })}</b><span class="ipv mono">${esc(ip)}</span>${g ? ccBadge(g.cc) + esc(locText(g)) : ''}</span>`;
      }).join('')}</div>` : '');

    const groups = [];
    SITES.forEach((s) => { if (groups.indexOf(s.g) < 0) groups.push(s.g); });
    el.list.innerHTML = groups.map((g) => {
      const rows = SITES.filter((s) => s.g === g).map((s) => {
        const r = res[s.host];
        let ipCell, locCell = '', node = '', lat = '';
        if (!r) ipCell = '<span class="skel" style="width:8rem"></span>';
        else if (r.error) ipCell = `<span class="err">${esc(errText(r.error))}</span>`;
        else {
          if (r.ip) {
            ipCell = `<a class="ipv mono" href="#/query?ip=${encodeURIComponent(r.ip)}">${esc(r.ip)}</a>` + (r.inferred ? ` <span class="tag">${t('aiInferred')}</span>` : '');
            const g2 = geos[r.ip];
            if (g2) locCell = `${ccBadge(g2.cc)}${esc([locText(g2), ispText(g2)].filter(Boolean).join(' · '))}`;
            else locCell = '<span class="skel" style="width:9rem"></span>';
          } else if (r.cidr) {
            ipCell = `<span class="mono">${esc(r.cidr)}</span> <span class="tag">${t('aiCidr')}</span>`;
          } else {
            ipCell = `<span class="muted">${t('notDetected')}</span>`;
          }
          if (r.reachable === false) ipCell += ` <span class="tag warn">${t('aiUnreachable')}</span>`;
          if (r.colo) node = `<span class="tag" title="${esc(iataName(r.colo))}">${esc(r.colo)}</span><small class="muted">${esc(iataName(r.colo))}</small>`;
          else if (r.cidr) node = '<span class="tag">Google</span>';
          if (r.ms != null) lat = `<span class="lat ${latClass(r.ms)}">${r.ms} ms</span>`;
        }
        return `<tr><td><b class="site">${esc(s.name)}</b><small class="muted host">${esc(s.host)}</small></td><td>${ipCell}</td><td class="loc">${locCell}</td><td>${node}</td><td>${lat}</td></tr>`;
      }).join('');
      return `<div class="card group-card"><div class="section-title">${t(g)}</div><div class="table-wrap plain"><table>
        <thead><tr><th>${t('colService')}</th><th>${t('colAiExit')}</th><th>${t('colLoc')}</th><th>${t('colNode')}</th><th>${t('colLatency')}</th></tr></thead>
        <tbody>${rows}</tbody></table></div></div>`;
    }).join('');
  }

  let raf = 0;
  const schedule = () => { if (!raf) raf = setTimeout(() => { raf = 0; render(); }, 30); };

  function run() {
    const id = ++runId;
    SITES.forEach((s) => { delete res[s.host]; });
    googleP = null;
    baseline = null;
    finalized = false;
    geoTried.clear();
    render();
    net.req('https://api64.ipify.org?format=json', { ms: 6000 }).then((r) => {
      if (id !== runId) return;
      baseline = r.data.ip;
      schedule();
    }, () => { });
    SITES.forEach((s) => {
      s.run().then((r) => {
        if (id !== runId) return;
        if (r && (r.ip || r.cidr || r.reachable)) {
          res[s.host] = r;
          if (r.ip) loadGeo(r.ip);
        } else res[s.host] = { error: t('notDetected') };
        finalize();
        schedule();
      }, (e) => {
        if (id !== runId) return;
        res[s.host] = { error: e };
        finalize();
        schedule();
      });
    });
  }

  IPC.register('ai', {
    init() {
      el = { verdict: $('#aiVerdict'), list: $('#aiList') };
      $('#aiRefresh').addEventListener('click', run);
      run();
    },
    lang: render
  });
})();