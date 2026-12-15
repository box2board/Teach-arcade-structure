"""Render the worked examples in the cover registry. Run from repository root."""
from pathlib import Path
import io
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np
from PIL import Image

output = Path('public/multiplayer/covers')
themes = [
    ('#0b3545','#65ecd1','#ffcc58'), ('#39275f','#ffa987','#bceeff'),
    ('#134537','#ffe26f','#86ebda'), ('#762d3d','#ffdb8d','#ffada9'),
    ('#1b3270','#85dcff','#ffcb74'), ('#472146','#ffb4dd','#a4eae7'),
]

def draw(name, first, second='', style='pair'):
    bg, a, b = themes[sum(name.encode()) % len(themes)]
    fig = plt.figure(figsize=(8,4.5), dpi=160, facecolor=bg)
    ax = fig.add_axes([0,0,1,1], xlim=(0,16), ylim=(0,9))
    ax.axis('off')
    def label(x,y,s,size=42,color='white',font='DejaVu Sans'):
        t=ax.text(x,y,s,ha='center',va='center',fontsize=size,color=color,
                  fontfamily=font,weight='bold')
        box=t.get_window_extent(fig.canvas.get_renderer())
        if box.width>1150:
            t.set_fontsize(size*1150/box.width)
    if style=='pair':
        label(8,6.15,first,48)
        label(8,2.8,second,43,a)
    elif style=='tiles':
        for i,word in enumerate(first.split()):
            x=8+(i-(len(first.split())-1)/2)*4.65
            ax.add_patch(matplotlib.patches.FancyBboxPatch((x-1.92,3.25),3.84,4.3,
                boxstyle='round,pad=0.12,rounding_size=0.35',facecolor=[a,'white',b][i],lw=0))
            label(x,5.4,word,40 if len(word)<4 else 29,bg,'DejaVu Serif')
        label(8,1.65,second,28)
    elif style=='words':
        label(8,6.2,first,46,a,'DejaVu Serif')
        label(8,2.75,second,40,'white','DejaVu Serif')
        ax.plot([6,10],[4.45]*2,color=b,lw=3)
    elif style=='plot':
        ax.set(xlim=(-4.8,4.8),ylim=(-2.7,2.7))
        for k in range(-4,5):
            for line in [ax.axhline,ax.axvline]:
                line(k,color='white',alpha=.55 if k==0 else .11,lw=2 if k==0 else 1)
        x=np.linspace(-5,5,1001)
        for fn,c in zip(first,[a,b]):
            y=fn(x)
            y[abs(y)>3]=np.nan
            ax.plot(x,y,color=c,lw=5,solid_capstyle='round')
        if second:
            ax.scatter(*second,s=155,c=b,edgecolors=bg,lw=2,zorder=5)
    elif style=='layers':
        for radius,color in [(3.95,'#63c5ff'),(3.75,'#ed6954'),(2.35,'#ffa349'),(.94,'#fff499')]:
            ax.add_patch(plt.Circle((8,4.5),radius,color=color))
    elif style=='globe':
        ax.add_patch(plt.Circle((8,4.5),3.9,color='#146483'))
        for n in range(-3,4):
            w=np.sqrt(3.9**2-n*n)
            ax.plot([8-w,8+w],[4.5+n]*2,color=a if n else b,lw=2 if n else 4)
            ax.add_patch(matplotlib.patches.Ellipse((8,4.5),abs(n)*2.6,7.8,fill=False,color=a if n else b,lw=2))
    elif style=='bars':
        x=np.arange(len(first))
        ax.bar(x,first,color=[a if i%2 else b for i in x],width=.69)
        ax.set(xlim=(-1,len(x)),ylim=(-1,max(first)+1))
        ax.axhline(0,color='white',lw=3)
    elif style=='pie':
        ax.pie(first,colors=[a,b,'white','#dd7596'],wedgeprops=dict(width=.48,edgecolor=bg,linewidth=4))
        label(0,0,second,28)
    elif style=='table':
        for i,row in enumerate(first):
            for j,v in enumerate(row):
                x,y=3+5*j,7.25-2.75*i
                ax.add_patch(plt.Rectangle((x-2.37,y-1.25),4.74,2.5,color=a if not i or not j else 'white'))
                label(x,y,v,27,bg)
    buf=io.BytesIO()
    fig.savefig(buf,format='png')
    plt.close(fig)
    image=Image.open(buf).convert('RGB').resize((640,360),Image.Resampling.LANCZOS)
    image.save(output / ('example-'+name+'.webp'),quality=84,method=6)

if __name__=='__main__':
    for record in [
        ('powers', '3² + 4 × 2', '9 + 8 = 17'),
        ('polynomials', '$x(x+3)$', '$x^2+3x$'),
        ('notation', '42,000', '$4.2 × 10^4$'),
        ('roots', '$\\sqrt{2}$', '$1.41421\\ldots$'),
        ('exponents', '$x^2 × x^3$', '$x^5$'),
        ('complex', '$3 + 2i$', '$i^2=-1$'),
        ('radicals', '$\\sqrt{72}$', '$6\\sqrt{2}$'),
        ('quadratic', '$x^2-9=0$', '$x=\\pm3$'),
        ('growth',[lambda x:2.**x],'','plot'),
        ('translation',[lambda x:.5*x*x-2,lambda x:.5*(x-2)**2-1],'','plot'),
        ('logs',[lambda x:np.log2(np.where(x>0,x,np.nan))],'','plot'),
        ('logrule', '$2^5=32$', '$\\log_2 32=5$'),
        ('zeros',[lambda x:.3*x*(x-2)*(x+2)],([-2,0,2],[0,0,0]),'plot'),
        ('median', '2   4   5   7   9', 'Median = 5'),
        ('sample', '200 students', 'Sample of 20'),
        ('twoway',[['','Bus','Walk'],['Gr. 6','24','18'],['Gr. 7','16','22']],'','table'),
        ('expectation', '$E(X)$', '$\\sum x_i p_i$'),
        ('zscore', '$z=\\frac{x-\\mu}{\\sigma}$', '$z=+1.5$'),
        ('subtraction', '9 − 4', '● ● ● ● ●'),
        ('addition', '36 + 28', '30 + 20 + 14'),
        ('difference', '72 − 35', '42 − 5 = 37'),
        ('factors', '2 × 3 × 5', '30'),
        ('times', '6 × 7', '42'),
        ('division', '48 ÷ 6', '8'),
        ('product', '14 × 12', '140 + 28'),
        ('sequence', '4   7   10   13', '+3   +3   +3'),
        ('series', '$1+2+4+8$', '$2^4-1$'),
        ('hundreds', '4 2 8', '400 + 20 + 8', 'tiles'),
        ('rational', '$\\frac{x^2-1}{x-1}$', '$x+1,\\ x\\neq1$'),
        ('decimal', '$3/4$', '0.75'),
        ('displays',[2,3,6,8,5,3,1],'','bars'),
        ('units', '1 kilometer', '1,000 meters'),
        ('graphs',[2,6,4,8,3],'','bars'),
        ('conversion', '1 gallon', '4 quarts'),
        ('triangle', '60° + 70° + 50°', '180°'),
        ('patterns', '▲  ●  ▲  ●', '▲  ●  ▲  ?'),
        ('steps', '3 bags × 8', '24 − 5 = 19'),
        ('real', '$\\mathbb{N} \\subset \\mathbb{Z} \\subset \\mathbb{Q}$', '$\\mathbb{Q} \\subset \\mathbb{R}$'),
        ('compare', '34 < 43', '56 > 52'),
        ('rates', '150 miles ÷ 3 h', '50 mph'),
        ('variation',[lambda x:.6*x,lambda x:np.divide(2,x,out=np.full_like(x,np.nan),where=x!=0)],'','plot'),
        ('distribute', '$4(x-2)$', '$4x-8$'),
        ('rootrule', '$\\sqrt{x+5}=3$', '$x=4$'),
        ('formulas', '$A=bh$', '$h=A/b$'),
        ('order', '2 + 3 × 4', '2 + 12 = 14'),
        ('systems',[lambda x:.6*x,lambda x:-.85*x],([0],[0]),'plot'),
        ('domain', '$f(x)=\\sqrt{x}$', '$x\\geq0$'),
        ('absolute',[lambda x:abs(x)-2],'','plot'),
        ('parabola',[lambda x:.55*x*x-1.8],'','plot'),
        ('inverse',[lambda x:.18*x**3,lambda x:np.cbrt(x/.18)],'','plot'),
        ('reciprocal',[lambda x:np.divide(3,x,out=np.full_like(x,np.nan),where=x!=0)],'','plot'),
        ('regression',[lambda x:.47*x],([-4,-3,-2,-1,0,1,2,3,4],[-2.2,-1,-1.4,.1,-.2,.8,.6,1.7,1.5]),'plot'),
        ('residuals',[],([-4,-3,-2,-1,0,1,2,3,4],[1.2,-1,.7,1.4,-.2,-1.6,.6,-1.7,.6]),'plot'),
        ('surface', '$2(lw+lh+wh)$', 'Surface area'),
        ('volume', '$V=lwh$', '$4 × 3 × 2=24$'),
        ('congruent', '$\\triangle ABC \\cong \\triangle DEF$', 'Side • Angle • Side'),
        ('scale', '1 cm  →  5 km', '3 cm  →  15 km'),
        ('reflection',[lambda x:.6*(x+2)**2-1,lambda x:.6*(x-2)**2-1],'','plot'),
        ('chance',[1,3],'25%','pie'),
        ('coin-pairs', 'HH HT', 'TH TT'),
        ('independent', '$P(A \\cap B)$', '$P(A)P(B)$'),
        ('permutation', '$5!$', '$5 × 4 × 3 × 2 × 1$'),
        ('trials', '49 heads', '100 flips'),
        ('experiment', 'Control group', 'Test group'),
        ('grammar', 'noun verb', 'Birds sing.', 'tiles'),
        ('structure', 'The sun', 'rises.', 'words'),
        ('capitals', 'Where is Sam?', 'Here he is!', 'words'),
        ('marks', '. ? !', 'Punctuation', 'tiles'),
        ('design',[1,1,1,1],'','pie'),
        ('sounds', 'B b', 'bus • ball • bat', 'words'),
        ('vowels', 'cap → cape', 'kit → kite', 'words'),
        ('letters', 'Aa Bb Cc', 'Letter pairs', 'tiles'),
        ('sight', 'the and is', 'Sight words', 'tiles'),
        ('sight-two', 'here', 'come • see', 'words'),
        ('genres', 'Mystery', 'Poetry • Drama', 'words'),
        ('meaning', 'river bank', 'savings bank', 'words'),
        ('context', 'a bright light', 'a bright idea', 'words'),
        ('synonyms', 'big = large', 'hot ≠ cold', 'words'),
        ('antonyms', 'fast • quick', 'fast ↔ slow', 'words'),
        ('clues', 'arid', 'dry as dust', 'words'),
        ('budget',[5,3,2],'$100','pie'),
        ('insurance', 'Premium', 'Deductible', 'words'),
        ('finance',[['','In','Out'],['Pay','50','—'],['Food','—','12']],'','table'),
        ('gas', '$PV=nRT$', 'Ideal gas law'),
        ('heat', '$q=mc\\Delta T$', 'Heat transfer'),
        ('phases', 'solid → liquid', 'liquid → gas'),
        ('naming', '$NaCl$', 'Sodium chloride'),
        ('compound', '$2H_2 + O_2$', '→ $2H_2O$'),
        ('uncertainty', '$12.5 \\pm 0.1$', 'centimeters'),
        ('si', 'm kg s', 'SI base units', 'tiles'),
        ('seismic',[lambda x:2*np.exp(-.45*x*x)*np.sin(17*x)],'','plot'),
        ('interior', '', '', 'layers'),
        ('coordinates', '', '', 'globe'),
        ('federalism', 'National', 'State', 'words'),
        ('branches', 'Congress', 'President • Courts', 'words'),
        ('electoral', '270', 'of 538 votes'),
        ('taxes', '50 × 6%', '$3 sales tax'),
        ('impulse',[lambda x:-1+3.1*np.exp(-3*(x+.5)**2)-.65*np.exp(-2*(x-1)**2)],'','plot'),
        ('senses', 'see • hear', 'smell • taste • touch', 'words'),
        ('evidence', 'Claim', 'Evidence • Reasoning', 'words'),
    ]:
        draw(*record)
