from collections import Counter

letters = open("day2.txt").read().strip()
counts = Counter(letters)

pos = 0
total_dist = 0

while counts:
    best_letter = None
    best_dist = 0
    for letter, count in counts.items():
        target = "roygbv".index(letter)
        dist = (target - pos) % 6
        if dist == 0:
            dist = 6
        if dist > best_dist:
            best_dist = dist
            best_letter = letter
    total_dist += best_dist
    pos += best_dist
    counts[best_letter] -= 1
    if counts[best_letter] == 0:
        del counts[best_letter]

print(total_dist)
