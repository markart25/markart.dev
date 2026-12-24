// demos/practice-network.js — chapter 09 for practice-shell.js: a small network, and the programs that look at it.
//
// There are two machines and a router on it. practice is the one you are on, and pi is another practice shell, with
// a disk, processes and a firewall of its own: ssh really logs in to it, scp and rsync copy to it, ss lists what listens
// on each, and ufw keeps people out. /etc/hosts, /etc/resolv.conf, ~/.ssh and sshd's settings are read each time, so
// breaking one of them breaks what it would on a real computer.
//
// The internet behind the router is made up too, with two exceptions: markart.dev is this site, and curl really asks it,
// and so it does GitHub's API.
// example.com is its real page, as it was in December 2026. Everybody else has an address from the ranges that are kept
// for examples, and a page that says so.
//
// The answers are worded as iproute2 7.3, iputils, bind 9.20, OpenSSH 10.6, curl 8.24, wget 1.25, rsync 3.5 and ufw 0.36 do.
//
// It comes before practice-packages.js, which puts its programs on the disk with the packages they are in.

(window.practiceShell.parts ||= []).push((inside) => {
  const { clock, BOOT, HOST, KERNEL, node, file, root, disk, seen, PROGRAMS, HINTS, owner, idOf, procs, comm, away, nap, typed, isFront, logged, Usage, Fail, Killed, More, p2, MONTHS, WEEK, main, get, walk, put, fresh, can, sizeOf, sink, open, homeOf, inner, native, units, DAEMONS, asTop, later, quoted, curly } = inside;
  const base = (path) => path.replace(/\/+$/, '').replace(/^.*\//, ''), over = (path) => path.replace(/\/[^/]*$/, ''), T = (code, t) => (t ? `\x1b[${code}m${t}\x1b[0m` : ''), hash = (s) => [...s].reduce((h, c) => (h * 33 + c.charCodeAt(0)) % 4294967291, 5381), any = (list) => list[Math.floor(Math.random() * list.length)];
  const me1 = () => inner(inside.task), wide = () => inside.host.width?.() || 80, tty = (s) => inside.host.tty?.(s), isRoot = () => !inside.sh.uid, did = (io, what) => { (io.did ||= []).push(what); io.fds.note?.({ did: io.did }); }; // for the exercises
  // stops waiting when Ctrl+C comes, and the program goes on. what: gets a function to call for that
  async function until(io, what) {
    const p = me1();
    let stop;
    const over1 = new Promise((yes) => { stop = yes; });
    p.on = { ...p.on, INT: () => stop('INT') };
    try { return await what((promise) => away(Promise.race([promise, over1])), over1); } finally { p.on = null; }
  }

  /* ------------------------------------------------------------------
     The two machines: their interfaces, their routes, and what is around them
     ------------------------------------------------------------------ */
  const PLACES = { practice: ['192.168.1.42', 'enp3s0', '02:00:00:a1:b2:42'], pi: ['192.168.1.50', 'eth0', '02:00:00:a1:b2:50'] }, ROUTER = '192.168.1.1', [IP, NIC, MAC] = PLACES[HOST];
  // what both know. names: who has an address out there. ways: for the page, where the last packets went. logins: who came in where, and how
  const NET = inside.host.net || { machines: new Map(), names: new Map(), ways: [], logins: [], held: new Map(), second };
  function second(name) { // the other machine, from the moment something wants to know about it
    const host = () => inside.host, far = window.practiceShell({ name, net: NET, now: clock, plain: host().plain, tty: (s) => { if (far.here) host().tty?.(s); }, clear: () => host().clear?.(), read: (how) => host().read(how), edit: (...a) => host().edit(...a), screen: (...a) => host().screen?.(...a), width: () => host().width?.(), changed: () => host().changed?.() });
    NET.machines.get(name).shell = far;
    return NET.machines.get(name);
  }
  const lla = (mac) => { const [a, , c, d, e, f] = mac.split(':').map((h) => parseInt(h, 16)); return `fe80::${a ^ 2 ? `${(a ^ 2).toString(16)}00:` : ''}${((c << 8) | 0xff).toString(16)}:fe${d.toString(16).padStart(2, '0')}:${((e << 8) | f).toString(16)}`; };
  const links = [
    { n: 1, name: 'lo', up: true, mtu: 65536, mac: '00:00:00:00:00:00', addrs: [{ ip: '127.0.0.1', len: 8, scope: 'host' }, { ip: '::1', len: 128, v6: true, scope: 'host', proto: 'kernel_lo' }], in: [241, 21840], out: [241, 21840] },
    { n: 2, name: NIC, up: true, mtu: 1500, mac: MAC, addrs: [], in: [90412, 118240311], out: [48310, 6120457] },
  ], card = links[1];
  let routes = [];
  function settled1() { // what the router hands out, and what goes with it
    card.addrs = [{ ip: IP, len: 24, metric: 100, brd: '192.168.1.255', scope: 'global', dynamic: true }, { ip: lla(MAC), len: 64, v6: true, scope: 'link', proto: 'kernel_ll' }];
    routes = [{ to: 'default', via: ROUTER, dev: NIC, proto: 'dhcp', src: IP, metric: 100 }, { to: '192.168.1.0/24', dev: NIC, proto: 'kernel', scope: 'link', src: IP, metric: 100 }];
  }
  settled1();
  const near = new Map([[ROUTER, { mac: '02:00:00:a1:b2:01', at: clock() - 4e4 }]]); // the neighbours it has talked to
  const m1 = { name: HOST, inside, card, wall: { on: false, in: 'deny', out: 'allow', log: 'low', rules: [] }, sockets, sshd: null, get up() { return card.up; } };
  NET.machines.set(HOST, m1);

  const numeric = (s) => /^\d{1,3}(\.\d{1,3}){3}$/.test(s) && s.split('.').every((n) => +n < 256), long = (ip) => ip.split('.').reduce((n, p) => n * 256 + +p, 0), lenOf = (net) => +(net === 'default' ? 0 : net.split('/')[1] ?? 32);
  const within = (ip, net) => { const k = 2 ** (32 - lenOf(net)); return net === 'default' || Math.floor(long(ip) / k) === Math.floor(long(net.split('/')[0]) / k); };
  const mine = (ip) => /^127\./.test(ip) || links.some((l) => l.addrs.some((a) => a.ip === ip)), v4 = (l) => l.addrs.find((a) => !a.v6)?.ip;
  function way(ip) { // which way out it takes
    if (mine(ip)) return links[0].up ? { dev: 'lo', src: ip, local: true } : null;
    const [r] = routes.filter((x) => within(ip, x.to) && links.some((l) => l.name === x.dev && l.up)).sort((a, b) => lenOf(b.to) - lenOf(a.to) || (a.metric || 0) - (b.metric || 0));
    return r ? { dev: r.dev, via: r.via, src: r.src || v4(links.find((l) => l.name === r.dev)) || '0.0.0.0' } : null;
  }
  const holder = (ip) => { if (ip === PLACES.pi[0] && !NET.machines.has('pi')) NET.second('pi'); return [...NET.machines.values()].find((m) => m.up && m.card.addrs.some((a) => a.ip === ip)); };
  // where a packet for this address ends up: { at, ms, ttl }, or { no } when it doesn't get there: net (no way out), host (nobody has that address) or lost
  function reach(ip) {
    const r = way(ip);
    if (!r) return { no: 'net' };
    if (r.local) return { at: m1, ms: 0.04, ttl: 64, local: true, ...r };
    const next = r.via || ip, met = next === ROUTER ? 'router' : holder(next);
    if (!within(next, '192.168.1.0/24')) return { no: r.via ? 'lost' : 'host', ...r };
    near.set(next, { mac: met === 'router' ? '02:00:00:a1:b2:01' : met?.card.mac || '', at: clock() });
    if (!met) return { no: 'host', ...r };
    if (next === ip) return { at: met, ms: met === 'router' ? 0.5 : 0.35, ttl: 64, ...r };
    if (met !== 'router') return { no: 'lost', ...r }; // somebody, but nobody who passes things on
    const h = hash(ip), hops = 5 + (h % 6), name = NET.names.get(ip);
    return name ? { at: { site: name, ip }, ms: /^(8\.8|1\.[10]|9\.9)/.test(ip) ? 7 + (h % 30) / 10 : 9 + (h % 210) / 10, ttl: 64 - hops, hops, ...r } : { no: 'lost', ...r };
  }
  function went(ip, name) { // for the page: the way of the last packets, and who has been asked. Only what leaves this machine
    const r = reach(ip);
    if (r.local || r.no === 'net') return r;
    const l = r.at?.site ? ['router', 'internet', name && !numeric(name) ? name : r.at.site] : r.at?.name ? ['router', r.at.name] : ['router'];
    const [from, to] = [card.out, card.in];
    from[0]++; from[1] += 98; if (!r.no) { to[0]++; to[1] += 98; }
    if (JSON.stringify(NET.ways[0]) !== JSON.stringify([HOST, ...l])) { NET.ways = [[HOST, ...l], ...NET.ways.filter((w) => w[w.length - 1] !== l[l.length - 1])].slice(0, 40); inside.host.changed?.(); }
    return r;
  }
  const wait = (r) => nap(r.local ? 0 : Math.max(1, r.ms * (0.9 + Math.random() * 0.3)));

  // opens a connection to a port: { at, sock } of whoever answers there, or { no: 'refused', 'timeout', 'host' or 'net' }
  async function dial(ip, port, name, limit = Infinity) { // limit: how long you want to wait, in milliseconds
    const r = went(ip, name);
    if (r.no === 'net') return r;
    if (r.no === 'host' && limit > 2600) { await nap(2600); return r; }
    const lost = async () => { await nap(Math.min(6000, limit)); return { ...r, no: 'timeout' }; };
    if (r.no || (!r.local && lets(m1, 'out', 'tcp', port, ip) !== 'allow')) return lost();
    await wait(r);
    if (r.at.site) return port === 80 || port === 443 ? r : lost();
    if (r.at === 'router') return port === 53 ? r : { no: 'refused' };
    const ok = r.local ? 'allow' : lets(r.at, 'in', 'tcp', port, r.src), sock = r.at.sockets().find((s) => s.proto === 'tcp' && s.listen && s.port === port && (r.local ? s.ip !== '0.0.0.0' ? within(ip, '127.0.0.0/8') && s.ip === '127.0.0.1' : true : s.ip === '0.0.0.0' || s.ip === ip));
    if (ok === 'deny') return lost();
    return ok === 'allow' && sock ? { ...r, sock } : { no: 'refused' };
  }
  let port1 = 36000 + Math.floor(Math.random() * 20000);
  const nextPort = () => { port1 = port1 >= 60900 ? 32768 : port1 + 2 + Math.floor(Math.random() * 60); return port1; };

  /* ip */
  const FLAGS = (l) => `<${[l.name === 'lo' ? 'LOOPBACK' : 'BROADCAST,MULTICAST', l.up && 'UP,LOWER_UP'].filter(Boolean).join(',')}>`, stateOf = (l) => (!l.up ? 'DOWN' : l.name === 'lo' ? 'UNKNOWN' : 'UP'), leased = () => 86400 - Math.floor(((clock() - BOOT) / 1000) % 43200);
  async function ip(io) {
    const o = {}, args = [...io.args];
    let paint = io.tty, family = '';
    for (; /^-/.test(args[0] || ''); args.shift()) {
      const a = args[0].replace(/^--/, '-');
      if (/^-(c|color|colour)(=(auto|always))?$/.test(a)) paint = true; else if (/^-c(olou?r)?=never$/.test(a)) paint = false;
      else if (/^-[46]$/.test(a)) [, family] = a; else if (/^-br(i(e(f)?)?)?$/.test(a)) o.br = true; else if (/^-s(t|tats|tatistics)?$/.test(a)) o.s = true; else if (/^-o(neline)?$/.test(a)) o.o = true; else if (/^-(h|human(-readable)?|N|Numeric|r|resolve|d|details)$/.test(a)) o.h = true;
      else if (/^-(f|family)$/.test(a)) { args.shift(); family = args[0] === 'inet6' ? '6' : '4'; } else if (/^-V(ersion)?$/.test(a)) { io.line('ip utility, iproute2-7.3.0, libbpf 1.8.0'); return 0; } else if (/^-h(elp)?$/.test(a)) { io.fds.err.write(IPHELP); return 255; } else throw new Usage(`Option "${args[0]}" is unknown, try "ip -help".\n`, 255);
    }
    const C = (code, t) => (paint ? T(code, t) : t), [what = '', cmd = 'show', ...rest] = args, oops = (text, code = 2) => { io.fds.err.write(`${text}\n`); return code; }, no = () => oops('RTNETLINK answers: Operation not permitted'), linkOf = (name) => links.find((l) => l.name === name), missing = (name) => oops(`Cannot find device "${name}"`, 1);
    const kind = ['address', 'link', 'route', 'neighbour', 'neighbor', 'help'].find((k) => what && k.startsWith(what)), verb = (list) => list.find((v) => v.startsWith(cmd)), said = /^(show|list|lst|sh)$/.test(cmd) || (cmd && ['show', 'list'].some((v) => v.startsWith(cmd)));
    if (!what || kind === 'help') { io.fds.err.write(IPHELP); return 255; }
    if (!kind) return oops(/^(rule|netns|tunnel|tuntap|monitor|maddress|mroute|token|vrf|xfrm|nexthop|stats|sr|tcp_metrics|tcpmetrics)$/.test(what) ? `ip ${what}: not in this practice shell` : `Object "${what}" is unknown, try "ip help".`, 1);
    if (cmd === 'help') { io.fds.err.write(kind === 'route' ? 'Usage: ip route { list | get ADDRESS | add ROUTE | del ROUTE }\nROUTE := PREFIX [ via ADDRESS ] [ dev STRING ] [ metric NUMBER ]\n' : kind === 'link' ? 'Usage: ip link { show [ DEVICE ] | set DEVICE { up | down } }\n' : kind === 'address' ? 'Usage: ip address { show [ dev IFNAME ] | {add|del} IFADDR dev IFNAME | flush dev IFNAME }\n' : 'Usage: ip neigh { show [ ADDRESS ] }\n'); return 255; }
    const unknown = () => oops(`Command "${cmd}" is unknown, try "ip ${kind} help".`, 255);

    if (kind === 'address' || kind === 'link') {
      const names = rest.filter((a) => !/^(dev|up|scope|global|primary|dynamic)$/.test(a));
      if (said) {
        if (names[0] && !linkOf(names[0])) return oops(`Device "${names[0]}" does not exist.`, 1);
        for (const l of links.filter((x) => (!names[0] || x.name === names[0]) && (!rest.includes('up') || x.up))) {
          const addrs = l.addrs.filter((a) => !family || !!a.v6 === (family === '6')), state = C(l.up && l.name !== 'lo' ? '1;32' : l.up ? '' : '1;31', stateOf(l).padEnd(o.br ? 15 : 0)) || stateOf(l).padEnd(o.br ? 15 : 0), text = (a) => C(a.v6 ? '1;94' : '1;35', a.ip);
          if (kind === 'address' && family && !addrs.length) continue;
          if (o.br) { io.line(`${C('1;36', l.name.padEnd(17))}${state}${kind === 'link' ? `${C('1;33', l.mac.padEnd(17))} ${FLAGS(l)} ` : addrs.map((a) => `${text(a)}/${a.len} `).join('')}`); continue; }
          const life = (a) => { const t = a.dynamic ? `${leased()}sec` : 'forever'; return `       valid_lft ${t} preferred_lft ${t}`; }, row = (a) => `inet${a.v6 ? '6' : ''} ${text(a)}/${a.len}${a.metric ? ` metric ${a.metric}` : ''}${a.brd ? ` brd ${C('1;35', a.brd)}` : ''} scope ${a.scope}${a.dynamic ? ' dynamic' : ''}${a.v6 ? ` proto ${a.proto} ` : ` ${l.name}`}`;
          if (o.o && kind === 'address') { addrs.forEach((a) => io.line(`${l.n}: ${C('1;36', l.name)}    ${row(a)}\\${life(a)}`)); continue; }
          if (family && kind === 'address') io.line(`${l.n}: ${C('1;36', `${l.name}:`)} ${FLAGS(l)} mtu ${l.mtu} qdisc ${l.name === 'lo' ? 'noqueue' : 'fq_codel'} state ${state} group default qlen 1000`);
          else io.out(`${l.n}: ${C('1;36', `${l.name}:`)} ${FLAGS(l)} mtu ${l.mtu} qdisc ${l.name === 'lo' ? 'noqueue' : 'fq_codel'} state ${state}${kind === 'link' ? ' mode DEFAULT' : ''} group default qlen 1000${o.o ? '\\' : '\n'}    link/${l.name === 'lo' ? 'loopback' : 'ether'} ${C('1;33', l.mac)} brd ${C('1;33', l.name === 'lo' ? l.mac : 'ff:ff:ff:ff:ff:ff')}\n`);
          if (kind === 'address') addrs.forEach((a) => io.line(`    ${row(a)}\n${life(a)}`));
          if (o.s) { const n = ([p, b], last) => `    ${last[0]}:  bytes packets errors dropped ${last[1]}\n    ${String(b).padStart(10)} ${String(p).padStart(7)}      0       0       0       0 \n`; io.out(n(l.in, ['RX', ' missed   mcast           ']) + n(l.out, ['TX', 'carrier collsns           '])); }
        }
        return 0;
      }
      if (kind === 'link') {
        if (!verb(['set'])) return unknown();
        const [name, ...how] = rest.filter((a) => a !== 'dev'), l = linkOf(name), to = how.find((a) => /^(up|down)$/.test(a));
        if (!name) return oops('Not enough information: "dev" argument is required.', 255);
        if (!l) return missing(name);
        if (!to) return oops(how[0] ? `Error: either "dev" is duplicate, or "${how[0]}" is a garbage.` : '', how[0] ? 255 : 0);
        if (!isRoot()) return no();
        if (l.up !== (to === 'up')) flip(l, to === 'up');
        return 0;
      }
      const i = rest.indexOf('dev'), name = rest[i + 1], l = i >= 0 && linkOf(name), addr = rest.find((a) => /^\d/.test(a)) || '';
      if (!verb(['add', 'delete', 'del', 'flush', 'replace'])) return unknown();
      if (i < 0) return oops(verb(['flush']) ? 'Flush requires arguments.' : 'Not enough information: "dev" argument is required.', 255);
      if (!l) return missing(name);
      if (verb(['flush'])) { if (!isRoot()) return no(); l.addrs = l.addrs.filter((a) => a.v6 && family !== '6'); routes = routes.filter((r) => r.dev !== name || !l.addrs.length); if (!l.addrs.some((a) => !a.v6)) routes = routes.filter((r) => r.dev !== name); return 0; }
      if (!numeric(addr.split('/')[0])) return oops(`Error: any valid prefix is expected rather than "${addr || rest[0]}".`, 1);
      if (!isRoot()) return no();
      const [a1, len = 32] = addr.split('/'), had = l.addrs.find((a) => a.ip === a1);
      if (verb(['add', 'replace'])) {
        if (had) { if (cmd === 'replace') return 0; return oops('Error: ipv4: Address already assigned.'); }
        l.addrs.splice(l.addrs.filter((a) => !a.v6).length, 0, { ip: a1, len: +len, scope: 'global' });
        const k = 2 ** (32 - len), net = Math.floor(long(a1) / k) * k;
        if (+len < 32 && l.up) routes.push({ to: `${[24, 16, 8, 0].map((s) => Math.floor(net / 2 ** s) % 256).join('.')}/${len}`, dev: l.name, proto: 'kernel', scope: 'link', src: a1 });
      } else {
        if (!had) return oops('Error: ipv4: Address not found.');
        l.addrs = l.addrs.filter((a) => a !== had);
        routes = routes.filter((r) => r.src !== a1);
        if (!l.addrs.some((a) => !a.v6)) routes = routes.filter((r) => r.dev !== l.name);
      }
      return 0;
    }
    if (kind === 'route') {
      const line = (r) => `${r.to === 'default' ? 'default' : C('1;35', r.to)}${r.via ? ` via ${C('1;35', r.via)}` : ''} dev ${C('1;36', r.dev)}${r.proto ? ` proto ${r.proto}` : ''}${r.scope ? ` scope ${r.scope}` : ''}${r.src && r.proto ? ` src ${C('1;35', r.src)}` : ''}${r.metric ? ` metric ${r.metric}` : ''} `;
      if (said && cmd !== 's' ? true : said) {
        if (family === '6') { if (card.up && card.addrs.some((a) => a.v6)) io.line(`${C('1;94', 'fe80::/64')} dev ${C('1;36', NIC)} proto kernel metric 256 pref medium`); return 0; }
        const net = rest.find((a) => a === 'default' || /^\d/.test(a)), dev = rest.includes('dev') && rest[rest.indexOf('dev') + 1];
        routes.filter((r) => (!net || r.to === net) && (!dev || r.dev === dev)).forEach((r) => io.line(line(r)));
        return 0;
      }
      if (verb(['get'])) {
        const to = rest.find((a) => a !== 'to');
        if (!to) return oops('need at least a destination address', 1);
        if (/:/.test(to)) return oops('RTNETLINK answers: Network is unreachable');
        if (!numeric(to)) return oops(`Error: any valid prefix is expected rather than "${to}".`, 1);
        const r = way(to);
        if (!r) return oops('RTNETLINK answers: Network is unreachable');
        io.line(`${r.local ? 'local ' : ''}${C('1;35', to)}${r.via ? ` via ${C('1;35', r.via)}` : ''} dev ${C('1;36', r.dev)} src ${C('1;35', r.src)} uid ${inside.sh.uid} \n    cache ${r.local ? '<local> ' : ''}`);
        return 0;
      }
      if (!verb(['add', 'delete', 'del', 'replace', 'change', 'flush'])) return unknown();
      const val = (k) => (rest.includes(k) ? rest[rest.indexOf(k) + 1] : undefined), to = (rest[0] || '').replace(/^0\.0\.0\.0\/0$/, 'default'), via = val('via'), dev = val('dev'), metric = +val('metric') || 0;
      if (to !== 'default' && !numeric(to.split('/')[0])) return oops(to ? `Error: any valid prefix is expected rather than "${to}".` : 'Error: any valid prefix is expected rather than "".', 1);
      if (dev && !linkOf(dev)) return missing(dev);
      if (!isRoot()) return no();
      const same = (r) => r.to === to && (!via || r.via === via) && (!dev || r.dev === dev);
      if (verb(['delete', 'del', 'flush'])) { const hit = routes.find(same); if (!hit) return oops('RTNETLINK answers: No such process'); routes = routes.filter((r) => r !== hit); return 0; }
      const out = via ? way(via) : { dev };
      if (via && (!out || out.via || out.local)) return oops('Error: Nexthop has invalid gateway.');
      if (!via && !dev) return oops('RTNETLINK answers: No such device');
      if (verb(['add']) && routes.some((r) => r.to === to && (r.metric || 0) === metric)) return oops('RTNETLINK answers: File exists');
      routes = [{ to, via, dev: dev || out.dev, metric, scope: via ? '' : 'link' }, ...(verb(['add']) ? routes : routes.filter((r) => r.to !== to))];
      return 0;
    }
    if (!said) return unknown();
    const one = rest.find((a) => numeric(a));
    [...near].filter(([a]) => (!one || a === one) && card.up).forEach(([a, n]) => io.line(`${C('1;35', a)} dev ${C('1;36', NIC)} ${n.mac ? `lladdr ${C('1;33', n.mac)} ${clock() - n.at < 3e4 ? C('1;32', 'REACHABLE') : 'STALE'}` : C('1;31', 'FAILED')} `));
    return 0;
  }
  const IPHELP = 'Usage: ip [ OPTIONS ] OBJECT { COMMAND | help }\nwhere  OBJECT := { address | link | route | neighbour }\n       OPTIONS := { -br[ief] | -4 | -6 | -s[tatistics] | -o[neline] | -c[olor] | -V[ersion] }\n';
  function flip(l, up) { // an interface goes down or up. What was on it goes with it, and networkd asks the router again
    l.up = up;
    const who = units.get('systemd-networkd.service'), says = (t) => who?.p && logged('systemd-networkd', who.pid, `${l.name}: ${t}`, { unit: who.name });
    says(up ? 'Link UP' : 'Link DOWN');
    if (!up) says('Lost carrier');
    if (l !== card) return;
    near.clear();
    routes = routes.filter((r) => r.dev !== l.name);
    if (!up) { l.addrs = l.addrs.filter((a) => !a.v6 && !a.dynamic); inside.host.changed?.(); return; }
    l.addrs.push({ ip: lla(MAC), len: 64, v6: true, scope: 'link', proto: 'kernel_ll' });
    says('Gained carrier');
    if (who?.p) setTimeout(() => { if (!l.up || !who.p || l.addrs.some((a) => a.dynamic)) return; settled1(); says(`DHCPv4 address ${IP}/24, gateway ${ROUTER} acquired from ${ROUTER}`); inside.host.changed?.(); }, 1200);
  }
  DAEMONS['systemd-networkd'][2] = () => [`${NIC}: Link UP`, `${NIC}: Gained carrier`, `${NIC}: DHCPv4 address ${IP}/24, gateway ${ROUTER} acquired from ${ROUTER}`, `${NIC}: Gained IPv6LL`];

  /* ------------------------------------------------------------------
     Names. /etc/hosts comes first, then whoever /etc/resolv.conf says
     ------------------------------------------------------------------ */
  const SITE = 'markart.dev', SOA = 'a.root-servers.net. nstld.verisign-grs.com. 2026122400 1800 900 604800 86400';
  const CF = { A: ['172.66.147.243', '104.20.23.154'], AAAA: ['2606:4700:10::6814:179a', '2606:4700:10::ac42:93f3'], ttl: 300 };
  const REAL = { // these are what they really are
    'example.com': { ...CF, MX: ['0 .'], NS: ['elliott.ns.cloudflare.com.', 'hera.ns.cloudflare.com.'], TXT: ['"v=spf1 -all"', '"_k2n1y4vw3qtb4skdx9e7dxt97qrmmq9"'] }, 'www.example.com': CF,
    'dns.google': { A: ['8.8.8.8', '8.8.4.4'], AAAA: ['2001:4860:4860::8888', '2001:4860:4860::8844'], ttl: 900 }, 'one.one.one.one': { A: ['1.1.1.1', '1.0.0.1'], AAAA: ['2606:4700:4700::1111', '2606:4700:4700::1001'], ttl: 300 }, 'dns9.quad9.net': { A: ['9.9.9.9', '149.112.112.112'], AAAA: ['2620:fe::fe', '2620:fe::9'], ttl: 1200 },
  }, HOMELY = { 'router.lan': ROUTER, 'practice.lan': PLACES.practice[0], 'pi.lan': PLACES.pi[0] }, MIRROR = '192.0.2.80';
  if (!NET.names.size) { Object.entries(REAL).forEach(([n, r]) => r.A.forEach((a) => { if (!NET.names.has(a)) NET.names.set(a, n); })); NET.names.set(MIRROR, 'deb.practice.example'); }
  const RESOLVERS = new Set([ROUTER, '8.8.8.8', '8.8.4.4', '1.1.1.1', '1.0.0.1', '9.9.9.9', '149.112.112.112']);
  const ENDINGS = new Set('com org net edu gov mil int info biz name pro mobi app dev page blog cloud online site store shop tech xyz club live news space website world today life zone wiki games game fun art design studio agency digital media email network systems software solutions tools codes computer academy school college university foundation church bank money finance travel ai io co me tv gg fm am is it im sh so to ly be uk ie de fr es pt nl lu ch at eu se no fi dk pl cz sk hu ro bg gr tr ua ru by lt lv ee ca us mx br ar cl pe za eg ma ng ke in pk bd lk cn hk tw jp kr sg my th vn id ph au nz il ae sa ir'.split(' '));
  const RANGES = ['192.0.2.', '198.51.100.', '203.0.113.'], TAKEN = /^(192\.0\.2\.(14|53|80)|198\.51\.100\.([1-9]|23)|203\.0\.113\.(9|42|77))$/;
  function addressOf(name) { // always the same for a name, and nobody else's
    for (let h = hash(name), i = 0; ; h = hash(`${name}${++i}`)) { const a = RANGES[h % 3] + (1 + (Math.floor(h / 3) % 254)); if (!TAKEN.test(a) && (NET.names.get(a) || name) === name) { NET.names.set(a, name); return a; } }
  }
  const legal = (name) => name.length < 254 && name.split('.').every((l) => /^[a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9_])?$/i.test(l));
  // what the servers out there have for it. null: there is no such name. made: whether it was made up
  function records(name) {
    const n = name.toLowerCase().replace(/\.$/, ''), l = n.split('.'), turned = n.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)\.in-addr\.arpa$/);
    if (turned) { const a = turned.slice(1).reverse().join('.'), who = Object.keys(HOMELY).find((k) => HOMELY[k] === a) || NET.names.get(a); return who ? { PTR: [`${who}.`], ttl: /\.lan$/.test(who) ? 0 : 7200, made: !/\.lan$/.test(who) && !REAL[who] } : null; }
    if (!n) return { NS: 'abcdefghijklm'.split('').map((c) => `${c}.root-servers.net.`), ttl: 518400 };
    if (REAL[n]) return REAL[n];
    if (HOMELY[n]) return { A: [HOMELY[n]], ttl: 0 };
    if (/^(deb|mirror)\.practice\.example$/.test(n)) return { A: [MIRROR], ttl: 3600, made: true };
    if (l.length < 2 || !ENDINGS.has(l[l.length - 1]) || !legal(n) || n.endsWith(`.${SITE}`)) return null;
    const h = hash(n);
    return { A: [addressOf(n)], AAAA: [`2001:db8:${(h % 65535).toString(16)}::${((h >> 8) % 255) + 1}`], MX: [`10 mail.${n}.`], NS: [`ns1.${n}.`, `ns2.${n}.`], TXT: ['"made up by the practice shell"'], ttl: 300, made: true };
  }
  const servers = () => [...(seen('/etc/resolv.conf')?.data || '').matchAll(/^[ \t]*nameserver[ \t]+(\S+)/gm)].map((m) => m[1]).slice(0, 3);
  // asks a name server: { ms, status, list: [{ name, ttl, type, data }], made }. no: it doesn't answer, and why
  async function query(name, type, server, patient = true) {
    const r = numeric(server) ? went(server) : { no: 'net' };
    if (r.no === 'net') return { no: 'network unreachable' };
    if (!r.local && lets(m1, 'out', 'udp', 53, server) !== 'allow') return { no: 'permission denied' };
    if (r.no || !RESOLVERS.has(server)) { const here = r.at?.name || r.at === 'router' || r.at?.site; if (here && r.at?.name) return { no: 'connection refused' }; await nap(patient ? 5000 : 1500); return { no: 'timed out' }; }
    if (/\.lan\.?$/i.test(name) && server !== ROUTER) { await wait(r); return { ms: Math.round(r.ms), status: 'NXDOMAIN', list: [], soa: true }; }
    const full = `${name.replace(/\.$/, '')}.`, key = `${server}${full.toLowerCase()}${type}`, had = NET.held.get(key), rec = records(name), left = had && rec && rec.ttl - Math.floor((clock() - had) / 1000), kept = left > 0;
    const ms = kept || !rec || rec.ttl === 0 ? r.ms : r.ms + 11 + Math.random() * 24;
    await nap(ms);
    if (!kept) NET.held.set(key, clock());
    const some = !rec ? [] : type === 'ANY' ? ['A', 'AAAA', 'MX', 'NS', 'TXT', 'PTR'].flatMap((t) => (rec[t] || []).map((d) => [t, d])) : (rec[type] || []).map((d) => [type, d]);
    return { ms: Math.round(ms), status: rec ? 'NOERROR' : 'NXDOMAIN', made: rec?.made, soa: !rec, list: some.map(([t, data]) => ({ name: full, ttl: kept ? left : rec.ttl, type: t, data })) };
  }
  // what a program gets for a name: { ip, name }, or { no } with the reason. As in nsswitch.conf: files, then dns
  async function lookup(name) {
    if (numeric(name)) return { ip: name, name };
    if (/:/.test(name)) return { no: /^[\da-f]*:[\da-f]*:[\da-f:.]*$/i.test(name) ? 'Address family for hostname not supported' : 'Name or service not known' };
    for (const l of (seen('/etc/hosts')?.data || '').split('\n')) { const [a, ...names] = l.replace(/#.*/, '').trim().split(/\s+/); if (numeric(a) && names.some((n) => n.toLowerCase() === name.toLowerCase())) return { ip: a, name, file: true }; }
    if (/^localhost$/i.test(name)) return { ip: '127.0.0.1', name };
    if (name === HOST) return { ip: '127.0.0.2', name };
    if (!legal(name.replace(/\.$/, ''))) return { no: 'Name or service not known' };
    for (const s of servers()) { const a = await query(name, 'A', s, false); if (a.no) continue; if (a.list.length) { const ip1 = a.list[0].data; return { ip: ip1, name: name.replace(/\.$/, '') }; } return { no: a.status === 'NOERROR' ? 'No address associated with hostname' : 'Name or service not known' }; }
    return { no: 'Temporary failure in name resolution' };
  }
  function nameOf(ip1) { // the other way round, without waiting: for ping's lines and for ss
    for (const l of (seen('/etc/hosts')?.data || '').split('\n')) { const [a, n] = l.replace(/#.*/, '').trim().split(/\s+/); if (a === ip1 && n) return n; }
    return servers().some((s) => RESOLVERS.has(s)) && Object.keys(HOMELY).find((k) => HOMELY[k] === ip1);
  }

  const TYPES = /^(A|AAAA|MX|NS|TXT|PTR|SOA|CNAME|SRV|CAA|ANY)$/i, stampOf = (at) => { const d = new Date(at), z = (new Intl.DateTimeFormat('en-GB', { timeZoneName: 'short' }).formatToParts(d).find((p) => p.type === 'timeZoneName') || {}).value || 'UTC'; return `${WEEK[d.getDay()]} ${MONTHS[d.getMonth()]} ${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())} ${z} ${d.getFullYear()}`; };
  const turned = (a) => `${a.split('.').reverse().join('.')}.in-addr.arpa`, MADE = 'the practice shell made this answer up: it can’t ask a real server';
  const weight = (list, name, opt) => 12 + name.replace(/\.$/, '').length + (name.replace(/\.$/, '') ? 2 : 1) + 4 + opt + list.reduce((n, r) => n + 12 + (r.type === 'A' ? 4 : r.type === 'AAAA' ? 16 : r.type === 'MX' ? r.data.split(' ')[1].length + 3 : r.type === 'TXT' ? r.data.length - 1 : r.data.length + 1), 0);
  async function dig(io) {
    const all = { cmd: true, question: true, answer: true, authority: true, additional: true, comments: true, stats: true, ttlid: true, class: true }, asked = [], usage = (bad) => { io.fds.err.write(`Invalid option: ${bad}\nUsage:  dig [@global-server] [domain] [q-type] [q-class] {q-opt}\n            {global-d-opt} host [@local-server] {local-d-opt}\n            [ host [@local-server] {local-d-opt} [...]]\n\nUse "dig -h" (or "dig -h | more") for complete list of options\n`); return 1; };
    let server = '', type = '', from = 0;
    for (let i = 0; i < io.args.length; i++) {
      const a = io.args[i], [, off, word, value] = a.match(/^\+(no)?([a-z]+)(?:=(.*))?$/i) || [];
      if (word) {
        const w = word.toLowerCase();
        if (w === 'short') all.short = !off; else if (w === 'all') ['question', 'answer', 'authority', 'additional', 'comments', 'stats', 'cmd'].forEach((k) => { all[k] = !off; }); else if (w in all) all[w] = !off; else if (/^(time|timeout|tries|retry)$/.test(w)) all[w] = +value; else if (!/^(recurse|rec|dnssec|do|edns|tcp|vc|trace|search|ndots|bufsize|multiline|multi|qr|cookie|adflag|ad|cdflag|cd|identify|nssearch|fail|besteffort|ignore|subnet|yaml|unknownformat|onesoa|crypto|rrcomments|ttlunits)$/.test(w)) return usage(a);
      } else if (a[0] === '@') server = a.slice(1);
      else if (a === '-v') { io.fds.err.write('DiG 9.20.32\n'); return 0; } else if (a === '-h') { io.out('Usage:  dig [@global-server] [domain] [q-type] [q-class] {q-opt}\nWhere:  domain\t  is in the Domain Name System\n        q-type\t  is one of (a,any,mx,ns,soa,txt,aaaa,ptr) [default:a]\n        q-opt     is one of:\n                 -x dot-notation     (shortcut for reverse lookups)\n                 -t type             (specify query type)\n        d-opt     is of the form +keyword[=value], where keyword is:\n                 +[no]short          (display nothing except short form of answers)\n                 +[no]all            (set or clear all display flags)\n                 +[no]answer         (control display of answer section)\n                 +[no]comments       (control display of comment lines)\n                 +[no]stats          (control display of statistics)\n'); return 0; } else if (a === '-x') { asked.push([turned(io.args[++i] || ''), 'PTR']); from = 1; } else if (a === '-t') { type = (io.args[++i] || '').toUpperCase(); if (asked.length) asked[asked.length - 1][1] = type; } else if (/^-[46]$/.test(a)) continue; else if (/^-p$/.test(a)) i++; else if (a[0] === '-') return usage(a);
      else if (TYPES.test(a) && !a.includes('.')) { type = a.toUpperCase(); if (asked.length && !from) asked[asked.length - 1][1] = type; } else if (/^in$/i.test(a)) continue; else { asked.push([a, type || 'A']); type = ''; from = 0; }
    }
    if (!asked.length) asked.push(['.', type || 'NS']);
    for (const [name, kind] of asked) {
      let to = server;
      if (server && !numeric(server)) { const r = await lookup(server); if (r.no) { io.fds.err.write(`dig: couldn't get address for '${server}': ${r.no === 'Name or service not known' ? 'not found' : 'failure'}\n`); return 10; } to = r.ip; }
      const list = to ? [to] : servers(), bad = [];
      let r = null, by = '';
      for (by of list.length ? list : ['127.0.0.1']) { r = await query(name, kind, by); if (!r.no) break; bad.push(`;; ${r.no === 'timed out' ? 'communications error to' : r.no === 'connection refused' ? 'communications error to' : 'UDP setup with'} ${by}#53${r.no === 'timed out' || r.no === 'connection refused' ? '' : `(${by}) for ${name} failed`}: ${r.no}`); }
      if (r.no) { bad.forEach((b) => io.line(b)); if (all.cmd && !all.short) io.line(`\n; <<>> DiG 9.20.32 <<>> ${io.args.join(' ')}${server ? '\n; (1 server found)' : ''}\n;; global options: +cmd`); io.line(';; no servers could be reached'); return 9; }
      if (all.short) { r.list.forEach((x) => io.line(x.data)); did(io, name.toLowerCase().replace(/\.$/, '')); continue; }
      const col = (n, t) => n + '\t'.repeat(Math.max(1, 3 - Math.floor(n.length / 8))) + t, full = `${name.replace(/\.$/, '')}.`, soa = r.soa ? [col('.', `86400\tIN\tSOA\t${SOA}`)] : [], rows = r.list.map((x) => `${col(x.name, all.ttlid ? x.ttl : '')}\t${all.class ? 'IN\t' : ''}${x.type}\t${x.data}`);
      if (all.cmd) io.line(`\n; <<>> DiG 9.20.32 <<>> ${io.args.join(' ')}${server ? '\n; (1 server found)' : ''}\n;; global options: +cmd`);
      if (all.comments) io.line(`;; Got answer:\n;; ->>HEADER<<- opcode: QUERY, status: ${r.status}, id: ${1000 + Math.floor(Math.random() * 64000)}\n;; flags: qr rd ra; QUERY: 1, ANSWER: ${rows.length}, AUTHORITY: ${soa.length}, ADDITIONAL: 1${r.made ? `\n;; ${MADE}` : ''}\n`);
      if (all.comments && all.additional) io.line(';; OPT PSEUDOSECTION:\n; EDNS: version: 0, flags:; udp: 1232');
      if (all.question) io.line(`${all.comments ? ';; QUESTION SECTION:\n' : ''};${full}${'\t'.repeat(Math.max(1, 4 - Math.floor((full.length + 1) / 8)))}IN\t${kind}\n`);
      if (all.answer && rows.length) io.line(`${all.comments ? ';; ANSWER SECTION:\n' : ''}${rows.join('\n')}${all.comments || all.stats ? '\n' : ''}`);
      if (all.authority && soa.length) io.line(`${all.comments ? ';; AUTHORITY SECTION:\n' : ''}${soa.join('\n')}${all.comments || all.stats ? '\n' : ''}`);
      if (all.stats) io.line(`;; Query time: ${r.ms} msec\n;; SERVER: ${by}#53(${server && !numeric(server) ? server : by}) (UDP)\n;; WHEN: ${stampOf(clock())}\n;; MSG SIZE  rcvd: ${weight(r.list, full, 11) + (soa.length ? 75 : 0)}\n`);
      if (rows.length) did(io, name.toLowerCase().replace(/\.$/, ''));
    }
    return 0;
  }
  async function host(io) {
    const [o, [name, server]] = io.opts('t:avW:R:46'), KIND = { A: 'has address', AAAA: 'has IPv6 address', MX: 'mail is handled by', NS: 'name server', TXT: 'descriptive text', PTR: 'domain name pointer', SOA: 'has SOA record' };
    if (!name) throw new Usage('Usage: host [-aCdilrTvVw] [-c class] [-N ndots] [-t type] [-W time]\n            [-R number] [-m flag] [-p port] hostname [server]\n');
    const back = numeric(name), full = back ? turned(name) : name.replace(/\.$/, ''), want = back ? ['PTR'] : o.t ? [o.t.toUpperCase()] : o.a ? ['ANY'] : ['A', 'AAAA', 'MX'];
    if (server) { const to = await lookup(server); if (to.no) { io.fds.err.write(`host: couldn't get address for '${server}': not found\n`); return 1; } io.line(`Using domain server:\nName: ${server}\nAddress: ${to.ip}#53\nAliases: \n`); }
    let some = 0;
    for (const t of want) {
      let r = { no: 'timed out' };
      for (const s of server ? [(await lookup(server)).ip] : servers()) { r = await query(full, t, s); if (!r.no) break; }
      if (r.no) { io.line(`;; ${r.no === 'timed out' ? 'connection timed out' : `communications error: ${r.no}`}; no servers could be reached`); return 1; }
      if (r.status === 'NXDOMAIN') { io.line(`Host ${back ? `${full}.` : name} not found: 3(NXDOMAIN)`); return 1; }
      r.list.forEach((x) => { some++; io.line(`${full} ${KIND[x.type] || `has ${x.type} record`} ${x.data}`); });
      if (!r.list.length && (o.t || back)) io.line(`${full} has no ${t} record`);
    }
    if (some) did(io, name.toLowerCase().replace(/\.$/, ''));
    return 0;
  }
  async function nslookup(io) {
    const type = (io.args.map((a) => a.match(/^-(?:type|query|q|querytype)=(\w+)$/)?.[1]).find(Boolean) || '').toUpperCase(), [name, server] = io.args.filter((a) => a[0] !== '-');
    if (!name) { io.fds.err.write('nslookup: name one, as in: nslookup example.com\n'); return 1; }
    const list = server ? [(await lookup(server)).ip].filter(Boolean) : servers(), back = numeric(name);
    if (server && !list.length) { io.fds.err.write(`nslookup: couldn't get address for '${server}': not found\n`); return 1; }
    let r = null, by = '';
    for (by of list) { r = await query(back ? turned(name) : name, back ? 'PTR' : type || 'A', by); if (!r.no) break; io.line(`;; communications error to ${by}#53: ${r.no}`); }
    if (!r || r.no) { io.line(';; no servers could be reached\n'); return 1; }
    if (back) { if (!r.list.length) { io.line(`** server can't find ${turned(name)}: NXDOMAIN\n`); return 1; } io.line(`${turned(name)}\tname = ${r.list[0].data}\n`); return 0; }
    io.line(`Server:\t\t${by}\nAddress:\t${by}#53\n`);
    if (r.status === 'NXDOMAIN') { io.line(`** server can't find ${name}: NXDOMAIN\n`); return 1; }
    const six = type ? { list: [] } : await query(name, 'AAAA', by), full = name.replace(/\.$/, '');
    if (!/\.lan$/.test(full)) io.line('Non-authoritative answer:');
    if (!r.list.length) io.line(`*** Can't find ${full}: No answer`);
    [...r.list, ...six.list].forEach((x) => io.line(/^A/.test(x.type) ? `Name:\t${full}\nAddress: ${x.data}` : x.type === 'MX' ? `${full}\tmail exchanger = ${x.data}` : x.type === 'NS' ? `${full}\tnameserver = ${x.data}` : x.type === 'TXT' ? `${full}\ttext = ${x.data}` : `${full}\t${x.type} ${x.data}`));
    io.line();
    if (r.list.length) did(io, full.toLowerCase());
    return 0;
  }

  /* ------------------------------------------------------------------
     Is it there, and how do you get there
     ------------------------------------------------------------------ */
  const three = (ms) => (ms < 1 ? ms.toFixed(3) : ms < 10 ? ms.toFixed(2) : ms < 100 ? ms.toFixed(1) : ms.toFixed(0)), jitter = (ms) => Math.max(0.02, ms * (0.92 + Math.random() * 0.2) + (Math.random() < 0.08 ? ms * 0.6 : 0));
  // this site is really there: a small question to it is a ping of a kind
  const timed = async () => { const t = performance.now(); try { const r = await fetch('/favicon.ico', { method: 'HEAD', cache: 'no-store' }); return r.status ? performance.now() - t : null; } catch { return null; } };
  async function ping(io) {
    const o = {}, rest = [], bad = (text, code = 1) => { throw new Usage(`ping: ${text}\n`, code); }, known = 'c:i:w:W:s:t:I:l:p:Q:S:m:M:T:F:N:e:46abABCdDfhHLnOqrRUvV3';
    for (let i = 0; i < io.args.length; i++) {
      const a = io.args[i];
      if (!/^-./.test(a)) { rest.push(a); continue; }
      for (let j = 1; j < a.length; j++) {
        const k = known.indexOf(a[j]);
        if (k < 0 || a[j] === ':') { io.fds.err.write(`ping: invalid option -- '${a[j]}'\n${PINGHELP}`); return 2; }
        if (known[k + 1] !== ':') { o[a[j]] = true; continue; }
        const v = a.slice(j + 1) || io.args[++i];
        if (v == null) { io.fds.err.write(`ping: option requires an argument -- '${a[j]}'\n${PINGHELP}`); return 2; }
        o[a[j]] = v;
        break;
      }
    }
    if (o.h) { io.fds.err.write(PINGHELP); return 2; }
    if (o.V) { io.line('ping from iputils 20250605\nlibcap: yes, IDN: yes, NLS: yes, error.h: yes, getrandom(): yes, __fpending(): yes'); return 0; }
    for (const [k, least, most] of [['c', 1, '9223372036854775807'], ['w', 0, '2147483647'], ['s', 0, '127992'], ['t', 1, '255']]) if (o[k] != null) { if (!/^-?\d+$/.test(o[k])) bad(`invalid argument: '${o[k]}'`); if (+o[k] < least || +o[k] > +most) bad(`invalid argument: '${o[k]}': out of range: ${least} <= value <= ${most}`); }
    for (const k of ['i', 'W']) if (o[k] != null && !/^\d*\.?\d+$/.test(o[k])) bad(`${k === 'i' ? 'bad timing interval' : 'bad linger time'}: ${o[k]}`);
    const name = rest[0];
    if (!name) bad('usage error: Destination address required');
    if (rest.length > 1) bad('usage error: one destination at a time', 2);
    const to = await lookup(name);
    if (o[6] || to.no) bad(o[6] && !to.no ? (numeric(name) || to.file ? `${name}: Address family for hostname not supported` : 'connect: Network is unreachable') : `${name}: ${to.no}`, 2);
    const each = o.i != null ? +o.i * 1000 : 1000, size = +(o.s ?? 56), first = went(to.ip, name), label = numeric(name) || o.n ? null : nameOf(to.ip) || (NET.names.has(to.ip) ? null : null);
    if (first.no === 'net') bad('connect: Network is unreachable', 2);
    io.line(`PING ${name} (${to.ip}) ${size}(${size + 28}) bytes of data.`);
    if (each < 2 && !isRoot()) bad('cannot flood, minimal interval for user must be >= 2 ms, use -i 0.002 (or higher)', 2);
    const start = clock(), times = [], real = to.name?.toLowerCase() === SITE && first.at?.site, shown = label || (first.at?.site && REAL[first.at.site] && !/^example|^www/.test(first.at.site) && !numeric(name) && !o.n ? first.at.site : null);
    let sent = 0, lost = 0, failed = 0, last = start, cut = false; // cut: with Ctrl+C, and the ^C is on a line already
    await until(io, async (hold, over1) => {
      let done = false;
      over1.then(() => { done = cut = true; });
      for (let seq = 1; !done && !(o.c && seq > +o.c); seq++) {
        const at = clock(), r = went(to.ip, name);
        sent++;
        last = at;
        const local = r.local || lets(m1, 'out', 'icmp', 0, to.ip) === 'allow';
        if (r.no === 'net' || !local) { io.fds.err.write(`ping: sendmsg: ${r.no ? 'Network is unreachable' : 'Operation not permitted'}\n`); lost++; } else if (r.no) {
          if (r.no === 'host') { await hold(nap2(Math.min(each, 1000))); if (done) break; if (!o.q) io.line(`From ${r.src} icmp_seq=${seq} Destination Host Unreachable`); failed++; } else await hold(nap2(o.c && seq === +o.c ? Math.min(+(o.W ?? 2) * 1000, 4000) : 0));
          lost++;
        } else {
          const ms = (real && await hold(timed())) || jitter(r.ms), ttl = r.ttl;
          if (!real) await hold(nap2(ms));
          if (done) { sent--; break; }
          if (+(o.t ?? 64) <= (r.hops ?? 0)) { const h = hopsTo(to.ip)[+o.t - 1]; if (!o.q) io.line(`From ${h.name && !o.n ? `${h.name} (${h.ip})` : h.ip} icmp_seq=${seq} Time to live exceeded`); failed++; lost++; } else {
            times.push(ms);
            if (!o.q) io.line(`${o.D ? `[${(clock() / 1000).toFixed(6)}] ` : ''}${size + 8} bytes from ${shown ? `${shown} (${to.ip})` : to.ip}: icmp_seq=${seq} ttl=${ttl}${size >= 16 ? ` time=${three(ms)} ms` : ''}`);
          }
        }
        if (o.w && clock() - start >= +o.w * 1000) break;
        if (o.c && seq === +o.c) break;
        const rest1 = Math.max(0, at + each - clock());
        if (o.w && clock() + rest1 - start >= +o.w * 1000) { await hold(nap2(Math.max(0, start + +o.w * 1000 - clock()))); break; }
        await hold(nap2(rest1));
      }
    });
    const n = times.length, avg = times.reduce((s, t) => s + t, 0) / (n || 1), dev = Math.sqrt(Math.max(0, times.reduce((s, t) => s + t * t, 0) / (n || 1) - avg * avg)), f = (x) => x.toFixed(3);
    io.line(`${cut ? '' : '\n'}--- ${name} ping statistics ---\n${sent} packets transmitted, ${n} received${failed ? `, +${failed} errors` : ''}, ${sent ? +((100 * (sent - n)) / sent).toFixed(4) : 0}% packet loss, time ${Math.max(0, last - start)}ms`);
    io.line(n ? `rtt min/avg/max/mdev = ${f(Math.min(...times))}/${f(avg)}/${f(Math.max(...times))}/${f(dev)} ms` : failed > 1 ? `pipe ${Math.min(failed, 3)}` : '');
    if (n) did(io, `ping ${name.toLowerCase()}`);
    return n && !(o.w && o.c && n < +o.c) ? 0 : 1;
  }
  const nap2 = (ms) => new Promise((yes) => { setTimeout(yes, ms); });
  const PINGHELP = '\nUsage\n  ping [options] <destination>\n\nOptions:\n  <destination>      DNS name or IP address\n  -c <count>         stop after <count> replies\n  -D                 print timestamps\n  -h                 print help and exit\n  -i <interval>      seconds between sending each packet\n  -n                 no reverse DNS name resolution, override -H\n  -q                 quiet output\n  -s <size>          use <size> as number of data bytes to be sent\n  -t <ttl>           define time to live\n  -V                 print version and exit\n  -w <deadline>      reply wait <deadline> in seconds\n  -W <timeout>       time to wait for response\n\nFor more details see ping(8).\n';
  // the routers on the way: yours, those of a provider that was made up, and the other end
  function hopsTo(ip1) {
    const r = reach(ip1);
    if (r.local || r.no === 'net') return r.local ? [{ ip: ip1, name: nameOf(ip1) || HOST, ms: 0.03 }] : [];
    if (!r.via) return r.no ? [null] : [{ ip: ip1, name: nameOf(ip1), ms: r.ms }];
    if (r.no && holder(r.via) !== undefined) return [null];
    const h = hash(ip1), n = r.hops || 6, mid = Array.from({ length: n - 2 }, (_, i) => (i === 2 && h % 3 === 0 ? null : { ip: i === 0 ? '198.51.100.1' : `${RANGES[(h + i) % 3]}${200 + ((h >> i) % 50)}`, name: i < 2 ? ['gw.isp.example', `core${1 + (h % 4)}.isp.example`][i] : '', ms: 3 + ((r.ms || 12) - 3) * ((i + 1) / n) }));
    return [{ ip: ROUTER, name: 'router.lan', ms: 0.5 }, ...mid, r.no ? null : { ip: ip1, name: nameOf(ip1) || (NET.names.get(ip1) !== undefined && REAL[NET.names.get(ip1)] && /^\d/.test(ip1) && !CF.A.includes(ip1) ? NET.names.get(ip1) : ''), ms: r.ms }];
  }
  async function traceroute(io) {
    if (!io.args.length) { io.out('Usage:\n  traceroute [ -46n ] [ -m max_ttl ] [ -q nqueries ] [ -w wait ] host [ packetlen ]\n'); return 0; }
    const [o, [name]] = io.opts('46nIFTUm:q:w:f:p:N:z:', { 'max-hops': 'm', queries: 'q', wait: 'w', icmp: 'I', tcp: 'T' }), to = await lookup(name || ''), most = +(o.m || 30), probes = Math.min(10, +(o.q || 3));
    if (to.no) { io.fds.err.write(`${name}: ${to.no}\nCannot handle "host" cmdline arg \`${name}' on position 1 (argc ${io.args.indexOf(name) + 1})\n`); return 2; }
    io.line(`traceroute to ${name} (${to.ip}), ${most} hops max, 60 byte packets`);
    if (went(to.ip, name).no === 'net') { io.fds.err.write('connect: Network is unreachable\n'); return 1; }
    const hops = hopsTo(to.ip), end = hops[hops.length - 1] ? hops.length : most;
    for (let i = 0; i < Math.min(end, most); i++) {
      const h = hops[i];
      io.out(`${String(i + 1).padStart(2)}  `);
      if (!h) { for (let k = 0; k < probes; k++) { await nap(i < hops.length - 1 ? 260 : 120); io.out(`${k ? ' ' : ''}*`); } io.line(); continue; }
      await nap(Math.min(400, h.ms * 2));
      io.line(`${o.n ? h.ip : `${h.name || h.ip} (${h.ip})`}${Array.from({ length: probes }, () => `  ${jitter(h.ms).toFixed(3)} ms`).join('')}`);
    }
    did(io, `trace ${name.toLowerCase()}`);
    return 0;
  }
  const isoOf = (at) => { const d = new Date(at), z = -d.getTimezoneOffset(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}${z < 0 ? '-' : '+'}${p2(Math.floor(Math.abs(z) / 60))}${p2(Math.abs(z) % 60)}`; };
  async function mtr(io) {
    const [o, [name = 'localhost']] = io.opts('46nrwbc:i:m:s:uTt', { report: 'r', 'report-wide': 'w', 'report-cycles': 'c', 'no-dns': 'n', interval: 'i', curses: 't' }), to = await lookup(name), each = Math.max(0.1, +(o.i || 1)) * 1000;
    if (to.no) { io.fds.err.write(`mtr: Failed to resolve host: ${name}: ${to.no}\n`); return 1; }
    let bare = o.n;
    const rows = hopsTo(to.ip).map((h) => ({ h, sent: 0, got: [], last: 0 })), round = () => { went(to.ip, name); rows.forEach((x) => { x.sent++; if (x.h && Math.random() > 0.004) { x.last = jitter(x.h.ms); x.got.push(x.last); } }); }, label = (x) => (!x.h ? '' : bare ? x.h.ip : x.h.name || x.h.ip);
    if (!rows.length) { io.fds.err.write('mtr: Unable to get a route to the host\n'); return 1; }
    const stats = (x) => { const n = x.got.length, avg = x.got.reduce((s, t) => s + t, 0) / (n || 1), dev = Math.sqrt(x.got.reduce((s, t) => s + (t - avg) ** 2, 0) / (n || 1)); return `${`${(100 * (1 - n / x.sent)).toFixed(1)}%`.padStart(6)}${String(x.sent).padStart(6)}${[x.last, avg, Math.min(...x.got), Math.max(...x.got), dev].map((v, i) => (n ? v : 0).toFixed(1).padStart(i ? 6 : 7)).join('')}`; };
    if (o.r || o.w || !io.tty || !inside.host.screen) {
      const start = clock(), n = +(o.c || 10);
      for (let i = 0; i < n; i++) { round(); await nap(i < n - 1 ? each : 300); }
      const w = o.w ? Math.max(4 + HOST.length, ...rows.map((x) => label(x).length)) : 27;
      io.line(`Start: ${isoOf(start)}\nHOST: ${HOST.padEnd(w + (o.w ? 1 : 0))} Loss%   Snt   Last   Avg  Best  Wrst StDev`);
      rows.forEach((x, i) => io.line(`${String(i + 1).padStart(3)}.|-- ${(x.h ? label(x) : '???').padEnd(w - (o.w ? 1 : 2)).slice(0, o.w ? 99 : 25)} ${x.h ? stats(x) : `${'100.0'.padStart(5)}${String(x.sent).padStart(6)}${'0.0'.padStart(7)}${'0.0'.padStart(6).repeat(4)}`}`));
      did(io, `trace ${name.toLowerCase()}`);
      return 0;
    }
    if (!isFront(inside.task)) { inside.stopJob(inside.task.job); await away(); }
    const screen = inside.host.screen(false, 'qpnrh');
    did(io, `trace ${name.toLowerCase()}`);
    try {
      screen.type?.();
      for (let next = clock(), left = false, paused = false, help = false; !left;) {
        const [across, down] = screen.size();
        if (!paused && !help && clock() >= next) { round(); next = clock() + each; }
        const title = ' My traceroute  [v0.96]', pad = Math.max(12, across - 51), row = (n, t, s) => `${String(n).padStart(2)}. ${t}`.slice(0, pad).padEnd(pad) + s, b = (t) => T('1', t);
        const l = [`${' '.repeat(Math.max(0, Math.floor((across - title.length) / 2)))}${b(title)}`, `${HOST} (${way(to.ip)?.src || '0.0.0.0'}) -> ${name} (${to.ip})`.padEnd(Math.max(0, across - 25)).slice(0, across > 62 ? across - 25 : across) + (across > 62 ? isoOf(clock()).padStart(24) : ''), `Keys:  ${b('H')}elp   ${b('D')}isplay mode   ${b('R')}estart statistics   ${b('q')}uit`, across > 50 ? `${' '.repeat(pad)}${b('  Packets               Pings')}` : '', b(`${' Host'.padEnd(pad)} Loss%   Snt   Last   Avg  Best  Wrst StDev`)];
        rows.slice(0, down - 6).forEach((x, i) => l.push(row(i + 1, x.h ? label(x) : '(waiting for reply)', x.h ? stats(x) : '')));
        if (paused) l.push('', 'Press any key to continue...');
        if (help) l.splice(0, l.length, 'Command:', '  ?|h     help', '  p       pause (SPACE to resume)', '  n       toggle DNS on/off', '  r       reset all counters', '  q       quit', '', ' press any key to go back...');
        screen.draw(`${l.map((s) => s.trimEnd()).join('\n')}\n`);
        const key = await away(() => screen.key(paused || help ? 0 : Math.max(20, next - clock())));
        if (help) { help = !key; continue; }
        if (key === 'q') left = true; else if (/^[h?]$/.test(key || '')) help = true; else if (key === 'n') bare = !bare; else if (key === 'r') rows.forEach((x) => { x.sent = 0; x.got = []; round(); }); else if (key === 'p') paused = true; else if (key) paused = false;
      }
    } finally { screen.close(); }
    return 0;
  }

  /* ------------------------------------------------------------------
     What listens, and who talks to whom. It all comes from the processes that are running
     ------------------------------------------------------------------ */
  const PORTS = { 20: 'ftp-data', 21: 'ftp', 22: 'ssh', 23: 'telnet', 25: 'smtp', 53: 'domain', 67: 'bootps', 68: 'bootpc', 80: 'http', 110: 'pop3', 123: 'ntp', 143: 'imap', 443: 'https', 631: 'ipp', 993: 'imaps', 995: 'pop3s', 2222: 'EtherNet-IP-1', 3000: 'hbci', 3306: 'mysql', 5000: 'commplex-main', 5432: 'postgresql', 8000: 'irdmi', 8080: 'http-alt', 8443: 'pcsync-https', 8888: 'ddi-tcp-1' }, portOf = (s) => (/^\d+$/.test(s) ? +s : +(Object.entries(PORTS).find(([, n]) => n === s) || [NaN])[0]);
  const talks = new Map(); // what firefox has open, so that it stays the same for a while
  function sockets() {
    const out = [], add = (p, s) => out.push({ p, state: s.listen ? 'LISTEN' : s.proto === 'udp' ? 'UNCONN' : 'ESTAB', rq: 0, sq: s.listen || 0, to: s.v6 ? '[::]' : '0.0.0.0', tport: '*', ...s });
    for (const p of procs.values()) {
      const n = comm(p);
      (p.sockets || []).forEach((s) => add(p, s));
      if (p.task) continue;
      if (n === 'sshd') (m1.sshd?.ports || [22]).forEach((port, i, all) => [['0.0.0.0', 0], ['[::]', 1]].forEach(([a, k]) => add(p, { proto: 'tcp', listen: 128, ip: a, v6: !!k, port, fd: 6 + 2 * (all.length - 1 - i) + k })));
      else if (n === 'cupsd') [['127.0.0.1', 0], ['[::1]', 1]].forEach(([a, k]) => add(p, { proto: 'tcp', listen: 5, ip: a, v6: !!k, port: 631, fd: 7 + k }));
      else if (n === 'systemd-network' && card.up && card.addrs.some((a) => a.dynamic)) add(p, { proto: 'udp', ip: `${IP}%${NIC}`, port: 68, fd: 21 });
      else if (n === 'python3' && /http\.server/.test(p.args.join(' '))) add(p, { proto: 'tcp', listen: 5, ip: '0.0.0.0', port: +p.args[3] || 8000, fd: 3, web: (p.web ||= littleServer('/home/mark/learn-linux', 1000)) });
      else if (n === 'firefox' && v4(card) && card.up && !p.halt) { if (!talks.size) ['www.mozilla.org', 'www.wikipedia.org', 'archlinux.org'].forEach((s, i) => talks.set(addressOf(s), [nextPort(), 91 + i * 14])); talks.forEach(([port, fd], a) => add(p, { proto: 'tcp', ip: v4(card), port, to: a, tport: 443, fd })); }
    }
    return out;
  }
  const taken = (port) => sockets().some((s) => s.proto === 'tcp' && s.listen && s.port === port);
  async function ss(io) {
    const o = {}, rest = [], LONG = { tcp: 't', udp: 'u', listening: 'l', all: 'a', numeric: 'n', processes: 'p', ipv4: '4', ipv6: '6', 'no-header': 'H', summary: 's', extended: 'e', options: 'o', info: 'i', memory: 'm', resolve: 'r', unix: 'x' };
    for (const a of io.args) {
      if (a === '--help' || a === '-h') { io.out(`Usage: ss [ OPTIONS ]\n       ss [ OPTIONS ] [ FILTER ]\n   -n, --numeric       don't resolve service names\n   -a, --all           display all sockets\n   -l, --listening     display listening sockets\n   -p, --processes     show process using socket\n   -s, --summary       show socket usage summary\n   -4, --ipv4          display only IP version 4 sockets\n   -6, --ipv6          display only IP version 6 sockets\n   -t, --tcp           display only TCP sockets\n   -u, --udp           display only UDP sockets\n   -H, --no-header     Suppress header line\n\n       FILTER := [ state STATE-FILTER ] [ EXPRESSION ]\n`); return 0; }
      if (a.startsWith('--')) { const k = LONG[a.slice(2)]; if (!k) { io.fds.err.write(`ss: unrecognized option '${a}'\n`); return 255; } o[k] = true; } else if (/^-./.test(a)) { for (const c of a.slice(1)) { if (!/[tulanp46Hseoimrx]/.test(c)) { io.fds.err.write(`ss: invalid option -- '${c}'\n`); return 255; } o[c] = true; } } else rest.push(...a.split(/\s+/));
    }
    const all = sockets().filter((s) => /^(tcp|udp)$/.test(s.proto)), est = all.filter((s) => s.state === 'ESTAB').length;
    if (o.s) { const c = (proto, six) => all.filter((s) => s.proto === proto && (six == null || !!s.v6 === six)).length, line = (n, a, b, d) => `${n}\t  ${String(a).padEnd(9)} ${String(b).padEnd(9)} ${String(d).padEnd(9)}`; io.line(`Total: ${all.length + 141}\nTCP:   ${c('tcp') + 4} (estab ${est}, closed 4, orphaned 0, timewait 4)\n\nTransport Total     IP        IPv6\n${line('RAW', 1, 0, 1)}\n${line('UDP', c('udp'), c('udp', false), c('udp', true))}\n${line('TCP', c('tcp'), c('tcp', false), c('tcp', true))}\n${line('INET', all.length + 1, c('tcp', false) + c('udp', false), c('tcp', true) + 1)}\n${line('FRAG', 0, 0, 0)}\n`); return 0; }
    // state established dst :443 sport = :ssh …
    let states = o.a ? null : o.l ? ['LISTEN', 'UNCONN'] : ['ESTAB'], one = false;
    const tests = [];
    for (let i = 0; i < rest.length; i++) {
      const w = rest[i];
      if (w === 'state') { const s = rest[++i] || '', k = { established: ['ESTAB'], listening: ['LISTEN'], listen: ['LISTEN'], all: null, connected: ['ESTAB'], unconnected: ['UNCONN'] }[s.toLowerCase()]; if (k === undefined && !/^(syn-sent|syn-recv|fin-wait-[12]|time-wait|closed?|close-wait|last-ack|closing|bucket|big|synchronized)$/i.test(s)) { io.fds.err.write(`ss: wrong state name: ${s}\n`); return 255; } states = k === undefined ? [] : k; one = s !== 'all'; continue; }
      if (/^(and|&&|\(|\)|exclude)$/.test(w)) continue;
      if (/^[sd]port$/.test(w)) { const op = /^(=|==|!=|eq|ne|neq|>|<|>=|<=|ge|le|gt|lt)$/.test(rest[i + 1]) ? rest[++i] : '=', p = portOf((rest[++i] || '').replace(/^:/, '')), side = w[0] === 's' ? 'port' : 'tport'; tests.push((s) => { const v = +s[side]; return { '!=': v !== p, ne: v !== p, neq: v !== p, '>': v > p, gt: v > p, '<': v < p, lt: v < p, '>=': v >= p, ge: v >= p, '<=': v <= p, le: v <= p }[op] ?? v === p; }); continue; }
      const side = w === 'src' || w === 'dst' ? (i++, w) : 'dst', v = (rest[i] || '').replace(/^=/, ''), [, addr, port] = v.match(/^(.*?)(?::([\w-]+))?$/), a = addr && !numeric(addr.split('/')[0]) ? (await lookup(addr)).ip : addr;
      if (addr && !a) { io.fds.err.write(`Error: an inet prefix is expected rather than "${addr}".\nCannot parse dst/src address.\n`); return 1; }
      tests.push((s) => { const [ip1, p] = side === 'src' ? [s.ip.replace(/%.*/, ''), s.port] : [s.to, s.tport]; return (!a || (numeric(ip1) && within(ip1, a))) && (!port || +p === portOf(port)); });
    }
    const kinds = ['udp', 'tcp'].filter((k) => (o.t || o.u ? o[k[0]] : true)), list = all.filter((s) => kinds.includes(s.proto) && (!states || states.includes(s.state)) && (o[4] || o[6] ? (o[6] ? s.v6 : !s.v6) : true) && tests.every((t) => t(s)));
    list.sort((a, b) => kinds.indexOf(a.proto) - kinds.indexOf(b.proto) || +!!a.v6 - +!!b.v6 || (a.state === 'ESTAB') - (b.state === 'ESTAB') || a.port - b.port);
    const port = (n) => (n === '*' || o.n ? String(n) : PORTS[n] || String(n)), uid = inside.sh.uid, who = (s) => (!uid || s.p.uid === uid ? ` users:(("${comm(s.p)}",pid=${s.p.pid},fd=${s.fd || 3}))` : '');
    const single = one && states?.length === 1, cols = [[kinds.length > 1 && 'Netid', (s) => s.proto, ''], [!single && 'State', (s) => s.state, ' '], ['Recv-Q', (s) => String(s.rq).padEnd(6), ' '], ['Send-Q', (s) => String(s.sq).padEnd(6), ' '], ['Local Address:', (s) => `${s.ip}:`, ' ', true], ['Port', (s) => port(s.port), ''], ['Peer Address:', (s) => `${s.to}:`, ' ', true], ['Port', (s) => port(s.tport), ''], [o.p && 'Process', who, '']].filter((c) => c[0]);
    const rows = [...(o.H ? [] : [cols.map((c) => c[0])]), ...list.map((s) => cols.map((c) => c[1](s)))];
    if (!rows.length) return 0;
    const width = cols.map((c, i) => Math.max(...rows.map((r) => r[i].length)) + (i ? c[2].length : 0)), full = wide(), breaks = new Set(), total = width.slice(0, o.p ? -1 : undefined).reduce((n, w) => n + w, 0);
    if (io.tty && full >= total) { // the room there is gets shared out, and what doesn't fit goes on a line of its own
      for (let i = 0, from = 0, sum = 0; i < width.length; i++) {
        width[i] = Math.min(width[i], full);
        sum += width[i];
        if (i < width.length - 1 && sum < full) continue;
        if (sum > full && i > from) { sum -= width[i]; i--; }
        const n = i - from + 1, pad = full - sum;
        for (let k = i, extra = pad % n; k >= from; k--, extra--) width[k] += Math.floor(pad / n) + (extra > 0 ? 1 : 0);
        breaks.add(i);
        from = i + 1;
        sum = 0;
      }
    }
    for (const r of rows) {
      let out = '';
      r.forEach((t, i) => { const [, , gap, right] = cols[i], lead = i ? gap : ''; out += right ? lead + t.padStart(width[i] - lead.length) : i === r.length - 1 ? lead + t : (lead + t).padEnd(width[i]); if (breaks.has(i) && i < r.length - 1) out = `${out.trimEnd()}\n`; });
      io.line(io.tty ? out.trimEnd() : out);
    }
    if (list.some((s) => s.listen)) did(io, list.some((s) => o.p && s.listen && s.p.uid === 0 && who(s)) ? 'owners' : 'listening');
    return 0;
  }

  /* ------------------------------------------------------------------
     The web: Python's little server, the sites out there, and curl and wget to fetch from them
     ------------------------------------------------------------------ */
  const asUser = (uid, cwd, what) => asTop(() => { const { sh } = inside, was = [sh.uid, sh.cwd]; Object.assign(sh, { uid, cwd }); try { return what(); } finally { [sh.uid, sh.cwd] = was; } })();
  const TYPE = { txt: 'text/plain', log: 'text/plain', conf: 'text/plain', md: 'text/markdown', py: 'text/x-python', sh: 'application/x-sh', html: 'text/html', htm: 'text/html', css: 'text/css', js: 'text/javascript', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml', pdf: 'application/pdf', tar: 'application/x-tar', zip: 'application/zip', csv: 'text/csv', xml: 'text/xml' }, typeOf = (name) => TYPE[name.replace(/^.*\./, '').toLowerCase()] || 'application/octet-stream';
  const html = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), link1 = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`).replace(/%2F/g, '/'), bytesOf = (s) => sizeOf({ type: '-', data: s });
  const page1 = (title, body, pad) => `<!DOCTYPE HTML>\n<html lang="en">\n${pad ? body : `<head>\n<meta charset="utf-8">\n<style type="text/css">\n:root {\ncolor-scheme: light dark;\n}\n</style>\n<title>${title}</title>\n</head>\n<body>\n${body}</body>\n`}</html>\n`;
  // python3 -m http.server: what is in a directory, for whoever asks. log: where it writes down who did
  function littleServer(dir, uid, log = () => {}) {
    return ({ method, path, from }) => asUser(uid, '/', () => {
      const day = new Date(clock()), stamp = `${p2(day.getDate())}/${MONTHS[day.getMonth()]}/${day.getFullYear()} ${p2(day.getHours())}:${p2(day.getMinutes())}:${p2(day.getSeconds())}`, note = (t) => log(`${from} - - [${stamp}] ${t}\n`);
      const answer = (status, reason, more, body = '', size = bytesOf(body)) => { note(`"${method} ${path} HTTP/1.1" ${status} -`); return { status, reason, version: 'HTTP/1.0', headers: [['Server', 'SimpleHTTP/0.6 Python/3.14.10'], ['Date', day.toUTCString()], ...more.map(([k, v]) => [k, v ?? String(size)])], body, size }; };
      const error = (status, message, why) => { note(`code ${status}, message ${message}`); return answer(status, message, [['Connection', 'close'], ['Content-Type', 'text/html;charset=utf-8'], ['Content-Length']], page1('', `    <head>\n        <meta charset="utf-8">\n        <style type="text/css">\n            :root {\n                color-scheme: light dark;\n            }\n        </style>\n        <title>Error response</title>\n    </head>\n    <body>\n        <h1>Error response</h1>\n        <p>Error code: ${status}</p>\n        <p>Message: ${html(message)}.</p>\n        <p>Error code explanation: ${status} - ${why}.</p>\n    </body>\n`, true)); };
      if (!/^(GET|HEAD)$/.test(method)) return error(501, `Unsupported method ('${method}')`, 'Server does not support this operation');
      let asked = path.replace(/[?#].*$/, ''), n = null;
      try { asked = decodeURIComponent(asked); } catch { /* as it is */ }
      const parts = asked.split('/').filter((p) => p && p !== '.').reduce((l, p) => { if (p === '..') l.pop(); else l.push(p); return l; }, []), full = `${dir}/${parts.join('/')}`, none = () => error(404, 'File not found', 'Nothing matches the given URI');
      try { n = get(full); } catch { return none(); }
      if (n.type === 'd') {
        if (!path.replace(/[?#].*$/, '').endsWith('/')) return answer(301, 'Moved Permanently', [['Location', `${path.replace(/[?#].*$/, '')}/`], ['Content-Length']]);
        const index = ['index.html', 'index.htm'].find((k) => { try { return get(`${full}/${k}`).type === '-'; } catch { return false; } });
        if (index) n = get(`${full}/${index}`); else {
          if (!can(n, 4)) return error(404, 'No permission to list directory', 'Nothing matches the given URI');
          const list = [...n.kids].sort(([a], [b]) => (a.toLowerCase() < b.toLowerCase() ? -1 : 1)).map(([k, x]) => { let d = false; try { d = get(`${full}/${k}`).type === 'd'; } catch { /* a link to nothing */ } return `<li><a href="${link1(k)}${d ? '/' : ''}">${html(k)}${x.type === 'l' ? '@' : d ? '/' : ''}</a></li>\n`; }).join(''), title = `Directory listing for ${html(asked)}`;
          return answer(200, 'OK', [['Content-type', 'text/html; charset=utf-8'], ['Content-Length']], page1(title, `<h1>${title}</h1>\n<hr>\n<ul>\n${list}</ul>\n<hr>\n`));
        }
      }
      if (/\/$/.test(asked) && !/index\.html?$/.test(asked) && parts.length && get(full).type !== 'd') return none();
      if (!can(n, 4)) return none();
      return answer(200, 'OK', [['Content-type', typeOf(parts[parts.length - 1] || 'index.html')], ['Content-Length'], ['Last-Modified', new Date(n.at).toUTCString()]], n.data || '', sizeOf(n));
    });
  }
  async function python(io) {
    const [first, name, ...rest] = io.args, usage = 'usage: python3 -m http.server [-h] [-b ADDRESS] [-d DIRECTORY] [port]\n', no = (text, code) => { io.fds.err.write(text); return code; };
    if (/^(-V|--version)$/.test(first || '')) { io.line('Python 3.14.10'); return 0; }
    if (first === '-m' && name === 'json.tool') { const t = rest[0] ? inside.at(rest[0])?.data : await io.stdin(); try { io.line(JSON.stringify(JSON.parse(t || ''), null, 4)); return 0; } catch { return no('Expecting value: line 1 column 1 (char 0)\n', 1); } }
    if (first === '-m' && name && name !== 'http.server') return no(`/usr/bin/python3: ${/^(venv|pip|timeit|unittest|this|pdb|calendar)$/.test(name) ? `${name} isn’t in this practice shell. It has http.server and json.tool` : `No module named ${name}`}\n`, 1);
    if (first !== '-m') { const n = first && inside.at(first); if (first && !n) return no(`python3: can't open file '${first[0] === '/' ? first : `${inside.sh.cwd === '/' ? '' : inside.sh.cwd}/${first}`}': [Errno 2] No such file or directory\n`, 2); return no('python3: this practice shell only has its web server: python3 -m http.server\n', 1); }
    let dir = '.', bind = '0.0.0.0', port = 8000;
    for (let i = 0; i < rest.length; i++) { const a = rest[i], v = () => (a.includes('=') ? a.split('=')[1] : rest[++i]); if (/^(-h|--help)$/.test(a)) { io.out(`${usage}\npositional arguments:\n  port                  bind to this port (default: 8000)\n\noptions:\n  -h, --help            show this help message and exit\n  -b, --bind ADDRESS    bind to this address (default: all interfaces)\n  -d, --directory DIRECTORY\n                        serve this directory (default: current directory)\n`); return 0; } if (/^(-d|--directory)/.test(a)) dir = v(); else if (/^(-b|--bind)/.test(a)) bind = v(); else if (/^\d+$/.test(a)) port = +a; else return no(`${usage}python3 -m http.server: error: ${a[0] === '-' ? `unrecognized arguments: ${a}` : `argument port: invalid int value: '${a}'`}\n`, 2); }
    const fail1 = (text) => no(`Traceback (most recent call last):\n  File "/usr/lib/python3.14/http/server.py", line 1436, in <module>\n    test(\n  File "/usr/lib/python3.14/socketserver.py", line 478, in server_bind\n    self.socket.bind(self.server_address)\n${text}\n`, 1), addr = bind === 'localhost' ? '127.0.0.1' : bind;
    if (port > 65535) return fail1('OverflowError: bind(): port must be 0-65535.');
    if (port < 1024 && !isRoot()) return fail1('PermissionError: [Errno 13] Permission denied');
    if (taken(port)) return fail1('OSError: [Errno 98] Address already in use');
    if (addr !== '0.0.0.0' && !mine(addr)) return fail1('OSError: [Errno 99] Cannot assign requested address');
    const p = me1(), serve = littleServer(inside.absolute(dir), inside.sh.uid, (t) => { try { io.fds.err.write(t); } catch { /* nobody reads it any more */ } });
    p.sockets = [{ proto: 'tcp', listen: 5, ip: addr, port, fd: 3, web: serve }];
    const first1 = () => io.line(`Serving HTTP on ${addr} port ${port} (http://${addr}:${port}/) ...`);
    if (io.tty) first1(); // into a file or a pipe it only comes when it ends
    try { await until(io, (hold, over1) => away(over1)); } finally { p.sockets = null; }
    if (!io.tty) first1();
    io.line('Keyboard interrupt received, exiting.');
    return 0;
  }

  // the sites. This one is asked for real, and so is GitHub's API, which the page may ask as well
  const EXAMPLE = '<!doctype html><html lang=en><head><meta charset=utf-8><link rel=icon href=data:,><meta name=viewport content="width=device-width,initial-scale=1"><title>Example Domain</title><style>html{color-scheme:light dark;background:light-dark(#eee,#222)}body{font:16px/1.6 system-ui,sans-serif;max-width:26em;margin:auto;padding:25vh 2em 2em;text-align:center}</style></head><body><p>This domain is for use in documentation examples without needing permission. This is not a service; avoid relying on it for testing and monitoring purposes.</p><script src=/s.js></script></body></html>\n';
  const REASON = { 200: 'OK', 206: 'Partial Content', 301: 'Moved Permanently', 302: 'Found', 304: 'Not Modified', 400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 405: 'Method Not Allowed', 429: 'Too Many Requests', 500: 'Internal Server Error', 502: 'Bad Gateway', 503: 'Service Unavailable' };
  const pretty = (t) => { try { return `${JSON.stringify(JSON.parse(t), null, 2)}\n`; } catch { return t; } }; // GitHub sends it to curl like this
  async function site(name, { scheme, path, method }) {
    const n = name.toLowerCase(), date = ['date', new Date(clock()).toUTCString()], give = (status, headers, body = '', more = {}) => ({ status, reason: REASON[status] || '', version: scheme === 'https' ? 'HTTP/2' : 'HTTP/1.1', headers: [date, ...headers], body, size: bytesOf(body), rate: 2.4e7, ...more });
    if (n === SITE || n === 'api.github.com') {
      const own = n === SITE, clean = path.replace(/[?#].*$/, ''), at = !own ? `https://${n}${path}` : clean === '/' ? '/txt/index.txt' : /^\/[a-z0-9-]+(\/[a-z0-9-]+)*\/?$/.test(clean) ? `/txt${clean.replace(/\/$/, '')}.txt` : clean; // this site has its text for curl in /txt/
      if (!own && scheme === 'http') return give(301, [['location', `https://${n}${path}`], ['content-length', '0']]);
      if (!/^(GET|HEAD)$/.test(method)) return give(own ? 405 : 401, [['content-type', own ? 'text/html' : 'application/json; charset=utf-8']], own ? '<h1>405 Not Allowed</h1>\n' : '{\n  "message": "Requires authentication"\n}\n');
      let r;
      try { r = await fetch(at, { method, cache: 'no-store' }); } catch { return { no: 'timeout' }; }
      const headers = [...r.headers], type = r.headers.get('content-type') || '', text = /^text\/|json|javascript|xml/.test(type), new1 = !own || /^h[23]/.test(performance.getEntriesByType?.('navigation')[0]?.nextHopProtocol || ''), body = method === 'HEAD' ? '' : own && r.status === 404 ? `cd: no such file or directory: ${clean}\n\n  the front page:  curl ${SITE}\n` : text ? await r.text().then((t) => (own ? t : pretty(t))) : '\ufffd\0\x01';
      const named = (k) => (new1 ? k : k.replace(/(^|-)([a-z])/g, (all, a, c) => a + c.toUpperCase()).replace(/^Etag$/, 'ETag'));
      return { status: r.status, reason: REASON[r.status] || r.statusText, version: new1 ? 'HTTP/2' : 'HTTP/1.1', headers: headers.map(([k, v]) => [named(k), v]), body, size: text || method === 'HEAD' ? bytesOf(body) : +r.headers.get('content-length') || 3, rate: 2.4e7, real: true };
    }
    if (/^(www\.)?example\.com$/.test(n)) { const there = /^\/([?#].*)?$/.test(path); return !/^(GET|HEAD)$/.test(method) ? give(405, [['allow', 'GET, HEAD'], ['server', 'cloudflare']]) : give(there ? 200 : 404, [['content-type', 'text/html; charset=utf-8'], ['server', 'cloudflare'], ...(there ? [['last-modified', 'Wed, 23 Dec 2026 16:49:07 GMT'], ['allow', 'GET, HEAD'], ['accept-ranges', 'bytes']] : []), ['cf-cache-status', 'HIT'], ['alt-svc', 'h3=":443"; ma=86400']], EXAMPLE); }
    const said = ['x-made-up', 'yes: this practice shell can\'t reach other sites'];
    if (scheme === 'http' && !/^(8|1|9|149)\.|\.example$/.test(n)) return give(301, [['server', 'practice'], ['content-length', '0'], ['location', `https://${n}${path}`], said]);
    const thing = base(path.replace(/[?#].*$/, '')), big = /\.(iso|zip|gz|xz|bz2|zst|tar|tgz|7z|rar|deb|rpm|exe|dmg|img|bin|AppImage|mp4|mkv|webm|mp3|flac|pdf|jar|whl)$/i.test(thing);
    if (big) { const size = 12e6 + (hash(`${n}${path}`) % 36e6); return give(200, [['content-type', typeOf(thing)], ['content-length', String(size)], ['accept-ranges', 'bytes'], ['server', 'practice'], said], '\ufffd\0made up by the practice shell\n', { size, rate: 9e6 + (hash(n) % 5e6), ranges: true }); }
    const body = method === 'GET' || method === 'HEAD' ? `<!doctype html>\n<title>${html(n)}</title>\n<p>This page was made up. The practice shell can't reach ${html(n)}, only ${SITE}.</p>\n` : `${method} ${path}: thank you. This answer was made up, and what you sent went nowhere.\n`;
    return give(200, [['content-type', `text/${method === 'GET' || method === 'HEAD' ? 'html' : 'plain'}; charset=utf-8`], ['content-length', String(bytesOf(body))], ['server', 'practice'], said], body);
  }
  const address = (url) => { const m = url.match(/^(?:([a-z][a-z0-9+.-]*):\/\/)?(?:[^@/?#]*@)?([^/:?#]*)(?::(\d*))?([/?#][\s\S]*)?$/i); if (!m) return null; const scheme = (m[1] || 'http').toLowerCase(), path = m[4] || '/'; return { given: !!m[1], scheme, host: m[2], port: +m[3] || { https: 443, ftp: 21 }[scheme] || 80, plain: !m[3], path: path[0] === '/' ? path.replace(/#.*/, '') || '/' : `/${path.replace(/#.*/, '')}` }; };
  const written = (u) => `${u.scheme}://${u.host}${u.plain ? '' : `:${u.port}`}${u.path}`;
  // asks for one thing: the answer, or { no } and why there is none. say: what curl -v tells on the way
  async function web(u, { method = 'GET', say = () => {}, limit } = {}) {
    const to = await lookup(u.host), start = clock();
    if (to.no) return { no: 'name', why: to.no };
    say('found', to);
    const r = await dial(to.ip, u.port, u.host, limit), got = { ip: to.ip, src: r.src, after: clock() - start };
    if (r.no) return { ...got, no: r.no };
    say('open', to, r);
    if (r.at.site) {
      if (u.scheme === 'https' ? u.port !== 443 : u.port === 443) return { ...got, no: 'tls' };
      await wait(r);
      const s = await site(numeric(u.host) ? r.at.site : u.host, { ...u, method });
      return { ...got, ...s, host: u.host.toLowerCase() };
    }
    if (u.scheme === 'https') return { ...got, no: 'tls' };
    if (r.sock?.web) return { rate: r.local ? 9e8 : 1.1e8, ...got, ...r.sock.web({ method, path: u.path, from: r.local ? '127.0.0.1' : r.src }) };
    if (r.sock && comm(r.sock.p) === 'cupsd') { const body = '<!DOCTYPE html>\n<html><head><title>Home - CUPS 2.4.21</title></head><body><h1>CUPS</h1></body></html>\n'; return { ...got, status: 200, reason: 'OK', version: 'HTTP/1.1', headers: [['Content-Type', 'text/html; charset=utf-8'], ['Server', 'CUPS/2.4 IPP/2.1'], ['Content-Length', String(bytesOf(body))]], body, size: bytesOf(body), rate: 9e8 }; }
    return { ...got, no: 'odd' };
  }
  function store(path, data, size) { // as a file, in place of what was there
    const n = open(path);
    n.data = data;
    if (size != null && size !== bytesOf(data)) n.size = size;
    return n;
  }
  const binary1 = (s) => /[\0\ufffd]/.test(s);

  /* curl */
  const UNIT = 'kMGTP', six = (n) => { let v = Math.round(n), k = -1; if (v < 100000) return String(v).padStart(6); do { v /= 1024; k++; } while (v >= 1000 && k < 4); return `${v < 100 ? (Math.floor(v * 100) / 100).toFixed(2) : (Math.floor(v * 10) / 10).toFixed(1)}${UNIT[k]}`.padStart(6); }, soon = (s) => (s == null ? '' : `${p2(Math.floor(s / 60))}:${p2(Math.floor(s % 60))}`).padStart(7);
  const CURL = { o: 'output', X: 'request', H: 'header', d: 'data', A: 'user-agent', u: 'user', w: 'write-out', m: 'max-time', e: 'referer', b: 'cookie', c: 'cookie-jar', r: 'range', C: 'continue-at', '': 'data-raw data-binary data-urlencode json url connect-timeout retry retry-delay max-redirs output-dir limit-rate resolve cacert' }, CURLS = { s: 'silent', S: 'show-error', f: 'fail', L: 'location', I: 'head', i: 'show-headers', O: 'remote-name', v: 'verbose', k: 'insecure', '#': 'progress-bar', G: 'get', J: 'remote-header-name', N: 'no-buffer', g: 'globoff', 4: 'ipv4', 6: 'ipv6', V: 'version', h: 'help', n: 'netrc', q: 'disable', 0: 'http1.0', '': 'compressed http1.1 http2 http3 no-progress-meter fail-with-body create-dirs remote-name-all include tlsv1.2 tlsv1.3 no-keepalive' };
  async function curl(io) {
    const o = { header: [], data: [] }, urls = [], outs = [], fail1 = (text, code) => { io.fds.err.write(`curl: ${text}\ncurl: try 'curl --help' for more information\n`); return code; };
    const takes = (w) => Object.values(CURL).some((l) => l.split(' ').includes(w)), flag = (w) => Object.values(CURLS).some((l) => l.split(' ').includes(w)), set = (w, v) => { if (w === 'header') o.header.push(v); else if (/^data|^json$/.test(w)) { o.data.push([w, v]); if (w === 'json') o.header.push('Content-Type: application/json', 'Accept: application/json'); } else if (w === 'output') outs.push(v); else if (w === 'remote-name') outs.push(true); else if (w === 'url') urls.push(v); else o[w === 'include' ? 'show-headers' : w] = v; };
    for (let i = 0; i < io.args.length; i++) {
      const a = io.args[i];
      if (a.startsWith('--') && a.length > 2) { const w = a.slice(2), yes = w.replace(/^no-(?!progress|buffer|keepalive)/, ''); if (takes(w)) { if (io.args[++i] == null) return fail1(`option ${a}: requires parameter`, 2); set(w, io.args[i]); } else if (flag(yes)) set(yes, w === yes); else return fail1(`option ${a}: is unknown`, 2); continue; }
      if (a[0] !== '-' || a === '-') { urls.push(a); continue; }
      for (let j = 1; j < a.length; j++) { if (CURL[a[j]]) { const v = a.slice(j + 1) || io.args[++i]; if (v == null) return fail1(`option ${a}: requires parameter`, 2); set(CURL[a[j]], v); break; } if (!CURLS[a[j]]) return fail1(`option ${a}: is unknown`, 2); set(CURLS[a[j]], true); }
    }
    if (o.version) { io.line(`curl 8.24.0 (${inside.MACHINE}-${HOST === 'pi' ? 'unknown' : 'pc'}-linux-gnu) libcurl/8.24.0 OpenSSL/4.1.1 zlib/1.4 brotli/1.2.1 zstd/1.6.0 nghttp2/1.71.0\nRelease-Date: 2026-12-09\nProtocols: http https`); return 0; }
    if (o.help) { io.out('Usage: curl [options...] <url>\n -d, --data <data>            Post data\n -f, --fail                   Fail fast with no output on HTTP errors\n -I, --head                   Show document info only\n -H, --header <header/@file>  Pass custom header(s) to server\n -h, --help <subject>         Get help for commands\n -o, --output <file>          Write to file instead of stdout\n -O, --remote-name            Write output to file named as remote file\n -i, --show-headers           Show response headers in output\n -L, --location               Follow redirects\n -s, --silent                 Silent mode\n -A, --user-agent <name>      Send User-Agent <name> to server\n -v, --verbose                Make the operation more talkative\n -w, --write-out <format>     Output FORMAT after completion\n -V, --version                Show version number and quit\n'); return 0; }
    if (!urls.length) { io.fds.err.write("curl: try 'curl --help' for more information\n"); return 2; }
    let code = 0;
    for (const [k, url] of urls.entries()) {
      let u = address(url), body = '';
      const oops = (n, text) => { if (!o.silent || o['show-error']) io.fds.err.write(`curl: (${n}) ${text}\n`); code = n; };
      if (!u || !u.host) { oops(3, 'URL rejected: No host part in the URL'); continue; }
      if (!/^https?$/.test(u.scheme)) { oops(1, `Protocol "${u.scheme}" not supported`); continue; }
      for (const [w, v] of o.data) { let t = v; if (v[0] === '@' && w !== 'data-raw') { const n = v === '@-' ? { data: await io.stdin() } : inside.at(v.slice(1)); if (!n) { oops(26, 'Failed to open/read local data from file/application'); t = null; } else t = w === 'data' ? n.data.replace(/[\r\n]/g, '') : n.data; } if (w === 'data-urlencode') t = t.replace(/^([^=]*=)?([\s\S]*)$/, (all, a = '', b) => a + encodeURIComponent(b)); if (t != null) body += (body && w !== 'json' ? '&' : '') + t; }
      if (code === 26) continue;
      if (o.get && body) { u.path += (u.path.includes('?') ? '&' : '?') + body; body = ''; }
      let file1 = outs[Math.min(k, outs.length - 1)] ?? (o['remote-name-all'] ? true : null);
      if (k >= outs.length && outs.length && file1 !== true) file1 = null;
      if (file1 === true) { file1 = decodeURI(u.path.replace(/\?.*/, '')).replace(/^.*\//, ''); if (!file1) { file1 = 'curl_response'; io.fds.err.write('Warning: No remote filename, uses "curl_response"\n'); } }
      if (file1 && o['output-dir']) file1 = `${o['output-dir'].replace(/\/$/, '')}/${file1}`;
      if (file1 === '-') file1 = null;
      const method = o.request || (o.head ? 'HEAD' : body || o.data.length ? 'POST' : 'GET'), quiet = o.silent || o['no-progress-meter'] || (io.tty && !file1), began = clock(), agent = o['user-agent'] ?? 'curl/8.24.0', V = (t) => { if (o.verbose) io.fds.err.write(`${t}\n`); };
      let out = '', r = null, hops = 0, shown = false;
      const bar = (f, got, size, sent, secs, end) => { // the meter
        if (quiet) return;
        if (o['progress-bar']) { const w = Math.max(20, wide() - 7); io.fds.err.write(`\r${'#'.repeat(Math.round(w * f)).padEnd(w)} ${(100 * f).toFixed(1).padStart(5)}%${end ? '\n' : ''}`); return; }
        if (!shown) io.fds.err.write('  % Total    % Received % Xferd  Average Speed  Time    Time    Time   Current\n                                 Dload  Upload  Total   Spent   Left   Speed\n');
        shown = true;
        const pc = String(Math.floor(100 * f)).padStart(3), all = size || 0, rate = secs > 0 ? got / secs : 0, total = rate > 0 && secs >= 1 ? all / rate : null;
        io.fds.err.write(`\r${all + sent ? pc : '  0'} ${six(all + sent)} ${got ? pc : '  0'} ${six(got)} ${sent ? '100' : '  0'} ${six(sent)} ${six(rate)} ${six(secs > 0 ? sent / secs : 0)} ${soon(total)} ${soon(secs >= 1 ? secs : null)} ${soon(total == null || f >= 1 ? null : total - secs)} ${six(secs >= 1 ? rate : 0)}${end ? '\n' : ''}`);
      };
      for (;;) {
        const name = `${u.host}:${u.port}`, tls = u.scheme === 'https';
        r = await web(u, { method, limit: 1000 * Math.min(o['connect-timeout'] ?? Infinity, o['max-time'] ?? Infinity), say: (what, to, d) => {
          if (what === 'found') { if (!numeric(u.host)) V(`* Host ${name} was resolved.\n* IPv6: ${u.host === 'localhost' ? '::1' : '(none)'}\n* IPv4: ${to.ip}`); V(`*   Trying ${to.ip}:${u.port}...`); return; }
          V(`${tls ? '* ALPN: curl offers h2,http/1.1\n* SSL connection using TLSv1.3 / TLS_AES_256_GCM_SHA384 / X25519MLKEM768 / id-ecPublicKey\n' : ''}* Established connection to ${u.host} (${to.ip} port ${u.port}) from ${d.src} port ${nextPort()} `);
          bar(0, 0, 0, 0, 0);
        } });
        if (r.no) break;
        const h2 = r.version === 'HTTP/2', head = (k1, v) => (h2 ? `${k1.toLowerCase()}: ${v}` : `${k1}: ${v}`);
        if (o.verbose) { const heads = [['Host', u.plain ? u.host : name], ['User-Agent', agent], ['Accept', '*/*'], ...o.header.map((h) => h.split(/:\s*/, 2)), ...(body ? [['Content-Length', bytesOf(body)], ...(o.header.some((h) => /^content-type/i.test(h)) ? [] : [['Content-Type', 'application/x-www-form-urlencoded']])] : [])]; V(`${h2 ? '* using HTTP/2\n' : ''}> ${method} ${u.path} ${h2 ? 'HTTP/2' : 'HTTP/1.1'}\n${heads.map((h) => `> ${h[0]}: ${h[1]}`).join('\n')}\n> \n* Request completely sent off`); }
        const top = `${r.version} ${r.status} ${h2 ? '' : r.reason}\n${r.headers.map(([k1, v]) => `${head(k1, v)}\n`).join('')}\n`, on = r.status >= 300 && r.status < 400 && r.headers.find(([k1]) => /^location$/i.test(k1))?.[1];
        V(top.replace(/\n$/, '').split('\n').map((l) => `< ${l}`).join('\n'));
        if (o['show-headers'] || (o.head && method === 'HEAD')) out += top;
        if (!on || !o.location) break;
        if (++hops > +(o['max-redirs'] ?? 50)) { r = { no: 'loop' }; break; }
        V(`* Ignoring the response-body\n* Connection #${hops - 1} to host ${name} left intact\n* Issue another request to this URL: '${on}'`);
        const next = address(/^[a-z]+:\/\//i.test(on) ? on : `${u.scheme}://${u.host}${u.plain ? '' : `:${u.port}`}${on}`);
        u = next;
      }
      const where = `${u.host}:${u.port}`;
      if (r.no) {
        if (shown) io.fds.err.write('\n');
        if (r.no === 'name') oops(6, `Could not resolve host: ${u.host}`); else if (r.no === 'tls') oops(35, 'TLS connect error: error:0A00010B:SSL routines::wrong version number'); else if (r.no === 'odd') oops(1, 'Received HTTP/0.9 when not allowed'); else if (r.no === 'loop') oops(47, `Maximum (${o['max-redirs'] ?? 50}) redirects followed`); else if (r.no === 'timeout' && (o['max-time'] || o['connect-timeout'])) oops(28, +o['connect-timeout'] < (o['max-time'] ?? Infinity) ? `Connection timeout after ${Math.round(o['connect-timeout'] * 1000)} ms` : `Connection timed out after ${r.after} milliseconds`); else oops(r.no === 'timeout' ? 28 : 7, `Failed to connect to ${where} after ${r.after ?? 0} ms: Could not connect to server`);
        continue;
      }
      if (o.fail && r.status >= 400) { if (shown) io.fds.err.write('\n'); oops(22, `The requested URL returned error: ${r.status}`); continue; }
      const size = method === 'HEAD' ? 0 : r.size, need = (size / (r.rate || 1e7)) * 1000;
      let target = null;
      if (file1) try { target = store(file1, '', 0); } catch (e) { if (!(e instanceof Fail)) throw e; io.fds.err.write(`curl: (23) client returned ERROR on write, 0 bytes out of ${size}\n`); code = 23; continue; }
      const start = clock();
      for (let gone = 0; need > 150 && gone < need;) { await nap(Math.min(need - gone, o['progress-bar'] ? 120 : 1000)); gone = clock() - start; if (gone < need) { const got = Math.round((size * gone) / need); if (target) target.size = got; bar(got / size, got, size, bytesOf(body), gone / 1000); } }
      if (o['max-time'] && (clock() - began) / 1000 > +o['max-time']) { oops(28, `Operation timed out after ${clock() - began} milliseconds with ${size} out of ${size} bytes received`); continue; }
      bar(1, size, size, bytesOf(body), Math.max(0.001, (clock() - began) / 1000), true);
      V(`${file1 ? `{ [${size} bytes data]\n` : ''}* Connection #${hops} to host ${where} left intact`);
      const data = method === 'HEAD' ? '' : r.body;
      if (file1) store(file1, out + data, size === bytesOf(data) ? null : size + bytesOf(out)); else if (io.tty && binary1(data)) { io.fds.err.write('Warning: Binary output can mess up your terminal. Use "--output -" to tell curl to\nWarning: output it to your terminal anyway, or consider "--output <FILE>" to\nWarning: save to a file.\n'); code = 23; } else io.out(out + data);
      if (o['write-out']) io.out(o['write-out'].replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/%\{(\w+)\}/g, (all, v) => ({ http_code: r.status, response_code: r.status, time_total: ((clock() - began) / 1000).toFixed(6), size_download: size, url_effective: written(u), url, content_type: r.headers.find(([k1]) => /^content-type$/i.test(k1))?.[1] || '', remote_ip: r.ip, remote_port: u.port, num_redirects: hops, scheme: u.scheme, method, exitcode: 0, http_version: r.version.slice(5) }[v] ?? '')));
      if (r.status < 400) did(io, `${o.head || method === 'HEAD' ? 'headers' : 'page'} ${u.host.toLowerCase()}`);
    }
    return code;
  }

  /* wget */
  const human = (n) => { let v = n, k = 0; while (v >= 1024 && k < 4) { v /= 1024; k++; } return k ? `${v < 10 ? v.toFixed(1) : Math.round(v)}${' KMGT'[k]}` : String(n); }, fast = (n) => { let v = n, k = 0; while (v >= 1024 && k < 3) { v /= 1024; k++; } return `${v >= 99.95 ? Math.round(v) : v >= 9.995 ? v.toFixed(1) : v.toFixed(2)} ${['B', 'KB', 'MB', 'GB'][k]}/s`; };
  async function wget(io) {
    const [o, urls] = io.opts('O:qvcrP:Sl:npkNA:T:t:bi:e:U:w:HmEKx', { 'output-document': 'O', quiet: 'q', continue: 'c', recursive: 'r', 'directory-prefix': 'P', 'server-response': 'S', level: 'l', 'no-parent': '', spider: 'W', 'no-verbose': 'V', 'no-clobber': 'C', 'no-check-certificate': '', timeout: 'T', tries: 't', mirror: 'm', 'user-agent': 'U', 'convert-links': 'k', 'page-requisites': 'p', 'show-progress': 'Y', wait: 'w', 'input-file': 'i', version: 'Z' }), say = (t) => { if (!o.q) io.fds.err.write(t); };
    // -np and -nc are words of their own, and not three options
    if (o.Z) { io.line('GNU Wget 1.25.0 built on linux-gnu.'); return 0; }
    if (o.i) urls.push(...(inside.at(o.i)?.data || '').split(/\s+/).filter(Boolean));
    if (!urls.length) { io.fds.err.write('wget: missing URL\nUsage: wget [OPTION]... [URL]...\n\nTry `wget --help\' for more options.\n'); return 1; }
    const deep = o.r || o.m, brief = io.args.includes('-nv') || o.V, keep = io.args.includes('-nc') || o.C, up = io.args.includes('-np') || io.args.includes('--no-parent'), now = () => { const d = new Date(clock()); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`; }, folder = o.P ? `${o.P.replace(/\/$/, '')}/` : '';
    const exists = (path) => !!inside.at(path), makeWay = (path) => path.split('/').slice(0, -1).reduce((d, p) => { const n = d + p; if (n && !exists(n)) { const w = walk(n); put(w.dir, w.name, fresh('d', { kids: new Map() }, 0o777)); } return `${n}/`; }, '');
    let code = 0, files = 0, total = 0, spent = 0;
    const start = clock();
    async function fetch1(u, again, name, turn = 1) { // gives back the text of what came, or null
      if (o.W && !again && turn < 2) say('Spider mode enabled. Check if remote file exists.\n');
      if (!brief) say(`--${now()}--  ${turn > 1 ? `(try:${String(turn).padStart(2)})  ` : ''}${written(u)}\n`);
      let r = null;
      for (let hops = 0; ; hops++) {
        const to = await lookup(u.host), where = numeric(u.host) ? `${u.host}:${u.port}` : `${u.host} (${u.host})|${to.ip}|:${u.port}`, a = (NET.names.has(to.ip) && REAL[u.host]?.A) || [to.ip];
        if (!numeric(u.host) && !again && !hops && turn < 2) { say(brief ? '' : `Resolving ${u.host} (${u.host})... `); if (to.no) { say(brief ? '' : `failed: ${to.no}.\n`); io.fds.err.write(`wget: unable to resolve host address ${curly(u.host)}\n`); code = 4; return null; } say(brief ? '' : `${a.join(', ')}\n`); }
        if (to.no) { io.fds.err.write(`wget: unable to resolve host address ${curly(u.host)}\n`); code = 4; return null; }
        say(brief ? '' : `Connecting to ${where}... `);
        r = await web(u, { method: o.W ? 'HEAD' : 'GET', limit: 1000 * (+o.T || Infinity) });
        if (r.no && r.no !== 'odd' && r.no !== 'tls') { io.fds.err.write(o.q ? '' : `failed: ${WHY[r.no]}.\n`); if (r.no === 'timeout') { const last = turn >= (+(o.t ?? 20) || Infinity); say(brief ? '' : last ? 'Giving up.\n\n' : 'Retrying.\n\n'); if (!last) { await nap(1000 * Math.min(turn, 10)); return fetch1(u, again, name, turn + 1); } } code = 4; return null; }
        if (r.no === 'tls') { io.fds.err.write('OpenSSL: error:0A00010B:SSL routines::wrong version number\nUnable to establish SSL connection.\n'); code = 4; return null; }
        say(brief ? '' : 'connected.\nHTTP request sent, awaiting response... ');
        if (r.no) { io.fds.err.write('200 No headers, assuming HTTP/0.9\n'); code = 4; return null; }
        const on = r.status >= 300 && r.status < 400 && r.headers.find(([k]) => /^location$/i.test(k))?.[1];
        if (o.S) say(`\n  ${r.version} ${r.status} ${r.reason}\n${r.headers.map(([k, v]) => `  ${k}: ${v}\n`).join('')}`); else if (!brief) say(`${r.status} ${r.reason}\n`);
        if (!on || hops > 20) break;
        say(brief ? '' : `Location: ${on} [following]\n`);
        u = address(/^[a-z]+:\/\//i.test(on) ? on : `${u.scheme}://${u.host}${u.plain ? '' : `:${u.port}`}${on}`);
        say(brief ? '' : `--${now()}--  ${written(u)}\n`);
      }
      if (r.status >= 400) { io.fds.err.write(o.q ? '' : `${brief ? `${written(u)}:\n` : ''}${now()} ERROR ${r.status}: ${r.reason}.\n\n`); code = 8; return null; }
      const type = r.headers.find(([k]) => /^content-type$/i.test(k))?.[1]?.replace(/;.*/, '') || 'text/html', length = `Length: ${r.size}${r.size >= 1024 ? ` (${human(r.size)})` : ''}`;
      if (o.W) { say(`${length} [${type}]\nRemote file exists${/html/.test(type) ? ' and could contain further links,\nbut recursion is disabled -- not retrieving' : ''}.\n\n`); return ''; }
      let to = o.O || folder + (deep ? `${u.host}${u.plain ? '' : `:${u.port}`}${decodeURI(u.path.replace(/\?.*/, ''))}${u.path.endsWith('/') ? 'index.html' : ''}` : name || decodeURI(u.path.replace(/\?.*/, '')).replace(/^.*\//, '') || 'index.html');
      const had = inside.at(to), from = o.c && had && r.ranges ? Math.min(sizeOf(had), r.size) : 0;
      if (o.O !== '-') {
        if (o.c && had && sizeOf(had) >= r.size) { say('\n    The file is already fully retrieved; nothing to do.\n\n'); return had.data; }
        if (had && !o.c && !o.O && !deep) { if (keep) { say(`File ${curly(to)} already there; not retrieving.\n\n`); return had.data; } let i = 1; while (exists(`${to}.${i}`)) i++; to = `${to}.${i}`; }
        makeWay(to);
      }
      if (from) say(brief ? '' : `Length: ${r.size} (${human(r.size)}), ${r.size - from} (${human(r.size - from)}) remaining [${type}]\n`); else if (!brief) say(`${length} [${type}]\n`);
      if (!brief) say(`Saving to: ${curly(o.O === '-' ? 'STDOUT' : to)}\n\n`);
      let n = null;
      if (o.O !== '-') try { n = o.O && files ? Object.assign(open(o.O, true), {}) : store(to, '', 0); } catch (e) { if (!(e instanceof Fail)) throw e; io.fds.err.write(`${to}: ${e.message}\n\nCannot write to ${curly(to)} (${e.message}).\n`); code = 3; return null; }
      const prior = n?.data || '', size = r.size, need = ((size - from) / (r.rate || 1e7)) * 1000, t0 = clock(), W = wide(), space = Math.floor(W / 4), room = Math.max(3, W - space - 40), show = (got, secs, end) => { // the bar, in a terminal
        if (o.q ? !o.Y : brief) return;
        const f = size ? got / size : 1, k = Math.max(0, Math.min(room - 1, Math.floor(room * f) - 1)), was = Math.floor((room * from) / (size || 1)), pace = secs > 0 ? (got - from) / secs : 0, b = base(o.O === '-' ? '-' : to), bar = got ? `${'+'.repeat(was)}${'='.repeat(Math.max(0, k - was))}>` : '', eta = pace && !end ? Math.ceil((size - got) / pace) : 0, mb = (v) => { let x = v, i = 0; while (x >= 1024 && i < 3) { x /= 1024; i++; } return i ? `${x.toFixed(2)}${' KMG'[i]}` : String(v); };
        io.fds.err.write(`\r${b.slice(0, space - 1).padEnd(space)}${`${Math.floor(100 * f)}%`.padStart(4)}[${bar.padEnd(room)}] ${mb(got).padStart(7)}  ${(pace && size > 4096 ? fast(pace).replace(' ', '') : '--.-KB/s').padStart(8)}${(end ? `    in ${secs < 0.05 ? '0' : secs < 9.95 ? secs.toFixed(1) : Math.round(secs)}s` : eta && secs > 1 ? `    eta ${eta}s` : '').padEnd(15)}${end ? '\n\n' : ''}`);
      };
      if (io.fds.err.tty) {
        show(from, 0);
        for (let gone = 0; need > 150 && gone < need;) { await nap(Math.min(200, need - gone)); gone = clock() - t0; if (gone < need) { const got = from + Math.round(((size - from) * gone) / need); if (n) n.size = got; show(got, gone / 1000); } }
      } else await nap(Math.min(8000, need));
      const secs = (clock() - t0) / 1000, pace = secs > 0.02 ? (size - from) / secs : Math.min(r.rate || 1e7, (size - from) / 6e-6 || 1e7);
      if (o.O === '-') io.out(r.body); else { n.data = prior + r.body; if (size !== bytesOf(r.body)) n.size = size; else delete n.size; }
      files++; total += size - from; spent += Math.max(secs, size / (r.rate || 1e7));
      if (io.fds.err.tty) show(size, secs, true); else if (!brief) say(size > 2e6 ? `     0K ........ ........ ........ ........ ........ ........ 100% ${fast(pace).replace(/ (.)B?\/s/, '$1')}=${secs.toFixed(1)}s\n\n` : `${Array.from({ length: Math.max(1, Math.ceil(size / 51200)) }, (_, i) => { const dots = Math.min(50, Math.floor((size - i * 51200) / 1024)), last = (i + 1) * 51200 >= size; return `${String(i * 50).padStart(6)}K ${Array.from({ length: 5 }, (__, d) => '.'.repeat(Math.max(0, Math.min(10, dots - d * 10))).padEnd(10)).join(' ')} ${`${Math.min(100, Math.floor((100 * (i + 1) * 51200) / (size || 1)))}%`.padStart(4)} ${fast(pace).replace(/ (.)B?\/s/, '$1').padStart(5)}${last ? '=0s' : ' 0s'}\n`; }).join('')}\n`);
      if (brief) io.fds.err.write(`${now()} URL:${written(u)} [${size}/${size}] -> "${o.O === '-' ? '-' : to}" [1]\n`); else say(`${now()} (${fast(pace)}) - ${o.O === '-' ? 'written to stdout' : `${curly(to)} saved`} [${size}/${size}]\n\n`);
      did(io, `page ${u.host.toLowerCase()}`);
      return r.body;
    }
    for (const url of urls) {
      let u = address(url);
      if (!u || !u.host) { io.fds.err.write(`${url}: Invalid host name.\n`); code = 1; continue; }
      if (!u.given) { io.fds.err.write(`Prepended http:// to '${url}'\n`); u = address(`http://${url}`); }
      if (!/^https?$/.test(u.scheme)) { io.fds.err.write(`${url}: Unsupported scheme ${curly(u.scheme)}.\n`); code = 1; continue; }
      const text = await fetch1(u, false);
      if (!deep || text == null) continue;
      const seen1 = new Set([u.path]), top = u.path.replace(/[^/]*$/, ''), queue = [[u.path, text, 1]];
      if (!up || files) for (let first = true; queue.length && files < 200;) {
        const [at, body, level] = queue.shift();
        for (const [, ref] of body.matchAll(/(?:href|src)="?([^"\s>]+)/g)) {
          if (/^[a-z]+:|^#|^\/\//i.test(ref)) continue;
          const path = ref[0] === '/' ? ref : at.replace(/[^/]*$/, '') + ref;
          if (seen1.has(path) || (up && !path.startsWith(top)) || level > +(o.l || 5)) continue;
          seen1.add(path);
          if (first) { first = false; if (r1(u)) { say('Loading robots.txt; please ignore errors.\n'); await fetch1({ ...u, path: '/robots.txt' }, true); if (code === 8) code = 0; } }
          const more = await fetch1({ ...u, path }, true);
          if (more && path.endsWith('/')) queue.push([path, more, level + 1]);
        }
      }
    }
    if (deep && files) say(`FINISHED --${now()}--\nTotal wall clock time: ${((clock() - start) / 1000).toFixed(3).replace(/0+$/, '').replace(/\.$/, '')}s\nDownloaded: ${files} files, ${human(total)} in ${spent < 0.05 ? '0' : spent.toFixed(1)}s (${fast(total / Math.max(spent, 1e-6))})\n`);
    return code;
  }
  const r1 = (u) => u.host !== SITE; // whether it has a robots.txt worth asking for

  /* ------------------------------------------------------------------
     Keys. They look as ssh-keygen's do, and their fingerprints are right. But the numbers in them are only
     drawn at random, so outside of here they open nothing
     ------------------------------------------------------------------ */
  const primes = [];
  for (let n = 2; primes.length < 64; n++) if (primes.every((p) => n % p)) primes.push(n);
  const frac = (x) => ((x % 1) * 2 ** 32) | 0, KS = primes.map((p) => frac(Math.cbrt(p))), HS = primes.slice(0, 8).map((p) => frac(Math.sqrt(p)));
  function sha256(data) { // bytes in, 32 of them out
    const n = data.length, m = new Uint8Array((((n + 8) >> 6) + 1) << 6), v = new DataView(m.buffer), h = [...HS], w = new Int32Array(64), r = (x, k) => (x >>> k) | (x << (32 - k));
    m.set(data);
    m[n] = 128;
    v.setUint32(m.length - 4, n * 8);
    for (let at = 0; at < m.length; at += 64) {
      for (let i = 0; i < 64; i++) w[i] = i < 16 ? v.getInt32(at + i * 4) : w[i - 16] + (r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ (w[i - 15] >>> 3)) + w[i - 7] + (r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ (w[i - 2] >>> 10));
      let [a, b, c, d, e, f, g, k] = h;
      for (let i = 0; i < 64; i++) {
        const t1 = (k + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + KS[i] + w[i]) | 0, t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        [a, b, c, d, e, f, g, k] = [(t1 + t2) | 0, a, b, c, (d + t1) | 0, e, f, g];
      }
      [a, b, c, d, e, f, g, k].forEach((x, i) => { h[i] = (h[i] + x) | 0; });
    }
    return Array.from({ length: 32 }, (_, i) => (h[i >> 2] >>> (24 - 8 * (i & 3))) & 255);
  }
  // in these files everything has its length in front of it
  const raw = (s) => (typeof s === 'string' ? [...new TextEncoder().encode(s)] : s), u32 = (n) => [24, 16, 8, 0].map((k) => (n >>> k) & 255), str = (x) => { const b = raw(x); return [...u32(b.length), ...b]; }, random = (n) => { const b = new Uint8Array(n); crypto.getRandomValues(b); return [...b]; }, words = (l) => String.fromCharCode(...l);
  const b64 = (l) => btoa(words(l)), unb64 = (s) => { try { return [...atob(s)].map((c) => c.charCodeAt(0)); } catch { return null; } }, high = (n) => { const b = random(n); b[0] |= 128; b[n - 1] |= 1; return str([0, ...b]); };
  const KEYS = { // the public part, and what the private one has besides
    ed25519: () => { const pub = random(32); return ['ssh-ed25519', str(pub), [...str(pub), ...str([...random(32), ...pub])]]; },
    rsa: (bits) => { const n = high(bits / 8), e = str([1, 0, 1]), half = () => high(bits / 16); return ['ssh-rsa', [...e, ...n], [...n, ...e, ...high(bits / 8), ...half(), ...half(), ...half()]]; },
    ecdsa: (bits) => { const w = Math.ceil(bits / 8), c = `nistp${bits}`, q = str([4, ...random(2 * w)]); return [`ecdsa-sha2-${c}`, [...str(c), ...q], [...str(c), ...q, ...str(random(w))]]; },
  };
  const cut = (l) => { let i = 0; const c = { num: () => { i += 4; return ((l[i - 4] << 24) | (l[i - 3] << 16) | (l[i - 2] << 8) | l[i - 1]) >>> 0; }, str: () => { const n = c.num(); i += n; return l.slice(i - n, i); }, from: () => i }; return c; };
  const mixed = (l, pass, salt) => { const k = sha256([...salt, ...raw(pass)]), b = []; return l.map((x, i) => x ^ (b[i >> 5] ||= sha256([...k, ...u32(i >> 5)]))[i & 31]); }; // a passphrase makes something else of it, and the same one brings it back
  const boxed = (type, blob, secret, comment, pass) => { // the text of a private key
    const check = random(4), salt = random(16);
    let l = [...check, ...check, ...str(type), ...secret, ...str(comment)];
    for (let i = 1; l.length % (pass ? 16 : 8); i++) l.push(i);
    if (pass) l = mixed(l, pass, salt);
    return `-----BEGIN OPENSSH PRIVATE KEY-----\n${b64([...raw('openssh-key-v1\0'), ...str(pass ? 'aes256-ctr' : 'none'), ...str(pass ? 'bcrypt' : 'none'), ...str(pass ? [...str(salt), ...u32(32)] : ''), ...u32(1), ...str(blob), ...str(l)]).replace(/.{1,70}/g, '$&\n')}-----END OPENSSH PRIVATE KEY-----\n`;
  };
  function makeKey(kind, bits, comment, pass) {
    const [type, pub, secret] = KEYS[kind](bits), blob = [...str(type), ...pub];
    return { blob, pub: `${type} ${b64(blob)} ${comment}\n`, text: boxed(type, blob, secret, comment, pass) };
  }
  function readKey(text) { // a private one. open gives back what is in it, or null if that isn't the passphrase
    const l = unb64((String(text).match(/^-----BEGIN OPENSSH PRIVATE KEY-----\n([\s\S]*?)-----END OPENSSH PRIVATE KEY-----/) || [])[1]?.replace(/\s/g, '') ?? '?');
    if (!l || words(l.slice(0, 14)) !== 'openssh-key-v1') return null;
    try {
      const c = cut(l.slice(15)), locked = words(c.str()) !== 'none', how = (c.str(), c.str()), blob = (c.num(), c.str()), hidden = c.str();
      return { blob, locked, open(pass) { const p = locked ? mixed(hidden, pass, how.slice(4, 20)) : hidden, d = cut(p); if (d.num() !== d.num()) return null; const type = words(d.str()), at = d.from(); for (let i = /rsa/.test(type) ? 6 : /ecdsa/.test(type) ? 3 : 2; i--;) d.str(); return { type, secret: p.slice(at, d.from()), comment: words(d.str()) }; } };
    } catch { return null; }
  }
  const pubOf = (line) => { const [, type, code, comment = ''] = String(line ?? '').match(/(?:^|\s)((?:ssh|ecdsa)-[\w@.-]+)[ \t]+([A-Za-z0-9+/]+=*)(?:[ \t]+([^\n]*))?/) || [], blob = code && unb64(code); return blob && words(cut(blob).str()) === type ? { type, blob, comment: comment.trim() } : null; };
  const kindOf = (blob) => { const c = cut(blob), type = words(c.str()); return /rsa/.test(type) ? [(c.str(), 8 * (c.str().length - 1)), 'RSA'] : /ecdsa/.test(type) ? [+type.match(/\d+$/)[0], 'ECDSA'] : [256, 'ED25519']; };
  const finger = (blob) => `SHA256:${b64(sha256(blob)).replace(/=+$/, '')}`, sameKey = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  function art(blob) { // the picture: a walk over a small field that the fingerprint leads, two bits a step
    const f = Array.from({ length: 9 }, () => Array(17).fill(0)), MARK = ' .o+=*BOX@%&#/^SE', bar = (t, n = 17 - t.length) => `+${'-'.repeat(Math.floor(n / 2))}${t}${'-'.repeat(Math.ceil(n / 2))}+`;
    let x = 8, y = 4;
    for (const b of sha256(blob)) for (let k = 0; k < 8; k += 2) { x = Math.min(16, Math.max(0, x + ((b >> k) & 1 ? 1 : -1))); y = Math.min(8, Math.max(0, y + ((b >> k) & 2 ? 1 : -1))); if (f[y][x] < 14) f[y][x]++; }
    f[4][8] = 15;
    f[y][x] = 16;
    return `${bar(`[${kindOf(blob).reverse().join(' ')}]`)}\n${f.map((r) => `|${r.map((n) => MARK[n]).join('')}|`).join('\n')}\n${bar('[SHA256]')}`;
  }

  /* what they ask goes to the terminal, wherever the output goes. Without one there is nobody to answer */
  const terminal = () => sink({ type: 'c', dev: '5, 0' }), seated = () => me1().tty !== '?', here = () => { const me = owner(inside.sh.uid); return [me, homeOf(me) || '/']; };
  const secret = async (q) => { terminal().write(q); const l = await typed({ hidden: true }); terminal().write('\n'); return l; }, question = async (q) => { terminal().write(q); return typed(); };
  const as1 = (m, uid, cwd, what) => m.inside.asTop(() => { const { sh } = m.inside, was = [sh.uid, sh.cwd, sh.umask]; Object.assign(sh, { uid, cwd, umask: 0o022 }); try { return what(m.inside); } finally { [sh.uid, sh.cwd, sh.umask] = was; } })(); // with the files of a machine, as one of its users
  const written1 = (path, text, mode) => { const n = open(path); n.data = text; n.mode = mode; return n; }, dirFor = (path) => { const d = over(path); if (!inside.at(d) && base(d) === '.ssh') { const w = walk(d); put(w.dir, w.name, fresh('d', { kids: new Map() }, 0o700)); return d; } return ''; };
  const AT = '@'.repeat(59), tooOpen = (f, n) => `${AT}\n@         WARNING: UNPROTECTED PRIVATE KEY FILE!          @\n${AT}\nPermissions 0${(n.mode & 0o777).toString(8).padStart(3, '0')} for '${f}' are too open.\nIt is required that your private key files are NOT accessible by others.\nThis private key will be ignored.\n`, bare1 = (n) => n.uid === inside.sh.uid && n.mode & 0o077;

  async function keygen(io) {
    const [o, rest] = io.opts('t:b:C:f:N:P:E:a:R:F:qlvypAoem:Z:'), [me, home] = here(), say = (t) => io.fds.err.write(`${t}\n`), bad = (t, code = 255) => { say(t); return code; }, KIND = { ed25519: [256, 'ed25519'], rsa: [+(o.b || 3072), 'rsa'], ecdsa: [+(o.b || 256), 'ecdsa'] }, known = o.f || `${home}/.ssh/known_hosts`;
    if (rest.length) return bad('Too many arguments.', 1);
    if (o.R || o.F) { // a machine you know, or don't want to any more
      const n = inside.at(known), name = o.R || o.F, l = (n?.data || '').split('\n'), hit = l.flatMap((x, i) => (x.split(' ')[0].split(',').includes(name) ? [i] : []));
      if (!n) return bad(`Cannot stat ${known}: No such file or directory`);
      if (o.F) { hit.forEach((i) => io.line(`# Host ${name} found: line ${i + 1} \n${l[i]}`)); return hit.length ? 0 : 1; }
      if (!hit.length) return bad(`Host ${name} not found in ${known}`, 0);
      hit.forEach((i) => io.line(`# Host ${name} found: line ${i + 1}`));
      written1(`${known}.old`, n.data, n.mode & 0o777);
      written1(known, l.filter((x, i) => !hit.includes(i)).join('\n'), n.mode & 0o777);
      io.line(`${known} updated.\nOriginal contents retained as ${known}.old`);
      return 0;
    }
    if (o.A) {
      const none = ['rsa', 'ecdsa', 'ed25519'].filter((k) => !inside.at(`/etc/ssh/ssh_host_${k}_key`));
      if (none.length) io.line(`ssh-keygen: generating new host keys: ${none.join(' ').toUpperCase()} `);
      for (const k of none) hostKey(k, (path, text, mode) => written1(path, text, mode));
      return 0;
    }
    const unlock = async (f, k, q) => { let p = o.P; if (k.locked && p == null) p = seated() ? await secret(q || `Enter passphrase for "${f}": `) : ''; return [k.open(p || ''), p || '']; };
    const which = async () => { if (o.f) return o.f; const f = `${home}/.ssh/id_ed25519`; return (io.fds.in.tty && await question(`Enter file in which the key is (${f}): `)) || f; };
    if (o.l) {
      const f = await which(), n = inside.at(f);
      if (!n) return bad(`ssh-keygen: ${f}: No such file or directory`);
      const side = inside.at(`${f}.pub`), text = /^-----BEGIN/.test(n.data) ? side?.data || '' : n.data || '', list = text.split('\n').map((l) => [pubOf(l), l]).filter(([k]) => k), k = !list.length && readKey(n.data);
      if (k) list.push([{ blob: k.blob, comment: k.open('')?.comment || 'no comment' }, '']);
      if (!list.length) return bad(`${f} is not a public key file.`);
      list.forEach(([p, l]) => { const [bits, kind] = kindOf(p.blob); io.line(`${bits} ${finger(p.blob)} ${/^(ssh|ecdsa)-/.test(l) || !l ? p.comment || 'no comment' : l.split(' ')[0]} (${kind})${o.v ? `\n${art(p.blob)}` : ''}`); });
      return 0;
    }
    if (o.y || o.p) {
      const f = await which(), n = inside.at(f), k = n && readKey(n.data);
      if (!n) return bad(`${f}: No such file or directory`);
      if (bare1(n)) return bad(`${tooOpen(f, n)}Load key "${f}": bad permissions`);
      if (!k) return bad(`Load key "${f}": error in libcrypto`);
      const [had] = await unlock(f, k, o.p ? 'Enter old passphrase: ' : ''), wrong = 'incorrect passphrase supplied to decrypt private key';
      if (!had) return bad(o.p ? `Failed to load key ${f}: ${wrong}` : `Load key "${f}": ${wrong}`);
      if (o.y) { io.line(`${had.type} ${b64(k.blob)}${had.comment ? ` ${had.comment}` : ''}`); return 0; }
      io.line(`Key has comment '${had.comment}'`);
      const next = o.N ?? await twice(io, 'Enter new passphrase (empty for no passphrase): ');
      if (next == null) return 1;
      n.data = boxed(had.type, k.blob, had.secret, had.comment, next);
      io.line('Your identification has been saved with the new passphrase.');
      return 0;
    }
    const [bits, kind] = KIND[(o.t || 'ed25519').toLowerCase()] || [];
    if (!kind) return bad(`unknown key type ${o.t}`);
    if (kind === 'rsa' && (bits < 1024 || bits > 16384 || bits % 16)) return bad(bits < 1024 ? 'Invalid RSA key length: minimum is 1024 bits' : 'Invalid RSA key length: maximum is 16384 bits');
    if (kind === 'ecdsa' && ![256, 384, 521].includes(bits)) return bad('Invalid ECDSA key length: valid lengths are 256, 384 or 521 bits');
    const line = (t) => { if (!o.q) io.line(t); };
    line(`Generating public/private ${kind} key pair.`);
    let f = o.f;
    if (!f) { io.out(`Enter file in which to save the key (${home}/.ssh/id_${kind}): `); f = (io.fds.in.tty ? await typed() : (await io.stdin()).split('\n')[0]) || `${home}/.ssh/id_${kind}`; }
    const made = f.startsWith(`${home}/.ssh/`) && dirFor(f);
    if (made) line(`Created directory '${made}'.`);
    if (inside.at(f)) { io.out(`${f} already exists.\n`); if (!/^y/i.test((seated() && await question('Overwrite (y/n)? ')) || '')) return 1; }
    const pass = o.N ?? (seated() ? await twice(io, `Enter passphrase for "${f}" (empty for no passphrase): `) : '');
    if (pass == null) return 1;
    const k = makeKey(kind, bits, o.C ?? `${me}@${HOST}`, pass);
    try { written1(f, k.text, 0o600); written1(`${f}.pub`, k.pub, 0o644); } catch (e) { if (!(e instanceof Fail)) throw e; return bad(`Saving key "${f}" failed: ${e.message}`, 1); }
    line(`Your identification has been saved in ${f}\nYour public key has been saved in ${f}.pub\nThe key fingerprint is:\n${finger(k.blob)} ${o.C ?? `${me}@${HOST}`}\nThe key's randomart image is:\n${art(k.blob)}`);
    did(io, 'key');
    return 0;
  }
  async function twice(io, q) { // a new passphrase, two times the same
    for (;;) { const a = await secret(q), b = a == null ? null : await secret('Enter same passphrase again: '); if (b == null) return null; if (a === b) return a; io.line('Passphrases do not match.  Try again.'); }
  }
  function hostKey(kind, save) { const k = makeKey(kind, { rsa: 3072, ecdsa: 256 }[kind] || 256, `root@${HOST}`, ''), f = `/etc/ssh/ssh_host_${kind}_key`; save(f, k.text, 0o600); save(`${f}.pub`, k.pub, 0o644); }
  ['ecdsa', 'ed25519', 'rsa'].forEach((k) => hostKey(k, (path, text, mode) => { seen('/etc/ssh').kids.set(base(path), file(text, { ...root, mode, days: 40 })); }));

  /* sshd: what it goes by is read when it starts, and again after a reload */
  function setUp() {
    const o = { ports: [] }, read = (path) => { for (const l of (seen(path)?.data || '').split('\n')) { const [, k = '', v = ''] = l.replace(/#.*/, '').trim().match(/^(\w+)(?:\s*=\s*|\s+)"?(.*?)"?$/) || [], key = k.toLowerCase(); if (key === 'match') return; if (key === 'include') { const d = over(v), like = new RegExp(`^${base(v).replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')}$`); [...seen(d)?.kids?.keys() || []].filter((n) => like.test(n)).sort().forEach((n) => read(`${d}/${n}`)); } else if (key === 'port') { if (+v > 0 && +v < 65536 && !o.ports.includes(+v)) o.ports.push(+v); } else if (key) o[key] ??= v; } }; // the first line for something is the one that counts
    read('/etc/ssh/sshd_config');
    if (!o.ports.length) o.ports.push(22);
    const yes = (k) => !/^no$/i.test(o[k] || 'yes');
    m1.sshd = { ports: o.ports, key: pubOf(seen('/etc/ssh/ssh_host_ed25519_key.pub')?.data)?.blob || m1.sshd?.key, methods: [yes('pubkeyauthentication') && 'publickey', yes('passwordauthentication') && 'password'].filter(Boolean), root: (o.permitrootlogin || 'prohibit-password').toLowerCase(), only: o.allowusers?.split(/\s+/), not: o.denyusers?.split(/\s+/) };
    return [...o.ports].reverse().flatMap((p) => [`Server listening on 0.0.0.0 port ${p}.`, `Server listening on :: port ${p}.`]);
  }
  DAEMONS.sshd[2] = setUp;
  const sshSays = (m, text, pid = m.inside.newPid()) => m.inside.logged('sshd-session', pid, text, { unit: 'sshd.service' });
  function mayUse(m, user, uid, blob) { // whether this key is one of those in their authorized_keys
    const dir = `${m.inside.homeOf(user)}/.ssh`, f = `${dir}/authorized_keys`, look = (p) => as1(m, 0, '/', ({ at }) => at(p)), n = look(f), odd = n && [f, dir, over(dir) || '/'].find((p) => { const x = look(p); return x.mode & 0o022 || (x.uid && x.uid !== uid); });
    if (!n || (uid === 0 && m.sshd.root === 'no')) return false;
    if (odd) { sshSays(m, `Authentication refused: bad ownership or modes for ${odd === f ? 'file' : 'directory'} ${odd}`); return false; }
    return (n.data || '').split('\n').some((l) => l[0] !== '#' && sameKey(pubOf(l)?.blob || [], blob));
  }
  const PASSWORD = 'raspberry'; // mark's, on pi. What /etc/shadow has there is really made from it
  if (HOST === 'pi') { const n = seen('/etc/shadow'); n.data = n.data.replace('mark:!:', 'mark:$6$practice$oieVkoYAojrwzFzZ8AL4L1.Vw5lAIPV9zpbnrJ2WGCljQohWUOY1wpagJ6GVZAKc.BmVD.GOpK71aUzAmjy41/:'); }
  const rightWord = (m, user, word) => word === PASSWORD && /^\$6\$practice\$oieV/.test((m.inside.seen('/etc/shadow')?.data.split('\n').find((l) => l.startsWith(`${user}:`)) || '').split(':')[1]);

  /* ------------------------------------------------------------------
     ssh, and what goes over it
     ------------------------------------------------------------------ */
  const WHY = { refused: 'Connection refused', timeout: 'Connection timed out', host: 'No route to host', net: 'Network is unreachable' };
  const SSHWORDS = /^(addkeystoagent|addressfamily|batchmode|bindaddress|bindinterface|canonical\w+|casignaturealgorithms|certificatefile|channeltimeout|checkhostip|ciphers|clearallforwardings|compression|connectionattempts|connecttimeout|control(master|path|persist)|dynamicforward|enable\w+|escapechar|exitonforwardfailure|fingerprinthash|forkafterauthentication|forward\w+|gatewayports|globalknownhostsfile|gssapi\w+|hashknownhosts|hostbased\w+|hostkeyalgorithms|hostkeyalias|hostname|identitiesonly|identityagent|identityfile|ignoreunknown|include|ipqos|kbdinteractive\w+|kexalgorithms|knownhostscommand|localcommand|localforward|loglevel|logverbose|macs|nohostauthenticationforlocalhost|numberofpasswordprompts|obscurekeystroketiming|passwordauthentication|permit\w+|pkcs11provider|port|preferredauthentications|proxy\w+|pubkey\w+|rekeylimit|remotecommand|remoteforward|requesttty|requiredrsasize|revokedhostkeys|securitykeyprovider|sendenv|serveralive\w+|sessiontype|setenv|stdinnull|streamlocal\w+|stricthostkeychecking|syslogfacility|tag|tcpkeepalive|tunnel\w*|updatehostkeys|user|userknownhostsfile|verifyhostkeydns|versionaddendum|visualhostkey|xauthlocation)$/;
  function settings(name, given, f, say) { // ~/.ssh/config, and the one for everybody. The first that says something counts, and the command line comes before both
    const [, home] = here(), o = { ...given, identityfile: [...given.identityfile || []] }, uid = inside.sh.uid;
    for (const path of f ? [f] : [`${home}/.ssh/config`, '/etc/ssh/ssh_config']) {
      const n = inside.at(path), bad = [];
      if (!n) { if (f && f !== 'none') { say(`Can't open user config file ${f}: No such file or directory`); return null; } continue; }
      if (path[1] !== 'e' && (n.mode & 0o022 || (n.uid && n.uid !== uid))) { say(`Bad owner or permissions on ${path}`); return null; }
      let on = true;
      (n.data || '').split('\n').forEach((l, i) => {
        const [, word, v = ''] = l.match(/^\s*([A-Za-z]\w*)(?:(?:\s*=\s*|\s+)"?(.*?)"?)?\s*$/) || [], k = word?.toLowerCase(), like = (p) => new RegExp(`^${p.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')}$`).test(name);
        if (!k) return;
        if (k === 'host') { const l1 = v.split(/\s+/); on = l1.some((p) => p[0] !== '!' && like(p)) && !l1.some((p) => p[0] === '!' && like(p.slice(1))); } else if (k === 'match') on = /^all$/i.test(v); else if (!SSHWORDS.test(k)) bad.push(`${path}: line ${i + 1}: Bad configuration option: ${k}`); else if (!v) bad.push(`${path} line ${i + 1}: no argument after keyword "${k}"`); else if (on && k === 'identityfile') o[k].push(v); else if (on) o[k] ??= v;
      });
      if (bad.length) { bad.forEach(say); say(`${path}: terminating, ${bad.length} bad configuration options`); return null; }
    }
    return o;
  }
  const settled2 = (list, say) => { const o = {}; for (const x of list) { const [, k = '', v = ''] = x.match(/^\s*(\w+)(?:\s*=\s*|\s+)(.*)$/) || [x, x], key = k.toLowerCase(); if (!SSHWORDS.test(key)) { say(`command-line: line 0: Bad configuration option: ${key}`); return null; } if (key === 'identityfile') (o[key] ||= []).push(v); else o[key] ??= v; } return o; }; // what came after -o
  // Goes to a machine and gets let in, or not: { m, uid, user, how, … }, or the exit code. how: port, user, set, file, v, quiet, keys (only these, and no questions)
  async function knock(io, to, how = {}) {
    const say = (t) => { if (!how.mute) io.fds.err.write(`${t}\n`); }, note = (t) => { if (how.v) say(`debug1: ${t}`); }, [me, home] = here(), at = to.lastIndexOf('@'), asked = to.slice(at + 1).replace(/^\[(.*)\]$/, '$1'), c = settings(asked, how.set || {}, how.file, say);
    if (!c) return 255;
    const name = (c.hostname || asked).replace(/%h/g, asked), port = +(how.port || c.port || 22), user = (at >= 0 && to.slice(0, at)) || how.user || c.user || me, named = port === 22 ? name : `[${name}]:${port}`, batch = /^yes$/i.test(c.batchmode || '') || !!how.keys, strict = (c.stricthostkeychecking || 'ask').toLowerCase(), warn = (t) => { if (!how.quiet && !/^(quiet|error|fatal)$/i.test(c.loglevel || '')) say(t); };
    note('OpenSSH_10.6p2, OpenSSL 4.1.1 1 Dec 2026');
    const a = await lookup(name);
    if (a.no) { say(`ssh: Could not resolve hostname ${name}: ${a.no}`); return 255; }
    note(`Connecting to ${name} [${a.ip}] port ${port}.`);
    const r = await dial(a.ip, port, name, 1000 * (+c.connecttimeout || Infinity));
    if (r.no) { say(`ssh: connect to host ${name} port ${port}: ${WHY[r.no]}${r.at?.site ? `\n(this practice shell has one machine to log in to: ssh mark@${PLACES.pi[0]})` : ''}`); return 255; }
    note('Connection established.');
    const m = r.at;
    if (m === m1) { say(`${name} is this machine, and you’re on it already. ${HOST === 'pi' ? 'exit takes you back to the other one' : `The other one is pi: ssh mark@${PLACES.pi[0]}`}`); return 255; }
    if (!r.sock || comm(r.sock.p) !== 'sshd') { say(`kex_exchange_identification: Connection closed by remote host\nConnection closed by ${a.ip} port ${port}`); return 255; }
    note(`Authenticating to ${name}:${port} as '${user}'`);

    // is it the one it says it is?
    const { key, methods } = m.sshd, print = finger(key), code = b64(key), f = c.userknownhostsfile?.split(' ')[0].replace(/^~/, home) || `${home}/.ssh/known_hosts`, lines = (inside.at(f)?.data || '').split('\n').map((l) => l.trim().split(/\s+/)), known = lines.findIndex(([h, t]) => h && t === 'ssh-ed25519' && h.split(',').includes(named)), full = port === 22 ? `${name} (${a.ip})` : `[${name}]:${port} ([${a.ip}]:${port})`, fail1 = () => { say('Host key verification failed.'); sshSays(m, `Connection closed by ${r.src} port ${nextPort()} [preauth]`); return 255; };
    note(`Server host key: ssh-ed25519 ${print}`);
    if (known >= 0 && lines[known][2] === code) note(`Host '${named}' is known and matches the ED25519 host key.\ndebug1: Found key in ${f}:${known + 1}`); else if (known >= 0) {
      say(`${AT}\n@    WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!     @\n${AT}\nIT IS POSSIBLE THAT SOMEONE IS DOING SOMETHING NASTY!\nSomeone could be eavesdropping on you right now (man-in-the-middle attack)!\nIt is also possible that a host key has just been changed.\nThe fingerprint for the ED25519 key sent by the remote host is\n${print}.\nPlease contact your system administrator.\nAdd correct host key in ${f} to get rid of this message.\nOffending ED25519 key in ${f}:${known + 1}\nHost key for ${named} has changed and you have requested strict checking.`);
      return fail1();
    } else {
      if (strict === 'yes') { say(`No ED25519 host key is known for ${named} and you have requested strict checking.`); return fail1(); }
      if (strict === 'ask') {
        if (batch) return fail1();
        if (!seated()) { say('ssh_askpass: exec(/usr/lib/ssh/ssh-askpass): No such file or directory'); return fail1(); }
        const others = lines.flatMap(([h, , k], i) => (h && k === code ? [`    ${f.replace(home, '~')}:${i + 1}: ${h}`] : []));
        let said = await question(`The authenticity of host '${full}' can't be established.\nED25519 key fingerprint is: ${print}\n${others.length ? `This host key is known by the following other names/addresses:\n${others.join('\n')}` : 'This key is not known by any other names.'}\nAre you sure you want to continue connecting (yes/no/[fingerprint])? `);
        while (said && !/^(yes|no)$/i.test(said.trim()) && said.trim() !== print) said = await question("Please type 'yes', 'no' or the fingerprint: ");
        if (!said || /^no$/i.test(said.trim())) return fail1();
      }
      try { dirFor(f); const n = open(f, true); n.data = `${n.data && !n.data.endsWith('\n') ? `${n.data}\n` : n.data || ''}${named} ssh-ed25519 ${code}\n`; warn(`Warning: Permanently added '${named}' (ED25519) to the list of known hosts.`); } catch (e) { if (!(e instanceof Fail)) throw e; say(`Failed to add the host to the list of known hosts (${f}).`); }
    }
    if (/^yes$/i.test(c.visualhostkey || '')) io.line(`Host key fingerprint is: ${print}\n${art(key)}`);

    // and are you who you say you are?
    const uid = m.inside.idOf('passwd', user), there = Number.isInteger(uid) && !(m.sshd.only && !m.sshd.only.includes(user)) && !m.sshd.not?.includes(user), lport = nextPort(), from = `${r.src} port ${lport}`, may = (k) => !/^no$/i.test(c[`${k}authentication`] || 'yes') && (!c.preferredauthentications || c.preferredauthentications.split(',').includes(k === 'pubkey' ? 'publickey' : k)), got = (word) => { note(`Authenticated to ${name} ([${a.ip}]:${port}) using "${word.split(' ')[0]}".`); return { m, uid, user, name, port, lport, ip: a.ip, src: r.src, local: r.local, ms: r.ms, by: word.split(' ')[0], how: `Accepted ${word.replace(/ (.*)/, '')} for ${user} from ${from} ssh2${word.includes(' ') ? `:${word.slice(word.indexOf(' '))}` : ''}`, c }; };
    if (!there) sshSays(m, `Invalid user ${user} from ${from}`);
    note(`Authentications that can continue: ${methods.join(',')}`);
    if (may('pubkey') && methods.includes('publickey')) for (const [f1, sure] of c.identityfile.length ? c.identityfile.map((p) => [p.replace(/^~(?=\/)|^%d/, home), true]) : ['rsa', 'ecdsa', 'ed25519'].map((k) => [`${home}/.ssh/id_${k}`])) {
      const n = inside.at(f1), k = n && readKey(n.data), blob = pubOf(inside.at(`${f1}.pub`)?.data)?.blob || k?.blob;
      if (!n) { if (sure) warn(`Warning: Identity file ${f1} not accessible: No such file or directory.`); continue; }
      if (!blob) { say(`Load key "${f1}": error in libcrypto`); continue; }
      note(`Offering public key: ${f1} ${kindOf(blob)[1]} ${finger(blob)}`);
      if (!there || !mayUse(m, user, uid, blob)) { note(`Authentications that can continue: ${methods.join(',')}`); continue; }
      note(`Server accepts key: ${f1} ${kindOf(blob)[1]} ${finger(blob)}`);
      if (!can(n, 4)) { say(`Load key "${f1}": Permission denied`); continue; }
      if (bare1(n)) { say(`${tooOpen(f1, n)}Load key "${f1}": bad permissions`); continue; }
      if (!k) { say(`Load key "${f1}": error in libcrypto`); continue; }
      let ok = !k.locked;
      for (let i = 0; !ok && !batch && seated() && i < 3; i++) { const p = await secret(`Enter passphrase for key '${f1}': `); if (p == null) break; ok = !!k.open(p); if (!p) break; }
      if (ok) return got(`publickey ${kindOf(blob)[1]} ${finger(blob)}`);
    }
    if (may('password') && methods.includes('password') && !batch) for (let i = 0; i < 3; i++) {
      let word = null;
      if (seated()) word = await secret(`${user}@${name}'s password: `); else say('ssh_askpass: exec(/usr/lib/ssh/ssh-askpass): No such file or directory');
      if (there && uid && word != null && rightWord(m, user, word)) return got('password');
      sshSays(m, `Failed password for ${there ? '' : 'invalid user '}${user} from ${from} ssh2`);
      await nap(seated() ? 900 : 0);
      if (i < 2) say('Permission denied, please try again.');
    }
    sshSays(m, `Connection closed by ${there ? 'authenticating' : 'invalid'} user ${user} ${from} [preauth]`);
    say(`${user}@${name}: Permission denied (${methods.join(',')}).${m.name === 'pi' && may('password') && !batch && seated() ? `\n(pi is a make-believe machine. Its user is mark, and the password is ${PASSWORD})` : ''}`);
    return 255;
  }
  const envOf = (g) => ({ SSH_CLIENT: `${g.src} ${g.lport} ${g.port}`, SSH_CONNECTION: `${g.src} ${g.lport} ${g.ip} ${g.port}` }), ends = (g) => [[{ proto: 'tcp', ip: g.src, port: g.lport, to: g.ip, tport: g.port, fd: 3 }], [{ proto: 'tcp', ip: g.ip, port: g.port, to: g.src, tport: g.lport, fd: 4 }]];
  const entered = (g, what) => { NET.logins.push({ from: HOST, to: g.m.name, user: g.user, how: g.by, what, at: clock() }); if (NET.logins.length > 60) NET.logins.shift(); };
  async function afar(g, line, { text = '', out, err }) { // one command over there. Gives back its exit code
    const p = me1(), [mine1, theirs] = ends(g);
    let lost = null, job = null;
    const to = (w) => ({ write(s) { if (lost) return; try { w.write(s); } catch (e) { lost = e; setTimeout(() => job.stop(), 0); } } });
    entered(g, 'command');
    p.sockets = mine1;
    try { job = g.m.inside.asTop(() => g.m.inside.serve(line, { uid: g.uid, how: g.how, env: envOf(g), io: { in: { text }, out: to(out), err: to(err) }, sockets: theirs }))(); const code = await away(job.over); if (lost) throw lost; return code; } catch (e) { job?.stop(); throw e; } finally { p.sockets = null; }
  }
  async function visit(io, g, line) { // the shell over there, for as long as you like. line: only this, and then back
    const p = me1(), far = g.m.shell, [mine1, theirs] = ends(g);
    entered(g, 'shell');
    g.m.last ||= new Map();
    const was = g.m.last.get(g.uid);
    g.m.last.set(g.uid, `${stampOf(clock()).replace(/ \S+ (\d+)$/, ' $1').replace(/ 0(\d )/, '  $1')} from ${g.src}`);
    if (was && !line) terminal().write(`Last login: ${was}\n`);
    let done = null, over1 = null, text = '', again = false;
    p.sockets = mine1;
    p.far = far;
    try {
      ({ over: over1 } = await away(() => far.login({ uid: g.uid, how: g.how, env: { ...envOf(g), SSH_TTY: '/dev/pts/0' }, sockets: theirs })));
      over1.then((code) => { done = code; });
      inside.host.changed?.();
      const run = async (l) => { // a line, or one more of what isn't finished
        text = again ? `${text}\n${l}` : l;
        try { await away(() => far.run(text, again)); again = false; } catch (e) { if (!(e instanceof far.More)) throw e; again = true; }
      };
      if (line) { await run(line); const { code } = far; far.history.pop(); if (done == null) { done = again ? 2 : code; far.hangUp(); } }
      while (done == null) {
        const l = await typed({ shell: far, more: again, until: over1 });
        if (l === '\x03') { again = false; continue; } // Ctrl+C at its prompt
        if (l != null) await run(l); else if (done == null) { again = false; await run('exit'); }
        await away(new Promise((yes) => { setTimeout(yes, 0); }));
      }
    } finally {
      p.far = p.sockets = null;
      if (far.here) far.hangUp();
      inside.host.changed?.();
    }
    if (!g.quiet) io.fds.err.write(`Connection to ${g.name} closed.\n`);
    return done;
  }
  const SSHHELP = 'usage: ssh [-46AaCfGgKkMNnqsTtVvXxYyZ] [-B bind_interface] [-b bind_address]\n           [-c cipher_spec] [-D [bind_address:]port] [-E log_file]\n           [-e escape_char] [-F configfile] [-I pkcs11] [-i identity_file]\n           [-J destination] [-L address] [-l login_name] [-m mac_spec]\n           [-O ctl_cmd] [-o option] [-P tag] [-p port] [-R address]\n           [-S ctl_path] [-W host:port] [-w local_tun[:remote_tun]]\n           destination [command [argument ...]]\n       ssh [-Q query_option]\n';
  // -p 2222 -i key …, as ssh, scp and rsync's -e have them. Gives back what is left, or an exit code
  function sorted(args, say, { takes = 'BbcDEeFIiJLlmOoPpQRSWw', flags = '46AaCfGgKkMNnqsTtVvXxYy', port = 'p', help = SSHHELP } = {}) {
    const o = { set: {}, on: {} }, rest = [], list = [];
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a[0] !== '-' || a === '-' || (rest.length && !o.on.late)) { rest.push(a); if (rest.length > 1 && help === SSHHELP) { rest.push(...args.slice(i + 1)); break; } if (help === SSHHELP) o.on.late = true; continue; }
      if (a === '--') { rest.push(...args.slice(i + 1)); break; }
      for (let j = 1; j < a.length; j++) {
        const k = a[j];
        if (flags.includes(k)) { o.on[k] = (o.on[k] || 0) + 1; continue; }
        if (!takes.includes(k)) { say(`${help === SSHHELP ? 'unknown option --' : 'scp: unknown option --'} ${k}\n${help}`.trimEnd()); return 255; }
        const v = a.slice(j + 1) || args[++i];
        if (v == null) { say(`option requires an argument -- ${k}\n${help}`.trimEnd()); return 255; }
        if (k === port) { if (!(+v > 0 && +v < 65536)) { say(`Bad port '${v}'`); return 255; } o.port = +v; } else if (k === 'l' && port === 'p') o.user = v; else if (k === 'i') (o.ids ||= []).push(v); else if (k === 'F') o.file = v; else if (k === 'o') list.push(v); else if (/[DJLRSWw]/.test(k) && port === 'p') { say(`ssh: -${k} isn’t in this practice shell`); return 255; }
        break;
      }
    }
    const set = settled2(list, say);
    if (!set) return 255;
    return Object.assign(o, { set: { ...set, ...(o.ids ? { identityfile: [...o.ids, ...set.identityfile || []] } : {}) }, v: !!o.on.v, quiet: !!o.on.q, rest });
  }
  async function ssh(io) {
    const say = (t) => io.fds.err.write(`${t}\n`), o = sorted(io.args, say);
    if (typeof o === 'number') return o;
    if (o.on.V) { say('OpenSSH_10.6p2, OpenSSL 4.1.1 1 Dec 2026'); return 0; }
    const [to, ...cmd] = o.rest, line = cmd.join(' ');
    if (!to) { io.fds.err.write(SSHHELP); return 255; }
    if (!line && !o.on.T && !o.on.N && !io.fds.in.tty && !(o.on.t > 1)) say('Pseudo-terminal will not be allocated because stdin is not a terminal.');
    const [, whole, door] = to.match(/^ssh:\/\/([^:/]+)(?::(\d+))?\/?$/) || [], g = await knock(io, whole || to, { ...o, port: o.port || +door || 0 });
    if (typeof g === 'number') return g;
    g.quiet = o.quiet;
    const run = line || g.c.remotecommand || '', shell = o.on.t || /^(yes|force)$/i.test(g.c.requesttty || '') || (!run && !o.on.T && !o.on.N);
    if (o.on.N) { me1().sockets = ends(g)[0]; try { await away(new Promise(() => {})); } finally { me1().sockets = null; } }
    if (shell && io.fds.in.tty) {
      if (!g.m.shell || g.m.shell.here) { say(g.m.shell ? `ssh: you are on ${g.m.name} already, in another job of this shell. fg takes you there` : `ssh: that worked, but ${g.m.name} is where you came from, and this page has one terminal for each machine. exit takes you there. One command works too: ssh ${to} uptime`); return 255; }
      return visit(io, g, run);
    }
    const code = await afar(g, run || 'bash', { text: io.fds.in.tty || o.on.n ? '' : await io.stdin(), out: io.fds.out, err: io.fds.err });
    if (o.v) say(`debug1: Exit status ${code}`);
    return code;
  }

  async function copyId(io) {
    const me = '/usr/bin/ssh-copy-id', say = (t) => io.fds.err.write(`${t}\n`), usage = (t = '') => { io.fds.err.write(`${t && `${t}\n\n`}Usage: ${me} [-h|-?|-f|-n|-s|-x] [-i [identity_file]] [-t target_path] [-F ssh_config] [[-o ssh_option] ...] [-p port] [user@]hostname\n\t-f: force mode -- copy keys without trying to check if they are already installed\n\t-n: dry run    -- no keys are actually copied\n\t-s: use sftp   -- use sftp instead of executing remote-commands. Can be useful if the remote only allows sftp\n\t-x: debug      -- enables -x in this shell, for debugging\n\t-h|-?: print this help\n`); return 1; };
    const o = { set: [] }, rest = [], [, home] = here(), pubs = [...(inside.at(`${home}/.ssh`)?.kids || [])].filter(([k]) => /^id.*\.pub$/.test(k) && !/-cert\.pub$/.test(k)).sort((a, b) => b[1].at - a[1].at), first = pubs.length ? `${home}/.ssh/${pubs[0][0]}` : '';
    for (let i = 0; i < io.args.length; i++) { const a = io.args[i], [, k, v] = a.match(/^-(\w)(.*)$/) || []; if (!k) { rest.push(a); continue; } if (/[hx?]/.test(k)) return usage(); if (k === 'i') { o.i = v || (i + 2 < io.args.length && io.args[i + 1][0] !== '-' ? io.args[++i] : ''); o.seen = true; } else if (/[pFot]/.test(k)) { const w = v || io.args[++i]; if (k === 'o') o.set.push(w); else o[k] = w; } else if (/[fns]/.test(k)) o[k] = true; else return usage(); }
    if (!rest.length) return usage();
    if (rest.length > 1) return usage(`${me}: ERROR: Too many arguments.  Expecting a target hostname, got: ${io.args.map((a) => `'${a}'`).join(' ')}`);
    const pub = (o.seen && o.i ? o.i.replace(/(\.pub)?$/, '.pub') : first), priv = pub.replace(/\.pub$/, ''), [to] = rest;
    if (o.seen && !pub) { say(`${me}: ERROR: no ID file found`); return 1; }
    if (pub) for (const f of [pub, ...(o.f ? [] : [priv])]) if (!inside.at(f)) { say(`\n${me}: ERROR: failed to open ID file '${f}': No such file or directory${f === priv ? `\n\t(to install the contents of '${pub}' anyway, look at the -f option)` : ''}`); return 1; }
    say(`${me}: INFO: Source of key(s) to be installed: ${pub ? `"${pub}"` : ''}`);
    const key = pub && pubOf(inside.at(pub).data), set = settled2(o.set, say), how = { port: +o.p || 0, file: o.F, set };
    if (!key) { say(`${me}: ERROR: No identities found`); return 1; }
    if (!set) return 1;
    // first with the key alone. If that is let in, it's there already
    let heard = '';
    const quiet = { ...io, fds: { ...io.fds, err: { write(s) { heard += s; } } } }, only = { ...how, set: { ...set, identityfile: [priv], preferredauthentications: 'publickey' } };
    let g = await knock(quiet, to, only);
    if (!o.f) {
      if (typeof g === 'number' && !/Permission denied/.test(heard)) { say(`\n${me}: ERROR: ${heard.trim().split('\n').join('\nERROR: ')}\n`); return 1; }
      say(`${me}: INFO: attempting to log in with the new key(s), to filter out any that are already installed`);
      if (typeof g !== 'number') { say(`\n${me}: WARNING: All keys were skipped because they already exist on the remote system.\n\t\t(if you think this is a mistake, you may want to use -f option)\n`); return 0; }
      say(`${me}: INFO: 1 key(s) remain to be installed -- if you are prompted now it is to install the new keys`);
    }
    const lineOf = inside.at(pub).data.trim();
    if (o.n) { io.line(`=-=-=-=-=-=-=-=\nWould have added the following key(s):\n\n${lineOf}\n=-=-=-=-=-=-=-=`); return 0; }
    g = await knock(io, to, how);
    if (typeof g === 'number') return 1;
    const target = o.t || '.ssh/authorized_keys', code = await afar(g, `cd; umask 077; mkdir -p "$(dirname '${target}')" && cat >> '${target}'`, { text: `${lineOf}\n`, out: io.fds.out, err: io.fds.err });
    if (code) return 1;
    io.line(`\nNumber of key(s) added: 1\n\nNow try logging into the machine, with: "ssh ${o.seen ? `-i ${priv} ` : ''}${o.p ? `-p ${o.p} ` : ''}${o.set.map((x) => `-o '${x}' `).join('')}'${to}'"\nand check to make sure that only the key(s) you wanted were added.\n`);
    did(io, 'copied');
    return 0;
  }

  /* scp. An end of it is a machine, a user on it and a path */
  const farPath = (s) => s.match(/^((?:[^/:@]*@)?(?:\[[^\]]+\]|[^/:[\]]+)):([\s\S]*)$/), inHere = () => { const { uid, cwd } = inside.sh; return (what) => as1(m1, uid, cwd, what); }, inThere = (g) => (what) => as1(g.m, g.uid, g.m.inside.homeOf(g.user) || '/', what);
  const spelled = (end, path) => end((i) => { // a * in a path over there
    const dir = path.includes('/') ? path.replace(/[^/]*$/, '') : '', last = path.slice(dir.length);
    if (!/[*?[]/.test(last)) return [path];
    const like = new RegExp(`^${last.replace(/[.+^${}()|\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')}$`), l = [...(i.at(dir || '.')?.kids?.keys() || [])].filter((k) => like.test(k) && (k[0] !== '.' || last[0] === '.')).sort();
    return l.length ? l.map((k) => dir + k) : [path];
  });
  const joined = (dir, name) => (!dir || dir === '.' ? name : dir.endsWith('/') ? dir + name : `${dir}/${name}`), PARTS = ['data', 'size', 'gz', 'tar', 'prog', 'pack', 'daemon'], take = (n) => Object.fromEntries(PARTS.filter((k) => n[k] !== undefined).map((k) => [k, n[k]]));
  const sizes = (b) => { let v = b, i = 0; for (; v >= 10000 && i < 4; i++) v = (v + 512) / 1024; return `${String(Math.floor(v)).padStart(4)}${i ? ` KMGT`[i] : ' '}${i ? 'B' : ' '}`; }, rates = (b) => { let v = b * 100, i = 0; for (; v >= 100000 && i < 4; i++) v = (v + 512) / 1024; if (!i) { i++; v = (v + 512) / 1024; } const n = Math.floor(v) + 5; return `${String(Math.floor(n / 100)).padStart(3)}.${Math.floor(n / 10) % 10}${' KMGT'[i]}B/s`; };
  const paceOf = (ends1) => (ends1.some(Boolean) ? 1.08e8 : 9.4e8); // over the wire, or within the machine
  async function carried(size, rate, show) { // the time it takes. show: gets how much there is now, and the seconds
    const need = (size / rate) * 1000, start = clock();
    for (let gone = 0; need > 150 && gone < need;) { await nap(Math.min(need - gone, 500)); gone = clock() - start; if (gone < need) show(Math.round((size * gone) / need), gone / 1000); }
    return Math.max(0.0002, need > 150 ? (clock() - start) / 1000 : (0.00018 + size / rate) * (0.8 + Math.random() * 0.4));
  }
  const SCPHELP = 'usage: scp [-346ABCOpqRrTv] [-c cipher] [-D sftp_server_path] [-F ssh_config]\n           [-i identity_file] [-J destination] [-l limit] [-o ssh_option]\n           [-P port] [-S program] [-X sftp_option] source ... target\n';
  async function scp(io) {
    const say = (t) => io.fds.err.write(`${t}\n`), o = sorted(io.args, say, { takes: 'cDFiJloPSX', flags: '346ABCOpqRrTv', port: 'P', help: SCPHELP });
    if (typeof o === 'number') return 1;
    const list = o.rest.map((s) => farPath(s) || [s, '', s]), last = list.pop(), known = new Map();
    if (!list.length) { io.fds.err.write(SCPHELP); return 1; }
    const near1 = inHere(), why = (e, i) => { if (!(e instanceof i.Fail)) throw e; return e.message; };
    if (list.length > 1 && !last[1]) { const d = near1((i) => { try { return i.get(last[2]).type === 'd' ? '' : 'Not a directory'; } catch (e) { return why(e, i); } }); if (d) { say(`${last[2]}: ${d}`); return 1; } }
    if (list.concat([last]).every(([, h]) => !h)) return io.run(['cp', ...(o.on.r ? ['-r'] : []), ...(o.on.p ? ['-p'] : []), ...o.rest.map((p) => p)]);
    const endOf = async (h) => { if (!h) return near1; if (!known.has(h)) { const g = await knock(io, h, o); if (typeof g === 'number') io.fds.err.write('scp: Connection closed\n'); known.set(h, typeof g === 'number' ? null : g); if (typeof g !== 'number') { sshSays(g.m, g.how); entered(g, 'copy'); } } const g = known.get(h); return g && inThere(g); };
    let code = 0;
    const failed = (t, c = 1) => { say(`scp: ${t}`); code ||= c; }, W = wide(), loud = io.tty && !o.quiet;
    // one thing, from an end to the other
    async function send(from, path, to, target, up, shown1, top) {
      const n = from((i) => { try { return i.get(path); } catch (e) { return why(e, i); } });
      if (typeof n === 'string') { failed(up ? `stat local "${path}": ${n}` : `${path}: ${n}`, up ? 255 : 1); return; }
      if (n.type === 'd' && !o.on.r) { failed(up ? `local "${path}" is not a regular file` : `download ${path.replace(/\/?$/, '/')}: not a regular file`); if (up) say(`scp: failed to upload file ${path} to ${shown1}`); return; }
      if (n.type === 'd') {
        const kids = from((i) => { try { if (!i.can(n, 5)) throw new i.Fail('EACCES'); return [...n.kids]; } catch (e) { return why(e, i); } }), made = to((i) => { try { const w = i.walk(target); if (w.node && w.node.type !== 'd') return 'Not a directory'; if (!w.node) i.put(w.dir, w.name, i.fresh('d', { kids: new Map() }, n.mode & 0o777)); return null; } catch (e) { return why(e, i); } });
        if (typeof kids === 'string') { failed(`${up ? 'local' : 'remote'} opendir "${path}": ${kids}`); return; }
        if (made) { failed(`${up ? 'remote' : 'local'} mkdir "${target}": ${made}`); return; }
        for (const [k] of kids) await send(from, joined(path, k), to, joined(target, k), up, shown1);
        if (o.on.p) to((i) => { const d = i.at(target); if (d) Object.assign(d, { at: n.at, mode: n.mode & 0o777 }); });
        return;
      }
      if (!from((i) => i.can(n, 4))) { failed(up ? `open local "${path}": Permission denied` : `remote open "${path}": Permission denied`); if (up && top) say(`scp: failed to upload file ${path} to ${shown1}`); return; }
      const size = sizeOf(n), name = base(path), line = (got, secs, end) => { if (loud) io.fds.out.write(`\r${name.slice(0, W - 36).padEnd(W - 35)}${`${size ? Math.floor((100 * got) / size) : 100}%`.padStart(5)} ${sizes(got)} ${rates(secs ? got / secs : 0)}   ${end || secs ? `${p2(Math.floor((end ? secs : secs * (size / Math.max(got, 1) - 1)) / 60))}:${p2(Math.floor(end ? secs : secs * (size / Math.max(got, 1) - 1)) % 60)}` : '--:--'}${end ? '    \n' : ' ETA'}`); };
      const no = to((i) => { try { const w = i.walk(target); if (!w.node && target.endsWith('/')) return 'Failure'; const f = i.open(target); if (!w.node) f.mode = n.mode & 0o777 & ~0o022; return f; } catch (e) { return why(e, i); } });
      if (typeof no === 'string') { failed(up ? `dest open "${target}": ${no}` : `open local "${target}": ${no}`); if (up) say(`scp: failed to upload file ${path} to ${shown1}`); return; }
      line(0, 0);
      const secs = await carried(size, paceOf([true]), (got, s) => { no.size = got; line(got, s); });
      delete no.size;
      Object.assign(no, take(n), { at: o.on.p ? n.at : clock() }, o.on.p ? { mode: n.mode & 0o777 } : {});
      line(size, secs, true);
    }
    const dst = await endOf(last[1]);
    if (!dst) return 255;
    for (const [, h, p] of list) {
      const src = await endOf(h);
      if (!src) { code = 255; continue; }
      const up = !h, target = last[2].replace(/^~\/?/, '') || '.', found = h ? spelled(src, p.replace(/^~\/?/, '') || '.') : [p];
      let isDir = dst((i) => i.at(target)?.type === 'd');
      if (list.length > 1 && !isDir) { // several files want a directory, and it makes that one
        const no = dst((i) => { try { const w = i.walk(target); if (w.node) return 'Failure'; i.put(w.dir, w.name, i.fresh('d', { kids: new Map() }, 0o744)); return null; } catch (e) { return why(e, i); } });
        if (no) { failed(`remote mkdir "${target}": ${no}`); return code; }
        isDir = true;
      }
      if (found.length > 1 && !isDir) { failed(`Multiple files match pattern, but destination "${target}" is not a directory`); continue; }
      for (const path of found) {
        const name = base(path) || '/', dots = /^\.{0,2}$/.test(name);
        await send(src, path, dst, isDir && !dots ? joined(target, name) : target, up, last[2] || '.', true);
      }
    }
    if (!code) did(io, 'copy');
    return code;
  }

  /* rsync. Only what is new or changed goes over */
  const commas = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ','), roomy = (n, h) => { if (!h || n < 1000) return commas(n); let v = n, i = 0; while (v >= 1000 && i < 4) { v /= 1000; i++; } return `${v.toFixed(v < 10 ? 2 : v < 100 ? 1 : 0)}${' KMGT'[i]}`; }, V35 = '3.5.2-g41bbd895';
  async function rsync(io) {
    const say = (t) => io.fds.err.write(`${t}\n`), known = 'avzrnhPiudltpogcqxHSWLb', LONG = { archive: 'a', verbose: 'v', compress: 'z', recursive: 'r', 'dry-run': 'n', 'human-readable': 'h', progress: 'G', 'itemize-changes': 'i', update: 'u', links: 'l', times: 't', perms: 'p', owner: 'o', group: 'g', checksum: 'c', quiet: 'q', delete: 'X', 'delete-after': 'X', 'delete-before': 'X', 'delete-during': 'X', stats: 'S1', partial: 'K', 'size-only': 'Z', existing: 'E', 'ignore-existing': 'I', mkpath: 'M', 'copy-links': 'L', 'whole-file': 'W', inplace: 'K', 'no-perms': 'NP', 'no-owner': 'K', 'no-group': 'K', 'numeric-ids': 'K', 'partial-dir': 'K', 'one-file-system': 'x', version: 'V' };
    const o = { not: [], e: [] }, rest = [], end = (text, code, where) => { say(`rsync error: ${text} (code ${code}) at ${where} [${where[0] === 'i' || where === 'main.c(1416)' ? 'sender' : 'Receiver'}=${V35}]`); return code; };
    for (let i = 0; i < io.args.length; i++) {
      const a = io.args[i], [, w, v] = a.match(/^--([^=]+)(?:=([\s\S]*))?$/) || [], val = () => v ?? io.args[++i] ?? '';
      if (a[0] !== '-' || a === '-') { rest.push(a); continue; }
      if (w === 'exclude') o.not.push(val()); else if (w === 'include') o.not.push(`+ ${val()}`); else if (w === 'exclude-from') o.not.push(...(inside.at(val())?.data || '').split('\n').filter((l) => l && !/^[#;]/.test(l))); else if (w === 'rsh') o.e = val().split(/\s+/); else if (/^(rsync-path|bwlimit|chmod|max-size|min-size|timeout|port|log-file|out-format|filter|backup-dir|suffix)$/.test(w || '')) val(); else if (w === 'info') { if (/progress2/.test(val())) o.G2 = true; } else if (w && LONG[w]) o[LONG[w]] = true;
      else if (w || [...a.slice(1)].some((c) => !known.includes(c) && c !== 'e')) { say(`rsync: ${w ? `--${w}` : `-${[...a.slice(1)].find((c) => !known.includes(c))}`}: unknown option`); say(`rsync error: syntax or usage error (code 1) at main.c(1917) [client=${V35}]`); return 1; } else for (let j = 1; j < a.length; j++) { if (a[j] === 'e') { o.e = (a.slice(j + 1) || io.args[++i] || '').split(/\s+/); break; } o[a[j]] = true; }
    }
    if (o.V) { io.line(`rsync  version ${V35}  protocol version 33\nCopyright (C) 1996-2026 by Andrew Tridgell, Wayne Davison, and others.\nWeb site: https://rsync.samba.org/`); return 0; }
    if (!rest.length) { io.fds.err.write('Usage: rsync [OPTION]... SRC [SRC]... DEST\n  or   rsync [OPTION]... SRC [SRC]... [USER@]HOST:DEST\n  or   rsync [OPTION]... [USER@]HOST:SRC [DEST]\n\nOptions\n--verbose, -v            increase verbosity\n--archive, -a            archive mode is -rlptgoD (no -A,-X,-U,-N,-H)\n--compress, -z           compress file data during the transfer\n--dry-run, -n            perform a trial run with no changes made\n--delete                 delete extraneous files from destination dirs\n--exclude=PATTERN        exclude files matching PATTERN\n--progress               show progress during transfer\n--human-readable, -h     output numbers in a human-readable format\n'); say(`rsync error: syntax or usage error (code 1) at main.c(1972) [Receiver=${V35}]`); return 1; }
    if (o.a) Object.assign(o, { r: true, l: true, t: true, p: !o.NP });
    if (o.P) o.G = true;
    const all = rest.map((s) => farPath(s) || [s, '', s]), dest = all.length > 1 ? all.pop() : null, hosts = [...new Set(all.map((x) => x[1]).filter(Boolean))], v = o.v || o.i, quiet = o.q, near1 = inHere(), H = (n) => roomy(n, o.h);
    if (dest?.[1] && hosts.length) { const far2 = !!all[0][1]; say(far2 ? 'The source and destination cannot both be remote.' : `Unexpected remote arg: ${all.find((x) => x[1])[0]}`); say(`rsync error: syntax or usage error (code 1) at main.c(${far2 ? 1493 : 1577}) [${far2 ? 'Receiver' : 'sender'}=${V35}]`); return 1; }
    const there = dest?.[1] || hosts[0];
    let g = null;
    if (there) {
      const how = sorted(o.e.slice(1), say);
      g = typeof how === 'number' ? how : await knock(io, there, how);
      if (typeof g === 'number') { say(`rsync: connection unexpectedly closed (0 bytes received so far) [${dest?.[1] ? 'sender' : 'Receiver'}]`); say(`rsync error: unexplained error (code 255) at io.c(303) [${dest?.[1] ? 'sender' : 'Receiver'}=${V35}]`); return 255; }
      sshSays(g.m, g.how);
      entered(g, 'copy');
      if (!inThere(g)((i) => i.lookUp('rsync'))) { say(`bash: line 1: rsync: command not found\nrsync: connection unexpectedly closed (0 bytes received so far) [sender]`); return end('remote command not found', 127, 'io.c(303)'); }
    }
    const away1 = g && inThere(g), from = hosts.length ? away1 : near1, to = dest?.[1] ? away1 : near1, up = !!dest?.[1], start = Math.floor(clock() / 1000);
    const why = (e, i) => { if (!(e instanceof i.Fail)) throw e; return `${e.message} (${{ ENOENT: 2, EACCES: 13, ENOTDIR: 20, EISDIR: 21, EPERM: 1 }[e.code] || 5})`; };
    const full = (end1, p) => end1((i) => (p[0] === '/' ? p : `${i.sh.cwd === '/' ? '' : i.sh.cwd}/${p}`).replace(/(.)\/+$/, '$1'));
    // is it left out? A pattern with a / at its start is for the top, one with a / at its end for directories
    const left1 = (rel, isDir) => { for (const p0 of o.not) { const keep = p0.startsWith('+ '), p = p0.replace(/^[+-] /, ''), only = p.endsWith('/'), q = p.replace(/\/$/, ''), re = q.replace(/^\//, '').replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '\0').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]').replace(/\0/g, '.*'); if ((!only || isDir) && new RegExp(q[0] === '/' ? `^${re}$` : `(^|/)${re}$`).test(rel)) return !keep; } return false; };
    let worst = 0;
    const files = [], order = (a, b) => (a[1].type === 'd') - (b[1].type === 'd') || (a[0] < b[0] ? -1 : 1);
    const gather = (n, path, rel, shown1) => { // shown1: the name it goes by, '.' for the top of src/
      const n1 = n.type === 'l' && o.L ? from((i) => i.at(path)) || n : n;
      if (rel && left1(rel, n1.type === 'd')) return;
      if (n1.type === 'd' && !o.r && !dest && rel) { files.push({ n: n1, rel, path }); return; }
      if (n1.type === 'd' && !o.r && dest) { if (!quiet) io.line(`skipping directory ${shown1 || '.'}`); return; }
      if (n1.type === 'l' && !o.l) { if (!quiet) io.line(`skipping non-regular file "${shown1}"`); return; }
      files.push({ n: n1, rel, path });
      if (n1.type !== 'd') return;
      if (!from((i) => i.can(n1, 5))) { say(`rsync: [sender] opendir "${full(from, path)}" failed: Permission denied (13)`); worst = 23; return; }
      [...n1.kids].sort(order).forEach(([k, x]) => gather(x, joined(path, k), rel ? `${rel}/${k}` : k, rel ? `${rel}/${k}` : k));
    };
    const heading = () => { if (o.v && !quiet && o.r) io.line(`${hosts.length ? 'receiving' : 'sending'} incremental file list`); };
    if (dest) heading();
    for (const [, h, p0] of all) for (const p of h ? spelled(from, p0.replace(/^~\/?/, '') || '.') : [p0]) {
      const n = from((i) => { try { return i.get(p, /\/$/.test(p)); } catch (e) { return why(e, i); } });
      if (typeof n === 'string') { say(`rsync: [sender] ${/\/$/.test(p) ? 'change_dir' : 'link_stat'} "${full(from, p)}" failed: ${n}`); worst = 23; continue; }
      const whole = /(^|\/)\.?$/.test(p) || p === '.';
      gather(n, p, whole && n.type === 'd' ? '' : base(p), whole && n.type === 'd' ? '.' : base(p));
    }
    const time1 = (at) => { const d = new Date(at); return `${d.getFullYear()}/${p2(d.getMonth() + 1)}/${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`; }, rights = (n) => (n.type === 'd' ? 'd' : n.type === 'l' ? 'l' : '-') + [6, 3, 0].map((s) => ['r', 'w', 'x'].map((c, i) => ((n.mode >> s) & (4 >> i) ? c : '-')).join('')).join('');
    if (!dest) { files.forEach(({ n, rel }) => io.line(`${rights(n)} ${commas(sizeOf(n)).padStart(14)} ${time1(n.at)} ${rel || '.'}`)); return worst; }

    // where it goes. A single file may get a new name
    const target = dest[2].replace(dest[1] ? /^~\/?/ : /^$/, '') || '.', T1 = target.replace(/(.)\/+$/, '$1'), had = to((i) => i.at(T1)), alone = files.length === 1 && files[0].n.type !== 'd' && !/\/$/.test(target) && had?.type !== 'd', dry = o.n, gone = new Set();
    let sent = 19, got = 12, moved = 0, count = 0, news = [0, 0, 0], dropped = 0, plain = 0;
    const total = files.reduce((s, f) => s + (f.n.type === 'd' ? 0 : sizeOf(f.n)), 0), tell = (item, name) => { if (v && !quiet) io.line(`${o.i ? `${item} ` : ''}${name}`); };
    if (files.length && !had && !alone) {
      const no = dry ? null : to((i) => { try { const w = i.walk(T1); i.put(w.dir, w.name, i.fresh('d', { kids: new Map() }, 0o777)); return null; } catch (e) { return why(e, i); } });
      if (no) { say(`rsync: [Receiver] mkdir "${full(to, T1)}" failed: ${no}`); return end('error in file IO', 11, 'main.c(821)'); }
      news[1]++;
      if (v && !quiet && o.r) io.line(`created directory ${target.replace(/(.)\/+$/, '$1')}`);
      got += 35;
    }
    if (files.length && had && had.type !== 'd' && !alone) { say(`rsync: [Receiver] mkdir "${full(to, T1)}" failed: File exists (17)`); return end('error in file IO', 11, 'main.c(821)'); }
    const placed = (rel) => (alone ? T1 : rel ? joined(T1, rel) : T1), arrow = up ? '<' : '>', old = (p) => to((i) => { try { return i.get(p, false); } catch { return null; } }), whenever = (a, b) => Math.floor(a.at / 1000) === Math.floor(b.at / 1000);
    const prune = (dir, rel) => { // --delete: what the other side hasn't got
      const d = old(dir), mine1 = new Set(files.filter((f) => over1(f.rel) === rel && f.rel).map((f) => base(f.rel)));
      const out = (path, r, n, top) => { if (n.type === 'd') [...n.kids].sort(order).reverse().forEach(([k, x]) => out(joined(path, k), `${r}/${k}`, x)); dropped++; if (v && !quiet) io.line(`${o.i ? '*deleting   ' : 'deleting '}${r}${n.type === 'd' ? '/' : ''}`); if (top && !dry) { const no = to((i) => { const w = i.walk(path, false); if (!i.can(w.dir, 3)) return 'Permission denied (13)'; w.dir.kids.delete(w.name); w.dir.at = clock(); return null; }); if (no) { say(`rsync: [generator] delete_file: unlink(${r}) failed: ${no}`); worst = 23; } } };
      if (d?.type === 'd' && !gone.has(dir)) { gone.add(dir); [...d.kids].sort(order).reverse().forEach(([k, x]) => { const r = rel ? `${rel}/${k}` : k; if (!mine1.has(k) && !left1(r, x.type === 'd')) out(joined(dir, k), r, x, true); }); }
    };
    const over1 = (rel) => (rel.includes('/') ? rel.replace(/\/[^/]*$/, '') : '');
    const times = [], tally = (l) => { const some = l.map((n, i) => n && `${['reg', 'dir', 'link'][i]}: ${commas(n)}`).filter(Boolean); return `${commas(l.reduce((s, n) => s + n, 0))}${some.length ? ` (${some.join(', ')})` : ''}`; };
    let todo = files.length, far1 = 0, touched = 0;
    for (const { n, rel } of files) {
      const path = placed(rel), was = old(path), name = rel || '.', fresh1 = !was;
      todo--;
      sent += 18 + name.length;
      if (n.type === 'd') {
        if (o.X) prune(path, rel);
        if (fresh1 && !dry) { const no = to((i) => { try { const w = i.walk(path); i.put(w.dir, w.name, i.fresh('d', { kids: new Map() }, o.p ? n.mode : 0o777)); return null; } catch (e) { return why(e, i); } }); if (no) { say(`rsync: [generator] recv_generator: mkdir "${full(to, path)}" failed: ${no}`); worst = 23; continue; } got += 8; }
        news[1] += fresh1;
        const late = !fresh1 && o.t && !whenever(was, n), first = !rel && !had;
        if (fresh1 || first || late) tell(fresh1 || first ? 'cd+++++++++' : '.d..t......', `${rel || '.'}/`);
        if (o.t && !dry) times.push([path, n]);
        continue;
      }
      if (n.type === 'l') {
        if (was?.type === 'l' && was.to === n.to) continue;
        if (!dry) to((i) => { const w = i.walk(path, false); if (w.node) w.dir.kids.delete(w.name); i.put(w.dir, w.name, i.fresh('l', { to: n.to }, 0o777)); });
        news[2] += fresh1;
        tell(fresh1 ? 'cL+++++++++' : 'cLc.T......', `${rel} -> ${n.to}`);
        continue;
      }
      const size = sizeOf(n), same = was && was.type === '-' && sizeOf(was) === size && (o.Z || (o.c ? was.data === n.data : whenever(was, n)));
      if (same || (o.u && was && was.at > n.at) || (o.E && !was) || (o.I && was)) { if (same && o.p && was.mode !== n.mode) { if (o.i) tell('.f...p.....', rel); if (!dry) to(() => { was.mode = n.mode; }); } continue; }
      if (!from((i) => i.can(n, 4))) { say(`rsync: [sender] send_files failed to open "${full(from, rel)}": Permission denied (13)`); worst = 23; continue; }
      count++;
      news[0] += fresh1;
      plain += size;
      tell(fresh1 ? `${arrow}f+++++++++` : `${arrow}f.${sizeOf(was) === size ? '.' : 's'}${o.t ? 't' : 'T'}......`, rel);
      sent += 47;
      got += 19;
      if (dry) continue;
      const f = to((i) => { try { const w = i.walk(path); if (w.node && w.node.type === 'd') return 'Is a directory (21)'; const x = i.put(w.dir, w.name, i.fresh('-', { data: '' }, 0o666)); x.mode = o.p ? n.mode : was ? was.mode : n.mode & x.mode; return x; } catch (e) { return why(e, i); } });
      if (typeof f === 'string') { say(`rsync: [Receiver] mkstemp "${full(to, over(path) ? `${over(path)}/.${base(path)}` : `.${path}`)}.${any(['kT3vQe', 'x9PmLa', 'Zr4hWd'])}" failed: ${f}`); worst = 23; continue; }
      const part = was && was.type === '-' && size > 4096 && was.data && n.data ? Math.max(0.03, 1 - Math.min(1, alike(was.data, n.data) / size)) : 1, wire = size * part * (o.z && n.data && !binary1(n.data) ? 0.42 : 1), bar = (done, secs, last) => { if ((o.G || o.G2) && !quiet) io.out(`\r${`${H(o.G2 ? far1 + done : done)}B`.padStart(o.h ? 16 : 15)} ${`${o.G2 ? Math.floor((100 * (far1 + done)) / Math.max(1, total)) : size ? Math.floor((100 * done) / size) : 100}%`.padStart(4)} ${`${secs ? speedy(done / secs) : '0B/s'}`.padStart(11)} ${`${Math.floor((last ? 0 : secs * (size / Math.max(1, done) - 1)) / 3600)}:${p2(Math.floor((last ? 0 : secs * (size / Math.max(1, done) - 1)) / 60) % 60)}:${p2(Math.floor(last ? 0 : secs * (size / Math.max(1, done) - 1)) % 60)}`.padStart(10)}${last ? ` (xfr#${count}, to-chk=${todo}/${files.length})${o.G2 ? '' : '\n'}` : '  '}`); };
      bar(Math.min(32768, size), 0);
      const secs = await carried(wire, paceOf([g]), (d, s) => { f.size = Math.round((size * d) / wire); bar(f.size, s); });
      delete f.size;
      Object.assign(f, take(n), { at: o.t ? n.at : clock() });
      bar(size, secs, true);
      far1 += size;
      touched += Math.ceil(size / 4096);
      moved += wire;
    }
    if (o.G2 && count) io.line();
    times.reverse().forEach(([p, n]) => to((i) => { const d = i.at(p); if (d) Object.assign(d, { at: n.at }, o.p ? { mode: n.mode } : {}); }));
    sent = Math.round(sent + moved);
    if (hosts.length) [sent, got] = files.length ? [Math.round(got + 60), sent] : [8, 8];
    if (o.S1 && !quiet) io.line(`\nNumber of files: ${tally(['-', 'd', 'l'].map((k) => files.filter((f) => f.n.type === k).length))}\nNumber of created files: ${tally(news)}\nNumber of deleted files: ${dropped}\nNumber of regular files transferred: ${count}\nTotal file size: ${H(total)} bytes\nTotal transferred file size: ${H(plain)} bytes\nLiteral data: ${H(moved)} bytes\nNumber of 4 KiB logical blocks touched: ${commas(touched)}\nMatched data: ${H(Math.max(0, plain - moved))} bytes\nFile list size: 0\nFile list generation time: 0.001 seconds\nFile list transfer time: 0.000 seconds\nTotal bytes sent: ${H(sent)}\nTotal bytes received: ${H(got)}`);
    if ((o.v || o.S1) && !quiet) { const secs = Math.floor(clock() / 1000) - start, rate = (sent + got) / (0.5 + secs); io.line(`\nsent ${H(sent)} bytes  received ${H(got)} bytes  ${o.h && rate >= 1000 ? roomy(rate, true) : `${commas(Math.floor(rate))}.${p2(Math.round((rate % 1) * 100))}`} bytes/sec\ntotal size is ${H(total)}  speedup is ${commas(Math.floor(total / (sent + got)))}.${p2(Math.floor((total / (sent + got) % 1) * 100))}${dry ? ' (DRY RUN)' : ''}`); }
    if (worst) return end('some files/attrs were not transferred (see previous errors)', worst, hosts.length ? 'main.c(1987)' : 'main.c(1416)');
    if (!dry) did(io, 'copy');
    return 0;
  }
  const alike = (a, b) => { let i = 0, j = 0; const n = Math.min(a.length, b.length); while (i < n && a[i] === b[i]) i++; while (j < n - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++; return i + j; }, speedy = (n) => { let v = n, i = 0; while (v >= 1000 && i < 4) { v /= 1000; i++; } return `${i ? v.toFixed(v < 10 ? 2 : v < 100 ? 1 : 0) : Math.round(v)}${['B', 'KB', 'MB', 'GB', 'TB'][i]}/s`; };

  /* ------------------------------------------------------------------
     ufw. Every machine asks its own before it lets something in or out
     ------------------------------------------------------------------ */
  const inPorts = (spec, port) => spec.split(',').some((p) => { const [a, b = a] = p.split(':'); return port >= +a && port <= +b; });
  // allow, deny (it never hears back) or reject (it's told no). dir: in or out, ip: of the other end
  function lets(m, dir, proto, port, ip) {
    const w = m.wall;
    if (!w.on || (proto === 'icmp' && dir === 'in')) return 'allow'; // a ping is always answered
    const r = w.rules.find((x) => !x.v6 && x.dir === dir && (!x.proto || x.proto === proto) && (!x.port || (proto !== 'icmp' && inPorts(x.port, port))) && within(ip, (dir === 'in' ? x.from : x.to) || 'default') && (dir === 'in' ? !x.to || m.card.addrs.some((a) => a.ip === x.to.split('/')[0]) : !x.from)), act = r ? r.act : w[dir];
    let out = act;
    if (act === 'limit') { r.times = (r.times || []).filter((t) => clock() - t < 3e4).concat(clock()); out = r.times.length > 6 ? 'reject' : 'allow'; } // the sixth within half a minute was the last
    if (out !== 'allow' && w.log !== 'off' && proto !== 'icmp') m.inside.logged('kernel', 0, `[UFW ${act === 'limit' ? 'LIMIT ' : ''}BLOCK] IN=${dir === 'in' ? m.card.name : ''} OUT=${dir === 'out' ? m.card.name : ''} ${dir === 'in' ? `MAC=${m.card.mac}:${near.get(m1.card.addrs[0]?.ip)?.mac || m1.card.mac}:08:00 ` : ''}SRC=${dir === 'in' ? ip : v4(m.card)} DST=${dir === 'in' ? v4(m.card) : ip} LEN=60 TOS=0x00 PREC=0x00 TTL=64 ID=${Math.floor(Math.random() * 65535)} DF PROTO=${proto.toUpperCase()} SPT=${port1} DPT=${port} ${proto === 'tcp' ? 'WINDOW=64240 RES=0x00 SYN URGP=0' : 'LEN=40'}`, { pri: 4 });
    return out;
  }
  const APPS = { DNS: ['Internet Domain Name Server', '53'], IMAP: ['Mail server (IMAP)', '143/tcp'], IMAPS: ['Secure mail server (IMAPS)', '993/tcp'], IPP: ['Internet Printing Protocol', '631'], NFS: ['NFS server', '2049,111/tcp'], POP3: ['Mail server (POP3)', '110/tcp'], SMTP: ['Mail server (SMTP)', '25/tcp'], SSH: ['SSH server', '22/tcp'], Telnet: ['Telnet server (insecure)', '23/tcp'], VNC: ['VNC server', '5900/tcp'], WWW: ['Web Server', '80/tcp'], 'WWW Cache': ['Web Server (8080)', '8080/tcp'], 'WWW Full': ['Web Server (HTTP,HTTPS)', '80,443/tcp'], 'WWW Secure': ['Web Server (HTTPS)', '443/tcp'] };
  const UFWHELP = '\nUsage: ufw COMMAND\n\nCommands:\n enable                          enables the firewall\n disable                         disables the firewall\n default ARG                     set default policy\n logging LEVEL                   set logging to LEVEL\n allow ARGS                      add allow rule\n deny ARGS                       add deny rule\n reject ARGS                     add reject rule\n limit ARGS                      add limit rule\n delete RULE|NUM                 delete RULE\n insert NUM RULE                 insert RULE at NUM\n prepend RULE                    prepend RULE\n reload                          reload firewall\n reset                           reset firewall\n status                          show firewall status\n status numbered                 show firewall status as numbered list of RULES\n status verbose                  show verbose firewall status\n show ARG                        show firewall report\n version                         display version information\n\nApplication profile commands:\n app list                        list application profiles\n app info PROFILE                show information on PROFILE\n\n';
  async function ufw(io) {
    const w = m1.wall, args = io.args.filter((a) => a !== '--force'), force = args.length < io.args.length, [cmd = '', ...rest] = args, no = (t, usage) => { io.fds.err.write(`ERROR: ${t}\n${usage ? UFWHELP : ''}`); return 1; }, bad = () => no('Invalid syntax', true);
    if (/^(--version|version)$/.test(cmd)) { io.line('ufw 0.36.2\nCopyright 2008-2023 Canonical Ltd.'); return 0; }
    if (/^(--help|-h|help)$/.test(cmd)) { io.out(UFWHELP); return 0; }
    if (!cmd) return no('not enough args', true);
    if (!isRoot()) return no('You need to be root to run this script');
    const overSsh = () => { for (let p = me1(); p; p = procs.get(p.ppid)) if (/^sshd/.test(comm(p))) return true; return false; }, sure = async (q) => force || /^(y|yes)$/i.test((await io.ask(`${q} (y|n)? `) || '').trim());
    const shown = (r, dir) => { const six = r.v6 ? ' (v6)' : '', end1 = (ip1, port, proto, app) => { const p = app || (port ? `${port}${proto && !app ? `/${proto}` : ''}` : ''); return `${ip1 || (p ? '' : 'Anywhere')}${ip1 && p ? ' ' : ''}${p}${ip1 && !p && proto ? `/${proto}` : ''}${six}`; }; return [end1(r.to, r.port, r.proto, r.app), `${r.act.toUpperCase()}${dir || r.dir === 'out' ? ` ${r.dir.toUpperCase()}` : ''}`, end1(r.from, r.fport, r.fport ? r.proto : '')]; };
    const ruleText = (r) => { const p = r.app ? (/ /.test(r.app) ? `'${r.app}'` : r.app) : r.port ? `${r.port}${r.proto ? `/${r.proto}` : ''}` : '', d = r.dir === 'out' ? 'out ' : ''; return `${r.act} ${d}${r.from || r.to || r.fport ? `${r.proto && !r.app ? '' : ''}from ${r.from || 'any'}${r.fport ? ` port ${r.fport}` : ''}${r.to || r.port ? ` to ${r.to || 'any'}${r.port ? ` ${r.app ? `app ${p}` : `port ${r.port}`}` : ''}${r.proto && !r.app ? ` proto ${r.proto}` : ''}` : ''}` : p}${r.comment ? ` comment '${r.comment}'` : ''}`; };
    const listed = () => ['in', 'out'].flatMap((d) => [false, true].flatMap((six) => w.rules.filter((r) => r.dir === d && r.v6 === six)));
    if (cmd === 'status') {
      if (rest[0] && !/^(verbose|numbered)$/.test(rest[0])) return bad();
      io.line(`Status: ${w.on ? 'active' : 'inactive'}`);
      if (!w.on) return 0;
      const word = (x) => ({ deny: 'deny', reject: 'reject', allow: 'allow' }[x]), long1 = rest[0] === 'verbose', num = rest[0] === 'numbered', list = listed(), pre = num ? '     ' : '';
      if (long1) io.line(`Logging: ${w.log === 'off' ? 'off' : `on (${w.log})`}\nDefault: ${word(w.in)} (incoming), ${word(w.out)} (outgoing), deny (routed)\nNew profiles: skip`);
      if (list.length) { io.line(`\n${pre}To                         Action      From\n${pre}--                         ------      ----`); list.forEach((r, i) => { const [a, b, c] = shown(r, !!rest[0]); if (r.dir === 'out' && i && list[i - 1].dir === 'in' && !num) io.line(); io.line(`${num ? `[${String(i + 1).padStart(2)}] ` : ''}${a.padEnd(26)} ${b.padEnd(12)}${c.padEnd(26)}${num && r.dir === 'out' ? ' (out)' : ''}${r.comment ? ` # ${r.comment}` : ''}`); }); }
      io.line();
      return 0;
    }
    if (cmd === 'enable') { if (!w.on && overSsh() && !(await sure('Command may disrupt existing ssh connections. Proceed with operation'))) { io.line('Aborted'); return 0; } w.on = true; did(io, 'ufw on'); io.line('Firewall is active and enabled on system startup'); inside.host.changed?.(); return 0; }
    if (cmd === 'disable') { w.on = false; io.line('Firewall stopped and disabled on system startup'); inside.host.changed?.(); return 0; }
    if (cmd === 'reload') { io.line(w.on ? 'Firewall reloaded' : 'Firewall not enabled (skipping reload)'); return 0; }
    if (cmd === 'reset') { if (!(await sure(`Resetting all rules to installed defaults. ${overSsh() ? 'This may disrupt existing ssh connections. ' : ''}Proceed with operation`))) { io.line('Aborted'); return 0; } const d = new Date(clock()), t = `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}_${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`; ['user', 'before', 'after', 'user6', 'before6', 'after6'].forEach((n) => io.line(`Backing up '${n}.rules' to '/etc/ufw/${n}.rules.${t}'`)); io.line(); Object.assign(w, { on: false, in: 'deny', out: 'allow', log: 'low', rules: [] }); return 0; }
    if (cmd === 'logging') { if (!/^(on|off|low|medium|high|full)$/.test(rest[0] || '')) return bad(); w.log = rest[0] === 'on' ? (w.log === 'off' ? 'low' : w.log) : rest[0]; io.line(`Logging ${w.log === 'off' ? 'disabled' : 'enabled'}`); return 0; }
    if (cmd === 'default') { const [act, dir = 'incoming'] = rest, k = { incoming: 'in', in: 'in', outgoing: 'out', out: 'out', routed: 'routed' }[dir]; if (!/^(allow|deny|reject)$/.test(act || '') || !k) return bad(); w[k] = act; io.line(`Default ${{ in: 'incoming', out: 'outgoing', routed: 'routed' }[k]} policy changed to '${act}'\n(be sure to update your rules accordingly)`); return 0; }
    if (cmd === 'app') { const [what, ...name] = rest, app = name.join(' '); if (what === 'list') { io.line(`Available applications:\n${Object.keys(APPS).map((k) => `  ${k}`).join('\n')}`); return 0; } if (what !== 'info' || !app) return bad(); if (!APPS[app]) return no(`Could not find profile '${app}'`); io.line(`Profile: ${app}\nTitle: ${APPS[app][0]}\nDescription: ${APPS[app][0]}\n\nPort${/,/.test(APPS[app][1]) ? 's' : ''}:\n  ${APPS[app][1]}`); return 0; }
    if (cmd === 'show') { if (rest[0] === 'added') { const l = [...w.rules.filter((r) => !r.v6), ...w.rules.filter((r) => r.v6)], all = l.filter((r, i) => !l.slice(0, i).some((x) => ruleText(x) === ruleText(r))); io.line(`Added user rules (see 'ufw status' for running firewall):\n${all.length ? all.map((r) => `ufw ${ruleText(r)}`).join('\n') : '(None)'}`); return 0; } return rest[0] ? no(`'${rest[0]}' isn’t in this practice shell. ufw show added is, and ss -tulpn shows what listens`) : bad(); }

    // a rule: allow 22/tcp, or allow from 192.168.1.0/24 to any port 22 proto tcp
    let words1 = args, off = false, place = 0;
    if (words1[0] === 'route' || words1[0] === 'rule') words1 = words1.slice(1);
    if (words1[0] === 'delete') {
      off = true;
      words1 = words1.slice(1);
      if (/^\d+$/.test(words1[0] || '') && words1.length === 1) {
        const r = listed()[words1[0] - 1];
        if (!r) return no(`Could not find rule '${words1[0]}'`);
        if (!(await sure(`Deleting:\n ${ruleText(r)}\nProceed with operation`))) { io.line('Aborted'); return 0; }
        w.rules = w.rules.filter((x) => x !== r);
        io.line(`Rule deleted${r.v6 ? ' (v6)' : ''}`);
        return 0;
      }
    } else if (words1[0] === 'insert') { place = +words1[1]; words1 = words1.slice(2); if (!(place > 0 && place <= w.rules.length)) return no(`Invalid position '${args[1]}'`); } else if (words1[0] === 'prepend') { place = 1; words1 = words1.slice(1); }
    const [act, ...say] = words1;
    if (!/^(allow|deny|reject|limit)$/.test(act || '') || !say.length) return bad();
    const r = { act, dir: 'in', proto: '', port: '', from: '', fport: '', to: '', app: '', comment: '' }, c = say.indexOf('comment');
    if (c >= 0) [, r.comment] = say.splice(c, 2);
    if (/^(in|out)$/.test(say[0] || '')) r.dir = say.shift();
    if (say[0] === 'on') say.splice(0, 2);
    if (/^log(-all)?$/.test(say[0] || '')) say.shift();
    const portWord = (s) => { // gives back whether that is one, with its protocol
      const [p, proto = ''] = s.split('/');
      if (proto && !/^(tcp|udp)$/.test(proto)) return `Unsupported protocol '${proto}'`;
      if (APPS[s]) { [, r.port] = APPS[s]; [r.port, r.proto = ''] = r.port.split('/'); r.app = s; return ''; }
      if (!/^\d+([,:]\d+)*$/.test(p)) { const n = portOf(p); if (!n) return /^\d/.test(p) ? `Bad port '${p}'` : `Could not find a profile matching '${s}'`; r.port = String(n); r.proto = proto; return ''; }
      if (p.split(/[,:]/).some((n) => +n < 1 || +n > 65535)) return 'Bad port';
      if (/[,:]/.test(p) && !proto && !say.includes('proto')) return "Must specify 'tcp' or 'udp' with multiple ports";
      Object.assign(r, { port: p, proto: proto || r.proto });
      return '';
    };
    let wrong = '';
    if (say.length === 1 && !/^(from|to|proto|any)$/.test(say[0])) wrong = portWord(say[0]); else {
      for (let i = 0, end1 = ''; i < say.length && !wrong; i += 2) {
        const [k, v] = [say[i], say[i + 1]];
        if (v == null) return bad();
        if (k === 'from' || k === 'to') { end1 = k; if (!/^any$/i.test(v)) { if (/:/.test(v)) r.six = true; else if (!numeric(v.split('/')[0]) || !(lenOf(v) >= 0 && lenOf(v) <= 32)) { wrong = `Bad ${k === 'from' ? 'source' : 'destination'} address`; break; } r[k] = v; } } else if (k === 'port') { if (end1 === 'from') { const p = /^\d+$/.test(v) ? v : portOf(v); if (!p) wrong = `Bad port '${v}'`; r.fport = String(p); } else wrong = portWord(v); } else if (k === 'app') wrong = portWord(v); else if (k === 'proto') { if (!/^(tcp|udp|any)$/.test(v)) wrong = `Unsupported protocol '${v}'`; else r.proto = v === 'any' ? '' : v; } else return bad();
      }
    }
    if (wrong) return no(wrong);
    const key = (x) => [x.dir, x.proto, x.port, x.from, x.fport, x.to, x.app, x.v6].join('|'), kinds = r.six ? [true] : r.from || r.to ? [false] : [false, true];
    kinds.forEach((v6) => {
      const one = { ...r, v6 }, six = v6 ? ' (v6)' : '', i = w.rules.findIndex((x) => key(x) === key(one));
      delete one.six;
      if (off) { if (i < 0 || w.rules[i].act !== act) { io.line(`Could not delete non-existent rule${six}`); return; } w.rules.splice(i, 1); io.line(w.on ? `Rule deleted${six}` : `Rules updated${six}`); return; }
      if (i >= 0 && w.rules[i].act === act && w.rules[i].comment === one.comment) { io.line(`Skipping adding existing rule${six}`); return; }
      if (i >= 0) { w.rules[i] = one; io.line(w.on ? `Rule updated${six}` : `Rules updated${six}`); return; }
      if (place) w.rules.splice(w.rules.indexOf(listed().filter((x) => x.v6 === v6)[v6 ? 0 : place - 1] ?? w.rules[0]), 0, one); else w.rules.push(one);
      io.line(w.on ? `Rule ${place ? 'inserted' : 'added'}${six}` : `Rules updated${six}`);
    });
    did(io, `ufw ${off ? 'delete ' : ''}${act}`);
    return 0;
  }

  /* who this machine is */
  const hex = (l) => l.map((n) => n.toString(16).padStart(2, '0')).join(''), ID = hex(sha256(raw(HOST)).slice(0, 16)), BOOTID = hex(random(16));
  seen('/etc').kids.set('machine-id', file(`${ID}\n`, { ...root, mode: 0o444 }));
  function hostnamectl(io) {
    const [what = 'status', name] = io.args.filter((a) => a[0] !== '-');
    if (/^(set-hostname|hostname)$/.test(what) && name) { io.fds.err.write(`hostnamectl: ${HOST} keeps its name in this practice shell\n`); return 1; }
    if (what === 'hostname') { io.line(HOST); return 0; }
    if (what !== 'status') { io.fds.err.write(`Unknown command verb '${what}'.\n`); return 1; }
    [['Static hostname', HOST], ...(HOST === 'pi' ? [['Icon name', 'computer']] : [['Icon name', 'computer-desktop'], ['Chassis', 'desktop']]), ['Machine ID', ID], ['Boot ID', BOOTID], ['Operating System', 'Practice Linux'], ['Kernel', `Linux ${KERNEL}`], ['Architecture', HOST === 'pi' ? 'arm64' : 'x86-64']].forEach(([k, v]) => io.line(`${k.padStart(16)}: ${v}`));
    return 0;
  }
  const [plainName] = PROGRAMS.hostname;
  PROGRAMS.hostname[0] = (io) => { const [a] = io.args; if (/^(-I|--all-ip-addresses)$/.test(a || '')) { io.line(card.up ? card.addrs.filter((x) => !x.v6).map((x) => `${x.ip} `).join('') : ''); return 0; } if (/^(-i|--ip-address)$/.test(a || '')) return lookup(HOST).then((r) => { io.line(r.ip || ''); return 0; }); return plainName(io); };

  /* ------------------------------------------------------------------
     Their names, and what else people type
     ------------------------------------------------------------------ */
  Object.assign(PROGRAMS, {
    curl: [curl, 'transfer a URL', '[OPTION]... URL...', 's:silent, without the progress meter|S:with -s: errors are shown all the same|L:follow redirects|I:only the headers|i:the headers as well|o:write to this file|O:write to a file with the name it has there|f:fail when the server says there is an error|v:tell everything that goes to and fro|X:the method, as POST|d:data to send|H:a header to send|A:the name to give as the browser|w:what to print when it is done, as %{http_code}|m:the seconds it may take| --help:the same in curl’s own words'],
    dig: [dig, 'DNS lookup utility', '[@SERVER] [NAME] [TYPE] [+OPTION]...', 'x:the name that belongs to an address|t:the type to ask for| +short:only the answer| +noall +answer:only the lines with the answer'],
    host: [host, 'DNS lookup utility', '[-t TYPE] NAME [SERVER]', 't:the type to ask for|a:everything there is'],
    hostnamectl: [hostnamectl, 'control the system hostname', '[status|hostname]'],
    ip: [ip, 'show / manipulate routing, network devices, interfaces and tunnels', '[OPTION]... OBJECT {COMMAND | help}', 'br:a line for each|4:only IPv4|6:only IPv6|s:with statistics|c:in colour|o:each on one line| addr:the interfaces and their addresses| link:the interfaces. With set enp3s0 down or up, one is turned off and on| route:where packets go. get ADDRESS says it for one| neigh:who is on this network'],
    mtr: [mtr, 'a network diagnostic tool', '[OPTION]... HOST', 'r:print a report instead of the live table|c:this many pings|w:a wide report|n:no names, only addresses|i:seconds between them'],
    nslookup: [nslookup, 'query Internet name servers interactively', '[-type=TYPE] NAME [SERVER]'],
    ping: [ping, 'send ICMP ECHO_REQUEST to network hosts', '[OPTION]... DESTINATION', 'c:stop after this many|i:seconds between them|w:stop after this many seconds|W:seconds to wait for an answer|q:only the summary|n:no names, only addresses|s:how many bytes to send|t:how many routers it may pass|D:with the time'],
    python3: [python, 'an interpreted, interactive, object-oriented programming language', '-m http.server [-d DIRECTORY] [-b ADDRESS] [PORT]', 'm:the module to run. Here that is http.server or json.tool|V:print the version'],
    rsync: [rsync, 'a fast, versatile, remote (and local) file-copying tool', '[OPTION]... SRC... [[USER@]HOST:]DEST', 'a:keep permissions, times and links, and go into directories|v:print what is copied|z:compress it on the way|n:only say what would be done|P:the same as --partial --progress|h:sizes that are easy to read|i:what changed about each|u:skip what is newer over there|r:go into directories|e:the ssh to use, as in -e "ssh -p 2222"| --delete:delete over there what is gone here| --exclude=PATTERN:leave these out| --progress:how far each one is| --stats:a summary'],
    scp: [scp, 'OpenSSH secure file copy', '[OPTION]... SOURCE... TARGET', 'r:directories, with all that is in them|p:keep times and permissions|q:no progress meter|P:the port over there|i:the key to use'],
    ss: [ss, 'another utility to investigate sockets', '[OPTION]... [FILTER]', 't:TCP|u:UDP|l:only those that listen|a:all of them|n:numbers, not names|p:which process has it, with sudo for those of others|4:only IPv4|6:only IPv6|H:without the header|s:a summary| state established:only those that are connected| dst :443:only those to that port'],
    ssh: [ssh, 'OpenSSH remote login client', '[OPTION]... [USER@]HOST [COMMAND]', 'p:the port|l:the user to log in as|i:the key to use|t:with a terminal, for a command that wants one|v:tell what it does on the way|F:the settings to go by|o:one setting, as in the file|N:no command, only the connection|q:quiet'],
    'ssh-copy-id': [copyId, 'use locally available keys to authorise logins on a remote machine', '[-i FILE] [-p PORT] [USER@]HOST', 'i:the key to copy|p:the port|n:only say what would be added|f:without looking whether it is there already'],
    'ssh-keygen': [keygen, 'OpenSSH authentication key utility', '[OPTION]...', 't:the type: ed25519, rsa or ecdsa|b:how many bits|C:the comment|f:the file|N:the passphrase|l:print the fingerprint|v:with -l, also the picture|y:print the public key of a private one|p:change the passphrase|R:forget a host in known_hosts|F:look one up|A:make the host keys that are missing'],
    traceroute: [traceroute, 'print the route packets trace to network host', '[OPTION]... HOST', 'n:no names, only addresses|m:at most this many routers|q:this many times for each|w:seconds to wait'],
    ufw: [ufw, 'program for managing a netfilter firewall', 'COMMAND', ' status:is it on? With verbose or numbered, more| enable:turn it on. disable turns it off| allow:let a port in, by its number or its name, as in allow 22 and allow 80/tcp. deny, reject and limit too| delete:take a rule away| default:what happens to everything else'],
    wget: [wget, 'the non-interactive network downloader', '[OPTION]... URL...', 'O:write to this file|q:quiet|c:go on with a file that is there in part|r:everything it links to|P:the directory to save in|S:print the headers|l:how deep to go with -r| -np:with -r, never go up| -nv:less talkative| --spider:only look whether it is there'],
  });
  PROGRAMS.python = PROGRAMS.python3;
  const INSTEAD = { ifconfig: 'ip addr', route: 'ip route', netstat: 'ss', arp: 'ip neigh', iwconfig: 'ip link', 'ssh-add': '', 'ssh-agent': '', sftp: 'scp', 'ssh-keyscan': '', telnet: 'ssh', nc: 'curl -v', ncat: 'curl -v', nmap: 'ss -tuln', iptables: 'ufw', nft: 'ufw', tcpdump: '', nmcli: 'ip addr', resolvectl: 'dig', whois: '', tracepath: 'traceroute', http: 'curl', pip3: '' };
  HINTS.unshift((name) => (/^firewall(-cmd|d)$/.test(name) ? `${name}: not on this machine. It has ufw\n` : name in INSTEAD && !inside.lookUp(name) && `${name}: not on this machine${INSTEAD[name] ? `. ${INSTEAD[name]} is` : ''}\n`));
  if (HOST === 'pi') seen('/etc').kids.set('motd', file('', root));

  const pi = () => NET.machines.get('pi')?.shell;
  return {
    net: { ways: () => NET.ways, logins: () => NET.logins, on: () => [...NET.machines.values()].find((m) => m.shell?.here)?.name || '', machine: (name) => NET.machines.get(name) },
    end() { if (!inside.host.net) pi()?.end(); }, rest(on) { if (!inside.host.net) pi()?.rest(on); }, // the other machine stops with this one
  };
});
