#!/usr/bin/env node
// Dodaje program partnerski: node narzedzia/partner.mjs "Nazwa programu" "przykładowy link skopiowany z panelu"
// Potem: python3 narzedzia/wydaj.py i wysłanie zmian. Wszystkie linki do tego sklepu na stronie same stają się partnerskie
// i dostają oznaczenie „reklama”.
import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
import { wzorZLinku, ustaw, link } from '../partnerzy.js';
const P = fileURLToPath(new URL('../partnerzy.json', import.meta.url)), [nazwa, przyklad] = process.argv.slice(2);
if (!nazwa || !przyklad) { console.log('Użycie: node narzedzia/partner.mjs "Nazwa" "link z panelu"'); process.exit(1); }
const w = wzorZLinku(przyklad); if (w.blad) { console.error(w.blad); process.exit(1); }
const L = JSON.parse(fs.readFileSync(P, 'utf8')).filter(x => x.nazwa !== nazwa && !x.domeny.some(d => w.domeny.includes(d)));
L.push({ nazwa, ...w }); fs.writeFileSync(P, JSON.stringify(L, null, 1) + '\n'); ustaw(L);
console.log('Zapisano:', nazwa, w.domeny.join(', '), '\nWzór:', w.wzor, '\nPrzykład:', link('https://' + w.domeny[0] + '/przykladowy-produkt?a=1', 'proba').href);
