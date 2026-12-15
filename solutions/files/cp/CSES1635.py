n,x = map(int,input().split())
coins = list(map(int,input().split()))

dp = [0]*(x+1)
dp[0] = 1

for placen in range(len(dp)):
    if dp[placen] > 0:
        for coin in coins:
            if placen+coin <= x:
                dp[placen+coin] += dp[placen]

print(dp[x])

