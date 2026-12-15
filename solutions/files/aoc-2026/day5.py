import re
import sys

text = open(sys.argv[1] if len(sys.argv) > 1 else "day5.txt").read()
buttons = re.findall(r"\[([^\]]+)\]", text)


def press(v, b):
    if b == "oct":
        return int(oct(v)[2:])
    if b == "bksp":
        return v // 10
    if b.startswith("*"):
        return v * int(b[1:])
    if b.startswith("/"):
        return v // int(b[1:])
    if "->" in b:
        a, c = b.split("->")
        return int(str(v).replace(a, c))
    return int(b) if v == 0 else int(str(v) + b)


seen = {0}
frontier = {0}
for _ in range(3):
    frontier = {press(v, b) for v in frontier for b in buttons}
    seen |= frontier

print(sum(seen))
