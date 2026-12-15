import re
import sys

text = open(sys.argv[1] if len(sys.argv) > 1 else "day5.txt").read()
buttons = re.findall(r"\[([^\]]+)\]", text)


def press(v, b):
    if b == "oct":
        r = int(oct(v)[2:])
    elif b == "bksp":
        r = v // 10
    elif b.startswith("*"):
        r = v * int(b[1:])
    elif b.startswith("/"):
        r = v // int(b[1:])
    elif "->" in b:
        a, c = b.split("->")
        r = int(str(v).replace(a, c))
    else:
        r = int(b) if v == 0 else int(str(v) + b)
    return v if r > 9999 else r


seen = {0}
frontier = [0]
while frontier:
    nxt = []
    for v in frontier:
        for b in buttons:
            r = press(v, b)
            if r not in seen:
                seen.add(r)
                nxt.append(r)
    frontier = nxt

print(sum(seen))
