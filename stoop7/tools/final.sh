P="../v/bin/python";V="t=2 font=gloock.ttf"
while pgrep -f scene_hq.py >/dev/null;do sleep 15;done
( $P snipb.py $V w=1600 h=900 spp=16 n=120 "f=$(python3 ord.py 120)" out=F_snip
  $P snipb.py $V matte=1 w=1067 h=600 n=120 "f=range(0,90)" out=F_snip
  $P climb.py $V ev=.45 w=1600 h=900 spp=12 n=170 "f=$(python3 ord.py 170)" out=F_climb ) >fa.log 2>&1 &
( $P snipb.py $V mode=tall w=720 h=1440 spp=14 n=90 "f=$(python3 ord.py 90)" out=F_snip
  $P snipb.py $V matte=1 mode=tall w=400 h=800 n=90 "f=range(0,68)" out=F_snip
  $P climb.py $V mode=tall ev=.45 w=720 h=1440 spp=12 n=126 "f=$(python3 ord.py 126)" out=F_climb
  $P climb.py $V ev=.45 w=1600 h=900 spp=12 n=170 "f=$(python3 ord.py 170)[::-1]" out=F_climb ) >fb.log 2>&1 &
wait; ls F_snip | wc -l; ls F_climb | wc -l
