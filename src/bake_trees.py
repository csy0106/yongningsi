"""Bake directional crown impostors from deterministic branched tree volumes."""
from pathlib import Path
import math
import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
CELL = 320
rng = np.random.default_rng(516)

def grow(kind):
    branches, leaves = [], []
    def branch(a, b, r):
        branches.append((a.copy(), b.copy(), r))
    def cloud(center, radii, number):
        for _ in range(number):
            v = rng.normal(size=3)
            v /= max(np.linalg.norm(v), .001)
            v *= rng.uniform(.28, 1.0)**.56
            point = center + v*radii
            light = np.clip(.62+np.dot(v, [-.25,.38,.17])+.22*point[1]+rng.normal(0,.12),.38,1.30)
            rgb = np.array(([99,110,64],[109,119,65],[69,91,66])[kind])*light
            leaves.append((point, rng.uniform(.0035,.009), rgb))
    def split(a, direction, length, depth):
        b=a+direction*length
        branch(a,b,.0027*(1.77**depth))
        if depth==0:
            cloud(b,np.array([.050,.048,.056]),44)
            return
        for idx in range(3):
            t=.51+idx*.23
            d=direction+.71*rng.normal(size=3)
            d[1]=abs(d[1])*.76+.13
            d/=np.linalg.norm(d)
            split(a+(b-a)*t,d,length*rng.uniform(.46,.77),depth-1)
    trunk=np.zeros(3)
    for k in range(12):
        f=(k+1)/12
        b=np.array([.016*math.sin(4*f), f*(.99 if kind==2 else .91), .022*math.sin(3*f)])
        branch(trunk,b,.019*(1-f*.94))
        if k>1:
            angle=k*2.399+rng.normal(0,.19)
            if kind==2:
                for j in range(5):
                    a=angle+j*1.257
                    d=np.array([math.cos(a),.23,math.sin(a)])
                    length=(1-f)**.72*.236+.012
                    tip=trunk+d*length
                    branch(trunk,tip,.006*(1-f)+.003)
                    for v in np.linspace(.24,1,6):
                        cloud(trunk+(tip-trunk)*v,np.array([.052,.063,.055])*(1.4-.62*f),78)
            else:
                d=np.array([math.cos(angle),.50 if kind==0 else 1.27,math.sin(angle)])
                d/=np.linalg.norm(d)
                length=(.13+.14*math.sin(f*math.pi))*(1-.65*f)
                split(trunk,d,length,3)
        trunk=b
    return branches,leaves

def bake(kind):
    branches,leaves=grow(kind)
    atlas=Image.new('RGBA',(CELL*4,CELL*4))
    for row,el in enumerate([0,25,55,90]):
        for col in range(4):
            a=col*math.pi/2
            e=math.radians(el)
            right=np.array([math.cos(a),0,-math.sin(a)])
            front=np.array([math.sin(a)*math.cos(e),math.sin(e),math.cos(a)*math.cos(e)])
            vertical=np.cross(front,right)
            def proj(p):
                q=p-[0,.5,0]
                return (int(CELL*(.5+np.dot(q,right)/1.24)),int(CELL*(.5-np.dot(q,vertical)/1.24)))
            img=np.zeros((CELL,CELL,4),np.uint8)
            queue=[(np.dot((a+b)/2,front),0,(a,b,r)) for a,b,r in branches]
            queue.extend((np.dot(p,front),1,(p,r,c)) for p,r,c in leaves)
            queue.sort(key=lambda entry:entry[0])
            for _,mode,item in queue:
                if mode:
                    p,r,c=item
                    rad=max(1,round(r*CELL/1.24))
                    cv2.ellipse(img,proj(p),(rad,max(1,rad-1)),20,0,360,(*c.astype(int).tolist(),255),-1)
                else:
                    p,q,r=item
                    cv2.line(img,proj(p),proj(q),(76,64,47,255),max(1,round(2*r*CELL/1.24)))
            # Expand RGB of transparent edge pixels for mipmapping.
            edge=img[:,:,3]==0
            for ch in range(3):
                x=img[:,:,ch];x[edge]=cv2.dilate(x,np.ones((3,3),np.uint8))[edge]
            atlas.paste(Image.fromarray(img),(col*CELL,row*CELL))
    atlas.save(ROOT/'assets'/f'tree-{kind}.webp',quality=91,method=4)

if __name__=='__main__':
    for species in range(3):
        bake(species)
