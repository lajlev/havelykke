# Havelykke

**Spil / Play:** https://lajlev.github.io/havelykke/

## Dansk

Havelykke er et originalt solo-flisespil med have-tema. Du har 20 ture til at anlægge en kolonihave: hver tur vælger du en flise og en dyrebrik fra planteskolen, lægger dem i din have og samler point for haveområder og dyr (bier, pindsvin, frøer, sommerfugle og rødhalse). Spillet findes på dansk og engelsk.

**Spil lokalt:** åbn `index.html` i en browser. Der er intet build-trin og ingen afhængigheder.

**Kør testene** (kræver Node.js):

```sh
node tests/engine.test.js
```

## English

Havelykke is an original, garden-themed solo tile-drafting game. You have 20 turns to grow an allotment garden: each turn you draft a tile and a creature token from the nursery, place them in your garden, and score points for terrain groups and creatures (bees, hedgehogs, frogs, butterflies and robins). Available in Danish and English.

**Play locally:** open `index.html` in a browser. There's no build step and no dependencies.

**Run the tests** (requires Node.js):

```sh
node tests/engine.test.js
```

## Opsætning af login / Login setup

### Dansk

Login med Google, synkronisering og highscores er **valgfrie**. Spillet virker præcis som før uden login, uden konfiguration og når det åbnes som fil (`file://`); så vises ingen login-knapper, og highscores står som "ikke tilgængelige".

Den nuværende opsætning:

- **Firebase-projekt:** `lillefar-com` (se `.firebaserc`). Web-app-konfigurationen ligger i `js/firebase-config.js`. Den er offentlig af natur: den identificerer projektet, og adgangen styres af login og sikkerhedsreglerne. Sæt den til `null` for at slå login og highscores helt fra.
- **Login:** Authentication → Sign-in method → **Google** er slået til. Under Authentication → Settings → Authorized domains står `lajlev.github.io` og `localhost`.
- **Database:** en Firestore-database med navnet **`havelykke`** (ikke `(default)`) i `europe-west1`, i production mode. Klienten bruger `databaseId: "havelykke"` fra konfigurationen.
- **Regler og indekser:** `firestore.rules` og `firestore.indexes.json`; `firebase.json` peger på databasen `havelykke`. Udrul ændringer med:

  ```sh
  firebase deploy --only firestore
  ```

- **Data:** `users/{uid}` (kun brugeren selv kan læse og skrive: udfordringer, bedste scores og indstillinger) og `scores` (alle kan læse; kun en logget-ind bruger kan oprette sin egen, ingen kan rette eller slette).

Vil du bruge dit eget projekt: opret et Firebase-projekt, tilføj en web-app og kopiér dens konfiguration til `js/firebase-config.js` (med `databaseId`), slå Google til under Authentication, tilføj dit domæne under Authorized domains, opret en Firestore-database (production mode, europe-west) og kør `firebase deploy --only firestore`.

**Bemærk:** scores sendes fra browseren, så en teknisk kyndig spiller kan forfalske en score inden for reglernes grænser (0–250). Det er accepteret for et hyggespil.

### English

Google sign-in, sync and highscores are **optional**. The game works exactly as before without signing in, without a config, and when opened as a file (`file://`); then no sign-in buttons are shown and highscores are marked "unavailable".

The current setup:

- **Firebase project:** `lillefar-com` (see `.firebaserc`). The web app config is in `js/firebase-config.js`. It is public by design: it identifies the project, and access is controlled by sign-in and the security rules. Set it to `null` to turn sign-in and highscores off completely.
- **Sign-in:** Authentication → Sign-in method → **Google** is enabled. Authentication → Settings → Authorized domains lists `lajlev.github.io` and `localhost`.
- **Database:** a Firestore database named **`havelykke`** (not `(default)`) in `europe-west1`, in production mode. The client uses `databaseId: "havelykke"` from the config.
- **Rules and indexes:** `firestore.rules` and `firestore.indexes.json`; `firebase.json` targets the `havelykke` database. Deploy changes with:

  ```sh
  firebase deploy --only firestore
  ```

- **Data:** `users/{uid}` (only the user can read and write it: challenges, best scores and settings) and `scores` (anyone can read; only a signed-in user can create their own entry; nobody can edit or delete).

To use your own project: create a Firebase project, add a Web app and copy its config into `js/firebase-config.js` (with `databaseId`), enable Google under Authentication, add your domain under Authorized domains, create a Firestore database (production mode, europe-west) and run `firebase deploy --only firestore`.

**Note:** scores are submitted from the browser, so a technically minded player could fake a score within the rules' limits (0–250). That is accepted for a casual game.

## Release notes / Changelog (required)

**Every user-visible change must add an entry to the "What's new" log in `js/changelog.js`** (newest entry first, with Danish `da` and English `en` items, a bumped `version` and the `date`). The app version label and the "What's new" dialog read from that file, so update it in the same commit as the change.
