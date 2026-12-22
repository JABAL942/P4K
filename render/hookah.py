"""Photoreal hookah, path traced in Blender Cycles.
usage: python hookah.py OUT WIDTH HEIGHT SAMPLES wide|tall FRAME[,FRAME..] TOTAL"""
import bpy, sys, math, random, os, json
from mathutils import Vector, noise
out, W, H, SPP, mode, frames, TOTAL = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), sys.argv[5], [int(x) for x in sys.argv[6].split(',')], int(sys.argv[7])
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; C = S.collection

# ---------- helpers
def mat(name, **k):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    for a, v in k.items():
        s = b.inputs[a.replace('_', ' ')]; s.default_value = (*v, 1) if isinstance(v, tuple) and len(v) == 3 and s.type == 'RGBA' else v
    return m, m.node_tree, b
def tex(nt, kind, coord='Object', **k):
    c = nt.nodes.new('ShaderNodeTexCoord'); t = nt.nodes.new(kind); nt.links.new(c.outputs[coord], t.inputs['Vector'])
    for a, v in k.items(): t.inputs[a].default_value = v
    return t
def ramp(nt, src, stops):
    r = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(src, r.inputs[0]); e = r.color_ramp.elements
    while len(e) < len(stops): e.new(.5)
    for x, (p, c) in zip(e, stops): x.position = p; x.color = (*c, 1) if isinstance(c, tuple) else (c, c, c, 1)
    return r.outputs[0]
def bump(nt, b, src, strength, dist=.01):
    n = nt.nodes.new('ShaderNodeBump'); n.inputs['Strength'].default_value = strength; n.inputs['Distance'].default_value = dist
    nt.links.new(src, n.inputs['Height']); nt.links.new(n.outputs[0], b.inputs['Normal'])
def obj(name, verts, faces, m, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update(); o = bpy.data.objects.new(name, me); C.objects.link(o); me.materials.append(m)
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return o
def spline(p, n):  # Catmull-Rom through profile points; a repeated point makes a crisp edge
    r = []
    for i in range(len(p) - 1):
        a, b, c, d = p[max(i - 1, 0)], p[i], p[i + 1], p[min(i + 2, len(p) - 1)]
        if b == c: continue
        for k in range(n):
            t = k / n; r.append(tuple(.5 * (2*b[j] + (c[j]-a[j])*t + (2*a[j]-5*b[j]+4*c[j]-d[j])*t*t + (3*b[j]-a[j]-3*c[j]+d[j])*t**3) for j in (0, 1)))
    return r + [p[-1]]
def lathe(name, prof, m, seg=160, n=8, shape=None, raw=False):
    p = prof if raw else spline(prof, n); v = []; f = []
    for r, z in p:
        for s in range(seg):
            a = 2 * math.pi * s / seg; q = max(r, 1e-4) * (shape(a, z, r) if shape else 1); v.append((q * math.cos(a), q * math.sin(a), z))
    for i in range(len(p) - 1):
        for s in range(seg): t = (s + 1) % seg; f.append((i*seg+s, i*seg+t, (i+1)*seg+t, (i+1)*seg+s))
    o = obj(name, v, f, m); return o

# ---------- materials
def brass(name, col, rough, engraved=False):
    m, nt, b = mat(name, Base_Color=col, Metallic=1., Roughness=rough)
    n = tex(nt, 'ShaderNodeTexNoise', Scale=5., Detail=9., Roughness=.7); nt.links.new(ramp(nt, n.outputs[0], [(.3, rough * .65), (.72, min(1, rough * 1.9))]), b.inputs['Roughness'])
    c2 = tuple(x * .6 for x in col); nt.links.new(ramp(nt, n.outputs[0], [(.28, c2), (.55, col)]), b.inputs['Base Color'])
    if engraved:
        # hammered dimples
        w = tex(nt, 'ShaderNodeTexWave', Scale=5.2, Distortion=9.5, Detail=1.2); w.wave_type = 'RINGS'; w.inputs['Detail Scale'].default_value = 1.6; bump(nt, b, ramp(nt, w.outputs[0], [(.30, 0.), (.46, 1.)]), .9, .022)
    else:
        w = tex(nt, 'ShaderNodeTexNoise', Scale=160., Detail=3.); bump(nt, b, w.outputs[0], .05, .004)
    return m
gold = brass('brass', (.78, .47, .17), .17); goldE = brass('hammered', (.75, .44, .15), .2, True)
glass, nt, b = mat('glass', Base_Color=(.80, .40, .93), Roughness=.0, IOR=1.52, Transmission_Weight=1.)
clear, _, _ = mat('bubble', Base_Color=(1., 1., 1.), Roughness=0., IOR=.75, Transmission_Weight=1.)
water, _, _ = mat('water', Base_Color=(.93, .88, 1.), Roughness=0., IOR=1.33, Transmission_Weight=1.)
clay, nt, b = mat('glaze', Base_Color=(.05, .018, .10), Roughness=.16, Coat_Weight=.7, Coat_Roughness=.05)
n = tex(nt, 'ShaderNodeTexNoise', Scale=3.2, Detail=8.); nt.links.new(ramp(nt, n.outputs[0], [(.35, (.018, .008, .04)), (.6, (.10, .03, .19)), (.8, (.20, .08, .28))]), b.inputs['Base Color']); bump(nt, b, n.outputs[0], .12, .02)
foil, nt, b = mat('foil', Base_Color=(.86, .86, .88), Metallic=1., Roughness=.24)
coal, nt, b = mat('coal', Base_Color=(.02, .018, .016), Roughness=.95)
big = tex(nt, 'ShaderNodeTexNoise', Scale=8.5, Detail=12., Roughness=.76); big.noise_dimensions = '4D'; oi = nt.nodes.new('ShaderNodeObjectInfo'); wm = nt.nodes.new('ShaderNodeMath'); wm.operation = 'MULTIPLY'; wm.inputs[1].default_value = 40.; nt.links.new(oi.outputs['Random'], wm.inputs[0]); nt.links.new(wm.outputs[0], big.inputs['W']); crack = tex(nt, 'ShaderNodeTexVoronoi', Scale=9.); crack.feature = 'DISTANCE_TO_EDGE'
nt.links.new(ramp(nt, big.outputs[0], [(.38, (.010, .008, .008)), (.47, (.15, .13, .13)), (.62, (.27, .245, .24))]), b.inputs['Base Color'])
mx = nt.nodes.new('ShaderNodeMath'); mx.operation = 'MULTIPLY'; nt.links.new(ramp(nt, crack.outputs[0], [(.0, .0), (.035, .0)]), mx.inputs[0]); nt.links.new(ramp(nt, big.outputs[0], [(.38, 1.), (.47, .0)]), mx.inputs[1])
geo = nt.nodes.new('ShaderNodeNewGeometry'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); tc = nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(tc.outputs['Object'], sep.inputs[0])
low = nt.nodes.new('ShaderNodeMapRange'); low.inputs[1].default_value = -.13; low.inputs[2].default_value = .04; low.inputs[3].default_value = .85; low.inputs[4].default_value = 0.; low.inputs[1].default_value = -.11; low.inputs[2].default_value = .045; nt.links.new(sep.outputs[2], low.inputs[0])
patch = nt.nodes.new('ShaderNodeMath'); patch.operation = 'MULTIPLY'; nt.links.new(low.outputs[0], patch.inputs[0]); nt.links.new(ramp(nt, big.outputs[0], [(.44, 1.), (.56, .04)]), patch.inputs[1])
ad = nt.nodes.new('ShaderNodeMath'); ad.operation = 'ADD'; nt.links.new(mx.outputs[0], ad.inputs[0]); nt.links.new(patch.outputs[0], ad.inputs[1])
nt.links.new(ramp(nt, ad.outputs[0], [(.0, (.5, .02, .0)), (.5, (1., .10, .008)), (1., (1., .24, .03))]), b.inputs['Emission Color'])
em = nt.nodes.new('ShaderNodeMath'); em.operation = 'MULTIPLY'; em.inputs[1].default_value = 2.1; nt.links.new(ad.outputs[0], em.inputs[0]); nt.links.new(em.outputs[0], b.inputs['Emission Strength']); bump(nt, b, big.outputs[0], .8, .03)
hose, nt, b = mat('hose', Base_Color=(.022, .010, .034), Roughness=.36, Sheen_Weight=.4)
n = tex(nt, 'ShaderNodeTexVoronoi', Scale=70.); bump(nt, b, n.outputs[0], .35, .006)
wood, nt, b = mat('table', Base_Color=(.03, .015, .01), Roughness=.24, Coat_Weight=.25, Coat_Roughness=.12)
n = tex(nt, 'ShaderNodeTexNoise', Scale=1.4, Detail=12., Roughness=.62, Distortion=1.2); n2 = n.id_data.nodes.new('ShaderNodeMapping'); tcn = [x for x in nt.nodes if x.type == 'TEX_COORD'][0]; nt.links.new(tcn.outputs['Object'], n2.inputs[0]); n2.inputs['Scale'].default_value = (.35, 5., 1.); nt.links.new(n2.outputs[0], n.inputs['Vector'])
nt.links.new(ramp(nt, n.outputs[0], [(.32, (.006, .003, .007)), (.55, (.014, .007, .016)), (.72, (.028, .012, .026))]), b.inputs['Base Color']); nt.links.new(ramp(nt, n.outputs[0], [(.3, .16), (.7, .34)]), b.inputs['Roughness'])

# ---------- vase: a thick wall, softly fluted, with water in contact with the inner wall
OUT = [(.02,-2.7),(.50,-2.70),(.70,-2.67),(.86,-2.56),(.97,-2.33),(.985,-2.08),(.90,-1.80),(.72,-1.52),(.52,-1.26),(.375,-1.04),(.325,-.86),(.335,-.74),(.36,-.70)]
T = .05; outer = spline(OUT, 14); inner = [(max(r - T, .001), max(z, -2.7 + .13 + .05 * max(0, .7 - r))) for r, z in outer]
def groove(d, w): return max(0., 1 - abs(d) / w)
def cut(a, z, r):  # star-cut medallions over the belly, diamond mitres between, long flutes up the neck
    M_, CZ, HH = 8, -2.10, .42; fade = max(0, min(1, (z + 2.64) / .06)) ; g = 0
    if z < -1.42:
        row = 0 if z < CZ + HH else 1; u = a / (2 * math.pi) * M_ + (.5 if row else 0); x = (u - math.floor(u) - .5) * 2 * .39 * (r / .98 if row else 1); y = z - (CZ if not row else CZ + 2 * HH * .86)
        q = math.hypot(x, y); th = math.atan2(y, x)
        for n_, L_, w_, dp in ((8, .43, .030, 1.), (8, .27, .020, .7)):
            off = 0 if dp == 1. else math.pi / n_; k = round((th - off) / (2 * math.pi / n_)) * (2 * math.pi / n_) + off
            d = q * math.sin(th - k); tp = max(0, 1 - q / L_); wd = w_ * (4 * tp * (1 - tp) + .12)
            if q < L_: g = max(g, dp * groove(d, wd) * min(1, 4 * tp * (1 - tp) + .15))
        e = abs(abs(x) / .39 + abs(y) / HH - 1) * .28; g = max(g, .75 * groove(e, .022))
        for s_ in (-1, 1): g = max(g, .45 * groove((x + s_ * y) * .707 - .13, .013) if .16 < q < .42 else 0, .45 * groove((x + s_ * y) * .707 + .13, .013) if .16 < q < .42 else 0)
    m = max(0, min(1, (z + 1.50) / .12)) * max(0, min(1, (-.80 - z) / .06)); nf = abs(math.sin(a * 8)); g = max(g * (1 if z < -1.42 else 0), m * (1 - nf) ** 1.4 * 1.1)
    return 1 - .036 * g * fade / max(r, .35)
outer = spline(OUT, 40); inner = spline(OUT, 14); inner = [(max(r - .075, .001), max(z, -2.56)) for r, z in inner]
dn = [outer[0]]
for p_ in outer[1:]:
    n_ = max(1, int(math.hypot(p_[0] - dn[-1][0], p_[1] - dn[-1][1]) / .0062)); b_ = dn[-1]
    dn += [(b_[0] + (p_[0] - b_[0]) * k / n_, b_[1] + (p_[1] - b_[1]) * k / n_) for k in range(1, n_ + 1)]
lathe('vase', dn, glass, 1100, shape=cut, raw=True); lathe('vaseIn', [dn[-1]] + inner[::-1], glass, 200, raw=True)
LV = -1.72; wp = [(r + .003, z - .003) for r, z in inner if z < LV]; lathe('water', wp + [(wp[-1][0], LV + .012), (wp[-1][0] - .02, LV), (.001, LV)], water, 200, raw=True)
def torus(r, z, t, m=gold): lathe('ring', [(r + t * math.cos(a), z + t * 1.0 * math.sin(a)) for a in [i * math.pi / 8 for i in range(17)]], m, 160, raw=True)
torus(.352, -.69, .028)
for i in range(70):  # bubbles around the down-tube outlet
    a = random.random() * 6.28; h = random.random(); r = .05 + (.09 + .32 * h) * random.random(); s = random.choice([.008, .011, .015, .021, .03]) * (.8 + .5 * h)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=s, location=(r * math.cos(a), r * math.sin(a), -2.33 + h * .58)); o = bpy.context.object; o.scale.z = .85; o.data.materials.append(clear); bpy.ops.object.shade_smooth()
for i in range(46):  # foam ring at the surface
    a = random.random() * 6.28; r = .04 + .30 * random.random(); s = random.uniform(.012, .034)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=s, location=(r * math.cos(a), r * math.sin(a), LV - .004)); o = bpy.context.object; o.data.materials.append(clear); bpy.ops.object.shade_smooth()

# ---------- metalwork: crisp collars between turned, hammered bodies
lathe('tube', [(.036,-2.32),(.036,-2.32),(.048,-2.32),(.048,-2.32),(.048,-.7),(.048,-.7)], gold, 48)
P = lambda *p: [q for q in p for _ in range(1)]
lathe('heart', [(.0,-.70),(.36,-.70),(.36,-.70),(.40,-.675),(.40,-.675),(.40,-.62),(.40,-.62),(.35,-.60),(.35,-.60),(.31,-.55),(.21,-.49),(.17,-.44),(.17,-.44),(.205,-.43),(.205,-.40),(.17,-.39),(.17,-.39)], gold)
lathe('body1', [(.17,-.39),(.225,-.31),(.285,-.18),(.295,-.06),(.25,.07),(.16,.17),(.13,.21)], goldE, 200)
lathe('neck', [(.13,.21),(.13,.21),(.17,.22),(.17,.25),(.13,.26),(.13,.26),(.085,.31),(.072,.45),(.072,.60),(.085,.70),(.085,.70),(.13,.71),(.13,.735),(.10,.745),(.10,.745)], gold)
lathe('body2', [(.10,.745),(.15,.80),(.19,.90),(.17,1.01),(.11,1.09),(.09,1.12)], goldE, 200)
lathe('upper', [(.09,1.12),(.09,1.12),(.125,1.125),(.125,1.15),(.09,1.16),(.09,1.16),(.066,1.20),(.058,1.34),(.064,1.46),(.10,1.50),(.10,1.50),(.10,1.525),(.10,1.525),(.075,1.54),(.10,1.60),(.125,1.66),(.11,1.72),(.07,1.75),(.07,1.75),(.06,1.95)], gold)
def scal(a, z, r): return 1 + (.012 * math.cos(a * 24) if r > .7 else 0)
lathe('tray', [(.06,1.752),(.45,1.755),(.70,1.775),(.82,1.82),(.885,1.875),(.90,1.875),(.90,1.862),(.83,1.80),(.70,1.752),(.45,1.735),(.06,1.732)], gold, 288, shape=scal)
torus(.62, 1.772, .007); torus(.30, 1.758, .006)
# purge valve and hose port
def cyl(a, z0, d, L, r0, r1, m):
    prof = [(.0,0),(r0,0),(r0,0),(r0*1.0,L*.12),(r0*.72,L*.2),(r0*.72,L*.2),(r0*.72,L*.62),(r0*.72,L*.62),(r1*1.25,L*.68),(r1*1.25,L*.78),(r1,L*.82),(r1,L),(r1,L),(0,L)]
    o = lathe('port', prof, m, 64); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d); o.location = (a.x, a.y, z0); return o
dP = Vector((.86, .0, .5)).normalized(); cyl(Vector((.22, 0, 0)), -.05, dP, .36, .085, .058, gold)
dV = Vector((-.6, -.62, .5)).normalized(); cyl(Vector((-.17, -.175, 0)), -.05, dV, .17, .07, .05, gold)
bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=.055, location=(-.17 + dV.x * .2, -.175 + dV.y * .2, -.05 + dV.z * .2)); bpy.context.object.data.materials.append(gold); bpy.ops.object.shade_smooth()

# ---------- bowl, crinkled foil with punched holes, coals, loose ash
lathe('bowl', [(.085,1.83),(.115,1.83),(.115,1.83),(.12,1.93),(.15,1.985),(.19,2.0),(.15,2.02),(.17,2.06),(.29,2.13),(.39,2.23),(.425,2.34),(.415,2.41),(.415,2.41),(.375,2.41),(.375,2.41),(.34,2.30),(.10,2.24),(.0,2.24)], clay, 200)
v, f = [], []; NR, NS = 60, 260
for i in range(NR + 1):
    for s in range(NS):
        a = 6.28318 * s / NS; q = i / NR; r = q * .432 if q < .82 else .354 + (q - .82) * .46; r = min(r, .437)
        z = 2.422 if q < .82 else 2.422 - max(0, (q - .87)) * .55
        p = Vector((r * math.cos(a), r * math.sin(a), z)); amp = .007 + (.012 if q > .85 else 0)
        c = abs(noise.noise(p * 9)) * amp + abs(noise.noise(p * 23 + Vector((4, 1, 2)))) * amp * .6 + (abs(math.sin(a * 23 + 3 * noise.noise(p * 5))) * .010 if q > .85 else 0)
        n = Vector((math.cos(a), math.sin(a), 0)) if q > .87 else Vector((0, 0, 1)); v.append(p + n * c)
for i in range(NR):
    for s in range(NS): t = (s + 1) % NS; f.append((i*NS+s, i*NS+t, (i+1)*NS+t, (i+1)*NS+s))
obj('foil', v, f, foil)
hole, _, _ = mat('hole', Base_Color=(.004, .003, .003), Roughness=1.)
for ring, cnt in ((.10, 8), (.19, 15), (.27, 21), (.335, 27)):
    for k in range(cnt):
        a = 6.283 * k / cnt + ring * 9; bpy.ops.mesh.primitive_circle_add(vertices=12, radius=.0065, fill_type='NGON', location=(ring * math.cos(a), ring * math.sin(a), 2.4325)); bpy.context.object.data.materials.append(hole)
def lump(size, loc, rot, m, seed):
    bpy.ops.mesh.primitive_cube_add(size=size, location=loc, rotation=rot); o = bpy.context.object; o.data.materials.append(m)
    bv = o.modifiers.new('b', 'BEVEL'); bv.width = size * .24; bv.segments = 5; sb = o.modifiers.new('s', 'SUBSURF'); sb.subdivision_type = 'SIMPLE'; sb.levels = sb.render_levels = 5
    t = bpy.data.textures.new(f't{seed}', 'CLOUDS'); t.noise_scale = size * .3; t.noise_depth = 5; d = o.modifiers.new('d', 'DISPLACE'); d.texture = t; d.strength = size * .15; d.mid_level = .55; d.texture_coords = 'GLOBAL'; bpy.ops.object.shade_smooth(); return o
CO = [((.165, -.10, 2.545), (.03, .05, .35)), ((-.155, -.125, 2.545), (-.04, .03, 1.25)), ((.0, .175, 2.545), (.02, -.05, .1)), ((.03, .0, 2.728), (.20, .12, .75))]
for i, (l, r) in enumerate(CO): lump(.215, l, r, coal, i)
ash, _, _ = mat('ash', Base_Color=(.42, .40, .37), Roughness=1.)
for i in range(90):
    a = random.random() * 6.28; t = random.random() < .6; r = random.uniform(.05, .38) if t else random.uniform(.2, .75); s = random.uniform(.003, .011)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=s, location=(r * math.cos(a), r * math.sin(a), 2.436 if t else 1.768 + s * .4)); bpy.context.object.data.materials.append(ash)

# ---------- hose: ribbed leather, resting on the table, gold-tipped mouthpiece leaning on the vase side
def tube(name, pts, rad, m, ribs=0):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; sp = cu.splines.new('NURBS'); sp.points.add(len(pts) - 1); sp.order_u = 4; sp.use_endpoint_u = True
    for q, p in zip(sp.points, pts): q.co = (*p, 1)
    sp.resolution_u = 60; tmp = bpy.data.objects.new('t', cu); C.objects.link(tmp); bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get())); path = [w.co.copy() for w in me.vertices]; bpy.data.objects.remove(tmp)
    L = [0]; [L.append(L[-1] + (path[i] - path[i-1]).length) for i in range(1, len(path))]; tot = L[-1]; N = int(tot / .009); res = []; j = 0
    for k in range(N + 1):
        d = tot * k / N
        while j < len(L) - 2 and L[j+1] < d: j += 1
        res.append(path[j].lerp(path[j+1], (d - L[j]) / max(L[j+1] - L[j], 1e-6)))
    v, f, seg = [], [], 28; up = Vector((0, 1, .01)).normalized()
    for k, p in enumerate(res):
        t = (res[min(k+1, N)] - res[max(k-1, 0)]).normalized(); up = (up - t * up.dot(t)).normalized(); s = t.cross(up)
        for q in range(seg): r = rad(k / N) * (1 + (.17 * abs(math.sin(k * .009 * 3.14159 / .058 + q * 3.14159 / seg)) if ribs else 0)); a = 6.28318 * q / seg; v.append(p + (up * math.cos(a) + s * math.sin(a)) * r)
    for k in range(N):
        for q in range(seg): g = (q + 1) % seg; f.append((k*seg+q, k*seg+g, (k+1)*seg+g, (k+1)*seg+q))
    obj(name, v, f, m); return res
p0 = Vector((.22, 0, -.05)) + dP * .33; Z = -2.7
pts = [p0, p0 + dP * .25, (1.05, -.02, .56), (1.62, -.06, .42), (2.02, -.12, -.35), (2.0, -.2, -1.35), (1.72, -.38, -2.15), (1.68, -.7, Z + .16), (1.75, -1.15, Z + .1), (1.2, -1.75, Z + .1), (.25, -1.72, Z + .1), (-.55, -1.35, Z + .1), (-1.15, -1.28, Z + .1), (-1.6, -1.5, Z + .09)]
r = tube('hose', pts, lambda t: .086, hose, 1); e = r[-1]; d = (e - r[-6]).normalized()
cuff = lathe('grip', [(.0,-.05),(.105,-.05),(.105,-.05),(.11,.0),(.105,.05),(.055,.06),(.055,.06),(.06,.2),(.068,.45),(.058,.68),(.05,.74),(.05,.74),(.065,.75),(.065,.78),(.045,.79),(.03,.86),(.024,1.02),(.028,1.06),(.012,1.06),(.012,1.0)], gold, 96); cuff.rotation_mode = 'QUATERNION'; cuff.rotation_quaternion = Vector((0,0,1)).rotation_difference(d); cuff.location = e

# ---------- set: polished table, dark room, out-of-focus lounge lights
bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, Z)); table = bpy.context.object; table.data.materials.append(wood)
wall, _, _ = mat('wall', Base_Color=(.12, .04, .16), Roughness=1.); bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 17, 0), rotation=(math.pi / 2, 0, 0)); bpy.context.object.data.materials.append(wall)
def glow(col, st):
    m = bpy.data.materials.new('g'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); e = t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (*col, 1); e.inputs[1].default_value = st; o = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(e.outputs[0], o.inputs[0]); return m
warm, purp = glow((1., .42, .12), 26), glow((.42, .10, 1.), 24)
for i in range(0):
    a = random.uniform(-9.5, 9.5); bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=random.uniform(.035, .075), location=(a, random.uniform(8, 14), random.choice([random.uniform(-1.8, -.6), random.uniform(1.0, 4.6)]))); bpy.context.object.data.materials.append(warm if random.random() < .6 else purp)
def area(loc, tgt, size, power, col, sy=None):
    l = bpy.data.lights.new('a', 'AREA'); l.energy = power; l.color = col; l.size = size
    if sy: l.shape = 'RECTANGLE'; l.size_y = sy
    o = bpy.data.objects.new('a', l); C.objects.link(o); o.location = loc; o.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False
area((-3.6, -3.4, 3.6), (0, 0, .5), .35, 300, (1., .74, .46), 4.5)     # warm strip: gold highlights
area((3.8, -1.2, 2.2), (0, 0, .4), .3, 150, (1., .66, .40), 4.)         # thin warm edge
area((4.2, 3.0, .6), (0, 0, -.8), .8, 460, (.66, .07, 1.), 5.)          # magenta rim right
area((-4.2, 3.0, .4), (0, 0, -.8), .8, 420, (.56, .06, 1.), 5.)         # violet rim left
area((.3, 3.0, -1.7), (0, 0, -1.9), 2.4, 20, (.80, .10, 1.), .5)        # glow through the crystal
area((-2.6, -5.2, 1.6), (0, 0, .6), 2.2, 130, (1., .80, .58), 3.)        # soft warm fill for the metal
area((1.0, -5.0, -1.2), (0, 0, -2.0), .25, 80, (1., .80, .92), 2.6)     # sparkle on the cuts
area((0, 13.5, 1.5), (0, 17, .6), 5, 230, (.40, .02, .56), 4)           # plum pool on the back wall
l = bpy.data.lights.new('ember', 'POINT'); l.energy = 4; l.color = (1., .30, .06); l.shadow_soft_size = .16; o = bpy.data.objects.new('ember', l); C.objects.link(o); o.location = (.0, -.02, 2.60)
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.02, .009, .04, 1); bg.inputs[1].default_value = .7

# lights shape the hookah only; the table keeps its reflections of the object, not of the lamps
rc = bpy.data.collections.new('lit')
for o in C.objects:
    if o.type == 'MESH' and o is not table: rc.objects.link(o)
for o in C.objects:
    if o.type == 'LIGHT' and o.data.type == 'AREA': o.light_linking.receiver_collection = rc
area((-1.5, 2.6, 3.2), (.4, .4, Z), 1.6, 26, (.62, .08, .9)); C.objects[-1].visible_glossy = False
# ---------- camera path. stops: hero, coals, stem, water, whole table  [look z, distance, azimuth deg, height, side shift, fstop]
wide = [[.12, 14.6, -8, .9, -.235, .9], [2.33, 4.5, -24, 1.15, -.20, 2.0], [.62, 5.4, -46, .55, -.20, 1.8], [-1.80, 5.2, -66, .45, -.20, 2.2], [.12, 14.6, -34, 1.5, -.20, .9]]
tall = [[-1.55, 17.5, -8, .9, 0, .9], [2.12, 6.2, -24, 1.3, 0, 2.0], [.10, 8.2, -46, .6, 0, 1.8], [-2.25, 7.9, -66, .8, 0, 2.2], [-1.15, 18.6, -34, 1.8, 0, .9]]
K = wide if mode == 'wide' else tall
cd = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', cd); C.objects.link(cam); S.camera = cam; cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 24; cd.lens = 24 / (2 * math.tan(math.radians(14.5))); cd.dof.use_dof = True
# lounge lights and strips orbit with the camera so every angle keeps its lighting
rig = bpy.data.objects.new('rig', None); C.objects.link(rig)
for o in list(C.objects):
    if (o.type == 'LIGHT' and o.data.type == 'AREA') or (o.type == 'MESH' and o.data.materials and o.data.materials[0] in (wall, warm, purp)): o.parent = rig
S.render.engine = 'CYCLES'; c = S.cycles; c.device = 'CPU'; c.samples = SPP; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'
c.max_bounces = 18; c.transmission_bounces = 16; c.glossy_bounces = 6; c.diffuse_bounces = 3; c.transparent_max_bounces = 8; c.sample_clamp_indirect = 6; c.caustics_reflective = False; c.blur_glossy = .6
S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = W, H, 100; S.view_settings.view_transform = 'Khronos PBR Neutral'; S.view_settings.exposure = .25
S.render.image_settings.file_format = 'JPEG'; S.render.image_settings.quality = 93; S.render.use_persistent_data = True
import time
from bpy_extras.object_utils import world_to_camera_view as w2c
for fr in frames:
    x = 4 * fr / max(1, TOTAL - 1); i = min(3, int(x)); t = x - i; t = t * t * (3 - 2 * t); k = [a + (b - a) * t for a, b in zip(K[i], K[i+1])]
    az = math.radians(k[2]); look = Vector((0, 0, k[0])); cam.location = Vector((math.sin(az) * k[1], -math.cos(az) * k[1], k[0] + k[3])); cam.rotation_euler = (look - cam.location).to_track_quat('-Z', 'Y').to_euler(); rig.rotation_euler.z = az
    cd.shift_x = k[4] * (W / H if W > H else 1); cd.dof.focus_distance = (look - cam.location).length - .25; cd.dof.aperture_fstop = k[5] * .12
    bpy.context.view_layer.update(); q = w2c(S, cam, Vector((0, 0, 2.86))); s = w2c(S, cam, Vector((0, 0, 3.86)))
    S.render.filepath = f'{out}/{mode}{fr:03d}.jpg'; t0 = time.time(); bpy.ops.render.render(write_still=True)
    json.dump([round(q.x, 4), round(1 - q.y, 4), round(s.y - q.y, 4)], open(f'{out}/{mode}{fr:03d}.json', 'w')); print('FRAME', fr, round(time.time() - t0, 1), flush=True)
