barcodes = open("day4.txt").read().splitlines()

total = 0

for barcode in barcodes:
    n = len(barcode)
    for k in range(1, n + 1):
        groups = {}
        valid = True
        for i, c in enumerate(barcode):
            if c != '?':
                pos = i % k
                if pos in groups:
                    if groups[pos] != c:
                        valid = False
                        break
                else:
                    groups[pos] = c
        if valid:
            total += k
            break

print(total)
