grid = open("day3.txt").read().splitlines()

trees = set()
for r, row in enumerate(grid):
    for c, ch in enumerate(row):
        if ch == '#':
            trees.add((r, c))

tree_list = list(trees)
n = len(tree_list)
count = 0

for i in range(n):
    r1, c1 = tree_list[i]
    for j in range(i + 1, n):
        r2, c2 = tree_list[j]
        dr = r2 - r1
        dc = c2 - c1
        if (r2 - dc, c2 + dr) in trees and (r1 - dc, c1 + dr) in trees:
            count += 1
        if (r2 + dc, c2 - dr) in trees and (r1 + dc, c1 - dr) in trees:
            count += 1

print(count // 4)
