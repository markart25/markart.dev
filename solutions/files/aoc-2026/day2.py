pos = 0
total_dist = 0
counter = 0

for line in open("day2.txt"):
    letters = list(line.strip())
    for letter in letters:
        target = "roygbv".index(letter)
        dist = (target - pos) % 6
        if dist == 0:
            dist = 6
        total_dist += dist
        pos += dist

print(total_dist)