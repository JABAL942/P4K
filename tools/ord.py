import sys
n=int(sys.argv[1]);o=[]
s=16
for a in [0,n-1]:o.append(a)
while s:
    for i in range(0,n,s):
        if i not in o:o.append(i)
    s//=2
print(str(o).replace(' ',''))
