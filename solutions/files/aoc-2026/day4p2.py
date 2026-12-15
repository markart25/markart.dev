barcode = open("day4.txt").read().replace('\n', '')
n = len(barcode)

cache = {}

def is_bad(d):
    if d not in cache:
        cache[d] = any(
            barcode[i] != '?' and barcode[i + d] != '?' and barcode[i] != barcode[i + d]
            for i in range(n - d)
        )
    return cache[d]

for k in range(1, n + 1):
    if not any(is_bad(m) for m in range(k, n, k)):
        print(k)
        break
