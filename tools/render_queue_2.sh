P="v/bin/python"
for k in strawberry passion;do $P mojito.py kind=$k w=960 h=1280 spp=26 t=2 out=st/F;done
$P stills.py name=glass w=1920 h=1080 spp=20 t=2 out=st/F
$P stills.py name=water w=1920 h=1080 spp=20 t=2 out=st/F
$P stills.py name=sky w=1920 h=1080 spp=20 t=2 out=st/F
$P scene_hq.py matte=1 mode=tall w=480 h=960 t=2 n=84 "f=range(0,24)" out=r2
$P flight.py mode=tall w=720 h=1440 spp=12 t=2 n=40 "f=$(python3 ord.py 40)" out=fl
$P scene_hq.py hq=1 mode=tall w=800 h=1600 t=2 n=84 "f=$(python3 ord.py 84)" out=r2
$P scene_hq.py hq=1 w=1920 h=1080 t=2 n=120 "f=$(python3 ord.py 120)[::-1]" out=r2
