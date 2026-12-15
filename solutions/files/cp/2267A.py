amountofcases = int(input())
counterlist = []
for _ in range(amountofcases):
    n, c = input().split(" ")
    t = int(n)
    s = input()
    s = list(s)
    counter = 0

    for i in range(t//2):
        op = s[t-i-1]
        cur = s[i]
        if op == cur:
            pass
        else:
            if op == c or c == cur:
                counter += 1
            else:    
                counter += 2

    counterlist.append(counter)

for i in counterlist:
    print(i)

