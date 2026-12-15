"""Record a terminal program into a small JSON "screen recording".

Runs the program in a pseudo-terminal, types a script into it, and keeps what
the screen looked like after every change (through the pyte terminal
emulator), so the page that plays it back needs no terminal emulator at all.
Output: { cols, rows, frames: [[seconds, {row: [[text, fg, bg, flags]...]}, [cx, cy]]] }
A frame lists only the rows that changed.
"""
import os, pty, sys, time, json, select, fcntl, termios, struct, signal
import pyte

def record(argv, cwd, cols, rows, driver, out, env=None, max_seconds=90):
    screen = pyte.Screen(cols, rows); stream = pyte.ByteStream(screen)
    pid, fd = pty.fork()
    if pid == 0:
        os.chdir(cwd)
        e = dict(os.environ, TERM='xterm-256color', COLUMNS=str(cols), LINES=str(rows)); e.update(env or {})
        os.execvpe(argv[0], argv, e)
    fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack('HHHH', rows, cols, 0, 0))
    frames, last, t0 = [], {}, time.time()
    raw = []
    log = []  # everything the program has printed since the driver last looked
    def snap():
        changed = {}
        for y in range(rows):
            line, runs, cur = screen.buffer[y], [], None
            for x in range(cols):
                c = line[x]; fl = (1 if c.bold else 0) | (2 if c.reverse else 0) | (4 if c.underscore else 0)
                key = (c.fg, c.bg, fl)
                if cur and cur[1:] == list(key): cur[0] += c.data
                else: cur = [c.data, *key]; runs.append(cur)
            while runs and runs[-1][0].strip() == '' and runs[-1][2] == 'default' and not runs[-1][3] & 2: runs.pop()
            if runs and runs[-1][2] == 'default' and not runs[-1][3] & 2: runs[-1][0] = runs[-1][0].rstrip()
            if last.get(y) != runs: last[y] = runs; changed[y] = runs
        cur = [screen.cursor.x, screen.cursor.y] if not screen.cursor.hidden else None
        if changed or (frames and frames[-1][2] != cur): frames.append([round(time.time() - t0, 2), changed, cur])
    def pump(seconds):
        """read output for this long; returns the raw text seen"""
        end, seen = time.time() + seconds, b''
        while time.time() < end:
            r, _, _ = select.select([fd], [], [], max(0, min(0.04, end - time.time())))
            if r:
                try: data = os.read(fd, 65536)
                except OSError: return seen, False
                if not data: return seen, False
                stream.feed(data); seen += data; log.append(data.decode('utf-8', 'replace')); raw.append(data); snap()
        return seen, True
    def send(keys, each=0.0):
        for k in ([keys] if not each else keys):
            os.write(fd, k.encode() if isinstance(k, str) else k); pump(each or 0.02)
    def recent():
        t = ''.join(log); log.clear(); return t
    try: driver(pump, send, recent)
    finally:
        pump(0.3)
        try: os.kill(pid, signal.SIGTERM)
        except ProcessLookupError: pass
        try: os.waitpid(pid, 0)
        except ChildProcessError: pass
    open(out + '.txt', 'wb').write(b''.join(raw))
    json.dump({'cols': cols, 'rows': rows, 'frames': frames}, open(out, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(out, len(frames), 'frames', round(frames[-1][0], 1), 's', os.path.getsize(out), 'bytes')
