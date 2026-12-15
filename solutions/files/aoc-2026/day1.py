numbers = [int(line.strip()) for line in open("day.txt")]

counts = {}

for n in numbers:
    if n in counts:
        counts[n] = counts[n] + 1
    else:
        counts[n] = 1

lowest_count = None
first = None
for id in counts:
    if lowest_count is None or counts[id] < lowest_count:
        lowest_count = counts[id]
        first = id
del counts[first]

lowest_count = None
second = None
for id in counts:
    if lowest_count is None or counts[id] < lowest_count:
        lowest_count = counts[id]
        second = id
del counts[second]

lowest_count = None
third = None
for id in counts:
    if lowest_count is None or counts[id] < lowest_count:
        lowest_count = counts[id]
        third = id

result = first * second * third
print(result)
