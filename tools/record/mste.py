# Records a short edit in mste for /mste/. Needs pyte:
#   python3 tools/record/mste.py demos/casts/mste.json
import sys, os
sys.path.insert(0, os.path.dirname(__file__)); from rec import record
work = os.path.join(os.path.dirname(__file__), 'mste'); os.makedirs(work + '/cfg', exist_ok=True)
open(work + '/notes.txt', 'w').write('# mste demo\nA small nano-style editor in Python.\nColours come from your terminal.\n')
def driver(pump, send, recent):
    pump(1.6)
    for _ in range(3): send('\x1bOB'); pump(0.25)          # down to the last line
    send(list('Typed live for this recording.'), 0.07); pump(0.6)
    send('\r'); pump(0.3)
    send(list('Undo takes this line away again'), 0.06); pump(0.9)
    send('\x1a'); pump(1.2)                                 # Ctrl-Z undo
    send('\x19'); pump(1.0)                                 # Ctrl-Y redo
    send('\x1a'); pump(0.9)
    send('\x17'); pump(0.7)                                 # Ctrl-W search
    send(list('terminal'), 0.1); pump(0.5); send('\r'); pump(1.6)
    send('\x13'); pump(1.6)                                 # Ctrl-S save
    send('\x07'); pump(2.4)                                 # Ctrl-G help
    send('q'); pump(0.8)
    send('\x18'); pump(0.8)                                 # Ctrl-X quit
record([sys.executable, os.path.expanduser('~/coding/mste/mste.py'), 'notes.txt'], work, 84, 22, driver, sys.argv[1], env={'XDG_CONFIG_HOME': work + '/cfg'})
