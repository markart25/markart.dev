grid = open("day3.txt").read().splitlines()
rows = len(grid)
cols = len(grid[0])

tree_cols = [set(c for c, ch in enumerate(row) if ch == '#') for row in grid]

count = 0
for r1 in range(rows):
    for r2 in range(r1 + 1, rows):
        side = r2 - r1
        common = tree_cols[r1] & tree_cols[r2]
        for c1 in common:
            if c1 + side in common:
                count += 1

print(count)
