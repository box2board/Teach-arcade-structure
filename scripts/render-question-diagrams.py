"""Render math and science diagrams to WebP with Matplotlib and Pillow."""
import matplotlib as mpl
mpl.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Polygon,Rectangle,Circle,Arc
from PIL import Image
import numpy as np
from pathlib import Path
import io
root=Path('public/multiplayer/covers')
navy='#112d43'
gold='#ffd261'
mint='#58e1ca'
rose='#ff8974'
white='#f8f8ef'
def line(x,y,c=white,lw=4):ax.plot(x,y,color=c,lw=lw,solid_capstyle='round',zorder=-1 if lw<1 else 2)
def label(x,y,t,size=34,c=white):ax.text(x,y,t,fontsize=size,ha='center',va='center',color=c)
def dot(x,y,r,c):ax.add_patch(Circle((x,y),r,color=c))
def box(x,y,w,h,c):ax.add_patch(Rectangle((x,y),w,h,color=c))
def axes():
 line([1,15],[4.5,4.5],white,1.5)
 line([8,8],[.5,8.5],white,1.5)
def draw(i):
 if i in [104,106,120,123,130,131]:
  eq={104:('x^2+5x+6','(x+2)(x+3)'),106:('x^2=49',r'x=\pm7'),120:(r'3\times \$4',r'=\ \$12'),123:('2x+4=10','x=3'),130:('3(x+2)','3x+6'),131:('2x>6','x>3')}[i]
  label(8,6.1,'$'+eq[0]+'$',40);label(8,2.8,'$'+eq[1]+'$',40,gold)
 elif i in [105,107,124]:
  if i==107:
   ax.add_patch(Circle((8,4.5),3,fill=False,lw=4,color=mint))
   line([5,11,8,5],[4.5,4.5,7.5,4.5],gold)
  else:
   line([4,12,4,4],[1.5,1.5,7.5,1.5],mint)
   line([4,4.7,4.7],[2.2,2.2,1.5],gold,2)
   if i==124:
    for x,y,v in [(3.2,4.5,3),(8,.8,4),(8.6,5.2,5)]:label(x,y,str(v),26)
   else:ax.add_patch(Arc((12,1.5),4,4,theta1=143.13,theta2=180,color=gold,lw=4))
 elif i in [108,109,132,133]:
  axes();x=np.linspace(-6,6,180)
  if i==108:line(x+8,2+.25*x*x,gold)
  if i==109:
   line(x+8,4+.02*x**3,mint);line([6,14],[2.92,7.24],gold);dot(11,4.54,.2,rose)
  if i==132:
   line([4,12,12],[2.5,2.5,6.5],mint);line([2,14],[1.5,7.5],gold)
   for u,v in [(4,2.5),(12,6.5)]:dot(u,v,.23,rose)
  if i==133:line(x+8,5+x*.4,mint);line(x+8,4-x*.6,gold)
 elif i==110:
  x=np.linspace(1,15,150);y=1.6+6*np.exp(-.5*((x-8)/2)**2)
  ax.fill_between(x,1.6,y,where=abs(x-8)<2,color='#317985');line(x,y,gold);line([1,15],[1.6,1.6]);line([8,8],[1.6,7.6],mint,2)
 elif i in [111,112,121,128]:
  if i==111:
   for n in range(7):dot(2+n*1.25+(2 if n>=3 else 0),4.5,.52,gold if n<3 else mint)
   label(6.1,4.5,'+',30)
  if i==112:
   for n in range(24):dot(3+2*(n%6),1.8+1.8*(n//6),.6,[gold,mint,rose,white][n//6])
  if i==121:
   for n in range(10):dot(3.6+2.2*(n%5),3.4+2.2*(n//5),.82,mint if n<7 else '#38576a')
  if i==128:
   for n in range(3):
    for m in range(5):dot(2.4+n*4.6+m%3*1.1,3.7+(m//3)*1.6,.46,mint if m<3 else gold)
 elif i==113:
  for j,k in enumerate([2,5,3]):
   for t in range(k):box(3+j*3.8,2+t,2.4,.8,[mint,gold,rose][j])
   label(4.2+j*3.8,1.2,str(k),23)
 elif i in [114,122]:
  for j,n in enumerate([4,8] if i==122 else [4]):
   ax.pie([1]*n,colors=[gold]*(n//2 if i==122 else 3)+['#47667e']*(n//2 if i==122 else 1),center=((4.5+7*j) if i==122 else 8,4.5),radius=2.9,wedgeprops=dict(linewidth=3,edgecolor=navy))
 elif i in [115,129]:
  for j in range(100):box(2.5+.62*(j%10),7.1-.62*(j//10),.51,.51,mint if j<65 else '#456176')
  label(11.7,4.5,'0.65' if i==115 else '65%',38,gold)
 elif i==116:
  for j,h in enumerate([3,5,4,6,2,5]):box(2.5+j*1.9,1.5,1.4,h,[mint,gold,rose][j%3])
  line([2,14],[1.5,1.5])
 elif i==119:
  dot(3.5,4.5,1.8,gold);box(6.2,2.7,3.6,3.6,mint);ax.add_patch(Polygon([(10.7,2.7),(14.9,2.7),(12.8,6.4)],color=rose))
 elif i in [125,126]:
  for j in range(4):
   for k in range(4):
    if j+k!=6:box(4.5+j*1.8,1+k*1.8,1.5,1.5,[gold,mint,rose][(j+k)%3])
  label(10.65,7.15,'?',28)
 elif i==127:
  line([1,15],[4.5,4.5])
  for j in range(-3,4):
   x=8+j*2;line([x,x],[4.1,4.9],gold,3);label(x,3.25,str(j),22)
  dot(4,4.5,.31,mint)
 elif i==134:
  for j in range(6):
   for k in range(4):box(3.2+j*1.6,1.3+k*1.6,1.48,1.48,mint if k%2 else gold)
 elif i==135:
  line([8,8],[.8,8.2],white,2)
  for j,c in [(-1,gold),(1,mint)]:ax.add_patch(Polygon([(8+j*1,2),(8+j*5,2),(8+j*2,7)],color=c))
 elif i==136:
  for x,c in [(2.4,mint),(8.6,gold)]:
   box(x,2,5,5,c)
   for a,b in [(1,1),(4,4),(1,4),(4,1)]+([(2.5,2.5)] if c==gold else []):dot(x+a,2+b,.39,navy)
 elif i==158:
  for r in [1.8,3.25]:ax.add_patch(Circle((8,4.5),r,fill=False,lw=2,color=white))
  for j in range(6):
   a=j*np.pi/3
   dot(8+np.cos(a)*.58,4.5+np.sin(a)*.58,.35,gold if j%2 else rose)
  for j in [0,np.pi]:dot(8+1.8*np.cos(j),4.5,.27,mint)
  dot(8,7.75,.27,mint)
 elif i==159:
  for j,t in enumerate(['Li','Be','B','C','N','O']):
   x=1.1+j*2.35;box(x,3,2.1,3,[gold,rose,mint,mint,mint,mint][j]);label(x+1,4.2,t,22,navy);label(x+.38,5.53,str(j+3),12,navy)
 elif i in (161,162,167,192,198,206):
  eq={161:r'2H_2+O_2\ \rightarrow\ 2H_2O',162:r'n=\frac{m}{M}',167:r'{}^{14}_{6}C',192:'F=ma',198:r'W=Fd\cos\theta',206:'E=mc^2'}[i]
  label(8,4.5,'$'+eq+'$',32 if i==161 else 51,gold)
 elif i==164:
  for j in range(15):
   box(1.25+j*.9,3.5,.82,2,mpl.colormaps['turbo_r'](j/14));label(1.65+j*.9,2.85,str(j),11)
  label(8,6.65,'pH',30)
 elif i==166:
  line([2,2,14],[7.6,1.5,1.5]);x=np.linspace(0,11,120);line(x+2,2+5*np.exp(-x*.4),gold);line(x+2,2+5*(1-np.exp(-x*.4)),mint)
 elif i==196:
  x=np.linspace(-6,6,9);line([1,15],[1.4,1.4])
  for t in x:dot(t+8,1.8+5*(1-(t/6)**2),.3,gold)
 elif i==199:
  for k in range(5):
   x=5.4+k*1.3 if k else 2.3;y=2.3 if k else 3.3
   line([5.4+k*1.3,x],[7.6,y],white,1.6);dot(x,y,.65,mint if k else gold)
  line([4,12],[7.6,7.6])
 elif i==201:
  x=np.linspace(1,15,300);line([1,15],[4.5,4.5],white,1.5);line(x,4.5+2.6*np.sin((x-1)*np.pi/3.5),mint)
 elif i==203:
  line([6,3,3,7.6],[7,7,2,2]);line([10,13,13,8.4],[7,7,2,2]);line([7.6,7.6],[1,3],gold);line([8.4,8.4],[1.5,2.5],gold)
  line([6,6.5,7.25,8,8.75,9.5,10],[7,7.7,6.3,7.7,6.3,7.7,7],mint)
 elif i in [147,148]:
  if i==147:
   for j,t in enumerate('AGCTAG'):
    x=2+j*2;label(x,6,t,28,gold);line([x,x],[4,5],white,2);label(x,3,'TCGATC'[j],28,mint)
  else:
   for j in range(2):
    for k in range(2):
     box(6+2.7*j,3.7-2.7*k,2.5,2.5,mint);label(7.25+2.7*j,4.95-2.7*k,['AA','Aa','Aa','aa'][2*j+k],20,navy)
    label(7.25+2.7*j,7.3,'Aa'[j],21);label(4.8,4.95-2.7*j,'Aa'[j],21)
 else:raise ValueError(i)
for i in [*range(104,137),147,148,158,159,161,162,164,166,167,192,196,198,199,201,203,206]:
 if i in [117,118,126]:continue
 fig=plt.figure(figsize=(6.4,3.6),dpi=160,facecolor=navy)
 ax=fig.add_axes([0,0,1,1]);ax.axis('off')
 for n in range(17):
  line([n,n],[0,9],'#214158',.6);line([0,16],[n,n],'#214158',.6)
 draw(i);ax.set(xlim=(0,16),ylim=(0,9),aspect='equal')
 buf=io.BytesIO();fig.savefig(buf,format='png');plt.close(fig)
 Image.open(buf).convert('RGB').resize((640,360),Image.Resampling.LANCZOS).save(root/('math-%d.webp'%i if i<137 else 'science-%d.webp'%i),quality=85)
