# GigLink Sverige - PRD

## Översikt
Lokal gig-marknadsplats (inspirerad av Foodora men för lokala uppdrag i Sverige). Användare lägger upp uppdrag, andra ansöker; annonsören accepterar en ansökan och chatt öppnas privat mellan parterna.

## Tech Stack
- Backend: FastAPI + Motor (MongoDB), JWT/bcrypt, alla svar på svenska
- Frontend: Expo SDK 54 + expo-router (TypeScript), helt på svenska
- Bilder: expo-image-picker → base64 (fungerar i Expo Go)
- Tema: Vit/Charcoal med Electric Blue (#0055FF)

## Funktioner
- **Auth + 18-årsverifiering**: email, lösenord, användarnamn, namn, DOB, kön, fordon
- **Profil**: profilbild (base64), bio, ålder (beräknas), kön, fordon, betygsnitt
- **Lägg upp jobb**: titel, beskrivning, bild (valfri), pris (kr), kategori, tidsåtgång, plats + lat/lng
- **8 kategorier**: Gräsklippning, Snöskottning, Flytthjälp, Skräphämtning, Bilrekond, Montering, Fönsterputsning, Övrigt
- **Karta över Sverige** med pris-pins (visuell simulering, lat 55-69 / lng 11-24)
- **Ansökningsflöde**: arbetare ansöker med valfritt meddelande → annonsör ser ansökningar med profilkort (ålder, betyg, fordon) → väljer en → övriga avvisas automatiskt → privat chatt öppnas
- **Polling-baserad chatt** (3 s refresh) mellan annonsör och arbetare
- **Vänner**: sök användare, skicka/acceptera vänförfrågan
- **Plånbok** (simulerad SEK): 1000 kr startbalans, insättning 100/500/1000 kr, automatisk överföring vid jobb-slutförande
- **Betyg & omdömen**: 1-5 stjärnor efter slutfört jobb
- **Anmälningssystem**: flagga annons eller användare → sparas i `reports`-kollektionen för manuell granskning
- **5 flikar**: Utforska / Mina jobb / Lägg upp / Chatt / Profil

## API (alla under /api)
- /auth/signup, /auth/login, /auth/me
- /users/me (PATCH), /users/search, /users/{id}
- /categories
- /jobs (POST/GET), /jobs/mine, /jobs/{id}, /jobs/{id}/complete
- /jobs/{id}/apply, /jobs/{id}/applications, /applications/mine, /applications/{aid}/accept, /applications/{aid}/reject
- /messages (POST), /messages/threads, /messages/{other_id}
- /friends/request, /friends/accept, /friends
- /wallet, /wallet/topup
- /ratings (POST), /ratings/{uid}
- /reports

## Begränsningar
- Karta är visuell (ingen react-native-maps); lat/lng anges manuellt
- Inga riktiga betalningar (allt simulerat)
- Anmälningar granskas manuellt via DB (ingen admin-panel)
