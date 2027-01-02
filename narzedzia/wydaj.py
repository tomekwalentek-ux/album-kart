# Wpisuje do sw.js listy plików i numery wersji policzone z ich zawartości.
# Uruchom po każdej zmianie plików strony: python3 narzedzia/wydaj.py
# Nazwę, domenę i dane prowadzącego bierze ze strona.json i wpisuje je wszędzie, gdzie trzeba.
import datetime,hashlib,html,json,os,re,sys
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'

def zapisz(n,t):
    if not os.path.exists(R+n) or open(R+n,encoding='utf8').read()!=t:open(R+n,'w',encoding='utf8').write(t)
def marka():
    S=json.load(open(R+'strona.json',encoding='utf8'));W=S['prowadzi'];e=html.escape;dom=S['domena'].strip().strip('/').removeprefix('https://')
    brak=[n for n in('nazwa','adres','email') if not W[n].strip()]
    if dom and brak:sys.exit('strona.json: jest domena, a brakuje danych prowadzącego: '+', '.join(brak))
    baza=f'https://{dom}/' if dom else 'https://tomekwalentek-ux.github.io/album-kart/';tyt=S['nazwa']+((' ' if S['nazwa'][-1] in '?!' else ': ')+S['haslo'] if S['haslo'] else '')
    rob='index,follow' if dom else 'noindex'
    # strona główna
    t=open(R+'index.html',encoding='utf8').read()
    t=re.sub(r'<link rel="canonical"[^>]*>\n','',t)
    for a,b in((r'<title>.*?</title>',f'<title>{e(tyt)}</title>'),(r'<meta name="description" content="[^"]*">',f'<meta name="description" content="{e(S["opis"])}">'),(r'<meta name="robots" content="[^"]*">',f'<meta name="robots" content="{rob}">'+(f'\n<link rel="canonical" href="{baza}">' if dom else '')),(r'<meta property="og:title" content="[^"]*">',f'<meta property="og:title" content="{e(S["nazwa"]+": katalog kart" if S["haslo"] else "Katalog kart kolekcjonerskich")}">'),(r'<meta property="og:image" content="[^"]*">',f'<meta property="og:image" content="{baza}ikony/podglad.jpg">'),(r'<h1>.*?</h1>',f'<h1>{e(S["nazwa"])}</h1>')):
        assert len(re.findall(a,t))==1,a;t=re.sub(a,lambda m:b,t)
    # zdjęcia produktów: tylko własne albo od tych, którzy są w zgody.json; ich serwery trafiają do zabezpieczeń strony
    ZG=json.load(open(R+'narzedzia/oferty/zgody.json',encoding='utf8'));zle=[x['nazwa'] for x in ZG if not(x.get('od') and x.get('podstawa') and x.get('hosty'))]
    if zle:sys.exit('zgody.json: wpisz datę (od), podstawę i hosty: '+', '.join(zle))
    for k,w in json.load(open(R+'zdjecia.json',encoding='utf8')).items():
        if w['z']!='wlasne' and w['z'] not in[x['nazwa'] for x in ZG]:sys.exit(f"zdjecia.json, {k}: brak zgody od „{w['z']}” w zgody.json")
        if not os.path.exists(R+w['p']):sys.exit(f"zdjecia.json, {k}: nie ma pliku {w['p']}")
    hosty=sorted({h for x in ZG for h in x['hosty']});assert all(re.fullmatch(r'[a-z0-9.-]+',h) for h in hosty),hosty
    t,n=re.subn(r"(img-src 'self' data: blob: https://assets\.tcgdex\.net https://tcgplayer-cdn\.tcgplayer\.com)[^;]*;",lambda m:m[1]+''.join(' https://'+h for h in hosty)+';',t);assert n==1
    # serwer dopasowań wymiany: bez adresu ta część strony się nie pokazuje; bez danych prowadzącego nie wolno jej włączyć
    SE=S['wymiana'].strip();assert not SE or re.fullmatch(r'https://[a-z0-9.-]+/?',SE),SE
    if SE and brak:sys.exit('strona.json: serwer wymiany zbiera dane, więc najpierw uzupełnij: '+', '.join(brak))
    t,n=re.subn(r'<meta name="serwer" content="[^"]*">',f'<meta name="serwer" content="{e(SE)}">',t);assert n==1
    t,n=re.subn(r'(connect-src [^;]*?https://api\.frankfurter\.dev)[^;]*;',lambda m:m[1]+(' '+SE.rstrip('/') if SE else '')+';',t);assert n==1
    zapisz('index.html',t)
    M=json.load(open(R+'manifest.webmanifest',encoding='utf8'));M.update(name=S['nazwa'],short_name=S['krotka'],description=S['opis']);zapisz('manifest.webmanifest',json.dumps(M,ensure_ascii=False,indent=2)+'\n')
    # zasady i prywatność
    uz=lambda v,o:e(v) if v.strip() else f'<mark>[do uzupełnienia: {o}]</mark>'
    P=[x['nazwa'] for x in json.load(open(R+'partnerzy.json',encoding='utf8')) if not x.get('wylaczony')]
    par='Na razie nie zarabia: linki do sklepów są zwykłe. Gdy to się zmieni, przy linku pojawi się słowo „reklama”.' if not P else 'Z prowizji. Link ze słowem „reklama” jest partnerski: gdy przez niego kupisz, sklep płaci nam prowizję, a Twoja cena się nie zmienia. Współpracujemy z: '+e(', '.join(P))+'.'+(' Jako Partner Amazon zarabiam na kwalifikujących się zakupach.' if any('amazon' in x.lower() for x in P) else '')
    miesiace='stycznia lutego marca kwietnia maja czerwca lipca sierpnia września października listopada grudnia'.split();r,m,d=S['stan'].split('-')
    K={'ZDJECIA':f'<li>{e(", ".join(x["nazwa"] for x in ZG))}: zdjęcia produktów, które pokazujemy za zgodą,</li>\n' if ZG else '','NAZWA':e(S['nazwa']),'PROWADZI':uz(W['nazwa'],'nazwa firmy')+', '+uz(W['adres'],'adres'),'PROWADZI_PELNE':uz(W['nazwa'],'nazwa firmy')+'<br>'+uz(W['adres'],'adres')+(f'<br>NIP {e(W["nip"])}' if W['nip'].strip() else ''),'EMAIL':f'<a href="mailto:{e(W["email"])}">{e(W["email"])}</a>' if W['email'].strip() else uz('','e-mail'),'HOSTING':e(S['hosting']['nazwa']),'HOSTING_POLITYKA':e(S['hosting']['polityka']),'PARTNERZY':par,'STAN':f'{int(d)} {miesiace[int(m)-1]} {r} r','ROBOTS':rob,'PROJEKT':'' if dom else '<p class="note projekt"><b>Projekt.</b> Ten tekst zacznie obowiązywać, gdy strona dostanie własną domenę i dane prowadzącego.</p>'}
    szab=open(R+'narzedzia/strony/szablon.html',encoding='utf8').read()
    for n,ty in(('prywatnosc','Prywatność'),('zasady','Zasady i kontakt')):
        k={**K,'WYMIANA':open(R+f'narzedzia/strony/wymiana-{n}.html',encoding='utf8').read() if S['wymiana'].strip() else '','WYJATEK':', chyba że włączysz opisane niżej szukanie chętnych na wymianę' if S['wymiana'].strip() else '','TYTUL':ty,'TRESC':open(R+f'narzedzia/strony/{n}.html',encoding='utf8').read().strip(),'KANON':f'\n<link rel="canonical" href="{baza}{n}.html">' if dom else ''}
        x=szab
        for _ in range(3):x=re.sub(r'\{\{([A-Z_]+)\}\}',lambda m:k[m[1]],x)
        zapisz(n+'.html',x)
    if dom:
        zapisz('robots.txt',f'User-agent: *\nAllow: /\nDisallow: /narzedzia/\n\nSitemap: {baza}sitemap.xml\n')
        zapisz('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+''.join(f'<url><loc>{baza}{x}</loc></url>\n' for x in('','zasady.html','prywatnosc.html'))+'</urlset>\n')
    else:
        for f in('robots.txt','sitemap.xml'):
            if os.path.exists(R+f):os.remove(R+f)
    print('strona:',tyt,'|',baza,'|','kompletne dane' if not brak else 'brakuje: '+', '.join(brak))
marka()
# tlo.js: service worker nie zawsze umie czytać moduły, więc składam je w zwykły skrypt
def modul(n,plik,co):
    k=re.sub(r'^export ','',open(R+plik,encoding='utf8').read(),flags=re.M);assert not re.search(r'^import ',k,re.M),plik
    return f"const {n} = (() => {{\n{k}\nreturn {{ {co} }};\n}})();\n"
open(R+'tlo.js','w',encoding='utf8').write("// Plik składany przez narzedzia/wydaj.py z ceny.js, oferty.js i alerty.js. Zmieniaj tamte pliki.\n'use strict';\n"+modul('Ceny','ceny.js','pobierz, rynek, kursEuro, zHistoria, ustawDolara')+modul('Oferty','oferty.js','wczytaj, najtaniej')+modul('Alerty','alerty.js','przejrzyj, powiadomienie, zKlucza'))
PL=['./','styl.css','wyglad.js','app.js','rodzaj-opis.js','szukaj.js','szukaj-okno.js','folia.js','boki.js','historia.js','staty.js','grading.js','rzadkosci.js','rzadkosci-widok.js','rzadkosci.json','ruch.js','trendy.js','radar.js','radar-licz.js','radar-filtry.js','radar-wykresy.js','oplaca.js','oplaca-widok.js','wersja.js','wymiana.js','wymiana-widok.js','wymiana-siec.js','alerty.js','tlo.js','magazyn.js','ceny.js','skaner.js','sklepy.js','katalog.js','oferty.js','partnerzy.js','partnerzy.json','zdjecia.json','poprawki.json','karty.json','slowniki.json','manifest.webmanifest','zasady.html','prywatnosc.html','ikony/ikona-192.png','ikony/znak-96.png']+['skaner/'+f for f in('pracownik.js','decyzja.js','odcisk.wasm','odciski.bin','znaki.json')]+sorted('czcionki/'+f for f in os.listdir(R+'czcionki') if f.endswith('.woff2'))
DU=['skaner/'+f for f in('ort.wasm.min.mjs','ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm.gz','czytnik.onnx.gz','wykrywacz.onnx.gz')]
def skrot(l):
    h=hashlib.sha256()
    for f in l:h.update(open(R+(f if f!='./' else 'index.html'),'rb').read())
    return h.hexdigest()[:10]
p=R+'sw.js';s=open(p,encoding='utf8').read()
# data wersji zmienia się tylko razem z plikami strony
if f"const WERSJA = '{skrot(PL)}';" not in s or "const ZDNIA = '';" in s:s=re.sub(r"const ZDNIA = '[^']*';",f"const ZDNIA = '{datetime.datetime.now(datetime.timezone.utc):%Y-%m-%dT%H:%MZ}';",s)
for a,b in((r"const WERSJA = '[^']*';",f"const WERSJA = '{skrot(PL)}';"),(r"const CZYTNIK = '[^']*';",f"const CZYTNIK = 'czytnik-{skrot(DU)}';"),(r'const DUZE = .*?;\n','const DUZE = '+json.dumps(DU)+';\n'),(r'const PLIKI = .*?;\n','const PLIKI = '+json.dumps(PL)+';\n')):
    assert len(re.findall(a,s))==1,a;s=re.sub(a,lambda m:b,s)
open(p,'w',encoding='utf8').write(s);print('wersja',skrot(PL),len(PL),'plików; czytnik',skrot(DU))
