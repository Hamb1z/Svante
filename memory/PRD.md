# Servora - PRD

## Översikt
Servora (tidigare GigLink Sverige) — lokal gig-marknadsplats inspirerad av Foodora men för uppdrag/tjänster. Användare lägger upp uppdrag, andra ansöker; annonsören väljer en arbetare och chatt öppnas.

## Tech Stack
- Backend: FastAPI + Motor (MongoDB), JWT/bcrypt, svenska svar
- Frontend: Expo SDK 54 + expo-router, TypeScript, helt på svenska
- Karta: **react-native-maps** med default provider (Apple Maps iOS, Google Maps Android Expo Go)
- Plats: **expo-location** för aktuell position (med behörigheter)
- Färgschema: Vit (#FFFFFF), svart (#0A0A0A), Electric Blue (#0055FF), guld (#FFD700) för premium

## Nya funktioner (Servora-uppdatering)
- **Riktig karta över Sverige** — knapp "🗺️ SVERIGE" på utforska-fliken → `/map` visar alla jobb som pins (gula för premium) över hela Sverige (initialRegion lat 62.5 / lng 16.5)
- **Karta per jobb** — kartikon i jobbdetaljens topbar → `/job/{id}/map` visar:
  - 📍 jobbets plats (röd/gul pin)
  - 🟢 din egen position (om plats delas)
  - 🔵 motpartens live-position (om accepterat, uppdateras var 10:e sekund)
- **Premium-jobb** — kryssruta vid postning → guld banner "BRÅDSKANDE · PREMIUM" + gul ram på kortet + sorteras högst upp i listan + gula pins på kartan
- **Plats-tracking** — `/api/users/me/location` POST: arbetare/annonsörer delar position; visas live på jobbets karta för motparten

## Funktioner totalt
- Auth + 18-årsverifiering med användarnamn, kön, fordon
- Lägg upp jobb: titel, bild, beskrivning, pris (kr), kategori, tidsåtgång, plats + lat/lng + premium-flagga
- 8 svenska kategorier: Gräsklippning, Snöskottning, Flytthjälp, Skräphämtning, Bilrekond, Montering, Fönsterputsning, Övrigt
- Ansökningsflöde med profilkort (ålder, betyg, fordon) — annonsör väljer en, övriga avvisas automatiskt
- Polling-chatt (3 s) mellan parter
- Vänner: sök, vänförfrågningar
- SEK-plånbok (1000 kr start, 100/500/1000 kr insättning, auto-överföring vid slutfört jobb)
- Betyg 1-5 stjärnor + recensioner
- Anmälningssystem (jobb & användare)

## API
- /auth/{signup,login,me}
- /users/{me,search,{id}} + /users/me/location (POST lat/lng)
- /categories
- /jobs (POST med is_premium, GET), /jobs/mine, /jobs/{id}, /jobs/{id}/complete
- /jobs/{id}/apply, /jobs/{id}/applications, /applications/{aid}/{accept,reject}, /applications/mine
- /messages (POST), /messages/threads, /messages/{other}
- /friends/{request,accept}, /friends
- /wallet, /wallet/topup
- /ratings (POST), /ratings/{uid}
- /reports (POST)

## Frontend routes
- /sign-in, /sign-up
- /(tabs)/{explore,my-gigs,post,messages,profile}
- /job/{id} (detalj med ansökningar + premium banner + karta-knapp)
- /job/{id}/map (riktig karta med jobbet och båda parter)
- /map (Sverige-karta med alla jobb)
- /chat/{id}, /user/{id}, /friends, /wallet, /edit-profile

## Begränsningar
- I Expo Go: kartan använder Apple Maps (iOS) eller Google Maps utan API-nyckel (Android). I produktion krävs Google Maps API-nyckel för Android.
- Lat/lng anges manuellt i post-formuläret (kan utökas till "tryck på karta" i framtiden).
- Live-positionsuppdateringar polas var 10:e sekund (ingen WebSocket).
