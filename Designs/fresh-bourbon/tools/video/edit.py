import json, subprocess
m = json.load(open('rec/meta.json'))
order = ['intro','before','site_before','after','site_after','split','end','studio']
durs = []
for i, n in enumerate(order):
    s = m[n]['start']; d = m[n]['end'] - s - 0.15
    subprocess.run(['ffmpeg','-loglevel','error','-y','-ss',f'{s:.3f}','-i',m[n]['file'],'-t',f'{d:.3f}','-vf','fps=30,scale=1280:720,setsar=1,format=yuv420p','-c:v','libx264','-crf','18','-an',f'seg{i}.mp4'], check=True)
    out = subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f'seg{i}.mp4'],capture_output=True,text=True).stdout
    durs.append(float(out))
X = 0.6
inputs = sum([['-i', f'seg{i}.mp4'] for i in range(len(order))], [])
fc = []; prev = '[0:v]'; acc = durs[0]
for i in range(1, len(order)):
    fc.append(f'{prev}[{i}:v]xfade=transition=fade:duration={X}:offset={acc-X:.3f}[v{i}]')
    prev = f'[v{i}]'; acc += durs[i] - X
fc.append(f'{prev}fade=t=in:st=0:d=0.6,fade=t=out:st={acc-0.8:.3f}:d=0.8[out]')
subprocess.run(['ffmpeg','-loglevel','error','-y',*inputs,'-filter_complex',';'.join(fc),'-map','[out]','-c:v','libx264','-crf','20','-preset','medium','-pix_fmt','yuv420p','-movflags','+faststart','/home/user/P4K/Designs/fresh-bourbon/site/preview/before-after.mp4'], check=True)
print('total', round(acc,1))
