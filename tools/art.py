"""Rebuild the original raster scenery, orthographic miniatures and instrument engravings.

Python 3, Pillow and NumPy are build-time tools. No downloaded image or model is used.
"""
from pathlib import Path
import math
import random

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parents[1] / "assets"
OUT.mkdir(exist_ok=True)
TAU = math.tau
sin, cos = math.sin, math.cos
rng = random.Random(81831)
S = 2


def rgb(color):
    if isinstance(color, str):
        return tuple(bytes.fromhex(color.lstrip("#")))
    return tuple(int(np.clip(x, 0, 255)) for x in color)


def mix(a, b, t):
    return rgb([x * (1 - t) + y * t for x, y in zip(rgb(a), rgb(b))])


class Paper:
    def __init__(self, size, background=None):
        self.size = size
        self.im = Image.new("RGBA", (size[0] * S, size[1] * S), background or (0, 0, 0, 0))
        self.pen = ImageDraw.Draw(self.im)

    def xy(self, pts):
        return [(round(x * S), round(y * S)) for x, y in pts]

    def polygon(self, pts, fill):
        self.pen.polygon(self.xy(pts), fill)

    def line(self, pts, fill, width=1):
        self.pen.line(self.xy(pts), fill, width=max(1, round(width * S)), joint="curve")

    def ellipse(self, xy, fill=None, outline=None, width=1):
        self.pen.ellipse(tuple(round(n * S) for n in xy), fill, outline, max(1, round(width * S)))

    def finish(self):
        return self.im.resize(self.size, Image.Resampling.LANCZOS)


def clipped_grain(im, strength, seed):
    arr = np.asarray(im.convert("RGB"), dtype=np.int16)
    noise = np.random.default_rng(seed).normal(0, strength, (*arr.shape[:2], 1))
    return Image.fromarray(np.uint8(np.clip(arr + noise, 0, 255)))


class Model:
    """Orthographic painter with sorted faces, faceted materials and oriented light."""
    def __init__(self, paper, x, y, scale, pitch=.30, yaw=.51):
        self.paper, self.x, self.y, self.scale = paper, x, y, scale
        self.pitch, self.yaw = pitch, yaw
        self.faces = []

    def transform(self, p):
        x, y, z = p
        u = cos(self.yaw) * x - sin(self.yaw) * y
        d = sin(self.yaw) * x + cos(self.yaw) * y
        return (self.x + self.scale * u, self.y + self.scale * (self.pitch * d - z * math.sqrt(1-self.pitch**2)),
                d * math.sqrt(1-self.pitch**2) + z * self.pitch)

    def face(self, pts, color, lit=True, bias=0):
        vertices = [self.transform(p) for p in pts]
        c = rgb(color)
        if lit and len(pts) >= 3:
            a = np.subtract(pts[1], pts[0])
            b = np.subtract(pts[2], pts[0])
            n = np.cross(a, b)
            n = n / max(.0001, np.linalg.norm(n))
            sun = max(0, np.dot(n, (.61, -.26, .74)))
            sky = max(0, n[2])
            c = rgb([c[i] * (.60 + .50 * sun + .19 * sky) + sun * (10, 5, 0)[i] for i in range(3)])
        self.faces.append((sum(p[2] for p in vertices) / len(pts) + bias, False, [p[:2] for p in vertices], c, 0))

    def wire(self, pts, color, width=1, bias=.015):
        for a, b in zip(pts, pts[1:]):
            p, q = self.transform(a), self.transform(b)
            self.faces.append(((p[2] + q[2]) / 2 + bias, True, [p[:2], q[:2]], rgb(color), width))

    def lathe(self, levels, color, n=16, xy=(0, 0), phase=0, cap=True):
        rings = [[(xy[0]+r*cos(phase+i*TAU/n), xy[1]+r*sin(phase+i*TAU/n), z)
                  for i in range(n)] for z, r in levels]
        for j in range(len(rings)-1):
            for i in range(n):
                k = (i+1) % n
                tone = color[j % len(color)] if isinstance(color, list) else color
                self.face([rings[j][i], rings[j][k], rings[j+1][k], rings[j+1][i]], tone)
        if cap:
            self.face(rings[-1], color[-1] if isinstance(color, list) else color)

    def ring(self, z, radius, color, width=1, n=60, xy=(0, 0)):
        self.wire([(xy[0]+radius*cos(i*TAU/n), xy[1]+radius*sin(i*TAU/n), z) for i in range(n+1)], color, width)

    def paint(self):
        for _, line, pts, color, width in sorted(self.faces, key=lambda x: x[0]):
            if line:
                self.paper.line(pts, color, width)
            else:
                self.paper.polygon(pts, color)
        self.faces.clear()


def lighthouse(m, elaborate=True):
    stone, patina, copper, gold = "#84968a", "#40766e", "#b9814c", "#e7b567"
    # Footing and tapered masonry drum.
    m.lathe([(0, 1.23), (.18, 1.30), (.32, 1.13), (.52, 1.03), (2.95, .76), (3.15, .86)],
            ["#354e4e", "#c29f6b", "#58706c", stone, "#384e4c"], 16)
    if elaborate:
        for i in range(1, 13):
            z = .5+i*.185
            radius = 1.035 - (z-.5)*.11
            m.ring(z, radius, "#5e706a", .78, 40)
            for k in range(10):
                a = (k + (i % 2)*.5)*TAU/10
                m.wire([(radius*cos(a), radius*sin(a), z), ((radius+.02)*cos(a), (radius+.02)*sin(a), z-.17)], "#617570", .7)
        for i in range(7):
            a = i*TAU/7
            p = lambda r, b, z: (r*cos(a+b), r*sin(a+b), z)
            m.face([p(.90,-.12,1.77),p(.90,.12,1.77),p(.85,.12,2.38),p(.83,0,2.53),p(.85,-.12,2.38)], "#213f43", False,.03)
    # Copper belts, gallery, balusters and the glazed lantern.
    for z, r, h in [(.42,1.14,.11),(1.39,1.0,.085),(2.79,.86,.10),(3.1,1.24,.15),(3.38,1.2,.09)]:
        m.lathe([(z,r*.93),(z+h*.4,r),(z+h,r)], [copper,patina], 24)
    m.lathe([(3.12,.96),(3.38,.95),(3.53,.72)], [patina,copper], 12)
    for i in range(24):
        a = i*TAU/24
        x,y = 1.16*cos(a), 1.16*sin(a)
        m.wire([(x,y,3.24),(x,y,3.68)], "#9c9b73", 1.55)
    m.ring(3.69,1.16,gold,2.1)
    m.ring(3.50,1.16,"#879381",1.3)
    m.lathe([(3.43,.68),(3.55,.76),(4.60,.67),(4.73,.80)], [patina,"#467c78",copper], 10)
    for i in range(10):
        a = i*TAU/10
        b = a + TAU/10
        def at(theta, z, r):
            return (r*cos(theta),r*sin(theta),z)
        light = .5+.5*cos(a-1.0)
        m.face([at(a+.05,3.62,.76),at(b-.05,3.62,.76),at(b-.05,4.52,.69),at(a+.05,4.52,.69)],
               mix("#8fb1a5","#ffcf78",light), False,.028)
        m.wire([at(a,3.51,.77),at(a,4.63,.70)], "#473f32", 2.8)
        m.wire([at(a+.014,3.54,.78),at(a+.014,4.60,.71)], gold, .95)
        for h in [3.77,3.88,4.0,4.12,4.24,4.36]:
            r = .765-(h-3.6)*.07
            m.wire([at(a+.055,h,r),at(b-.055,h,r)], mix("#b5ab71","#ffe4a0",light), 1.15,.04)
    m.lathe([(4.6,.76),(4.71,.96),(4.81,.94),(4.91,.73),(5.07,.62),(5.25,.39),(5.34,.16)],
            [copper,gold,patina,"#42746d",patina,copper], 20)
    for i in range(10):
        a=i*TAU/10
        m.wire([(r*cos(a), r*sin(a), z) for z,r in [(4.8,.92),(4.94,.72),(5.12,.55),(5.32,.19)]], copper,1.4)
    m.lathe([(5.30,.16),(5.43,.12),(5.49,.18),(5.57,.10),(5.94,.02)], [gold,patina,gold,copper],10)
    if elaborate:
        m.wire([(-.46,0,5.67),(.49,0,5.67)], gold,2)
        m.face([(.46,0,5.60),(.70,0,5.68),(.44,0,5.75)], gold, False)


def rock(m, x, y, radius, height, base, n=11):
    phase=rng.random()*TAU
    profile=[rng.uniform(.77,1.22) for _ in range(n)]
    angles=[phase+TAU*(i+rng.uniform(-.18,.18))/n for i in range(n)]
    caps=[rng.uniform(.85,1.02) for _ in range(n)]
    rings=[]
    for level,(z,r) in enumerate([(0,1.03),(.13,1.0),(.47,.80),(.83,.64),(1,.5)]):
        row=[]
        for i,a in enumerate(angles):
            rad=radius*r*profile[i]*(1+.045*sin(i+level))
            row.append((x+rad*cos(a)+z*.14*radius,y+rad*sin(a),z*caps[i]*height))
        rings.append(row)
    for j in range(len(rings)-1):
        for i in range(n):
            k=(i+1)%n
            col=mix(base,"#a4a182",rng.uniform(.0,.13) + j*.035)
            a,b,c,d=rings[j][i],rings[j][k],rings[j+1][k],rings[j+1][i]
            m.face([a,b,c],col)
            m.face([a,c,d],mix(col,base,.23))
    m.face(rings[-1],mix(base,"#b8bd97",.37))


def make_sea():
    w,h=1600,920
    p=Paper((w,h))
    horizon=420
    for y in range(h):
        if y<horizon:
            t=y/horizon
            c=mix("#638a90","#e9be8f",t**1.25)
        else:
            t=(y-horizon)/(h-horizon)
            c=mix("#839f94","#123c47",t**.63)
        p.line([(0,y),(w,y)],c,1.2)
    # Scumbled banks of vapour and a pale solar disc.
    p.ellipse((1115,119,1302,306),"#f2c994")
    for _ in range(330):
        y=rng.uniform(30,405); x=rng.uniform(-40,w)
        width=rng.uniform(14,150)*(1-y/1100)
        c=mix(mix("#638a90","#e9be8f",(y/horizon)**1.25),"#e9d8b7",rng.uniform(.06,.23))
        p.line([(x,y),(x+width,y-rng.uniform(-.6,.6))],c,rng.uniform(.6,2.2))
    for j,(baseline,amplitude,color) in enumerate([(408,42,"#94a59b"),(422,62,"#849b94"),(438,54,"#728f8a")]):
        pts=[(0,baseline+4)]
        for x in range(-10,w+22,8):
            shape=(sin(x/(98+j*15)+j)+.5*sin(x/(33+j*3)+j*2)+.18*sin(x/9)) / 1.7
            pts.append((x,baseline-max(0,shape-.03)*amplitude-rng.uniform(0,2)))
        pts.extend([(w,baseline+4),(0,baseline+4)])
        p.polygon(pts,color)
    for _ in range(11300):
        y=rng.uniform(horizon+4,h)
        t=(y-horizon)/(h-horizon)
        x=rng.uniform(-60,w+20)
        sheen=math.exp(-((x-1203)/(63+t*92))**2)
        c=mix(mix("#8ba49a","#194852",t**.65), "#ffe0a2" if rng.random()<sheen*.9 else "#aaccaf", rng.uniform(.03,.46))
        span=rng.uniform(2,20)*(1+t*2)
        p.line([(x,y),(x+span*.38,y-rng.uniform(0,1.5)*t),(x+span,y+.4)],c,.55+t*.9)
    # Tidal stacks with a narrow foam apron at the waterline.
    for x,y,rad,high in [(180,430,23,39),(520,443,25,32),(613,428,12,53),(780,442,41,38),
                          (925,459,31,86),(1450,463,49,115),(1530,485,36,68),(620,494,16,27),
                          (834,508,25,44),(104,521,57,84),(1432,565,48,62),(1560,608,83,132),
                          (784,570,19,25),(850,602,18,31),(1310,636,29,53)]:
        p.ellipse((x-rad*1.6,y-2,x+rad*1.7,y+3),"#a5bba4")
        m=Model(p,x,y,1,.15)
        rock(m,0,0,rad,high,mix("#4d7474","#9da99a",max(0,(560-y)/190)))
        m.paint()
    for _ in range(19):
        x=rng.uniform(800,1440); y=rng.uniform(100,332); sz=rng.uniform(2.4,6)
        p.line([(x-sz,y-1),(x-sz*.5,y-2),(x,y+1),(x+sz*.45,y-1.8),(x+sz,y-2.7)],"#596f68",.92)
    return p


def cover():
    p=make_sea()
    sea=clipped_grain(p.finish(),2.3,25)
    sea.resize((1280,736),Image.Resampling.LANCZOS).save(OUT/"water.webp", quality=83)
    # Eddies form around an eroded column in the archipelago.
    for i in range(19):
        r=72+9*i
        pts=[]
        for k in range(120):
            a=k*TAU/119
            pts.append((1130+r*(1+.034*sin(7*a+i))*cos(a),720+(r*.13+3*sin(3*a))*sin(a)))
        p.line(pts,mix("#508184","#d7d0a6",max(.06,.42-i*.014)),.8)
    m=Model(p,1126,714,49,.20)
    for x,y,r,h in [(-1.5,.1,1.1,1.4),(1.4,-.9,.97,.94),(2.4,.15,.71,.86),(-2.2,.65,.64,.65),
                       (.31,.35,1.48,2.43),(-.39,-.08,1.51,2.43),(1.18,.92,.79,1.34)]:
        rock(m,x,y,r,h,"#465e5d")
    m.paint()
    structure=Model(p,1128,606,68,.22)
    lighthouse(structure)
    structure.paint()
    # A thin sea-light reaches across the mist from the Fresnel room.
    glaze=Image.new("RGBA",p.im.size)
    gd=ImageDraw.Draw(glaze)
    tip=structure.transform((0,0,4.03))
    litx,lity=tip[:2]
    gd.polygon(p.xy([(litx+14,lity-6),(1600,lity-80),(1600,lity-24),(litx+18,lity+1)]),fill=(255,225,151,31))
    glaze=glaze.filter(ImageFilter.GaussianBlur(2*S))
    p.im=Image.alpha_composite(p.im,glaze)
    p.pen=ImageDraw.Draw(p.im)
    for x,y,r,h in [(42,906,170,135),(188,937,105,73),(1515,944,138,76),(1572,891,119,102)]:
        front=Model(p,x,y,1,.20); rock(front,0,0,r,h,"#314e50"); front.paint()
    clipped_grain(p.finish(),2.75,8).save(OUT/"cover.webp",quality=88)


def dial():
    p=Paper((900,620))
    cx,cy,k=450,299,.68
    def pos(r,a,dy=0):
        return (cx+r*cos(a),cy+k*r*sin(a)+dy)
    def oval(r, fill, dy=0, rim=None, width=1):
        p.ellipse((cx-r,cy-k*r+dy,cx+r,cy+k*r+dy),fill,rim,width)
    def rim(r,c,width=1,dy=0):
        oval(r,None,dy,c,width)
    oval(376,(4,15,20,110),25)
    oval(363,"#142c32",17)
    oval(361,"#736147",12)
    rim(359,"#c19c63",2,13)
    for i in range(120):
        a=i*TAU/120
        if sin(a)>0:
            p.line([pos(359,a,3),pos(359,a,15)],"#494337",1.5)
    oval(359,"#9f8053")
    for r,c in [(356,"#3e514d"),(351,"#d4b37a"),(348,"#3d4d47"),(342,"#8e8367"),(337,"#2c484a"),(332,"#c7ab73"),(328,"#304d50")]:
        oval(r,c)
    # Inlaid enamel fields with small variations and concentric copper fillets.
    radii=[(57,145),(146,221),(222,284),(285,325)]
    for band,(inner,outer) in enumerate(radii):
        for lane in range(8):
            mid=-math.pi/2+lane*TAU/8
            angles=np.linspace(mid-TAU/16+.004,mid+TAU/16-.004,22)
            shade=["#355b5a","#315354","#294c50","#344b4b"][band]
            col=mix(shade,"#a4ae85",(.5+.5*cos(mid+1.6))*.095)
            p.polygon([pos(outer,a) for a in angles]+[pos(inner,a) for a in reversed(angles)],col)
        rim(outer,"#ae9569",1.25);rim(inner,"#68847a",.9)
    for i in range(5600):
        a=rng.uniform(0,TAU);r=math.sqrt(rng.uniform(62**2,323**2))
        x,y=pos(r,a)
        p.line([(x,y),(x+rng.uniform(.2,2.8),y-.2)],rng.choice(["#426260","#496b63","#365351","#526f66"]),.48)
    for lane in range(8):
        a=-math.pi/2+lane*TAU/8
        edge=a+TAU/16
        p.line([pos(58,edge),pos(327,edge)],"#b29d72",1.7)
        p.line([pos(63,edge+.009),pos(325,edge+.009)],"#142f32",1.2)
        for rr in (101,179,254):
            x,y=pos(rr,a)
            p.ellipse((x-8,y-4.5,x+8,y+4.5),None,"#799488",1.1)
            p.ellipse((x-2,y-1.2,x+2,y+1.2),"#a3ac8a")
        for rr in (76,127,162,200,234,273):
            p.line([pos(rr,a-.018),pos(rr,a+.018)],"#8b9b84",1)
    for i in range(240):
        a=i*TAU/240
        p.line([pos(341 if i%5 else 336,a),pos(348,a)],"#d4bd86" if i%5==0 else "#938e72",1.15)
    for i in range(16):
        a=TAU*(i+.5)/16
        x,y=pos(354,a)
        p.ellipse((x-2.8,y-1.8,x+2.8,y+1.8),"#473d32","#d6bc87",.85)
    for r,c in [(61,"#213a3b"),(58,"#bb9b67"),(55,"#48625a"),(49,"#314e4f")]:
        oval(r,c)
    p.finish().save(OUT/"dial.webp",lossless=True,method=4)


def sprites():
    def model_image(name, fn, scale=1):
        p=Paper((160,160))
        fn(p)
        p.finish().save(OUT/(name+".png"),optimize=True)

    def beacon(p):
        m=Model(p,80,138,23,.59)
        lighthouse(m,False);m.paint()
    model_image("beacon",beacon)
    def wisp(p):
        m=Model(p,80,117,1,.52)
        for i in range(9):
            a=i*TAU/9
            pts=[(23*cos(a)+sin(t*.102+a)*4,19*sin(a)+cos(t*.097+a)*3,32-t) for t in range(0,47,3)]
            m.wire(pts,"#4c8f89",3.3);m.wire([(x+.6,y+.4,z) for x,y,z in pts],"#cdf3bc",1.25,.08)
        m.lathe([(25,20),(29,27),(36,25),(45,19),(52,8),(53,2)],["#caac74","#85cdb3","#94e0c3","#d6edb4","#ebefbd"],14)
        for i in range(12):
            a=i*TAU/12
            m.wire([(r*cos(a),r*sin(a),z) for z,r in [(27,24),(36,26),(45,19),(52,6)]],"#eddfaa",1.4,.1)
        m.ring(30,26,"#f7d796",2)
        m.paint()
    model_image("wisp",wisp)
    def skate(p):
        m=Model(p,80,114,1.23,.56)
        # Wing ridges and two swept tips form a single sweeping silhouette.
        pts={'nose':(0,20,27),'left':(-8,8,28),'right':(8,8,28),'spine':(0,-2,34),'tail':(0,-24,24)}
        for side in (-1,1):
            tip=(side*44,-18,43); mid=(side*21,-4,30);back=(side*17,-20,22); front=(side*8,12,26)
            for face,col in [([pts['nose'],front,mid,tip],"#83c8c0"),([pts['spine'],pts['nose'],mid],"#a4d5c9"),
                             ([pts['spine'],mid,back,pts['tail']],"#497d90"),([mid,tip,back],"#5b929e")]:
                m.face(face,col,False)
            m.wire([front,mid,tip],"#d4e4bc",2)
            m.wire([pts['spine'],mid,back],"#78bbb5",1)
        m.wire([(0,-18,25),(-3,-34,19),(-12,-44,23),(-18,-50,33)],"#8bc5c0",2.4)
        m.paint()
        for x in (74,80):p.ellipse((x,95,x+3.3,98),"#ffda82")
    model_image("skate",skate)
    def shell(p):
        m=Model(p,80,123,1.1,.55)
        for side in (-1,1):
            for i in range(3):
                x,y=side*(8+i*3),-10+i*10
                m.wire([(x,y,15),(side*(29+i),y+3,21),(side*(36+i),y+9,4)],"#cf8965",4.4)
            m.wire([(side*13,14,18),(side*27,28,21),(side*29,35,29)],"#edb880",5.2)
        m.lathe([(8,13),(15,23),(24,24),(33,19),(46,10),(53,3)],["#935e50","#c77e60","#dd9b70","#d9a676","#efcc8d"],11)
        for i in range(12):
            a=i*TAU/12
            m.wire([(r*cos(a+z*.023),r*sin(a+z*.023),z) for z,r in [(13,20),(23,24),(34,19),(45,11),(51,3)]],"#efc084",1.45)
        m.paint()
    model_image("shell",shell)
    def crown(p):
        m=Model(p,80,128,1,.52)
        for i in range(9):
            a=i*TAU/9
            root=(19*cos(a),19*sin(a),25)
            elbow=(32*cos(a),32*sin(a),38)
            tip=(42*cos(a+.12),42*sin(a+.12),61+13*cos(3*a))
            m.wire([root,elbow,tip],"#cc795b",5.5)
            m.wire([elbow,(39*cos(a-.2),39*sin(a-.2),48),(43*cos(a-.2),43*sin(a-.2),57)],"#eda17b",3)
            m.wire([tip,(45*cos(a+.19),45*sin(a+.19),tip[2]+9)],"#f1c48b",2.5)
        m.lathe([(4,8),(12,19),(27,27),(43,23),(54,12),(57,3)],["#4f817a","#497e81","#44787d","#71978a","#cec28e"],15)
        m.ring(30,27,"#ddad69",2.8)
        m.paint()
        p.ellipse((72,87,91,99),"#263e3c","#ddb274",2);p.ellipse((77,89,85,96),"#f4ce81")
    model_image("crown",crown)


def icons():
    # Small enamel objects, drawn directly into raster buffers.
    for name in ['beam','wind','bell','prism','fork','long','chime','coil','wick','anchor','ward','repair','mark']:
        p=Paper((80,80));g="#edcb88"; t="#91c5b7"; d="#294b50"; b="#bd885f"
        def path(points,color=g,width=2):p.line(points,color,width)
        def tor(x,y,r,sy=1,c=g,w=2):p.ellipse((x-r,y-r*sy,x+r,y+r*sy),None,c,w)
        if name in ['beam','prism','long']:
            gem=[(37,13),(52,31),(45,57),(31,68),(24,45)]
            p.polygon(gem,"#385f64");p.polygon([(37,13),(39,37),(31,68),(24,45)],"#91bcb1")
            path(gem+[gem[0]],g);path([(37,13),(39,37),(31,68)],g,1.4)
            for i in range(3 if name=='long' else 1):
                path([(11,53+i*4),(66,23+i*4)],"#f5da99",1.8)
        elif name in ['wind','coil']:
            pts=[(40+(.28*j)*cos(j*.115),40+(.28*j)*sin(j*.115)*.78) for j in range(94)]
            path(pts,b,5.5);path([(x,y-1.6) for x,y in pts],g,1.8)
            path([(41,40),(47,33),(55,32)],t,3)
        elif name in ['bell','chime']:
            poly=[(23,51),(28,44),(31,28),(36,23),(44,23),(50,29),(52,43),(58,51)]
            p.polygon(poly,"#b08d61");path(poly,g,2);tor(40,52,19,.25,g,2.4);tor(40,18,4,1,g,2.5)
            p.ellipse((37,56,44,63),g);path([(34,30),(32,42)],"#f9d99b",2)
            if name=='chime':path([(62,31),(65,37),(65,44)],t,2)
        elif name=='fork':
            path([(27,18),(27,39),(33,47),(40,49),(48,46),(53,39),(53,18)],g,4)
            path([(40,49),(40,65)],t,5);path([(22,20),(22,32)],b,1);path([(58,20),(58,32)],b,1)
        elif name=='wick':
            p.polygon([(40,12),(47,27),(42,39),(32,34)],"#eab675");path([(40,38),(40,48)],g,3)
            p.polygon([(22,50),(58,50),(51,63),(30,63)],"#61847d");tor(40,50,18,.24,g)
        elif name=='anchor':
            tor(40,20,5);path([(40,25),(40,59),(26,54),(19,44)],g,3.5);path([(40,59),(54,54),(61,44)],g,3.5)
            path([(29,33),(51,33)],t,3)
        elif name=='ward':
            poly=[(40,13),(58,25),(55,49),(48,59),(40,65),(29,55),(24,47),(22,25)]
            p.polygon(poly,d);path(poly+[poly[0]],g,3);path([(40,18),(40,59)],t,2);path([(27,31),(52,31)],b,2)
        elif name=='repair':
            for j in range(3):
                for i in range(2 if j!=1 else 3):
                    x=18+16*i+(8 if j!=1 else 0);y=27+j*9
                    p.polygon([(x,y),(x+14,y),(x+13,y+7),(x-1,y+7)],t if (i+j)%3 else g)
        else:
            tor(40,40,30,1,"#b69969",1.4);tor(40,40,26,1,"#608f88",1)
            p.polygon([(33,56),(36,34),(44,34),(47,56)],t);path([(29,57),(51,57)],g,2)
            p.polygon([(32,32),(40,21),(48,32)],g);p.polygon([(36,33),(44,33),(44,40),(36,40)],g)
            path([(18,39),(30,36)],g,1.2);path([(50,36),(62,39)],g,1.2)
        p.finish().save(OUT/(name+".png"),optimize=True)


if __name__ == "__main__":
    cover()
    dial()
    sprites()
    icons()
