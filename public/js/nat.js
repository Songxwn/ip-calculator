(() => {
  'use strict';
  const IPC = window.IPC;
  const { t, $, esc, net, parseAddr, typeOf } = IPC;
  const { geo, locText, ispText, ccBadge, latClass } = net;

  IPC.addI18n({
    zh: {
      natTitle: 'NAT 类型检测',
      natDesc: '通过多个 STUN 服务器比较 UDP 映射端口，判断公网直连、锥形 NAT 或对称 NAT。浏览器只能近似判断，无法区分完全锥形与限制锥形。',
      natChecking: '检测中…',
      natBadgeOpen: 'Open', natBadgeCone: 'Cone', natBadgeSym: 'Symmetric', natBadgeBlocked: 'Blocked', natBadgeUnknown: 'Unknown', natBadgeMulti: 'Multi',
      natPublic: '公网直连（无 NAT）',
      natPublicDesc: '本机似乎直接持有公网地址，STUN 映射地址与本地候选一致，通常对应 NAT Type 1 / Open。',
      natEim: '锥形 NAT（端点无关映射）',
      natEimDesc: '同一个 ICE 会话访问不同 STUN 服务器时映射端口保持一致，通常对应 Full Cone / Restricted Cone / Port-Restricted Cone，接近 NAT Type 2 / Moderate。浏览器无法测试过滤行为，因此不能进一步区分是哪一种锥形 NAT。',
      natSym: '对称 NAT（地址相关映射）',
      natSymDesc: '同一个 ICE 会话访问不同 STUN 服务器时映射端口发生变化，通常对应 Symmetric NAT，接近 NAT Type 3 / Strict。P2P 直连成功率较低，联机游戏或视频通话可能需要 TURN / 中继。',
      natMulti: '检测到多个映射出口',
      natMultiDesc: '同一个 ICE 会话得到了多个公网映射 IP，可能使用了多线、负载均衡或多个出口；映射行为仅供参考。',
      natBlocked: '未获取到映射地址',
      natBlockedDesc: 'STUN 服务器没有响应，UDP 可能被阻断，或浏览器禁用了 WebRTC。',
      natUnknown: '无法判断',
      natUnknownDesc: '可用 STUN 结果不足，至少需要两个不同服务器的映射地址。请确认 UDP 可用后重试。',
      natUnsupported: '当前浏览器不支持或禁用了 WebRTC',
      natMapped: '映射出口', natMappedPort: '映射端口', natMapping: '映射行为', natLocalPort: '本地候选端口', natWeb: '网页出口',
      natServers: 'STUN 探测明细', natNoResp: '无响应',
      natEimLabel: '端点无关（EIM）', natSymLabel: '地址相关（ADM / APDM）', natNoNatLabel: '端口未改写', natUnknownLabel: '数据不足',
      natPortStable: '端口一致', natPortChanged: '端口变化',
      natHidden: '浏览器隐藏',
      natSplit: 'UDP 映射出口 {udp} 与网页出口 {web} 不同：UDP 与网页流量可能走了不同线路（分流 / VPN / 代理）。',
      natPrinciple: '原理：在同一个 ICE 会话中同时请求多个 STUN 服务器，比较它们看到的映射端口——这样本地源端口相同，端口变化才能说明是对称 NAT。明细中的映射 IP 来自独立的单服务器探测，只用于确认可达性与延迟。结果会受 VPN、代理、双栈、多 WAN 与运营商 CGNAT 影响；浏览器无法实现 RFC 5780 的过滤行为测试，所以类型只是近似值。STUN 请求会向这些服务器暴露你的公网 IP。'
    },
    en: {
      natTitle: 'NAT Type Test',
      natDesc: 'Compares UDP mappings from multiple STUN servers in one ICE session to estimate whether you are directly public, behind a cone NAT or a symmetric NAT. Browsers can only approximate this and cannot distinguish full from restricted cone.',
      natChecking: 'Testing…',
      natBadgeOpen: 'Open', natBadgeCone: 'Cone', natBadgeSym: 'Symmetric', natBadgeBlocked: 'Blocked', natBadgeUnknown: 'Unknown', natBadgeMulti: 'Multi',
      natPublic: 'Direct public address (no NAT)',
      natPublicDesc: 'This device appears to hold a public address directly: the STUN mapping matches the local candidate. Usually NAT Type 1 / Open.',
      natEim: 'Cone NAT (endpoint-independent mapping)',
      natEimDesc: 'Within one ICE session, different STUN servers see the same mapped port. This usually means Full Cone, Restricted Cone or Port-Restricted Cone — close to NAT Type 2 / Moderate. Browsers cannot test filtering behaviour, so the exact cone type cannot be determined.',
      natSym: 'Symmetric NAT (address-dependent mapping)',
      natSymDesc: 'Within one ICE session, the mapped port changes for different STUN servers. This usually means Symmetric NAT — close to NAT Type 3 / Strict. Direct P2P is less likely to work; online games and calls may need TURN or another relay.',
      natMulti: 'Multiple mapped egresses detected',
      natMultiDesc: 'One ICE session produced several public mapping IPs, possibly due to multi-WAN, load balancing or several egresses. Mapping behaviour is shown for reference only.',
      natBlocked: 'No mapped address',
      natBlockedDesc: 'No STUN server responded: UDP may be blocked, or WebRTC is disabled.',
      natUnknown: 'Cannot determine',
      natUnknownDesc: 'Not enough STUN results. At least two different servers must return a mapped address. Check that UDP works and try again.',
      natUnsupported: 'WebRTC is unsupported or disabled in this browser',
      natMapped: 'Mapped egress', natMappedPort: 'Mapped port', natMapping: 'Mapping', natLocalPort: 'Local candidate port', natWeb: 'Web egress',
      natServers: 'STUN details', natNoResp: 'No response',
      natEimLabel: 'Endpoint independent (EIM)', natSymLabel: 'Address dependent (ADM / APDM)', natNoNatLabel: 'Port preserved', natUnknownLabel: 'Not enough data',
      natPortStable: 'stable port', natPortChanged: 'port changes',
      natHidden: 'Hidden by browser',
      natSplit: 'The UDP mapped egress {udp} differs from the web egress {web}: UDP and web traffic may take different paths (split tunnel / VPN / proxy).',
      natPrinciple: 'How it works: one ICE session queries several STUN servers, so the local source port is the same and a changed mapped port indicates symmetric NAT. Mapped IPs in the table come from separate single-server probes and are only used for reachability and latency. VPNs, proxies, dual stack, multi-WAN and carrier-grade NAT affect the result. Browsers cannot perform the RFC 5780 filtering tests, so the type is an estimate. STUN requests expose your public IP to those servers.'
    }
  });

  const SERVERS = [
    'stun:stun.cloudflare.com:3478',
    'stun:stun.l.google.com:19302',
    'stun:global.stun.twilio.com:3478',
    'stun:stun.nextcloud.com:443',
    'stun:stun.miwifi.com:3478',
    'stun:stun.qq.com:3478',
    'stun:stun.chat.bilibili.com:3478'
  ];

  let el, runId = 0, pending = 0;
  const res = {}, geos = {}, geoTried = new Set();
  let combined = null, web = null;

  const uniq = (arr) => arr.filter((v, i, a) => v != null && a.indexOf(v) === i);
  const isPublic = (ip) => {
    const a = parseAddr(ip);
    return !!(a && typeOf(a.n, a.v).isPublic);
  };

  function parseCandidate(c) {
    const tk = String(c.candidate || '').split(' ');
    const type = c.type || tk[7];
    const ip = c.address || tk[4];
    const port = c.port || Number(tk[5]);
    let localIp = c.relatedAddress || null;
    let localPort = c.relatedPort || null;
    if ((!localIp || !localPort) && tk.length > 8) {
      const ri = tk.lastIndexOf('raddr');
      const pi = tk.lastIndexOf('rport');
      if (ri >= 0) localIp = localIp || tk[ri + 1];
      if (pi >= 0) localPort = localPort || Number(tk[pi + 1]);
    }
    return { type, ip, port: Number(port), localIp, localPort: Number(localPort) || null };
  }

  function gather(servers, ms) {
    return new Promise((resolve) => {
      const out = { srflx: [], host: [], ms: null };
      let pc, finished = false;
      try {
        pc = new RTCPeerConnection({ iceServers: servers.map((urls) => ({ urls })) });
      } catch (e) { resolve(out); return; }
      const t0 = performance.now();
      const done = () => {
        if (finished) return;
        finished = true;
        clearTimeout(tm);
        try { pc.close(); } catch (e) { }
        resolve(out);
      };
      const tm = setTimeout(done, ms);
      pc.onicecandidate = (e) => {
        if (!e.candidate) { done(); return; }
        const c = parseCandidate(e.candidate);
        if (!c.ip || !c.port) return;
        if (c.type === 'srflx') {
          if (out.ms == null) out.ms = Math.round(performance.now() - t0);
          if (!out.srflx.some((x) => x.ip === c.ip && x.port === c.port)) out.srflx.push(c);
        } else if (c.type === 'host') {
          if (!out.host.some((x) => x.ip === c.ip && x.port === c.port)) out.host.push(c);
        }
      };
      pc.createDataChannel('nat-type');
      pc.createOffer().then((o) => pc.setLocalDescription(o)).catch(done);
    });
  }

  function analyze() {
    const respondents = SERVERS.filter((s) => res[s] && res[s].srflx.length).length;
    const all = combined ? combined.srflx : [];
    if (!all.length) return { kind: 'blocked', respondents };

    const v4 = all.filter((x) => { const a = parseAddr(x.ip); return a && a.v === 4; });
    const v6 = all.filter((x) => { const a = parseAddr(x.ip); return a && a.v === 6; });
    const fam = v4.length >= v6.length && v4.length ? v4 : (v6.length ? v6 : all);
    if (!fam.length) return { kind: 'blocked', respondents };

    const counts = {};
    fam.forEach((x) => { counts[x.ip] = (counts[x.ip] || 0) + 1; });
    const primary = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
    const group = fam.filter((x) => x.ip === primary);
    const ips = uniq(fam.map((x) => x.ip));
    const ports = uniq(group.map((x) => x.port));
    const hostPorts = uniq((combined.host || []).map((h) => h.port));
    const hostPub = uniq((combined.host || []).map((h) => h.ip).filter(isPublic));
    const direct = hostPub.indexOf(primary) >= 0;
    const portPreserved = hostPorts.some((p) => ports.indexOf(p) >= 0);

    let kind = 'unknown';
    if (ips.length > 1) kind = 'multi';
    else if (direct) kind = 'public';
    else if (ports.length > 1) kind = 'sym';
    else if (respondents >= 2) kind = 'eim';

    const mapLabel = direct ? 'natNoNatLabel' : ports.length > 1 ? 'natSymLabel' : respondents >= 2 ? 'natEimLabel' : 'natUnknownLabel';
    return { kind, primary, ports, hostPorts, direct, portPreserved, respondents, mapLabel };
  }

  function mappedHtml(ip) {
    return `<a class="ipv mono" href="#/query?ip=${encodeURIComponent(ip)}">${esc(ip)}</a>`;
  }

  function clearMeta() {
    el.mapped.textContent = '—';
    el.ports.textContent = '—';
    el.map.textContent = '—';
    el.local.textContent = '—';
    el.web.textContent = '—';
    el.geo.hidden = true;
    el.geo.textContent = '';
    el.diff.hidden = true;
    el.diff.textContent = '';
  }

  function render() {
    if (!el) return;
    const a = pending ? null : analyze();

    if (!window.RTCPeerConnection) {
      clearMeta();
      el.badge.className = 'nat-badge bad';
      el.badge.textContent = t('natBadgeBlocked');
      el.type.textContent = t('natUnsupported');
      el.desc.textContent = '';
    } else if (!a) {
      clearMeta();
      el.badge.className = 'nat-badge';
      el.badge.textContent = t('natChecking');
      el.type.textContent = t('natChecking');
      el.desc.textContent = '';
    } else {
      const kind = a.kind;
      const cls = { public: 'good', eim: 'ok', sym: 'warn', multi: 'warn', blocked: 'bad', unknown: '' }[kind] || '';
      const badge = { public: 'natBadgeOpen', eim: 'natBadgeCone', sym: 'natBadgeSym', multi: 'natBadgeMulti', blocked: 'natBadgeBlocked', unknown: 'natBadgeUnknown' }[kind];
      const title = { public: 'natPublic', eim: 'natEim', sym: 'natSym', multi: 'natMulti', blocked: 'natBlocked', unknown: 'natUnknown' }[kind];
      const desc = { public: 'natPublicDesc', eim: 'natEimDesc', sym: 'natSymDesc', multi: 'natMultiDesc', blocked: 'natBlockedDesc', unknown: 'natUnknownDesc' }[kind];
      el.badge.className = 'nat-badge ' + cls;
      el.badge.textContent = t(badge);
      el.type.textContent = t(title);
      el.desc.textContent = t(desc);

      el.mapped.innerHTML = a.primary ? mappedHtml(a.primary) : '—';
      el.ports.textContent = a.ports && a.ports.length ? a.ports.join(' / ') + ' · ' + t(a.ports.length === 1 ? 'natPortStable' : 'natPortChanged') : '—';
      el.map.textContent = t(a.mapLabel || 'natUnknownLabel');
      el.local.textContent = a.hostPorts && a.hostPorts.length ? a.hostPorts.join(' / ') : t('natHidden');
      el.web.innerHTML = web ? `<a class="ipv mono" href="#/query?ip=${encodeURIComponent(web)}">${esc(web)}</a>` : '—';
      const g = a.primary ? geos[a.primary] : null;
      el.geo.hidden = !g;
      el.geo.innerHTML = g ? ccBadge(g.cc) + ' ' + esc([locText(g), ispText(g)].filter(Boolean).join(' · ')) : '';
      if (web && a.primary && web !== a.primary && kind !== 'blocked' && kind !== 'unknown') {
        el.diff.hidden = false;
        el.diff.textContent = t('natSplit', { udp: a.primary, web });
      } else {
        el.diff.hidden = true;
      }
    }

    el.list.innerHTML = SERVERS.map((s) => {
      const r = res[s];
      let mapped, lat = '';
      if (!r) {
        mapped = `<span class="skel" style="width:9rem"></span>`;
      } else if (!r.srflx.length) {
        mapped = `<span class="muted">${t('natNoResp')}</span>`;
      } else {
        mapped = r.srflx.map((x) => `<div><a class="ipv mono" href="#/query?ip=${encodeURIComponent(x.ip)}">${esc(x.ip)}</a></div>`).join('');
        lat = `<span class="lat ${latClass(r.ms)}">${r.ms} ms</span>`;
      }
      return `<tr><td class="mono">${esc(s.replace(/^stun:/, ''))}</td><td>${mapped}</td><td>${lat}</td></tr>`;
    }).join('');
  }

  function run() {
    const id = ++runId;
    SERVERS.forEach((s) => { delete res[s]; });
    Object.keys(geos).forEach((k) => { delete geos[k]; });
    geoTried.clear();
    combined = null;
    web = null;
    pending = SERVERS.length + 1;
    render();
    if (!window.RTCPeerConnection) { pending = 0; render(); return; }

    net.req('https://api4.ipify.org?format=json', { ms: 6000 }).then((r) => {
      if (id !== runId) return;
      web = r.data.ip;
      render();
    }, () => { });

    gather(SERVERS, 9000).then((r) => {
      if (id !== runId) return;
      combined = r;
      pending--;
      r.srflx.forEach((x) => {
        if (geoTried.has(x.ip)) return;
        geoTried.add(x.ip);
        geo(x.ip).then((g) => {
          if (id !== runId || !g) return;
          geos[x.ip] = g;
          render();
        });
      });
      render();
    });

    SERVERS.forEach((s) => gather([s], 6500).then((r) => {
      if (id !== runId) return;
      res[s] = r;
      pending--;
      render();
    }));
  }

  IPC.register('nat', {
    init() {
      el = {
        badge: $('#natBadge'), type: $('#natType'), desc: $('#natDescText'),
        mapped: $('#natMapped'), ports: $('#natPorts'), map: $('#natMap'),
        local: $('#natLocal'), web: $('#natWeb'), geo: $('#natGeo'), diff: $('#natDiff'), list: $('#natList')
      };
      $('#natRefresh').addEventListener('click', run);
      run();
    },
    lang: render
  });
})();