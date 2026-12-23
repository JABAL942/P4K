N=$1;W=$2;H=$3;SP=$4;D=$5;X=$6;mkdir -p $D
python3 -c "
N=$N;q=[]
s=16
while s:
  q+=[i for i in range(0,N,s) if i not in q];s//=2
if N-1 not in q:q.insert(1,N-1)
print('\n'.join(map(str,q)))" | while read i; do f=$D/$(printf %03d $i).png; [ -f $f ] || echo "$i"; done | xargs -P2 -I{} sh -c 'f='$D'/$(printf %03d {}).png; ../v/bin/python snip.py p=$(python3 -c "print({}/('$N'-1))") w='$W' h='$H' spp='$SP' t=2 font=gloock.ttf '"$X"' out=$f >/dev/null 2>&1'
