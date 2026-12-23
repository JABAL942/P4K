P="v/bin/python"
for k in blue classic mint;do [ -f st/F/m_$k.png ]||$P mojito.py kind=$k w=960 h=1280 spp=26 t=2 out=st/F;done
$P stills.py name=coals w=1920 h=1080 spp=20 t=2 out=st/F
$P scene_hq.py matte=1 w=1280 h=720 t=2 n=120 "f=range(0,31)" out=r2
$P flight.py w=1600 h=900 spp=12 t=2 n=60 "f=$(python3 ord.py 60)" out=fl
$P scene_hq.py hq=1 w=1920 h=1080 t=2 n=120 "f=$(python3 ord.py 120)" out=r2
