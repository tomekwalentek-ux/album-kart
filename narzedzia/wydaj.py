# Wpisuje do sw.js listy plików i numery wersji policzone z ich zawartości.
# Uruchom po każdej zmianie plików strony: python3 narzedzia/wydaj.py
import hashlib,json,os,re
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'
PL=['./','styl.css','app.js','magazyn.js','ceny.js','skaner.js','sklepy.js','katalog.js','oferty.js','partnerzy.js','partnerzy.json','karty.json','slowniki.json','manifest.webmanifest','ikony/ikona-192.png']+['skaner/'+f for f in('pracownik.js','decyzja.js','odcisk.wasm','odciski.bin','znaki.json')]+sorted('czcionki/'+f for f in os.listdir(R+'czcionki') if f.endswith('.woff2'))
DU=['skaner/'+f for f in('ort.wasm.min.mjs','ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm.gz','czytnik.onnx.gz','wykrywacz.onnx.gz')]
def skrot(l):
    h=hashlib.sha256()
    for f in l:h.update(open(R+(f if f!='./' else 'index.html'),'rb').read())
    return h.hexdigest()[:10]
p=R+'sw.js';s=open(p,encoding='utf8').read()
for a,b in((r"const WERSJA = '[^']*';",f"const WERSJA = '{skrot(PL)}';"),(r"const CZYTNIK = '[^']*';",f"const CZYTNIK = 'czytnik-{skrot(DU)}';"),(r'const DUZE = .*?;\n','const DUZE = '+json.dumps(DU)+';\n'),(r'const PLIKI = .*?;\n','const PLIKI = '+json.dumps(PL)+';\n')):
    assert len(re.findall(a,s))==1,a;s=re.sub(a,lambda m:b,s)
open(p,'w',encoding='utf8').write(s);print('wersja',skrot(PL),len(PL),'plików; czytnik',skrot(DU))
