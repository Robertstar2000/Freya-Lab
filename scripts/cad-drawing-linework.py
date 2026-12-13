"""Vector crease/silhouette lines, depth-classified against the source STL triangles."""
import numpy as np
from pathlib import Path
from collections import defaultdict
import struct

AXES=(
 np.array([[-1,0,0],[0,0,-1],[0,1,0]]).T,
 np.array([[0,1,0],[0,0,-1],[1,0,0]]).T,
 np.array([[1,0,0],[0,-1,0],[0,0,1]]).T,
)
def read(path):
 raw=Path(path).read_bytes()
 n=struct.unpack_from('<I',raw,80)[0]
 t=np.frombuffer(raw,dtype=np.dtype([('normal','<f4',(3,)),('v','<f4',(3,3)),('attr','<u2')]),offset=84,count=n)
 if n==0 or len(raw)!=84+50*n: raise ValueError('Invalid binary mesh')
 return t['v'].astype(float)

def lines(path):
 tri=read(path)
 positions, faces = np.unique(tri.reshape(-1,3),axis=0,return_inverse=True)
 faces=faces.reshape(-1,3)
 actual=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
 actual/=np.maximum(1e-12,np.linalg.norm(actual,axis=1)[:,None])
 incidence=defaultdict(list)
 for i,face in enumerate(faces):
  for a,b in zip(face,np.roll(face,-1)):
   if a!=b: incidence[tuple(sorted((a,b)))].append(i)
 allviews=[]
 for axes in AXES:
  verts=positions@axes
  low=verts[:,:2].min(axis=0); high=verts[:,:2].max(axis=0)
  scale=360/max(np.max(high-low),1e-5); margin=3
  px=verts.copy();px[:,:2]=(verts[:,:2]-low)*scale+margin
  w,h=np.ceil((high-low)*scale+margin*2+1).astype(int)
  z=np.full((h,w),-np.inf)
  for a,b,c in px[faces]:
   den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
   if abs(den)<1e-8:continue
   x0,y0=np.ceil(np.minimum(np.minimum(a[:2],b[:2]),c[:2])).astype(int)
   x1,y1=np.floor(np.maximum(np.maximum(a[:2],b[:2]),c[:2])).astype(int)
   if x1<x0 or y1<y0:continue
   X=np.arange(x0,x1+1)[None,:]-c[0];Y=np.arange(y0,y1+1)[:,None]-c[1]
   u=((b[1]-c[1])*X+(c[0]-b[0])*Y)/den
   v=((c[1]-a[1])*X+(a[0]-c[0])*Y)/den
   s=1-u-v
   value=u*a[2]+v*b[2]+s*c[2]
   zp=z[y0:y1+1,x0:x1+1]
   np.maximum(zp,np.where((u>=-1e-7)&(v>=-1e-7)&(s>=-1e-7),value,-np.inf),out=zp)
  facing=actual@axes[:,2]
  visible={};hidden={}
  for (i,j),around in incidence.items():
   if len(around)==2:
    a,b=around
    if np.dot(actual[a],actual[b])>.968 and not ((facing[a]>0)!=(facing[b]>0) and min(abs(facing[a]),abs(facing[b]))>.004):
     continue
   first,last=px[i],px[j]
   ll=np.linalg.norm(first[:2]-last[:2])
   if ll<.85:continue
   num=max(2,int(ll*1.25)+1)
   t=np.linspace(0,1,num); pts=first+t[:,None]*(last-first)
   ij=np.rint(pts[:,:2]).astype(int)
   near=pts[:,2]>=z[ij[:,1],ij[:,0]]-1.35/scale
   idx=np.r_[0,np.flatnonzero(near[1:]!=near[:-1])+1,num]
   for a,b in zip(idx[:-1],idx[1:]):
    lo=max(0,a-.5);hi=min(num-1,b-.5)
    if ll*(hi-lo)/(num-1)<(1.0 if near[a] else 2.4):continue
    d=(last[:2]-first[:2])/(num-1)
    s=first[:2]+d*lo;e=first[:2]+d*hi
    key=tuple(sorted((tuple((s*1.4).round().astype(int)),tuple((e*1.4).round().astype(int)))))
    dst=visible if near[a] else hidden
    if key not in dst:
     dst[key]=((s-margin)/scale+low,(e-margin)/scale+low)
  allviews.append((list(visible.values()),[p for k,p in hidden.items() if k not in visible]))
 return allviews
