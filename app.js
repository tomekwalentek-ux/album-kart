// Holoklaser: katalog, kolekcja, ceny. Dane kart i obrazy: TCGdex. Album zostaje w tej przeglądarce.
import { otworzMagazyn, utrwal } from './magazyn.js';
import * as Ceny from './ceny.js';
import * as Sklepy from './sklepy.js';
import { zakoduj, odkoduj } from './katalog.js';
import * as Partner from './partnerzy.js';
import * as Oferty from './oferty.js';
import * as Alerty from './alerty.js';
import * as Polki from './polki.js';
import * as Historia from './historia.js';
import { nrDnia } from './historia.js';
import * as Staty from './staty.js';
import * as Grading from './grading.js';
import { okienko as okienkoR, roznice, nazwaW as wariant } from './rodzaj-opis.js';
import * as Szukaj from './szukaj.js';
import { slowa, nr, zapytanie, pkt } from './szukaj.js';
import { utworz as utworzOkno } from './szukaj-okno.js';
import { utworz as utworzWymiane } from './wymiana-widok.js';
import { utworz as utworzOplaca } from './oplaca-widok.js';
import { utworz as utworzRzadkosci } from './rzadkosci-widok.js';import{utworz as utworzRadar,IKONA as IKT}from'./radar.js';
import './folia.js';

const TEL=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||/Mac/.test(navigator.platform)&&navigator.maxTouchPoints>1;
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const JEZ={EN:'angielski',DE:'niemiecki',FR:'francuski',ES:'hiszpański',IT:'włoski',PT:'portugalski',PL:'polski',NL:'niderlandzki',RU:'rosyjski',JP:'japoński',KR:'koreański',CN:'chiński',XX:'inny'};
const STAN={MT:'Mint, idealna',NM:'Near Mint, prawie idealna',EX:'Excellent, drobne ślady',GD:'Good, widoczne ślady',LP:'Light Played, zużyta',PL:'Played, mocno zużyta',PO:'Poor, uszkodzona'};
const STATUS={kolekcja:'W kolekcji',sprzedam:'Do sprzedania',wystawiona:'Wystawiona',sprzedana:'Sprzedana'};
const KOL={Grass:'#8fcb74',Fire:'#f38d62',Water:'#84bdec',Lightning:'#f7d458',Psychic:'#cba3e2',Fighting:'#d99f6b',Darkness:'#9ea9b5',Metal:'#bcc4ca',Fairy:'#f4accb',Dragon:'#cdb95f',Colorless:'#e4ded3',T:'#c9cdea',E:'#efe39f'};
const TYP={Grass:'Trawa',Fire:'Ogień',Water:'Woda',Lightning:'Elektryczny',Psychic:'Psychiczny',Fighting:'Walka',Darkness:'Mrok',Metal:'Metal',Fairy:'Wróżka',Dragon:'Smok',Colorless:'Bezbarwny',T:'Trener',E:'Energia'};
const POLA=['nazwa','numer','zestaw','wariant','stan','jezyk','firma','ocena','miejsce','segregator','cena','waluta','kurs','koszty','data','zrodlo','vat','status','cenaW','serwis','cenaS','kosztyS','dataS','wycena','notatki'];
const LICZBY=['cena','kurs','koszty','cenaW','cenaS','kosztyS','wycena'];
const euro=n=>Number(n||0).toLocaleString('pl-PL',{style:'currency',currency:'EUR'});
const dzien=s=>s?new Date(s.slice(0,10)+'T12:00').toLocaleDateString('pl-PL',{day:'numeric',month:'long'}):'';
const zl=n=>Number(n||0).toLocaleString('pl-PL',{style:'currency',currency:'PLN'});
const lb=s=>{s=String(s??'').replace(/[\s\u00a0]|zł/g,'').replace(',','.');if(!s)return null;const n=Number(s);return Number.isFinite(n)&&n>=0?n:NaN};
const ile=(n,a,b,c)=>n.toLocaleString('pl-PL')+' '+(n===1?a:n%10>1&&n%10<5&&(n%100<12||n%100>14)?b:c);
const dzis=()=>{const d=new Date;return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const ls={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const kolor=k=>KOL[k.typ]||KOL.Colorless;
const koszt=r=>(r.cena||0)*(r.waluta&&r.waluta!=='PLN'?r.kurs||0:1)+(r.koszty||0);
const zysk=r=>(r.cenaS||0)-(r.kosztyS||0)-koszt(r);
function toast(t){const e=$('toast');e.textContent=t;e.hidden=false;try{e.hidePopover();e.showPopover()}catch{}clearTimeout(toast.t);toast.t=setTimeout(()=>{try{e.hidePopover()}catch{}e.hidden=true},3800)}

/* ---------- katalog ---------- */
let katOk;const katGotowy=new Promise(f=>katOk=f);let ilZ=[],fx={dex:0,il:-1};let kat=null,slo=null,H=[],katErr='',ileK=60,poKluczu=new Map,wyniki=[];
const pelny=(nu,t)=>/^\d+$/.test(nu)&&t?nu+'/'+String(t).padStart(nu.length,'0'):nu;
const ranga=Ceny.ranga;
function karta(i){const c=kat[i],z=slo.zestawy[c[0]];return{karta:z.id+'-'+c[1],nazwa:c[2],numer:pelny(c[1],z.t),nr:c[1],zestaw:z.n,zestawId:z.id,sid:z.sid,bo:z.bo==='*'||!!z.bo?.includes(c[1]),tp:z.tp?.[c[1]]||0,rok:z.d.slice(0,4),rzadkosc:c[4],typ:c[5]==='P'?c[6]||'Colorless':c[5]||'Colorless',ilustrator:slo.ilustratorzy[c[7]]||'',il:c[7],zi:c[0],dex:c[9]||[],warianty:c[8].map(v=>[slo.warianty[v[0]],v[1]]).sort((a,b)=>ranga(a[0])-ranga(b[0]))}}
// Rodzaj egzemplarza: standard, holo albo reverse holo. Pełny opis (stempel, folia, edycja) pokazuję tylko przy konkretnej karcie.
const RODZ={normal:['std','Standard'],holo:['holo','Holo'],reverse:['rev','Reverse holo'],metal:['inna','Metalowa'],lenticular:['inna','Lenticular']},rodz=w=>w?RODZ[String(w).split('/')[0]]||['inna','Inna']:['brak','Bez rodzaju'];
const znakR=(w,krotko)=>w?`<i class="wer ${rodz(w)[0]}">${krotko&&rodz(w)[0]==='rev'?'Reverse':rodz(w)[1]}</i>`:'';
// dokladnie: stempel albo folię dopisuję tylko wtedy, gdy bez tego dwa różne egzemplarze wyglądałyby tak samo
function ileRodz(L,dokladnie){const m=new Map,rozne=new Map;if(dokladnie)for(const r of L){const k=rodz(r.wariant)[0];rozne.set(k,(rozne.get(k)||new Set).add(r.wariant))}for(const r of L){const w=r.wariant||'',n=w&&rozne.get(rodz(w)[0])?.size>1?wariant(w).replace(/, /g,' '):rodz(w)[1],x=m.get(n)||[0,w?ranga(w):99];x[0]++;m.set(n,x)}return[...m].sort((a,b)=>a[1][1]-b[1][1]).map(([n,x])=>`${x[0]} ${n[0].toLowerCase()+n.slice(1)}`).join(', ')}
const egz=id=>id?album.filter(r=>r.karta===id&&r.status!=='sprzedana'):[];
const sztuki=L=>`${ile(L.length,'sztukę','sztuki','sztuk')}: ${ileRodz(L,true).replace(/^1 (?=[^,]*$)/,'')}`; // „3 sztuki: 2 standard, 1 holo”
const maszK=L=>{const t=ileRodz(L,true);return t.includes(', ')?`masz ${L.length}: ${t}`:'masz '+t};
// ikona „i” z opisem rodzaju; okienko jest w rodzaj-opis.js
const PODP='Jak je odróżnić, zobaczysz pod „i”.';
const ikonaR=(w,k)=>`<button type="button" class="ri" data-ri="${esc(w||'normal')}" data-rz="${esc(k?.zestawId||'')}" data-rr="${esc(k?.rzadkosc||'')}" aria-expanded="false" aria-label="Co to jest: ${esc(wariant(w)||'Standard')}"><i aria-hidden="true">i</i></button>`;
// Karty z listy PokéCardex dostały najzwyklejszy rodzaj, bo lista go nie podaje. Do czasu sprawdzenia są oznaczone.
const doSpr=r=>{if(r.status==='sprzedana'||!r.karta)return false;if(r.zgad!==undefined)return r.zgad;const i=poKluczu.get(r.karta);return i!==undefined&&kat[i][8].length>1&&r.id.endsWith('-'+r.karta)&&r.zmieniono===r.dodano};
async function wczytajKatalog(){try{
  const s=fetch('slowniki.json').then(r=>{if(!r.ok)throw 0;return r.json()});
  const r=await fetch('karty.json');if(!r.ok)throw 0;let txt='';
  if(r.body){const rd=r.body.getReader(),d=new TextDecoder;let n=0;for(;;){const{done,value}=await rd.read();if(done)break;n+=value.length;txt+=d.decode(value,{stream:true});if(!kat)$('k-info').textContent='Wczytuję katalog: '+(n/1e6).toFixed(1).replace('.',',')+' z 2,3 MB'}txt+=d.decode()}else txt=await r.text();
  slo=await s;const k=JSON.parse(txt);
  H=await Szukaj.zbuduj(k,slo);
  k.forEach((c,i)=>{poKluczu.set(slo.zestawy[c[0]].id+'-'+c[1],i);ilZ[c[0]]=(ilZ[c[0]]||0)+1});kat=k;filtryKatalogu();katOk();
  stopka();
}catch{katErr='Nie udało się wczytać katalogu. Sprawdź internet i odśwież stronę.';katOk()}
  rysuj()}
const klucz=i=>slo.zestawy[kat[i][0]].id+'-'+kat[i][1];
function filtryKatalogu(){const g={};slo.zestawy.map((z,i)=>[z,i]).sort((a,b)=>b[0].d.localeCompare(a[0].d)).forEach(([z,i])=>(g[z.serie]??=[]).push(`<option value="${i}">${esc(z.n)} (${esc(z.d.slice(0,4))})</option>`));
  $('kf-zestaw').innerHTML='<option value="">Wszystkie zestawy</option>'+Object.entries(g).map(([s,o])=>`<optgroup label="${esc(s)}">${o.join('')}</optgroup>`).join('');
  $('kf-rzadkosc').innerHTML='<option value="">Każda</option>'+[...new Set(kat.map(c=>c[4]).filter(Boolean))].sort().map(r=>`<option>${esc(r)}</option>`).join('');
  $('kf-typ').innerHTML='<option value="">Każdy</option>'+Object.entries(TYP).map(([k,v])=>`<option value="${k}">${v}</option>`).join('');
  if(start.kf)for(const k in start.kf)if($(k))$(k).value=start.kf[k]}
// Obraz prosto z serwera TCGdex, w języku karty, jeśli baza go ma. Gdy baza nie ma karty, skan z TCGplayer.
// Bez obrazu zostaje kolorowy kafelek pod spodem.
const JOBR={DE:'de',FR:'fr',ES:'es',IT:'it',PT:'pt',PL:'pl',NL:'nl',RU:'ru'};
function adresObrazu(k,duzy,jez){
  if(k.sid&&(!k.bo||db?.daj('ceny',k.karta)?.o))return`https://assets.tcgdex.net/${JOBR[jez]||'en'}/${[k.sid,k.zestawId,k.nr].map(encodeURIComponent).join('/')}/${duzy?'high':'low'}.webp`;
  return k.tp?`https://tcgplayer-cdn.tcgplayer.com/product/${Number(k.tp)}_${duzy?'in_1000x1000':'400w'}.jpg`:''}
function obraz(k,{duzy=false,jez='',opis='',leniwie=true}={}){
  const a=adresObrazu(k,duzy,jez);
  return a?`<img class="ob" src="${a}" ${JOBR[jez]&&a!==adresObrazu(k,duzy,'')?`data-en="${adresObrazu(k,duzy,'')}"`:''} alt="${esc(opis)}" ${leniwie?'loading="lazy"':''} decoding="async">`:''}
const zAlbumu=r=>{const i=poKluczu.get(r.karta);return kat&&i!==undefined?karta(i):r};
// Nieudany obraz: najpierw wersja angielska, potem jedna ponowna próba, na końcu kolorowy kafelek.
document.addEventListener('error',e=>{const i=e.target;if(i.tagName!=='IMG'||!i.classList.contains('ob'))return;
  if(i.dataset.en){i.src=i.dataset.en;delete i.dataset.en}
  else if(!i.dataset.raz){i.dataset.raz=1;const u=i.src;i.removeAttribute('src');setTimeout(()=>{if(i.isConnected)i.src=u},3000+Math.random()*2000)}
  else i.remove()},true);
const mini=(k,nazwa=k.nazwa,numer=k.numer)=>`<span class="mini" style="--c:${kolor(k)}"><span>${esc(nazwa)}</span><i>${esc(numer)}</i></span>`;

/* ---------- ceny ---------- */
let kurs=ls.get('kurs'),pobieram=null;
const cenaKarty=(id,cm,w)=>id&&db?Ceny.rynek(db.daj('ceny',id),cm,w):null;
const naZl=e=>e*(kurs?.k||0);
// wartość egzemplarza w zł: własna wycena albo cena rynkowa z poprawką na stan; karty z oceną wyceniasz ręcznie
function wartosc(r){
  if(r.wycena!=null&&r.wycena!=='')return{zl:r.wycena,reczna:true};
  if(r.firma)return null;
  const c=cenaKarty(r.karta,r.cm,r.wariant);
  return c&&kurs?{zl:naZl(c.eur)*(Ceny.STAN_M[r.stan]??1),c}:null}
const suma=a=>a.reduce((s,r)=>s+(wartosc(r)?.zl||0),0);
// Cena na listach: najpierw ta, którą przeglądarka zna dokładnie, a gdy jej nie ma, z dziennego cennika wszystkich kart
const cenaE=k=>{const v=Ceny.glowna(k.warianty||[]),c=cenaKarty(k.karta,v[1],v[0]);return c?c.eur:Ceny.zbiorcza(k.karta)},cenaK=k=>{const e=cenaE(k);return e&&kurs?zl(naZl(e)):''};
const cenyList=()=>{Ceny.wczytajZbiorcze().then(x=>{if(x)poZmianie()})};
// Ile kosztuje dokończenie zestawu: po jednej sztuce najzwyklejszej wersji. Milczę, gdy nie znam ceny więcej niż co dziesiątej karty.
function resztaZ(I){if(!kurs||!I.length)return'';let s=0,b=0;for(const i of I){const e=cenaE(karta(i));e?s+=e:b++}return b>I.length/10?'':`około ${Math.round(naZl(s)).toLocaleString('pl-PL')} zł${b?`, bez ${ile(b,'karty, której','kart, których','kart, których')} ceny nie znam`:''}`}
Ceny.ustawDolara(kurs);
async function odswiezKurs(){if(kurs&&kurs.u!==undefined&&Date.now()-kurs.t<6*Ceny.GODZINA)return;const k=await Ceny.kursEuro();if(k){kurs=k;Ceny.ustawDolara(k);ls.set('kurs',k);rysuj()}}
// pobiera ceny kart starsze niż pół doby, po pięć naraz
async function odswiezCeny(ids,wymus){
  if(!db||!navigator.onLine)return;
  ids=[...new Set(ids)].filter(id=>{const c=db.daj('ceny',id);return id&&(wymus||!c||c.w!==Ceny.WERSJA||Date.now()-c.t>12*Ceny.GODZINA)});
  if(!ids.length)return;
  if(pobieram){pobieram.dalej.push(...ids.filter(x=>!pobieram.wsz.has(x)));ids.forEach(x=>pobieram.wsz.add(x));return}
  const P=pobieram={dalej:ids,wsz:new Set(ids),ok:0,zle:0};let paczka=[],ost=Date.now();
  const zapisz=async()=>{const a=paczka;paczka=[];ost=Date.now();if(a.length)try{await db.wsad(a)}catch{}};
  await Promise.all(Array.from({length:5},async()=>{while(P.dalej.length&&P.zle<6){const id=P.dalej.shift();
    try{const c=await Ceny.pobierz(id);paczka.push(['zapisz','ceny',id,Ceny.zHistoria(c,db.daj('ceny',id))]);P.ok++}catch{P.zle++}
    stanCen();if(paczka.length>=20||Date.now()-ost>1500)await zapisz()}}));
  await zapisz();pobieram=null;stanCen();zapiszDzien();pilnujCen();if(P.zle)toast('Części cen nie udało się pobrać. Spróbuję później.')}
const mojeKarty=()=>[...mamTeraz().map(r=>r.karta),...zycz.map(z=>z.karta)].filter(id=>id&&poKluczu.has(id)&&slo.zestawy[kat[poKluczu.get(id)][0]].sid);
function dataCen(){let u='';for(const r of album){const c=r.karta&&db.daj('ceny',r.karta);if(c?.u>u)u=c.u}return u}
function stanCen(){const e=$('w-stan');if(e)e.textContent=pobieram?`Pobieram ceny: ${pobieram.ok} z ${pobieram.wsz.size}…`:opisCen()}
const zUSA=()=>kurs?mamTeraz().filter(r=>r.wycena==null&&!r.firma&&cenaKarty(r.karta,r.cm,r.wariant)?.dol).length:0;
const opisCen=()=>{const u=dataCen(),n=zUSA();return u?`Cardmarket z ${dzien(u)}${n?`, z USA ${ile(n,'karta','karty','kart')}`:''}${kurs?`, euro ${kurs.k.toLocaleString('pl-PL',{minimumFractionDigits:2,maximumFractionDigits:4})} zł (${kurs.z})`:', brak kursu euro'}`:navigator.onLine?'Ceny pojawią się po pobraniu.':'Brak internetu. Ceny pobiorę później.'};
// jeden zapis wartości albumu dziennie
async function zapiszDzien(){if(!db||!kurs||!album.length)return;const mm=mamTeraz(),w=Math.round(suma(mm)*100)/100;if(w)try{await db.zapisz('historia',dzis(),{w,n:mm.length})}catch{}}
function zmianaWartosci(w){const h=db.lista('historia').filter(x=>x.id<dzis()).sort((a,b)=>a.id<b.id?1:-1)[0];if(!h||!h.w)return'';const d=w-h.w;return Math.abs(d)<.01?`bez zmian od ${dzien(h.id)}`:`${d>0?'+':'−'}${zl(Math.abs(d))} od ${dzien(h.id)}`}

const mam=()=>{const m=new Map;for(const r of album)if(r.karta&&r.status!=='sprzedana')m.set(r.karta,(m.get(r.karta)||0)+1);return m};
function szukajKatalog(){const q=$('q').value,z=$('kf-zestaw').value,rz=$('kf-rzadkosc').value,ty=$('kf-typ').value,ma=$('kf-mam').value,so=$('kf-sort').value,gr=$('kf-grading').value,M=ma?mam():null;
  const filtr=i=>{const c=kat[i];return!(z!==''&&c[0]!=z||fx.dex&&!c[9]?.includes(fx.dex)||fx.il>=0&&c[7]!==fx.il||rz&&c[4]!==rz||ty&&(ty.length>1?c[5]!=='P'||(c[6]||'Colorless')!==ty:c[5]!==ty))&&!(M&&M.has(klucz(i))!==(ma==='tak'))&&!(gr&&gradK(i).w!==gr)};
  const r=szukajKatalog.r=zapytanie(q).length?Szukaj.szukaj(q,{filtr,luz:!(z||rz||ty||ma||gr||fx.dex||fx.il>=0),waga:Szk.waga().karta}):{wyn:kat.map((c,i)=>i).filter(filtr),bez:'',poprawka:''},o=r.wyn,d=i=>slo.zestawy[kat[i][0]].d;
  if(so==='grading'){const G=new Map(o.map(i=>[i,gradK(i)]));return o.sort((a,b)=>Grading.porownaj(G.get(a),G.get(b))||a-b)}
  if(so==='drogie'||so==='tanie'){const C=new Map(o.map(i=>[i,cenaE(karta(i))||0])),s=so==='drogie'?-1:1;return o.sort((a,b)=>!C.get(a)-!C.get(b)||s*(C.get(a)-C.get(b))||a-b)}
  if(so)o.sort(so==='stare'?(a,b)=>d(a).localeCompare(d(b))||a-b:(a,b)=>a-b);return o}
const SERCE='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z"/></svg>';
// Najładniejsze karty na początek: rzadkość decyduje, co wystaje z kieszeni zestawu i co jest na jego kafelku.
const rzad=t=>/Special illustration|Futuristic|RGB|Black White/.test(t)?6:/Illustration|Shiny Ultra|VSTAR|VMAX|LEGEND|Amazing|Radiant|Mega Attack|Pikachu/.test(t)?5:/Hyper|Secret/.test(t)?4:/Ultra|Double|Holo Rare V|LV\.X|PRIME|ACE|Shiny|Full Art/.test(t)?3:/Holo/.test(t)?2:t&&!/^(Common|Uncommon)$/.test(t)?1:0;
const maObraz=i=>{const c=kat[i],z=slo.zestawy[c[0]];return!!(z.sid&&!(z.bo==='*'||z.bo?.includes(c[1]))||z.tp?.[c[1]])};
const ladne=(I,n)=>[...I].sort((a,b)=>maObraz(b)-maObraz(a)||rzad(kat[b][4])-rzad(kat[a][4])||a-b).slice(0,n);
const kartyZ=i=>(kartyZ.m??=(()=>{const m=[];kat.forEach((c,j)=>(m[c[0]]??=[]).push(j));return m})())[i]||[];
const naKafelek=(i,M)=>{const w=kartyZ(i),ma=M?w.filter(x=>M.has(klucz(x))):[];return ladne(ma.length?ma:w,1)[0]};
const folia=(k,w='')=>rzad(k.rzadkosc||'')>1||/holo|reverse|folia/i.test(w)||k.zestawId==='30th-c'?'<span class="fol"></span>':'';
// L = [{k: karta, a: atrybut przycisku, jez}], najlepsza na początku; trafia na środek, następne na przemian po bokach
function wachlarz(L){const p=L.slice(0,7).map((x,n)=>({...x,i:n%2?(n+1)/2:-n/2})).sort((a,b)=>a.i-b.i);
  return p.map(({k,a,jez,i,w})=>`<button type="button" class="fk" ${a} style="--i:${i};z-index:${9-Math.abs(i)}" data-r="${Math.abs(i)}" aria-label="${esc(k.nazwa+' '+k.numer)}"><span class="pic">${mini(k)}${obraz(k,{duzy:true,jez,leniwie:false})}${folia(k,w)}</span></button>`).join('')}
// Okładka z kieszenią. Karty podmieniam tylko wtedy, gdy się zmieniły, żeby nie migały przy każdej nowej cenie.
function okladka(o,L,tresc,kl=''){let e=o.firstElementChild;if(!e?.classList.contains('okl')){o.innerHTML='<div class="okl"><div class="wach"></div><div class="kiesz"><div class="wrap"></div></div></div>';e=o.firstElementChild}
  e.className='okl '+kl;const w=e.children[0],k=e.querySelector('.kiesz .wrap'),h=wachlarz(L);w.hidden=!L.length;if(w._h!==h){w._h=h;w.innerHTML=h}if(k._h!==tresc){k._h=tresc;k.innerHTML=tresc}}
const okladkaH=(L,tresc,kl='')=>`<div class="okl ${kl}"><div class="wach">${wachlarz(L)}</div><div class="kiesz"><div class="wrap">${tresc}</div></div></div>`;
const zKat=I=>I.map(i=>({k:karta(i),a:`data-i="${i}"`}));
const proc=(n,t)=>n&&100*n<t?'<1':Math.floor(100*n/t),pasek=(n,t)=>`<span class="pas"><i style="width:${n?Math.max(2,100*n/t):0}%"></i></span>`;
const skrot=z=>(z.ab.split('|').pop()||z.id).replace(/[^\w-]/g,'').slice(0,6).toUpperCase();
const zestaw=(i,n,M)=>{const z=slo.zestawy[i],t=ilZ[i]||0,x=naKafelek(i,n?M||mam():null),k=x!==undefined&&karta(x);return`<li><button type="button" class="zt${n?' ma':''}" data-z="${i}"><span class="il" style="--c:${k?kolor(k):KOL.Colorless}">${k?obraz(k):''}<i>${esc(skrot(z))}</i></span><b>${esc(z.n)}</b>${pasek(n,t)}<small class="num">${n?`${n} z ${t}, ${esc(proc(n,t))}%`:ile(t,'karta','karty','kart')}</small></button></li>`};
const moje=()=>{const M=mam(),z=new Map;if(kat)for(const k of M.keys()){const i=poKluczu.get(k);if(i!==undefined)z.set(kat[i][0],(z.get(kat[i][0])||0)+1)}return{M,z}};
const wierszK=(i,M)=>{const k=karta(i),n=M.get(k.karta),h=maZycz(k.karta);return`<li class="row"><button type="button" class="open" data-i="${i}" tabindex="-1" aria-hidden="true"><span class="chip" style="--c:${kolor(k)}">${esc(k.nr)}${obraz(k)}</span></button><button type="button" class="txt" data-i="${i}"><b>${esc(k.nazwa)}</b><small>${esc(k.numer)}, ${esc(k.zestaw)}, ${k.rok}</small><small>${esc(k.rzadkosc||TYP[k.typ]||'')}${n?`, <b style="display:inline;font-size:14px;color:var(--ink)">${esc(maszK(egz(k.karta)))}</b>`:''}</small>${cenaK(k)?`<small class="cena num">${cenaK(k)}</small>`:''}${grK()?wierszG(i):''}</button><span class="acts"><button type="button" class="serce" data-h="${i}" aria-pressed="${h}" aria-label="Lista życzeń: ${esc(k.nazwa)} ${esc(k.numer)}">${SERCE}</button><button type="button" class="hot" data-add="${i}" aria-label="Dodaj ${esc(k.nazwa)} ${esc(k.numer)}">Dodaj</button></span></li>`};
// Kafelek z obrazem. Poza jednym zestawem przy numerze stoi jego skrót, bo ten sam numer jest w wielu zestawach.
const kafelK=(i,M,jeden)=>{const k=karta(i),n=M.get(k.karta),c=cenaK(k);return`<li class="pocket kfl"><button type="button" class="brk-k" data-i="${i}" aria-label="${esc(`${k.nazwa} ${k.numer}${jeden?'':', '+k.zestaw}${c?', '+c:''}${n?', masz '+n:''}`)}"><span class="pic">${mini(k)}${obraz(k)}</span><span class="op"><b>${esc(k.nazwa)}</b><span><small>${esc(k.nr)}${jeden?'':' '+esc(skrot(slo.zestawy[k.zi]))}</small>${c?`<small class="cena num">${c}</small>`:''}</span></span></button><span class="brk-p">${plus(k)}</span>${n?`<span class="tag masz">masz${n>1?' '+n:''}</span>`:''}</li>`};
// Zestaw, Pokémon i ilustrator otwierają się jako kafelki, wyniki szukania jako lista. Wybór pamiętam osobno dla obu.
let widokK={z:'kafelki',s:'lista',...ls.get('widokK')};const gdzieK=()=>$('kf-zestaw').value!==''||fx.dex||fx.il>=0?'z':'s';
function naglowekK(M){const z=$('kf-zestaw').value;let idx,t,p='';
  if(z!==''){const Z=slo.zestawy[z];idx=kat.flatMap((c,i)=>c[0]==z?[i]:[]);t=Z.n;p=[Z.serie,Z.d&&new Date(Z.d+'T12:00').toLocaleDateString('pl-PL',{day:'numeric',month:'long',year:'numeric'})].filter(Boolean).join(', ')}
  else if(fx.dex){idx=kat.flatMap((c,i)=>c[9]?.includes(fx.dex)?[i]:[]);t=slo.pokedex[fx.dex-1];p='Pokédex nr '+fx.dex}
  else if(fx.il>=0){idx=kat.flatMap((c,i)=>c[7]===fx.il?[i]:[]);t=slo.ilustratorzy[fx.il];p='Ilustrator'}
  else return'';
  const ma=idx.filter(i=>M.has(klucz(i))).length,R=new Map;for(const i of idx){const k=kat[i][4]||'Bez oznaczenia',v=R.get(k)||[0,0];v[1]++;if(M.has(klucz(i)))v[0]++;R.set(k,v)}
  const w=$('kf-mam').value,J=new Set(idx.map(klucz)),E=mamTeraz().filter(r=>J.has(r.karta)),re=z!==''&&ma<idx.length?resztaZ(idx.filter(i=>!M.has(klucz(i)))):'',resztaK=re?`<p class="num">Brakujące karty kosztują ${re}.${Ceny.zbiorczeZ()?` <span class="mut">Ceny: Cardmarket z ${dzien(Ceny.zbiorczeZ())}.</span>`:''}</p>`:'';return okladkaH(zKat(ladne(idx,5)),`<div class="kt"><div><h2>${esc(t)}</h2><p>${esc(p)}</p></div><button type="button" class="x" data-reset>Zamknij</button></div><div class="kt"><p class="num"><b>${ma} z ${ile(idx.length,'karty','kart','kart')}</b>, ${esc(proc(ma,idx.length))}%</p>${z!==''&&kup1(+z)?`<button type="button" class="x num" data-kupz="${z}" data-skad="postep">${odZ(+z)?'Booster'+odZ(+z):'Ceny boosterów'}</button>`:''}</div>${pasek(ma,idx.length)}${E.length?`<p class="num">Masz ${esc(`${ile(E.length,'sztukę','sztuki','sztuk')}: ${ileRodz(E)}`)}</p>`:''}`,'nis')+`<div class="zhead"><div class="chips rzc" role="group" aria-label="Rzadkość">${[...R].sort((a,b)=>b[1][1]-a[1][1]).map(([k,v])=>k==='Bez oznaczenia'?`<span>${esc(k)} <b class="num">${v[0]}/${v[1]}</b></span>`:`<button type="button" data-krz="${esc(k)}" aria-pressed="${$('kf-rzadkosc').value===k}">${esc(k)} <b class="num">${v[0]}/${v[1]}</b></button>`).join('')}</div><div class="seg caly" style="background:var(--bg)">${[['','Wszystkie'],['nie','Brakuje'],['tak','Mam']].map(([v,l])=>`<button type="button" data-mam="${v}" aria-pressed="${w===v}">${l}</button>`).join('')}</div>${resztaK}${z!==''&&ma<idx.length?Opl.guzik(+z):''}</div>`}
// serie dodatkowe (zestawy z restauracji i promocji) idą na koniec katalogu
const dodatkowa=s=>/McDonald|POP|Trainer kit|Miscellaneous/i.test(s);
function rysujKatalog(){pokazG();znakF('k',['rzadkosc','typ','grading']);
  if(!kat){if(katErr)$('k-info').textContent=katErr;return}
  const{M,z}=moje(),q=$('q').value.trim(),start0=!q&&!fx.dex&&fx.il<0&&!['zestaw','rzadkosc','typ','mam','grading','sort'].some(x=>$('kf-'+x).value);
  {const x=$('k-head').querySelector('.rzc')?.scrollLeft||0;$('k-head').innerHTML=start0?Szk.hasla():naglowekK(M);const r=$('k-head').querySelector('.rzc');if(r)r.scrollLeft=x}$('k-more').hidden=true;{const g=$('kf-zestaw').value!==''?gdzieKupic(+$('kf-zestaw').value):'';$('k-kup').innerHTML=g&&`<div class="zhead">${g}</div>`}
  if(start0){$('k-view').hidden=$('k-kol').hidden=true;$('k-custom').hidden=false;$('k-out').className='list';$('k-grad-op').innerHTML='';$('k-info').innerHTML=`<b>${slo.zestawy.length} zestawów</b>${z.size?`, masz karty z ${z.size}`:''}`;$('k-out').innerHTML='';
    if(!$('k-sets')._z||$('k-sets')._z!==zestSig(z)){const g=new Map,N=slo.zestawy.map((x,i)=>i).sort((a,b)=>slo.zestawy[b].d.localeCompare(slo.zestawy[a].d));N.forEach(i=>{const s=slo.zestawy[i].serie;g.has(s)?g.get(s).push(i):g.set(s,[i])});let n=z.size?1:0;
      const lata=a=>{const L=a.map(i=>slo.zestawy[i].d.slice(0,4)).sort(),[x,y]=[L[0],L[L.length-1]];return x===y?x:x+'–'+y},blok=(s,a,o,m,kr)=>`<details class="ser" data-s="${esc(s)}" ${(otwS.get(s)??o)?'open':''}><summary>${esc(s)}<small>${m}</small></summary><ul class="zk${kr?' krotka':''}">${a.map(i=>zestaw(i,z.get(i)||0,M)).join('')}</ul>${kr?`<button type="button" data-zw>Pokaż wszystkie: ${a.length}</button>`:''}</details>`;
      $('k-sets').innerHTML=(z.size?blok('Twoje zestawy',N.filter(i=>z.has(i)),true,String(z.size),z.size>(innerWidth<900?6:10)&&!otwS.get('*')):'')+[...g].sort((a,b)=>dodatkowa(a[0])-dodatkowa(b[0])).map(([s,a])=>{const ma=a.filter(i=>z.has(i)).length;return blok(s,a,n++<2,`${ile(a.length,'zestaw','zestawy','zestawów')}, ${lata(a)}${ma?`, masz karty z ${ma}`:''}`)}).join('');$('k-sets')._z=zestSig(z)}return}
  cenyList();wyniki=szukajKatalog();const gk=gdzieK(),kf=widokK[gk]!=='lista'&&!grK();$('k-view').hidden=grK();napisB('k-view',kf?'Lista':'Kafelki');$('k-view').dataset.w=kf?'kieszenie':'lista';$('k-custom').hidden=gk==='z';$('k-kol').hidden=gk!=='z'||grK();napisB('k-kol',$('kf-sort').value==='drogie'?'Numer':'Najdroższe');const R=szukajKatalog.r,zs=q.length>1&&$('kf-zestaw').value===''?Szukaj.zestawy(q,Szk.waga().zestaw).filter(x=>x.p>=1.5).map(x=>x.i):[];
  $('k-sets')._z='';$('k-sets').innerHTML=zs.length?`<ul class="zk">${zs.slice(0,8).map(i=>zestaw(i,z.get(i)||0,M)).join('')}</ul>`:'';
  $('k-info').innerHTML=wyniki.length?`<b>${ile(wyniki.length,'karta','karty','kart')}</b>${Szk.opis(R,q)}${gk!=='z'&&Ceny.zbiorczeZ()?`<small class="zrc">ceny: Cardmarket z ${dzien(Ceny.zbiorczeZ())}</small>`:''}`:'Nie ma takiej karty. Sprawdź numer albo zmień filtry.';
  $('k-grad-op').innerHTML=grK()?opisG('kup'):'';
  $('k-out').className=kf?'siatka':'list';$('k-out').innerHTML=wyniki.slice(0,ileK).map(i=>kf?kafelK(i,M,$('kf-zestaw').value!==''):wierszK(i,M)).join('');$('k-more').hidden=wyniki.length<=ileK}
const otwS=new Map;$('k-sets').addEventListener('toggle',e=>{const s=e.target.dataset?.s;if(s)otwS.set(s,e.target.open)},true);// które serie ktoś rozwinął albo zwinął
const zestSig=z=>[...z].join('|')||'0';
function resetK(){fx={dex:0,il:-1};$('q').value='';$('k-filters').querySelectorAll('select').forEach(x=>x.selectedIndex=0);ileK=60}
function pokazK(f){resetK();Object.assign(fx,f);if(f.z!==undefined)$('kf-zestaw').value=f.z;for(const d of['kd','dlg','kup','opl'])if($(d).open)$(d).close();const l=f.z!==undefined||!!f.dex||f.il>=0;if(tab==='katalog'){wpis(false,l);rysuj()}else{idz('katalog');if(l)oznaczL()}scrollTo(0,0)}
// wpis otwarty z odnośnika: „Zamknij” cofa tam, skąd ktoś wszedł; w pozostałych prowadzi do listy zestawów
const oznaczL=()=>{try{history.replaceState({...history.state,l:true},'')}catch{}};

/* ---------- album ---------- */
let db=null,album=[],zycz=[],obs=[],segr=[],sf='',fw='',zazn=null,stanA='czeka',widok=ls.get('widok')||'kieszenie',tab='start';
const WID=['start','album','katalog','zyczenia','statystyki','rzadkosci','radar','pokedex','sklep','gosc','wymiana','oferta'];const maZycz=k=>zycz.some(z=>z.karta===k);const nazwaS=id=>segr.find(x=>x.id===id)?.nazwa||'';
const hA=r=>{const i=poKluczu.get(r.karta),[a,b]=String(r.numer||'').split('/');return{n:slowa(r.nazwa),a:i!==undefined&&H[i]?H[i].a:' ',s:slowa([r.zestaw,r.miejsce,r.notatki,r.firma].join(' '))+(i!==undefined&&H[i]?H[i].s:''),d:i!==undefined&&H[i]?H[i].d:' ',no:nr(a),t:b?Number(b):0}};
function szukajAlbum(kazdyRodzaj,kazdyG){const tk=zapytanie($('q').value),v=i=>$('af-'+i).value,od=lb(v('od')),dd=lb(v('do'));
  let o=album.filter(r=>(!sf||r.segregator===sf)&&(!fw||kazdyRodzaj||(fw==='spr'?doSpr(r):rodz(r.wariant)[0]===fw))&&(v('status')==='mam'?r.status!=='sprzedana':!v('status')||r.status===v('status'))&&['jezyk','stan','zestaw','rzadkosc','miejsce'].every(k=>!v(k)||r[k]===v(k))&&!(od>0&&koszt(r)<od)&&!(dd!==null&&koszt(r)>dd)&&(!tk.length||pkt(hA(r),tk))&&(kazdyG||!v('grading')||r.status!=='sprzedana'&&gradE(r).w===v('grading')));
  const nn=(a,b)=>String(a.numer).localeCompare(String(b.numer),'pl',{numeric:true}),S={nowe:(a,b)=>String(b.dodano).localeCompare(String(a.dodano)),nazwa:(a,b)=>a.nazwa.localeCompare(b.nazwa,'pl')||nn(a,b),zestaw:(a,b)=>String(b.rok).localeCompare(String(a.rok))||a.zestaw.localeCompare(b.zestaw)||nn(a,b),koszt:(a,b)=>koszt(b)-koszt(a),wartosc:(a,b)=>(wartosc(b)?.zl||0)-(wartosc(a)?.zl||0),zakup:(a,b)=>String(b.data).localeCompare(String(a.data))};
  if(v('sort')==='grading'){const G=new Map(o.map(r=>[r,gradE(r)]));return o.sort((a,b)=>Grading.porownaj(G.get(a),G.get(b))||S.wartosc(a,b))}
  return o.sort(S[v('sort')]||S.nowe)}
const ocena=r=>r.firma?(r.firma+' '+(r.ocena||'')).trim():r.stan,cenaT=r=>r.cena==null&&!r.koszty?'bez ceny':zl(koszt(r));

function kieszen(r){const w=r.status==='sprzedana'?null:wartosc(r),k=zAlbumu(r);
  return`<button type="button" class="pocket" data-id="${esc(r.id)}" ${zazn?`aria-pressed="${zazn.has(r.id)}"`:''} aria-label="${esc([r.nazwa,r.numer,wariant(r.wariant)].filter(Boolean).join(' '))}"><span class="pic">${mini(r)}${obraz(k,{jez:r.jezyk})}${znakR(r.wariant,true)}</span><span class="op"><b>${esc(r.nazwa)}</b><span><small>${esc([String(r.numer).split('/')[0],ocena(r),r.jezyk!=='EN'&&r.jezyk].filter(Boolean).join(' '))}</small>${w?`<small class="cena num">${zl(w.zl)}</small>`:''}</span></span>${tab==='album'&&grA()?tagG(gradE(r)):r.status!=='kolekcja'?`<span class="tag">${STATUS[r.status]||''}</span>`:r.oddam===true?'<span class="tag">Na wymianę</span>':''}</button>`}
const pusta='<span class="pocket" aria-hidden="true"><span class="pic"></span></span>';
/* ---------- seria w albumie: także karty, których brakuje ---------- */
// serB: '' wszystkie numery, 'tak' tylko moje karty, 'nie' tylko brakujące. Pamiętam dwa pierwsze; „Brakuje” działa do zmiany serii.
// serO: seria z poprzedniego rysowania, serN: kolejność sprzed wejścia w serię, do przywrócenia po wyjściu
let serB=ls.get('seriaB')==='tak'?'tak':'',serO=-1,serN='';
const seriaI=()=>{const n=$('af-zestaw').value;return n&&kat?slo.zestawy.findIndex(z=>z.n===n):-1};
const bezSerii=()=>{$('af-zestaw').value='';if(serN){$('af-sort').value=serN;serN=''}serO=-1};
// Przy wejściu w serię karty ustawiają się według numerów, a po wyjściu wraca poprzednia kolejność, chyba że ktoś ją w tym czasie zmienił.
const poNumerach=()=>{const s=$('af-sort');if(s.value!=='zestaw'){serN=s.value;s.value='zestaw'}};
function ustawSerie(z){if(z===serO)return;const s=$('af-sort');if(serO<0&&s.value==='nowe')poNumerach();else if(z<0&&serN){if(s.value==='zestaw')s.value=serN;serN=''}if(serB==='nie')serB='';serO=z}
// Język, stan, koszt i rodzaj opisują konkretną sztukę, więc przy takim filtrze nie ma jak dobrać kart, których nie mam.
const filtrSzt=()=>!!fw||$('af-status').value!=='mam'||['jezyk','stan','miejsce','od','do','grading'].some(k=>$('af-'+k).value);
function brakujace(z){if(z<0||serB==='tak'||filtrSzt())return[];const M=mam(),tk=zapytanie($('q').value),rz=$('af-rzadkosc').value;
  return kartyZ(z).filter(i=>!M.has(klucz(i))&&(!rz||kat[i][4]===rz)&&(!tk.length||pkt(H[i],tk)))}
// w: moje egzemplarze, B: numery brakujących kart. Według numerów stoją razem, w każdej innej kolejności brakujące są na końcu.
const zBrakami=(w,B)=>{if(!B.length)return w;if($('af-sort').value!=='zestaw')return[...w,...B];const n=x=>typeof x==='number'?x:poKluczu.get(x.karta)??1e9;return[...w,...B].sort((a,b)=>n(a)-n(b))};
const PLUS='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
const plus=k=>zazn?'':`<button type="button" class="plus" data-add="${poKluczu.get(k.karta)}" aria-label="Dodaj ${esc(k.nazwa)} ${esc(k.numer)}">${PLUS}</button>`;
function kieszenB(i){const k=karta(i),c=cenaK(k);return`<div class="pocket brk"><button type="button" class="brk-k" data-i="${i}" ${zazn?'disabled':''} aria-label="${esc(`${k.nazwa} ${k.numer}, brakuje`)}"><span class="pic">${mini(k)}${obraz(k)}</span><span class="op"><b>${esc(k.nazwa)}</b><span><small>${esc(k.nr)}</small>${c?`<small class="cena num">${c}</small>`:''}</span></span></button><span class="brk-p">${plus(k)}</span></div>`}
const wierszB=i=>{const k=karta(i),c=cenaK(k);return`<li class="row brk"><span class="chip" style="--c:${kolor(k)}">${esc(k.nr)}${obraz(k)}</span><button type="button" class="txt" data-i="${i}"><b>${esc(k.nazwa)}</b><small>${esc([k.numer,k.rzadkosc].filter(Boolean).join(', '))}</small><small>${c?`brakuje, cena ${c}`:'brakuje'}</small></button><span class="acts">${plus(k)}</span></li>`};
// Pasek serii, z których mam karty (w otwartym segregatorze: tylko z tych, które w nim są). Pierwsza ta, z której mam najwięcej.
function paskiZ(z){const o=$('a-serie'),{M,z:Z}=moje(),S=new Set;if(kat)for(const r of album)if(r.status!=='sprzedana'&&(!sf||r.segregator===sf)){const i=poKluczu.get(r.karta);if(i!==undefined)S.add(kat[i][0])}if(z>=0)S.add(z);
  o.hidden=!S.size;const h=S.size?`<button type="button" data-se="" aria-pressed="${z<0}">Wszystkie serie</button>`+[...S].sort((a,b)=>(Z.get(b)||0)-(Z.get(a)||0)||slo.zestawy[b].d.localeCompare(slo.zestawy[a].d)).map(i=>`<button type="button" data-se="${i}" aria-pressed="${i===z}">${esc(slo.zestawy[i].n)} <b class="num">${Z.get(i)||0}/${ilZ[i]}</b></button>`).join(''):'';
  if(o._h!==h){const x=o.scrollLeft,b0=o._z;o._h=h;o._z=z;o.innerHTML=h;o.scrollLeft=x;const b=o.querySelector('[aria-pressed=true]');if(b&&b0!==z){const l=b.offsetLeft-o.offsetLeft,p=l+b.offsetWidth-o.clientWidth;if(l<x)o.scrollLeft=l-16;else if(p>x)o.scrollLeft=p+16}}
  const n=Z.get(z)||0,t=ilZ[z]||0,g=z<0?'':`<div class="zhead ser"><div class="kt"><h2>${esc(slo.zestawy[z].n)}</h2><p class="num"><b>${n} z ${t}</b>, ${esc(proc(n,t))}%</p></div>${pasek(n,t)}${n>=t?'<p>Masz każdą kartę z tej serii.</p>':filtrSzt()?'<p class="mut">Brakujące karty wrócą, gdy wyłączysz filtr, który dotyczy Twoich sztuk.</p>':`${(x=>x?`<p class="num">Brakujące karty kosztują ${x}.${Ceny.zbiorczeZ()?` <span class="mut">Ceny: Cardmarket z ${dzien(Ceny.zbiorczeZ())}.</span>`:''}</p>`:'')(resztaZ(kartyZ(z).filter(i=>!M.has(klucz(i)))))}<div class="seg caly">${[['','Wszystkie'],['tak','Mam'],['nie',`Brakuje ${t-n}`]].map(([v,l])=>`<button type="button" data-sb="${v}" aria-pressed="${serB===v}">${l}</button>`).join('')}</div>${Opl.guzik(z)}`}</div>`;
  if($('a-ser')._h!==g){$('a-ser')._h=g;$('a-ser').innerHTML=g}}
function filtryAlbumu(){const op=(id,all,vals,lab)=>{const e=$('af-'+id),old=e.value||start.af?.['af-'+id]||'';const h=`<option value="">${all}</option>`+vals.map(v=>`<option value="${esc(v)}">${esc(lab?lab(v):v)}</option>`).join('');if(e._h!==h){e._h=h;e.innerHTML=h;e.value=vals.includes(old)?old:''}};
  const u=k=>[...new Set(album.map(r=>r[k]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pl'));
  op('jezyk','Każdy',u('jezyk'),v=>JEZ[v]||v);op('stan','Każdy',Object.keys(STAN).filter(s=>album.some(r=>r.stan===s)));op('zestaw','Wszystkie',u('zestaw'));op('rzadkosc','Każda',u('rzadkosc'));op('miejsce','Wszystkie',u('miejsce'));
  $('dl-miejsce').innerHTML=u('miejsce').map(m=>`<option>${esc(m)}</option>`).join('')}
function liczby(){  const mm=album.filter(r=>r.status!=='sprzedana'),jest=stanA==='jest';$('stats').hidden=!jest||!album.length;
  if(jest){$('s-n').textContent=mm.length.toLocaleString('pl-PL');$('s-r').textContent=new Set(mm.map(r=>r.karta||r.nazwa+r.numer+r.zestaw)).size.toLocaleString('pl-PL');$('s-k').textContent=kurs&&suma(mm)?zl(suma(mm)):'–';filtryAlbumu()}}
const napisB=(id,t)=>{const e=$(id).querySelector('span');if(e.textContent!==t)e.textContent=t};
// liczba włączonych filtrów na przycisku, bo przy zwiniętym panelu nie widać, czemu brakuje kart
function znakF(p,L,plus){const n=L.filter(x=>$(p+'f-'+x).value).length+(plus?1:0),e=$(p+'-filt').querySelector('b');e.textContent=n||'';e.hidden=!n}
function paskiS(){$('a-segr').hidden=stanA!=='jest'||!segr.length&&!(zazn&&album.length);const n=id=>album.filter(r=>r.segregator===id&&r.status!=='sprzedana').length;$('a-segr').innerHTML=`<button type="button" data-sg="" aria-pressed="${!sf}">Wszystkie</button>`+segr.map(x=>`<button type="button" data-sg="${esc(x.id)}" aria-pressed="${sf===x.id}">${esc(x.nazwa)} (${n(x.id)})</button>`).join('')+'<button type="button" data-sgn>Nowy segregator</button>'+(sf?'<button type="button" class="link" data-sge>Zmień nazwę</button><button type="button" class="link" data-sgd>Usuń segregator</button>':'');
  $('zbar').hidden=!zazn;napisB('a-zazn',zazn?'Zakończ':'Zaznacz');if(zazn){$('z-ile').textContent='Zaznaczono '+zazn.size;const c=$('z-co').value,h=c==='wariant'?op({normal:'Standard',holo:'Holo',reverse:'Reverse holo'},(k,v)=>v):c==='segregator'?'<option value="">Bez segregatora</option>'+segr.map(x=>`<option value="${esc(x.id)}">${esc(x.nazwa)}</option>`).join(''):c==='oddam'?op({tak:'Oddaję',nie:'Zostawiam'},(k,v)=>v):op(c==='stan'?STAN:JEZ,(k,v)=>c==='stan'?`${k}: ${v}`:v);if($('z-sel')._h!==h){$('z-sel')._h=h;$('z-sel').innerHTML=h;$('z-sel').value=c==='wariant'?'holo':c==='segregator'?segr[0]?.id||'':c==='stan'?'NM':c==='oddam'?'tak':'EN'}$('z-wsz').textContent=zazn.size&&zazn.size>=szukajAlbum().length?'Odznacz wszystkie':'Zaznacz wszystkie';$('z-ok').disabled=!zazn.size}}
// Ile mam kart każdego rodzaju; naciśnięcie zostawia tylko ten rodzaj
function paskiR(){const L=szukajAlbum(true),n=new Map,GW={tak:0,moze:0},gz=$('af-grading').value;if(Grading.jest()&&kat)for(const r of szukajAlbum(false,true))if(r.status!=='sprzedana'){const w=gradE(r).w;if(w in GW)GW[w]++}
  const gv=gz in GW?gz:GW.tak?'tak':'moze';// gdy żadna karta nie jest pewna, przycisk pokazuje te na styk
for(const r of L){const x=rodz(r.wariant);n.set(x[0],[(n.get(x[0])?.[0]||0)+1,x[0]==='inna'?'Inne':x[1]])}const spr=kat?L.filter(doSpr).length:0,K=['std','holo','rev','inna','brak'].filter(k=>n.has(k));
  $('a-rodz').hidden=!L.length&&!(gz in GW)||seriaI()>=0&&K.length<2&&!fw&&!spr&&!GW[gv]&&gz!==gv;// w serii z jednym rodzajem kart nie ma czego wybierać
  $('a-rodz').innerHTML=(GW[gv]||gz===gv?`<button type="button" class="grw ${gv}" data-gr="${gv}" aria-pressed="${gz===gv}">${gv==='tak'?'Warto gradować':'Grading na styk'} <b class="num">${GW[gv]}</b></button>`:'')+K.map(k=>`<button type="button" data-fw="${k}" aria-pressed="${fw===k}">${n.get(k)[1]} <b class="num">${n.get(k)[0]}</b></button>`).join('')+(spr?`<button type="button" class="spr" data-fw="spr" aria-pressed="${fw==='spr'}">Do sprawdzenia <b class="num">${spr}</b></button>`:'')}
function rysujAlbum(){const o=$('a-out'),jest=stanA==='jest',zi=jest&&album.length?seriaI():-1;if(zi>=0)cenyList();ustawSerie(zi);$('a-rodz').hidden=true;paskiS();paskiZ(zi);pokazG();o.classList.toggle('seria',zi>=0);
  $('a-view').hidden=$('a-filt').hidden=$('a-zazn').hidden=$('a-wyslij').hidden=!album.length;napisB('a-view',widok==='lista'?'Kieszenie':'Lista');$('a-view').dataset.w=widok;znakF('a',['jezyk','stan','rzadkosc','miejsce','od','do'],$('af-status').value!=='mam');
  if(stanA==='brak'||stanA==='blad'){$('a-info').textContent='';o.innerHTML=brakA();return}
  if(!jest&&!album.length){o.innerHTML=arkusze([],1);return}
  if(!album.length){$('a-info').textContent='';o.innerHTML=`<div class="note"><h2>Kieszenie czekają na karty</h2><p>Pokaż kartę aparatowi, a strona ją rozpozna. Możesz też wpisać u góry nazwę i numer, np. Furret 136/189.</p><div class="sk-acts"><button type="button" class="hot" data-scan>Skanuj pierwszą kartę</button><button type="button" class="main" data-go="katalog">Szukaj w katalogu</button></div></div>`+arkusze([],1);return}
  if(fw==='spr'&&!album.some(doSpr))fw='';paskiR();
  const B=brakujace(zi),w=serB==='nie'&&zi>=0&&!filtrSzt()?[]:szukajAlbum(),s=suma(w.filter(r=>r.status!=='sprzedana')),ko=w.reduce((a,r)=>a+koszt(r),0),q=$('q').value.trim();
  $('a-info').innerHTML=w.length?`<b>${ile(w.length,'karta','karty','kart')}</b>${s?`, <span class="dl">wartość </span><span class="nw1">${zl(s)}</span>`:''}${ko?`, koszt ${zl(ko)}`:''}`:B.length?`<b>${ile(B.length,'brakująca karta','brakujące karty','brakujących kart')}</b>`:'';
  if(!w.length&&!B.length){const n=q&&kat?szukajKatalog().length*!szukajKatalog.r.bez:0;o.innerHTML=!q&&sf&&!album.some(r=>r.segregator===sf)?'<div class="note"><h2>Ten segregator jest pusty</h2><p>Wróć do wszystkich kart, naciśnij Zaznacz, wybierz karty i przenieś je tutaj.</p><button type="button" class="main" data-wsz>Pokaż wszystkie karty</button></div>':`<div class="note"><h2>${q?'Nie masz takiej karty':'Nic nie pasuje do filtrów'}</h2><p>${q?(n?`Pasujące karty w katalogu: ${n}.`:'Sprawdź pisownię albo numer.'):'Zmień status lub wyczyść pozostałe filtry.'}</p>${q?'<button type="button" class="hot" data-go="katalog">Szukaj w katalogu</button>':'<button type="button" class="main" data-clear>Wyczyść filtry</button>'}</div>`;return}
  const wstep=fw==='spr'?`<div class="note"><h2>Sprawdź rodzaj tych kart</h2><p>Istnieją w kilku rodzajach, a lista, z której je przeniosłeś, nie podawała, który masz. Wpisałem najzwyklejszy. Zaznacz karty, przy których się nie zgadza, i ustaw im właściwy rodzaj.</p><div class="sk-acts"><button type="button" class="hot" data-zrodz>Zaznacz i popraw</button><button type="button" class="main" data-sprok>Reszta się zgadza</button></div></div>`:grA()?opisG('mam'):'';
  const A=zBrakami(w,B);if(widok!=='lista')return wlozKieszenie(o,wstep,A);o.innerHTML=wstep+`<ul class="list">${A.map(r=>typeof r==='number'?wierszB(r):`<li class="row"><span class="chip" style="--c:${kolor(r)}">${esc(String(r.numer).split('/')[0])}${obraz(zAlbumu(r),{jez:r.jezyk})}</span><button type="button" class="txt" data-id="${esc(r.id)}"><b>${esc(r.nazwa)}</b><small>${esc([r.numer,r.zestaw,ocena(r),JEZ[r.jezyk]].filter(Boolean).join(', '))}</small><small>${znakR(r.wariant)} ${esc([wariant(r.wariant).split(', ').slice(1).join(', '),nazwaS(r.segregator),r.miejsce].filter(Boolean).join(', '))}</small></button><span class="end num">${grA()?tagG(gradE(r)):''}<small>${r.status==='sprzedana'?'zysk '+zl(zysk(r)):wartosc(r)?zl(wartosc(r).zl):'bez wyceny'}</small>${r.status!=='kolekcja'?`<span class="tag">${STATUS[r.status]||''}</span>`:''}</span></li>`).join('')}</ul>`}
const kiesz=x=>typeof x==='number'?kieszenB(x):kieszen(x);
// Gdy liczba kieszeni się nie zmienia, podmieniam tylko te, które wyglądają inaczej. Dzięki temu po dodaniu karty reszta strony nie mruga.
function wlozKieszenie(o,wstep,A){const K=A.map(kiesz),u=wstep+naKoszulce(),s=o._k;
  if(s&&s.u===u&&s.K.length===K.length&&o.firstElementChild===s.e){const P=o.querySelectorAll('.sheet>.pocket:not([aria-hidden])');K.forEach((h,i)=>{if(h!==s.K[i])P[i].outerHTML=h})}
  else o.innerHTML=wstep+arkusze(A);o._k={u,K,e:o.firstElementChild}}
// koszulka ma 4, 9 albo 16 kieszeni, zależnie od wybranej wielkości kart
const naKoszulce=()=>({duze:4,male:16}[document.documentElement.dataset.karty]||9);
function arkusze(w,min=0){const N=naKoszulce(),n=Math.max(min,Math.ceil(w.length/N/2));let h='';for(let i=0;i<n;i++){const a=w.slice(i*2*N,i*2*N+N),b=w.slice(i*2*N+N,i*2*N+2*N),s=x=>`<div class="sheet">${x.map(kiesz).join('')}${pusta.repeat(N-x.length)}</div>`;h+=`<div class="spread">${s(a)}<div class="spine" aria-hidden="true"><i></i><i></i><i></i></div>${b.length?s(b):`<div class="sheet duo">${pusta.repeat(N)}</div>`}</div>`}return h}
/* ---------- czy warto gradować ---------- */
// egzemplarz z albumu (gradE) albo karta z katalogu, którą można kupić (gradK); reguły liczenia są w grading.js
const naZlG=e=>(e>0?'+':e<0?'−':'')+Math.round(Math.abs(naZl(e))).toLocaleString('pl-PL')+' zł',okG=n=>Math.round(naZl(n)).toLocaleString('pl-PL')+' zł',pr=x=>Math.round(100*x)+'%';
const swiezyZ=i=>(Date.now()-Date.parse(slo.zestawy[kat[i][0]].d))/864e5<Grading.SWIEZY;
const rodzajG=(i,d)=>{const W=kat[i][8].map(v=>slo.warianty[v[0]].split('/')[0]);return d.rodzaj||karta(i).warianty[0]?.[0].split('/')[0]||W[0]||''};
function gradE(r){
  if(r.firma)return{w:'nie',czemu:`Ta sztuka ma już ocenę: ${ocena(r)}.`};
  if(r.stan&&!['MT','NM'].includes(r.stan))return{w:'nie',czemu:`Stan ${r.stan} nie daje szans na PSA 10.`};
  const i=kat?poKluczu.get(r.karta):undefined,d=i!==undefined&&Grading.dane(r.karta);if(!d)return{w:'brak'};
  if(r.jezyk&&r.jezyk!=='EN'&&!d.moje)return{w:'brak',czemu:'Ceny PSA mam tylko dla kart angielskich.'};
  if(!d.moje&&kat[i][8].length>1&&r.wariant&&r.wariant.split('/')[0]!==rodzajG(i,d))return{w:'brak',czemu:'Ceny PSA dotyczą innego rodzaju tej karty.'};
  return Grading.policz(d,cenaKarty(r.karta,r.cm,r.wariant)?.eur||d.s,true,!d.moje&&swiezyZ(i))}
function gradK(i){const d=Grading.dane(klucz(i));if(!d)return{w:'brak'};const v=karta(i).warianty.find(x=>x[1]);return Grading.policz(d,cenaKarty(klucz(i),v?.[1],v?.[0])?.eur||d.s,false,!d.moje&&swiezyZ(i))}
const grA=()=>!!$('af-grading').value||$('af-sort').value==='grading',grK=()=>!!$('kf-grading').value||$('kf-sort').value==='grading';
const tagG=g=>`<span class="tag grt g-${g.w}">${g.srednio!==undefined&&kurs?naZlG(g.srednio):g.w==='nie'?'Nie warto':'Brak danych'}</span>`;
function wierszG(i){const g=gradK(i),d=Grading.dane(klucz(i));return g.w==='brak'||!kurs?'<small>Brak danych PSA</small>':`<small class="grl"><b class="grt g-${g.w}">${Grading.NAZWY[g.w]} ${naZlG(g.srednio)}</b> surowa ${okG(g.surowa)}, PSA 10 ${okG(d.p10)}</small>`}
const zrodloG=()=>Grading.kiedy()?`<a href="https://www.pokeinvest.io" target="_blank" rel="noopener">Prices by PokeInvest</a>, dane z ${dzien(Grading.kiedy())}.`:'';
const opisG=co=>`<div class="note"><h2>${co==='mam'?'Co wysłać do gradingu':'Co kupić do gradingu'}</h2><p>Kwota to średni zysk na karcie po opłacie PSA, wysyłce i prowizji${co==='mam'?', w porównaniu ze sprzedażą bez oceny':''}. „Warto” wychodzi na plus także wtedy, gdy dziesiątek będzie o 30% mniej, a PSA 10 stanieje o 20%. ${zrodloG()}</p><button type="button" class="main" data-${co==='mam'?'grkup>Pokaż, co kupić':'grmam>Pokaż, co mam'}</button></div>`;
// filtr i kolejność widać dopiero wtedy, gdy są dane
function pokazG(){const j=Grading.jest();for(const p of['af','kf']){$(p+'-grading').closest('label').hidden=!j;const o=$(p+'-sort').querySelector('[value=grading]');o.hidden=o.disabled=!j}$('k-grad').hidden=!j||!kat;$('k-grad').setAttribute('aria-pressed',$('kf-grading').value==='tak')}
function kupG(tak){$('kf-grading').value=tak?'tak':'';$('kf-mam').value=tak?'nie':'';$('kf-sort').value=tak?'grading':''}
let grF=false;
function blokG(k,moj){
  const d=Grading.dane(k.karta),S=moj.map(r=>[r,gradE(r)]).sort((a,b)=>Grading.porownaj(a[1],b[1])),g=S[0]?.[1]||gradK(kdI),mam=S.length>0;
  const u='https://www.ebay.com/sch/i.html?_nkw='+encodeURIComponent(`pokemon ${k.nazwa.replace(/[♀♂]/g,'')} ${k.numer} PSA 10`)+'&LH_Sold=1&LH_Complete=1',l=Partner.link(u,'grading-'+k.karta);
  const liczby=d&&kurs?`<div class="grd"><span><small>PSA 10</small><b class="num">${okG(d.p10)}</b></span><span><small>PSA 9</small><b class="num">${okG(d.p9)}</b></span><span><small>Szansa na 10</small><b class="num">${pr(d.gem)}</b></span>${g.prog!==undefined?`<span><small>Próg zysku</small><b class="num">${g.prog>1?'nigdy':pr(g.prog)}</b></span>`:''}</div>`:'';
  const wynik=g.w==='brak'?g.czemu||'Nie znam cen PSA tej karty. Sprawdź je na eBayu i wpisz, a policzę opłacalność. Sprzedane aukcje eBay pokazuje po zalogowaniu.':g.czemu||`Średnio ${naZlG(g.srednio)} na karcie${mam?' w porównaniu ze sprzedażą bez oceny':', gdybyś ją kupił'}. Przy ostrożnym liczeniu ${naZlG(g.ostroznie)}, a gdy dostanie PSA 9: ${naZlG(g.dziewiatka)}.`;
  const uwagi=[g.malo&&'Mało sprzedaży PSA 10, więc cena jest niepewna.',g.swiezy&&'Zestaw ma mniej niż 4 miesiące, a ceny PSA nowych kart zwykle jeszcze spadają.'].filter(Boolean).join(' ');
  const form=grF?`<form id="gr-f" class="grform" novalidate><label>PSA 10 w euro<input id="gr-p10" inputmode="decimal" value="${d?.moje?String(d.p10).replace('.',','):''}"></label><label>PSA 9 w euro<input id="gr-p9" inputmode="decimal" value="${d?.moje?String(d.p9).replace('.',','):''}"></label><label>Szansa na 10, w %<input id="gr-gem" inputmode="decimal" value="${d?.moje?String(Math.round(1e3*d.gem)/10).replace('.',','):''}"></label><p id="gr-e" class="err" role="alert" hidden></p><div class="sk-acts"><button type="submit" class="main">Policz</button><button type="button" data-grf="nie">Anuluj</button></div></form>`:`<div class="sk-acts"><button type="button" data-grf="tak">${d?.moje?'Zmień moje dane':'Wpisz własne ceny'}</button>${d?.moje?'<button type="button" data-gru>Usuń moje dane</button>':''}<a class="btn" href="${esc(l.href)}" target="_blank" rel="${l.reklama?'sponsored noopener':'noopener'}">eBay: sprzedane PSA 10${l.reklama?REK:''}</a></div>`;
  const zw=g.w==='brak'&&!d&&!grF;return`${zw?'<details class="gr grz"><summary>Czy warto gradować?</summary>':'<div class="gr"><h3>Czy warto gradować?</h3>'}<p class="grs"><b class="grt g-${g.w}">${Grading.NAZWY[g.w]}</b> ${esc(wynik)}</p>${liczby}${uwagi?`<p class="mut">${uwagi}</p>`:''}${form}${d&&g.w!=='brak'?`<details><summary>Zanim wyślesz</summary><ul><li>Ramka z przodu równa: najwyżej 55 do 45 w obie strony.</li><li>Rogi ostre, bez białych punktów, także z tyłu.</li><li>Brzegi bez otarć i odprysków.</li><li>Powierzchnia bez rys i wgnieceń. Obejrzyj ją pod lampą, pod kątem.</li></ul><p class="mut">Jedna wada zwykle oznacza PSA 9.${g.koszt?` Liczę opłatę PSA ${euro(g.koszt-Grading.WYSYLKA)}, wysyłkę ${euro(Grading.WYSYLKA)} na kartę i ${pr(Grading.PROWIZJA)} prowizji, bez podatków.`:''} To rachunek, a nie porada.</p></details>`:''}${d?.moje?'<small class="mut">Ceny PSA wpisane przez Ciebie.</small>':d?`<small class="mut">${zrodloG()}</small>`:''}${zw?'</details>':'</div>'}`}
function zapiszG(){const p10=lb($('gr-p10').value),p9=lb($('gr-p9').value),gem=lb($('gr-gem').value.replace('%','')),b=t=>{$('gr-e').textContent=t;$('gr-e').hidden=false};
  if(!(p10>0)||!(p9>0))return b('Wpisz obie ceny w euro, np. 120.');if(!(gem>0&&gem<=100))return b('Wpisz, ile procent kart dostaje dziesiątkę, od 1 do 100.');
  Grading.zapiszMoje(ls,karta(kdI).karta,{p10,p9,gem:gem/100});grF=false;document.activeElement?.blur();rysujKarte();poZmianie()}
const IKR='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21v-5h5v5M9.5 21V10h5v11M16 21v-8h5v8M12 1.8l1.1 2.2 2.4.4-1.75 1.7.4 2.4L12 7.4 9.85 8.5l.4-2.4L8.5 4.4l2.4-.4z"/></svg>';
/* ---------- widoki: start, życzenia, statystyki, Pokédex, strona karty ---------- */
const REG=[['Kanto',1,151],['Johto',152,251],['Hoenn',252,386],['Sinnoh',387,493],['Unova',494,649],['Kalos',650,721],['Alola',722,809],['Galar i Hisui',810,905],['Paldea',906,1025]];
let reg=-1;
const mamTeraz=()=>album.filter(r=>r.status!=='sprzedana');
const brakA=()=>stanA==='brak'?'<div class="note" style="margin-top:14px"><h2>Nie mogę zapisać albumu</h2><p>Przeglądarka blokuje zapis danych, np. w trybie prywatnym. Otwórz stronę w zwykłej karcie Chrome. Katalog działa bez tego.</p></div>':'';
const wroc='<button type="button" data-wroc>Wróć</button>';
// Najcenniejsze karty z albumu, każda raz; gdy cen jeszcze nie ma, ostatnio dodane
function najcenniejsze(mm,n){const b=new Set,L=mm.map(r=>[r,wartosc(r)?.zl||0]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]).map(x=>x[0]),D=[...mm].sort((a,b)=>String(b.dodano).localeCompare(String(a.dodano)));return[...L,...D].filter(r=>{const k=r.karta||r.id;return!b.has(k)&&b.add(k)}).slice(0,n)}
function okladkaStart(o,mm){const w=suma(mm),z=w?zmianaWartosci(w):'',k=mm.reduce((s,r)=>s+koszt(r),0),zs=moje().z.size,nz=Wyglad.wczytaj().nazwa;
  okladka(o,najcenniejsze(mm,7).map(r=>({k:zAlbumu(r).karta?{...zAlbumu(r),numer:r.numer}:r,a:`data-id="${esc(r.id)}"`,jez:r.jezyk,w:r.wariant})),`<div class="kt"><div><p>${esc(nz||'Wartość albumu')}</p><strong class="num">${w?zl(w):'–'}</strong></div><button type="button" class="hot" data-wyslij>Wyślij znajomemu</button></div><p class="num">${ile(mm.length,'karta','karty','kart')}${zs?` z ${ile(zs,'zestawu','zestawów','zestawów')}`:''}${z?`, ${z}`:''}${k&&w?`, kupione za ${zl(k)}`:''}</p><p class="num">W tym ${esc(ileRodz(mm))}</p>`)}
// Pierwsza wizyta: karty z najnowszego zestawu i od razu skaner
function okladkaPusta(o){const i=kat&&slo.zestawy.map((x,i)=>i).filter(i=>slo.zestawy[i].sid&&kartyZ(i).length>60).sort((a,b)=>slo.zestawy[b].d.localeCompare(slo.zestawy[a].d))[0];
  okladka(o,kat&&i>=0?zKat(ladne(kartyZ(i),7)):[],`<h2>Ile są warte Twoje karty?</h2><p>Pokaż kartę aparatowi. Strona ją rozpozna, poda cenę i wpisze do albumu.</p><div class="sk-acts"><button type="button" class="hot" data-scan>Skanuj pierwszą kartę</button><button type="button" class="x" data-tab="katalog">Przejrzyj zestawy</button></div>`)}
function rysujStart(){const O=$('start');if(O.children.length!==2)O.innerHTML='<div></div><div></div>';const o=O.lastElementChild,x=[...o.querySelectorAll('.reel')].map(e=>e.scrollLeft),{z}=moje(),mm=mamTeraz(),d=new Date,mies=mm.filter(r=>String(r.dodano).slice(0,7)===dzis().slice(0,7)).length;
  const zs=kat?(z.size?[...z.keys()].sort((a,b)=>z.get(b)/ilZ[b]-z.get(a)/ilZ[a]):slo.zestawy.map((s,i)=>i).filter(i=>!dodatkowa(slo.zestawy[i].serie)).sort((a,b)=>slo.zestawy[b].d.localeCompare(slo.zestawy[a].d))).slice(0,6):[];
  const dod=[...mm].sort((a,b)=>String(b.dodano).localeCompare(String(a.dodano))).slice(0,15),dx=kat?mojeDex().size:0,sp=album.filter(r=>r.status==='sprzedam'||r.status==='wystawiona').length;
  const top=mm.map(r=>[r,wartosc(r)?.zl||0]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]).slice(0,12).map(x=>x[0]),bez=mm.filter(r=>!wartosc(r)).length,ok=kat?okazje():[],odB=!kat?1e9:Math.min(...slo.zestawy.map(z=>Oferty.od(z.id,'booster')||1e9));noweOferty();
  const noweAl=potaniale().filter(w=>w.alarm.nowy),nZ=zycz.length+obs.length;
  if(mm.length)okladkaStart(O.firstElementChild,mm);else if(stanA!=='czeka')okladkaPusta(O.firstElementChild);
  o.innerHTML=brakA()+(stanA==='jest'&&!album.length?'<p class="mut" style="margin:14px 0 0">Masz kopię albumu? Wczytasz ją w menu Więcej.</p>':'')
    +(mm.length?`<p class="mut stanc"><span id="w-stan" role="status">${pobieram?`Pobieram ceny: ${pobieram.ok} z ${pobieram.wsz.size}…`:opisCen().replace(/\.?$/,'.')}</span>${bez&&!pobieram?` Bez ceny: ${ile(bez,'karta','karty','kart')}.`:''}</p>`:'')
    +`<nav class="skroty${mm.length?'':' dwa'}" aria-label="Skróty">${mm.length?`<button type="button" data-tab="statystyki"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17l6-6 4 4 8-9M15 6h6v6"/></svg><b>Statystyki</b><small>Wartość, wzrosty i spadki, postęp zestawów</small></button>${Wym.naStart()}`:''}<button type="button" data-tab="rzadkosci">${IKR}<b>Rzadkości</b><small>${mm.length?'Które karty drożeją i które z nich masz':'Zobacz, które karty drożeją najmocniej'}</small></button><button type="button" data-tab="radar">${IKT}<b>Radar</b><small>Filtry i wykresy: które karty rosną i na jak długo</small></button></nav>`
    +(noweAl.length?`<div class="h"><h2>Potaniało z Twojej listy</h2></div><ul class="ok">${noweAl.slice(0,3).map(wierszAl).join('')}</ul>`:'')
    +(top.length>2?`<div class="h"><h2>Najcenniejsze</h2><button type="button" class="wiec" data-naj>Cała lista</button></div><div class="reel">${top.map(kieszen).join('')}</div>`:'')
    +(dod.length?`<div class="h"><h2>Ostatnio dodane</h2><button type="button" class="wiec" data-tab="album">Cały album</button></div>${mies?`<p class="mut" style="margin:-4px 0 8px">W tym miesiącu ${ile(mies,'nowa karta','nowe karty','nowych kart')}</p>`:''}<div class="reel">${dod.map(kieszen).join('')}</div>`:'')
    +`<div class="h"><h2>${z.size?'Twoje zestawy':'Najnowsze zestawy'}</h2><button type="button" class="wiec" data-tab="katalog">Wszystkie</button></div>`+(kat?`<ul class="zk">${zs.map(i=>zestaw(i,z.get(i)||0)).join('')}</ul>`:`<p>${katErr||'Wczytuję katalog…'}</p>`)
    +znajomiHtml()+`<div class="h"><h2>Przeglądaj</h2></div><div class="tiles prz"><button type="button" data-tab="sklep"><b>Zakupy</b><small>${odB<1e9?`Booster od ${zl(odB)}${ok.length?`, ${ile(ok.length,'okazja','okazje','okazji')} do ${Math.round(ok[0].taniej*100)}% taniej`:''}`:'Boostery, boxy i koszulki'}</small></button><button type="button" data-tab="zyczenia"><b>Lista życzeń</b><small>${nZ?`Pilnuję cen: ${ile(nZ,'rzecz','rzeczy','rzeczy')}`:'Dam znać, gdy coś potanieje'}</small></button>${mm.length?'':'<button type="button" data-tab="wymiana"><b>Wymiana</b><small>Podwójne karty za brakujące, za darmo</small></button>'}<button type="button" data-tab="pokedex"><b>Pokédex</b><small>${kat?`${dx} z 1025 Pokémonów`:'Które Pokémony już masz'}</small></button><button type="button" ${segr.length||!album.length?'data-tab="album"':'data-sgn'}><b>Segregatory</b><small>${segr.length?ile(segr.length,'segregator','segregatory','segregatorów'):'załóż pierwszy'}</small></button><button type="button" data-sprz><b>Do sprzedania</b><small>${ile(sp,'karta','karty','kart')}</small></button><button type="button" class="cal" data-wyglad><b>Dopasuj wygląd</b><small>Kolor okładki, wielkość kart, nazwa albumu</small><span class="kropki" aria-hidden="true">${Object.keys(Wyglad.OKLADKI).map(k=>`<i data-okladka="${k}"></i>`).join('')}</span></button></div>`;
  o.querySelectorAll('.reel').forEach((e,i)=>e.scrollLeft=x[i]||0)}
const cenaZ=z=>{const c=cenaKarty(z.karta,z.cm);if(!c||!kurs)return'';const w=naZl(c.eur);return`<small class="cena num">teraz ${zl(w)}${c.dol?', cena z USA':''}${z.maks&&w<=z.maks?', <b style="display:inline;font-size:14px;color:var(--ink)">w Twoim limicie</b>':''}</small>`};
function rysujZyczenia(){const o=$('zyczenia');if(o.contains(document.activeElement)&&document.activeElement.tagName==='INPUT')return;if(potaniale().length)przeczytane();
  const M=mam(),q=$('q').value.trim(),tk=zycz.length+obs.length?zapytanie(q):[],w=zycz.filter(z=>!tk.length||pkt(hA(z),tk)),wo=obs.filter(z=>!tk.length||pkt({n:slowa(z.nazwa),a:' ',s:slowa(z.numer),d:' ',no:'',t:0},tk)),s=zycz.reduce((a,z)=>a+(M.has(z.karta)?0:z.maks||0),0),nK=tk.length&&!w.length&&!wo.length&&kat?szukajKatalog().length*!szukajKatalog.r.bez:0;
  o.innerHTML=brakA()+naglZak()+(stanA==='jest'?panelPow():'')+(tk.length&&!w.length&&!wo.length?`<div class="note"><h2>Nie ma tego na liście życzeń</h2><p>${nK?`Pasujące karty w katalogu: ${nK}.`:'Sprawdź pisownię albo numer.'}</p><button type="button" class="hot" data-go="katalog">Szukaj w katalogu</button></div>`:'')+(wo.length?`<div class="h"><h2>Boostery i boxy</h2></div><ul class="list">${wo.map(wierszP).join('')}</ul>`:'')+(w.length&&wo.length?'<div class="h"><h2>Karty</h2></div>':'')+(w.length?`<p style="margin:0 0 10px"><b>${ile(w.length,'karta','karty','kart')}</b>${s?`, budżet na brakujące ${zl(s)}`:''}</p><ul class="list">${w.map(z=>`<li class="row wish"><span class="chip" style="--c:${kolor(z)}">${esc(z.nr)}${obraz(zAlbumu(z))}</span><button type="button" class="txt" data-k="${esc(z.karta)}"><b>${esc(z.nazwa)}</b><small>${esc([z.numer,z.zestaw,z.rok].filter(Boolean).join(', '))}</small><small>${M.has(z.karta)?'<b style="font-size:14px;color:var(--ink)">już masz tę kartę</b>':esc(z.rzadkosc||'')}</small>${cenaZ(z)}${z.alarm&&!M.has(z.karta)?`<small class="tan">${esc(Alerty.opis(z))}</small>`:''}</button><span class="acts"><label>Zapłacę do<input inputmode="decimal" data-mx="${esc(z.id)}" value="${z.maks==null?'':String(z.maks).replace('.',',')}" placeholder="zł" aria-label="Maksymalna cena: ${esc(z.nazwa)}"></label>${cmZ(z.karta)}<button type="button" class="hot" data-kup="${esc(z.karta)}">Mam ją</button><button type="button" data-zu="${esc(z.id)}">Usuń</button></span></li>`).join('')}</ul>`:stanA==='jest'&&!obs.length&&!zycz.length?'<div class="note"><p>Naciśnij serce przy karcie w katalogu albo „Obserwuj cenę” przy boosterze. Trafią tutaj, a ja dam znać, gdy potanieją.</p><div class="sk-acts"><button type="button" class="main" data-tab="katalog">Otwórz katalog</button><button type="button" class="main" data-tab="sklep">Boostery i boxy</button></div></div>':'')}
const mojeDex=()=>{const m=new Map;for(const[k,n]of mam()){const i=poKluczu.get(k);if(i!==undefined)for(const d of kat[i][9]||[])m.set(d,(m.get(d)||0)+n)}return m};
function rysujDex(){const o=$('pokedex');if(!kat){o.innerHTML='<p>Wczytuję katalog…</p>';return}const D=mojeDex(),q=slowa($('q').value).trim(),N=slo.pokedex,typ=rysujDex.t??=(()=>{const t=[];for(const c of kat)for(const d of c[9]||[])t[d]??=c[6];return t})();
  const kom=d=>`<button type="button" class="pk ${D.has(d)?'on':''}" style="--c:${KOL[typ[d]]||KOL.Colorless}" data-d="${d}"><span>${esc(N[d-1])}</span><small>nr ${d}${D.has(d)?', masz '+D.get(d):''}</small></button>`;
  if(q||reg>=0){const L=[];const[,a,b]=q?[0,1,1025]:REG[reg];for(let d=a;d<=b;d++)if(!q||slowa(N[d-1]).includes(' '+q)||String(d)===q)L.push(d);const n=L.filter(d=>D.has(d)).length;
    o.innerHTML=`<div class="h"><h2>${q?'Pokédex':REG[reg][0]}</h2><button type="button" data-reg="-1">Regiony</button></div><p style="margin:0 0 10px"><b>${n} z ${L.length}</b>${L.length?'':'. Nie ma takiego Pokémona.'}</p><div class="dexg">${L.slice(0,200).map(kom).join('')}</div>`;return}
  const w=(l,a,b,i)=>{let n=0;for(let d=a;d<=b;d++)n+=D.has(d);const t=b-a+1;return i<0?`<div class="zhead"><p><b>${n} z ${t}</b> Pokémonów, ${esc(proc(n,t))}%</p>${pasek(n,t)}</div>`:`<li><button type="button" class="zest" data-reg="${i}" style="grid-template-columns:1fr auto"><span><b>${l}</b>${pasek(n,t)}</span><span class="num"><b>${esc(proc(n,t))}%</b><small>${n}/${t}</small></span></button></li>`};
  o.innerHTML=`<div class="h"><h2>Pokédex</h2>${wroc}</div>`+w('',1,1025,-1)+`<ul class="zl">${REG.map((r,i)=>w(r[0],r[1],r[2],i)).join('')}</ul>`}
/* ---------- statystyki ---------- */
let okS=Staty.OKRES[ls.get('okresS')]?ls.get('okresS'):'mies',jedS='zl',pzO=-1,pzW=false,wyk={co:'karty',jak:'dodane',k:-1},stZ='toku',hist={stan:'',ile:0,z:0};
// Historia cen kart z albumu: pierwszy raz do roku wstecz, potem tylko brakujące dni, najwyżej dwa razy na dobę
async function dociagnijHistorie(){
  if(!db||!kat||hist.stan||!navigator.onLine)return;const dz=nrDnia(Date.now()),T=new Map;
  for(const r of mamTeraz()){const i=poKluczu.get(r.karta),c=i!==undefined&&slo.zestawy[kat[i][0]].sid&&db.daj('ceny',r.karta);if(!c)continue;
    const p={id:r.karta,rev:/^reverse/.test(r.wariant||'')};if(!Historia.swieza(c)||!c.d[p.rev?'r':'n'])T.set(Historia.kluczProsby(p),{...p,dni:Historia.zostalo(c,p.rev,dz)})}
  if(!T.size)return;const L=[...T.values()].sort((a,b)=>b.dni-a.dni);hist={stan:'trwa',ile:0,z:L.length};stanHist();
  try{for(let i=0;i<L.length;i+=40){if(i>=800)await new Promise(ok=>setTimeout(ok,2200));const P=L.slice(i,i+40),m=await Historia.pobierz(P,P[0].dni),Z=new Map;
      for(const p of P){const c=Z.get(p.id)||db.daj('ceny',p.id);if(!c)continue;const k=p.rev?'r':'n';const d=c.d?.w===Historia.WERSJA?c.d:{};Z.set(p.id,{...c,d:{...d,w:Historia.WERSJA,t:Date.now(),[k]:Historia.polacz(d[k],m.get(Historia.kluczProsby(p)),dz)}})}
      hist.ile=Math.min(L.length,i+40);if(hist.ile===L.length)hist.stan='';await db.wsad([...Z].map(([id,c])=>['zapisz','ceny',id,c]));stanHist()}hist.stan=''}
  catch{hist.stan='blad';if(tab==='statystyki')rysujStat()}}
const opisHist=()=>hist.stan==='trwa'?`Pobieram historię cen: ${hist.ile} z ${hist.z}…`:hist.stan==='blad'?'Nie udało się pobrać historii cen. Pokazuję to, co już mam. <button type="button" class="wiec" data-hist>Spróbuj ponownie</button>':'';
function stanHist(){const e=$('st-hist');if(e){e.innerHTML=opisHist();e.hidden=!hist.stan}}
function daneStat(){const dz=nrDnia(Date.now()),PK=new Map,K=[],G=new Map,PZ=new Map;
  const pkty=(r,eur)=>{const rev=/^reverse/.test(r.wariant||''),k=r.karta+(rev?'|r|':'|n|')+(r.cm||0);if(!PK.has(k))PK.set(k,Historia.punkty(db?.daj('ceny',r.karta),rev,eur).map(([d,e])=>[d,naZl(e)]));return[k,PK.get(k)]};
  for(const r of album){const sp=r.status==='sprzedana';if(sp&&!r.dataS)continue;const od=nrDnia(r.dodano||r.data||Date.now()),ko=sp?Math.max(od,nrDnia(r.dataS)):Infinity,w=wartosc(r),i=poKluczu.get(r.karta);
    if(i!==undefined){const z=kat[i][0],m=PZ.get(z)||PZ.set(z,new Map).get(z);m.set(r.karta,[...m.get(r.karta)||[],[od,ko]])}
    const c=r.karta&&!r.firma?cenaKarty(r.karta,r.cm,r.wariant):null,[k,p]=c&&kurs?pkty(r,c.eur):['',[]],m=Ceny.STAN_M[r.stan]??1;
    K.push({od,do:ko,teraz:w?.zl||0,stala:!!w?.reczna,p:!w||w.reczna?[]:m===1?p:p.map(([d,v])=>[d,v*m])});
    if(c&&kurs&&!sp){const g=G.get(k);if(g)g.n++;else G.set(k,{r,n:1,teraz:naZl(c.eur),p,podbita:Ceny.podbita(c),low:c.low})}}
  return{dz,K,G:[...G.values()],PZ}}
const zlZ=n=>(n<0?'−':'+')+zl(Math.abs(n)),prZ=x=>(x<0?'−':'+')+(Math.abs(x)*100).toLocaleString('pl-PL',{maximumFractionDigits:Math.abs(x)<.1?1:0})+'%',strz=n=>`<i class="str ${n<0?'s-dol':'s-gora'}" aria-hidden="true"></i>`;
const osZl=(t,k)=>t.toLocaleString('pl-PL',k<1?{minimumFractionDigits:2,maximumFractionDigits:2}:{maximumFractionDigits:k%1?1:0})+' zł';
function sekWart(S){const W=kurs?Staty.wartosci(S.K,okS,S.dz):null;
  if(!W||!W.V1)return`<div class="zhead"><p>${kurs?'Wartość policzę, gdy pobiorę ceny kart.':'Czekam na kurs euro, żeby policzyć wartość.'}</p></div>`;
  const d=W.V1-W.V0,mlody=W.A0>W.s,D=Staty.data,te=W.nNowe===0&&W.nSprz===0,B=W.B[0],zc=B&&B[1]?W.V1/B[1]-1:0;
  const serie=[{kl:'sa',n:'Twój album',p:W.A},...(te?[]:[{kl:'sb',n:'Dzisiejsze karty po dawnych cenach',p:W.B}])],dni=new Set(serie.flatMap(s=>s.p.map(x=>x[0]))).size;
  return`<div class="zhead sw"><div><p>Wartość albumu</p><strong class="num">${zl(W.V1)}</strong>${W.A0===S.dz?'<p class="zm">Pierwsze karty dodane dzisiaj.</p>':W.A0<S.dz?`<p class="num zm">${Math.abs(d)<.01?`Bez zmian od ${D(W.s)}`:`${strz(d)}<b>${zlZ(d)}</b> ${mlody?`od pierwszej karty, ${D(W.A0)}`:`${W.V0?`(${prZ(d/W.V0)}) `:''}od ${D(W.s)}`}`}</p>`:''}</div>
      <dl class="num">${W.nNowe?`<dt>Nowe karty: ${W.nNowe.toLocaleString('pl-PL')}</dt><dd>${zlZ(W.nowe)}</dd>`:''}${W.nSprz?`<dt>Sprzedane: ${W.nSprz.toLocaleString('pl-PL')}</dt><dd>${zlZ(-W.sprzedane)}</dd>`:''}<dt>Zmiany cen${mlody?' od dodania kart':''}</dt><dd>${Math.abs(W.ceny)<.005?'0,00 zł':zlZ(W.ceny)}</dd></dl></div>`
    +(dni>1?Staty.liniowy('wart',{serie,f:zl,os:osZl,opis:'Wartość albumu w czasie'},{esc}):`<p class="mut">${hist.stan==='trwa'?'Wykres pojawi się za chwilę, gdy pobiorę historię cen.':'Wykres pojawi się jutro, gdy poznam drugi dzień cen.'}</p>`)
    +(B&&!te?`<p class="wn">${W.s-W.od>3&&hist.stan!=='trwa'?`Wykres zaczyna się ${D(W.s)}, bo od wtedy znam ceny większości Twoich kart. `:''}Dzisiejsze karty kosztowały ${D(B[0])} ${zl(B[1])}. ${Math.abs(zc)<.005?'Ich ceny prawie się nie zmieniły.':`Od tego dnia ich ceny ${zc>0?'wzrosły':'spadły'} o ${prZ(Math.abs(zc)).slice(1)}.`}</p>`:'')}
function sekRuchy(S){if(!kurs)return'';const R=Staty.ruchy(S.G,okS,S.dz,jedS),D=Staty.data;
  const w=({g,s,bylo,r,pr})=>{const k=g.r,rd=rodz(k.wariant)[1];return`<li><button type="button" class="rw" data-k="${esc(k.karta)}"><span class="chip" style="--c:${kolor(k)}">${esc(k.nr)}${obraz(zAlbumu(k),{jez:k.jezyk})}</span><span class="n"><b>${esc(k.nazwa)}</b><small>${esc([k.numer,k.zestaw,rd,g.n>1?`masz ${g.n}`:''].filter(Boolean).join(', '))}</small><small class="num">z ${zl(bylo)} na ${zl(g.teraz)}</small></span><span class="${r<0?'w-dol':'w-gora'}">${Staty.iskra(g.p,s,S.dz,g.teraz)}</span><span class="v num"><b>${strz(r)}${jedS==='proc'?prZ(pr):zlZ(r)}</b><small>${jedS==='proc'?zlZ(r):prZ(pr)}</small></span></button></li>`};
  const li=(t,L,brak)=>`<div><h3>${t}</h3>${L.length?`<ul class="rws">${L.map(w).join('')}</ul>`:`<p class="mut">${brak}</p>`}</div>`;
  return`<div class="h zaw"><h2>Największe zmiany cen</h2><div class="seg"><button type="button" data-stj="zl" aria-pressed="${jedS==='zl'}">W złotych</button><button type="button" data-stj="proc" aria-pressed="${jedS==='proc'}">W procentach</button></div></div>`
    +(R.n?`<p class="mut pod-h">Cena jednej sztuki, ${R.pelny?`od ${D(R.od)}`:`od pierwszej znanej ceny, najwcześniej od ${D(R.od)}`}.${jedS==='proc'?' Bez kart tańszych niż 2 zł.':''}</p><div class="dwie">${li('Podrożały najbardziej',R.gora,'Żadna karta nie podrożała o więcej niż 10 groszy.')}${li('Potaniały najbardziej',R.dol,'Żadna karta nie potaniała o więcej niż 10 groszy.')}</div>`
      :`<p class="mut">${hist.stan==='trwa'?'Pobieram historię cen Twoich kart…':'Pokażę tu zmiany, gdy ceny Twoich kart ruszą o co najmniej 10 groszy.'}</p>`)
    +(R.pominiete.length?`<p class="mut mal pod-l">Bez kart, którym średnią podbiła pojedyncza droga sprzedaż: ${R.pominiete.slice(0,4).map(g=>`${esc(g.r.nazwa)} ${esc(g.r.numer)} (oferty od ${zl(naZl(g.low))})`).join(', ')}${R.pominiete.length>4?` i ${R.pominiete.length-4} więcej`:''}.</p>`:'')}
function sekZest(S,M,z){const od=Object.fromEntries(Object.keys(Staty.OKRES).map(o=>[o,Staty.poczatek(o,S.dz)])),Z=[...z].map(([i,n])=>{const P=S.PZ.get(i)||new Map;return{i,n,t:ilZ[i],P,b:Staty.miales(P,od[okS])}}),tw=Z.filter(x=>x.n<x.t),kp=Z.filter(x=>x.n>=x.t),lz=(stZ==='toku'?tw:kp).sort((a,b)=>(b.n-b.b)-(a.n-a.b)||b.n/b.t-a.n/a.t),np=Z.reduce((s,x)=>s+Math.max(0,x.n-x.b),0),pr=(n,t)=>proc(n,t)+'%';
  const wiersz=x=>{const s=slo.zestawy[x.i],kI=naKafelek(x.i,M),k=kI!==undefined&&karta(kI),d=x.n-x.b,otw=pzO===x.i,kup=kup1(x.i);
    return`<li class="pz${otw?' otw':''}"><button type="button" data-pz="${x.i}" aria-expanded="${otw}"><span class="chip" style="--c:${k?kolor(k):KOL.Colorless}">${esc(skrot(s))}${k?obraz(k):''}</span><span class="n"><b>${esc(s.n)}</b><span class="pas pp"><i style="width:${x.b?Math.max(1.5,100*Math.min(x.b,x.n)/x.t):0}%"></i>${d>0?`<i class="nw" style="width:${Math.max(1.5,100*d/x.t)}%"></i>`:''}</span><small class="num">${d>0?`było ${pr(x.b,x.t)}, przybyło ${ile(d,'karta','karty','kart')}`:d<0?`ubyło ${ile(-d,'karta','karty','kart')}`:'bez zmian'}</small></span><span class="v num"><b>${esc(pr(x.n,x.t))}</b><small>${x.n} z ${x.t}</small></span></button>`
      +(otw?`<div class="pzo"><table class="tb num"><tr><th></th><th>Było</th><th>Jest</th><th>Przybyło</th></tr>${Object.entries(Staty.OKRES).map(([o,[l]])=>{const b=Staty.miales(x.P,od[o]);return`<tr><td>${l}</td><td>${pr(b,x.t)}</td><td>${pr(x.n,x.t)}</td><td>${x.n>=b?'+':'−'}${ile(Math.abs(x.n-b),'karta','karty','kart')}</td></tr>`}).join('')}</table>${Staty.liniowy('zest',{serie:[{kl:'sa',n:'Karty',sch:true,p:Staty.schodki(x.P,od[okS],S.dz)}],f:v=>`${ile(v,'karta','karty','kart')}, ${pr(v,x.t)}`,os:t=>t.toLocaleString('pl-PL'),opis:'Liczba kart z zestawu '+s.n,odZera:true,max:x.t},{esc})}
        <div class="sk-acts"><button type="button" class="main" ${x.n<x.t?'data-brakz':'data-z'}="${x.i}">${x.n<x.t?`Zobacz, czego brakuje: ${x.t-x.n}`:'Zobacz zestaw'}</button>${kup&&x.n<x.t?`<button type="button" data-kupz="${x.i}" data-skad="statystyki">Boostery zestawu${odZ(x.i)}</button>`:''}</div></div>`:'')+'</li>'};
  const L=pzW?lz:lz.slice(0,6);let zn=0;for(const key of M.keys())zn+=poKluczu.has(key);
  return`<div class="h zaw"><h2>Postęp w zestawach</h2><div class="seg"><button type="button" data-stz="toku" aria-pressed="${stZ==='toku'}">W toku ${tw.length}</button><button type="button" data-stz="pelne" aria-pressed="${stZ==='pelne'}">Kompletne ${kp.length}</button></div></div>
    <p class="leg"><span><i class="ls"></i>było ${esc(Staty.data(od[okS],okS==='rok'))}</span><span><i class="ln"></i>przybyło</span></p>`
    +(lz.length?`<ul class="pzl">${L.map(wiersz).join('')}</ul>${lz.length>6?`<button type="button" class="calosc" data-pzw>${pzW?'Pokaż tylko pierwsze 6':`Pokaż wszystkie zestawy: ${lz.length}`}</button>`:''}`:`<p>${stZ==='toku'?'Nie masz jeszcze kart z żadnego zestawu.':'Żaden zestaw nie jest jeszcze kompletny.'}</p>`)
    +`<p class="mut pod-l">${np?`Nowe w albumie: ${ile(np,'karta','karty','kart')}. `:''}W całym katalogu masz ${zn.toLocaleString('pl-PL')} z ${kat.length.toLocaleString('pl-PL')} kart.</p>`}
// Słupki: tygodnie dla miesiąca i kwartału, miesiące dla roku
function okresy(){const o=[],d=new Date;if(okS==='rok')for(let i=11;i>=0;i--){const x=new Date(d.getFullYear(),d.getMonth()-i,1);o.push({od:+x,do:+new Date(x.getFullYear(),x.getMonth()+1,1),l:x.toLocaleDateString('pl-PL',{month:'short'}).replace('.',''),p:x.toLocaleDateString('pl-PL',{month:'long',year:'numeric'})})}
  else{const pn=new Date(d.getFullYear(),d.getMonth(),d.getDate()-(d.getDay()+6)%7);for(let i=okS==='kw'?12:4;i>=0;i--){const x=new Date(pn.getFullYear(),pn.getMonth(),pn.getDate()-7*i),y=new Date(x.getFullYear(),x.getMonth(),x.getDate()+7);o.push({od:+x,do:+y,l:x.getDate()+'.'+String(x.getMonth()+1).padStart(2,'0'),p:'tydzień od '+x.toLocaleDateString('pl-PL',{day:'numeric',month:'long'})})}}return o}
const ladny=m=>{if(m<=4)return 4;const p=10**Math.floor(Math.log10(m));return[1,2,4,5,6,8,10].map(x=>x*p).find(x=>x>=m)};
function sekDodane(mm){const W=okresy().map(p=>{const s=mm.filter(r=>{const t=Date.parse(r.dodano);return t<p.do&&(wyk.jak==='razem'||t>=p.od)});return{...p,v:wyk.co==='karty'?s.length:s.reduce((a,r)=>a+koszt(r),0)}}),mx=Math.max(...W.map(w=>w.v)),g=ladny(mx),f=v=>wyk.co==='karty'?ile(v,'karta','karty','kart'):zl(v),kr=v=>wyk.co==='karty'?v.toLocaleString('pl-PL'):Math.round(v).toLocaleString('pl-PL')+' zł',k=wyk.k<0||wyk.k>=W.length?W.length-1:wyk.k,im=W.findIndex(w=>w.v===mx),co=W.length>8?3:1;
  const seg=(n,a)=>`<div class="seg">${a.map(([v,l])=>`<button type="button" data-wyk="${n}:${v}" aria-pressed="${wyk[n]===v}">${l}</button>`).join('')}</div>`;
  return`<div class="h"><h2>${wyk.co==='karty'?wyk.jak==='razem'?'Karty w albumie':'Dodane karty':wyk.jak==='razem'?'Łączny koszt':'Koszt dodanych kart'}</h2></div><div class="sk-acts">${seg('co',[['karty','Karty'],['koszt','Koszt']])}${seg('jak',[['dodane','Dodane'],['razem','Razem']])}</div>
      <p class="odcz num" role="status"><span>${esc(W[k].p)}</span><b>${f(W[k].v)}</b></p><div class="plot"><div class="osy num"><span>${kr(g)}</span><span>${kr(g/2)}</span><span>0</span></div><div class="kol">${W.map((w,i)=>`<button type="button" data-kol="${i}" aria-pressed="${i===wyk.k}" title="${esc(w.p)}: ${f(w.v)}" aria-label="${esc(w.p)}: ${f(w.v)}"><i style="height:${w.v?Math.max(2,100*w.v/g):0}%">${w.v&&(i===im||i===W.length-1&&W[im].v>w.v*1.15)?`<em>${kr(w.v)}</em>`:''}</i></button>`).join('')}</div><div class="podp">${W.map((w,i)=>`<span>${(W.length-1-i)%co?'':w.l}</span>`).join('')}</div></div>
      <details class="tabl"><summary>Pokaż jako tabelę</summary><table class="tb num">${W.map(w=>`<tr><td>${esc(w.p)}</td><td>${f(w.v)}</td></tr>`).join('')}</table></details>`}
function rysujStat(){const o=$('statystyki'),mm=mamTeraz(),{M,z}=moje();if(!kat){o.innerHTML='<p>Wczytuję katalog…</p>';return}
  if(!mm.length){o.innerHTML=brakA()+`<div class="h"><h2>Statystyki</h2>${wroc}</div><div class="note"><h2>Tu zobaczysz, jak rośnie Twój album</h2><p>Wartość z miesiąca, kwartału i roku, pięć największych wzrostów i spadków cen oraz postęp w każdym zestawie. Zacznij od pierwszej karty.</p><div class="sk-acts"><button type="button" class="main" data-scan>Skanuj kartę</button><button type="button" class="main" data-tab="katalog">Otwórz katalog</button></div></div>`;return}
  dociagnijHistorie();const S=daneStat(),T=new Map,Rd=new Map;for(const r of mm){T.set(r.typ||'Colorless',(T.get(r.typ||'Colorless')||0)+1);const t=rodz(r.wariant)[1];Rd.set(t,(Rd.get(t)||0)+1)}
  const slupki=(L,n)=>{const l=[...L].sort((a,b)=>b[1]-a[1]);return`<div class="bars">${l.map(([t,x])=>`<span>${esc(n(t))}</span>${pasek(x,l[0][1])}<b class="num">${x}</b>`).join('')}</div>`};
  // po odświeżeniu wracam na ten sam przycisk, żeby klawiatura i czytnik ekranu nie zaczynały od początku
  const a=o.contains(document.activeElement)&&document.activeElement,at=a&&[...a.attributes].find(x=>x.name.startsWith('data-')),otw=[...o.querySelectorAll('details')].map(e=>e.open);
  o.innerHTML=brakA()+`<div class="h"><h2>Statystyki</h2>${wroc}</div><div class="seg caly" role="group" aria-label="Okres">${Object.entries(Staty.OKRES).map(([v,[l]])=>`<button type="button" data-sto="${v}" aria-pressed="${okS===v}">${l}</button>`).join('')}</div><p class="mut" id="st-hist" role="status"${hist.stan?'':' hidden'}>${opisHist()}</p>`
    +sekWart(S)+sekRuchy(S)+`<button type="button" class="do-stat" data-tab="rzadkosci">${IKR}<span><b>Rzadkości</b><small>Które karty drożeją i które z nich masz</small></span></button><button type="button" class="do-stat" data-rd="wejdz" data-v="moje">${IKT}<span><b>Radar</b><small>Które z Twoich kart mają mocny trend, a które słabną</small></span></button>`+sekZest(S,M,z)+sekDodane(mm)+`<div class="dwie"><div><h2>Rodzaje kart</h2>${slupki(Rd,t=>t)}</div><div><h2>Typy kart</h2>${slupki(T,t=>TYP[t]||t)}</div></div>
    <details class="tabl jak"><summary>Skąd te liczby</summary><p>Ceny pochodzą z Cardmarket, a gdy ich brakuje, z TCGplayer w USA. Wartość z danego dnia to karty, które były wtedy w albumie, po cenach z tamtego dnia i po dzisiejszym kursie euro. Dlatego widać zmiany cen kart, a nie waluty.</p><p>Liczy się dzień dodania karty na stronie, nie data zakupu. Kart usuniętych z albumu nie ma też w historii. Własne wyceny i karty z oceną mają przez cały okres tę samą wartość.</p></details>
    <p class="mut mal zr">Historia cen Cardmarket: <a href="https://carddex.dev" target="_blank" rel="noopener">Data by CardDex</a></p>`;
  o.querySelectorAll('details').forEach((e,i)=>{if(otw[i])e.open=true});if(at)o.querySelector(`[${at.name}="${CSS.escape(at.value)}"]`)?.focus({preventScroll:true})}
let kdI=-1;
const nazwaCM=(zi,n,dex)=>Sklepy.nazwaCM(n,slo.pokedex[dex?.[0]-1],/-fr$|^2013bw$/.test(slo.zestawy[zi]?.id));
const zestCM=(zi,nr)=>/^AR\d/.test(nr)&&slo.zestawy[zi]?.id==='pl3'?1565:slo.zestawy[zi]?.cm;
const cmLink=k=>Sklepy.cardmarketKarta(nazwaCM(k.zi,k.nazwa,k.dex),zestCM(k.zi,k.nr));
const cmZ=id=>{const i=poKluczu.get(id);return i===undefined||!kat?'':`<a href="${esc(cmLink(karta(i)))}" target="_blank" rel="noopener">Cardmarket</a>`};
// Cardmarket otwiera listę kart o tej nazwie z zestawu; gdy jest ich kilka, podpowiadam numer
function cmPodp(k){const e=zestCM(k.zi,k.nr),n=nazwaCM(k.zi,k.nazwa,k.dex);if(!e||!n)return'';let ile=0;for(const c of kat)if(slo.zestawy[c[0]].cm===e&&nazwaCM(c[0],c[2],c[9]).includes(n)&&++ile>1)return`<p class="mut mal">Cardmarket pokaże kilka kart o tej nazwie. Wybierz numer ${esc(k.nr)}.</p>`;return''}
// Gdzie kupić i sprzedać: gotowe wyszukiwania z nazwą i numerem karty.
function miejsca(k,cm){const n=k.nazwa.replace(/[♀♂]/g,''),q=encodeURIComponent(`${n} ${k.numer}`),a=(u,t)=>{const l=Partner.link(u,'karta-'+k.karta);return`<a href="${esc(l.href)}" target="_blank" rel="${l.reklama?'sponsored noopener':'noopener'}">${t}${l.reklama?REK:''}</a>`};
  return[a('https://allegro.pl/listing?string='+encodeURIComponent('pokemon ')+q,'Allegro'),a(cmLink(k),'Cardmarket'),a('https://allegrolokalnie.pl/oferty/q/'+encodeURIComponent('pokemon ')+q,'Allegro Lokalnie'),a('https://www.olx.pl/oferty/q-'+encodeURIComponent(('pokemon '+n+' '+k.nr).replace(/[^\p{L}\p{N}'.]+/gu,'-').replace(/-$/,''))+'/','OLX'),a('https://www.vinted.pl/catalog?search_text='+encodeURIComponent('pokemon ')+q,'Vinted'),a('https://www.ebay.com/sch/i.html?_nkw='+encodeURIComponent('pokemon ')+q,'eBay')].join('')}
const dolary=n=>n.toLocaleString('pl-PL',{minimumFractionDigits:2,maximumFractionDigits:2})+' $';
const PEWN=['mało sprzedaży, sprawdź oferty','ceny się wahają','cena stabilna'];
function blokCeny(k){const w=(k.warianty?.length?k.warianty:[['',0]]).map(v=>[wariant(v[0])||'Cena',cenaKarty(k.karta,v[1],v[0])]).filter(x=>x[1]);
  if(!w.length)return`<p class="mut" style="margin:0">${!k.sid?'Baza nie podaje cen tego zestawu.':db?.daj('ceny',k.karta)?.z?'Baza podaje tu cenę innej karty, więc jej nie pokazuję. Sprawdź oferty poniżej.':db?.daj('ceny',k.karta)?'Nie znam jeszcze ceny tej karty.':navigator.onLine?'Pobieram cenę…':'Brak internetu, nie znam ceny.'}</p>`;
  const E=w.filter(x=>!x[1].dol),U=w.filter(x=>x[1].dol),r=E.find(x=>x[1].usa);
  return w.map(([n,c])=>`<div class="cn"><small>${esc(n)}</small><strong class="num">${kurs?zl(naZl(c.eur)):euro(c.eur)}</strong>${c.dol?`<small class="num">${dolary(c.dol)}, cena z USA</small><small>${/pierwsza|1\. ed/i.test(n)?'Cardmarket liczy pierwszą edycję razem ze zwykłą':c.innej?'w Europie baza podaje cenę innej karty':'nie znam ceny z Europy'}</small>`:`<small class="num">${kurs?euro(c.eur)+', ':''}${PEWN[c.pewnosc]}</small><small class="num">${[c.low&&'oferty od '+euro(c.low),c.a7&&'7 dni '+euro(c.a7),c.a30&&'30 dni '+euro(c.a30)].filter(Boolean).join(', ')}</small>`}</div>`).join('')
    +(r&&kurs?`<p class="mal" style="margin:0">W USA ta karta kosztuje około ${zl(r[1].usa*kurs.u)}. To duża różnica, więc przed zakupem albo sprzedażą sprawdź oferty.</p>`:'')
    +`<small class="mut">${[E.length&&`Cardmarket z ${dzien(E[0][1].u)}, wszystkie stany i języki razem`,U.length&&`TCGplayer z ${dzien(U[0][1].u)}, angielska karta prawie idealna. W Europie bywa taniej`].filter(Boolean).join('. ')}</small>`}
// Każdy rodzaj tej karty: ile sztuk mam, także te, których jeszcze nie mam
function wierszeR(k,moj){const W=[...k.warianty.map(v=>v[0])];for(const r of moj)if(!W.includes(r.wariant))W.push(r.wariant);
  return W.map(w=>{const n=moj.filter(r=>r.wariant===w).length,x=wariant(w).split(', ').slice(1).join(', ');return`<li${n?'':' class="nie"'}><span><span>${znakR(w)||'<i class="wer brak">Bez rodzaju</i>'}${x?` ${esc(x)}`:''}</span>${w?ikonaR(w,k):''}</span><b class="num">${n?ile(n,'sztuka','sztuki','sztuk'):'nie masz'}</b>${w?`<button type="button" data-addw="${esc(w)}" aria-label="Dodaj: ${esc(wariant(w))}">Dodaj</button>`:'<span></span>'}</li>`}).join('')}
function rysujKarte(){if(grF&&$('kd-b').querySelector('#gr-f')?.contains(document.activeElement))return;const k=karta(kdI),moj=album.filter(r=>r.karta===k.karta&&r.status!=='sprzedana'),cm=k.warianty.find(v=>v[1])?.[1],il=k.il>=0?kat.filter(c=>c[7]===k.il).length:0;
  $('kd-t').textContent=k.nazwa;$('kd-s').textContent=[k.numer,k.zestaw,k.rok].filter(Boolean).join(', ');
  $('kd-h').textContent=maZycz(k.karta)?'Usuń z życzeń':'Do listy życzeń';$('kd-add').textContent=moj.length?'Dodaj kolejną':'Dodaj do albumu';
  $('kd-ceny').innerHTML=blokCeny(k);const rz=Rz.naKarcie(k),tr=Ra.wierszTrendu(k),grO=$('kd-b')._k===kdI&&$('kd-b').querySelector('.grz')?.open;$('kd-b')._k=kdI;
  $('kd-b').innerHTML=(tab==='gosc'&&gosc&&!gosc.moj?`<div class="sk-acts"><button type="button" class="main" data-pytaj>Zapytaj o tę kartę</button></div>`:'')+(moj.length?`<div><h3>Masz ${ile(moj.length,'sztukę','sztuki','sztuk')} tej karty</h3><ul class="rmam">${wierszeR(k,moj)}</ul></div><div><h3>Twoje egzemplarze</h3><ul class="own">${moj.map(r=>`<li><span>${esc([wariant(r.wariant),ocena(r),JEZ[r.jezyk],r.cena!=null?'kupiona za '+zl(koszt(r)):'',nazwaS(r.segregator)].filter(Boolean).join(', '))}</span><button type="button" data-id="${esc(r.id)}">Edytuj</button></li>`).join('')}</ul><button type="button" data-wy="karta" data-k="${esc(k.karta)}">${Wym.wWymianie(k.karta)?'Zatrzymaj, nie oddawaj w wymianie':'Oddam jedną w wymianie'}</button></div>`:'')
    +Ra.naKarcie(k)+blokG(k,moj)+`<div><h3>Gdzie kupić i sprzedać</h3><div class="miejsca">${miejsca(k,cm)}${kup1(k.zi)?`<button type="button" data-kupz="${k.zi}">Boostery zestawu${odZ(k.zi)}</button>`:''}</div>${cmPodp(k)}</div>`
    +`<ul class="info">${k.dex.map(d=>`<li><button type="button" data-d="${d}"><small>Pokémon nr ${d}</small><b>${esc(slo.pokedex[d-1])}</b><small>Zobacz ${ile(kat.filter(c=>c[9]?.includes(d)).length,'kartę','karty','kart')}</small></button></li>`).join('')}<li><button type="button" data-z="${k.zi}"><small>Zestaw</small><b>${esc(k.zestaw)}</b><small>Zobacz ${ile(ilZ[k.zi],'kartę','karty','kart')}</small></button></li>${rz}${tr}${il?`<li><button type="button" data-il="${k.il}"><small>Ilustrator</small><b>${esc(k.ilustrator)}</b><small>Zobacz ${ile(il,'kartę','karty','kart')}</small></button></li>`:''}</ul><p style="margin:0" class="mut">${esc([!rz&&k.rzadkosc&&'Rzadkość: '+k.rzadkosc,'Rodzaje: '+k.warianty.map(v=>wariant(v[0])).join('; ')].filter(Boolean).join('. '))}</p>`;const gz=$('kd-b').querySelector('.grz');if(gz&&grO)gz.open=true}
// Sąsiedzi: karty z miejsca, w którym ktoś otworzył stronę karty (album, wyniki szukania, Radar, pasek na starcie). Można je przeglądać bez zamykania okna.
let sasL=[],sasO=null,sasB=-1,cenyT=0;
function sasiedzi(b,i){if(b.closest('dialog'))return;const o=b.closest('#a-out,#k-out,.reel,.wach,ul,.siatka,section'),W=o?.id==='k-out'?wyniki:[];
  if(o&&!W.length){const A=new Map(album.map(r=>[r.id,r.karta]));for(const e of o.querySelectorAll('button[data-i],button[data-k],button[data-id]')){const d=e.dataset,x='i'in d?+d.i:poKluczu.get(d.k||A.get(d.id));if(x!==undefined)W.push(x)}}
  sasL=[...new Set(W)];sasO=o;sasB=i;if(!sasL.includes(i))sasL=[]}
function rysujSas(){const n=sasL.indexOf(kdI),j=n>=0&&sasL.length>1;$('kd-po').hidden=$('kd-na').hidden=$('kd-ile').hidden=!j;if(!j)return;$('kd-po').disabled=!n;$('kd-na').disabled=n===sasL.length-1;$('kd-ile').innerHTML=`<b>${n+1}</b> z ${sasL.length}`;
  const x=sasL[n+1];if(x!==undefined){const u=adresObrazu(karta(x),false);if(u)new Image().src=u}}
const bezRuchu=matchMedia('(prefers-reduced-motion: reduce)');
function krokK(s){const i=sasL[sasL.indexOf(kdI)+s],e=$('kd-ob');e.style.translate='';if(sasL.indexOf(kdI)<0||i===undefined)return;const y=$('kd').scrollTop,f=document.activeElement?.id;pokazKarte(i,true);$('kd').scrollTop=y;
  if(f==='kd-po'||f==='kd-na'){const b=$(f);(b.disabled?$(f==='kd-po'?'kd-na':'kd-po'):b).focus({preventScroll:true})}if(!bezRuchu.matches)e.animate([{translate:s*56+'px 0',opacity:.15},{translate:'0 0',opacity:1}],{duration:190,easing:'cubic-bezier(.2,.7,.3,1)'})}
// po zamknięciu lista stoi na karcie, na której ktoś skończył
function poZamknieciuK(){if(kdI===sasB||!sasO?.isConnected||!sasL.includes(kdI))return;const A=new Map(album.map(r=>[r.id,r.karta])),sz=()=>[...sasO.querySelectorAll(':is(button[data-i],button[data-k],button[data-id]):not([aria-hidden])')].find(e=>('i'in e.dataset?+e.dataset.i:poKluczu.get(e.dataset.k||A.get(e.dataset.id)))===kdI);
  if(!sz()&&sasO.id==='k-out'){ileK=Math.max(ileK,sasL.indexOf(kdI)+10);rysujKatalog()}const e=sz();if(e){e.scrollIntoView({block:'center',inline:'center'});e.focus({preventScroll:true})}}
function pokazKarte(i,obok){if(!obok&&!sasL.includes(i))sasL=[];kdI=i;grF=false;const k=karta(i),o=obraz(k,{leniwie:false,opis:k.nazwa});
  const O=obraz(k,{leniwie:false,duzy:true});$('kd-ob').innerHTML=mini(k)+o+(o?O.replace('class="ob"','class="ob dz"'):'')+(o?folia(k,k.warianty.map(v=>wariant(v[0])).join(' ')):'');$('kd-ob').disabled=!o;rysujKarte();rysujSas();if(!$('kd').open)$('kd').showModal();$('kd').scrollTop=0;clearTimeout(cenyT);if(k.sid)cenyT=setTimeout(()=>{if(kdI===i)odswiezCeny([k.karta])},obok?350:0)}
function powieksz(){const k=karta(kdI),u=adresObrazu(k,true);if(!u)return;$('pow-i').src=adresObrazu(k,false);$('pow-i').alt=k.nazwa+' '+k.numer;const d=new Image;d.onload=()=>{if($('pow').open)$('pow-i').src=u};d.src=u;$('pow').showModal()}
async function zyczenie(k){if(!db)return toast('Lista życzeń nie działa, gdy przeglądarka blokuje zapis.');
  const id=k.karta;
  try{if(maZycz(id)){await db.usun('zyczenia',zycz.find(z=>z.karta===id).id);toast(k.nazwa+': usunięto z listy życzeń')}
    else{const{karta:a,nazwa,numer,nr,zestaw,zestawId,rok,rzadkosc,typ}=k;await db.zapisz('zyczenia',id,{karta:a,nazwa,numer,nr,zestaw,zestawId,rok,rzadkosc,typ,cm:k.warianty?.find(v=>v[1])?.[1]||0,maks:null,dodano:new Date().toISOString()});toast(k.nazwa+': na liście życzeń. Dam znać, gdy potanieje.');if(k.sid)odswiezCeny([id]);pilnujCen()}}
  catch(e){toast(opisBledu(e))}}
let sgId=null;
function oknoS(id){sgId=id;$('sg-t').textContent=id?'Zmień nazwę':'Nowy segregator';$('sg-n').value=id?nazwaS(id):'';$('sg-e').hidden=true;$('sgd').showModal();$('sg-n').focus()}
async function zapiszS(e){e.preventDefault();const n=$('sg-n').value.trim(),b=(t)=>{$('sg-e').textContent=t;$('sg-e').hidden=false};if(!n)return b('Wpisz nazwę segregatora.');if(segr.some(x=>x.nazwa.toLowerCase()===n.toLowerCase()&&x.id!==sgId))return b('Masz już segregator o tej nazwie.');if(!db)return b('Przeglądarka blokuje zapis.');
  try{if(sgId)await db.zmien('segregatory',sgId,{nazwa:n});else{const id=db.noweId();await db.zapisz('segregatory',id,{nazwa:n,dodano:new Date().toISOString()});if(!zazn)sf=id}$('sgd').close();tab==='start'?idz('album'):rysuj()}catch(x){b(opisBledu(x))}}
// Rodzaj ustawiam tylko kartom, które w bazie taki rodzaj mają; od niego zależy cena
async function ustawRodzaj(t,L){const Z=[],nie=[];for(const id of L){const r=album.find(x=>x.id===id),i=r&&poKluczu.get(r.karta),v=i!==undefined?karta(i).warianty.find(x=>x[0].split('/')[0]===t):r&&!r.karta?[t,0]:null;if(!v){nie.push(r);continue}
    Z.push(['zmien','karty',id,rodz(r.wariant)[0]===RODZ[t][0]?{zgad:false}:{wariant:v[0],cm:v[1]||0,zgad:false}])}
  if(Z.length)await db.wsad(Z);toast((Z.length?`${ile(Z.length,'karta','karty','kart')}: ${RODZ[t][1].toLowerCase()}.`:'')+(nie.length?` ${nie.length===1?`${nie[0].nazwa} nie występuje`:`${ile(nie.length,'karta','karty','kart')} nie występują`} w tym rodzaju, więc bez zmian.`:''))}
async function przenies(){const pole=$('z-co').value,v=$('z-sel').value,L=[...zazn];
  if(pole==='oddam'){try{await db.wsad(L.map(x=>['zmien','karty',x,{oddam:v==='tak'}]));toast(`${ile(L.length,'karta','karty','kart')}: ${v==='tak'?'do oddania w wymianie':'zostaje w albumie'}`);zazn=null;v==='tak'?idz('wymiana'):rysuj()}catch(e){toast(opisBledu(e))}return}
  if(pole==='wariant'){try{await ustawRodzaj(v,L);zazn=null;rysuj()}catch(e){toast(opisBledu(e))}return}
  try{await db.wsad(L.map(x=>['zmien','karty',x,{[pole]:v}]));toast(`${ile(L.length,'karta','karty','kart')}: ${pole==='segregator'?v?nazwaS(v):'bez segregatora':pole==='stan'?'stan '+v:'język '+JEZ[v]}`);zazn=null;rysuj()}
  catch(e){toast(opisBledu(e))}}
function rysuj(){document.body.dataset.tab=tab;for(const t of WID)$(t).hidden=t!==tab;document.querySelectorAll('.dock [data-tab]').forEach(b=>b.dataset.tab===tab||b.dataset.tab==='sklep'&&tab==='zyczenia'||b.dataset.tab==='start'&&['statystyki','rzadkosci','radar','pokedex','gosc','wymiana','oferta'].includes(tab)?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  liczby();znakZ();Szk.zakladka();({start:rysujStart,album:rysujAlbum,katalog:rysujKatalog,zyczenia:rysujZyczenia,statystyki:rysujStat,rzadkosci:Rz.rysuj,radar:Ra.rysuj,pokedex:rysujDex,sklep:rysujSklep,gosc:rysujGosc,wymiana:Wym.rysuj,oferta:Wym.rysujO})[tab]();polki()}
/* ---------- przycisk Wstecz ---------- */
// Każde wejście do widoku, zestawu, Pokémona i regionu ma własny wpis w historii przeglądarki. Dzięki temu Wstecz w telefonie i „Wróć” prowadzą tam,
// skąd ktoś przyszedł, w to samo miejsce strony. history.state: n numer wpisu, g ile wpisów aplikacji jest przed nim, l wejście z odnośnika, p filtry.
// POZ pamięta do każdego wpisu przewinięcie, liczbę pokazanych wierszy i filtry z chwili wyjścia.
const POZ=new Map,KF=['zestaw','rzadkosc','typ','mam','grading','sort'];let wpisN=0,wpisG=0,wpisO=Date.now();
const filtryW=()=>({q:$('q').value,...(tab==='katalog'?{dex:fx.dex,il:fx.il,f:KF.map(x=>$('kf-'+x).value)}:tab==='pokedex'?{reg}:{})});
const zapamietaj=()=>POZ.set(wpisN,{y:scrollY,ile:ileK,p:filtryW()});
function wpis(zamien,l){const s={n:++wpisO,g:zamien?wpisG:wpisG+1,l:!!l,p:filtryW()};wpisN=s.n;wpisG=s.g;try{history[zamien?'replaceState':'pushState'](s,'','#'+tab)}catch{}}
function zWpisu(p={}){$('q').value=p.q||'';if(tab==='pokedex')reg=p.reg??-1;if(tab==='katalog'){fx={dex:p.dex||0,il:p.il??-1};KF.forEach((x,i)=>$('kf-'+x).value=p.f?.[i]||'')}}
// strona bywa jeszcze za krótka, bo widok dociąga dane, więc próbuję kilka razy, dopóki ktoś sam nie ruszy
let naY=0;function wroc2(y,ile=12){clearTimeout(naY);scrollTo(0,y);if(ile&&Math.abs(scrollY-y)>2)naY=setTimeout(()=>wroc2(y,ile-1),80)}
for(const z of['wheel','touchstart','keydown'])addEventListener(z,()=>clearTimeout(naY),{passive:true});
addEventListener('popstate',()=>{zapamietaj();const t=location.hash.slice(1)||'start';let s=history.state;
  if(!s?.n){s={n:++wpisO,g:wpisG+1,p:{}};try{history.replaceState(s,'')}catch{}}
  wpisN=s.n;wpisG=s.g;if(!WID.includes(t))return;const w=POZ.get(s.n)||{y:0,ile:60,p:s.p};for(const d of document.querySelectorAll('dialog[open]'))d.close();
  if(t!==tab){Wym.odejscie();Rz.odejscie();Ra.odejscie()}zazn=null;tab=t;zWpisu(w.p);ileK=w.ile;rysuj();wroc2(w.y)});
try{history.scrollRestoration='manual'}catch{}
const wstecz=()=>wpisG>0?history.back():idz('start');
function idz(t,zamien){if(t!==tab){Wym.odejscie();Rz.odejscie();Ra.odejscie();if(tab==='pokedex')reg=-1;tab=t;ileK=60;zazn=null;wpis(zamien||location.hash==='#'+t);scrollTo(0,0)}rysuj()}
document.addEventListener('click',zapamietaj,true);// filtry i przewinięcie z chwili, zanim przycisk coś zmieni
// jeden słuchacz dla wszystkich przycisków z atrybutem data-
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||!b.closest('main,.dock,.find,#kd,#wmd,.polka'))return;if(b.id==='kd-ob')return powieksz();const d=b.dataset,h=k=>k in d;
  if(h('scan'))return otworzSkaner();
  if(h('wy'))return Wym.klik(d,b);
  if(h('rzs')||h('rze'))return Rz.klik(d);
  if(h('rd'))return Ra.klik(d,b);
  if(h('rzt')){$('kd').close();Rz.otworzTrend(d.rzt);idz('rzadkosci');return $('rzadkosci').querySelector('.rzs-t')?.scrollIntoView()}
  if(h('rzk')){pokazK({});$('kf-rzadkosc').value=d.rzk;return rysujKatalog()}
  if(h('rza')||h('rzy')){$('a-filters').querySelectorAll('select,input').forEach(x=>x.tagName==='SELECT'?x.selectedIndex=0:x.value='');sf='';fw='';$('af-rzadkosc').value=d.rza||'';$('af-zestaw').value=d.rzy||'';$('af-sort').value='wartosc';$('a-filters').hidden=false;$('a-filt').setAttribute('aria-expanded',true);return idz('album')}
  if(h('rzg')){$('kd').close();Rz.otworz(d.rzg.split('.'));idz('rzadkosci');return scrollTo(0,0)}
  if(h('psq'))return Szk.wpisz(d.psq);
  if(h('wyglad'))return otworzWyglad();
  if(h('wyslij'))return otworzWys();
  if(h('opl'))return Opl.otworz(d.opl===''?undefined:+d.opl);
  if(h('kupz')){const p=kup1(+d.kupz);return p&&otworzKup({zestaw:+d.kupz,typ:typyKup(p).includes(d.typ)?d.typ:p.typy[0],skad:d.skad})}
  if(h('al'))return otworzAl(d.al);
  if(h('pow'))return d.pow==='nie'?wylaczPow():wlaczPow();
  if(h('gt')){gkTyp=d.gt;const e=b.closest('.gk'),x=e?.querySelector('.gtyp')?.scrollLeft||0;if(e){const o=document.createElement('div');o.innerHTML=gdzieKupic(+d.gz);const n=o.firstElementChild;e.replaceWith(n);n.querySelector('.gtyp').scrollLeft=x;n.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})}return}
  if(h('polki')){const w={...Wyglad.wczytaj(),polki:d.polki};Wyglad.zapisz(w);Polki.ustawTryb(d.polki);rysuj();if(d.polki==='nie')toast('Półki ukryte. Włączysz je w menu Więcej, „Dopasuj wygląd”.');return}
  if(h('akc'))return otworzKup({akc:d.akc,skad:d.skad});
  if(h('gf')){goscF=d.gf;ileG=90;return rysujGosc()}
  if(h('gw')){ileG+=90;return rysujGosc()}
  if(h('gu')){ls.set('znajomi',(ls.get('znajomi')||[]).filter(x=>x.kod!==gosc?.kod));gosc=null;toast('Katalog usunięty z tej strony');return idz('start')}
  if(h('zn')){const x=(ls.get('znajomi')||[])[+d.zn];if(x)location.hash='k='+x.kod;return}
  if(h('pytaj'))return zapytajO();
  if(h('tab')){if(d.tab==='album'&&!b.closest('.dock'))bezSerii();if(b.closest('.dock')){if(d.tab===tab){if(tab==='katalog'&&(fx.dex||fx.il>=0||$('q').value||KF.some(x=>$('kf-'+x).value)))return pokazK({});scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});return rysuj()}$('q').value=''}return idz(d.tab)}
  if(h('go')){const q=$('q').value.trim();idz(d.go);if(!q)$('q').focus();return}
  if(h('brakz')){pokazK({z:d.brakz});$('kf-mam').value='nie';return rysujKatalog()}
  if(h('z')){pokazK({z:d.z});if(!d.rz)return;$('kf-rzadkosc').value=d.rz;return rysujKatalog()}if(h('d'))return pokazK({dex:+d.d});if(h('il'))return pokazK({il:+d.il});
  if(h('zw')){otwS.set('*',true);b.previousElementSibling.classList.remove('krotka');return b.remove()}
  if(h('wroc'))return wstecz();
  if(h('reset')){if(history.state?.l&&wpisG>0)return history.back();return pokazK({})}
  if(h('mam')){$('kf-mam').value=d.mam;ileK=60;return rysujKatalog()}
  if(h('krz')){const e=$('kf-rzadkosc');e.value=e.value===d.krz?'':d.krz;ileK=60;rysujKatalog();return $('k-head').querySelector(`[data-krz="${CSS.escape(d.krz)}"]`)?.focus({preventScroll:true})}
  if(h('h')){await zyczenie(karta(+d.h));return}
  if(h('add')||h('kup')){const i=h('add')?+d.add:poKluczu.get(d.kup);if(i===undefined||!kat)return;otworz(karta(i));if(h('kup'))F.zyczenie=zycz.find(z=>z.karta===d.kup)?.id;return}
  if(h('i')){sasiedzi(b,+d.i);return pokazKarte(+d.i)}
  if(h('k')){const i=poKluczu.get(d.k);if(i!==undefined){sasiedzi(b,i);pokazKarte(i)}return}
  if(h('zu')){try{await db.usun('zyczenia',d.zu)}catch(x){toast(opisBledu(x))}return}
  if(h('naj')){bezSerii();$('af-sort').value='wartosc';sf='';return idz('album')}
  if(h('sprz')){bezSerii();$('af-status').value='sprzedam';sf='';idz('album');$('a-filters').hidden=false;$('a-filt').setAttribute('aria-expanded',true);return}
  if(h('reg')){if(+d.reg<0&&history.state?.l&&wpisG>0)return history.back();reg=+d.reg;$('q').value='';wpis(false,reg>=0);rysuj();return scrollTo(0,0)}
  if(h('wyk')){const[n,v]=d.wyk.split(':');wyk[n]=v;wyk.k=-1;return rysujStat()}
  if(h('kol')){wyk.k=wyk.k===+d.kol?-1:+d.kol;return rysujStat()}
  if(h('stz')){stZ=d.stz;pzO=-1;return rysujStat()}
  if(h('sto')){okS=d.sto;ls.set('okresS',okS);wyk.k=-1;return rysujStat()}
  if(h('stj')){jedS=d.stj;return rysujStat()}
  if(h('pz')){pzO=pzO===+d.pz?-1:+d.pz;return rysujStat()}
  if(h('pzw')){pzW=!pzW;return rysujStat()}
  if(h('hist')){hist.stan='';stanHist();return dociagnijHistorie()}
  if(h('se')){const x=slo.zestawy[d.se]?.n||'',e=$('af-zestaw');if(!e.value&&x)poNumerach();e.value=e.value===x?'':x;return rysujAlbum()}
  if(h('sb')){serB=d.sb;if(serB!=='nie')ls.set('seriaB',serB);rysujAlbum();return $('a-ser').querySelector(`[data-sb="${serB}"]`)?.focus({preventScroll:true})}
  if(h('sg')||h('wsz')){sf=d.sg||'';return rysujAlbum()}
  if(h('gr')){const e=$('af-grading'),ma=e.value===d.gr;e.value=ma?'':d.gr;$('af-sort').value=ma?'nowe':'grading';fw='';return rysujAlbum()}
  if(h('grkup')){pokazK({});kupG(true);return rysujKatalog()}
  if(h('grmam')){bezSerii();sf='';fw='';$('af-grading').value='tak';$('af-sort').value='grading';return idz('album')}
  if(b.id==='k-grad'){kupG($('kf-grading').value!=='tak');ileK=60;return rysujKatalog()}
  if(h('grf')){grF=d.grf==='tak';document.activeElement?.blur();rysujKarte();if(grF)$('gr-p10').focus();return}
  if(h('gru')){Grading.zapiszMoje(ls,karta(kdI).karta,null);grF=false;rysujKarte();poZmianie();return toast('Usunięto Twoje dane o tej karcie')}
  if(h('fw')){fw=fw===d.fw?'':d.fw;return rysujAlbum()}
  if(h('zrodz')){zazn=new Set;widok='kieszenie';$('z-co').value='wariant';return rysujAlbum()}
  if(h('sprok')){const L=szukajAlbum().filter(doSpr);return db.wsad(L.map(r=>['zmien','karty',r.id,{zgad:false}])).then(()=>toast(`${ile(L.length,'karta sprawdzona','karty sprawdzone','kart sprawdzonych')}`)).catch(e=>toast(opisBledu(e)))}
  if(h('addw')){$('kd').close();return otworz(karta(kdI),null,null,d.addw)}
  if(h('sgn'))return oknoS(null);if(h('sge'))return oknoS(sf);
  if(h('sgd')){if(b.textContent!=='Karty zostaną. Usunąć?'){b.textContent='Karty zostaną. Usunąć?';return}const x=sf;try{await db.wsad([['usun','segregatory',x],...album.filter(r=>r.segregator===x).map(r=>['zmien','karty',r.id,{segregator:''}])]);sf='';rysuj()}catch(y){toast(opisBledu(y))}return}
  if(h('clear')){$('a-filters').querySelectorAll('select,input').forEach(x=>x.tagName==='SELECT'?x.selectedIndex=0:x.value='');return rysujAlbum()}
  if(h('id')){if(zazn&&tab==='album'&&b.closest('#a-out')){zazn.has(d.id)?zazn.delete(d.id):zazn.add(d.id);return rysujAlbum()}const r=album.find(x=>x.id===d.id),i=kat&&r&&r.status!=='sprzedana'?poKluczu.get(r.karta):undefined;
    // dotknięcie karty pokazuje jej stronę, a „Edytuj” na niej otwiera dane egzemplarza
    if(!$('kd').open&&i!==undefined&&b.matches('.pocket,.fk,.txt')){sasiedzi(b,i);return pokazKarte(i)}if($('kd').open)$('kd').close();return edytuj(d.id)}});
$('zyczenia').addEventListener('change',async e=>{const id=e.target.dataset?.mx;if(!id)return;const n=lb(e.target.value);if(Number.isNaN(n))return toast('Wpisz kwotę cyframi, np. 12,50.');try{await limit(id,n);toast('Zapisano')}catch(x){toast(opisBledu(x))}});
$('pow').addEventListener('click',()=>$('pow').close());$('kd-x').addEventListener('click',()=>$('kd').close());$('kd').addEventListener('close',poZamknieciuK);$('kd-po').addEventListener('click',()=>krokK(-1));$('kd-na').addEventListener('click',()=>krokK(1));
$('kd').addEventListener('keydown',e=>{const s={ArrowLeft:-1,ArrowRight:1}[e.key];if(!s||e.altKey||e.ctrlKey||e.metaKey||e.target.closest('input,select,textarea,.seg,canvas,[role=slider]'))return;e.preventDefault();krokK(s)});
// przesunięcie palcem po obrazie karty
{const e=$('kd-ob').parentElement;let p=null;e.addEventListener('pointerdown',x=>{p=x.pointerType==='mouse'||sasL.length<2||x.target.closest('.kd-n')?null:{x:x.clientX,y:x.clientY,d:0}},{passive:true});
  e.addEventListener('pointermove',x=>{if(!p)return;const d=x.clientX-p.x;if(Math.abs(d)<8||Math.abs(x.clientY-p.y)>Math.abs(d)&&!p.d)return;p.d=d;const n=sasL.indexOf(kdI),brak=d<0?n===sasL.length-1:n===0;$('kd-ob').style.translate=d*(brak?.2:.8)+'px 0'},{passive:true});
  const koniec=()=>{const d=p?.d||0;p=null;if(Math.abs(d)>46)krokK(d<0?1:-1);else $('kd-ob').style.translate=''};e.addEventListener('pointerup',koniec);e.addEventListener('pointercancel',()=>{p=null;$('kd-ob').style.translate=''})}
$('kd-add').addEventListener('click',()=>{$('kd').close();otworz(karta(kdI))});
$('kd-h').addEventListener('click',async()=>{await zyczenie(karta(kdI));$('kd-h').textContent=maZycz(karta(kdI).karta)?'Usuń z życzeń':'Do listy życzeń'});
$('kup-x').addEventListener('click',()=>$('kup').close());$('kup-b').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.kt){zak.typ=b.dataset.kt;rysujKup()}else if('opl'in b.dataset)Opl.otworz(+b.dataset.opl,zak.typ);else if('ob'in b.dataset)obserwuj();else if('pow'in b.dataset)wlaczPow()});$('kup-b').addEventListener('change',async e=>{if(e.target.dataset.mx){const n=lb(e.target.value);if(Number.isNaN(n))return toast('Wpisz kwotę cyframi, np. 12,50.');try{await limit(e.target.dataset.mx,n);toast('Zapisano')}catch(x){toast(opisBledu(x))}return}if(e.target.id!=='kup-azja')return;ls.set('azja',!e.target.checked);rysujKup();$('kup-azja').focus()});
$('wy-x').addEventListener('click',()=>$('wys').close());$('wy-b').addEventListener('input',rysujWys);for(const[b,j]of[['wy-ok','wyslij'],['wy-kop','kopiuj'],['wy-pod','podglad']])$(b).addEventListener('click',()=>wyslijKat(j));
$('sg-x').addEventListener('click',()=>$('sgd').close());$('sg-f').addEventListener('submit',zapiszS);
$('a-zazn').addEventListener('click',()=>{zazn=zazn?null:new Set;if(zazn&&widok==='lista'){widok='kieszenie'}rysujAlbum()});$('z-nie').addEventListener('click',()=>{zazn=null;rysujAlbum()});$('z-ok').addEventListener('click',przenies);$('z-co').addEventListener('change',()=>rysujAlbum());$('z-wsz').addEventListener('click',()=>{const w=szukajAlbum().map(r=>r.id);zazn=zazn.size>=w.length?new Set:new Set(w);rysujAlbum()});

/* ---------- wygląd ---------- */
let wg=null;
function rysujWyglad(){const w=wg,seg=(n,a)=>`<div class="seg">${a.map(([v,l])=>`<button type="button" data-wg="${n}:${v}" aria-pressed="${w[n]===v}">${l}</button>`).join('')}</div>`,mm=mamTeraz(),I=mm.length?najcenniejsze(mm,8).map(r=>zAlbumu(r)):kat?ladne(kat.map((c,i)=>i).slice(-400),8).map(karta):[],N={duze:2,male:4}[w.karty]||3;
  $('wg-pod').innerHTML=I.length?`<div class="sheet">${I.slice(0,N).map(k=>`<span class="pocket"><span class="pic">${mini(k)}${obraz(k,{leniwie:false})}</span></span>`).join('')}</div>`:'';
  $('wg-okl').innerHTML=Object.entries(Wyglad.OKLADKI).map(([k,n])=>`<button type="button" class="prob" data-okladka="${k}" data-wg="okladka:${k}" aria-pressed="${w.okladka===k}"><i></i>${n}</button>`).join('');
  $('wg-tryb').innerHTML=seg('tryb',[['',TEL?'Jak w telefonie':'Jak w systemie'],['light','Jasny'],['dark','Ciemny']]);$('wg-karty').innerHTML=seg('karty',[['duze','Duże'],['srednie','Średnie'],['male','Małe']]);$('wg-folia').checked=w.folia;$('wg-polki').innerHTML=seg('polki',[['ruch','Z ruchem'],['stoj','Bez ruchu'],['nie','Ukryte']])}
function otworzWyglad(){wg=Wyglad.wczytaj();$('wg-nazwa').value=wg.nazwa;rysujWyglad();$('wyg').showModal();$('wyg').scrollTop=0}
const zapiszWyglad=()=>{Wyglad.zapisz(wg);Polki.ustawTryb(wg.polki);rysuj()};
$('wyg').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.id==='wg-x'||b.id==='wg-ok')return $('wyg').close();if(!b.dataset.wg)return;const[n,v]=b.dataset.wg.split(':');wg[n]=v;zapiszWyglad();rysujWyglad();$('wyg').querySelector(`[data-wg="${n}:${v}"]`)?.focus({preventScroll:true})});
$('wg-folia').addEventListener('change',e=>{wg.folia=e.target.checked;zapiszWyglad()});$('wg-nazwa').addEventListener('input',e=>{wg.nazwa=e.target.value.trim().slice(0,30);zapiszWyglad()});
$('m-pow').addEventListener('click',()=>{$('menu').close();idz('zyczenia')});
$('m-wyg').addEventListener('click',()=>{$('menu').close();otworzWyglad()});

/* ---------- zakupy ---------- */
const kup1=i=>slo&&Sklepy.doKupienia(slo.zestawy[i]);
const REK=' <i class="rek">reklama</i>';let gkTyp='booster';
const typyKup=p=>{const t=Oferty.typy(p.id);return[...Object.keys(Oferty.TYPY).filter(x=>t.includes(x)||p.typy.includes(x)),...(p.typy.includes('inne')?['inne']:[])]};
const odZ=i=>{const p=kup1(i),c=p&&Oferty.od(p.id,'booster');return c?` od ${zl(c)}`:''};
const kiedyC=()=>{const t=Oferty.kiedy();if(!t)return'';const g=t.toLocaleTimeString('pl-PL',{hour:'2-digit',minute:'2-digit'}),dni=Math.round((new Date().setHours(0,0,0,0)-new Date(t).setHours(0,0,0,0))/864e5);return dni<1?'dziś o '+g:dni===1?'wczoraj o '+g:dzien(new Date(t-t.getTimezoneOffset()*6e4).toISOString())};
const wierszO=(o,t,m)=>{const l=Partner.sklep(o.url,m),b=Oferty.zaBooster(t,o.cena),op=[o.stan===2?'przedsprzedaż':o.stan===0?'sprawdź dostępność':'',o.nazwa?esc(o.nazwa):'',b?zl(b)+' za booster':''].filter(Boolean).join(', '),w=`<span><b>${esc(o.sklep)}</b>${op||l.reklama?`<small>${op}${l.reklama?REK:''}</small>`:''}</span><strong class="num">${zl(o.cena)}</strong>`;return l.href?`<li><a href="${esc(l.href)}" target="_blank" rel="${l.reklama?'sponsored noopener':'noopener'}">${w}<span class="kupb">Do sklepu</span></a></li>`:`<li class="bez">${w}</li>`};
const opisR=L=>L.some(o=>Partner.sklep(o.url).reklama)?'<p class="mut mal">Za zakup z linku oznaczonego „reklama” dostajemy prowizję.</p>':'';
const podziel=O=>{const z=O.filter(o=>Partner.sklep(o.url).href);return[z,O.filter(o=>!z.includes(o))]};
// Najniższa cena ze wszystkich sklepów, także tych bez linku
const najC=(O,h='')=>{const o=O.find(x=>x.stan===1)||O[0];return o?`<div class="naj"><span><small>Najniższa cena${o.stan===2?' w przedsprzedaży':''}</small><strong class="num">${zl(o.cena)}</strong></span><small class="mut">${esc(o.sklep)}, bez dostawy${h}</small></div>`:''};
// Główne przyciski: Allegro i Ceneo
const glowne=(L,sub)=>`<div class="glowne">${L.map(([n,u,o])=>{const l=Partner.link(u,sub);return`<a href="${esc(l.href)}" target="_blank" rel="${l.reklama?'sponsored noopener':'noopener'}"><b>${n}</b><small>${o}${l.reklama?REK:''}</small></a>`}).join('')}</div>`;
const szukajP=(p,t)=>Sklepy.sklepy(Sklepy.szukajZestawu(p.nazwa,t),p.stary?0:Sklepy.PRODUKTY[t][2],ls.get('azja')!==true);
// Okazja ma sens tylko tam, dokąd można przejść
const okazje=()=>Oferty.okazje(99).filter(x=>Partner.sklep(x.url).href).slice(0,6);
// Tabela ofert pod zestawem: rodzaj produktu, najtańsze sklepy, przejście do sklepu
function gdzieKupic(i){const p=kup1(i);if(!p)return'';noweOferty();const T=Oferty.typy(p.id);
  if(!T.length){const d=p.typy.includes('box')?'box':p.typy[1];return`<div class="sk-acts gk"><button type="button" class="hot" data-kupz="${i}">Ceny boosterów</button>${d?`<button type="button" data-kupz="${i}" data-typ="${d}">${{box:'Ceny boxów',etb:'Ceny ETB'}[d]||'Inne zestawy'}</button>`:''}</div>`}
  const t=T.includes(gkTyp)?gkTyp:T[0],L=Oferty.dla(p.id,t),m=Oferty.min30(p.id,t),Z=podziel(L)[0].slice(0,2);
  return`<section class="gk" aria-label="Gdzie kupić"><div class="h"><h3>Gdzie kupić</h3><small class="mut">ceny ${kiedyC()}</small></div><div class="gtyp">${T.map(x=>`<button type="button" data-gt="${x}" data-gz="${i}" aria-pressed="${x===t}">${Oferty.TYPY[x][0]}<b class="num">od ${zl(Oferty.od(p.id,x))}</b></button>`).join('')}</div>${najC(L,m?`, z 30 dni: ${zl(m)}`:'')}${glowne(szukajP(p,t).slice(0,2),p.id+'-'+t+'-zestaw')}${opisR(Z)}${Z.length?`<ul class="of">${Z.map(o=>wierszO(o,t,p.id+'-'+t+'-zestaw')).join('')}</ul>`:''}<button type="button" data-kupz="${i}" data-typ="${t}">Wszystkie ceny (${L.length})</button></section>`}
let zak=null; // {zestaw, typ} albo {akc}
function rysujKup(){const a=zak.akc&&Sklepy.AKCESORIA[zak.akc],p=a?null:kup1(zak.zestaw),T0=p?typyKup(p):[],O=p?Oferty.dla(p.id,zak.typ):Oferty.akc(zak.akc),[Z,X]=podziel(O),sub=(p?p.id+'-'+zak.typ:zak.akc)+'-'+(zak.skad||'okno'),L=a?Sklepy.sklepy(a[2]):szukajP(p,zak.typ),otw=$('kup-b').querySelector('.inne')?.open;
  if(a){$('kup-t').textContent=a[0];$('kup-s').textContent=a[1]+(O.length?', ceny '+kiedyC():'')}
  else{$('kup-t').textContent=p.nazwa;$('kup-s').textContent=O.length?`Ceny z ${ile(Oferty.ileSklepow(),'sklepu','sklepów','sklepów')}, ${kiedyC()}`:p.stary?'Zestaw wycofany ze sprzedaży':'Wybierz produkt i sklep'}
  $('kup-b').innerHTML=(T0.length>1?`<div class="seg">${T0.map(t=>`<button type="button" data-kt="${t}" aria-pressed="${t===zak.typ}">${Sklepy.PRODUKTY[t][0]}</button>`).join('')}</div>`:'')
    +obrazK(p?rzeczBox(zak.zestaw,zak.typ):polkaAkc('okno').find(x=>x.id===zak.akc),O,p?Sklepy.PRODUKTY[zak.typ][0]:a[0])+glowne(L.slice(0,2),sub)
    +(p?`<label class="tak"><input type="checkbox" id="kup-azja"${ls.get('azja')===true?'':' checked'}><span>Pomiń wersje azjatyckie<small>Są zwykle najtańsze. Filtr działa tylko w Allegro.</small></span></label>`:'')
    +(p?.stary?'<p class="hint">Stare boostery bywają podrabiane albo ważone, żeby wybrać te bez rzadkich kart. Kupuj tylko od sprzedawców z dobrą historią.</p>':'')
    +(p?Opl.guzik(zak.zestaw):'')
    +(p&&O.length?pasekObs(p):'')
    +(Z.length?`<h3>Sklepy z kartami</h3>${opisR(Z)}<ul class="of">${Z.map(o=>wierszO(o,zak.typ,sub)).join('')}</ul>`:'')
    +(X.length?`<details class="skad inne"${otw||!Z.length?' open':''}><summary>${Z.length?'Ceny w pozostałych sklepach':'Ceny w sklepach'} (${X.length})</summary><p class="mut mal">Sama cena, bez linku, żeby było widać, ile to kosztuje gdzie indziej.</p><ul class="of">${X.map(o=>wierszO(o,zak.typ,sub)).join('')}</ul></details>`:'')
    +`<h3>${p?'Inne miejsca':'Szukaj też w'}</h3><ul class="sklepy male">${[...(p?[['Cardmarket',Sklepy.cardmarket(p.nazwa,zak.typ),'ceny w Europie']]:[]),...L.slice(2)].map(([n,u,o])=>{const l=Partner.link(u,sub);return`<li><a href="${esc(l.href)}" target="_blank" rel="${l.reklama?'sponsored noopener':'noopener'}"><b>${n}</b><small>${o}${l.reklama?REK:''}</small></a></li>`}).join('')}</ul>`
    +`<details class="skad"><summary>${O.length?'Skąd są ceny i kolejność?':'Skąd ta kolejność?'}</summary><p>Allegro i Ceneo są na górze, bo mają największy wybór i z nimi chcemy zarabiać na prowizji.${O.length?` Ceny program czyta z publicznych stron ${ile(Oferty.ileSklepow(),'polskiego sklepu','polskich sklepów','polskich sklepów')}, więc nie są to wszystkie sklepy. Sklepy ustawiamy od najniższej ceny, a link mają te, z którymi współpracujemy albo chcemy współpracować. Cena nie zawiera dostawy i mogła się zmienić, dlatego sprawdź ją w sklepie.`:''}</p></details>`
    +'<p class="mut mal">Allegro pokazuje najpierw oferty promowane, potem zwykłe. Obie listy są od najtańszej, więc sprawdź początek każdej.</p>'}
function otworzKup(o){zak=o;noweOferty();rysujKup();if(!$('kup').open)$('kup').showModal();$('kup').scrollTop=0}
async function noweOferty(wymus){if(await Oferty.wczytaj(ls,wymus)){pilnujCen();poZmianie();if($('kup').open)rysujKup();if($('kd').open)rysujKarte()}}
const obrZ=i=>{const x=naKafelek(i),k=x!==undefined&&karta(x);return`<span class="chip" style="--c:${k?kolor(k):KOL.Colorless}">${esc(skrot(slo.zestawy[i]))}${k?obraz(k):''}</span>`};
function rysujSklep(){const o=$('sklep');noweOferty();if(!kat){o.innerHTML='<p>Wczytuję katalog…</p>';return}
  const{z}=moje(),mm=mamTeraz(),n=mm.length,D=mm.filter(r=>(wartosc(r)?.zl||0)>=50).length,ile_=Sklepy.naAlbum(n),nz=(a,b)=>slo.zestawy[b].d.localeCompare(slo.zestawy[a].d);
  const w=(i,opis)=>{const id=kup1(i).id,c=[['booster','booster'],['box','box'],['etb','ETB']].map(([t,n])=>[n,Oferty.od(id,t)]).filter(x=>x[1]).slice(0,2);return`<li><button type="button" class="zest" data-kupz="${i}">${obrZ(i)}<span><b>${esc(slo.zestawy[i].n)}</b><small class="num">${c.length?c.map(([n,x])=>`${n} od ${zl(x)}`).join(', '):opis}</small></span><span class="kupb">Ceny</span></button></li>`};
  const ok=okazje().map(x=>({...x,i:slo.zestawy.findIndex(z=>z.id===x.id)})).filter(x=>x.i>=0);
  const naz=new Set,tw=[...z.keys()].filter(i=>z.get(i)<ilZ[i]&&kup1(i)&&!kup1(i).stary).sort((a,b)=>z.get(b)-z.get(a)).filter(i=>{const n=kup1(i).nazwa;return!naz.has(n)&&naz.add(n)}).slice(0,6),no=slo.zestawy.map((x,i)=>i).filter(i=>{const p=kup1(i);if(!p||p.stary||p.nazwa!==slo.zestawy[i].n||naz.has(p.nazwa))return false;return true}).sort(nz).slice(0,6);
  const al=potaniale();if(al.length)przeczytane();
  if(o.children.length!==3)o.innerHTML='<div></div><div class="polka srodek" hidden></div><div></div>';o.firstElementChild.innerHTML=naglZak();
  o.lastElementChild.innerHTML=(al.length?`<div class="h"><h2>Potaniało z Twojej listy</h2></div><ul class="ok">${al.slice(0,5).map(wierszAl).join('')}</ul>`:'')
    +(ok.length?`<div class="h"><h2>Okazje</h2><small class="mut">ceny ${kiedyC()}</small></div><ul class="ok">${ok.map(x=>`<li><button type="button" data-kupz="${x.i}" data-typ="${x.typ}" data-skad="okazja"><span class="okob">${obrZ(x.i)}<span class="proc num">−${Math.round(x.taniej*100)}%</span></span><span><b>${esc(slo.zestawy[x.i].n)}, ${Oferty.TYPY[x.typ][0]}</b><small>${esc(x.sklep)}, w innych sklepach zwykle ${zl(x.reszta)}</small></span><strong class="num">${zl(x.cena)}</strong></button></li>`).join('')}</ul>`:'')
    +`<button type="button" class="opl-z2" data-opl=""><b>Booster czy pojedyncze karty?</b><span>Policzę z kart, których brakuje w Twoim albumie.</span></button>`
    +(tw.length?`<div class="h"><h2>Do Twoich zestawów</h2></div><ul class="zl">${tw.map(i=>w(i,`brakuje Ci ${ile(ilZ[i]-z.get(i),'karty','kart','kart')}`)).join('')}</ul>`:'')
    +`<div class="h"><h2>Najnowsze zestawy</h2></div><ul class="zl">${no.map(i=>w(i,new Date(slo.zestawy[i].d+'T12:00').toLocaleDateString('pl-PL',{month:'long',year:'numeric'}))).join('')}</ul>`
    +`<div class="h"><h2>Akcesoria</h2></div>${n?`<p style="margin:0 0 10px">Na ${ile(n,'kartę','karty','kart')} wystarczy ${ile_.koszulki} koszulek i ${ile(ile_.strony,'strona','strony','stron')} po 18 kart.${D?` Toploader przyda się do ${ile(D,'karty wartej','kart wartych','kart wartych')} ponad 50 zł.`:''}</p>`:''}<div class="tiles">${Object.entries(Sklepy.AKCESORIA).map(([k,a])=>{const o=Oferty.akc(k)[0];return`<button type="button" data-akc="${k}"><b>${a[0]}</b><small>${a[1]}</small>${o?`<strong class="num">od ${zl(o.cena)}</strong>`:''}</button>`}).join('')}</div>`}

/* ---------- półki po bokach ---------- */
const KSZTALT={box:'box',pol:'pol',etb:'etb',etbpc:'etb',bundle:'bun',bnb:'pol'};
// Zdjęcia produktów: własne z pliku zdjecia.json albo od sklepów, które się zgodziły. Gdy zdjęcie się nie wczyta, wraca rysunek.
let ZDJ={};const zleZ=new Set,zdjecie=k=>{const w=!zleZ.has(k)&&(ZDJ[k]||Oferty.zdjecie(k));return w?{klucz:k,src:w.p,zrodlo:w.z==='wlasne'?'':w.z,biale:!!w.b}:null};
async function zdjecia(){try{const r=await fetch('zdjecia.json');if(r.ok){ZDJ=await r.json();if(Object.keys(ZDJ).length)poZmianie()}}catch{}}
document.addEventListener('error',e=>{const k=e.target.dataset?.fot;if(!k||zleZ.has(k))return;zleZ.add(k);poZmianie();if($('kup').open)rysujKup()},true);
const rzeczBox=(i,t)=>{const p=kup1(i),x=naKafelek(i),k=x!==undefined&&karta(x);return p&&k&&Oferty.TYPY[t]?{id:p.id+t,foto:zdjecie(p.id+'.'+t),rys:t==='booster'?'booster':/^blister/.test(t)?'blister':'bryla',ksztalt:KSZTALT[t],kolor:kolor(k),obraz:mini(k)+obraz(k),nazwa:p.nazwa,opis:Oferty.TYPY[t][0]}:null};
const naPolke=(i,t,skad)=>{const p=kup1(i),c=p&&Oferty.od(p.id,t),b=c&&rzeczBox(i,t);return b?{...b,cena:'od '+zl(c),a:`data-kupz="${i}" data-typ="${t}" data-skad="${skad}"`}:null};
// Obrazek w oknie z cenami: to samo zdjęcie albo rysunek co na półce
const obrazK=(x,O,t)=>x?`<div class="kupw">${Polki.rysunek(x)}<div>${najC(O)||`<b>${esc(t)}</b><small class="mut">W sklepach z listy nie ma teraz ceny.</small>`}<small class="mut">${x.foto?x.foto.zrodlo?'Zdjęcie: '+esc(x.foto.zrodlo):'':'Rysunek poglądowy'}</small></div></div>`:najC(O);
// Lewa półka: najpierw oglądany zestaw, potem to, co potaniało, okazje, zestawy w toku i najnowsze. Obok siebie stoją różne rodzaje opakowań.
// Stoją na niej tylko rzeczy, których najniższą cenę ma sklep z linkiem, żeby cena z półki była tą samą, którą widać po kliknięciu.
const zLinkiem=(id,t)=>{const L=id?Oferty.dla(id,t):[];return L.some(o=>o.cena===L[0].cena&&Partner.sklep(o.url).href)};
function polkaBox(skad){if(!kat||!Oferty.jest())return[];const L=[],byly=new Set,d=(i,t,kazda)=>{const p=i>=0&&kup1(i),x=p&&(kazda||zLinkiem(p.id,t))&&naPolke(i,t,skad);if(x&&!byly.has(x.id)){byly.add(x.id);L.push(x)}},f=tab==='katalog'&&$('kf-zestaw').value;
  if(f!==''&&f!==false&&kup1(+f)){const T=Oferty.typy(kup1(+f).id);for(const t of T)d(+f,t);for(const t of T)d(+f,t,true)}
  for(const w of potaniale())if(Alerty.zKlucza(w.karta))d(zestP(w),Alerty.zKlucza(w.karta)[1]);
  if(skad!=='polka-srodek')for(const x of okazje())d(slo.zestawy.findIndex(z=>z.id===x.id),x.typ);
  const{z}=moje(),tw=[...z.keys()].filter(i=>z.get(i)<ilZ[i]).sort((a,b)=>z.get(b)-z.get(a)).slice(0,5),no=slo.zestawy.map((x,i)=>i).filter(i=>kup1(i)&&!kup1(i).stary).sort((a,b)=>slo.zestawy[b].d.localeCompare(slo.zestawy[a].d)).slice(0,7),I=[...new Set([...tw,...no])];
  const G=['booster','etb','box','bundle'].map((t,n)=>{const J=I.filter(i=>zLinkiem(kup1(i)?.id,t)),k=J.length?n%J.length:0;return[t,[...J.slice(k),...J.slice(0,k)]]});for(let r=0;r<I.length;r++)for(const[t,J]of G)if(J[r]!==undefined)d(J[r],t);return L.slice(0,f?16:14)}
// Prawa półka: akcesoria narysowane z kartami użytkownika
function polkaAkc(skad){if(!kat)return[];const mm=mamTeraz(),T=mm.length?najcenniejsze(mm,9):[],K=T.length?T.map(r=>({k:zAlbumu(r),n:r.nazwa,c:wartosc(r)?.zl||0,o:mini(zAlbumu(r))+obraz(zAlbumu(r),{jez:r.jezyk})})):ladne(kat.map((c,i)=>i).slice(-600),9).map(i=>{const k=karta(i);return{k,n:k.nazwa,c:0,o:mini(k)+obraz(k)}});
  if(!K.length)return[];const nz=Wyglad.wczytaj().nazwa,n=mm.length;
  return['magnes','koszulki','toploadery','albumy','strony','pudelka'].map((r,i)=>{const o=Oferty.akc(r)[0],x=K[i%Math.min(K.length,4)],d=T.length&&x.c>=50&&(r==='magnes'||r==='toploadery');return{id:r,foto:zdjecie(r),rys:r,ksztalt:'',kolor:kolor(x.k),obraz:x.o,obrazy:K.map(y=>y.o),podpis:nz,nazwa:Sklepy.AKCESORIA[r][0],opis:d?`na kartę ${x.n}, wartą ${Math.round(x.c)} zł`:r==='strony'&&n?`na ${ile(n,'kartę','karty','kart')}: ${Sklepy.naAlbum(n).strony}`:Sklepy.AKCESORIA[r][1],cena:o?'od '+zl(o.cena):'Zobacz ceny',a:`data-akc="${r}" data-skad="${skad}"`}})}
function polki(){if(Polki.szeroko()&&kat)noweOferty();Polki.odswiez();if(tab==='sklep'){const e=$('sklep').querySelector('.polka.srodek');if(e){const A=polkaBox('polka-srodek'),B=polkaAkc('polka-srodek');Polki.wSrodku(e,A.flatMap((x,i)=>i%3===2&&B[(i-2)/3]?[x,B[(i-2)/3]]:[x]))}}}
Polki.start({tryb:Wyglad.wczytaj().polki,zmiana:()=>polki(),dane:()=>({tytulL:'Boostery i boxy',tytulP:mamTeraz().length?'Dla Twoich kart':'Akcesoria do kart',lewa:polkaBox('polka-lewa'),prawa:polkaAkc('polka-prawa'),reklama:Partner.aktywni().length>0})});

/* ---------- pilnowanie cen i powiadomienia ---------- */
const naglZak=()=>{const n=zycz.length+obs.length;return`<div class="h"><h2>Zakupy</h2></div><div class="seg caly">${[['sklep','Boostery i boxy'],['zyczenia','Lista życzeń'+(n?` (${n})`:'')]].map(([t,l])=>`<button type="button" data-tab="${t}" aria-pressed="${tab===t}">${l}</button>`).join('')}</div>`};
const potaniale=()=>{const M=mam();return[...obs,...zycz].filter(w=>w.alarm&&!M.has(w.karta)).sort((a,b)=>b.alarm.d.localeCompare(a.alarm.d))};
const zestP=w=>slo?slo.zestawy.findIndex(z=>z.id===w.zestawId):-1;
const obrW=w=>{if(Alerty.zKlucza(w.karta)){const i=zestP(w);return kat&&i>=0?obrZ(i):'<span class="chip"></span>'}return`<span class="chip" style="--c:${kolor(w)}">${esc(w.nr)}${obraz(zAlbumu(w))}</span>`};
const wierszAl=w=>{const a=w.alarm,p=Alerty.procent(a);return`<li><button type="button" data-al="${esc(w.id)}"><span class="okob">${obrW(w)}${p?`<span class="proc num">−${p}%</span>`:''}</span><span><b>${esc(Alerty.nazwa(w))}</b><small>${esc([a.s,Alerty.opis(w)].filter(Boolean).join(', '))}</small></span><strong class="num">${zl(a.zl)}</strong></button></li>`};
const wierszP=w=>{const[id,t]=Alerty.zKlucza(w.karta),n=Oferty.najtaniej(id,t);return`<li class="row wish">${obrW(w)}<button type="button" class="txt" data-al="${esc(w.id)}"><b>${esc(Alerty.nazwa(w))}</b><small class="cena num">${n?`teraz ${zl(n.zl)}, ${esc(n.s)}`:'teraz niedostępny w sklepach z listy'}</small><small${w.alarm?' class="tan"':''}>${esc(w.alarm?Alerty.opis(w):'obserwujesz od '+dzien(w.dodano))}</small></button><span class="acts"><label>Zapłacę do<input inputmode="decimal" data-mx="${esc(w.id)}" value="${w.maks==null?'':String(w.maks).replace('.',',')}" placeholder="zł" aria-label="Maksymalna cena: ${esc(Alerty.nazwa(w))}"></label><button type="button" class="hot" data-al="${esc(w.id)}">Ceny</button><button type="button" data-zu="${esc(w.id)}">Usuń</button></span></li>`};
function otworzAl(id){const w=[...obs,...zycz].find(x=>x.id===id);if(!w||!kat)return idz('zyczenia');const p=Alerty.zKlucza(w.karta);
  if(p){const i=zestP(w);return i>=0&&kup1(i)?otworzKup({zestaw:i,typ:p[1],skad:'lista'}):idz('zyczenia')}const i=poKluczu.get(w.karta);if(i!==undefined)pokazKarte(i)}
const cenaTeraz=w=>{const p=Alerty.zKlucza(w.karta);if(p)return Oferty.najtaniej(...p);const c=cenaKarty(w.karta,w.cm);return c&&kurs?{c:c.eur,zl:naZl(c.eur),t:db.daj('ceny',w.karta)?.t||0,z:c.dol?'usa':''}:null};
// Porównuje dzisiejsze ceny z zapamiętanymi i zaznacza na liście to, co potaniało
// praca w tle mogła już widzieć nowsze ceny ze sklepów niż ta strona
let dog=0;
async function pilnujCen(){if(!db||!kat||stanA!=='jest')return;const n=Math.max(0,...obs.map(w=>w.spr||0));if(n>(Oferty.kiedy()?.getTime()||0)&&n!==dog){dog=n;noweOferty(true)}
  const M=mam(),Z=Alerty.przejrzyj([...obs,...zycz].filter(w=>!M.has(w.karta)),{produkt:Oferty.najtaniej,karta:cenaTeraz});if(Z.length)try{await db.wsad(Z.map(x=>['zmien','zyczenia',x.id,x.zmiana]))}catch{}}
// Nowy limit porównuję od razu z dzisiejszą ceną, żeby powiadomienie przyszło dopiero po prawdziwym spadku
async function limit(id,n){const w=[...obs,...zycz].find(x=>x.id===id),c=w&&cenaTeraz(w);await db.zmien('zyczenia',id,{maks:n,byl:{...w?.byl,l:n&&c?c.zl<=n:n?false:null}})}
let czyt=0;function przeczytane(){if(czyt)return;czyt=setTimeout(async()=>{czyt=0;if(document.hidden||!['sklep','zyczenia'].includes(tab))return;const N=potaniale().filter(w=>w.alarm.nowy);if(N.length)try{await db.wsad(N.map(w=>['zmien','zyczenia',w.id,{alarm:{...w.alarm,nowy:false}}]))}catch{}},2500)}
let znakB=-1;function znakZ(){const n=potaniale().filter(w=>w.alarm.nowy).length,e=$('z-znak');e.hidden=!n;e.textContent=n||'';e.setAttribute('aria-label',n?ile(n,'nowy spadek ceny','nowe spadki cen','nowych spadków cen'):'');if(stanA==='jest'&&n!==znakB){znakB=n;(n?navigator.setAppBadge?.(n):navigator.clearAppBadge?.())?.catch(()=>{})}}
// Okno zakupów: obserwowanie wybranego produktu
const pasekObs=p=>{const id=Alerty.klucz(p.id,zak.typ),w=obs.find(x=>x.karta===id);return`<div class="obs"><button type="button" data-ob aria-pressed="${!!w}">${SERCE}${w?'Obserwujesz':'Obserwuj cenę'}</button>${w?`<label>Zapłacę do<input inputmode="decimal" data-mx="${esc(w.id)}" value="${w.maks==null?'':String(w.maks).replace('.',',')}" placeholder="zł" aria-label="Maksymalna cena"></label>`:'<small class="mut">Dam znać, gdy potanieje.</small>'}${w&&powS==='zgoda'?'<button type="button" class="main" data-pow>Włącz powiadomienia</button>':''}</div>`};
async function obserwuj(){if(!db)return toast('Lista życzeń nie działa, gdy przeglądarka blokuje zapis.');const p=kup1(zak.zestaw),id=Alerty.klucz(p.id,zak.typ),n=p.nazwa+', '+Oferty.TYPY[zak.typ][0];
  try{if(obs.some(x=>x.karta===id)){await db.usun('zyczenia',id);toast(n+': już nie obserwujesz')}else{await db.zapisz('zyczenia',id,{karta:id,nazwa:p.nazwa,numer:Oferty.TYPY[zak.typ][0],zestaw:p.nazwa,zestawId:p.id,rok:'',maks:null,dodano:new Date().toISOString()});toast(n+': na liście życzeń');pilnujCen();utrwal()}$('kup-b').querySelector('[data-ob]')?.focus({preventScroll:true})}catch(e){toast(opisBledu(e))}}
// na komputerze ta sama strona mówi o komputerze, a nie o telefonie
if(!TEL){$('m-inst').querySelector('h3').textContent='Ikona na komputerze';$('m-instal').textContent='Zainstaluj';$('m-json').textContent='Zapisz na dysku'}
// Stan powiadomień: nie = przeglądarka nie umie, instaluj = brak ikony na ekranie, zgoda = można włączyć, zablokowane, dziala
let powS='',powT=null;
async function odczytPow(){let s='nie';const R=window.ServiceWorkerRegistration?.prototype;
  if('Notification'in window&&navigator.serviceWorker&&R&&'periodicSync'in R){let z='';try{z=(await navigator.permissions.query({name:'periodic-background-sync'})).state}catch{}
    s=Notification.permission==='denied'?'zablokowane':z!=='granted'?'instaluj':'zgoda';
    if(s==='zgoda'&&Notification.permission==='granted')try{const r=await navigator.serviceWorker.getRegistration();if((await r.periodicSync.getTags()).includes('ceny'))s='dziala'}catch{}}
  try{powT=await(await(await caches.open('ustawienia')).match('tlo'))?.json()}catch{}
  if(s!==powS){powS=s;poZmianie();if($('kup').open&&zak&&!zak.akc)rysujKup()}}
async function wlaczPow(){if(powS==='instaluj'){if(!instal)return toast(TEL?'W menu przeglądarki wybierz „Dodaj do ekranu głównego”.':'Naciśnij ikonę instalacji na końcu paska adresu.');instal.prompt();await instal.userChoice;return}
  if(await Notification.requestPermission()!=='granted'){await odczytPow();return toast(`Bez zgody ${TEL?'telefon':'komputer'} nie pokaże powiadomień.`)}
  try{const r=await navigator.serviceWorker.ready;await r.periodicSync.register('ceny',{minInterval:12*36e5});await r.showNotification('Powiadomienia włączone',{body:'Dam znać, gdy coś z listy życzeń potanieje.',icon:'ikony/ikona-192.png',badge:'ikony/znak-96.png',lang:'pl',tag:'cena-',data:{id:''}});await odczytPow()}catch{toast('Nie udało się włączyć. Otwórz album z jego ikony i spróbuj ponownie.')}}
async function wylaczPow(){try{await(await navigator.serviceWorker.ready).periodicSync.unregister('ceny')}catch{}await odczytPow();toast('Powiadomienia wyłączone')}
const panelPow=()=>{const g=t=>{const d=new Date(t);return(d.toDateString()===new Date().toDateString()?'dziś':dzien(d.toISOString()))+' o '+d.toLocaleTimeString('pl-PL',{hour:'2-digit',minute:'2-digit'})};
  const[t,o,b]={nie:['Ceny sprawdzam, gdy otwierasz album','Ta przeglądarka nie pozwala sprawdzać ich w tle, więc spadki zobaczysz tutaj.'],instaluj:['Powiadomienia o spadkach cen',TEL?instal?'Dodaj album do ekranu głównego, otwórz go z ikony i włącz je tutaj.':'W menu przeglądarki wybierz „Dodaj do ekranu głównego”, otwórz album z ikony i włącz je tutaj.':instal?'Zainstaluj album jako aplikację, otwórz go z ikony i włącz je tutaj.':'Naciśnij ikonę instalacji na końcu paska adresu, otwórz album jako aplikację i włącz je tutaj.',instal?`<button type="button" class="main" data-pow>${TEL?'Dodaj':'Zainstaluj'}</button>`:''],zgoda:['Powiadomienia o spadkach cen',`${TEL?'Telefon':'Komputer'} da znać, gdy coś z tej listy potanieje.`,'<button type="button" class="main" data-pow>Włącz</button>'],zablokowane:['Powiadomienia są zablokowane',TEL?'Odblokujesz je w ustawieniach telefonu, przy tej aplikacji.':'Odblokujesz je po naciśnięciu ikony obok adresu strony.'],dziala:['Powiadomienia są włączone',powT?`Ostatnie sprawdzenie w tle: ${g(powT.t)}.`:`${TEL?'Telefon sam wybiera':'Przeglądarka sama wybiera'} porę, najwyżej dwa razy na dobę.`,'<button type="button" data-pow="nie">Wyłącz</button>']}[powS]||[];
  return t?`<div class="pow"><span><b>${t}</b><small>${o}</small></span>${b||''}</div>`:''};
function zCeny(){const m=/^#cena=(.*)$/.exec(location.hash);if(!m||!kat||stanA!=='jest')return;const id=decodeURIComponent(m[1]);tab='';idz('zyczenia',true);if(id)otworzAl(id)}
navigator.serviceWorker?.addEventListener('message',e=>{if(e.data?.wymiana){idz('wymiana');Wym.odswiez(true)}if(e.data&&'cena'in e.data){idz('zyczenia');if(e.data.cena)otworzAl(e.data.cena)}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)odczytPow()});odczytPow();

/* ---------- katalog dla znajomego ---------- */
// gosc = otwarty katalog: {imie, data, wartosc, karty:[{i,n}], szuka:Set, sprz:Map, kod, moj}
let gosc=null,goscF='wszystkie',ileG=90;
const TYPW=['normal','holo','reverse','inny'],wAplikacji=/FBAN|FBAV|FB_IAB|Instagram|Messenger/i.test(navigator.userAgent);
const naLink=i=>({z:slo.zestawy[kat[i][0]].id,nr:kat[i][1],n:1});
// z numeru w linku na miejsce w katalogu; zwykłe numery przychodzą jako liczby bez zer z przodu
function zLinkuI(k){if(typeof k.nr==='string')return poKluczu.get(k.z+'-'+k.nr);const M=zLinkuI.m??=new Map;let m=M.get(k.z);if(!m){m=new Map;kat.forEach((c,i)=>{if(slo.zestawy[c[0]].id===k.z&&/^\d+$/.test(c[1]))m.set(+c[1],i)});M.set(k.z,m)}return m.get(k.nr)}
function doWysylki(){const co=$('wy-co').value,W=mamTeraz().filter(r=>co===''||(co==='sprzedam'?r.status!=='kolekcja':r.segregator===co)),m=new Map,poza=[];for(const r of W){const i=poKluczu.get(r.karta);i===undefined?poza.push(r):m.set(i,(m.get(i)||0)+1)}return{W,m,poza}}
async function linkKatalogu(){const{W,m}=doWysylki(),st=Object.keys(STAN),je=Object.keys(JEZ),sp=W.filter(r=>r.status!=='kolekcja'&&poKluczu.has(r.karta)).slice(0,200).map(r=>{const k=naLink(poKluczu.get(r.karta)),t=TYPW.indexOf(String(r.wariant).split('/')[0]);return{...k,typ:r.wariant?t<0?3:t:9,stan:st.indexOf(r.stan)+1,jezyk:je.indexOf(r.jezyk)+1,cena:r.cenaW||0}});
  return location.origin+location.pathname+'#k='+await zakoduj({imie:$('wy-imie').value.trim(),wartosc:$('wy-wart').checked?suma(W):null,karty:[...m].map(([i,n])=>({...naLink(i),n})),zyczenia:$('wy-zycz').checked?zycz.filter(z=>poKluczu.has(z.karta)).map(z=>naLink(poKluczu.get(z.karta))):[],sprzedaz:sp})}
function rysujWys(){const{m,poza,W}=doWysylki(),n=[...m.values()].reduce((a,b)=>a+b,0),zs=new Set([...m.keys()].map(i=>kat[i][0])).size;for(const b of['wy-ok','wy-kop','wy-pod'])$(b).disabled=!n;
  $('wy-info').textContent=n?`W linku: ${ile(n,'karta','karty','kart')} z ${ile(zs,'zestawu','zestawów','zestawów')}.${poza.length?` Pomijam ${ile(poza.length,'kartę','karty','kart')} spoza katalogu.`:''} Nie ma w nim cen zakupu, notatek ani miejsca przechowywania. Link pokazuje album z dzisiaj, więc po zmianach wyślij nowy.`:'Nie ma tu żadnej karty z katalogu.'}
function otworzWys(){if(!kat)return toast('Poczekaj chwilę, wczytuję katalog.');if(!album.length)return toast('Najpierw dodaj karty do albumu.');const u={imie:'',wart:true,zycz:true,...ls.get('wys')},sp=mamTeraz().filter(r=>r.status!=='kolekcja').length;
  $('wy-co').innerHTML=`<option value="">Cały album (${mamTeraz().length})</option>${sp?`<option value="sprzedam">Do sprzedania (${sp})</option>`:''}`+segr.map(x=>`<option value="${esc(x.id)}">${esc(x.nazwa)} (${mamTeraz().filter(r=>r.segregator===x.id).length})</option>`).join('');
  $('wy-co').value=tab==='album'&&$('af-status').value==='sprzedam'&&sp?'sprzedam':tab==='album'&&sf?sf:'';$('wy-imie').value=u.imie;$('wy-wart').checked=u.wart;$('wy-zycz').checked=u.zycz;$('wy-bz').hidden=!zycz.length;rysujWys();$('wys').showModal()}
async function wyslijKat(jak){const u=await linkKatalogu(),imie=$('wy-imie').value.trim();ls.set('wys',{imie,wart:$('wy-wart').checked,zycz:$('wy-zycz').checked});
  if(jak==='podglad'){$('wys').close();return otworzKatalog(u.split('#k=')[1],true)}
  const t=imie?`Katalog kart: ${imie}`:'Mój katalog kart';
  if(jak==='wyslij'&&navigator.share)try{await navigator.share({title:t,text:t,url:u});return $('wys').close()}catch(e){if(e.name==='AbortError')return}
  try{await navigator.clipboard.writeText(u);toast('Link skopiowany. Wklej go w wiadomości.')}catch{$('wy-info').innerHTML=`Skopiuj ten link:<br><input readonly value="${esc(u)}">`;$('wy-info').querySelector('input').select()}}
async function otworzKatalog(kod,moj){let d;try{d=await odkoduj(kod)}catch(e){return toast(e.message==='nowszy'?'Ten katalog wymaga nowszej wersji strony. Odśwież ją.':'Link do katalogu jest ucięty albo uszkodzony. Poproś o nowy.')}
  const L=d.karty.map(k=>({i:zLinkuI(k),n:k.n})).filter(x=>x.i!==undefined);if(!L.length)return toast('W tym katalogu nie ma kart, które znam.');
  const sprz=new Map;for(const s of d.sprzedaz){const i=zLinkuI(s);if(i!==undefined)(sprz.get(i)||sprz.set(i,[]).get(i)).push(s)}
  gosc={imie:d.imie,data:d.data,wartosc:d.wartosc,karty:L,szuka:new Set(d.zyczenia.map(zLinkuI).filter(i=>i!==undefined)),sprz,kod,moj:!!moj};goscF='wszystkie';ileG=90;$('q').value='';
  if(!moj){const Z=(ls.get('znajomi')||[]).filter(x=>x.kod!==kod&&(!d.imie||x.imie!==d.imie));ls.set('znajomi',[{kod,imie:d.imie,data:d.data,n:L.reduce((a,x)=>a+x.n,0)},...Z].slice(0,30))}
  tab='gosc';if(moj)wpis();rysuj();scrollTo(0,0);odswiezCeny([...L.map(x=>x.i),...gosc.szuka].filter(i=>slo.zestawy[kat[i][0]].sid).slice(0,300).map(klucz))}
const czyj=g=>g.imie?`Katalog: ${g.imie}`:'Katalog znajomego';
const znajomiHtml=()=>{const Z=ls.get('znajomi')||[];return Z.length?`<div class="h"><h2>Katalogi znajomych</h2></div><ul class="zl">${Z.slice(0,6).map((x,i)=>`<li><button type="button" class="zest" data-zn="${i}"><span class="skr">${esc((x.imie||'?').slice(0,2).toUpperCase())}</span><span><b>${esc(x.imie||'Bez podpisu')}</b><small>${ile(x.n,'karta','karty','kart')}, stan z ${dzien(x.data)}</small></span><span></span></button></li>`).join('')}</ul>`:''};
function kieszenG(x,M){const k=karta(x.i),c=cenaK(k),s=gosc.sprz.get(x.i)?.find(y=>y.cena),t=s?'za '+zl(s.cena):gosc.sprz.has(x.i)?'na sprzedaż':M.has(k.karta)&&!gosc.moj?'masz':'';
  return`<button type="button" class="pocket" data-i="${x.i}" aria-label="${esc(k.nazwa+' '+k.numer)}"><span class="pic">${mini(k)}${obraz(k)}</span><span class="op"><b>${esc(k.nazwa)}</b><span><small>${esc(k.nr)}${x.n>1?`, ${x.n} szt.`:''}</small>${c?`<small class="cena num">${c}</small>`:''}</span></span>${t?`<span class="tag">${t}</span>`:''}</button>`}
function rysujGosc(){const o=$('gosc');if(!gosc){o.innerHTML=`<div class="h"><h2>Katalog znajomego</h2>${wroc}</div><p>Otwórz link, który dostałeś od znajomego.</p>`;return}
  const g=gosc,M=mam(),x0=o.querySelector('.reel')?.scrollLeft||0,ma=x=>M.has(klucz(x.i)),W={wszystkie:g.karty,nie:M.size&&!g.moj?g.karty.filter(x=>!ma(x)):[],sprz:g.karty.filter(x=>g.sprz.has(x.i)),szuka:[...g.szuka].map(i=>({i,n:1})),mam:M.size&&!g.moj?[...g.szuka].map(i=>({i,n:1})).filter(ma):[]},N={wszystkie:'Wszystkie',nie:'Nie mam',sprz:'Na sprzedaż',szuka:'Szuka',mam:'Szuka, a ja mam'};
  if(!W[goscF].length)goscF='wszystkie';const tk=zapytanie($('q').value),L=W[goscF].filter(x=>!tk.length||pkt(H[x.i],tk)).sort((a,b)=>slo.zestawy[kat[b.i][0]].d.localeCompare(slo.zestawy[kat[a.i][0]].d)||a.i-b.i);
  const c=x=>{const k=karta(x.i),v=k.warianty.find(y=>y[1])||k.warianty[0],r=cenaKarty(k.karta,v?.[1],v?.[0]);return r?r.eur:0},top=g.karty.map(x=>[x,c(x)]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]).slice(0,10).map(x=>x[0]),n=g.karty.reduce((a,x)=>a+x.n,0),zs=new Set(g.karty.map(x=>kat[x.i][0])).size,wsp=g.karty.length-W.nie.length;
  if(o.children.length!==2)o.innerHTML='<div></div><div></div>';const wa=top.length>2?top:ladne(g.karty.map(x=>x.i),7).map(i=>({i}));
  okladka(o.firstElementChild,wa.slice(0,7).map(x=>({k:karta(x.i),a:`data-i="${x.i}"`})),`<div class="kt"><div><p>${esc(czyj(g))}</p><strong class="num">${g.wartosc!=null?g.wartosc.toLocaleString('pl-PL')+' zł':ile(n,'karta','karty','kart')}</strong></div><button type="button" class="x" data-wroc>Wróć</button></div><p class="num">${g.wartosc!=null?ile(n,'karta','karty','kart')+' ':''}z ${ile(zs,'zestawu','zestawów','zestawów')}, stan z ${dzien(g.data)}</p>`);
  o.lastElementChild.innerHTML=(g.moj?'<p class="hint" style="margin-top:14px">To podgląd. Tak zobaczy Twój katalog znajomy.</p>':'')
    +(g.moj?'':M.size?`<div class="note" style="margin-top:12px"><p>Wspólnych kart: <b>${wsp}</b>. Takich, których nie masz: <b>${W.nie.length}</b>.${W.mam.length?` Masz ${ile(W.mam.length,'kartę','karty','kart')} z listy życzeń znajomego.`:''}</p><div class="sk-acts"><button type="button" class="hot" data-wy="od" data-t="k" data-kod="${esc(g.kod)}">Zobacz, co możecie wymienić</button><button type="button" class="main" data-wyslij>Odeślij swój katalog</button></div></div>`
      :`<div class="note" style="margin-top:12px"><h2>Zrób swój katalog</h2><p>Zeskanuj karty telefonem, sprawdź, ile są warte, i odeślij znajomemu link. Za darmo i bez zakładania konta.</p>${wAplikacji?'<p><b>Najpierw otwórz tę stronę w Chrome albo Safari.</b> Inaczej album zostanie tylko w komunikatorze.</p>':''}<div class="sk-acts"><button type="button" class="hot" data-scan>Skanuj pierwszą kartę</button><button type="button" class="main" data-tab="start">Zobacz stronę</button></div></div>`)
    +(goscF==='wszystkie'&&!tk.length&&(top.length>2||pobieram&&g.karty.length>2)?`<div class="h"><h2>Najcenniejsze</h2></div><div class="reel">${top.length>2?top.map(x=>kieszenG(x,M)).join(''):g.karty.slice(0,4).map(x=>kieszenG(x,M)).join('')}</div>`:'')
    +`<div class="gosc-s">${Object.keys(N).filter(f=>f==='wszystkie'||W[f].length).map(f=>`<button type="button" data-gf="${f}" aria-pressed="${f===goscF}">${N[f]} (${W[f].length})</button>`).join('')}</div>`
    +(L.length?`<div class="siatka">${L.slice(0,ileG).map(x=>kieszenG(x,M)).join('')}</div>${L.length>ileG?'<p class="center"><button type="button" data-gw>Pokaż kolejne</button></p>':''}`:'<p>W tym katalogu nie ma takiej karty.</p>')
    +(g.moj?'':'<p class="center"><button type="button" class="link" data-gu>Usuń ten katalog z mojej strony</button></p>');
  const r=o.querySelector('.reel');if(r)r.scrollLeft=x0}
async function zapytajO(){const k=karta(kdI),t=`Cześć! Pytam o kartę ${k.nazwa} ${k.numer} (${k.zestaw}) z Twojego katalogu.`;if(navigator.share)try{return await navigator.share({text:t})}catch(e){if(e.name==='AbortError')return}try{await navigator.clipboard.writeText(t);toast('Wiadomość skopiowana. Wklej ją znajomemu.')}catch{toast(t)}}
function zKatalogu(){const m=/^#k=([\w-]+)$/.exec(location.hash);if(!m||!kat)return;if(gosc?.kod===m[1]&&!gosc.moj){tab='gosc';rysuj()}else otworzKatalog(m[1])}

/* ---------- formularz ---------- */
let F=null; // {id, k: dane karty, rec, zmiana}
const V=()=>Object.fromEntries(POLA.map(p=>[p,$('f-'+p)?.value??'']));
function wgraj(v){for(const p of POLA){const e=$('f-'+p);if(e&&v[p]!==undefined)e.value=typeof v[p]==='number'?String(v[p]).replace('.',','):v[p]??''}}
function otworz(k,rec,wart,rodzaj){
  F={id:rec?.id||null,k,rec,zmiana:!!wart};const wlasna=!k.karta;
  $('d-title').textContent=wlasna&&!rec?'Karta spoza katalogu':k.nazwa;$('d-sub').textContent=wlasna?rec?[k.numer,k.zestaw].filter(Boolean).join(', '):'np. japońska albo jeszcze nieujęta w bazie':[k.numer,k.zestaw,k.rok,k.rzadkosc,k.ilustrator&&'il. '+k.ilustrator].filter(Boolean).join(', ');
  $('d-chip').style.setProperty('--c',kolor(k));$('d-chip').textContent=k.nr||String(k.numer||'?').split('/')[0];
  const i=poKluczu.get(k.karta),kk=i!==undefined&&kat?karta(i):k;$('d-chip').insertAdjacentHTML('beforeend',obraz(kk,{jez:rec?.jezyk,leniwie:false}));if(kk.sid)odswiezCeny([kk.karta]);
  $('d-links').innerHTML=(i!==undefined?`<button type="button" class="link" data-strona="${i}">Cena i szczegóły karty</button>`:'')+(kk.zi!==undefined&&kk.nazwa?`<a href="${esc(cmLink(kk))}" target="_blank" rel="noopener">Cardmarket</a>`:'');
  const wl=wlasna?[['normal',0],['holo',0],['reverse',0]]:[...(kk.warianty||[])];if(rec?.wariant&&!wl.some(v=>v[0]===rec.wariant))wl.push([rec.wariant,rec.cm||0]);F.warianty=wl;
  $('g-custom').hidden=!wlasna;$('b-wariant').hidden=!wl.length;
  $('f-wariant').innerHTML=(wl.length>1?'<option value="">Wybierz rodzaj</option>':'')+wl.map(v=>`<option value="${esc(v[0])}">${esc(wariant(v[0]))}</option>`).join('');
  $('d-rodz').innerHTML=wl.map((v,n)=>{const x=wariant(v[0]).split(', ').slice(1).join(', ');return`<div class="rb"><button type="button" data-rw="${n}" aria-pressed="false">${znakR(v[0])}${x?`<span>${esc(x)}</span>`:''}<small class="rm"></small><small class="rc num"></small></button>${ikonaR(v[0],kk)}</div>`}).join('');
  $('f-segregator').innerHTML='<option value="">Bez segregatora</option>'+segr.map(x=>`<option value="${esc(x.id)}">${esc(x.nazwa)}</option>`).join('');
  $('form').reset();$('f-wariant').value=wl.length===1?wl[0][0]:'';
  const o=ls.get('ostatnie')||{};
  wgraj(rec?{wycena:null,...rec}:{stan:o.stan||'NM',jezyk:o.jezyk||'EN',miejsce:o.miejsce||'',segregator:segr.some(x=>x.id===(sf||o.segregator))?sf||o.segregator:'',zrodlo:o.zrodlo||'',vat:o.vat||'',waluta:o.waluta||'PLN',kurs:o.waluta&&o.waluta!=='PLN'?o.kurs:'',data:dzis(),status:'kolekcja'});
  if(wart)wgraj(wart);if(rodzaj&&wl.some(v=>v[0]===rodzaj))$('f-wariant').value=rodzaj;
  const ma=rec?[]:egz(k.karta);$('d-own').hidden=!ma.length;
  $('d-ownlist').innerHTML=ma.map(r=>`<li><span>${esc([wariant(r.wariant),ocena(r),JEZ[r.jezyk],cenaT(r)].filter(Boolean).join(', '))}</span><button type="button" data-id="${esc(r.id)}">Edytuj</button></li>`).join('');
  $('d-own').firstElementChild.textContent=`Masz już ${sztuki(ma)}`;
  $('l-egz').textContent=rec?'Egzemplarz':ma.length?'Następny egzemplarz':'Nowy egzemplarz';$('b-ilosc').hidden=!!rec;$('d-save').textContent=rec?'Zapisz zmiany':ma.length?'Dodaj następny egzemplarz':'Dodaj do albumu';$('d-del').hidden=!rec;$('d-del').textContent='Usuń kartę';$('d-x').textContent='Zamknij';
  blad('');przelicz();
  if(!$('dlg').open)$('dlg').showModal();$('dlg').scrollTop=0}
function rynekF(v){const w=F.warianty.find(x=>x[0]===v.wariant)||F.warianty[0],c=F.k.karta&&cenaKarty(F.k.karta,w?.[1],w?.[0]);
  if(!c||!kurs)return'';const m=Ceny.STAN_M[v.stan]??1;
  return v.firma?`Cena karty bez oceny: ${zl(naZl(c.eur))}. Kartę z oceną wyceń ręcznie.`:`${c.dol?'Cena z USA':'Cena rynkowa'}: ${zl(naZl(c.eur)*m)} (${c.dol?dolary(c.dol)+' za kartę prawie idealną':euro(c.eur)+' na Cardmarket'}${m<1?`, stan ${v.stan} liczę jako ${Math.round(m*100)}%`:''}).`}
// Przyciski rodzaju: ile sztuk już mam i cena; pod nimi, co będzie w albumie po dodaniu
function rysujRodz(v){const ma=egz(F.k.karta).filter(r=>r.id!==F.id),wyb=F.warianty.find(x=>x[0]===v.wariant),n=Math.max(1,parseInt(v.ilosc)||1);
  $('d-rodz').querySelectorAll('[data-rw]').forEach((b,i)=>{const w=F.warianty[i],m=ma.filter(r=>r.wariant===w[0]).length,c=F.k.karta&&kurs&&cenaKarty(F.k.karta,w[1],w[0]);b.setAttribute('aria-pressed',w===wyb);b.querySelector('.rm').textContent=m?`${F.id?'masz jeszcze':'masz'} ${m}`:ma.length?'nie masz':'';b.querySelector('.rc').textContent=c?zl(naZl(c.eur)):''});
  const t=F.id||v.status==='sprzedana'?'':wyb&&F.k.karta?`Po dodaniu będziesz mieć ${sztuki([...ma,...Array(n).fill({wariant:wyb[0]})])}.`:wyb?'':(ma.length?'Który rodzaj dodajesz? ':'Wybierz rodzaj. ')+roznice(F.warianty,F.k)+(F.warianty.length>1?' '+PODP:'');$('d-po').textContent=t;$('d-po').hidden=!t}
$('d-rodz').addEventListener('click',e=>{const b=e.target.closest('[data-rw]');if(!b)return;const w=F.warianty[+b.dataset.rw][0],s=$('f-wariant');s.value=s.value===w&&!F.k.karta?'':w;F.zmiana=true;blad('');przelicz()});
function przelicz(){const v=V();rysujRodz({...v,ilosc:$('f-ilosc').value});const r={waluta:v.waluta,vat:v.vat};for(const p of LICZBY)r[p]=lb(v[p])||0;
  $('c-rynek').textContent=rynekF(v);$('b-kurs').hidden=v.waluta==='PLN';$('b-ocena').hidden=!v.firma;
  $('dlg').querySelectorAll('[data-s]').forEach(e=>e.hidden=!e.dataset.s.split(' ').includes(v.status));
  const n=F.id?1:Math.max(1,parseInt($('f-ilosc').value)||1),k=koszt(r);$('c-koszt').textContent=k?`Koszt: ${zl(k)}${n>1?` za sztukę, razem ${zl(k*n)}`:''}`:'';
  $('c-zysk').textContent=v.cenaS?`Zysk przed podatkiem: ${zl(zysk(r))}`:''}
const blad=(t,pole)=>{$('d-err').textContent=t;$('d-err').hidden=!t;if(pole)(pole==='f-wariant'?$('d-rodz').querySelector('[data-rw]'):$(pole)).focus()};
const opisBledu=e=>e?.code==='quota_exceeded'?`${TEL?'W telefonie':'Na dysku'} brakuje miejsca. Zwolnij trochę pamięci i spróbuj ponownie.`:'Nie udało się zapisać. Odśwież stronę i spróbuj ponownie.';
async function zapisz(ev){ev.preventDefault();if(!db){blad('Przeglądarka blokuje zapis, więc nie mogę zapisać karty.');return}
  const v=V(),k=F.k,wl=!k.karta;if(wl&&!v.nazwa.trim())return blad('Wpisz nazwę karty.','f-nazwa');
  if(!wl&&F.warianty.length>1&&!v.wariant)return blad('Wybierz rodzaj karty, bo od niego zależy cena.','f-wariant');
  for(const p of LICZBY){v[p]=lb(v[p]);if(Number.isNaN(v[p]))return blad('Wpisz kwotę cyframi, np. 12,50.','f-'+p)}
  if(v.waluta==='PLN')v.kurs=null;else if(v.cena&&!v.kurs)return blad('Podaj kurs, żebym przeliczył koszt na złotówki.','f-kurs');
  const ilosc=F.id?1:Number($('f-ilosc').value);if(!Number.isInteger(ilosc)||ilosc<1||ilosc>50)return blad('Liczba sztuk musi być od 1 do 50.','f-ilosc');
  if(!v.firma)v.ocena='';for(const p of['nazwa','numer','zestaw','miejsce','zrodlo','serwis','ocena','notatki'])v[p]=v[p].trim();
  if(!wl){v.nazwa=k.nazwa;v.numer=k.numer;v.zestaw=k.zestaw}
  const S=$('d-save'),et=S.textContent;S.disabled=true;blad('');const ja=F;
  try{
    const teraz=new Date().toISOString(),cm=F.warianty.find(x=>x[0]===v.wariant)?.[1]||0;
    const d={...(F.rec?(({id,...r})=>r)(F.rec):{}),karta:k.karta||'',zestawId:k.zestawId||'',rok:k.rok||'',rzadkosc:k.rzadkosc||'',typ:k.typ||'Colorless',ilustrator:k.ilustrator||'',...v,cm,zgad:false,dodano:F.rec?.dodano||teraz,zmieniono:teraz};
    await db.wsad([...Array.from({length:ilosc},()=>['zapisz','karty',F.id||db.noweId(),d]),...(F.zyczenie?[['usun','zyczenia',F.zyczenie]]:[])]);
    ls.set('ostatnie',{segregator:v.segregator,stan:v.stan,jezyk:v.jezyk,miejsce:v.miejsce,zrodlo:v.zrodlo,vat:v.vat,waluta:v.waluta,kurs:v.kurs});
    if($('scan').open){dodane.unshift({id:'',karta:k.karta||'',n:ilosc,w:v.wariant,nazwa:`${v.nazwa} ${v.numer}`});poDodaniu()}
    const mam=egz(k.karta);$('dlg').close();toast(F.id?'Zmiany zapisane':`${`${v.nazwa} ${v.numer}`.trim()}: dodano ${v.wariant?ileRodz(Array(ilosc).fill(v),true):ile(ilosc,'sztukę','sztuki','sztuk')}.${mam.length>ilosc?` Masz teraz ${sztuki(mam)}.`:''}${ja.zyczenie?' Zdjąłem ją z listy życzeń.':''}`)
  }catch(e){blad(opisBledu(e))}finally{S.disabled=false;S.textContent=et}}
async function usun(){const b=$('d-del');if(b.textContent!=='Na pewno usunąć?'){b.textContent='Na pewno usunąć?';return}
  b.disabled=true;const r=F.rec;try{await db.usun('karty',r.id);$('dlg').close();toast(r.nazwa+': usunięto z albumu')}catch(e){blad('Nie udało się usunąć karty. Spróbuj ponownie.')}finally{b.disabled=false}}
function zamknij(e){e?.preventDefault();if(F?.zmiana&&$('d-x').textContent==='Zamknij'){$('d-x').textContent='Porzucić zmiany?';return}$('dlg').close()}

/* ---------- skanowanie ---------- */
// wyn = odpowiedź skanera na ekranie, i = wybrana karta albo null, gdy trzeba wskazać jedną z kilku
// dodane = co trafiło do albumu w tym skanowaniu, pominiete = karty, przy których wybrano „Nie dodawaj”
let skaner=null,wyn=null,dodane=[],pominiete=new Set,zdj=null,lampa=false;
const ileDodano=k=>dodane.reduce((s,x)=>s+(!k||x.karta===k?x.n:0),0);
const ustSk=()=>({stan:'NM',jezyk:'EN',segregator:'',odRazu:false,...ls.get('skan')});
const stanSk=(t,typ='szukam')=>{$('sk-stan').textContent=t;$('scan').dataset.typ=typ};
async function otworzSkaner(){
  if(!kat)return toast('Poczekaj chwilę, wczytuję katalog.');if(!db)return toast('Przeglądarka blokuje zapis, więc nie mogę dodawać kart.');
  dodane=[];pominiete=new Set;wyn=null;zdj=null;lampa=false;rysujUst();rysujWynik();$('scan').showModal();
  if(!skaner)try{const{utworzSkaner}=await import('./skaner.js');skaner=utworzSkaner({el:{video:$('sk-v'),obraz:$('sk-img'),ramka:$('sk-ramka'),okno:$('scan')},dane:()=>[kat,slo],stan:stanSk,wynik:pokazWynik})}
    catch{return stanSk('Nie mogę wczytać skanera. Sprawdź internet i spróbuj ponownie.','blad')}
  if(await skaner.wlacz()){$('sk-lampa').hidden=!skaner.latarka.jest;$('sk-lampa').setAttribute('aria-pressed',false)}}
function rysujUst(){const u=ustSk(),s=segr.some(x=>x.id===u.segregator)?u.segregator:'';
  $('sk-segr').innerHTML='<option value="">Bez segregatora</option>'+segr.map(x=>`<option value="${esc(x.id)}">${esc(x.nazwa)}</option>`).join('');
  $('sk-segr').value=s;$('sk-st').value=u.stan;$('sk-jez').value=u.jezyk;$('sk-razu').checked=u.odRazu;
  $('sk-jako').textContent=[u.stan||'stan nieustalony',JEZ[u.jezyk]||'język nieustalony',nazwaS(s),u.odRazu&&'bez pytania'].filter(Boolean).join(', ')}
function pokazWynik(o){
  if(!$('scan').open)return;
  // jedna niepewna propozycja, a zestaw ma kilka wersji tej karty: od razu daję wybór
  wyn={...o,i:o.karty.length===1&&(o.pewna||wersje(o.karty[0]).length<2)?o.karty[0]:null,inne:false};
  if(wyn.i!==null){const k=karta(wyn.i);if(k.sid)odswiezCeny([k.karta]);if(o.pewna&&ustSk().odRazu&&k.warianty.length<2&&!wAlbumie(k.karta))return dodajSkan(0)}
  stanSk(zdj?.pliki.length>1?`Zdjęcie ${zdj.n} z ${zdj.pliki.length}`:'',o.karty.length?'mam':'szukam');rysujWynik()}
// inne wydania karty o tej samej nazwie, od najnowszych
const takieSame=i=>{const o=[];kat.forEach((c,j)=>{if(c[2]===kat[i][2])o.push(j)});return o.sort((a,b)=>slo.zestawy[kat[b][0]].d.localeCompare(slo.zestawy[kat[a][0]].d))};
const wAlbumie=id=>album.filter(r=>r.karta===id&&r.status!=='sprzedana').length;
// wersje karty w jednym zestawie: ta sama nazwa, inna ilustracja i numer, np. 30 Pikachu z 30th Celebration
const wersje=i=>{const o=[];for(let j=0;j<kat.length;j++)if(kat[j][0]===kat[i][0]&&kat[j][2]===kat[i][2])o.push(j);return o};
const kafelS=(i,ten=false)=>{const k=karta(i),n=wAlbumie(k.karta);return`<button type="button" class="pocket" data-sw="${i}" aria-label="${esc([k.nazwa,k.numer,k.zestaw,n&&maszK(egz(k.karta))].filter(Boolean).join(' '))}"><span class="pic">${mini(k)}${obraz(k)}</span><span><b>${esc(k.nr)}</b><small>${esc(ten?k.ilustrator||k.rzadkosc:k.zestaw)}</small>${ten?'':`<small>${k.rok}</small>`}</span>${n?`<span class="tag tagr">${ileRodz(egz(k.karta)).replace(/reverse holo/,'reverse').split(', ').map((t,x,a)=>a.length>1?t:'masz '+t).join('<br>')}</span>`:''}</button>`};
const rysujSkan=()=>{const c=$('sk-skan'),b=wyn?.skan;if(!c||!b)return;c.width=b.width;c.height=b.height;c.getContext('2d').drawImage(b,0,0)};
const mojSkan=()=>wyn.skan?'<figure><span class="pic"><canvas id="sk-skan" aria-label="Twoja karta ze zdjęcia"></canvas></span><figcaption>Twoja karta</figcaption></figure>':'';
// Wybór karty: propozycje skanera, wszystkie wersje z tego zestawu od najbardziej podobnej, na końcu inne zestawy.
function wyborS(){const b=wyn.i??wyn.karty[0],K=karta(b),bl=new Map(wyn.blisko||[]),W=wersje(b),jest=new Set(wyn.i===null?[]:[wyn.i]),nowe=a=>a.filter(x=>!jest.has(x)&&jest.add(x));
  const pr=wyn.i===null?nowe(wyn.karty):[],wz=nowe(W).sort((x,y)=>(bl.get(x)??999)-(bl.get(y)??999)||x-y),po=wyn.i===null?[]:nowe(wyn.wszystkie).slice(0,6),iz=nowe(takieSame(b)),jedna=pr.every(x=>kat[x][2]===kat[b][2]);
  const blok=(t,a,ten,kl)=>a.length?`${t?`<h4>${esc(t)}</h4>`:''}<div class="${kl}">${a.map(x=>kafelS(x,ten)).join('')}</div>`:'';
  return`<h3>${wyn.i!==null?'Wybierz właściwą kartę':jedna&&(pr.length>1||wz.length)?'Która to wersja?':'Która to karta?'}</h3><div class="sk-por">${mojSkan()}<p>${wyn.przedruk&&wyn.i===null?'Numer jest ten sam. Przedruk ma znaczek jubileuszu.':W.length>1?`Zestaw ${esc(K.zestaw)} ma ${ile(W.length,'wersję','wersje','wersji')} karty ${esc(K.nazwa)}. Porównaj ilustrację i numer na dole karty.`:'Porównaj ilustrację i numer na dole karty.'}</p></div>`
    +blok(wz.length||iz.length?'Najbardziej podobne':'',pr,false,'sk-siatka')+blok('Wersje z zestawu '+K.zestaw,wz,true,'sk-siatka')+blok('Podobne karty',po,false,'reel')+blok('Inne zestawy',iz.slice(0,60),false,'reel')
    +`<div class="sk-acts sk-dolne">${wyn.i!==null?'<button type="button" data-swroc>Wróć</button>':'<button type="button" data-sdalej>Pomiń</button>'}<button type="button" data-sszukaj>Szukaj w katalogu</button></div>`}
// Informacja, że karta była już skanowana albo jest w albumie, z pytaniem o następny egzemplarz
function juzMam(k,ma){const w=ileDodano(k.karta),pop=!w&&pominiete.has(k.karta);if(!ma.length&&!pop)return'';
  if(pop&&!ma.length)return'<div class="sk-juz" role="alert"><b>Tę kartę już skanowałeś i pominąłeś</b></div>';
  const duza=t=>t&&t[0].toUpperCase()+t.slice(1),op=ma.slice(0,3).map(r=>`<li>${esc(duza([wariant(r.wariant),ocena(r),JEZ[r.jezyk],nazwaS(r.segregator),r.dodano&&'dodana '+dzien(r.dodano)].filter(Boolean).join(', ')))}</li>`).join('');
  return`<div class="sk-juz" role="alert"><b>${w?'Ta karta była już skanowana':'Ta karta jest już w albumie'}</b><strong>Masz ${esc(sztuki(ma))}</strong><ul>${op}${ma.length>3?`<li>i jeszcze ${ma.length-3}</li>`:''}</ul><span>${dodane[0]?.karta===k.karta?'Dodałeś ją przed chwilą. ':''}Masz w ręku następny egzemplarz?</span></div>`}
function rysujWynik(){const e=$('sk-wynik'),o=dodane[0];e.hidden=!wyn;$('sk-dol').hidden=!!wyn;$('scan').dataset.wynik=wyn?'tak':'';
  $('sk-ost').hidden=!o;if(o)$('sk-ost').innerHTML=`<span>Dodano: <b>${esc(o.nazwa)}</b>${o.w?', '+esc(ileRodz(Array(o.n).fill({wariant:o.w}),true).replace(/^1 /,'')):''}${o.karta&&egz(o.karta).length?`<small>Masz ${esc(sztuki(egz(o.karta)))}${ileDodano()>1?`. Dodane teraz: ${ile(ileDodano(),'karta','karty','kart')}`:''}</small>`:''}</span>${o.id?'<button type="button" id="sk-cofnij">Cofnij</button>':''}`;
  if(!wyn)return;e.parentElement.scrollTop=0;
  if(wyn.zly){e.innerHTML='<h3>Nie mogę otworzyć tego pliku</h3><p>Wybierz zdjęcie JPG albo PNG.</p><div class="sk-acts"><button type="button" data-sdalej>Dalej</button></div>';return}
  if(!wyn.karty.length){e.innerHTML='<h3>Nie poznaję tej karty</h3><p>Zrób zdjęcie z bliska, bez odblasków, z całą kartą w kadrze.</p><div class="sk-acts"><button type="button" class="hot" data-sszukaj>Szukaj w katalogu</button><button type="button" data-sdalej>Pomiń</button></div>';return}
  if(wyn.i===null||wyn.inne){e.innerHTML=wyborS();return rysujSkan()}
  const k=karta(wyn.i),ma=album.filter(r=>r.karta===k.karta&&r.status!=='sprzedana').sort((a,b)=>String(b.dodano).localeCompare(String(a.dodano))),W=k.warianty.length?k.warianty:[['',0]],jed=W.length===1,nw=wersje(wyn.i).length,tyle=v=>ma.filter(r=>r.wariant===v).length;
  e.innerHTML=`${wyn.pewna||wyn.reczna?'':'<p class="sk-spr">Sprawdź, czy to ta karta.</p>'}<div class="sk-karta"><div><h3>${esc(k.nazwa)}</h3><p>${esc(k.numer)}, ${esc(k.zestaw)}, ${k.rok}</p></div>${jed?`<div class="sk-cena"><span class="rz1">${znakR(W[0][0])}${ikonaR(W[0][0],k)}</span><p class="num" data-cs="0"></p></div>`:''}</div>
    <div class="sk-por">${mojSkan()}<figure><span class="pic">${mini(k)}${obraz(k,{leniwie:false})}</span><figcaption>Obraz z bazy</figcaption></figure><button type="button" data-sinne>Obraz się nie zgadza${nw>1?`<small>${ile(nw,'wersja','wersje','wersji')} w zestawie</small>`:''}</button></div>
    ${juzMam(k,ma)}${jed?'':`<h4>Jaki to rodzaj karty?</h4><p class="mut">${roznice(W,k)} ${PODP}</p>`}
    <div class="sk-war">${W.map((v,n)=>`<div class="rb"><button type="button" class="hot" data-sd="${n}">${jed?ma.length?'Dodaj następny egzemplarz':'Dodaj do albumu':`<span>${esc(wariant(v[0])||'Dodaj')}</span><small class="num" data-cs="${n}"></small>${tyle(v[0])||ma.length?`<small>${tyle(v[0])?'masz '+tyle(v[0]):'nie masz'}</small>`:''}`}</button>${jed?'':ikonaR(v[0],k)}</div>`).join('')}</div>
    <div class="sk-acts"><button type="button" data-sdalej>${ma.length?'Nie dodawaj':'Pomiń'}</button><button type="button" data-sedyt>Więcej pól</button></div>`;rysujSkan();cenySk()}
// ceny wpisuję w gotowe miejsca, żeby spóźniona cena nie przerysowała przycisku pod palcem
function cenySk(){if(wyn?.i==null)return;const k=karta(wyn.i);$('sk-wynik').querySelectorAll('[data-cs]').forEach(e=>{const v=k.warianty[+e.dataset.cs]||['',0],c=cenaKarty(k.karta,v[1],v[0]);e.textContent=c&&kurs?zl(naZl(c.eur)):''})}
const pusteK=()=>Object.fromEntries(POLA.map(x=>[x,LICZBY.includes(x)?null:'']));
async function dodajSkan(n){if(wyn.zapis)return;wyn.zapis=true;const i=wyn.i,k=karta(i),v=k.warianty[n]||['',0],u=ustSk(),t=new Date().toISOString(),id=db.noweId();
  try{await db.zapisz('karty',id,{...pusteK(),karta:k.karta,nazwa:k.nazwa,numer:k.numer,zestaw:k.zestaw,zestawId:k.zestawId,rok:k.rok,rzadkosc:k.rzadkosc,typ:k.typ,ilustrator:k.ilustrator,wariant:v[0],cm:v[1]||0,stan:u.stan,jezyk:wyn.jezyk||u.jezyk,segregator:segr.some(x=>x.id===u.segregator)?u.segregator:'',data:dzis(),waluta:'PLN',status:'kolekcja',dodano:t,zmieniono:t});
    dodane.unshift({id,karta:k.karta,n:1,w:v[0],nazwa:`${k.nazwa} ${k.numer}`});if(dodane.length===1)utrwal();poDodaniu(i)}
  catch(e){if(wyn)wyn.zapis=false;stanSk(opisBledu(e),'blad')}}
function poDodaniu(i=wyn?.i??undefined){wyn=null;rysujWynik();const d=$('sk-dol');d.inert=true;setTimeout(()=>{d.inert=false},500);if(zdj)return nastepneZdjecie();skaner.dalej(i)}
async function nastepneZdjecie(){const f=zdj.pliki[zdj.n++];wyn=null;rysujWynik();if(!f){zdj=null;if(skaner.zywy)skaner.wrocDoAparatu();else{$('sk-img').hidden=true;stanSk('Gotowe. Wybierz kolejne zdjęcia albo zamknij skaner.')}if(skaner.zywy)skaner.dalej();return}
  const z=zdj,o=await skaner.zdjecie(f);if(zdj!==z)return;pokazWynik(o||{karty:[],wszystkie:[],pewna:false,zly:true})}
$('sk-wynik').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!wyn)return;const d=b.dataset;
  if('sd'in d)return dodajSkan(+d.sd);
  if('sw'in d){wyn.i=+d.sw;wyn.inne=false;wyn.reczna=true;const k=karta(wyn.i);if(k.sid)odswiezCeny([k.karta]);return rysujWynik()}
  if('sinne'in d){wyn.inne=true;return rysujWynik()}
  if('swroc'in d){wyn.inne=false;return rysujWynik()}
  if('sdalej'in d){const i=wyn.i??wyn.karty[0];if(wyn.i!==null)pominiete.add(klucz(wyn.i));wyn=null;rysujWynik();return zdj?nastepneZdjecie():skaner.dalej(i)}
  if('sedyt'in d){const u=ustSk();return otworz(karta(wyn.i),null,{stan:u.stan,jezyk:wyn.jezyk||u.jezyk})}
  if('sszukaj'in d){const n=wyn.i!==null?karta(wyn.i).nazwa:'';$('scan').close();resetK();$('q').value=n;idz('katalog');if(!n)$('q').focus()}});
$('sk-ost').addEventListener('click',async e=>{if(e.target.id!=='sk-cofnij')return;const o=dodane.shift();try{await db.usun('karty',o.id)}catch{}rysujWynik()});
$('sk-ust').addEventListener('input',()=>{ls.set('skan',{stan:$('sk-st').value,jezyk:$('sk-jez').value,segregator:$('sk-segr').value,odRazu:$('sk-razu').checked});rysujUst()});
$('sk-lampa').addEventListener('click',()=>{lampa=!lampa;skaner.latarka.ustaw(lampa);$('sk-lampa').setAttribute('aria-pressed',lampa)});
for(const i of['sk-gal','sk-foto'])$(i).addEventListener('change',e=>{const f=[...e.target.files];e.target.value='';if(!f.length||!skaner)return;zdj={pliki:f,n:0};nastepneZdjecie()});
$('sk-x').addEventListener('click',()=>$('scan').close());
$('scan').addEventListener('close',()=>{skaner?.wylacz();wyn=null;zdj=null;$('sk-img').hidden=true;$('sk-img').removeAttribute('src');if(dodane.length){toast(`Dodano ${ile(ileDodano(),'kartę','karty','kart')}`);odswiezCeny(mojeKarty())}});

/* ---------- pliki ---------- */
function pobierz(nazwa,data,typ){const u=URL.createObjectURL(new Blob([data],{type:typ})),a=document.createElement('a');a.href=u;a.download=nazwa;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),6e4);toast('Zapisuję plik w pobranych')}
const kopia=()=>JSON.stringify({wersja:1,utworzono:new Date().toISOString(),karty:album,segregatory:segr,zyczenia:[...zycz,...obs]},null,1);
const poKopii=()=>{ls.set('kopia',{t:Date.now(),n:album.length});stanKopii()};
function zapiszKopie(){if(!album.length)return toast('Album jest pusty.');pobierz('holoklaser-kopia-'+dzis()+'.json',kopia(),'application/json');poKopii()}
async function wyslijKopie(){if(!album.length)return toast('Album jest pusty.');const f=new File([kopia()],'holoklaser-kopia-'+dzis()+'.json',{type:'application/json'}),t=new File([f],f.name.replace('.json','.txt'),{type:'text/plain'});
  for(const p of[f,t])if(navigator.canShare?.({files:[p]}))try{await navigator.share({files:[p],title:'Kopia albumu kart'});return poKopii()}catch(e){if(e.name==='AbortError')return}
  zapiszKopie()}
function stanKopii(){const k=ls.get('kopia'),d=k&&Math.floor((Date.now()-k.t)/864e5);$('m-kiedy').textContent=k?`Ostatnia kopia: ${d?d===1?'wczoraj':d+' dni temu':'dzisiaj'}, ${ile(k.n,'karta','karty','kart')}.`:`Nie masz jeszcze kopii. Album jest tylko ${TEL?'w tym telefonie':'na tym komputerze'}.`}
const skrypt=u=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=no;document.head.append(s)});
async function excel(){if(!album.length)return toast('Album jest pusty.');try{if(!window.XLSX)await skrypt('lib/xlsx.full.min.js')}catch{return toast('Nie udało się przygotować pliku. Spróbuj ponownie.')}
  const K=[['Nazwa',r=>r.nazwa],['Numer',r=>r.numer],['Zestaw',r=>r.zestaw],['Rok',r=>Number(r.rok)||''],['Rzadkość',r=>r.rzadkosc],['Rodzaj',r=>wariant(r.wariant)],['Język',r=>JEZ[r.jezyk]||''],['Stan',r=>r.stan],['Ocena',r=>r.firma?r.firma+' '+r.ocena:''],['Segregator',r=>nazwaS(r.segregator)],['Miejsce',r=>r.miejsce],['Data zakupu',r=>r.data],['Cena zakupu',r=>r.cena??''],['Waluta',r=>r.waluta],['Kurs',r=>r.kurs??''],['Dostawa i opłaty (zł)',r=>r.koszty??''],['Koszt razem (zł)',r=>Math.round(koszt(r)*100)/100],['Gdzie kupiona',r=>r.zrodlo],['VAT',r=>({faktura:'Faktura z VAT',marza:'VAT-marża'}[r.vat]||'Prywatnie')],['Status',r=>STATUS[r.status]||''],['Wartość rynkowa (zł)',r=>r.status==='sprzedana'?'':Math.round((wartosc(r)?.zl||0)*100)/100||''],['Cena Cardmarket (euro)',r=>{const c=cenaKarty(r.karta,r.cm,r.wariant);return c?Math.round(c.eur*100)/100:''}],['Cena wystawienia (zł)',r=>r.cenaW??''],['Serwis',r=>r.serwis],['Data sprzedaży',r=>r.status==='sprzedana'?r.dataS:''],['Cena sprzedaży (zł)',r=>r.status==='sprzedana'?r.cenaS??'':''],['Prowizja i wysyłka (zł)',r=>r.status==='sprzedana'?r.kosztyS??'':''],['Zysk (zł)',r=>r.status==='sprzedana'?Math.round(zysk(r)*100)/100:''],['Id Cardmarket',r=>r.cm||''],['Notatki',r=>r.notatki]];
  const w=XLSX.utils.aoa_to_sheet([K.map(k=>k[0]),...album.map(r=>K.map(k=>k[1](r)??''))]);w['!cols']=K.map(k=>({wch:Math.max(10,k[0].length+2)}));w['!cols'][0].wch=26;w['!cols'][2].wch=26;w['!autofilter']={ref:w['!ref']};
  const b=XLSX.utils.book_new();XLSX.utils.book_append_sheet(b,w,'Album');if(zycz.length)XLSX.utils.book_append_sheet(b,XLSX.utils.aoa_to_sheet([['Nazwa','Numer','Zestaw','Rok','Maksymalna cena (zł)'],...zycz.map(z=>[z.nazwa,z.numer,z.zestaw,Number(z.rok)||'',z.maks??''])]),'Życzenia');pobierz('holoklaser-'+dzis()+'.xlsx',XLSX.write(b,{type:'array',bookType:'xlsx'}),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')}
async function import_(f){const e=$('m-imp');let d;try{d=JSON.parse(await f.text());if(!Array.isArray(d.karty))throw 0}catch{e.textContent='To nie jest plik kopii albumu. Wybierz inny.';return}
  if(!db){e.textContent='Przeglądarka blokuje zapis.';return}
  const ok=(a,ist,pole)=>(Array.isArray(a)?a:[]).filter(r=>r&&/^[\w.~:@+-]{1,160}$/.test(r.id)&&typeof r[pole]==='string'&&!ist.some(x=>x.id===r.id)),n=ok(d.karty,album,'nazwa'),W=[['segregatory',ok(d.segregatory,segr,'nazwa')],['karty',n],['zyczenia',ok(d.zyczenia,[...zycz,...obs],'karta')]],Z=W.flatMap(([kn,a])=>a.map(({id,...r})=>['zapisz',kn,id,r]));
  try{await db.wsad(Z);e.textContent=`Dodano ${ile(n.length,'egzemplarz','egzemplarze','egzemplarzy')}, pominięto ${d.karty.length-n.length}.`;odswiezCeny(mojeKarty())}catch(x){e.textContent=opisBledu(x)}}
async function menu(){const s=album.filter(r=>r.status==='sprzedana');$('m-sold').hidden=!s.length;$('m-soldtxt').textContent=`${ile(s.length,'karta','karty','kart')}, zysk przed podatkiem ${zl(s.reduce((a,r)=>a+zysk(r),0))}`;$('m-imp').textContent='Wybierz plik kopii';stanKopii();const l=ls.get('lista');$('m-lista').hidden=!l;if(l&&kat){const z=zListy(l.l);$('m-listatxt').textContent=`${SKAD[z.p]||'Lista z linku'}, ${ile(z.L.size,'karta','karty','kart')}, stan z ${dzien(new Date(l.t).toISOString())}.`}$('menu').showModal()}

/* ---------- zdarzenia ---------- */
const op=(o,f)=>Object.entries(o).map(([k,v])=>`<option value="${k}">${f(k,v)}</option>`).join('');
$('f-stan').innerHTML=op(STAN,(k,v)=>`${k}: ${v}`)+'<option value="">Nieustalony</option>';$('f-jezyk').innerHTML=op(JEZ,(k,v)=>v)+'<option value="">Nieustalony</option>';$('sk-st').innerHTML=$('f-stan').innerHTML;$('sk-jez').innerHTML=$('f-jezyk').innerHTML;
for(const p of['a','k'])$(p+'-filt').addEventListener('click',()=>{const f=$(p+'-filters');f.hidden=!f.hidden;$(p+'-filt').setAttribute('aria-expanded',!f.hidden)});
$('a-filters').addEventListener('input',()=>rysujAlbum());$('k-filters').addEventListener('input',()=>{ileK=60;rysujKatalog()});
$('kd-b').addEventListener('submit',e=>{if(e.target.id==='gr-f'){e.preventDefault();zapiszG()}});
$('k-kol').addEventListener('click',()=>{const e=$('kf-sort');e.value=e.value==='drogie'?'':'drogie';ileK=60;rysujKatalog()});
$('k-view').addEventListener('click',()=>{const g=gdzieK();widokK[g]=widokK[g]==='lista'?'kafelki':'lista';ls.set('widokK',widokK);rysujKatalog()});
$('a-view').addEventListener('click',()=>{widok=widok==='lista'?'kieszenie':'lista';ls.set('widok',widok);rysujAlbum()});
const edytuj=id=>{const r=album.find(x=>x.id===id);if(r)otworz({karta:r.karta,nazwa:r.nazwa,numer:r.numer,zestaw:r.zestaw,zestawId:r.zestawId,rok:r.rok,rzadkosc:r.rzadkosc,typ:r.typ,ilustrator:r.ilustrator},r)};
$('d-links').addEventListener('click',e=>{const b=e.target.closest('[data-strona]');if(!b)return;$('dlg').close();pokazKarte(+b.dataset.strona)});
$('d-ownlist').addEventListener('click',e=>{const b=e.target.closest('[data-id]');if(b)edytuj(b.dataset.id)});
$('k-more').addEventListener('click',()=>{ileK+=60;rysujKatalog()});$('k-custom').addEventListener('click',()=>otworz({karta:'',typ:'Colorless'}));
$('form').addEventListener('submit',zapisz);$('form').addEventListener('input',e=>{if(e.target.type==='file')return;F.zmiana=true;$('d-x').textContent='Zamknij';przelicz()});

$('d-x').addEventListener('click',zamknij);$('dlg').addEventListener('cancel',zamknij);$('d-del').addEventListener('click',usun);
$('dlg').addEventListener('close',()=>{F=null});
$('more').addEventListener('click',menu);$('m-x').addEventListener('click',()=>$('menu').close());
$('m-xlsx').addEventListener('click',excel);$('m-json').addEventListener('click',zapiszKopie);$('m-share').addEventListener('click',wyslijKopie);$('m-ceny').addEventListener('click',()=>{$('menu').close();idz('start');odswiezKurs();odswiezCeny(mojeKarty(),true)});
$('m-file').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f)import_(f)});

/* ---------- porównanie z inną listą kart ---------- */
// Adres #porownaj=pcx/me06:067,076x2;30th:001 pokazuje, czego brakuje w albumie i co jest tylko w nim (x2 = dwie sztuki, pcx = PokéCardex).
// Adres #dodaj=… działa tak samo, ale pokazuje tylko braki. Listę pamięta ta przeglądarka, więc porównanie można powtórzyć z menu.
const SKAD={pcx:'PokéCardex'};let por=null;
const zListy=t=>{const m=/^(?:(\w+)\/)?([\w.:,;~-]+)$/.exec(t),L=new Map,zle=[];if(m)for(const g of m[2].split(';')){const[z,l]=g.split(':');for(const x of(l||'').split(',').filter(Boolean)){const[,n,ileS]=/^(.+?)(?:x(\d{1,2}))?$/.exec(x),i=poKluczu.get(z+'-'+n);i===undefined?zle.push(z+'-'+n):L.set(i,(L.get(i)||0)+(+ileS||1))}}return{p:m?.[1]||'link',L,zle}};
function zLinku(){const m=/^#(dodaj|porownaj)=(.+)$/.exec(decodeURIComponent(location.hash));if(!m||!kat||!db)return;
  history.replaceState(history.state,'',location.pathname+location.search);const z=zListy(m[2]);if(!z.L.size)return toast('W linku nie ma kart z katalogu.');
  if(m[1]==='porownaj')ls.set('lista',{l:m[2],t:Date.now()});otworzPor(z,m[1]==='porownaj')}
function otworzPor(z,obie){por={...z,obie,bez:new Set};rysujPor();$('imp').showModal();$('imp').scrollTop=0}
function rysujPor(){const M=mam(),{L}=por,k=[...L],bylo=k.filter(([i])=>M.has(klucz(i))).length,co=SKAD[por.p]||'liście z linku';
  por.br=k.map(([i,n])=>[i,n-(M.get(klucz(i))||0)]).filter(x=>x[1]>0);const wyb=por.br.filter(([i])=>!por.bez.has(i)),szt=wyb.reduce((s,x)=>s+x[1],0),tylko=por.obie?mamTeraz().filter(r=>{const i=poKluczu.get(r.karta);return i===undefined||!L.has(i)}):[];
  $('imp-t').textContent=por.br.length?`Brakuje ${ile(por.br.length,'karty','kart','kart')}`:'Masz już wszystkie karty';
  $('imp-b').innerHTML=`<p style="margin:0">${por.obie?`${esc(co)}: <b>${ile(k.length,'karta','karty','kart')}</b>. W albumie masz z nich <b>${bylo}</b>.`:`W linku: ${ile(k.length,'karta','karty','kart')}. Masz już ${bylo}.`}</p>`
    +(por.br.length?`<div><h3>Do dodania</h3><p class="mut" style="margin:0 0 8px">Naciśnij kartę, której nie chcesz dodać. Lista nie podaje rodzaju, więc wpiszę najzwyklejszy. Karty, które mają kilka rodzajów, sprawdzisz potem w albumie.</p><div class="sk-siatka">${por.br.map(([i,n])=>{const x=karta(i);return`<button type="button" class="pocket" data-br="${i}" aria-pressed="${!por.bez.has(i)}" aria-label="${esc(x.nazwa+' '+x.numer+' '+x.zestaw)}"><span class="pic">${mini(x)}${obraz(x)}</span><span><b>${esc(x.nazwa)}</b><small>${esc(x.nr)}, ${esc(x.zestaw)}</small></span>${n>1?`<span class="tag">${n} szt.</span>`:''}</button>`}).join('')}</div></div>`:'')
    +(tylko.length?`<div><h3>Tylko w albumie: ${tylko.length}</h3><p class="mut" style="margin:0 0 8px">Tych kart nie ma w ${co==='PokéCardex'?'PokéCardex':'tej liście'}. Sprawdź, czy to nowe karty, czy pomyłki skanera.</p><ul class="own por">${tylko.map(r=>{const x=zAlbumu(r);return`<li><span class="chip" style="--c:${kolor(r)}">${esc(String(r.numer).split('/')[0])}${obraz(x,{jez:r.jezyk})}</span><span>${esc(r.nazwa)} ${esc(r.numer)}<small>${esc(r.zestaw)}</small></span><button type="button" data-id="${esc(r.id)}">Edytuj</button></li>`}).join('')}</ul></div>`:'')
    +(por.zle.length?`<p style="margin:0">Nie znam numerów: ${esc(por.zle.slice(0,8).join(', '))}.</p>`:'');
  $('imp-ok').hidden=!por.br.length;$('imp-ok').disabled=!szt;$('imp-ok').textContent=szt?`Dodaj ${ile(szt,'kartę','karty','kart')}`:'Nic nie zaznaczono';$('imp-nie').textContent='Zamknij'}
async function dodajZListy(){const{p}=por,b=$('imp-ok'),t=Date.now(),Z=[];b.disabled=true;let n=0;
  for(const[i,szt]of por.br)if(!por.bez.has(i))for(let q=0;q<szt;q++){const k=karta(i),gl=Ceny.glowna(k.warianty)[0],v=k.warianty.find(x=>x[0]===gl)||k.warianty[0]||['',0],d=new Date(t-n++*1e3).toISOString(),id=p+'-'+k.karta;
    Z.push(['zapisz','karty',q||db.daj('karty',id)?db.noweId():id,{...pusteK(),karta:k.karta,nazwa:k.nazwa,numer:k.numer,zestaw:k.zestaw,zestawId:k.zestawId,rok:k.rok,rzadkosc:k.rzadkosc,typ:k.typ,ilustrator:k.ilustrator,wariant:v[0],cm:v[1]||0,zgad:k.warianty.length>1,waluta:'PLN',status:'kolekcja',notatki:p==='pcx'?'Przeniesiona z PokéCardex':'',dodano:d,zmieniono:d}])}
  try{await db.wsad(Z);utrwal();odswiezCeny(mojeKarty());toast(`Dodano ${ile(n,'kartę','karty','kart')}`);await new Promise(f=>setTimeout(f));rysujPor();$('imp').scrollTop=0;if(!por.obie){$('imp').close();idz('start')}}catch(e){toast(opisBledu(e));b.disabled=false}}
$('imp-ok').addEventListener('click',dodajZListy);$('imp-nie').addEventListener('click',()=>$('imp').close());$('imp').addEventListener('close',()=>{if(!$('imp').open)por=null});
$('imp-b').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.id)return edytuj(b.dataset.id);const i=+b.dataset.br;por.bez.has(i)?por.bez.delete(i):por.bez.add(i);b.setAttribute('aria-pressed',!por.bez.has(i));const y=$('imp').scrollTop;rysujPor();$('imp').scrollTop=y});
$('m-por').addEventListener('click',()=>{const l=ls.get('lista');if(!l||!kat)return;$('menu').close();otworzPor(zListy(l.l),true)});

/* ---------- start ---------- */
let instal=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();instal=e;$('m-inst').hidden=false;if(tab==='zyczenia')poZmianie()});addEventListener('appinstalled',()=>{instal=null;$('m-inst').hidden=true;setTimeout(odczytPow,1500)});
$('m-instal').addEventListener('click',async()=>{if(!instal)return;instal.prompt();await instal.userChoice;instal=null;$('m-inst').hidden=true});
okienkoR({$,esc});
/* ---------- okienko szukania ---------- */
const Szk=utworzOkno({$,esc,rzad,ile,ls,karta,kolor,obraz,cenaK,skrot,mam,moje,dodatkowa,kat:()=>kat,slo:()=>slo,tab:()=>tab,saZyczenia:()=>zycz.length+obs.length>0,idz:t=>idz(t),rysuj:()=>rysuj(),odNowa(){ileK=60;if(tab==='gosc')goscF='wszystkie'}});

/* ---------- rzadkości ---------- */
const Rz=utworzRzadkosci({$,esc,ile,zl,ls,toast,mini,obraz,folia,maObraz,karta,kolor,skrot,wartosc,zAlbumu,moje,mam,nrK:id=>poKluczu.get(id),kat:()=>kat,slo:()=>slo,album:()=>album,tab:()=>tab,poTrendach:()=>{if($('kd').open)rysujKarte()}});
/* ---------- radar ---------- */
const Ra=utworzRadar({$,esc,ile,zl,ls,toast,wroc,mini,obraz,folia,maObraz,karta,kolor,mam,pokazKarte,nrK:id=>poKluczu.get(id),kat:()=>kat,slo:()=>slo,zycz:()=>zycz,tab:()=>tab,kurs:()=>kurs?.k||0,trendy:()=>Rz.trendy(),idz:t=>idz(t),rysuj:()=>rysuj(),rysujKarte:()=>{if($('kd').open)rysujKarte()}});
/* ---------- wymiana ---------- */
const Wym=utworzWymiane({$,esc,zl,ile,dzien,dzis,ls,lb,toast,STAN,JEZ,POLA,wroc,wAplikacji,mini,obraz,znakR,karta,klucz,kolor,kartyZ,moje,mam,dodatkowa,naLink,zLinkuI,wartosc,koszt,doSpr,odswiezCeny,opisBledu,zapytanie,idz:t=>idz(t),rysujKarte:()=>{if($('kd').open)rysujKarte()},
  nrK:id=>poKluczu.get(id),kat:()=>kat,slo:()=>slo,album:()=>album,zycz:()=>zycz,db:()=>db,tab:()=>tab,gotowy:()=>stanA==='jest',pobiera:()=>!!pobieram,trafia:(i,tk)=>pkt(H[i],tk),rysujJesli:T=>{if(T.includes(tab))rysuj()},
  pokaz(t){const inny=tab!==t;tab=t;zazn=null;if(inny&&!/^#[wp]=/.test(location.hash))wpis();rysuj();scrollTo(0,0)},zaznaczW(){bezSerii();sf='';idz('album');zazn=new Set;widok='kieszenie';$('z-co').value='oddam';rysujAlbum()}});

/* ---------- booster czy pojedyncze karty ---------- */
const Opl=utworzOplaca({$,esc,zl,ile,ls,lb,dzien,karta,klucz,kartyZ,moje,mam,kup1,cenaE,cenyList,otworzKup,kat:()=>kat,slo:()=>slo,kurs:()=>kurs?.k||0,cenyZ:()=>Ceny.zbiorczeZ(),TYPY:Oferty.TYPY,typy:Oferty.typy,od:Oferty.od,
  bezBoxu:id=>!Sklepy.doKupienia(slo.zestawy.find(x=>x.id===id))?.typy.includes('box'),pokazBraki(z){pokazK({z});$('kf-mam').value='nie';ileK=60;rysujKatalog()}});

async function polacz(){try{db=await otworzMagazyn()}catch{stanA='brak';return}
  db.sluchaj('segregatory',a=>{segr=a.sort((x,y)=>x.nazwa.localeCompare(y.nazwa,'pl'));if(sf&&!segr.some(x=>x.id===sf))sf='';poZmianie()});
  db.sluchaj('zyczenia',a=>{a.sort((x,y)=>String(y.dodano).localeCompare(String(x.dodano)));zycz=a.filter(z=>!Alerty.zKlucza(z.karta));obs=a.filter(z=>Alerty.zKlucza(z.karta));poZmianie();pilnujCen();Wym.zmiana();if($('kup').open)rysujKup()});
  db.sluchaj('ceny',()=>{poZmianie();if($('kd').open)rysujKarte();if($('scan').open)cenySk();if(F)przelicz()});
  db.sluchaj('karty',a=>{album=a;stanA='jest';poZmianie();Wym.zmiana();if(por&&$('imp').open)rysujPor()})}
let plan=0;const poZmianie=()=>{if(!plan)plan=requestAnimationFrame(()=>{plan=0;rysuj();Opl.rysuj()})};
function stopka(){if(!slo)return;const A=Partner.aktywni();$('foot-t').textContent='Katalog: otwarta baza TCGdex, stan z '+new Date(slo.stan+'T12:00').toLocaleDateString('pl-PL',{day:'numeric',month:'long',year:'numeric'})+'. Nazwy i obrazy kart należą do Nintendo, Creatures, GAME FREAK i The Pokémon Company. Ta strona nie jest z nimi powiązana.'+(A.length?' Linki oznaczone „reklama” są partnerskie: za zakup możemy dostać prowizję.'+(A.some(n=>/amazon/i.test(n))?' Jako Partner Amazon zarabiam na kwalifikujących się zakupach.':''):'')}
async function partnerzy(){try{const r=await fetch('partnerzy.json');if(r.ok&&Partner.ustaw(await r.json())){stopka();poZmianie()}}catch{}}
async function rusz(){Oferty.zPamieci(ls);Grading.zPamieci(ls);Grading.wczytaj(ls).then(x=>{if(x){poZmianie();if($('kd').open)rysujKarte()}});partnerzy();zdjecia();const t=location.hash.slice(1),t0=t.split('?')[0];tab=WID.includes(t0)?t0:'start';const s=history.state;if(s?.n){wpisN=s.n;wpisG=s.g}else{wpisN=++wpisO;try{history.replaceState({n:wpisN,g:0,p:{}},'')}catch{}}rysuj();
  await Promise.all([wczytajKatalog(),polacz()]);if(s?.p&&!$('q').value&&tab===t0)zWpisu(s.p);rysuj();zLinku();zKatalogu();zCeny();Wym.zHash();Ra.zHash();Wym.odswiez();odswiezKurs().then(pilnujCen);
  const pr=/^proba-skanera(?:=(\d+))?$/.exec(t);if(pr&&kat)(await import('./proba.js')).proba({kat,slo,karta,adresObrazu,album,ile:+pr[1]||20});
  if(album.length)utrwal();Rz.przygotuj();await odswiezCeny(mojeKarty());zapiszDzien()}
addEventListener('hashchange',zLinku);addEventListener('hashchange',zCeny);addEventListener('hashchange',zKatalogu);addEventListener('hashchange',Wym.zHash);addEventListener('hashchange',Ra.zHash);addEventListener('online',()=>{odswiezKurs();odswiezCeny(mojeKarty())});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&kat){Wym.odswiez();odswiezKurs();odswiezCeny(mojeKarty())}});
Staty.obsluga($('statystyki'));
rusz();
if('serviceWorker'in navigator&&location.protocol==='https:'){const mial=!!navigator.serviceWorker.controller;navigator.serviceWorker.register('sw.js').catch(()=>{});const od=Date.now();navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!mial)return;if(Date.now()-od<2e4&&!document.querySelector('dialog[open]')&&!$('q').value)location.reload();else $('nowa').hidden=false});let spr=od;document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-spr>18e5){spr=Date.now();navigator.serviceWorker.getRegistration().then(r=>r?.update()).catch(()=>{})}})}
$('nowa-ok').addEventListener('click',()=>location.reload());
