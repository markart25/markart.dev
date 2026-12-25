// demos/practice-users.js — chapter 04 for practice-shell.js: users and groups, their passwords, su and sudo.
//
// useradd, usermod, passwd, chage, su, sudo, visudo and the others, as Arch has them. They go by /etc/passwd, /etc/shadow,
// /etc/group and /etc/sudoers of the practice disk and by nothing else, so what is changed there by hand counts too. What they
// ask and what they answer is what the real ones do: tools/site/practice-users.mjs types the same lines into those, and compares.
//
// practiceShell.parts: every part gets what is inside of a new shell. This one adds programs, and gives the next ones fits,
// which knows whether a password is the right one

(window.practiceShell.parts ||= []).push((core) => {
  const { PROGRAMS, HINTS, Usage, Fail, Into, SAY, DAY, HOST, MONTHS, clock, bytes, node, file, root, seen, linesOf: rows, group, owner, ofUser, credOf, groupsOf, homeOf, procs, inner, typed, nap, start, opens, hint, lookUp, logged, curly, base, absolute, sink, open } = core;
  const me = () => inner(core.task), uid = () => core.sh.uid, seated = () => me().tty !== '?'; // seated: whether there is a terminal, and somebody at it
  const stop = (io, text, code = 1) => { throw new Usage(`${io.name}: ${text}\n`, code); }, tell = (io, text) => io.fds.err.write(`${io.name}: ${text}\n`);

  /* ------------------------------------------------------------------
     Passwords. /etc/shadow has them as $6$salt$hash: what sha512 makes of the password and the salt, 5000 times over, so
     that trying a lot of them takes long
     ------------------------------------------------------------------ */
  const W = new Int32Array(160), A64 = './0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  let K = null, H = null;
  function constants() { // 64 bits from behind the point of the roots of the first primes: of the square ones to start with, of the cube ones for the rounds
    const root64 = (p, k) => { let lo = 0n, hi = 1n << 70n; for (const n = BigInt(p) << BigInt(64 * k); lo < hi;) { const m = (lo + hi + 1n) >> 1n; if (m ** BigInt(k) <= n) lo = m; else hi = m - 1n; } return [Number((lo >> 32n) & 0xffffffffn) | 0, Number(lo & 0xffffffffn) | 0]; }, primes = [];
    for (let n = 2; primes.length < 80; n++) if (primes.every((p) => n % p)) primes.push(n);
    K = Int32Array.from(primes.flatMap((p) => root64(p, 3)));
    H = Int32Array.from(primes.slice(0, 8).flatMap((p) => root64(p, 2)));
  }
  function sha512(data) { // bytes in, 64 of them out. Each number is in two halves, as a password would take a second with BigInt
    if (!K) constants();
    const n = data.length, m = new Uint8Array(Math.ceil((n + 17) / 128) * 128), v = new DataView(m.buffer), h = Int32Array.from(H), BIG = 4294967296;
    m.set(data);
    m[n] = 128;
    v.setUint32(m.length - 4, n * 8);
    for (let at = 0; at < m.length; at += 128) {
      for (let i = 0; i < 32; i++) W[i] = v.getInt32(at + i * 4);
      for (let i = 32; i < 160; i += 2) {
        const ah = W[i - 30], al = W[i - 29], bh = W[i - 4], bl = W[i - 3];
        const lo = (W[i - 31] >>> 0) + (W[i - 13] >>> 0) + (((al >>> 1 | ah << 31) ^ (al >>> 8 | ah << 24) ^ (al >>> 7 | ah << 25)) >>> 0) + (((bl >>> 19 | bh << 13) ^ (bh >>> 29 | bl << 3) ^ (bl >>> 6 | bh << 26)) >>> 0);
        W[i] = W[i - 32] + W[i - 14] + ((ah >>> 1 | al << 31) ^ (ah >>> 8 | al << 24) ^ ah >>> 7) + ((bh >>> 19 | bl << 13) ^ (bl >>> 29 | bh << 3) ^ bh >>> 6) + Math.floor(lo / BIG);
        W[i + 1] = lo;
      }
      let [ah, al, bh, bl, ch, cl, dh, dl, eh, el, fh, fl, gh, gl, kh, kl] = h;
      for (let i = 0; i < 160; i += 2) {
        const lo1 = (kl >>> 0) + (((el >>> 14 | eh << 18) ^ (el >>> 18 | eh << 14) ^ (eh >>> 9 | el << 23)) >>> 0) + (((el & fl) ^ (~el & gl)) >>> 0) + (K[i + 1] >>> 0) + (W[i + 1] >>> 0);
        const hi1 = kh + ((eh >>> 14 | el << 18) ^ (eh >>> 18 | el << 14) ^ (el >>> 9 | eh << 23)) + ((eh & fh) ^ (~eh & gh)) + K[i] + W[i] + Math.floor(lo1 / BIG);
        const lo2 = (((al >>> 28 | ah << 4) ^ (ah >>> 2 | al << 30) ^ (ah >>> 7 | al << 25)) >>> 0) + (((al & bl) ^ (al & cl) ^ (bl & cl)) >>> 0);
        const hi2 = ((ah >>> 28 | al << 4) ^ (al >>> 2 | ah << 30) ^ (al >>> 7 | ah << 25)) + ((ah & bh) ^ (ah & ch) ^ (bh & ch)) + Math.floor(lo2 / BIG), t = lo1 % BIG, d = (dl >>> 0) + t, a = t + lo2 % BIG;
        kh = gh; kl = gl; gh = fh; gl = fl; fh = eh; fl = el;
        eh = dh + hi1 + Math.floor(d / BIG) | 0; el = d | 0;
        dh = ch; dl = cl; ch = bh; cl = bl; bh = ah; bl = al;
        ah = hi1 + hi2 + Math.floor(a / BIG) | 0; al = a | 0;
      }
      [ah, al, bh, bl, ch, cl, dh, dl, eh, el, fh, fl, gh, gl, kh, kl].forEach((x, i, all) => { if (i % 2) { const lo = (h[i] >>> 0) + (x >>> 0); h[i - 1] += all[i - 1] + Math.floor(lo / BIG); h[i] = lo; } });
    }
    const out = new Uint8Array(64), o = new DataView(out.buffer);
    h.forEach((x, i) => o.setInt32(i * 4, x));
    return out;
  }
  function crypt(word, how) { // how: a hash or the start of one, for its salt. Null when it's of another kind than $6$, or when the password is too long for the real one
    const [, times, salt] = how.match(/^\$6\$(?:rounds=(\d+)\$)?([^$]{0,16})/) || [], p = core.utf(word), s = core.utf(salt ?? ''), n = p.length;
    if (salt == null || n > 511) return null;
    const join = (...l) => { const out = new Uint8Array(l.reduce((k, x) => k + x.length, 0)); let at = 0; l.forEach((x) => { out.set(x, at); at += x.length; }); return out; }, long = (x, k) => Uint8Array.from({ length: k }, (_, i) => x[i % 64]), rounds = times == null ? 5000 : Math.min(999999999, Math.max(1000, +times));
    const b = sha512(join(p, s, p)), bits = [];
    for (let k = n; k; k >>= 1) bits.push(k & 1 ? b : p);
    let a = sha512(join(p, s, long(b, n), ...bits)), out = '';
    const P = long(sha512(join(...Array(n).fill(p))), n), S = long(sha512(join(...Array(16 + a[0]).fill(s))), s.length);
    for (let i = 0; i < rounds; i++) a = sha512(join(i & 1 ? P : a, i % 3 ? S : '', i % 7 ? P : '', i & 1 ? a : P));
    for (let i = 0, t = [0, 21, 42]; i < 21; i++, t = [t[1] + 1, t[2] + 1, t[0] + 1]) for (let k = 0, w = a[t[0]] << 16 | a[t[1]] << 8 | a[t[2]]; k < 4; k++, w >>= 6) out += A64[w & 63];
    return `$6$${times == null ? '' : `rounds=${rounds}$`}${salt}$${out}${A64[a[63] & 63]}${A64[a[63] >> 6]}`;
  }
  const salted = () => `$6$${Array.from({ length: 16 }, () => A64[Math.floor(Math.random() * 64)]).join('')}`, fits = (word, hash) => word != null && !!hash && crypt(word, hash) === hash;
  core.fits = fits;
  const waits = () => nap(seated() ? 900 : 0); // after a wrong one
  // asks for something that isn't shown while it's typed, or takes the next line of what is piped in. Null when there is none, after Ctrl+D
  async function secret(io, q, from = io.fds.in, bare) { // bare: Ctrl+D doesn't end the line
    const { err } = io.fds;
    err.write(q);
    if (from.tty) { const l = await typed({ hidden: true }); if (l != null || !bare) err.write('\n'); return l; }
    if (!from.text) return null;
    const [l, ...rest] = from.text.split('\n');
    from.text = rest.join('\n');
    return l;
  }

  /* ------------------------------------------------------------------
     The files in /etc. A line of one is a list of its fields
     ------------------------------------------------------------------ */
  const today = () => Math.floor(clock() / DAY), date = (n) => { const d = new Date(n * DAY); return Number.isNaN(+d) ? 'future' : d.toISOString().slice(0, 10); };
  const line = (f, name) => rows(f).find((l) => l[0] === name), byId = (f, id) => rows(f).find((l) => l[2] === String(id)), many = (l) => (l[3] || '').split(',').filter(Boolean); // many: who is in a group
  const kept = new WeakMap(); // of a program that runs: the files it has put aside already
  function write(path, text, { mode = 0o644, aside = true, idle } = {}) { // aside: the one before stays, as passwd- for example. idle: not when it would be the same
    const { kids } = seen(`/etc/${path.slice(0, path.lastIndexOf('/') + 1)}`), name = base(path), n = kids.get(name), p = me(), had = kept.get(p) || kept.set(p, new Set()).get(p);
    if (idle && n?.data === text) return;
    if (n && aside && !had.has(path)) { kids.set(`${name}-`, file(n.data, { uid: n.uid, gid: n.gid, mode: n.mode, at: n.at })); had.add(path); }
    if (n) Object.assign(n, { data: text, at: clock() }); else kids.set(name, file(text, { ...root, mode, at: clock() }));
  }
  const change = (f, what, aside, idle) => { const all = rows(f); write(f, (what(all) || all).map((l) => `${l.join(':')}\n`).join(''), { mode: /shadow/.test(f) ? 0o600 : 0o644, aside, idle }); }, edit = (f, name, what, aside) => change(f, (all) => { all.filter((l) => l[0] === name).forEach(what); return [...all.filter((l) => !l.moved), ...all.filter((l) => l.moved)]; }, aside), named = (l, name) => { if (l[0] !== name) Object.assign(l, { 0: name, moved: true }); }; // with another name it goes to the end of the file
  const words = (path) => (seen(path)?.data || '').split('\n').map((l) => l.trim()).filter((l) => l && l[0] !== '#');
  const defs = (more = []) => Object.fromEntries([...words('/etc/login.defs').map((l) => l.match(/^(\S+)\s+"?(.*?)"?$/)?.slice(1)).filter(Boolean), ...more.map((v) => [v.slice(0, v.indexOf('=')), v.slice(v.indexOf('=') + 1)])]);
  const number = (s, or) => (/^\d+$/.test(s ?? '') ? +s : or), says = (io, text, how) => logged(io.name, me().pid, text, how);
  const grp = (v) => (/^\d+$/.test(v) ? byId('group', +v) : line('group', v));
  const whole = (s) => { const [, sign, n] = /^\s*([-+]?)(0x[\da-f]+|0[0-7]*|[1-9]\d*)$/i.exec(s) || [], v = /^0\d/.test(n) ? parseInt(n, 8) : +n; return v < 2 ** 63 ? (sign === '-' ? -v : v) : NaN; }, days = (v) => whole(v) >= -1; // 0x10 and 010 are numbers too, 16 and 8
  const dayOf = (s) => { const m = /^\s*(\d{4})-(\d\d?)-(\d\d?)$/.exec(s), n = m && m[2] > 0 && m[2] < 13 && m[3] > 0 && m[3] < 32 ? Math.floor(Date.UTC(m[1], m[2] - 1, m[3]) / DAY) : whole(s); return s === '' ? -1 : m && n < 0 ? NaN : n; };
  const PATH = /^\/[^:\n]*$/, FIELD = /^[^:\n]*$/, isShell = (v) => /^(\*|\/[^:\n]*)?$/.test(v), aId = (v) => /^\s*\+?\d+$/.test(v) && +v < 4294967295;
  // whether a name will do: 0 it does, 1 it never does, 2 only with --badname
  const badName = (name, most = 255) => (/^$|^\.\.?$|^\d+$|^-|[\s,"'#:;/]/.test(name) || bytes(name) > most ? 1 : /^[\w.][\w.-]*\$?$/.test(name) ? 0 : 2);
  const busy = (id) => [...procs.values()].filter((p) => p.uid === id).map((p) => p.pid).sort((a, b) => a - b)[0]; // the first process of this user
  // a number nobody has yet. Users get the one after the highest, and what belongs to the system the one below the lowest
  function unused(f, d, system, like) {
    const X = f === 'passwd' ? 'UID' : 'GID', low = number(d[`${X}_MIN`], 1000), least = system ? number(d[`SYS_${X}_MIN`], 101) : low, most = system ? Math.min(low - 1, number(d[`SYS_${X}_MAX`], low - 1)) : number(d[`${X}_MAX`], 60000);
    const used = new Set(rows(f).map((l) => +l[2])), those = [...used].filter((n) => n >= least && n <= most), free = (n) => n >= least && n <= most && !used.has(n);
    if (free(like)) return like;
    for (let n = system ? Math.min(most + 1, ...those) - 1 : Math.max(least - 1, ...those) + 1; n >= least && n <= most; n += system ? -1 : 1) if (free(n)) return n;
    for (let n = system ? most : least; n >= least && n <= most; n += system ? -1 : 1) if (free(n)) return n;
    return null;
  }

  /* ------------------------------------------------------------------
     The options of the password tools: letter|word|VALUE|what it does, with ~ for a new line in that. --help, the page of the
     manual and what they take are all made from these
     ------------------------------------------------------------------ */
  const ROOT = 'R|root|CHROOT_DIR|directory to chroot into', PREFIX = 'P|prefix|PREFIX_DIR|prefix directory where are located the /etc/* files', PREFIX1 = 'P|prefix|PREFIX_DIR|directory prefix', HELP = 'h|help||display this help message and exit', KEY = 'K|key|KEY=VALUE|override /etc/login.defs defaults';
  const TOOLS = {
    useradd: ['[options] LOGIN\n       useradd -D\n       useradd -D [options]', `|badname||do not check for bad names
b|base-dir|BASE_DIR|base directory for the home directory of the~new account
|btrfs-subvolume-home||use BTRFS subvolume for home directory
c|comment|COMMENT|GECOS field of the new account
d|home-dir|HOME_DIR|home directory of the new account
D|defaults||print or change default useradd configuration
e|expiredate|EXPIRE_DATE|expiration date of the new account
f|inactive|INACTIVE|password inactivity period of the new account
F|add-subids-for-system||add entries to sub[ug]id even when adding a system user
g|gid|GROUP|name or ID of the primary group of the new~account
G|groups|GROUPS|list of supplementary groups of the new~account
${HELP}
k|skel|SKEL_DIR|use this alternative skeleton directory
${KEY}
m|create-home||create the user's home directory
M|no-create-home||do not create the user's home directory
N|no-user-group||do not create a group with the same name as~the user
o|non-unique||allow to create users with duplicate~(non-unique) UID
p|password|PASSWORD|encrypted password of the new account
r|system||create a system account
${ROOT}
${PREFIX}
s|shell|SHELL|login shell of the new account
u|uid|UID|user ID of the new account
U|user-group||create a group with the same name as the user`],
    usermod: ['[options] LOGIN', `a|append||append the user to the supplemental GROUPS~mentioned by the -G option without removing~the user from other groups
b|badname||allow bad names
c|comment|COMMENT|new value of the GECOS field
d|home|HOME_DIR|new home directory for the user account
e|expiredate|EXPIRE_DATE|set account expiration date to EXPIRE_DATE
f|inactive|INACTIVE|set password inactive after expiration~to INACTIVE
g|gid|GROUP|force use GROUP as new primary group
G|groups|GROUPS|new list of supplementary GROUPS
${HELP}
l|login|NEW_LOGIN|new value of the login name
L|lock||lock the user account
m|move-home||move contents of the home directory to the~new location (use only with -d)
o|non-unique||allow using duplicate (non-unique) UID
p|password|PASSWORD|use encrypted password for the new password
${PREFIX}
r|remove||remove the user from only the supplemental GROUPS~mentioned by the -G option without removing~the user from other groups
${ROOT}
s|shell|SHELL|new login shell for the user account
u|uid|UID|new UID for the user account
U|unlock||unlock the user account
v|add-subuids|FIRST-LAST|add range of subordinate uids
V|del-subuids|FIRST-LAST|remove range of subordinate uids
w|add-subgids|FIRST-LAST|add range of subordinate gids
W|del-subgids|FIRST-LAST|remove range of subordinate gids
S|add-subids||add entries to sub[ug]id based on system defaults`],
    userdel: ['[options] LOGIN', `f|force||force some actions that would fail otherwise~e.g. removal of user still logged in~or files, even if not owned by the user
${HELP}
r|remove||remove home directory and mail spool
${ROOT}
${PREFIX}`],
    groupadd: ['[options] GROUP', `f|force||exit successfully if the group already exists,~and cancel -g if the GID is already used
g|gid|GID|use GID for the new group
${HELP}
${KEY}
o|non-unique||allow to create groups with duplicate~(non-unique) GID
p|password|PASSWORD|use this encrypted password for the new group
r|system||create a system group
${ROOT}
${PREFIX1}
U|users|USERS|comma-separated list of users to add as\n\t                         members of this group`],
    groupmod: ['[options] GROUP', `a|append||append the users mentioned by -U option to the group ~without removing existing user members
g|gid|GID|change the group ID to GID
${HELP}
n|new-name|NEW_GROUP|change the name to NEW_GROUP
o|non-unique||allow using a duplicate (non-unique) GID
p|password|PASSWORD|change the password to this (encrypted)~PASSWORD
${ROOT}
${PREFIX}
U|users|USERS|comma-separated list of users to add as~members of this group`],
    groupdel: ['[options] GROUP', `${HELP}
${ROOT}
${PREFIX}
f|force||delete group even if it is the primary group of a user`],
    gpasswd: ['[option] GROUP', `a|add|USER|add USER to GROUP
d|delete|USER|remove USER from GROUP
${HELP}
Q|root|CHROOT_DIR|directory to chroot into
r|remove-password||remove the GROUP's password
R|restrict||restrict access to GROUP to its members
M|members|USER,...|set the list of members of GROUP
A|administrators|ADMIN,...|set the list of administrators for GROUP`, 'Except for the -A and -M options, the options cannot be combined.\n'],
    passwd: ['[options] [LOGIN]', `a|all||report password status on all accounts
d|delete||delete the password for the named account
e|expire||force expire the password for the named account
${HELP}
k|keep-tokens||change password only if expired
i|inactive|INACTIVE|set password inactive after expiration~to INACTIVE
l|lock||lock the password of the named account
q|quiet||quiet mode
r|repository|REPOSITORY|change password in REPOSITORY repository
${ROOT}
${PREFIX1}
S|status||report password status on the named account
u|unlock||unlock the password of the named account
w|warndays|WARN_DAYS|set expiration warning days to WARN_DAYS
x|maxdays|MAX_DAYS|set maximum number of days before password~change to MAX_DAYS
s|stdin||read new token from stdin`],
    chage: ['[options] LOGIN', `d|lastday|LAST_DAY|set date of last password change to LAST_DAY
E|expiredate|EXPIRE_DATE|set account expiration date to EXPIRE_DATE
${HELP}
i|iso8601||use YYYY-MM-DD when printing dates
I|inactive|INACTIVE|set password inactive after expiration~to INACTIVE
l|list||show account aging information
M|maxdays|MAX_DAYS|set maximum number of days before password~change to MAX_DAYS
${ROOT}
${PREFIX1}
W|warndays|WARN_DAYS|set expiration warning days to WARN_DAYS`],
    chpasswd: ['[options]', `c|crypt-method|METHOD|the crypt method (one of NONE SHA256 SHA512 YESCRYPT)
e|encrypted||supplied passwords are encrypted
${HELP}
${ROOT}
${PREFIX1}
s|sha-rounds||number of rounds for the SHA, BCRYPT~or YESCRYPT crypt algorithms`],
  };
  const listOf = (name) => TOOLS[name][1].split('\n').reduce((all, l) => { if (/^\t/.test(l)) all[all.length - 1][3] += `\n${l}`; else all.push(l.split('|')); return all; }, []); // one of them has a line that starts with a tab
  const helpOf = (name) => `Usage: ${name} ${TOOLS[name][0]}\n\nOptions:\n${listOf(name).map(([c, word, value, what]) => { const k = `  ${c ? `-${c}, ` : '    '}--${word}${value ? ` ${value}` : ''}`; return `${k.length > 31 ? `${k}\n${' '.repeat(32)}` : k.padEnd(32)}${what.replace(/~/g, `\n${' '.repeat(32)}`)}\n`; }).join('')}${TOOLS[name][2] || '\n'}`;
  const wrong = (io, text, code = 2) => { throw new Usage(`${text ? `${io.name}: ${text}\n` : ''}${helpOf(io.name)}`, code); };
  function given(io) { // the options of one of them, each in o by its letter and in o.all in their order, and what is left
    const list = listOf(io.name), names = list.map(([c, , value]) => c + (c && value ? ':' : '')).join('') + ({ chage: 'm:', passwd: 'n:', useradd: 'l' }[io.name] || ''); // what the help doesn't name: a shortest time between passwords, which isn't there any more, and no line in lastlog
    let got;
    try { got = io.opts(names, Object.fromEntries([...list, ...(io.name === 'useradd' ? [['l', 'no-log-init']] : [])].map(([c, word]) => [word, c || word]))); } catch (e) { if (e instanceof Usage && e.exit) wrong(io, e.message.split('\n')[0].slice(io.name.length + 2), io.name === 'passwd' ? 6 : 2); throw e; }
    const [o, rest] = got, elsewhere = list.find(([c, word]) => /^(root|prefix)$/.test(word) && o[c] != null);
    if (o.h) throw new Usage(helpOf(io.name), 0);
    if (elsewhere) stop(io, `--${elsewhere[1]} is for another system than the one that runs, and there is none in this practice shell`);
    return [Object.assign(o, { all: o.all || [] }), rest];
  }
  const LOCK = (io, f) => `Permission denied.\n${io.name}: cannot lock /etc/${f}; try again later.`, locks = (io, f, code) => { if (uid()) stop(io, LOCK(io, f), code); };
  // goes through the values in the order they were given: a test for each, and what it's called when it's wrong
  const check = (io, o, tests, code = 3) => o.all.forEach(([k, v]) => { const [fine, what] = tests[k] || []; if (fine && !(fine.test ? fine.test(v) : fine(v))) stop(io, what[0] === '-' ? what.slice(1) : `invalid ${what} '${v}'`, code); });
  const groupsIn = (io, list) => { const all = [...new Set(list.split(',').filter(Boolean))], none = all.filter((g) => !grp(g)); if (none.length) { none.slice(0, -1).forEach((g) => tell(io, `group '${g}' does not exist`)); stop(io, `group '${none[none.length - 1]}' does not exist`, 6); } return new Set(all.map((g) => grp(g)[0])); };
  const shellThere = (io, v) => { if (/^\//.test(v)) { const n = seen(v); if (!n || n.type === 'd' || !(n.mode & 0o111)) tell(io, `Warning: missing or non-executable shell '${v}'`); } };

  /* ------------------------------------------------------------------
     Users
     ------------------------------------------------------------------ */
  const DEFAULTS = { GROUP: '984', GROUPS: '', HOME: '/home', INACTIVE: '-1', EXPIRE: '', SHELL: '/bin/bash', SKEL: '/etc/skel', USRSKEL: '/usr/etc/skel', CREATE_MAIL_SPOOL: 'no', BTRFS_SUBVOLUME_HOME: 'no', BTRFS_SUBVOLUME_SYSTEM: 'no', LOG_INIT: 'yes' };
  function defaults(io) { // what useradd takes when nothing else is said, from /etc/default/useradd
    const d = { ...DEFAULTS };
    words('/etc/default/useradd').forEach((l) => { const [, k, v] = l.match(/^(\w+)=(.*)$/) || []; if (!(k in d)) return; if (k === 'GROUP') { if (grp(v)) d.GROUP = grp(v)[2]; else tell(io, `group '${v}' does not exist\n${io.name}: the GROUP= configuration in /etc/default/useradd will be ignored`); } else d[k] = v; });
    return d;
  }
  function newDefaults(io, o, d) {
    Object.entries({ b: 'HOME', e: 'EXPIRE', f: 'INACTIVE', g: 'GROUP', s: 'SHELL' }).forEach(([k, name]) => { if (o[k] != null) d[name] = k === 'g' ? grp(o.g)[2] : o[k]; });
    const left = new Map(Object.entries(d)), old = (seen('/etc/default/useradd')?.data || '').split('\n').slice(0, -1).map((l) => { const [, k] = l.match(/^(\w+)=/) || []; if (!left.has(k)) return l; const v = left.get(k); left.delete(k); return `${k}=${v}`; });
    write('default/useradd', [...old, ...[...left].map(([k, v]) => `${k}=${v}`), ''].join('\n'));
    says(io, `useradd defaults: ${['GROUP', 'HOME', 'SHELL', 'INACTIVE', 'EXPIRE', 'SKEL', 'CREATE_MAIL_SPOOL', 'LOG_INIT'].map((k) => `${k}=${d[k]}`).join(', ')}`);
  }
  const copied = (n, who) => { const { ino, links, ...same } = n; return node(n.type, { ...same, ...(n.kids && { kids: new Map([...n.kids].map(([k, x]) => [k, copied(x, who)])) }), ...who, mine: true }); };
  const each = (n, what) => { what(n); n.kids?.forEach((x) => each(x, what)); };
  function newHome(path, who, from, mode) { // with a copy of what is in /etc/skel. What leads there is made too, for root
    let at = core.disk;
    const way = path.split('/').filter(Boolean);
    way.forEach((name, i) => { let n = at.kids?.get(name); if (n?.type === 'l') n = seen(`/${way.slice(0, i + 1).join('/')}`); if (!n) { n = node('d', { kids: new Map() }, { ...(i < way.length - 1 ? root : { ...who, mode }), at: clock(), mine: true }); at.kids.set(name, n); at.at = clock(); } at = n; });
    from.forEach((dir) => seen(dir)?.kids?.forEach((n, k) => at.kids.set(k, copied(n, who))));
  }
  const known = (io, v) => { const k = v.split('=')[0]; if (!/^(((SYS|SUB)_)?[UG]ID_(MIN|MAX)|SUB_[UG]ID_(COUNT|DETERMINISTIC|STORE_BY_UID)|(MAIL|MOTD|NOLOGINS|ENVIRON|FTMP|HUSHLOGIN|ISSUE|SULOG|TTYTYPE)_FILE|MAIL_DIR|MOTD_FIRSTONLY|(ERASE|KILL)CHAR|PASS_(ALWAYS_WARN|CHANGE_TRIES|M(AX|IN)_(DAYS|LEN)|WARN_AGE)|(FAILLOG|LASTLOG|LOG_UNKFAIL|MAIL_CHECK|OBSCURE_CHECKS|PORTTIME_CHECKS|QUOTAS|SYSLOG_S[GU]|USERGROUPS)_ENAB|LOG_OK_LOGINS|LOGIN_(STRING|RETRIES|TIMEOUT|ENV_SAFELIST|KEEP_USERNAME|PLAIN_PROMPT|SHELL_FALLBACK)|ENV_(HZ|TZ|PATH|SUPATH|ROOTPATH)|ALWAYS_SET_PATH|CHFN_(AUTH|RESTRICT)|CHSH_AUTH|CONSOLE(_GROUPS)?|CREATE_HOME|DEFAULT_HOME|ENCRYPT_METHOD|FAIL_DELAY|FAKE_SHELL|FORCE_SHADOW|GRANT_AUX_GROUP_SUBIDS|HMAC_CRYPTO_ALGO|HOME_MODE|LASTLOG_UID_MAX|MAX_MEMBERS_PER_GROUP|NONEXISTENT|PREVENT_NO_AUTH|SHA_CRYPT_M(AX|IN)_ROUNDS|YESCRYPT_COST_FACTOR|SU_(NAME|WHEEL_ONLY)|TTY(GROUP|PERM)|ULIMIT|UMASK|USERDEL_CMD)$/.test(k)) throw new Usage(`configuration error - unknown item '${k}' (notify administrator)\n`, 3); }; // what /etc/login.defs can say
  function useradd(io) {
    const no = (text, code, name = '') => { says(io, `failed adding user '${name}', exit code: ${code}`); stop(io, text, code); };
    const [o, rest] = given(io), all = o.all.map(([k]) => k), d = defs(o.all.filter(([k]) => k === 'K').map(([, v]) => v)), also = () => o.b != null || o.e != null || o.f != null || o.g != null || o.s != null;
    let into = null;
    for (const [k, v] of o.all) {
      check(io, { all: [[k, v]] }, { b: [PATH, 'base directory'], c: [FIELD, 'comment'], d: [PATH, 'home directory'], e: [(x) => dayOf(x) >= -1, 'date'], f: [days, 'numeric argument'], K: [/=/, '--K requires KEY=VALUE'], p: [FIELD, 'field'], s: [isShell, 'shell'], u: [aId, 'user ID'] });
      if (k === 'K') known(io, v);
      if (k === 's') shellThere(io, v);
      if (k === 'g' && !grp(v)) stop(io, `group '${v}' does not exist`, 6);
      if (k === 'G') { if (uid()) no(LOCK(io, 'group'), 10); into = groupsIn(io, v); }
      if (k === 'D' && all.indexOf('D') > 0) wrong(io);
    }
    if (o.o && o.u == null) wrong(io, '-o flag is only allowed with the -u flag');
    if (o.k != null && !o.m) wrong(io, '-k flag is only allowed with the -m flag');
    [['U', 'g'], ['U', 'N'], ['m', 'M']].forEach(([a, b]) => { if (o[a] && o[b] != null) wrong(io, `options -${a} and -${b} conflict`); });
    const def = defaults(io);
    if (o.D) {
      if (rest.length || o.u != null || o.G != null || o.d != null || o.c != null || o.m) wrong(io);
      if (also()) { if (uid()) stop(io, 'cannot open new defaults file'); newDefaults(io, o, def); } else Object.entries(def).forEach(([k, v]) => io.line(`${k}=${v}`));
      return 0;
    }
    if (rest.length !== 1) wrong(io);
    const [name] = rest, bad = badName(name), own = o.U || (!o.N && o.g == null && /^yes$/i.test(d.USERGROUPS_ENAB || 'yes')), home = o.d ?? `${(o.b ?? def.HOME).replace(/\/+$/, '')}/${name}`;
    if (bad === 1 || (bad && !o.badname)) stop(io, `invalid user name '${name}'${bad > 1 ? ': use --badname to ignore' : ''}`, 19);
    if (line('passwd', name)) no(`user '${name}' already exists`, 9, name);
    if (own && line('group', name)) no(`group ${name} exists - if you want to add this user to that group, use -g.`, 9, name);
    locks(io, 'passwd', 1);
    if (o.u != null && !o.o && byId('passwd', +o.u)) no(`UID ${+o.u} is not unique`, 4, name);
    const id = o.u != null ? +o.u : unused('passwd', d, o.r), [low, high] = o.r ? [number(d.SYS_UID_MIN, 101), number(d.SYS_UID_MAX, 999)] : [number(d.UID_MIN, 1000), number(d.UID_MAX, 60000)];
    if (id == null) no(`Can't get unique UID (no more available UIDs)\n${io.name}: can't create user`, 4, name);
    if (o.u != null && ((!o.r && id < low) || id > high)) io.fds.err.write(`useradd warning: ${name}'s uid ${id | 0} ${o.r ? `is greater than SYS_UID_MAX ${high}` : `outside of the UID_MIN ${low} and UID_MAX ${high} range.`}\n`);
    const gid = own ? unused('group', d, o.r, id) : +(o.g != null ? grp(o.g) : [0, 0, def.GROUP])[2], shell = o.s ?? def.SHELL, expires = dayOf(o.e ?? def.EXPIRE), idle = o.f != null ? whole(o.f) : number(def.INACTIVE, -1);
    if (gid == null) no(`Can't get unique GID (no more available GIDs)\n${io.name}: can't create group`, 4, name);
    into ||= new Set(def.GROUPS.split(',').filter((g) => grp(g)));
    if (own) { change('group', (l) => [...l, [name, 'x', gid, '']]); change('gshadow', (l) => [...l, [name, '!', '', '']]); says(io, `new group: name=${name}, GID=${gid}`); }
    change('passwd', (l) => [...l, [name, 'x', id, gid, o.c ?? '', home, shell]]);
    change('shadow', (l) => [...l, [name, o.p ?? '!', today(), '', '', '', idle < 0 ? '' : idle, expires < 0 ? '' : expires, '']]);
    says(io, `new user: name=${name}, UID=${id}, GID=${gid}, home=${home}, shell=${shell}, from=${seated() ? `/dev/${me().tty}` : 'none'}`);
    join1(io, name, into);
    if ((o.m || (!o.r && /^yes$/i.test(d.CREATE_HOME))) && !o.M) {
      if (seen(home)) { tell(io, `warning: the home directory ${home} already exists.`); tell(io, 'Not copying any file from skel directory into it.'); } else newHome(home, { uid: id, gid }, o.k != null ? [o.k] : [def.USRSKEL, def.SKEL], parseInt(d.HOME_MODE, 8) || 0o777 & ~(parseInt(d.UMASK, 8) || 0o022));
    }
    return 0;
  }
  // puts someone in these groups, and with only out of every other one. What was changed goes to the journal
  function join1(io, name, into, how = 'add', files = ['group', 'gshadow']) {
    for (const [f, word] of files.map((f) => [f, f === 'group' ? f : 'shadow group'])) change(f, (all) => { for (const l of all) { const has = many(l), here = into.has(l[0]), next = how === 'out' ? here && has.includes(name) : here ? !has.includes(name) : how === 'only' && has.includes(name); if (!next) continue; const gone = has.includes(name); l[3] = (gone ? has.filter((x) => x !== name) : [...has, name]).join(','); says(io, `${gone ? 'delete' : 'add'} '${name}' ${gone ? 'from' : 'to'} ${word} '${l[0]}'`); } }, undefined, true);
  }
  function usermod(io) {
    const [o, rest] = given(io), ids = (v) => { const [, a, b] = /^(\d+)-(\d+)$/.exec(v) || []; return +a <= +b; };
    let into = null;
    for (const [k, v] of o.all) {
      check(io, { all: [[k, v]] }, { c: [FIELD, 'field'], d: [FIELD, 'field'], e: [(x) => dayOf(x) >= -1, 'date'], f: [days, 'numeric argument'], s: [isShell, 'shell'], u: [aId, 'user ID'], ...Object.fromEntries([...'vVwW'].map((x) => [x, [ids, `subordinate ${/v/i.test(x) ? 'u' : 'g'}id range`]])) });
      if (k === 'd' && v && v[0] !== '/') stop(io, 'homedir must be an absolute path', 3);
      if (k === 'l' && (badName(v) === 1 || (badName(v) && !o.b))) stop(io, `invalid user name '${v}'${badName(v) > 1 ? ': use --badname to ignore' : ''}`, 3);
      if (k === 's') shellThere(io, v);
      if (k === 'g' && !grp(v)) stop(io, `group '${v}' does not exist`, 6);
      if (k === 'G') into = groupsIn(io, v);
    }
    if (rest.length !== 1) wrong(io);
    const [name] = rest, was = line('passwd', name);
    if (!was) stop(io, `user '${name}' does not exist`, 6);
    if (!o.all.length) wrong(io, 'no options');
    [['a', 'G'], ['r', 'G'], ['o', 'u'], ['m', 'd']].forEach(([a, b]) => { if (o[a] && o[b] == null) wrong(io, `-${a} flag is only allowed with the -${b} flag`); });
    if (o.a && o.r) wrong(io, '-r and -a are mutually exclusive flags');
    if ((o.L ? 1 : 0) + (o.U ? 1 : 0) + (o.p != null ? 1 : 0) > 1) wrong(io, 'the -L, -p, and -U flags are exclusive');
    if ('vVwW'.split('').some((k) => o[k] != null) || o.S) stop(io, `/etc/sub${/[wW]/.test(o.all.map(([k]) => k).join('')) ? 'g' : 'u'}id does not exist, you cannot use the flags -${o.w != null || o.W != null ? 'w or -W' : 'v or -V'}`, 2);
    const id = o.u != null ? +o.u : +was[2], next = o.l ?? name, gid = o.g != null ? +grp(o.g)[2] : +was[3], old = { id: +was[2], gid: +was[3], home: was[5], shell: was[6] }, moves = id !== old.id || next !== name || (o.d != null && o.d !== old.home), shadow = line('shadow', name);
    if (id !== old.id && !o.o && byId('passwd', id)) stop(io, `UID '${id}' already exists`, 4);
    if (next !== name && line('passwd', next)) stop(io, `user '${next}' already exists`, 9);
    if (moves && busy(old.id) != null) stop(io, `user ${name} is currently used by process ${busy(old.id)}`, 8);
    locks(io, 'passwd', 1);
    if (o.U && /^!+$/.test(shadow?.[1] || '')) { tell(io, "unlocking the user's password would result in a passwordless account."); io.fds.err.write("You should set a password with usermod -p to unlock this user's password.\n"); return 20; }
    const home = o.d != null && o.d !== old.home ? o.d : null, from = seen(old.home);
    const never = (v) => (v < 0 ? '' : String(v)), e = o.e != null ? never(dayOf(o.e)) : shadow?.[7], f = o.f != null ? never(whole(o.f)) : shadow?.[6];
    const there = { c: was[4], d: old.home, e: shadow?.[7], f: shadow?.[6], g: old.gid, l: name, s: old.shell, u: old.id }, to = { ...o, e, f, g: gid, u: id }, does = (some) => o.all.some(([k]) => some.includes(k) && (!(k in there) || to[k] !== there[k])); // what is so already isn't written
    const changed = (what, a, b) => { if (String(a) !== String(b)) says(io, `change user '${next}' ${what} from '${a}' to '${b}'`); };
    if (next !== name) says(io, `change user name '${name}' to '${next}'`);
    changed('home', old.home, o.d ?? old.home); changed('UID', old.id, id); changed('GID', old.gid, gid); changed('shell', old.shell, o.s ?? old.shell);
    if (does('cdgLlpsuU')) edit('passwd', name, (l) => { named(l, next); Object.assign(l, [next, l[1], id, gid, o.c ?? l[4], o.d?.replace(/(.)\/$/, '$1') ?? l[5], o.s ?? l[6]]); });
    if (/[:\n]/.test(o.p)) { says(io, `change user '${next}' password`); const no = 'failure while writing changes to /etc/shadow'; says(io, no, { pri: 3 }); stop(io, no); }
    if (shadow && does('efLlpU')) edit('shadow', name, (l) => {
      changed('inactive', l[6] || -1, f || -1);
      changed('expiration', l[7] ? date(l[7]) : 'never', e ? date(e) : 'never');
      if (o.L && l[1][0] !== '!') { says(io, `lock user '${next}' password`); l[1] = `!${l[1]}`; }
      if (o.U && l[1][0] === '!') { says(io, `unlock user '${next}' password`); l[1] = l[1].slice(1); }
      if (o.p != null) { says(io, `change user '${next}' password`); l[1] = o.p; l[2] = today(); }
      named(l, next);
      Object.assign(l, [next, l[1], l[2], '', l[4], l[5], f, e]);
    });
    if (next !== name) for (const [f, word] of [['group', 'group'], ['gshadow', 'shadow group']]) change(f, (all) => all.forEach((l) => { for (const i of f === 'group' ? [3] : [2, 3]) if ((l[i] || '').split(',').includes(name)) { l[i] = [...l[i].split(',').filter((x) => x !== name), next].join(','); says(io, `change ${i === 2 ? 'admin ' : ''}'${name}' to '${next}' in ${word} '${l[0]}'`); } }), undefined, true);
    if (into) join1(io, next, into, o.a ? 'add' : o.r ? 'out' : 'only');
    if (o.m && home != null) {
      if (home && seen(home)) stop(io, `directory ${home} exists`, 12);
      if (!from) { tell(io, `The previous home directory (${old.home}) does not exist or is inaccessible. Move cannot be completed.`); return 0; }
      if (!home || old.home === '/' || seen(over(home))?.type !== 'd') stop(io, `cannot rename directory ${old.home} to ${home}`, 12);
      newHome(home, { uid: id, gid }, [], 0o755);
      seen(over(old.home)).kids.delete(base(old.home));
      seen(over(home)).kids.set(base(home), from);
      core.host.changed?.();
    }
    const now = seen(o.d ?? old.home);
    if (now && (id !== old.id || gid !== old.gid)) each(now, (n) => { if (n.uid === old.id) n.uid = id; if (n.gid === old.gid) n.gid = gid; });
    return 0;
  }
  const over = (path) => path.replace(/\/[^/]*\/?$/, '') || '/';
  function userdel(io) {
    const [o, rest] = given(io);
    if (rest.length !== 1) wrong(io);
    const [name] = rest, l = line('passwd', name);
    if (!l) stop(io, `user '${name}' does not exist`, 6);
    const [, , id, gid, , home] = l, at = busy(+id), own = line('group', name), primary = (g) => rows('passwd').some((x) => x[0] !== name && x[3] === g[2]);
    if (at != null) { tell(io, `user ${name} is currently used by process ${at}`); if (!o.f) return 8; }
    locks(io, 'passwd', 1);
    says(io, `delete user '${name}'`);
    ['passwd', 'shadow'].forEach((f) => change(f, (all) => all.filter((x) => x[0] !== name)));
    const every = new Set(rows('group').map((g) => g[0]));
    join1(io, name, every, 'out', ['group']);
    if (own && /^yes$/i.test(defs().USERGROUPS_ENAB || '')) {
      if (many(line('group', name)).length) tell(io, `group ${name} not removed because it has other members.`);
      else if (primary(own) && !o.f) tell(io, `group ${name} is the primary group of another user and is not removed.`);
      else if (own[2] !== gid) tell(io, `group ${name} not removed because it is not the primary group of user ${name}.`);
      else { ['group', 'gshadow'].forEach((f) => change(f, (all) => all.filter((x) => x[0] !== name))); says(io, `removed group '${name}' owned by '${name}'`); says(io, `removed shadow group '${name}' owned by '${name}'`); }
    }
    join1(io, name, every, 'out', ['gshadow']);
    if (!o.r) return 0;
    const mail = `${defs().MAIL_DIR || '/var/mail'}/${name}`, box = seen(mail), dir = seen(home);
    if (box) seen(over(mail)).kids.delete(name); else tell(io, `${name} mail spool (${mail}) not found`);
    if (!dir) { tell(io, `${name} home directory (${home}) not found`); return 0; }
    if (dir.uid !== +id && !o.f) { tell(io, `${home} not owned by ${name}, not removing`); return 12; }
    seen(over(home)).kids.delete(base(home));
    core.host.changed?.();
    return 0;
  }

  /* ------------------------------------------------------------------
     Groups
     ------------------------------------------------------------------ */
  function groupadd(io) {
    const [o, rest] = given(io), d = defs(o.all.filter(([k]) => k === 'K').map(([, v]) => v));
    check(io, o, { g: [aId, 'group ID'], K: [/=/, '--K requires KEY=VALUE'] });
    o.all.forEach(([k, v]) => { if (k === 'K') known(io, v); });
    if (o.o && o.g == null) wrong(io);
    if (rest.length !== 1) wrong(io);
    const [name] = rest;
    if (badName(name, 32)) stop(io, `'${name}' is not a valid group name`, 3);
    if (line('group', name)) { if (o.f) return 0; stop(io, `group '${name}' already exists`, 9); }
    let id = o.g != null ? +o.g : null;
    if (id != null && !o.o && byId('group', id)) { if (!o.f) stop(io, `GID '${id}' already exists`, 4); id = null; }
    locks(io, 'group', 10);
    id ??= unused('group', d, o.r);
    if (id == null) stop(io, "Can't get unique GID (no more available GIDs)", 4);
    const those = o.U ? [...new Set(o.U.split(','))] : [], none = those.find((u) => !line('passwd', u));
    if (none != null) { io.fds.err.write(`Invalid member username ${none}\n`); [' to /etc/gshadow', ' to /etc/group', ''].forEach((f) => says(io, `failed to add group ${name}${f}`, { pri: 3 })); return 10; }
    change('group', (l) => [...l, [name, 'x', id, those.join(',')]]);
    says(io, `group added to /etc/group: name=${name}, GID=${id}`);
    if (/[:\n]/.test(o.p)) { [' to /etc/gshadow', ''].forEach((f) => says(io, `failed to add group ${name}${f}`, { pri: 3 })); stop(io, 'failure while writing changes to /etc/gshadow', 10); }
    change('gshadow', (l) => [...l, [name, o.p ?? '!', '', those.join(',')]]);
    says(io, `group added to /etc/gshadow: name=${name}`);
    says(io, `new group: name=${name}, GID=${id}`);
    return 0;
  }
  function groupmod(io) {
    const [o, rest] = given(io);
    check(io, o, { g: [aId, 'group ID'] });
    if (rest.length !== 1 || (o.o && o.g == null)) wrong(io);
    const [name] = rest, l = line('group', name), next = o.n ?? name, id = o.g != null ? +o.g : +l?.[2];
    if (!l) stop(io, `group '${name}' does not exist`, 6);
    if (next !== name && badName(next, 32)) stop(io, `invalid group name '${next}'`, 3);
    if (next !== name && line('group', next)) stop(io, `group '${next}' already exists`, 9);
    if (id !== +l[2] && !o.o && byId('group', id)) stop(io, `GID '${id}' already exists`, 4);
    locks(io, 'group', 10);
    const those = o.U === '' ? [] : o.U && [...new Set(o.U.split(','))], none = those?.find((u) => !line('passwd', u)), moved = id !== +l[2], renamed = next !== name;
    if (none != null) { io.fds.err.write(`Invalid member username ${none}\n`); [`gshadow (group ${name})`, `group (group ${name}/${l[2]})`].forEach((f) => says(io, `failed to change /etc/${f}`, { pri: 3 })); return 10; }
    const what1 = `${renamed ? `, new name: ${next}` : ''}${o.p != null ? ', new password' : ''}`, what = `${what1}${moved ? `, new gid: ${id}` : ''}`, shadowed = renamed || o.p != null || those;
    if (/[:\n]/.test(o.p)) { says(io, `group changed in /etc/group (group ${name}/${l[2]}${what})`); edit('group', name, (x) => { named(x, next); x[2] = id; }); says(io, `failed to change /etc/gshadow (group ${name}${what1})`, { pri: 3 }); stop(io, 'failure while writing changes to /etc/gshadow', 10); }
    (shadowed ? ['group', 'gshadow'] : ['group']).forEach((f) => edit(f, name, (x) => { named(x, next); if (f === 'group') x[2] = id; else if (o.p != null) x[1] = o.p; if (those) x[3] = (o.a ? [...new Set([...many(x), ...those])] : those).join(','); }));
    says(io, `group changed in /etc/group (group ${name}/${l[2]}${what})`);
    if (shadowed) says(io, `group changed in /etc/gshadow (group ${name}${what1})`);
    if (moved) { change('passwd', (all) => { all.forEach((x) => { if (x[3] === l[2]) x[3] = id; }); }, true, true); says(io, `group changed in /etc/passwd (group ${name}/${l[2]}${what.replace(', new password', '')})`); }
    return 0;
  }
  function groupdel(io) {
    const [o, rest] = given(io);
    if (rest.length !== 1) wrong(io);
    const [name] = rest, l = line('group', name), whose = l && rows('passwd').find((u) => u[3] === l[2]);
    if (!l) stop(io, `group '${name}' does not exist`, 6);
    if (whose && !o.f) stop(io, `cannot remove the primary group of user '${whose[0]}'`, 8);
    locks(io, 'group', 10);
    ['group', 'gshadow'].forEach((f) => { change(f, (all) => all.filter((x) => x[0] !== name)); says(io, `group '${name}' removed from /etc/${f}`); });
    says(io, `group '${name}' removed`);
    return 0;
  }
  async function gpasswd(io) {
    const [o, rest] = given(io), asked = 'adrRMA'.split('').filter((k) => o[k] != null), by = owner(uid());
    if (rest.length !== 1 || (asked.length > 1 && asked.join('') !== 'MA')) wrong(io);
    const [name] = rest, l = line('group', name), g = line('gshadow', name) || [name, l?.[1] ?? 'x', '', l?.[3] || ''], here = (u) => { if (!line('passwd', u)) stop(io, `user '${u}' does not exist`, 3); };
    if (o.a != null) here(o.a);
    for (const list of [o.M, o.A]) if (list) list.split(',').forEach(here);
    if (!l) stop(io, `group '${name}' does not exist in /etc/group`, 3);
    const mayDo = !uid() || (g[2] || '').split(',').includes(by), no = () => { says(io, `${by} failed to ${o.a != null ? `add user ${o.a} to` : o.d != null ? `remove user ${o.d} from` : o.r ? 'remove password of' : o.R ? 'restrict access to' : o.A != null ? 'set the administrators of' : o.M != null ? 'set the members of' : 'change password of'} group ${name}${o.A != null || o.M != null ? ` to ${o.A ?? o.M}` : ''}: Permission denied`, { pri: 3 }); stop(io, 'Permission denied.'); };
    if (!mayDo || ((o.M != null || o.A != null) && uid())) no();
    const now = (what) => { if (!line('gshadow', name)) change('gshadow', (all) => [...all, g]); ['group', 'gshadow'].forEach((f) => edit(f, name, (x) => what(x, f))); };
    if (o.a != null) { io.line(`Adding user ${o.a} to group ${name}`); now((x) => { x[3] = [...new Set([...many(x), o.a])].join(','); }); says(io, `user ${o.a} added by ${by} to group ${name}`); return 0; }
    if (o.d != null) {
      io.line(`Removing user ${o.d} from group ${name}`);
      if (!many(l).includes(o.d) && !many(g).includes(o.d)) stop(io, `user '${o.d}' is not a member of '${name}'`, 3);
      now((x) => { x[3] = many(x).filter((u) => u !== o.d).join(','); });
      says(io, `user ${o.d} removed by ${by} from group ${name}`);
      return 0;
    }
    if (o.r || o.R) { now((x, f) => { if (f === 'gshadow') x[1] = o.r ? '' : '!'; }); says(io, o.r ? `password of group ${name} removed by ${by}` : `access to group ${name} restricted by ${by}`); return 0; }
    if (o.M != null || o.A != null) {
      now((x, f) => { if (o.M != null) x[3] = o.M; if (o.A != null && f === 'gshadow') x[2] = o.A; });
      if (o.A != null) says(io, `administrators of group ${name} set by ${by} to ${o.A}`);
      if (o.M != null) says(io, `members of group ${name} set by ${by} to ${o.M}`);
      return 0;
    }
    if (!seated()) stop(io, 'Not a tty');
    io.line(`Changing the password for group ${name}`);
    const { task } = core, cut = new Error('^C');
    me().on = { INT: () => core.later(() => task.no?.(cut)) };
    for (let i = 0; i < 3; i++) {
      let a, b;
      try { a = await secret(io, 'New Password: ') ?? ''; b = await secret(io, 'Re-enter new password: ') ?? ''; } catch (e) { if (e !== cut) throw e; io.line(); return 2; }
      if (a === b) { const salt = salted(), hash = crypt(a, salt) ?? stop(io, `failed to crypt password with salt '${salt}': ${LONG}`); now((x, f) => { if (f === 'gshadow') x[1] = hash; }); says(io, `password of group ${name} changed by ${by}`); return 0; }
      if (i < 2) io.line("They don't match; try again");
    }
    stop(io, 'Try again later');
  }

  /* ------------------------------------------------------------------
     Passwords, and how long they last
     ------------------------------------------------------------------ */
  const TOKEN = 'Authentication token manipulation error', LONG = 'Numerical result out of range', SHORTER = 'You must choose a shorter password.', LOST = 'Authentication service cannot retrieve authentication info';
  const setuid = () => Object.assign(me(), { uid: 0, gid: 0 }); // these belong to root and have the s in their mode, so they run as root whoever starts them
  function renewed(io, name, word) { // '' when it went well
    const hash = crypt(word, salted()), pam = (text, pri) => says(io, `pam_unix(${io.name}:chauthtok): ${text}`, { pri });
    if (!hash) { pam('Algo sha512 not supported by the crypto backend.', 3); pam('crypt() failure or out of memory for password', 2); return 'Memory buffer error'; }
    edit('shadow', name, (l) => { l[1] = hash; l[2] = today(); }, false);
    pam(`password changed for ${name}`, 5);
    return '';
  }
  const refused = (io) => says(io, `pam_unix(${io.name}:chauthtok): new password not acceptable`, { pri: 5 });
  function piped(io, name, word) { // the same without anybody to ask. What is wrong with it is said for each of the three tries
    if (word && bytes(word) <= 512) return renewed(io, name, word);
    refused(io);
    io.fds.err.write(`${word ? SHORTER : 'No password has been supplied.'}\n`.repeat(3));
    return TOKEN;
  }
  // asks for a new password, and gives back what went wrong if something did. old: they have to know the one they have
  async function renew(io, name, old) {
    const say = (text) => io.fds.err.write(`${text}\n`), had = line('shadow', name);
    let word = null;
    if (!had) return LOST;
    if (old && had[1]) {
      say(`Changing password for ${name}.`);
      word = await secret(io, 'Current password: ');
      if (word == null) { says(io, `pam_unix(${io.name}:chauthtok): password - (old) token not obtained`, { pri: 5 }); return TOKEN; }
      if (!fits(word, had[1])) { logged(io.name, me().pid, `pam_unix(${io.name}:chauthtok): authentication failure; logname=${owner(uid())} uid=${uid()} euid=0 tty= ruser= rhost=  user=${name}`, { pri: 5 }); await waits(); return 'Authentication failure'; }
    }
    for (let i = 0; i < 3; i++) {
      const a = await secret(io, 'New password: '), b = a == null ? null : await secret(io, 'Retype new password: ');
      if (b == null) { say('Password change has been aborted.'); return TOKEN; }
      if (a !== b) { say('Sorry, passwords do not match.'); return 'Failed preliminary check by password service'; }
      if (a && a !== word && bytes(a) <= 512) return renewed(io, name, a);
      say(!a ? 'No password has been supplied.' : a === word ? 'The password has not been changed.' : SHORTER);
    }
    refused(io);
    return TOKEN;
  }
  const status = (io, name) => { const l = line('shadow', name); io.line(l ? [name, /^[!*]/.test(l[1]) ? 'L' : l[1] ? 'P' : 'NP', l[2] === '' ? 'never' : date(+l[2]), -1, l[4] || -1, l[5] || -1, l[6] || -1].join(' ') : `${name} P`); };
  async function passwd(io) {
    const [o, rest] = given(io), self = byId('passwd', uid())?.[0], some = 'deiluwx'.split('').some((k) => o[k] != null), aging = { x: 4, w: 5, i: 6 };
    if (!self) { says(io, `Cannot determine the user name of the caller (UID ${uid()})`, { pri: 4 }); stop(io, 'Cannot determine your user name.'); }
    o.all.forEach(([k, v]) => { if (k === 'n') wrong(io, '', 6); if (k in aging && !days(v)) wrong(io, `invalid numeric argument '${v}'`, 6); });
    if (o.r != null && o.r !== 'files') stop(io, `repository ${o.r} not supported`, 6);
    if (rest.length > 1) wrong(io);
    const name = rest[0] ?? self;
    if (badName(name) === 1) stop(io, 'Provided user name is not a valid name');
    if (o.a) { if (some || !o.S || rest.length) wrong(io); if (uid()) stop(io, 'Permission denied.'); rows('passwd').forEach((l) => status(io, l[0])); return 0; }
    if ((o.S && (some || o.k)) || (some && (o.k || !rest.length))) wrong(io);
    if (some && uid()) stop(io, 'Permission denied.');
    const l = line('passwd', name);
    if (!l) stop(io, `user '${name}' does not exist`);
    if (uid() && +l[2] !== uid()) { says(io, `can't view or modify password information for ${name}`, { pri: 4 }); stop(io, `You may not view or modify password information for ${name}.`); }
    if (o.S) { status(io, name); return 0; }
    if (o.s) { if (uid()) stop(io, 'only root can use --stdin/-s option'); const no = piped(io, name, (await io.stdin()).split('\n')[0]); if (no) { tell(io, `(user ${name}) pam_chauthtok() failed, error:`); io.fds.err.write(`${no}\n`); } return 0; }
    setuid();
    if (!some) {
      ['HUP', 'INT', 'QUIT', 'TERM', 'TSTP'].forEach((s) => me().deaf.add(s)); // a password is changed or it isn't: Ctrl+C and Ctrl+Z do nothing here
      const no = await renew(io, name, uid() !== 0 || !!o.k);
      tell(io, no || 'password updated successfully');
      if (no) tell(io, 'password unchanged');
      return no ? 10 : 0;
    }
    const s = line('shadow', name);
    if (o.u && /^!+$/.test(s?.[1] || '')) { tell(io, 'unlocking the password would result in a passwordless account.'); io.fds.err.write('You should set a password with usermod -p to unlock the password of this account.\n'); return 3; }
    edit('shadow', name, (x) => {
      if (o.d) x[1] = '';
      if (o.l && x[1][0] !== '!') x[1] = `!${x[1]}`;
      if (o.u && x[1][0] === '!') x[1] = x[1].slice(1);
      if (o.e) x[2] = 0;
      Object.entries(aging).forEach(([k, i]) => { if (o[k] != null) x[i] = whole(o[k]) < 0 ? '' : whole(o[k]); });
      x[3] = '';
    });
    says(io, `password for '${name}' changed by '${self}'`);
    if (!o.q) tell(io, 'password changed.');
    return 0;
  }
  const heard = async (io, q) => { io.out(q); if (io.fds.in.tty) return typed(); const { text } = io.fds.in, [l, ...rest] = text.split('\n'); io.fds.in.text = rest.join('\n'); return text ? l : null; }; // the answer to a question, or null
  async function chage(io) {
    const [o, rest] = given(io), asked = o.all.filter(([k]) => k !== 'l' && k !== 'i');
    asked.forEach(([k, v]) => { if (k === 'm') wrong(io); if (/[dE]/.test(k) ? !(dayOf(v) >= -1) : !days(v)) wrong(io, `invalid ${/[dE]/.test(k) ? 'date' : 'numeric argument'} '${v}'`); });
    if (rest.length !== 1) wrong(io);
    if (o.l && asked.length) wrong(io, 'do not include "l" with other flags');
    const [name] = rest, l = line('passwd', name), s = line('shadow', name), at = { d: 2, M: 4, W: 5, I: 6, E: 7 };
    if (uid() && !o.l) stop(io, 'Permission denied.');
    if (!l) stop(io, `user '${name}' does not exist in /etc/passwd`);
    if (uid() && +l[2] !== uid()) stop(io, 'Permission denied.');
    const now = (k) => { const v = s?.[at[k]] ?? ''; return v === '' ? -1 : +v; };
    if (o.l) {
      const [last, most, warn, idle, end] = 'dMWIE'.split('').map(now), text = (n) => { const d = new Date(n * DAY); return o.i ? date(n) : `${MONTHS[d.getUTCMonth()]} ${String(d.getUTCDate()).padStart(2, '0')}, ${d.getUTCFullYear()}`; }, must = last === 0 && 'password must be changed', never = last < 0 || most < 0;
      [['Last password change\t\t\t\t\t', must || (last < 0 ? 'never' : text(last))], ['Password expires\t\t\t\t\t', must || (never ? 'never' : text(last + most))], ['Password inactive\t\t\t\t\t', must || (never || idle < 0 ? 'never' : text(last + most + idle))], ['Account expires\t\t\t\t\t\t', end < 0 ? 'never' : text(end)], ['Maximum number of days between password change\t\t', most], ['Number of days of warning before password expires\t', warn]].forEach(([k, v]) => io.line(`${k}: ${v}`));
      return 0;
    }
    if (!asked.length) {
      io.line(`Changing the aging information for ${name}\nEnter the new value, or press ENTER for the default\n`);
      let end = false;
      for (const [k, what] of [['M', 'Maximum Password Age'], ['d', 'Last Password Change (YYYY-MM-DD)'], ['W', 'Password Expiration Warning'], ['I', 'Password Inactive'], ['E', 'Account Expiration Date (YYYY-MM-DD)']]) {
        const dated = /[dE]/.test(k), was = now(k), q = `\t${what} [${dated && was >= 0 ? date(was) : was}]: `, a = end ? io.out(q) : await heard(io, q);
        end ||= a == null; // after Ctrl+D the rest stays as it was
        if (!a) continue;
        if (dated ? !(dayOf(a) >= -1) : !days(a)) stop(io, 'error changing fields');
        o[k] = a;
      }
    }
    if (!s) change('shadow', (all) => [...all, [name, l[1], '', '', '', '', '', '', '']]);
    edit('shadow', name, (x) => { Object.entries(at).forEach(([k, i]) => { if (o[k] == null) return; const v = /[dE]/.test(k) ? dayOf(o[k]) : whole(o[k]); x[i] = v < 0 ? '' : v; }); x[3] = ''; });
    says(io, `changed password expiry for ${name}`);
    return 0;
  }
  async function chpasswd(io) { // name:password, a line each
    const [o] = given(io), ready = [], sorry = (n, name, why) => { tell(io, `(user ${name}) pam_chauthtok() failed, error:`); io.fds.err.write(`${why}\n`); tell(io, `(line ${n}, user ${name}) password not changed`); };
    let bad = false;
    if (o.e) locks(io, 'passwd', 1);
    const take = (l, n) => {
      const at = l.indexOf(':'), name = l.slice(0, at), word = l.slice(at + 1);
      if (at < 0) tell(io, `line ${n}: missing new password`);
      else if (o.e && !/^(\$\w+\$.+|[./\dA-Za-z]{13}|[!*].*)?$/.test(word)) tell(io, `(line ${n}, user ${name}) invalid password hash`);
      else if (o.e && !line('passwd', name)) tell(io, `line ${n}: user '${name}' does not exist`);
      else if (o.e) { ready.push([name, word]); return; }
      else if (uid()) sorry(n, name, 'Authentication token lock busy');
      else if (!line('passwd', name)) { says(io, `pam_unix(chpasswd:chauthtok): user "${name}" does not exist in /etc/passwd`, { pri: 7 }); sorry(n, name, 'User not known to the underlying authentication module'); }
      else { const no = piped(io, name, word); if (!no) return; sorry(n, name, no); }
      bad = true;
    };
    if (io.fds.in.tty) for (let n = 1, l; (l = await typed()) != null; n++) take(l, n); else (await io.stdin()).replace(/\n$/, '').split('\n').forEach((l, i, all) => { if (l || all.length > 1) take(l, i + 1); });
    if (o.e && bad) tell(io, 'error detected, changes ignored');
    if (o.e && !bad) ready.forEach(([name, word]) => edit('shadow', name, (l) => { l[1] = word; l[2] = today(); l[3] = ''; }));
    return bad ? 1 : 0;
  }

  /* ------------------------------------------------------------------
     Being somebody else: su and newgrp
     ------------------------------------------------------------------ */
  // Does something as another user, with their groups and an environment of its own. After it everything is as it was, except in a shell that opened meanwhile. over: what to do when it's all done
  async function as(who, env, what, over) {
    const { sh, exported } = core, p = me(), was = { uid: sh.uid, cred: sh.cred, cwd: sh.cwd, old: sh.old, umask: sh.umask, vars: sh.vars }, had = [...exported], wear = (x, names) => { Object.assign(sh, x); exported.clear(); names.forEach((k) => exported.add(k)); };
    let open = false;
    wear({ ...who, vars: new Map(env) }, [...env.keys()]);
    p.passes = true;
    try { return await what(); } catch (e) { open = e instanceof Into; throw e; } finally { wear(was, had); if (open) p.over = over; else over?.(); }
  }
  const environ = () => new Map([...core.sh.vars].filter(([k]) => core.exported.has(k)));
  // runs a shell: one to type in, or with these arguments. first: its name there, -bash when it's a login
  function shellOf(io, path, args, login, name = base(path), alone = false) { // alone: in a session of its own, without a terminal
    const n = core.at(path), is = /^(ba)?sh$/.test(n?.prog || ''), first = login ? `-${base(path)}` : name;
    if (!n || n.type === 'd' || !can(n)) { io.fds.err.write(`${io.name}: failed to execute ${path}: ${n ? 'Permission denied' : SAY.ENOENT}\n`); return n ? 126 : 127; }
    if (is && !args.length && io.fds.in.tty) return opens(io, { args: [first], login, stays: true });
    return start([path, ...args], { ...io.fds, zero: first, alone }, true);
  }
  const can = (n) => core.can(n, 1);
  // what PAM looks at before it lets someone in: over when the account has ended, late when nobody chose a new password in time,
  // new when they have to choose one now, soon when they should. '' is fine
  function standing(io, name) {
    const [, , last, , most, warn, idle, end] = line('shadow', name) || [], now = today(), left = last && most ? +last + +most - now : Infinity, says1 = (text, pri = 5) => says(io, `pam_unix(${io.name}:account): ${text}`, { pri });
    if (end && now >= +end) { says1(`account ${name} has expired (account expired)`); return ['over']; }
    if (last === '0') { says1(`expired password for user ${name} (root enforced)`); return ['new', 'administrator enforced']; }
    if (idle && left <= -idle) { says1(`account ${name} has expired (failed to change password)`); return ['late']; }
    if (left <= 0) { says1(`expired password for user ${name} (password aged)`, 7); return ['new', 'password expired']; }
    if (warn && left <= warn) { says1(`password for user ${name} will expire in ${left} days`, 7); return ['soon', left]; }
    return [''];
  }
  async function admits(io, name) { // asks for a new password if one is due, and gives back what is wrong
    const [how, more] = standing(io, name), say = (text) => io.fds.err.write(`${text}\n`);
    if (how === 'over' || how === 'late') { say('Your account has expired; please contact your system administrator.'); return how === 'over' ? 'User account has expired' : 'Authentication token expired'; }
    if (how === 'new') { say(`You are required to change your password immediately (${more}).`); return renew(io, name, true); }
    if (how) say(`Warning: your password will expire in ${more} day${more === 1 ? '' : 's'}.`);
    return '';
  }
  async function su(io) {
    const [o, rest] = io.opts('mpw:g:G:lc:fs:PThV\x01:', { 'preserve-environment': 'p', 'whitelist-environment': 'w', group: 'g', 'supp-group': 'G', login: 'l', command: 'c', 'session-command': '\x01', fast: 'f', shell: 's', pty: 'P', 'no-pty': 'T', version: 'V' }), line1 = o.c ?? o['\x01'];
    if (o.h) throw new Usage(PROGRAMS.su.help, 0);
    const login = !!o.l || rest[0] === '-';
    if (rest[0] === '-') rest.shift();
    const name = rest.length ? rest.shift() : 'root', l = line('passwd', name), by = byId('passwd', uid())?.[0] ?? '', seat = io.fds.in.tty ? me().tty.replace('?', 'pts/0') : 'none', keeps = (o.m || o.p) && !login, sorry = (text) => { says(io, `FAILED SU (to ${name}) ${by} on ${seat}`, { pri: 5 }); stop(io, text); };
    if (!l) stop(io, `user ${name} does not exist or the user entry does not contain all the required fields`);
    const id = +l[2], asked = (o.all || []).filter(([k]) => k === 'g' || k === 'G').map(([k, v]) => { if (uid()) stop(io, 'only root can specify alternative groups'); if (!grp(v)) stop(io, `group ${v} does not exist`); return [k, +grp(v)[2]]; });
    if ((o.m || o.p) && login) tell(io, "ignoring --preserve-environment, it's mutually exclusive with --login");
    const by1 = uid();
    setuid();
    if (by1) {
      const word = await secret(io, 'Password: '), hash = line('shadow', name)?.[1];
      if (word == null) { says(io, `pam_unix(su${login ? '-l' : ''}:auth): auth could not identify password for [${name}]`, { pri: 2 }); sorry(TOKEN); }
      if (hash == null) sorry(LOST);
      if (!fits(word, hash)) { says(io, `pam_unix(su${login ? '-l' : ''}:auth): authentication failure; logname=${by} uid=${by1} euid=0 tty=${seat === 'none' ? '' : `/dev/${seat}`} ruser=${by} rhost=  user=${name}`, { pri: 5 }); await waits(); sorry('Authentication failure'); }
    } else if (!line('shadow', name)) sorry(LOST);
    const no = await admits(io, name);
    if (no) sorry(no);
    const old = environ(), d = defs(), env = login ? new Map([...['TERM', 'COLORTERM', 'NO_COLOR', ...(o.w || '').split(',')].filter((k) => old.has(k)).map((k) => [k, old.get(k)])]) : old, listed = words('/etc/shells');
    let shell = o.s ?? (keeps ? old.get('SHELL') : null);
    if (shell && by1 && !listed.includes(l[6] || '/bin/sh')) { tell(io, `using restricted shell ${l[6]}`); shell = null; }
    shell ||= l[6] || '/bin/sh';
    if (!keeps) { env.set('HOME', l[5]); env.set('SHELL', shell); if (id || login) { env.set('USER', name); env.set('LOGNAME', name); } }
    if (login) env.set('PATH', (d[id ? 'ENV_PATH' : 'ENV_SUPATH'] || 'PATH=/usr/local/sbin:/usr/local/bin:/usr/bin').replace(/^PATH=/, ''));
    const also = asked.length ? [...new Set(asked.filter(([k]) => k === 'G' || !asked.some(([x]) => x === 'G')).map(([, g]) => g))].sort((a, b) => a - b) : undefined, cred = credOf(id, (asked.filter(([k]) => k === 'g').pop() || asked[0] || [])[1], also), session = (what) => logged('su', p.pid, `pam_unix(su${login ? '-l' : ''}:session): session ${what} for user ${name}${what === 'opened' ? `(uid=${id}) by ${by}(uid=${by1})` : ''}`), p = me();
    says(io, `(to ${name}) ${by} on ${seat}`, { pri: 5 });
    session('opened');
    return as({ uid: id, cred }, env, () => {
      if (login) { const to = l[5]; try { const n = core.get(to); if (n.type !== 'd') throw new Fail('ENOTDIR'); if (!can(n)) throw new Fail('EACCES'); core.sh.cwd = absolute(to); } catch (e) { if (!(e instanceof Fail)) throw e; tell(io, `warning: cannot change directory to ${to}: ${e.message}`); } }
      return shellOf(io, shell, [...(o.f ? ['-f'] : []), ...(line1 != null ? ['-c', line1] : []), ...rest], login, undefined, o.c != null && !o.P);
    }, () => session('closed'));
  }
  async function newgrp(io) { // the same shell again, with another group for what you make
    const [o, rest] = io.opts('c:hV', { command: 'c', version: 'V' }), l = byId('passwd', uid());
    if (o.h) throw new Usage(PROGRAMS.newgrp.help, 0);
    if (!l) stop(io, 'who are you?: Success');
    const [name, line1] = rest, g = name == null ? [0, 0, l[3]] : grp(name), what = o.c ?? line1, shell = l[6] || '/bin/sh', pass = name != null && (line('gshadow', g?.[0])?.[1] ?? g?.[1]);
    if (!g) stop(io, 'no such group');
    if (uid() && g[2] !== l[3] && !many(g).includes(l[0])) {
      const word = pass ? await secret(io, 'Password: ', undefined, true) : null;
      if (pass && word == null) stop(io, 'failed to read password');
      if (word != null && (!/^\$6\$/.test(pass) || bytes(word) > 511)) tell(io, `crypt failed: ${bytes(word) > 511 ? LONG : 'Invalid argument'}`);
      if (!fits(word, pass || '')) stop(io, 'permission denied');
    }
    const cred = credOf(uid(), +g[2], core.sh.cred?.also);
    if (what == null) return opens(io, { args: [shell], cred });
    return as({ uid: uid(), cred }, environ(), () => start([shell, '-c', what], io.fds, true));
  }
  // for the two below: who it is about, and that it's really them
  async function mine(io, rest) {
    const finger = io.name === 'chfn', l = !rest.length ? byId('passwd', uid()) : line('passwd', rest[0]) || (/^\d+$/.test(rest[0]) && byId('passwd', rest[0]));
    if (rest.length > 1) stop(io, `cannot handle multiple usernames${finger ? " or UIDs\nTry 'chfn --help' for more information." : ''}`);
    if (!l) stop(io, rest.length ? `user "${rest[0]}" does not exist${finger ? '' : '.'}` : `you (user ${uid()}) don't exist.`);
    if (uid() && +l[2] !== uid()) stop(io, `running UID doesn't match UID of ${finger ? 'the user you are attempting to alter, change' : "user we're altering, shell change"} denied: Permission denied`);
    io.line(`Changing ${finger ? 'finger information' : 'shell'} for ${l[0]}.`);
    if (uid()) {
      const word = await secret(io, 'Password: ');
      setuid();
      if (!fits(word, line('shadow', l[0])?.[1] || '')) { if (word == null) says(io, `pam_unix(${io.name}:auth): auth could not identify password for [${l[0]}]`, { pri: 2 }); else says(io, `pam_unix(${io.name}:auth): authentication failure; logname=${l[0]} uid=${uid()} euid=0 tty= ruser= rhost=  user=${l[0]}`, { pri: 5 }); await waits(); stop(io, word == null ? TOKEN : 'Authentication failure'); }
    }
    return l;
  }
  async function chsh(io) {
    const [o, rest] = io.opts('s:lhV', { shell: 's', 'list-shells': 'l', version: 'V' }), listed = words('/etc/shells');
    if (o.h) throw new Usage(PROGRAMS.chsh.help, 0);
    if (o.l) { listed.forEach((s) => io.line(s)); return 0; }
    const l = await mine(io, rest), shell = o.s ?? ((await heard(io, `New shell [${l[6] || '/bin/sh'}]: `)) || null);
    if (shell == null) return 0;
    const n = seen(shell);
    if (shell[0] !== '/') stop(io, 'shell must be a full path name');
    if (!n) stop(io, `"${shell}" does not exist`);
    if (!(n.mode & 0o111)) stop(io, `"${shell}" is not executable`);
    if (!listed.includes(shell)) { if (uid()) stop(io, `"${shell}" is not listed in /etc/shells.\nUse chsh -l to see list.`); tell(io, `Warning: "${shell}" is not listed in /etc/shells.`); }
    if (shell === l[6]) { tell(io, 'Shell not changed.'); return 0; }
    edit('passwd', l[0], (x) => { x[6] = shell; });
    io.line('Shell changed.');
    return 0;
  }
  async function chfn(io) { // the name, the office and two phones: all of them in one field, with a comma between them
    const NAMES = { f: 'Name', o: 'Office', p: 'Office Phone', h: 'Home Phone' }, set = defs().CHFN_RESTRICT ?? '', may = !uid() ? 'foph' : { yes: 'oph', no: 'foph' }[set] ?? [...set].map((c) => ({ f: 'f', r: 'o', w: 'p', h: 'h' })[c] || '').join('');
    if (uid() && !/^(yes|no|[frwh]*)$/.test(set)) tell(io, `/etc/login.defs: CHFN_RESTRICT has unexpected value: ${set}`);
    if (!may) stop(io, '/etc/login.defs: CHFN_RESTRICT does not allow any changes');
    const [o, rest] = io.opts('f:o:p:h:uV', { 'full-name': 'f', office: 'o', 'office-phone': 'p', 'home-phone': 'h', version: 'V' }), odd = (k, v) => (bytes(v) > 256 ? `field ${NAMES[k]} is too long` : /[,:="]/.test(v) && `${v}: has illegal characters`);
    if (o.u) throw new Usage(PROGRAMS.chfn.help, 0);
    let bad = false;
    for (const [k, v] of o.all || []) { if (!may.includes(k)) stop(io, `login.defs forbids setting ${NAMES[k]}`); if (odd(k, v)) { tell(io, odd(k, v)); bad = true; } }
    if (bad) return 1;
    const l = await mine(io, rest), had = l[4].split(','), next = [...'foph'].map((k, i) => o[k] ?? had[i] ?? '');
    let changed = !!o.all;
    if (!o.all) {
      for (const [i, k] of [...'foph'].entries()) if (may.includes(k)) for (;;) {
        const a = await heard(io, `${NAMES[k]} [${next[i]}]: `);
        if (a == null) stop(io, 'Aborted.');
        if (a && odd(k, a)) { tell(io, odd(k, a)); continue; }
        if (a) { next[i] = a === 'none' ? '' : a; changed = true; }
        break;
      }
    }
    const text = next.join(',').replace(/,+$/, '');
    if (!changed) { io.line('Finger information not changed.'); return 0; }
    edit('passwd', l[0], (x) => { x[4] = text; });
    io.line('\nFinger information changed.');
    return 0;
  }

  /* ------------------------------------------------------------------
     /etc/sudoers. A line of it says who, where, as whom and what: mark ALL=(ALL:ALL) NOPASSWD: /usr/bin/ls. The last one that
     fits decides
     ------------------------------------------------------------------ */
  // what Defaults can turn on or off, what takes a number there, and what takes a text
  const FLAGS = 'always_query_group_plugin always_set_home authenticate case_insensitive_group case_insensitive_user closefrom_override compress_io exec_background env_editor env_reset fast_glob fqdn ignore_audit_errors ignore_dot ignore_iolog_errors ignore_local_sudoers ignore_logfile_errors ignore_unknown_defaults insults intercept intercept_allow_setid intercept_authenticate intercept_verify iolog_flush log_allowed log_denied log_exit_status log_host log_input log_output log_passwords log_server_keepalive log_server_verify log_stderr log_stdin log_stdout log_subcmds log_ttyin log_ttyout log_year long_otp_prompt mail_all_cmnds mail_always mail_badpass mail_no_host mail_no_perms mail_no_user match_group_by_gid netgroup_tuple noexec noninteractive_auth pam_acct_mgmt pam_rhost pam_ruser pam_session pam_setcred pam_silent passprompt_override path_info preserve_groups pwfeedback requiretty root_sudo rootpw runas_allow_unknown_id runas_check_shell runaspw selinux set_home set_logname set_utmp setenv shell_noargs stay_setuid sudoedit_checkdir sudoedit_follow syslog_pid targetpw tty_tickets umask_override use_loginclass use_netgroups use_pty user_command_timeouts utmp_runas visiblepw'.split(' ');
  // the others have a value: which one, and what they are. !: it can be turned off too, ?: or have none. +: a list, that can be added to
  const OTHERS = [
    [/^\d+$/, '', 'closefrom passwd_tries syslog_maxlen'], [/^\d+$/, '!', 'log_server_timeout loglinelen'], [/^(\d+[dhms]?)+$/i, '!', 'command_timeout'], [/^-?(\d+\.?\d*|\.\d+)$/, '!', 'passwd_timeout timestamp_timeout'],
    [/^[0-7]{1,4}$/, '!', 'umask'], [/^[0-7]{1,4}$/, '', 'iolog_mode'], [/^(\d+|default|infinity|user)(,(\d+|infinity))?$/, '!', 'rlimit_as rlimit_core rlimit_cpu rlimit_data rlimit_fsize rlimit_locks rlimit_memlock rlimit_nofile rlimit_nproc rlimit_rss rlimit_stack'],
    [/^\//, '', 'editor iolog_dir lecture_status_dir timestampdir'], [/^\//, '!', 'admin_flag env_file lecture_file log_server_cabundle log_server_peer_cert log_server_peer_key logfile mailerpath restricted_env_file runchroot runcwd'],
    [/^(always|digest_only|never)$/, '!?', 'fdexec'], [/^(always|never|once)$/, '!?', 'lecture'], [/^(all|always|any|never)$/, '!?', 'listpw verifypw'], [/^(auth|authpriv|cron|daemon|kern|local[0-7]|mail|syslog|user)$/, '!?', 'syslog'], [/^(alert|crit|debug|emerg|err|info|none|notice|warning)$/, '!', 'syslog_badpri syslog_goodpri'],
    [/^(dso|trace)$/, '', 'intercept_type'], [/^(json|json_compact|json_pretty|sudo)$/, '', 'log_format'], [/^(global|kernel|ppid|tty)$/, '', 'timestamp_type'],
    [/^/, '!+', 'env_check env_delete env_keep log_servers passprompt_regex'], [/^/, '!', 'exempt_group iolog_group iolog_user mailerflags mailfrom mailto secure_path'],
    [/^/, '', 'apparmor_profile authfail_message badpass_message cmddenial_message group_plugin iolog_file mailsub maxseq pam_askpass_service pam_login_service pam_service passprompt role runas_default sudoers_locale timestampowner type'],
  ];
  const KNOWN = new Map([...FLAGS.map((k) => [k, null]), ...OTHERS.flatMap(([fits, how, names]) => names.split(' ').map((k) => [k, { fits, how }]))]);
  class Odd extends Error {}
  const unsafe = (path) => { const n = seen(path); return n.uid ? `${path} is owned by uid ${n.uid}, should be 0` : n.mode & 2 ? `${path} is world writable` : n.mode & 0o20 && n.gid ? `${path} is owned by gid ${n.gid}, should be 0` : ''; }; // when somebody else could have changed it, sudo doesn't go by it
  // reads it: { rules, defaults, alias, odd: what can't be read, soft: the Defaults that are no use, files, apart: the ones from a whole directory }.
  // copies: { path: this instead of what is in that file }. wary: not the files that somebody else could have changed
  const blank = (wary) => ({ wary, rules: [], defaults: [], alias: { User: new Map(), Runas: new Map(), Host: new Map(), Cmnd: new Map() }, asked: [], odd: [], soft: [], files: [], apart: new Set() });
  function sudoers(path, copies = {}, all = blank()) {
    const s = copies[path] ?? seen(path)?.data ?? '', NAME = /[A-Z][A-Z0-9_]*(?![\w./-])/y, WHO = /"[^"\n]*"|(?:[\da-fA-F]{0,4}:){2,7}[\da-fA-F]{0,4}(?![\w:])|(?:%:|[%+])?(?:\\[^\n]|#(?=-?\d)|[^\s,:=()!"\\#])+/y;
    let i = 0;
    all.files.push(path);
    const skip = () => { for (;;) if (/[ \t]/.test(s[i] || '')) i++; else if (s.startsWith('\\\n', i)) i += 2; else return; }, ended = () => { skip(); return i >= s.length || s[i] === '\n' || (s[i] === '#' && !/^#-?\d/.test(s.slice(i, i + 3))); };
    const where = (at) => { const from = s.lastIndexOf('\n', at - 1) + 1, to = s.indexOf('\n', at); return { path, line: s.slice(0, from).split('\n').length, col: at - from + 1, text: s.slice(from, to < 0 ? s.length : to) }; };
    const odd = (at, what = 'syntax error', wide = 1, last) => { throw Object.assign(new Odd(what), where(at), { wide, last }); };
    const TAG = /(?:NO)?(?:PASSWD|EXEC|SETENV|LOG_INPUT|LOG_OUTPUT|MAIL|FOLLOW|INTERCEPT)[ \t]*:/y, SET = /(CWD|CHROOT|TIMEOUT|NOTBEFORE|NOTAFTER|ROLE|TYPE)(?==)/y;
    const bad = () => { if (ended()) odd(i, undefined, 1, true); for (const re of [TAG, SET]) { const at = i, m = take(re); if (m) odd(at, undefined, m[0].length); } if (take(/(?:\/|\^\/)(?:\\[\s\S]|[^\\,:#\n])*/y)) odd(i); WHO.lastIndex = i; odd(i, undefined, (WHO.exec(s) || ' ')[0].length); };
    const take = (re) => { skip(); re.lastIndex = i; const m = re.exec(s); if (m) i = re.lastIndex; return m; }, need = (re) => { if (ended()) bad(); return take(re) || bad(); };
    const list = (item) => { const out = []; do { let no = false; while (!ended() && take(/!/y)) no = !no; out.push({ no, ...item() }); } while (!ended() && take(/,/y)); return out; };
    const named = (kind, at, word) => { if (/^[A-Z][A-Z0-9_]*$/.test(word) && word !== 'ALL') all.asked.push({ kind, word, ...where(at) }); return { word: word.replace(/^"(.*)"$/, '$1').replace(/\\(.)/g, '$1') }; };
    const who = (kind) => () => { if (!ended() && /[/^]/.test(s[i])) bad(); const from = i, tag = take(TAG); if (tag) { i = from; bad(); } if (/^[%+](?=[\s,=]|$)/.test(s.slice(i, i + 2))) odd(i, s[i] === '%' ? 'empty group' : 'empty netgroup'); const m = need(WHO); if (kind !== 'Host' && /^(\d+(\.\d+){3}(\/|$)|[\da-fA-F]*:)/.test(m[0])) odd(i - m[0].length, undefined, m[0].length); return named(kind, i - m[0].length, m[0]); };
    const what = (bare) => { // bare: without arguments, after Defaults!
      if (ended() || /^[A-Z]+=/.test(s.slice(i, i + 11))) bad();
      const at = i, m = take(/ALL(?![\w./-])/y) || take(NAME) || take(/(?:sudoedit|list)(?=[\s,:]|$)|(?:\/|\^)(?:\\[\s\S]|[^\\,:=#\s])*/y), more = m && !bare && /^[/^sl].*[^/]$/.test(m[0]) && /[ \t]/.test(s[i]) && take(/(?:\\[\s\S]|[^\\,:#\n])+/y);
      if (!m) { const w = /[^\s,:=()!]+/y.exec(s.slice(i)); if (w && !/^[%+]|^\d+(\.\d+){3}(\/|$)/.test(w[0])) odd(i, 'expected a fully-qualified path name', w[0].length); bad(); }
      return named('Cmnd', at, `${m[0]}${more ? ` ${more[0]}` : ''}`.replace(/\\\n\s*/g, ' ').trim());
    };
    const aliased = (what) => { const n = all.asked.length, l = what(); all.asked.length = n; return l; }, aliases = (kind, item) => { do { if (!ended() && /^ALL(?![\w./-])/.test(s.slice(i, i + 4))) odd(i, 'syntax error, reserved word ALL used as an alias name', 3); const m = need(NAME), at = i - m[0].length; need(/=/y); const own = where(at), was = all.alias[kind].get(m[0]), l = aliased(() => list(item)); if (was) { ended(); odd(i, `duplicate ${kind}_Alias "${m[0]}", previously defined at ${was.path}:${was.line}:${was.col}`); } all.alias[kind].set(m[0], { list: l, ...own }); } while (!ended() && take(/:/y)); };
    function defaults(kind) {
      const of = { '@': 'Host', ':': 'User', '!': 'Cmnd', '>': 'Runas' }[kind], had = all.asked.length, whose = of && list(of === 'Cmnd' ? () => what(true) : who(of));
      all.asked.slice(had).forEach((x) => { x.quiet = true; });
      do {
        const no = !ended() && !!take(/!/y), [, name] = need(/([A-Za-z_]\w*)/y), from = i - name.length, op = !no && !ended() && take(/([+-]?)=/y), is = KNOWN.get(name);
        let v = null;
        ended();
        const spot = where(no ? from : i);
        if (op) { if (s[i] === '"') { const from1 = i, open1 = take(/"(?:\\[\s\S]|[^"\\\n])*/y); if (s[i] !== '"') odd(i, 'unexpected line break in string'); if (open1[0] === '"') odd(i, 'empty string'); i = from1; } [v] = need(/"(?:\\[\s\S]|[^"\\])*"|(?:\\[^\n]|[^\s,\\])+/y); v = v.replace(/^"([\s\S]*)"$/, '$1').replace(/\\([^\n])/g, '$1'); }
        const says = is === undefined ? `unknown defaults entry "${name}"` : !op ? (is && !is.how.includes(no ? '!' : '?') ? `no value specified for "${name}"` : '') : op[1] && !is?.how.includes('+') ? `invalid operator "${op[1]}=" for "${name}"` : !is ? `option "${name}" does not take a value` : is.fits.test(v) ? '' : is.fits.source === '^\\/' ? `values for "${name}" must start with a '/'` : `value "${v}" is invalid for option "${name}"`;
        if (says) all.soft.push({ ...spot, says });
        all.defaults.push({ of, whose, name, no, op: op ? op[1] : '', v, bad: !!says });
      } while (!ended() && take(/,/y));
    }
    function entry() {
      let m = take(/[@#]include(dir)?[ \t]+("[^"\n]*"|(?:\\[^\n]|[^\s\\])+)/y);
      if (m) {
        const to = m[2].replace(/^"(.*)"$/, '$1').replace(/%h/g, HOST), full = to[0] === '/' ? to : `${over(path)}/${to}`, n = seen(full);
        const more = m[1] ? [...n?.kids?.entries() || []].filter(([k, x]) => x.type === '-' && !/~$|\./.test(k)).map(([k]) => `${full}/${k}`).sort() : [full], no = n && all.wary ? unsafe(full) : '';
        if (all.files.length > 128) throw Object.assign(new Odd('too many levels of includes'), { path, deep: true });
        if (no) { all.odd.push({ unsafe: no, whole: !!m[1] }); return; }
        if (!n && !m[1] && !(full in copies) && !all.makes) throw Object.assign(new Odd('syntax error'), where(i), { lost: full });
        for (const f of more) { const no1 = m[1] && all.wary ? unsafe(f) : ''; if (m[1]) all.apart.add(f); if (no1) all.odd.push({ unsafe: no1 }); else sudoers(f, copies, all); }
        return;
      }
      if ((m = take(/Defaults(?:([@:!>])|(?=[ \t\\]|$))/y))) { defaults(m[1]); return; }
      if ((m = take(/(User|Runas|Host|Cmnd|Cmd)_Alias(?!\w)/y))) { const kind = m[1].replace('Cmd', 'Cmnd'); aliases(kind, kind === 'Cmnd' ? what : who(kind)); return; }
      const users = list(who('User'));
      do {
        const more = all.rules.some((r) => r.users === users), specs = [];
        let runas = null, tags = {}, dir = null, hosts;
        try { hosts = list(who('Host')); need(/=/y); } catch (e) { if (more && e instanceof Odd && !e.last) all.odd.push(e); throw e; } // after a : sudo says it twice
        do {
          if (!ended() && take(/\(/y)) { runas = { users: [], groups: [] }; if (ended()) bad(); if (!/[:)]/.test(s[i])) runas.users = list(who('Runas')); if (!ended() && take(/:/y) && !(runas.users.length === 0 && !ended() && s[i] === ')')) runas.groups = list(who('Runas')); need(/\)/y); }
          for (let t; !ended() && (t = take(/(CWD|CHROOT|TIMEOUT|NOTBEFORE|NOTAFTER|ROLE|TYPE)=("[^"\n]*"|[^\s,]+)/y));) {
            const at = i - t[2].length;
            if (/^C/.test(t[1]) && !/^"?[/~*]/.test(t[2])) odd(at, `values for "${t[1]}" must start with a '/', '~', or '*'`, t[2].length);
            if (t[1] === 'TIMEOUT' && !/^(\d+[dhms]?)+$/i.test(t[2])) odd(at, 'invalid timeout value');
            if (t[1] === 'CWD') dir = t[2].replace(/"/g, '');
          }
          for (let t; !ended() && (t = take(TAG));) { const [, no1, k] = t[0].match(/^(NO)?([A-Z_]+)/); tags = { ...tags, [k]: !no1 }; }
          let no = false;
          while (!ended() && take(/!/y)) no = !no;
          specs.push({ no, runas, tags, dir, ...what() });
        } while (!ended() && take(/,/y));
        all.rules.push({ users, hosts, specs, path });
      } while (!ended() && take(/:/y));
    }
    while (i < s.length) {
      const n = all.asked.length;
      try { if (!ended() || /^#include(dir)?[ \t]/.test(s.slice(i, i + 12))) { entry(); if (!ended()) bad(); const { line: line1, col } = where(i); all.asked.slice(n).forEach((x) => { if (x.path === path) Object.assign(x, { line: line1, col }); }); } } catch (e) { if (!(e instanceof Odd)) throw e; all.odd.push(e); }
      i = s.indexOf('\n', i) + 1 || s.length;
      while (s[i - 2] === '\\' && i < s.length) i = s.indexOf('\n', i) + 1 || s.length;
    }
    return all;
  }
  const oddly = (e) => e.deep ? `${e.path}: ${e.message}\n` : `${e.path}:${e.line}:${e.col}: ${e.message}\n${e.text}\n${' '.repeat(e.col - 1)}^${'~'.repeat(e.wide - 1)}\n`;
  const like = (pattern, text, path) => new RegExp(`^${pattern.replace(/\\(.)|\[(!|\^)?((?:\\.|[^\]])+)\]|[*?.+^${}()|[\]\\]/g, (m, c, no, set) => (c ? c.replace(/[.+*?^${}()|[\]\\/]/g, '\\$&') : set ? `[${no ? '^' : ''}${set}]` : m === '*' ? (path ? '[^/]*' : '[\\s\\S]*') : m === '?' ? (path ? '[^/]' : '[\\s\\S]') : `\\${m}`))}$`).test(text);
  // who may do what, by those rules. l is a line of /etc/passwd
  const within = (own, what) => { if (own.busy) return null; own.busy = true; try { return what(); } finally { own.busy = false; } }; // an alias that stands for itself, by way of others, is for nobody
  function lawOf(all, host = HOST) {
    const fits1 = (kind, items, test) => { let hit = null; for (const { no, word } of items) { const own = all.alias[kind].get(word), r = word === 'ALL' ? true : own ? within(own, () => fits1(kind, own.list, test)) : test(word); if (r != null) hit = no ? !r : r; } return hit; };
    const isUser = (l) => (w) => (w[0] === '%' ? (ofUser(+l[2]).some((g) => (w[1] === '#' ? +w.slice(2) === g : group(g) === w.slice(1))) || null) : (w[0] === '#' ? w.slice(1) === l[2] : w === l[0]) || null);
    const isGroup = (g) => (w) => (w[0] === '#' ? w.slice(1) === g[2] : w === g[0]) || null, here = (w) => like(w, host) || null, plain = (t) => t.replace(/\\([,:=#\\ ])/g, '$1');
    let by = ''; // the path in the rule that fitted
    const isCmnd = (path, args) => (w) => { // /usr/bin/id and /bin/id are the same program, by whichever name it's called
      const [, cmd, rest] = w.match(/^(\S+)\s*([\s\S]*)$/) || [], p = plain(cmd);
      if (cmd[0] !== '/') return (cmd === path && (!rest || like(plain(rest), args.join(' '), true))) || null;
      if (cmd.endsWith('/') ? over(path) !== over(`${cmd}x`) : /[*?[\\]/.test(cmd) ? !like(p, path, true) : base(p) !== base(path) || !seen(p) || seen(p) !== seen(path)) return null;
      if (rest && !(rest === '""' ? !args.length : like(plain(rest), args.join(' ')))) return null;
      by = /[*?[\\]|\/$/.test(cmd) ? '' : p;
      return true;
    };
    const START = { authenticate: true, passwd_tries: 3, timestamp_timeout: 5, env_reset: true, lecture: 'once', badpass_message: 'Sorry, try again.', listpw: 'any', verifypw: 'all', env_editor: true }, applies = (d, l) => !d.of || (d.of === 'User' && fits1('User', d.whose, isUser(l))) || (d.of === 'Host' && fits1('Host', d.whose, here));
    // what Defaults says for them, and for this command as that user
    function settings(l, to, path, args) {
      const o = { ...START, keep: [] };
      for (const d of all.defaults) {
        if (d.bad || !(applies(d, l) || (d.of === 'Runas' && to && fits1('Runas', d.whose, isUser(to))) || (d.of === 'Cmnd' && path && fits1('Cmnd', d.whose, isCmnd(path, args))))) continue;
        if (d.name === 'env_keep') o.keep = d.op === '-' ? o.keep.filter((k) => !d.v.split(/\s+/).includes(k)) : [...(d.op === '+' ? o.keep : []), ...(d.v || '').split(/\s+/)];
        else o[d.name] = d.v ?? (d.no ? false : START[d.name] ?? true);
      }
      return o;
    }
    const theirs = (l) => all.rules.filter((r) => fits1('User', r.users, isUser(l)) && fits1('Host', r.hosts, here));
    // the last rule for this: null when there is none. to: who it would run as. g: the group that was asked for
    function rule(l, to, g, path, args) {
      let hit = null;
      for (const r of theirs(l)) for (const c of r.specs) {
        const as1 = c.runas, asUser = as1 ? (as1.users.length ? fits1('Runas', as1.users, isUser(to)) : to[2] === l[2] || null) : to[0] === (settings(l).runas_default || 'root') || null, asGroup = !g || (as1 && fits1('Runas', as1.groups, isGroup(g))) || ofUser(+to[2]).includes(+g[2]);
        by = '';
        if (!(asUser || (g && to[2] === l[2])) || !asGroup) continue;
        const r1 = fits1('Cmnd', [c], isCmnd(path, args));
        if (r1 != null) hit = { ...c, ok: r1, file: r.path, path: by };
      }
      return hit;
    }
    return { rule, theirs, settings, applies, about: (whose, l) => fits1('User', whose, isUser(l)) };
  }

  /* ------------------------------------------------------------------
     sudo
     ------------------------------------------------------------------ */
  const SUDO = { A: 'askpass', b: 'background', B: 'bell', C: 'close-from', D: 'chdir', E: 'preserve-env', e: 'edit', g: 'group', H: 'set-home', h: 'help', host: 'host', i: 'login', K: 'remove-timestamp', k: 'reset-timestamp', l: 'list', N: 'no-update', n: 'non-interactive', P: 'preserve-groups', p: 'prompt', R: 'chroot', S: 'stdin', s: 'shell', T: 'command-timeout', U: 'other-user', u: 'user', v: 'validate', V: 'version' };
  const VERSION = '1.9.17p2', WANTS = ['C', 'D', 'g', 'host', 'p', 'R', 'T', 'U', 'u'], MODES = { e: 'edit', h: 'help', K: 'kill', l: 'list', V: 'version', v: 'validate' };
  const USAGE = `usage: sudo -h | -K | -k | -V
usage: sudo -v [-ABkNnS] [-g group] [-h host] [-p prompt] [-u user]
usage: sudo -l [-ABkNnS] [-g group] [-h host] [-p prompt] [-U user]
            [-u user] [command [arg ...]]
usage: sudo [-ABbEHkNnPS] [-C num] [-D directory]
            [-g group] [-h host] [-p prompt] [-R directory] [-T timeout]
            [-u user] [VAR=value] [-i | -s] [command [arg ...]]
usage: sudo -e [-ABkNnS] [-C num] [-D directory]
            [-g group] [-h host] [-p prompt] [-R directory] [-T timeout]
            [-u user] file ...
`, USAGE1 = `usage: sudoedit -h | -V
usage: sudoedit [-ABkNnS] [-C num] [-D directory]
                [-g group] [-h host] [-p prompt] [-R directory] [-T timeout]
                [-u user] file ...
`, LECTURE = `
We trust you have received the usual lecture from the local System
Administrator. It usually boils down to these three things:

    #1) Respect the privacy of others.
    #2) Think before you type.
    #3) With great power comes great responsibility.

For security reasons, the password you type will not be visible.

`;
  const INSULTS = ['... and it used to be so popular...', 'You do that again and see what happens...', "It's only your word against mine.", 'Hold it up to the light --- not a brain in sight!', "There's a lot of it about, you know.", "I think ... err ... I think ... I think I'll go home"]; // some of its own, for Defaults insults
  const TAGS = ['SETENV', 'EXEC', 'PASSWD', 'LOG_INPUT', 'LOG_OUTPUT', 'MAIL', 'FOLLOW', 'INTERCEPT']; // in the order it lists them
  const passed = new Map(), lectured = new Set(); // when who gave the right password last, and who has read the lecture
  // What was typed after it: o has the options, and o.mode what is wanted: run, edit, list, check, validate, or kill and forget for
  // the password. set: the variables to set, a: the rest
  function wanted(io, old) {
    const edits = io.name === 'sudoedit', a = [...io.args], set = [], o = { mode: edits ? 'edit' : '' }, all = Object.keys(SUDO).filter((k) => !edits || k === 'host' || 'ABCDghkNnpRSTuV'.includes(k)), is = (x) => x[0] !== '/' && x.includes('=');
    const no = (text) => { throw new Usage(`${text ? `${io.name}: ${text}\n` : ''}${edits ? USAGE1 : USAGE}`, 1); };
    const take = (k, v) => {
      if (MODES[k]) { if (o.mode && o.mode !== MODES[k] && !edits) no('Only one of the -e, -h, -i, -K, -l, -s, -v or -V options may be specified'); o.mode = MODES[k]; }
      if (WANTS.includes(k) && (o[k] != null || (!v && k !== 'p'))) no();
      if (k === 'C' && !(+v > 2)) no('the argument to -C must be a number greater than or equal to 3');
      if (k === 'E' && v != null) set.push(...v.split(',').filter((x) => old.has(x)).map((x) => `${x}=${old.get(x)}`)); else o[k] = v ?? (o[k] || 0) + 1;
    };
    while (a.length) {
      const [x] = a;
      if (!/^-./.test(x)) { if (!is(x)) break; set.push(a.shift()); continue; }
      a.shift();
      if (x === '--') break;
      if (x === '-h' && a.length && a[0][0] !== '-' && !is(a[0])) { take('host', a.shift()); continue; }
      if (x[1] === '-') {
        const [, word, v] = x.match(/^--([^=]*)(?:=([\s\S]*))?$/), near = all.filter((k) => SUDO[k].startsWith(word)), k = near.find((c) => SUDO[c] === word) || (near.length === 1 && near[0]), wants = WANTS.includes(k);
        if (!k) no(near.length ? `option '${x}' is ambiguous; possibilities:${near.map((c) => ` '--${SUDO[c]}'`).join('')}` : `unrecognized option '${x}'`);
        if (v != null && !wants && k !== 'E') no(`option '--${SUDO[k]}' doesn't allow an argument`);
        if (v == null && wants && !a.length) no(`option '--${SUDO[k]}' requires an argument`);
        take(k, v ?? (wants ? a.shift() : undefined));
        continue;
      }
      for (let j = 1; j < x.length; j++) {
        const k = x[j], more = x.slice(j + 1);
        if (!all.includes(k)) no(`invalid option -- '${k}'`);
        if (k === 'h' && more) { take('host', more); break; }
        if (!WANTS.includes(k)) { take(k); continue; }
        if (!more && !a.length) no(`option requires an argument -- '${k}'`);
        take(k, more || a.shift());
        break;
      }
    }
    o.mode ||= o.k && !a.length && !o.s && !o.i ? 'forget' : 'run';
    if (o.mode === 'list' && a.length) o.mode = 'check';
    const { mode } = o, goes = { run: 'bEHinNPs', edit: 'nN', list: 'nN', check: 'nN', validate: 'nN' }[mode] || '';
    if (o.i && o.s) no('you may not specify both the -i and -s options');
    if (o.i && o.E) no('you may not specify both the -i and -E options');
    if ([...'bEHinNPs'].some((k) => o[k] && !goes.includes(k))) no();
    if (mode === 'edit' && set.length) no('you may not specify environment variables in edit mode');
    if ((o.u != null || o.g != null) && !/run|edit|check|validate/.test(mode)) no();
    if (o.U != null && !/list|check/.test(mode)) no('the -U option may only be used with the -l option');
    if (o.S && o.A) no('the -A and -S options may not be used together');
    if (mode === 'edit' ? !a.length : a.length && !/run|check/.test(mode)) no();
    return { o, mode, set, a, no };
  }
  const plainly = (s) => s.replace(/[\x00-\x1f\x7f]/g, (c) => `#${c.charCodeAt(0).toString(8).padStart(3, '0')}`); // as the log has it
  const quoted = (list) => list.map((x) => { const t = x.replace(/['\\]/g, '\\$&'); return x.includes(' ') ? `'${t}'` : t; }).join(' ');
  async function sudo(io) {
    const by = uid(), l = byId('passwd', by), p = me(), old = environ(), head = (x) => (x.lead || !core.procs.get(x.ppid) ? x.pid : head(core.procs.get(x.ppid))), seat = `${by} ${p.tty !== '?' ? p.tty : `${head(p)} ${p.ppid}`}`; // for each terminal, or without one for each shell
    if (!l) stop(io, 'you do not exist in the passwd database');
    const { o, mode, set, a, no } = wanted(io, old), [name] = l, runs = /run|edit/.test(mode), say = (text) => io.fds.err.write(`${text}\n`);
    if (mode === 'help') throw new Usage(PROGRAMS[io.name].help, 0);
    if (mode === 'version' && seen('/etc/sudoers') && !unsafe('/etc/sudoers')) { io.out(`Sudo version ${VERSION}\nSudoers policy plugin version ${VERSION}\nSudoers file grammar version 50\nSudoers I/O plugin version ${VERSION}\nSudoers audit plugin version ${VERSION}\n`); return 0; }
    let to = null, g = null, cmnd = '', cwd = core.sh.cwd;
    // the line in the log. why: what was wrong
    const log = (text, pri) => logged('sudo', p.pid, `${name.padStart(8)} : ${plainly(text)}`, { pri });
    const note = (why, who = to?.[0] ?? o.u ?? 'root') => log(`${why ? `${why} ; ` : ''}${p.tty === '?' ? '' : `TTY=${p.tty} ; `}PWD=${cwd} ; ${who ? `USER=${who} ; ` : ''}${o.g != null ? `GROUP=${g?.[0] ?? o.g} ; ` : ''}${set.length ? `ENV=${set.join(' ')} ; ` : ''}${cmnd ? `COMMAND=${cmnd}` : ''}`, why ? 1 : 5);
    const refuse = (text, why = text) => { note(why); stop(io, text); }, lost = (text, who, why = text) => { note(why, who); stop(io, `${text}\n${io.name}: error initializing audit plugin sudoers_audit`); };
    const about = o.U != null ? line('passwd', o.U) : null, no1 = !seen('/etc/sudoers') ? `unable to open /etc/sudoers: ${SAY.ENOENT}` : unsafe('/etc/sudoers');
    setuid();
    if (mode === 'version') io.line(`Sudo version ${VERSION}`);
    if (no1) lost(no1, 'root', no1.replace(': ', ' : '));
    if (/kill|forget/.test(mode)) { passed.delete(seat); return 0; }
    const all = sudoers('/etc/sudoers', {}, blank(true)), law = lawOf(all, o.host), conf = law.settings(l), find = (f, v) => (/^#-?\d+$/.test(v) ? byId(f, v.slice(1)) : line(f, v)), byNumber = (v) => /^#\d+$/.test(v);
    for (const e of all.odd) {
      if (e.unsafe) { tell(io, e.unsafe); if (!e.whole) note(e.unsafe, 'root'); continue; }
      if (e.lost) { tell(io, `unable to open ${e.lost}: ${SAY.ENOENT}`); note(`unable to open ${e.lost} : ${SAY.ENOENT}`, 'root'); } else io.fds.err.write(oddly(e));
      log(`${e.path}:${e.line + (e.lost ? 1 : 0)}:${e.col}: ${e.message}`, 1);
    }
    all.soft.forEach((x) => { const text = `${x.path}:${x.line}:${x.col}: ${x.says}`; say(text); log(text, 1); });
    // who it's for, and with which group
    to = o.u != null ? find('passwd', o.u) : o.g != null ? l : find('passwd', conf.runas_default || 'root');
    g = o.g != null ? find('group', o.g) : null;
    if (o.g != null && !g && !byNumber(o.g)) lost(`unknown group ${o.g}`, o.u ?? '');
    if (!to && !byNumber(o.u ?? '')) lost(`unknown user ${o.u ?? conf.runas_default}`);
    if (o.U != null && !about) stop(io, `unknown user ${o.U}`);
    if (o.host != null && runs) { cmnd = quoted(a.length ? a : [old.get('SHELL') || l[6]]); refuse('a remote host may only be specified when listing privileges.', 'user not allowed to set remote host for command'); }
    if (mode === 'run' && !a.length && !o.i && !o.s) { if (conf.shell_noargs) o.s = 1; else no(); }
    // what is to run. A shell gets the words as one line, with a \ before everything that could mean something to it
    const shell = mode !== 'run' ? '' : o.i ? to?.[6] || '/bin/sh' : o.s ? old.get('SHELL') || l[6] || '/bin/sh' : '', argv = shell ? [shell, ...(a.length ? ['-c', a.map((x) => x.replace(/[^\w$-]/g, '\\$&')).join(' ')] : [])] : a, [first] = argv, args = argv.slice(1);
    const there = (path) => { const x = seen(path); return x?.type === '-' && x.mode & 0o111 ? path : ''; }, path = !argv.length ? '' : mode === 'edit' ? 'sudoedit' : first.includes('/') ? there(first) : (conf.secure_path || old.get('PATH') || '').split(':').map((d) => there(`${d || '.'}/${first}`)).find(Boolean) || '', given1 = mode === 'edit' ? argv : args;
    const rule = argv.length && to && (!o.g || g) ? law.rule(mode === 'check' && about ? about : l, to, g, path || first, given1) : null, mine = law.settings(l, to, path, given1), theirs = law.theirs(l), specs = theirs.flatMap((r) => r.specs), full = [path || first, ...given1].join(' ');
    if (o.i) cwd = to?.[5] || '/';
    if (rule?.dir && rule.dir !== '*' && runs) cwd = rule.dir.replace(/^~([^/]*)/, (m, who) => homeOf(who || to[0]) || m);
    cmnd = mode === 'list' || mode === 'validate' ? mode : mode === 'check' ? ['list', quoted(argv)].join(' ') : [rule?.path || path || first, quoted(given1)].join(given1.length ? ' ' : '');
    if (!to) refuse(`unknown user ${o.u}`);
    if (o.g != null && !g) refuse(`unknown group ${o.g}`);
    // may they, and do they have to say who they are?
    const may = runs ? !!rule?.ok : !by || (about && about[0] !== name ? ['root', about[0]].some((x) => law.rule(l, line('passwd', x), null, 'list', [])?.ok) : specs.length > 0);
    const words1 = mode === 'validate' ? conf.verifypw : conf.listpw, free = (c) => !(c?.tags.PASSWD ?? conf.authenticate), spared = runs ? free(rule) : words1 === 'never' || (words1 === 'any' ? specs.some(free) : words1 === 'all' && specs.every(free));
    const sorry = `Sorry, user ${name}`, not = runs && !all.rules.some((r) => law.about(r.users, l)) ? ['user NOT in sudoers', `${name} is not in the sudoers file.`] : runs && !theirs.length ? ['user NOT authorized on host', `${name} is not allowed to run sudo on ${HOST}.`] : ['command not allowed', runs || about ? `${sorry} is not allowed to execute '${runs ? full : ['list', ...argv].join(' ')}' as ${(runs ? to : about)[0]}${g ? `:${g[0]}` : ''} on ${HOST}.` : `${sorry} may not run sudo on ${HOST}.`];
    const whose = !runs ? name : conf.rootpw ? 'root' : conf.runaspw ? conf.runas_default || 'root' : conf.targetpw ? to[0] : name, long = +mine.timestamp_timeout, had = passed.get(seat);
    let asked = false;
    if (by && !spared && !(to[2] === l[2] && (!g || ofUser(by).includes(+g[2])))) {
      asked = true;
      if (o.k || had == null || !(long < 0 || clock() - had < long * 6e4) || (!runs && words1 === 'always')) {
        const bad = await proves(io, o, whose, name, mine, to);
        if (bad) { tell(io, bad.text); if (may && !bad.silent) note(bad.text); else if (!may && !bad.quick) note(not[0]); return 1; }
      }
    }
    // an account that has ended, or a password that is too old
    const [state] = standing({ name: 'sudo' }, whose), over1 = state === 'over' ? ['Account expired or PAM config lacks an "account" section for sudo, contact your system administrator'] : spared ? [] : state === 'late' ? ['Password expired, contact your system administrator'] : state === 'new' ? ['Account or password is expired, reset your password and try again', `unable to change expired password: ${TOKEN}`] : [];
    if (over1.length) { over1.forEach((text) => { tell(io, text); note(text); }); stop(io, 'a password is required'); }
    if (asked && may && long && !o.k && !o.N) passed.set(seat, clock());
    const barred = (k, what) => { note(`user not allowed to change ${what} to ${o[k]}`); stop(io, `you are not permitted to use the -${k} option with ${path || first}`); };
    if (o.R != null) { tell(io, 'the -R option will be removed in a future version of sudo'); barred('R', 'root directory'); }
    if (o.D != null && rule?.dir !== '*') barred('D', 'directory');
    if (!may) { note(not[0]); if (runs && !path && theirs.length) stop(io, `${first}: command not found`); say(not[1]); return 1; }
    if (argv.length && !path) {
      const text = hint(first, args);
      if (text) io.fds.err.write(text); else { tell(io, `${first}: command not found`); if (first === 'cd') ['"cd" is a shell built-in command, it cannot be run directly.', 'the -s option may be used to run a privileged shell.', 'the -D option may be used to run a command in a specific directory.'].forEach((t) => tell(io, t)); }
      return 1;
    }
    if (mode === 'validate') return 0;
    if (!runs) return lists(io, o, about || l, all, law, argv.length ? { rule, full, to } : null);
    if (o.T != null && !mine.user_command_timeouts) refuse('sorry, you are not allowed set a command timeout', 'user not allowed to set a command timeout');
    // most of the environment stays behind, and what may come is this. The root of a rule for ALL may set what they like
    const KEEP = ['COLORS', 'DISPLAY', 'HOSTNAME', 'KRB5CCNAME', 'LS_COLORS', 'PATH', 'PS1', 'PS2', 'XAUTHORITY', 'XAUTHORIZATION', 'XDG_CURRENT_DESKTOP', 'COLORTERM', 'LANG', 'LANGUAGE', 'LC_*', 'LINGUAS', 'TERM', 'TZ', ...mine.keep], keeps = (k) => KEEP.some((x) => like(x, k));
    if (mode === 'run' && !(rule.tags.SETENV ?? (rule.word === 'ALL' || mine.setenv))) {
      if (o.E) refuse('sorry, you are not allowed to preserve the environment', 'user not allowed to preserve the environment');
      const bad = set.map((x) => x.slice(0, x.indexOf('='))).filter((k) => !keeps(k));
      if (bad.length) refuse(`sorry, you are not allowed to set the following environment variables: ${bad.join(', ')}`);
    }
    const ed = mode === 'edit' ? editorOf(io, old) : null, id = +to[2], same = o.E || mode === 'edit' || mine.env_reset === false, session = (what) => logged('sudo', p.pid, `pam_unix(sudo:session): session ${what} for user ${to[0]}${what === 'opened' ? `(uid=${id}) by ${name}(uid=${ed ? 0 : by})` : ''}`);
    if (o.D != null) { cwd = o.D.replace(/^~([^/]*)/, (m, who) => homeOf(who || to[0]) || m); if (cwd[0] !== '/') stop(io, `invalid working directory: ${o.D}`); }
    if (ed) cmnd = `${ed.path} ${quoted([...ed.args, '--', ...a])}`; else if (o.i && a.length && /\/bash$/.test(shell)) cmnd = `${path} --login ${quoted(args)}`;
    note('');
    if (ed) return sudoedit(io, a, ed, id, session);
    const env = new Map([...old].filter(([k]) => same || keeps(k)).filter(([k]) => !o.i || k !== 'PS1'));
    if (mine.secure_path) env.set('PATH', mine.secure_path);
    if (!same) env.set('MAIL', `/var/mail/${to[0]}`);
    Object.entries({ LOGNAME: to[0], USER: to[0], HOME: to[5], SHELL: to[6] || '/bin/sh' }).forEach(([k, v]) => { if (!same || o.i || /^(LOGNAME|USER)$/.test(k) || (k === 'HOME' && (o.H || mine.always_set_home))) env.set(k, v); });
    Object.entries({ SUDO_COMMAND: [path, ...args].join(' '), SUDO_USER: name, SUDO_UID: String(by), SUDO_GID: String(groupsOf(by)[0]), SUDO_HOME: l[5], ...(p.tty !== '?' && { SUDO_TTY: `/dev/${p.tty}` }) }).forEach(([k, v]) => env.set(k, v));
    set.forEach((x) => env.set(x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)));
    session('opened');
    return as({ uid: id, cred: o.P ? credOf(id, g ? +g[2] : ofUser(id)[0] ?? +to[3], [...groupsOf(by)].sort((x, y) => x - y)) : credOf(id, g ? +g[2] : undefined), umask: core.sh.umask | 0o022 }, env, () => {
      const fail = (text, e) => { tell(io, `${text}: ${e.message}`); return 1; };
      if (cwd !== core.sh.cwd) try { if (core.get(cwd).type !== 'd') throw new Fail('ENOTDIR'); if (!can(core.get(cwd))) throw new Fail('EACCES'); core.sh.cwd = absolute(cwd); } catch (e) { if (!(e instanceof Fail)) throw e; fail(`unable to change directory to ${cwd}`, e); if (!o.i || o.D != null) return fail(`unable to execute ${path}`, e); }
      try { if (!can(core.get(path))) throw new Fail('EACCES'); } catch (e) { if (!(e instanceof Fail)) throw e; return fail(`unable to execute ${path}`, e); }
      if (shell) return shellOf(io, shell, args, !!o.i, shell);
      return start(o.b ? ['sh', '-c', '"$@" &', 'sh', ...argv] : argv, io.fds, true);
    }, () => session('closed'));
  }
  // asks for the password, three times at most. Null when it was the right one, or else what to say. quick: nobody was asked
  async function proves(io, o, whose, name, conf, to) {
    const p = me(), { task } = core, hash = line('shadow', whose)?.[1], pam = (text, pri) => logged('sudo', p.pid, `pam_unix(sudo:auth): ${text}`, { pri }), NEED = 'a password is required', from = o.S ? io.fds.in : core.host.plain || p.tty === '?' ? null : { tty: true }, tries = +conf.passwd_tries || 3, cut = new Error('^C'), nobody = () => { pam('conversation failed', 3); pam(`auth could not identify password for [${whose}]`, 2); };
    if (o.n) return { text: NEED, quick: true };
    const lecture = conf.lecture && conf.lecture !== 'never' && (conf.lecture === 'always' || !lectured.has(uid())) && hash !== '';
    if (lecture) io.fds.err.write(LECTURE);
    if (hash === '') { pam(`user [${whose}] has blank password; authenticated without it`, 7); return null; }
    if (o.A || !from) { tell(io, o.A ? 'no askpass program specified, try setting SUDO_ASKPASS' : 'a terminal is required to read the password; either use the -S option to read from standard input or configure an askpass helper'); nobody(); return { text: NEED, quick: true, silent: true }; }
    const q = (o.p ?? conf.passprompt ?? '[sudo] password for %p: ').replace(/%(.)/g, (m, c) => ({ p: whose, u: name, U: to[0], h: HOST, H: HOST, '%': '%' })[c] ?? m), fds = { ...io.fds, err: o.S ? io.fds.err : { write: (s) => core.host.tty?.(s) } };
    let i = 0;
    p.on = { ...p.on, INT: () => core.later(() => task.no?.(cut)) }; // Ctrl+C ends the question, and sudo still says something
    try {
      for (; i < tries; i++) {
        if (i) io.fds.err.write(`${conf.insults ? INSULTS[Math.floor(Math.random() * INSULTS.length)] : conf.badpass_message}\n`);
        const word = await secret({ ...io, fds }, q, from);
        if (word == null) { if (!from.tty) fds.err.write('\n'); tell(io, 'no password was provided'); throw cut; }
        if (fits(word, hash)) { lectured.add(uid()); return null; }
        if (!i) pam(`authentication failure; logname=${name} uid=${uid()} euid=0 tty=${p.tty === '?' ? '' : `/dev/${p.tty}`} ruser=${name} rhost=  user=${whose}`, 5);
        await waits();
      }
    } catch (e) { if (e !== cut) throw e; nobody(); } finally { delete p.on.INT; }
    return i ? { text: `${i} incorrect password attempt${i > 1 ? 's' : ''}` } : { text: NEED, silent: true };
  }
  // sudo -l: what somebody may do. it: a command, to see whether they may do that
  function lists(io, o, l, all, law, it) {
    const each1 = (kind, word, no) => { const own = all.alias[kind].get(word); return own ? within(own, () => own.list.flatMap((x) => each1(kind, x.word, no !== x.no))) || [`${no ? '!' : ''}${word}`] : [`${no ? '!' : ''}${word}`]; }, names = (kind, list) => list.flatMap((x) => each1(kind, x.word, x.no)).join(', ');
    const who = (c) => (c.runas ? (c.runas.users.length ? names('Runas', c.runas.users) : l[0]) : law.settings(l).runas_default || 'root'), host = o.host ?? HOST, ON = { SETENV: 'setenv', EXEC: '!noexec', INTERCEPT: 'intercept', PASSWD: 'authenticate', LOG_INPUT: 'log_input', LOG_OUTPUT: 'log_output' };
    const tags = (c, had) => TAGS.filter((k) => c.tags[k] != null && c.tags[k] !== had?.tags[k]).map((k) => `${c.tags[k] ? '' : 'NO'}${k}: `).join('');
    const entry = (file, list) => { const [c] = list, on = Object.keys(ON).filter((k) => c.tags[k] != null).map((k) => (c.tags[k] ? ON[k] : `!${ON[k]}`).replace(/^!!/, '')); return `Sudoers entry: ${file}\n    RunAsUsers: ${who(c)}\n${c.runas?.groups.length ? `    RunAsGroups: ${names('Runas', c.runas.groups)}\n` : ''}${on.length ? `    Options: ${on.join(', ')}\n` : ''}${c.dir ? `    Cwd: ${c.dir}\n` : ''}    Commands:\n${list.flatMap((x) => each1('Cmnd', x.word, x.no)).map((x) => `\t${x}\n`).join('')}`; };
    if (it) { const { rule, full } = it; if (rule?.ok) io.out(o.l > 1 ? `${entry(rule.file, [rule])}    Matched: ${full}\n` : `${full}\n`); return rule?.ok ? 0 : 1; }
    const text = (d) => (d.v == null ? `${d.no ? '!' : ''}${d.name}` : `${d.name}${d.op}=${/[ \t]/.test(d.v) ? `"${d.v.replace(/"/g, '\\"')}"` : d.v.replace(/[:\\,=#"]/g, '\\$&')}`), on = all.defaults.filter((d) => law.applies(d, l)), bound = (kind, mark) => { let was = null, out = ''; all.defaults.filter((d) => d.of === kind).forEach((d) => { out += d.whose === was ? `, ${text(d)}` : `${out ? '\n' : ''}    Defaults${mark}${d.whose.map((x) => `${each1(kind, x.word, x.no).join(', ')} `).join(', ')}${text(d)}`; was = d.whose; }); return out; }, rules = law.theirs(l), more = bound('Runas', '>') + bound('Cmnd', '!');
    if (!rules.length) { io.line(`User ${l[0]} is not allowed to run sudo on ${host}.`); return 0; }
    if (on.length) io.line(`Matching Defaults entries for ${l[0]} on ${host}:\n    ${on.map(text).join(', ')}\n`);
    if (more) io.line(`Runas and Command-specific defaults for ${l[0]}:\n${more}\n`);
    io.line(`User ${l[0]} may run the following commands on ${host}:`);
    for (const r of rules) {
      const lots = [];
      r.specs.forEach((c, i) => { const had = r.specs[i - 1]; if (!i || c.runas !== had.runas || (o.l > 1 && (c.dir !== had.dir || tags(c, had) || tags(had, c)))) lots.push([c]); else lots[lots.length - 1].push(c); });
      if (o.l > 1) lots.forEach((list) => io.out(`\n${entry(r.path, list)}`));
      else lots.forEach((list) => io.line(`    (${who(list[0])}${list[0].runas?.groups.length ? ` : ${names('Runas', list[0].runas.groups)}` : ''}) ${list.map((c, i) => `${c.dir && c.dir !== list[i - 1]?.dir ? `CWD=${c.dir} ` : ''}${tags(c, list[i - 1])}${each1('Cmnd', c.word, c.no).join(', ')}`).join(', ')}`));
    }
    return 0;
  }
  // the editor somebody wants, with its words, or the one every machine has
  function editorOf(io, vars) {
    const own = ['SUDO_EDITOR', 'VISUAL', 'EDITOR'].map((k) => vars.get(k)).filter(Boolean), runs = (x) => (x?.includes('/') ? seen(x)?.type === '-' && seen(x).mode & 0o111 && x : lookUp(x || '')?.path);
    for (const all of [...own, 'nano']) { const [first, ...args] = all.split(/\s+/).filter(Boolean), path = runs(first); if (path) return { path, args }; }
    return stop(io, !own.length ? 'no editor found (editor path = /usr/bin/nano)' : io.name === 'visudo' ? `specified editor (${own[own.length - 1]}) doesn't exist` : `${own[own.length - 1].split(/\s+/)[0]}: command not found`);
  }
  async function sudoedit(io, files, ed, id, session) { // you edit a copy as yourself, and what you made of it goes back as root
    const { sh } = core, was = { uid: sh.uid, umask: sh.umask }, back = [], tmps = seen('/tmp').kids, who = { uid: sh.uid, gid: groupsOf(sh.uid)[0], mode: 0o600 };
    for (const f of files) {
      const n = seen(f, false), dir = seen(f.includes('/') ? f.slice(0, f.lastIndexOf('/') + 1) : '.'), [, name, end = ''] = base(f).match(/^(.+?)(\.[^.]*)?$/) || ['', f];
      if (!dir) { tell(io, `${f}: ${SAY.ENOENT}`); continue; }
      if (sh.uid && core.can(dir, 2)) { tell(io, `${f}: editing files in a writable directory is not permitted`); continue; }
      if (n?.type === 'l') { tell(io, `${f}: editing symbolic links is not permitted`); continue; }
      if (n && n.type !== '-') { tell(io, `${f}: not a regular file`); continue; }
      const tmp = `${name}${end ? '' : '.'}${Array.from({ length: 8 }, () => A64[2 + Math.floor(Math.random() * 62)]).join('')}${end}`, copy = file(n?.data || '', { ...who, at: (n?.at ?? 1) - 0.5 }); // as old as the file, so that it shows when somebody wrote to it
      tmps.set(tmp, copy);
      back.push({ f, n, tmp, at: copy.at, size: copy.data.length });
    }
    if (!back.length) return 1;
    session('opened');
    me().passes = true;
    let code = 1;
    try { code = await start([ed.path, ...ed.args, '--', ...back.map(({ tmp }) => `/tmp/${tmp}`)], io.fds, true); } finally { Object.assign(sh, was); session('closed'); }
    for (const { f, n, tmp, at, size } of back) {
      const now = tmps.get(tmp);
      if (!now || (now.at === at && now.data.length === size)) { if (n || now?.data) tell(io, `${f} unchanged`); tmps.delete(tmp); continue; }
      sh.uid = id;
      try { sink(open(f)).write(now.data); tmps.delete(tmp); } catch (e) { if (!(e instanceof Fail)) throw e; tell(io, `unable to write to ${f}: ${e.message}`); tell(io, `contents of edit session left in /tmp/${tmp}`); code = 1; } finally { sh.uid = was.uid; }
    }
    return code;
  }
  // edits /etc/sudoers and looks at it before anybody has to go by it
  async function visudo(io) {
    const USE = 'usage: visudo [-chqsV] [[-f] sudoers ]\n', say = (text) => io.fds.err.write(text);
    let o, rest;
    try { [o, rest] = io.opts('cf:hIOPqsV', { check: 'c', file: 'f', 'no-includes': 'I', owner: 'O', perms: 'P', quiet: 'q', strict: 's', version: 'V' }); } catch (e) { if (e instanceof Usage && e.exit) e.message = `${e.message.split('\n')[0]}\n${USE}`; throw e; }
    if (o.h) throw new Usage(PROGRAMS.visudo.help, 0);
    if (o.V) { io.out(`visudo version ${VERSION}\nvisudo grammar version 50\n`); return 0; }
    if (rest.length > 1) throw new Usage(USE);
    const main = o.f ?? rest[0] ?? '/etc/sudoers', own = o.f == null && !rest.length;
    const flaws = (all) => { // what is wrong, and what is only odd
      const hard = all.odd.map((e) => (e.lost ? `visudo: ${e.lost}: ${SAY.ENOENT}\n` : oddly(e))), at = (x, text) => `${x.path}:${x.line}:${x.col}: ${text}\n`;
      if (hard.length) return { hard, soft: [] };
      const used = new Set(), soft = [], follow = ({ kind, word }, x, way) => { // goes through what an alias stands for, and that may be aliases too
        const it = all.alias[kind].get(word);
        if (!/^[A-Z][A-Z0-9_]*$/.test(word) || word === 'ALL') return;
        if (!it && x.quiet) return;
        if (!it || way.includes(word)) { soft.push(at(x, it ? `cycle in ${kind}_Alias "${word}"` : `${kind}_Alias "${word}" referenced but not defined`)); return; }
        used.add(`${kind} ${word}`);
        it.list.forEach((y) => follow({ kind, word: y.word }, it, [...way, word]));
      };
      all.asked.forEach((x) => follow(x, x, []));
      return { hard: all.soft.map((x) => at(x, x.says)), soft: [...soft, ...Object.entries(all.alias).flatMap(([kind, m]) => [...m].filter(([word]) => !used.has(`${kind} ${word}`)).map(([word, v]) => `${o.s ? 'Error' : 'Warning'}: ${at(v, `unused ${kind}_Alias "${word}"`)}`))] };
    };
    if (o.c) {
      let text = null;
      try { if (main === '-') text = await io.stdin(); else if (seen(main)?.type === 'd') { say('input in flex scanner failed\n'); return 2; } else core.read(main); } catch (e) { if (!(e instanceof Fail)) throw e; if (!o.q) say(`visudo: unable to open ${main}: ${e.message}\n`); return 1; }
      const all = sudoers(main === '-' ? 'stdin' : main, text == null ? {} : { stdin: text }), { hard, soft } = flaws(all);
      if (!o.q) [...hard, ...soft].forEach(say);
      if (hard.length || (o.s && soft.length)) return 1;
      let code = 0;
      for (const path of all.files) {
        const n = seen(path), odd = [(own || o.O) && (n.uid || n.gid) && 'wrong owner (uid, gid) should be (0, 0)', (own || o.P) && (n.mode & 0o777) !== 0o440 && 'bad permissions, should be mode 0440'].filter(Boolean);
        if (odd.length) code = 1;
        if (!o.q) { odd.forEach((x) => say(`${path}: ${x}\n`)); if (!odd.length) io.line(`${path}: parsed OK`); }
      }
      return code;
    }
    // Each file is edited in a copy, and the copies have to be right before they take the place of the files
    const copies = {}, drafts = new Map(), opened = (path) => {
      try {
        const n = core.at(path);
        if (n?.type === 'd') throw new Fail('EISDIR');
        if (n && !core.can(n, 6)) throw new Fail('EACCES');
        if (!n) { open(path); seen(path).mode = 0o640; }
      } catch (e) { if (!(e instanceof Fail)) throw e; stop(io, `${path}: ${e.message}`); }
      return seen(path);
    };
    const p = me(), { task } = core, cut = new Error('^C'), asks = async (q) => { p.on = { ...p.on, INT: () => core.later(() => task.no?.(cut)) }; try { return await heard(io, q); } finally { delete p.on.INT; } };
    const looks = (now = blank()) => { now.makes = true; for (const [path, d] of drafts) copies[path] = seen(d.tmp)?.data ?? stop(io, `unable to re-open temporary file (${d.tmp}), ${path} unchanged.`); return sudoers(main, copies, now); };
    opened(main);
    const all = looks(), ed = editorOf(io, environ()), first = flaws(all);
    if (!o.q) first.hard.forEach(say);
    async function edits(path, again) {
      if (drafts.size && !again) await asks(`press return to edit ${path}: `);
      const n = opened(path), tmp = `${path}.tmp`, { kids } = seen(over(absolute(path)));
      if (!drafts.has(path)) { drafts.set(path, { tmp, kids, changed: false }); kids.set(base(tmp), file(n.data || '', { uid: uid(), gid: groupsOf(uid())[0], mode: 0o600 })); }
      const at = seen(tmp).at = n.at - 0.5;
      await start([ed.path, ...ed.args, '--', tmp], io.fds, true);
      const now = seen(tmp);
      if (!now) tell(io, `unable to stat temporary file (${tmp}), ${path} unchanged`);
      else if (!now.data && n.data) tell(io, `zero length temporary file (${tmp}), ${path} unchanged`);
      else if (now.at === at && now.data.length === (n.data || '').length) tell(io, `${tmp} unchanged`); else drafts.get(path).changed = true;
    }
    const more = (x) => x.files.filter((f) => !drafts.has(f) && !(x.apart.has(f) || (o.I && f !== main)));
    try {
      for (const path of [main, ...more(all).filter((f) => f !== main)]) await edits(path);
      for (;;) {
        const now = looks(), { hard, soft } = flaws(now);
        if (!o.q) [...hard, ...soft].forEach(say);
        let does = hard.length || (o.s && soft.length) ? '' : 'Q';
        while (!does) { const c = (await asks('What now? '))?.trim()[0] ?? 'x'; if (/[exQ]/.test(c)) does = c; else io.out('Options are:\n  (e)dit sudoers file again\n  e(x)it without saving changes to sudoers file\n  (Q)uit and save changes to sudoers file (DANGER!)\n\n'); }
        if (does === 'x') return 0;
        if (does === 'e') for (const path of new Set([...now.odd, ...now.soft].map((e) => e.path))) await edits(path, true);
        const fresh = more(now);
        for (const path of fresh) await edits(path);
        if (does === 'Q' && !fresh.length) break;
      }
      for (const [path, { tmp, kids, changed }] of drafts) if (changed) { const n = seen(path); Object.assign(n, { data: seen(tmp).data, at: clock() }, own && { uid: 0, gid: 0, mode: 0o440 }); kids.delete(base(tmp)); } else if (own) Object.assign(seen(path), { uid: 0, gid: 0, mode: 0o440 });
    } catch (e) { if (e !== cut) throw e; say('visudo exiting due to signal: Interrupt\n'); return 2; } finally { drafts.forEach(({ tmp, kids }) => kids.delete(base(tmp))); }
    return 0;
  }

  /* ------------------------------------------------------------------
     Who is who
     ------------------------------------------------------------------ */
  const nameOf = (io, kind, n) => { const l = byId(kind === 'user' ? 'passwd' : 'group', n); if (!l) io.err(`cannot find name for ${kind} ID ${n}`); return l ? l[0] : String(n); };
  function id(io) {
    const [o, names] = io.opts('aZgGnruz', { context: 'Z', group: 'g', groups: 'G', name: 'n', real: 'r', user: 'u', zero: 'z' }), only = 'ugG'.split('').filter((k) => o[k]), end = o.z ? '\0' : '\n';
    if (o.Z) stop(io, '--context (-Z) works only on an SELinux-enabled kernel');
    if (only.length > 1) stop(io, 'cannot print "only" of more than one choice');
    if (!only.length && (o.r || o.n)) stop(io, 'printing only names or real IDs requires -u, -g, or -G');
    if (!only.length && o.z) stop(io, 'option --zero not permitted in default format');
    for (const name of names.length ? names : [null]) {
      const l = name == null ? null : line('passwd', name) || (/^\+?\d+$/.test(name) && byId('passwd', +name)), u = l ? +l[2] : uid(), all = l ? ofUser(u) : groupsOf(u), with1 = (f, n) => `${n}${byId(f, n) ? `(${byId(f, n)[0]})` : ''}`;
      if (name != null && !l) { io.err(`${curly(name)}: no such user${name ? '' : `: ${SAY.ENOENT}`}`); continue; }
      if (o.u) io.out((o.n ? nameOf(io, 'user', u) : u) + end); else if (o.g) io.out((o.n ? nameOf(io, 'group', all[0]) : all[0]) + end); else if (o.G) io.out(all.map((g) => (o.n ? nameOf(io, 'group', g) : g)).join(o.z ? '\0' : ' ') + end + (o.z && names.length > 1 ? '\0' : ''));
      else io.line(`uid=${with1('passwd', u)} gid=${with1('group', all[0])} groups=${all.map((g) => with1('group', g)).join(',')}`);
    }
    return io.code;
  }
  function groups(io) {
    const [, names] = io.opts('', {}), say = (all) => io.line(all.map((g) => nameOf(io, 'group', g)).join(' '));
    if (!names.length) say(groupsOf(uid()));
    for (const name of names) { const l = line('passwd', name); if (!l) { io.err(`${curly(name)}: no such user`); continue; } io.out(`${name} : `); say(ofUser(+l[2])); }
    return io.code;
  }
  function whoami(io) {
    const [, rest] = io.opts('', {}), l = byId('passwd', uid());
    if (rest.length) throw new Usage(`whoami: extra operand ${curly(rest[0])}\nTry 'whoami --help' for more information.\n`);
    if (!l) stop(io, `cannot find name for user ID ${uid()}`);
    io.line(l[0]);
    return 0;
  }
  function getent(io) {
    const also = "Try `getent --help' or `getent --usage' for more information.\n", USE = 'Usage: getent [-Aiv?V] [-s CONFIG] [--no-addrconfig] [--no-idn]\n            [--service=CONFIG] [--verbose] [--help] [--usage] [--version]\n            database [key ...]\n';
    let o, rest;
    try { [o, rest] = io.opts('Ais:vuV?', { 'no-addrconfig': 'A', 'no-idn': 'i', service: 's', verbose: 'v', usage: 'u', version: 'V' }); } catch (e) { if (e instanceof Usage && e.exit) Object.assign(e, { message: `${e.message.split('\n')[0]}\n${also}`, exit: 64 }); throw e; }
    if (o.u) { io.out(USE); return 0; }
    if (o['?']) throw new Usage(core.manual(io.name), 0);
    const [db, ...keys] = rest;
    if (db == null) throw new Usage(`getent: wrong number of arguments\n${also}`);
    if (!/^(ahosts(v[46])?|aliases|ethers|group|gshadow|hosts|initgroups|netgroup|networks|passwd|protocols|rpc|services|shadow)$/.test(db)) throw new Usage(`Unknown database: ${db}\n${also}`);
    if (/^(initgroups|netgroup|ahosts)/.test(db) && !keys.length) { io.fds.err.write(`Enumeration not supported on ${db}\n`); return 3; }
    if (db === 'initgroups') { keys.forEach((k) => io.line(`${k.padEnd(21)}${line('passwd', k) ? ofUser(+line('passwd', k)[2]).slice(1).map((g) => ` ${g}`).join('') : ''}`)); return 0; }
    let l;
    try { l = core.read(`/etc/${db.replace(/^ahosts.*/, 'hosts')}`).split('\n').filter((x) => x && x[0] !== '#'); } catch (e) { if (!(e instanceof Fail)) throw e; return keys.length ? 2 : 0; }
    if (/hosts/.test(db)) l = l.map((x) => { const [ip, ...n] = x.trim().split(/\s+/); return [ip, n]; }).map(([ip, n]) => ({ ip, n, s: `${ip.padEnd(15)} ${n.join(' ')}` }));
    else if (/^(passwd|group|shadow|gshadow)$/.test(db)) l = l.map((x) => x.split(':')).map((x) => ({ n: [x[0], ...(/^(passwd|group)$/.test(db) ? [x[2]] : [])], s: x.join(':') }));
    else l = l.map((x) => { const [name, no, ...n] = x.replace(/#.*/, '').trim().split(/\s+/); return { n: [name, no, no?.split('/')[0], ...n], s: `${name.padEnd(21)} ${[no, ...n].join(' ')}` }; });
    if (!keys.length) { l.forEach((x) => io.line(x.s)); return 0; }
    let code = 0;
    for (const k of keys) { const x = l.find((y) => y.n.includes(k) || y.ip === k); if (x) io.line(x.s); else code = 2; }
    return code;
  }
  function nologin(io) {
    try { io.opts('c:ilrhV\x01:\x02:\x03\x04\x05', { command: 'c', 'init-file': '\x01', interactive: 'i', login: 'l', noprofile: '\x03', norc: '\x04', posix: '\x05', rcfile: '\x02', restricted: 'r', version: 'V' }); } catch (e) { if (!(e instanceof Usage) || e.exit) throw e; io.out(e.message); return 1; } // it takes what a shell takes, and never lets you in
    if (io.args.includes('-h')) { io.out(PROGRAMS.nologin.help); return 1; }
    io.out(core.at('/etc/nologin.txt')?.data || 'This account is currently not available.\n');
    return 1;
  }

  /* ------------------------------------------------------------------
     What is on the disk for them
     ------------------------------------------------------------------ */
  const etc = seen('/etc').kids, add = (dir, files) => { if (!etc.has(dir)) etc.set(dir, node('d', { kids: new Map() }, root)); Object.entries(files).forEach(([name, text]) => etc.get(dir).kids.set(name, file(text, root))); };
  etc.set('shells', file('# Pathnames of valid login shells.\n# See shells(5) for details.\n\n/bin/sh\n/bin/bash\n/usr/bin/sh\n/usr/bin/bash\n', root));
  etc.set('login.defs', file(`# What useradd and the other password tools go by. See login.defs(5)

MAIL_DIR\t/var/spool/mail
ENV_SUPATH\tPATH=/usr/local/sbin:/usr/local/bin:/usr/bin
ENV_PATH\tPATH=/usr/local/sbin:/usr/local/bin:/usr/bin

# what a new home directory may be to others: 0700 is nothing at all
UMASK\t\t022
HOME_MODE\t0700

# the numbers for new users, and for those that belong to the system
UID_MIN\t\t1000
UID_MAX\t\t60000
SYS_UID_MIN\t500
SYS_UID_MAX\t999
GID_MIN\t\t1000
GID_MAX\t\t60000
SYS_GID_MIN\t500
SYS_GID_MAX\t999

# what chfn lets you change yourself: the room, the work and the home phone, but not the name
CHFN_RESTRICT\trwh

ENCRYPT_METHOD\tSHA512
USERGROUPS_ENAB\tyes
`, root));
  add('default', { useradd: '# useradd defaults file for ArchLinux\n# original changes by TomK\nGROUP=users\nHOME=/home\nINACTIVE=-1\nEXPIRE=\nSHELL=/bin/bash\nSKEL=/etc/skel\nCREATE_MAIL_SPOOL=no\n' });
  add('skel', { '.bash_logout': '#\n# ~/.bash_logout\n#\n', '.bash_profile': '#\n# ~/.bash_profile\n#\n\n[[ -f ~/.bashrc ]] && . ~/.bashrc\n', '.bashrc': "#\n# ~/.bashrc\n#\n\n# If not running interactively, don't do anything\n[[ $- != *i* ]] && return\n\nalias ls='ls --color=auto'\nalias grep='grep --color=auto'\nPS1='\\u@\\h:\\w\\$ '\n" });

  /* ------------------------------------------------------------------
     Their help, in their own words
     ------------------------------------------------------------------ */
  const more1 = (name, use, does, options, n = 1) => `\nUsage:\n ${name} ${use}\n\n${does}\n\nOptions:\n${options}\nFor more details see ${name}(${n}).\n`;
  const GNU1 = (name, usage, about, list = '', end = '') => `Usage: ${name} ${usage}\n${about}\n${list}      --help\n         display this help and exit\n      --version\n         output version information and exit\n${end}\nReport bugs to: <bug-coreutils@gnu.org>.\nGNU coreutils home page: <https://www.gnu.org/software/coreutils/>\nGeneral help using GNU software: <https://www.gnu.org/gethelp/>\nFull documentation <https://www.gnu.org/software/coreutils/${name}>\nor available locally via: info '(coreutils) ${name} invocation'\n`;
  const HELPS = {
    groups: GNU1('groups', '[OPTION]... [USERNAME]...', 'Print group memberships for each USERNAME or, if no USERNAME is specified, for\nthe current process (which may differ if the groups database has changed).'),
    whoami: GNU1('whoami', '[OPTION]...', 'Print the user name associated with the current effective user ID.\nSame as id -un.\n'),
    id: GNU1('id', '[OPTION]... [USER]...', 'Print user and group information for each specified USER,\nor (when USER omitted) for the current process.\n', `  -a
         ignore, for compatibility with other versions
  -Z, --context
         print only the security context of the process
  -g, --group
         print only the effective group ID
  -G, --groups
         print all group IDs
  -n, --name
         print a name instead of a number, for -u, -g, -G
  -r, --real
         print the real ID instead of the effective ID, with -u, -g, -G
  -u, --user
         print only the effective user ID
  -z, --zero
         delimit entries with NUL characters, not whitespace;
         not permitted in default format
`, '\nWithout any OPTION, print some useful set of identified information.\n'),
    getent: `Usage: getent [OPTION...] database [key ...]
Get entries from administrative database.

  -A, --no-addrconfig        do not filter out unsupported IPv4/IPv6 addresses
                             (with ahosts*)
  -i, --no-idn               disable IDN encoding
  -s, --service=CONFIG       Service configuration to be used
  -v, --verbose              print getaddrinfo error details
  -?, --help                 Give this help list
      --usage                Give a short usage message
  -V, --version              Print program version

Mandatory or optional arguments to long options are also mandatory or optional
for any corresponding short options.

Supported databases:
ahosts ahostsv4 ahostsv6 aliases ethers group gshadow hosts initgroups
netgroup networks passwd protocols rpc services shadow

For bug reporting instructions, please see:
<https://gitlab.archlinux.org/archlinux/packaging/packages/glibc/-/issues>.
`,
    su: more1('su', '[options] [-] [<user> [<argument>...]]', 'Change the effective user ID and group ID to that of <user>.\nA mere - implies -l.  If <user> is not given, root is assumed.', ` -m, -p, --preserve-environment      do not reset environment variables
 -w, --whitelist-environment <list>  don't reset specified variables

 -g, --group <group>             specify the primary group
 -G, --supp-group <group>        specify a supplemental group

 -, -l, --login                  make the shell a login shell
 -c, --command <command>         pass a single command to the shell with -c
 --session-command <command>     pass a single command to the shell with -c
                                   and do not create a new session
 -f, --fast                      pass -f to the shell (for csh or tcsh)
 -s, --shell <shell>             run <shell> if /etc/shells allows it
 -P, --pty                       create a new pseudo-terminal
 -T, --no-pty                    do not create a new pseudo-terminal (bad security!)

 -h, --help                      display this help
 -V, --version                   display version
`),
    newgrp: more1('newgrp', '<group> [[-c] <command>]', 'Log in to a new group; optionally executing a shell command.', ` -c, --command <command>  pass a command to the user's shell with -c

 -h, --help               display this help
 -V, --version            display version
`),
    chsh: more1('chsh', '[options] [<username>|<UID>]', 'Change your login shell.', ` -s, --shell <shell>  specify login shell
 -l, --list-shells    print list of shells and exit

 -h, --help           display this help
 -V, --version        display version
`),
    chfn: more1('chfn', '[options] [<username>|<UID>]', 'Change your finger information.', ` -f, --full-name <full-name>  real name
 -o, --office <office>        office number
 -p, --office-phone <phone>   office phone number
 -h, --home-phone <phone>     home phone number

 -u, --help                   display this help
 -V, --version                display version
`),
    nologin: more1('nologin', '[options]', 'Politely refuse a login.', ` -c, --command <command>  does nothing (for compatibility with su -c)
 -h, --help               display this help
 -V, --version            display version
`, 8),
    sudo: `sudo - execute a command as another user\n\n${USAGE}
Options:
  -A, --askpass                 use a helper program for password prompting
  -b, --background              run command in the background
  -B, --bell                    ring bell when prompting
  -C, --close-from=num          close all file descriptors >= num
  -D, --chdir=directory         change the working directory before running
                                command
  -E, --preserve-env            preserve user environment when running command
      --preserve-env=list       preserve specific environment variables
  -e, --edit                    edit files instead of running a command
  -g, --group=group             run command as the specified group name or ID
  -H, --set-home                set HOME variable to target user's home dir
  -h, --help                    display help message and exit
  -h, --host=host               run command on host (if supported by plugin)
  -i, --login                   run login shell as the target user; a command
                                may also be specified
  -K, --remove-timestamp        remove timestamp file completely
  -k, --reset-timestamp         invalidate timestamp file
  -l, --list                    list user's privileges or check a specific
                                command; use twice for longer format
  -n, --non-interactive         non-interactive mode, no prompts are used
  -P, --preserve-groups         preserve group vector instead of setting to
                                target's
  -p, --prompt=prompt           use the specified password prompt
  -R, --chroot=directory        change the root directory before running command
  -S, --stdin                   read password from standard input
  -s, --shell                   run shell as the target user; a command may
                                also be specified
  -T, --command-timeout=timeout terminate command after the specified time limit
  -U, --other-user=user         in list mode, display privileges for user
  -u, --user=user               run command (or edit file) as specified user
                                name or ID
  -V, --version                 display version information and exit
  -v, --validate                update user's timestamp without running a
                                command
  --                            stop processing command line arguments
`,
    visudo: `visudo - safely edit the sudoers file\n\nusage: visudo [-chqsV] [[-f] sudoers ]

Options:
  -c, --check              check-only mode
  -f, --file=sudoers       specify sudoers file location
  -h, --help               display help message and exit
  -I, --no-includes        do not edit include files
  -q, --quiet              less verbose (quiet) syntax error messages
  -s, --strict             strict syntax checking
  -V, --version            display version information and exit

`,
  };
  Object.assign(PROGRAMS, {
    chage: [chage, 'change user password expiry information'],
    chfn: [chfn, 'change your finger information', '[options] [USER]', 'f:the full name|o:the office|p:the phone there|h:the phone at home'],
    chpasswd: [chpasswd, 'update passwords in batch mode'],
    chsh: [chsh, 'change your login shell', '[options] [USER]', 's:the new shell, one of those in /etc/shells|l:print those'],
    getent: [getent, 'get entries from Name Service Switch libraries', 'DATABASE [KEY]...', ` passwd, group, shadow, gshadow, hosts, initgroups:the databases there are. getent passwd mark is the line about mark|A:do not filter out unsupported IPv4/IPv6 addresses (with ahosts*)|i:disable IDN encoding|s:which service to ask: files is the one there is|v:print getaddrinfo error details`],
    gpasswd: [gpasswd, 'administer /etc/group and /etc/gshadow'],
    groupadd: [groupadd, 'create a new group'],
    groupdel: [groupdel, 'delete a group'],
    groupmod: [groupmod, 'modify a group definition on the system'],
    groups: [groups, 'print the groups a user is in', '[OPTION]... [USERNAME]...', ''],
    id: [id, 'print real and effective user and group IDs', '[OPTION]... [USER]...', 'a:ignore, for compatibility with other versions|g:print only the effective group ID|G:print all group IDs|n:print a name instead of a number, for -u, -g, -G|r:print the real ID instead of the effective ID, with -u, -g, -G|u:print only the effective user ID|z:delimit entries with NUL characters, not whitespace. Not in the usual format|Z:print only the security context, which only SELinux has'],
    newgrp: [newgrp, 'log in to a new group', 'GROUP [[-c] COMMAND]', "c:pass a command to the user's shell with -c"],
    nologin: [nologin, 'politely refuse a login', '', 'c:does nothing (for compatibility with su -c)'],
    passwd: [passwd, 'change user password'],
    su: [su, 'run a command with substitute user and group ID', '[options] [-] [USER [ARGUMENT]...]', 'c:pass this command to the shell|l:make it a login shell, as a - alone does: in their home directory, with their environment|m:do not reset environment variables|p:the same|s:run this shell, if /etc/shells allows it|g:the primary group, for root only|G:another group, for root only|w:do not reset these variables, with -l'],
    sudo: [sudo, 'execute a command as another user', '[options] [VAR=value] [COMMAND [ARG]...]', "u:run it as this user instead of root|g:run it with this group|i:run a login shell as that user|s:run a shell as that user|e:edit files instead of running a command|l:list what you may do|v:give the password now, and run nothing|k:forget that you gave it|K:the same|n:do not ask for anything|S:read the password from standard input|p:the text it asks with. %p is whose password|E:preserve the environment|H:set HOME to that user's|D:change to this directory first|U:with -l, for this user"],
    sudoedit: [sudo, 'edit files as another user', '[options] FILE...', 'u:edit them as this user instead of root|n:do not ask for anything|S:read the password from standard input'],
    useradd: [useradd, 'create a new user or update default new user information'],
    userdel: [userdel, 'delete a user account and related files'],
    usermod: [usermod, 'modify a user account'],
    visudo: [visudo, 'edit the sudoers file', '[-chqsV] [[-f] sudoers]', 'c:look at it only|f:this file instead of /etc/sudoers|I:do not edit the files it includes|q:say less|s:be strict'],
    whoami: [whoami, 'print effective user name', '[OPTION]...', ''],
  });
  Object.keys(TOOLS).forEach((name) => Object.assign(PROGRAMS[name], { 2: TOOLS[name][0], 3: listOf(name).map(([c, word, value, what]) => `${c || ` --${word}`}:${what.replace(/\s*~\s*|\s*\n\s*/g, ' ')}`).join('|'), help: helpOf(name) }));
  HELPS.sudoedit = `sudoedit - edit files as another user\n\n${USAGE1}\nOptions:\n${HELPS.sudo.split('Options:\n')[1].split(/\n(?=  -)/).filter((x) => /^  -[ABCDghknpRSTuV-],? /.test(x)).join('\n')}`;
  Object.keys(HELPS).forEach((name) => { PROGRAMS[name].help = HELPS[name]; });
  'chage chfn chpasswd chsh getent gpasswd groupadd groupdel groupmod groups id newgrp nologin passwd su useradd userdel usermod visudo whoami'.split(' ').forEach((name) => { PROGRAMS[name].whole = true; });
  HINTS.push((name, args) => name === 'adduser' && `adduser: not in this practice shell. useradd is: sudo useradd -m ${args.find((a) => a[0] !== '-') || 'alice'}\n`, (name) => name === 'deluser' && 'deluser: not in this practice shell. userdel is\n');
});
