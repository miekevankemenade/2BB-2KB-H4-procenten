# 2BB/2KB H4 Procenten – oefenen met Professor Pi Pluis

Leergame voor hoofdstuk 4 Procenten, voor 2BB (basis) en 2KB (kader) in één app.

**Voor leerlingen:** https://miekevankemenade.github.io/2BB-2KB-H4-procenten/
**Docentenpagina:** https://miekevankemenade.github.io/2BB-2KB-H4-procenten/docent.html
**Spel GTA Prijsjacht:** https://miekevankemenade.github.io/2BB-2KB-H4-procenten/gta.html

## Hoe werkt het?

- De leerling kiest bij de start **Basis** of **Kader**.
- Er zijn 5 levels (§ 4.1 t/m 4.5). Elk level begint met een uitleg-animatie van Pi Pluis.
  De leerling moet de uitleg helemaal bekijken en een controlevraag goed hebben.
- Iedereen maakt eerst opdracht 1 t/m 3. Daarna kiest de app de route:
  - alles in één keer goed → uitdagend (U-opdracht)
  - de helft van de punten of minder → ondersteunend (O-opdracht)
  - anders → doorlopend
- Bij elke opdracht: hint, **Hulp van Pi Pluis** (leest voor en maakt de nodige getallen dik), rekenmachine en voorlezen.
- De leerling schrijft altijd de berekening op.
- Spel: munten, reeksen, sterren per level, badges en een winkel voor Pi Pluis.
- Eindtoets: 15 vragen, één poging, geen hints, met een cijfer. Gaat open als alle levels af zijn.

**Punten:** 2 punten in één keer goed, 1 punt bij de 2e poging of na een hint.
**Cijfer eindtoets:** (punten ÷ totaal × 9) + 1.

## GTA Prijsjacht (gta.html)

Extra spel bij H4: de leerling rijdt met een auto door Gemini City langs drie winkels, rekent de prijzen uit en koopt bij de goedkoopste.

**3D-stad in GTA-stijl** (`gta3d.js`, met three.js): een eiland met vier wijken (Centrum overdag, Havenkwartier met containers en kranen, Boulevard bij zonsondergang, VIP-District 's nachts met neon). De camera volgt de auto. Er is verkeer, er lopen voetgangers (die springen opzij, niemand wordt aangereden), er liggen munten op straat, en er zijn een minikaart, een GPS-pijl, remsporen bij driften, motorgeluid, een toeter en Radio Pi FM.
Bij een fout antwoord krijg je een Wanted-ster en komt de politie achter je aan: rijd weg (na 10 seconden ben je een ster kwijt), of ga naar **SPUIT & WIS** (€ op de kaart). Word je gepakt, dan betaal je munten boete. Typ je in een invulvak, dan staat de stad op pauze. Werkt 3D niet op een computer, dan rijden de GPS-knoppen je meteen naar de winkel.
Toetsen: pijltjes/WASD, spatie = handrem, C = camera, H = toeter, R = radio, M = geluid, F = volledig scherm, Tab = klassement, Q = beeldkwaliteit. Tikken op de stad = GPS erheen.

**⚡ Energie en oplaadvragen:** de auto rijdt op energie, die tijdens het rijden leegloopt (een volle accu ≈ 1,4 km). Is hij op, dan kruipt de auto nog maar en gaat het oplaadstation open. Opladen = een vraag goed maken met een invulbare verhoudingstabel (pijlen ÷ en ×, tussenstap, antwoord), net als in het boek. De vragen gaan over 6.1 rekenen met een verhoudingstabel (prijzen, ook per kilo), 6.2 van aantallen naar procenten (afronden op hele procenten), 6.3 korting en 6.4 prijsverhoging. Basis krijgt handige getallen, kader lastigere. In één keer goed: +45% energie; na een hint of 2e poging: +30%. Twee keer fout: de uitwerking verschijnt en er komt een nieuwe vraag. Bij een fout geeft het spel gerichte tips (bijv. "dat is het kortingsbedrag, haal het nog van de oude prijs af"). De resultaten per onderwerp staan in de voortgang (veld `tank`) en in de tekst voor Forms. Leerlingen kunnen ook zelf eerder opladen met ⚡ of toets E. De vragen staan in `gta-tank.js`.

**🏁 Checkpoints met een som:** bij elke winkel (P1, P2, P3) moet de leerling eerst een som goed hebben voordat de aanbieding zichtbaar wordt. Onderweg naar de volgende winkel staat een blauwe ⚡-ring op de route (halverwege, als de rit lang genoeg is); erdoorheen rijden opent ook een som. Deze sommen zijn verplicht: het scherm heeft geen sluitknop en gaat pas dicht als de som goed is (na 2× fout: uitwerking en een nieuwe som). Elke goede som geeft energie.

**🧭 Makkelijker sturen en navigatie:** de auto draait rustiger naarmate hij harder rijdt en trekt zichzelf recht langs de weg als je het stuur loslaat (rijstrookhulp); topsnelheid 86 km/u (sportwagen 115). De GPS-route begint altijd vóór de auto en keert nooit op een kruispunt; een gemist routepunt wordt overgeslagen in plaats van dat je teruggestuurd wordt (dat gaf de rondjes). Bovenin staat een navigatieregel zoals in een echte auto ("Over 35 m rechtsaf, naar GameZone (P2)" of "Keer om"). De minikaart is groter, toont de bestemming met een witte ring en een paarse pijl aan de rand als die buiten beeld ligt. Klik op de minikaart, de 🗺️-knop of toets K voor een grote kaart van de hele stad; klik daarop om ergens een route heen te maken.

**🎯 Duidelijke missie + rekenmachine ernaast:** elke missie begint met een gele doelbalk ("Zoek de laagste prijs voor …") en een stappenplan met vinkjes: ① rijd naar P1, P2, P3 → ② reken bij elke winkel de prijs uit → ③ kies de laagste prijs en koop de deal. Bij elke bezochte winkel staat een eigen prijsvakje, zodat leerlingen niets hoeven te onthouden; hun eigen laagste prijs wordt gemarkeerd. Is het eindantwoord fout, dan zie je per winkel ✓ of ✗. De ingevulde winkelprijzen tellen als berekening en worden opgeslagen voor de docent. De rekenmachine staat altijd naast de opdracht (ook naast de som bij een checkpoint en naast de eindtoets), onthoudt de laatste sommen en heeft een knop "Zet in vak" die de uitkomst in het laatst gekozen vakje zet. Tijdens het rekenen staat de stad op pauze.

**Echter beeld:** gevels met bakstenen, beton, glas en pleister, winkelpuien op de begane grond, stoepranden, zebrapaden, lantaarnpalen, verkeerslichten, bankjes, bomen en palmen, schaduwen, reflecties in glas en autolak, een lucht met zon of sterren, en auto's met echte vormen (sedan, hatchback, SUV, busje, taxi, Nederlandse politie). Knop **HOOG/LAAG** of toets Q: op een trage computer schakelt het spel zelf naar LAAG.

**GTA-kleuren:** donkere panelen, goud voor missies, groen voor geld, paars voor de GPS-route. Geen echt GTA-logo of -lettertype (die zijn beschermd).

**Samen rijden met de klas:** leerlingen die dezelfde klas invullen (bijv. 2K1) rijden samen in de stad. Ze zien elkaars auto met naam (voornaam + eerste letter achternaam), een klassement (Tab of 👥) en meldingen als iemand een missie haalt. Supabase brengt de laptops alleen met elkaar in contact; de posities gaan daarna rechtstreeks van laptop naar laptop (WebRTC). Zo blijft het binnen het gratis Supabase-plan (100 berichten per seconde). Op sommige schoolnetwerken worden rechtstreekse verbindingen geblokkeerd; dan rijdt iedereen gewoon alleen. In de proefmodus rijd je altijd alleen.

- 4 wijken × 6 missies (Centrum: korting en verhoging · Havenkwartier: euro's tegen procenten · Boulevard: btw en twee stappen · VIP-District: alles door elkaar, met tijdbonus).
- Basis en kader hebben elk eigen getallen. De goede antwoorden rekent het spel zelf uit.
- Eerst alle drie de winkels bezoeken, berekening verplicht. Fout antwoord = Wanted-ster (bij 5: boete in munten).
- Hint (met puntjes), Hulp van Pi Pluis, rekenmachine, voorlezen, garage met munten.
- Een wijk gaat open als de vorige af is (goed of overgeslagen).
- Eindbaas-toets: 12 vragen, één poging, opent na 18 goede missies. Cijfer = goed ÷ 12 × 9 + 1.
- Opslaan met een leerlingcode, net als de Pi Pluis-app. Op de docentenpagina staat het spel als aparte app: **2BB/2KB GTA Prijsjacht** (voortgang) en **2BB/2KB GTA Prijsjacht · eindtoets** (cijfers).
- Docent: knop *Testen zonder opslaan* zet alles open en slaat niets op.

## Bestanden

| Bestand | Wat is het? |
|---|---|
| `index.html` | De app en alle opdrachten. |
| `les.js` | Uitleg-animaties, routes, niveau basis/kader, hulp van Pi Pluis, berekening verplicht. |
| `pipluis.js` | Pi Pluis, munten, badges, levels en winkel. |
| `pipluis/` | De plaatjes van Pi Pluis. |
| `docent.html` + `docent-extra.js` | Resultaten voor de docent, met niveau, route, uitleg, hints en eindtoets per leerling. |
| `gta.html` + `gta.js` | Het spel GTA Prijsjacht: missies, toets, opslaan. |
| `gta3d.js` | De 3D-stad: auto, verkeer, politie, geluid, minikaart, samen rijden. |
| `gta-tank.js` | Energie en oplaadvragen (verhoudingstabel, 6.1 t/m 6.4). |
| `config.js` | Supabase-gegevens en de naam van de app (`MODULE`). |
| `supabase.sql` | Script voor de tabellen (bestaan al in het project). |

## Online zetten

GitHub → **Settings** → **Pages** → *Deploy from a branch* → **main** en **/ (root)**.

## Nieuw: pimp je auto, politie en straf

- **Garage & Winkel** (`gta-garage.js`): munten uitgeven aan andere auto's (sportwagen is sneller), lak, velgen, monsterbanden, spoiler, stickers, neon onder de auto, zwaailicht, race-uitlaat met vlammen, nitro (Shift), toeters en radiozenders. Met 👀 draait de camera om je auto.
- **Politie-patrouilles** rijden altijd rond. Foute deal, keihard langs de politie (flitser), een politieauto rammen of over de stoep racen = Wanted-ster.
- **5 seconden straf (stilstaan):** botsen, iemand aanrijden of door rood rijden.
- **Pijltje boven de auto** aan/uit met 🧭 of P.

## 60 vragen per leerling
- Elke leerling moet **60 vragen** maken in de missies. De teller staat bovenin (📝 23/60); op docent.html staat hij in de kolom "Opdrachten af".
- Wat meetelt: klas 1 alle opdrachten in de missies (rijden naar een punt en vragen beantwoorden; de 20 missies samen hebben er minstens 64). Klas 2: de verplichte som bij elke winkel en de hoofdvraag van elke missie (4 per missie).
- Energie- en checkpointvragen tellen niet mee voor de 60.
- **De eindtoets gaat pas open na 60 vragen.**
- **Munten per goed antwoord:** missievraag in één keer goed +5 🪙, anders +2 🪙; energie- of checkpointvraag +3 / +1 🪙. Daarbovenop blijft de missiebeloning.

## Update 15 december
- Groot spelscherm; missie en vragen verschijnen als **pop-up** (spel pauzeert). Klik op de missie linksboven of op 📋 Missie om hem te openen.
- **Geen stoplichten** meer; tegen auto's aanrijden geeft geen straf; de **politie rijdt nooit tegen je aan**; je raakt **nooit munten kwijt** als straf (Busted = alleen terug naar het bureau).
- Auto's rijden harder, **driften** (hard insturen of spatie) met **slipsporen** die blijven liggen.
- **💰 Buit jatten**: breng de buit naar de werkplaats voor +15 🪙; klasgenoten kunnen de buit jatten (niet je munten).
- **🔥 Schansen**: spring door de vuurring, maak de opdracht en krijg +50 🪙.
- **🔧 Werkplaats**-knop in de stad (auto aanpassen met verdiende munten).
- **✍️ Berekening opschrijven = +2 🪙 extra** bij een goed antwoord.

## Update 16 december
- **🙂 Makkelijk rijden** (standaard): rustiger, rijstrookhulp en zelf afremmen voor auto's en mensen. 🏁 PRO-stand voor gamers.
- Grotere minikaart. Ronde, mooiere auto's. Motorgeluid kiezen in de werkplaats.
- **🚶 Uitstappen** (U): rondlopen, winkels binnengaan (👕 kleding, 💈 kapper, 🍔 snackbar, 🕹️ arcade). Kleding en kapsels kopen = eerst een rekenvraag goed. **💦 Waterpistool** (spatie): voetgangers worden nat en vallen om; de politie natspuiten = Wanted-ster.

## Update: nieuwe plekken, tuning en de naam GTW
- De game heet nu **GTW – Grand Theft Wiskunde**.
- 🏟️ **Stadion**: mini-voetbal met keepers. Loop of ren tegen de bal, scoor = +3 🪙.
- 🏖️ **Strand** (west, naast de stad): zwemmen in zee, liggen op een handdoek (L) laadt langzaam energie op.
- ⛽ **Tankstation**: rijd onder het dak → vraag → tank vol. Met een shop.
- 🛒 **Supermarkt**: boodschappen kopen voor energie.
- 🐒 **Apenjungle**: parcours (horden, palen, balk, trampoline, toren) met tijd en record, +8 🪙.
- Te voet: spatie = springen, X = waterpistool, V = 🩴 slipper, L = liggen. Knoppen voor tablets.
- 🚀 **Tuning** in de werkplaats: turbo, booster (supernitro) en een compleet tuningpakket.
- 🗺️ **Grote kaart**: alle plekken met naam en icoon, plus een lijst; klik en je auto rijdt erheen.

## Update: eigen huis, auto's jatten, de cel en nieuwe voertuigen
- 🏠 **Mijn huis** (blok linksonder het midden): kopen voor 100 🪙 na een rekenvraag, inrichten met meubels en muurkleur (gta-huis.js). Bed = +50% energie (1× per 3 min), koelkast = +20% (1× per 2 min).
- 🚗 **Auto jatten**: te voet naast een auto op straat staan en U drukken. Inleveren bij Spuit & Wis = +10 🪙. De politie in de buurt = Wanted-ster.
- 🔒 **Busted = de cel**: 15 seconden in de cel bij het politiebureau, of meteen vrij met een goede "borg"-rekenvraag (B).
- 🚌 **Nieuwe voertuigen** in de werkplaats: motor, go-kart, limousine, pick-up, ijscowagen en stadsbus.

## Update: auto terugvinden
- Te voet wijst een groene pijl boven je hoofd naar je auto, de navigatie zegt hoe ver hij is en de minikaart volgt jou (met 🚗 erop).
- J (of de 🚗-knop) = je auto komt op de weg naast je staan.
- 4BB: de paarse GPS-route naar de missieplek staat altijd aan. De navigatiepijl is een duidelijke platte pijl geworden.

## Update: waar is mijn opdracht?
- Gele 🎯-knop (toets O): GPS naar je opdracht. Zwevende bordjes "🎯 OPDRACHT" in de stad, gouden ring op de minikaart en grote kaart, en bovenaan de kaartlijst "Jouw opdracht".
- Klas 1: het punt wordt niet verklapt (de leerling zoekt het zelf met de assen).

## Update: groene looproute naar je auto
- Te voet tekent de minikaart (en de grote kaart) een groene route van jou naar je auto, die steeds opnieuw wordt berekend terwijl je loopt. De paarse missieroute verschijnt weer zodra je instapt.
- Op de grote kaart staat het pijltje JIJ bij jezelf en draait het mee; je auto staat er als 🚗 JOUW AUTO.

## Update: uitgaan, meerijden, wegblazer en beter sturen
- 🪩 Disco (dansbattle), 🎬 Bios (3 eigen korte films + popcorn), 🎳 Bowling en 🎤 Karaoke (eigen liedjes) in gta-uitgaan.js. Entree = een rekenvraag (10 min geldig).
- ⌨️ Alle toetsen in het spel: T of de ⌨️-knop. Uitstappen kan nu ook tijdens het rijden.
- 👥 Meerijden: te voet naast de auto van een klasgenoot staan en U drukken.
- 💨 Wegblazer (G): blaast klasgenoten, politie en voetgangers bij je weg (elke 8 s).
- Sturen reageert sneller, ook bij lage snelheid; de rijstrookhulp trekt niet meer terug als je een bocht maakt.
- Verkeer springt bij afslaan niet meer naar een andere rijbaan.
- Fix (4BB): vlak bij de missieplek liep de stad vast.

## Update: school, burger, zwembad, fiets en meer voertuigen
- 🏫 School (huiswerkclub en kantine), 🍔 Burger Baas met drive-thru, 🏊 binnenzwembad met glijbaan.
- Nieuwe voertuigen: fiets, taxi, cabrio, ambulance, brandweerauto, vrachtwagen.

## Update: huisdieren
- 🐾 Dierenwinkel met hondenpark. Huisdier kopen (rekenvraag), vachtkleur kiezen, naam geven. Het dier volgt je te voet; de papegaai en mini-draak vliegen mee. Klasgenoten zien je huisdier (zonder de naam).
