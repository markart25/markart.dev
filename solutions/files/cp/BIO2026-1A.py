counter = 0
countermainlmao = 0 
 
n = int(input())

for number in range(1,n+1):
    counter = 0
    number = str(number)
    for digit in range(1,len(str(number))):
        if number[digit] >= number[digit-1]:
            pass
        else:
            counter += 1
    if counter == 1:
        countermainlmao += 1
    print(number, counter)
print(countermainlmao)