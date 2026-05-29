# Servora - PRD (uppdaterad)

## Senaste uppdateringen
- **Filterskärm** `/filter`: sortera (Nyaste / Högsta pris / Lägsta pris), filtrera på kategori (8 svenska), minsta pris (snabbval 0/100/200/500/1000+ kr), stad, endast premium. Sparas i lokal storage och appliceras automatiskt på Utforska. Filter-knapp ersatte kategori-chips.
- **Publiceringsavgifter** (dras från plånbok):
  - 20 kr för vanlig annons
  - +10 kr för premium (30 kr totalt)
  - Visas på publicera-knappen + hint-text under
- **Ta bort annons**: röd "Ta bort annons"-knapp i jobbdetaljens botten — endast egen annons med status=open. Backend `DELETE /api/jobs/{id}` rensar även alla ansökningar. Hindrar borttagning om pending applications finns.
- **Kom-ihåg-e-post**: e-post sparas i AsyncStorage vid lyckad inloggning/registrering. Sign-in fyller i den automatiskt nästa gång.
- **Mörkt läge**: tema-toggle på profilskärmen (sol/måne-ikon). Sparas i storage. ThemeProvider exponerar `useTheme()` med både paletter (LIGHT/DARK). Toggle, lagring + UI på profilskärmen + tabbar fungerar — full app-täckande omfärgning kommer i nästa iteration när jag konverterar resterande StyleSheets till runtime-stilar.
- **Premium-beskrivning rensad** — texten "Högre chans till mer betalt" är borttagen.

## Befintliga funktioner
Auth + 18 år, profil (bild, kön, fordon), 8 kategorier, ansökningsflöde, polling-chatt, vänner, betyg, anmälningar, riktig karta över Sverige + per-jobb karta med live-positioner, SEK-plånbok.

## API (nytt/uppdaterat)
- POST /api/jobs — drar 20 kr (+10 kr om premium) från plånbok; returnerar 400 vid otillräckligt saldo
- DELETE /api/jobs/{id} — 403 om ej egen, 400 om status≠open eller pending ansökningar finns, annars tar bort jobbet + alla applications

## Mörkt läge - status
- ✅ Toggle finns i profil och sparas
- ✅ Tabbar respekterar mode via re-render
- ⚠️ Skärmar (utforska, sign-in m.fl.) använder fortfarande ljus palett pga StyleSheet.create-cachning vid modul-laddning. Full dark mode kräver att alla stylesheets flyttas in i komponenter.

## Begränsningar
- Mörkt läge påverkar inte alla skärmar än
- Filtrering är klient-sidan (jobben hämtas alla, sedan filtreras lokalt)
