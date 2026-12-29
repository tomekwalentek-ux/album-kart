# Dodaje prawdziwe zdjęcie produktu na półki i do okna z cenami.
#   python3 narzedzia/zdjecia/dodaj.py zdjecie.jpg me06.box --zrodlo wlasne
# Klucz: zestaw i rodzaj (me06.booster, me06.box, me06.etb, me06.bundle, me06.blister3) albo akcesorium (koszulki, toploadery, strony, albumy, pudelka, magnes).
# Źródło: "wlasne" albo nazwa z narzedzia/oferty/zgody.json. Bez prawa do zdjęcia program go nie doda.
# Zdjęcie traci dane z telefonu (miejsce, data), wycina się jednolite tło, a wynik ma najwyżej 480 px.
import argparse,hashlib,io,json,os,sys
import cv2,numpy as np
from PIL import Image,ImageOps
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))+'/'
def wytnij(im):
    a=np.array(im.convert('RGB'));h,w=a.shape[:2];lab=cv2.cvtColor(cv2.GaussianBlur(a,(0,0),max(1,w/900)),cv2.COLOR_RGB2LAB).astype(np.float32)
    b=max(4,min(h,w)//40);brzeg=np.concatenate([lab[:b].reshape(-1,3),lab[-b:].reshape(-1,3),lab[:,:b].reshape(-1,3),lab[:,-b:].reshape(-1,3)])
    # tło: jednolite i jasne albo ciemne, z łagodnym cieniem; dopasowuję płaszczyznę jasności do brzegów
    ys,xs=np.mgrid[0:h,0:w].astype(np.float32);ys/=h;xs/=w;M=np.zeros((h,w),bool);M[:b]=M[-b:]=True;M[:,:b]=M[:,-b:]=True
    med=np.median(brzeg,0);ok=M&(np.abs(lab-med).max(2)<45);A=np.stack([xs[ok],ys[ok],np.ones(ok.sum())],1);tlo=np.stack([(np.stack([xs.ravel(),ys.ravel(),np.ones(h*w)],1)@np.linalg.lstsq(A,lab[...,i][ok],rcond=None)[0]).reshape(h,w) for i in range(3)],2)
    d=np.abs(lab-tlo);kolor=np.maximum(d[...,1],d[...,2])*2.2;jas=d[...,0];podobne=(np.maximum(kolor,jas*.75)<17).astype(np.uint8)
    # cień: ta sama barwa co tło, tylko ciemniej, bez ostrych krawędzi w środku
    J=cv2.GaussianBlur(lab[...,0],(0,0),2);gr=np.hypot(cv2.Sobel(J,cv2.CV_32F,1,0,ksize=3),cv2.Sobel(J,cv2.CV_32F,0,1,ksize=3))/8
    podobne|=((np.maximum(d[...,1],d[...,2])<9)&(lab[...,0]>tlo[...,0]*.32)&(lab[...,0]<tlo[...,0]+8)&(gr<3.2)).astype(np.uint8)
    n,L=cv2.connectedComponents(podobne);tl=set(np.unique(np.concatenate([L[0],L[-1],L[:,0],L[:,-1]])))-{0};maska=(~np.isin(L,list(tl))).astype(np.uint8)
    maska=cv2.morphologyEx(maska,cv2.MORPH_OPEN,np.ones((5,5),np.uint8))
    # dokładniejsza krawędź
    if .02<maska.mean()<.95:
        s=min(1,700/max(h,w));m=cv2.resize(maska,None,fx=s,fy=s,interpolation=cv2.INTER_NEAREST);g=np.where(cv2.erode(m,np.ones((9,9),np.uint8))>0,cv2.GC_FGD,np.where(cv2.dilate(m,np.ones((9,9),np.uint8))>0,cv2.GC_PR_FGD,cv2.GC_BGD)).astype(np.uint8);g[(m==0)&(g==cv2.GC_PR_FGD)]=cv2.GC_PR_BGD
        cv2.grabCut(cv2.resize(cv2.cvtColor(a,cv2.COLOR_RGB2BGR),(m.shape[1],m.shape[0])),g,None,np.zeros((1,65)),np.zeros((1,65)),3,cv2.GC_INIT_WITH_MASK);maska=cv2.resize(((g==1)|(g==3)).astype(np.uint8),(w,h),interpolation=cv2.INTER_LINEAR)
    n,L,S,_=cv2.connectedComponentsWithStats(maska)
    if n<2:return None
    maska=(L==1+int(np.argmax(S[1:,4]))).astype(np.uint8);K,_=cv2.findContours(maska,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE);cv2.drawContours(maska,K,-1,1,-1)
    udzial=float(maska.mean())
    if not .03<udzial<.93:return None
    al=cv2.GaussianBlur((cv2.erode(maska,np.ones((3,3),np.uint8))*255).astype(np.uint8),(0,0),max(.8,w/1400));z=Image.fromarray(np.dstack([a,al]),'RGBA');return z.crop(z.getbbox())
if __name__=='__main__':
    P=argparse.ArgumentParser();P.add_argument('plik');P.add_argument('klucz');P.add_argument('--zrodlo',required=True);P.add_argument('--z-tlem',action='store_true',help='nie wycinaj tła, pokaż na białej karcie');A=P.parse_args()
    SL={z['id'] for z in json.load(open(R+'slowniki.json',encoding='utf8'))['zestawy']};AK={'koszulki','toploadery','strony','albumy','pudelka','magnes'};z,_,t=A.klucz.rpartition('.')
    if A.klucz not in AK and not(z in SL and t in{'booster','box','pol','etb','etbpc','bundle','bnb','blister','blister3'}):sys.exit('Nie znam produktu: '+A.klucz)
    ZG=[x['nazwa'] for x in json.load(open(R+'narzedzia/oferty/zgody.json',encoding='utf8'))]
    if A.zrodlo!='wlasne' and A.zrodlo not in ZG:sys.exit(f'Brak zgody od „{A.zrodlo}”. Najpierw wpisz ją w narzedzia/oferty/zgody.json.')
    im=ImageOps.exif_transpose(Image.open(A.plik));im.thumbnail((2000,2000));w=None if A.z_tlem else wytnij(im);biale=w is None
    if biale and not A.z_tlem:sys.exit('Nie udało się wyciąć tła. Zrób zdjęcie na gładkim tle, z odstępem od brzegów, albo dodaj --z-tlem.')
    w=im.convert('RGB') if biale else w;w.thumbnail((480,480),Image.LANCZOS);b=io.BytesIO();w.save(b,'WEBP',quality=84,method=6)
    os.makedirs(R+'zdjecia',exist_ok=True);n=f"zdjecia/{A.klucz.replace('.','-')}-{hashlib.sha256(b.getvalue()).hexdigest()[:6]}.webp";Z=json.load(open(R+'zdjecia.json',encoding='utf8'))
    if A.klucz in Z and Z[A.klucz]['p']!=n and os.path.exists(R+Z[A.klucz]['p']):os.remove(R+Z[A.klucz]['p'])
    open(R+n,'wb').write(b.getvalue());Z[A.klucz]={'p':n,'z':A.zrodlo,**({'b':1} if biale else {})};open(R+'zdjecia.json','w',encoding='utf8').write(json.dumps(dict(sorted(Z.items())),ensure_ascii=False,indent=1)+'\n')
    print(n,w.size,len(b.getvalue())//1024,'KB. Teraz uruchom narzedzia/wydaj.py')
