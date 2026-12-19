import sys
S='/tmp/claude-0/s/029303169299/scratchpad/'
for src,out in [('fresh-bourbon-proposal.src.html','fresh-bourbon-proposal.html'),('fresh-bourbon-proposal-ar.src.html','fresh-bourbon-proposal-ar.html')]:
    try: s=open(src).read()
    except FileNotFoundError: continue
    for k,f in [('%%HERO%%','hero'),('%%COLL%%','collection'),('%%COCK%%','cocktails')]:
        s=s.replace(k,'data:image/jpeg;base64,'+open(S+f+'.b64').read())
    open(out,'w').write(s); print(out,len(s)//1024,'KB')
