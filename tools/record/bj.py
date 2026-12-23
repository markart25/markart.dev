# Records two hands of blackjack-rust (its debug build) for /blackjack-rust/. Needs pyte:
#   python3 tools/record/bj.py demos/casts/blackjack.json
import sys, os, shutil
sys.path.insert(0, os.path.dirname(__file__)); from rec import record
work = os.path.join(os.path.dirname(__file__), 'bj'); os.makedirs(work, exist_ok=True)
open(os.path.join(work, 'saves.csv'), 'w').write('guest,guest,1000\n')
def driver(pump, send, recent):
    hands, hit, tail = 0, False, ''
    for _ in range(60):
        seen, alive = pump(1.3); tail = recent()
        if not alive: return
        last = tail.rstrip().splitlines()[-1] if tail.strip() else ''
        def say(s): send(list(s), 0.11); pump(0.35); send('\r')
        if 'Enter your account name' in last: say('guest')
        elif 'Enter your password' in last: say('guest')
        elif last.strip().startswith('Stop: 2'):
            if hands >= 2: say('2'); pump(1.0); return
            hands += 1; hit = False; say('1')
        elif 'Your Bet' in last: say('50')
        elif last.startswith('Stand: 2') or last.startswith('Double Down') or last.startswith('Split'):
            if not hit: hit = True; say('1')
            else: say('2')
record([os.path.expanduser('~/coding/rust-projects/blackjack/target/debug/blackjack')], work, 84, 32, driver, sys.argv[1])
