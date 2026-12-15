/* Havelykke – version and player-facing changelog (single source of truth). Newest entry first. */
(function (root) {
  'use strict';

  var CHANGELOG = [
    {
      version: '1.9.15', date: '2026-12-15',
      items: {
        da: ['En guirlande hænger langs toppen af rammen i julen.'],
        en: ['A garland hangs along the top of the frame in the Christmas edition.']
      }
    },
    {
      version: '1.9.14', date: '2026-12-15',
      items: {
        da: [
          'Knapperne «Placér flise» og «Fortryd» har ikke længere en gavesæk i julen.',
          'Julens «3 ens»-knap har ikke længere en gavesæk og hedder nu «3 ens – Skift alle brikker».',
          'Mulige felter til fliser pulserer ikke længere.',
          'Når du vælger en plads til en flise med to terræner, drejes den automatisk, så den passer bedst muligt til nabofliserne. Du kan stadig dreje den bagefter.'
        ],
        en: [
          'The “Place tile” and “Undo” buttons no longer have a gift sack in the Christmas edition.',
          'The Christmas “3 alike” button no longer has a gift sack and now reads “3 alike – Swap all tokens”.',
          'Possible tile spots no longer pulse.',
          'When you pick a spot for a two-terrain tile, it now turns automatically to match its neighbouring tiles as well as possible. You can still rotate it afterwards.'
        ]
      }
    },
    {
      version: '1.9.13', date: '2026-12-15',
      items: {
        da: [
          'Større markører for, hvilke væsner der kan placeres på en flise.',
          'Gavesæk-knapperne i julen hedder nu bare «Frit valg» og «Skift brikker».',
          'Brikkerne har ikke længere nogen kant, hverken i planteskolen, på brættet eller i reglerne og pointoversigten.'
        ],
        en: [
          'Larger markers for which creatures can be placed on a tile.',
          'The Christmas gift sack buttons are now simply labelled “Free pick” and “Swap tokens”.',
          'Tokens no longer have any border, in the market, on the board, or in the rules and score overview.'
        ]
      }
    },
    {
      version: '1.9.12', date: '2026-12-15',
      items: {
        da: [
          'Hjerte- og stjernemærket er væk fra fliserne. Når du lægger en hjerte- eller stjernebrik, vises en frøpose (gavesæk i juleudgaven) i stedet ved siden af point-animationen.'
        ],
        en: [
          'The heart and star badge is gone from the tiles. When you place a heart or star tile, a seed packet (gift sack in the Christmas edition) now shows next to the points animation instead.'
        ]
      }
    },
    {
      version: '1.9.11', date: '2026-12-15',
      items: {
        da: [
          'I juleudgaven viser knapperne i bunden nu en gavesæk og navnet på handlingen – intet andet.'
        ],
        en: [
          'In the Christmas edition the action buttons now show a gift sack and the name of the action, nothing more.'
        ]
      }
    },
    {
      version: '1.9.10', date: '2026-12-15',
      items: {
        da: [
          'Nye fliser og dyr afspiller ikke længere udpakningsanimationen.',
          'Boksene omkring fliserne og dyrene i planteskolen er væk.'
        ],
        en: [
          'New tiles and tokens no longer play the unwrap animation.',
          'The boxes around the market tiles and tokens are gone.'
        ]
      }
    },
    {
      version: '1.9.9', date: '2026-12-15',
      items: {
        da: [
          'Når du peger på en boks i planteskolen, løfter både flisen og dyret sig en anelse med en stor, blød skygge, og de bliver lidt større.'
        ],
        en: [
          'When you hover a box in the nursery, both the tile and the token rise slightly with a big, soft shadow and grow a little larger.'
        ]
      }
    },
    {
      version: '1.9.8', date: '2026-12-15',
      items: {
        da: [
          'Fliser og dyr i planteskolen har ikke længere skygge i hvile; de får en flad skygge, når du peger på dem. Øvrige hover-effekter (løft og farveskift) er fjernet.'
        ],
        en: [
          'Tiles and tokens in the nursery no longer have a shadow at rest; they get a flat shadow when you hover them. The other hover effects (lift and colour change) are removed.'
        ]
      }
    },
    {
      version: '1.9.7', date: '2026-12-15',
      items: {
        da: [
          'Tydeligere forskel på placerede brikker og de dyr, der kan placeres: placerede brikker er flade skiver med en neutral lys kant, mens mulighederne på fliserne er lidt mindre og helt uden kant, så de kan ses som pladser, der kan besættes.'
        ],
        en: [
          'Clearer difference between placed tokens and the creatures that can be placed: placed tokens are flat discs with a neutral light ring, while the options on tiles are slightly smaller and have no border at all, so they read as slots that can be filled.'
        ]
      }
    },
    {
      version: '1.9.6', date: '2026-12-15',
      items: {
        da: [
          'Ny rund flueben-knap på den flise, du er ved at placere: tryk på den for at plante flisen direkte på banen, uden at gå ned til knappen i bunden.'
        ],
        en: [
          'New round check-mark button on the tile you are positioning: tap it to place the tile right on the board, without going down to the bottom button.'
        ]
      }
    },
    {
      version: '1.9.5', date: '2026-12-15',
      items: {
        da: [
          'Brikker på banen har ikke længere en farvet kant, men en tynd, neutral kant, så der er mere hvidt og motiverne står tydeligere.',
          'Alle brikker og indikatorer på fliserne har nu den samme pæne, indtrykkede skygge uden en hård skygge udenfor.'
        ],
        en: [
          'Tokens on the board no longer have a coloured ring but a thin, neutral one, giving more whitespace and letting the artwork stand out.',
          'All tokens and indicators on tiles now share the same refined pressed-in shadow, with no hard outer shadow.'
        ]
      }
    },
    {
      version: '1.9.4', date: '2026-12-15',
      items: {
        da: [
          'Brikker på banen ser nu ud til at være trykket ind i flisen, med en indre skygge øverst til venstre og en let lys kant nederst til højre i stedet for en skygge udenfor.'
        ],
        en: [
          'Tokens on the board now look pressed into the tile, with an inner shadow at the top-left and a subtle light rim at the bottom-right instead of an outer shadow.'
        ]
      }
    },
    {
      version: '1.9.3', date: '2026-12-15',
      items: {
        da: [
          'Fliserne ligger nu helt tæt op ad hinanden uden mellemrum.',
          'Fliserne har ikke længere en mørk kant, kun en svag, mørkere kant af selve baggrunden.'
        ],
        en: [
          'Tiles now sit flush against each other with no gaps.',
          'Tiles no longer have a dark outline, only a subtle, slightly darker edge of their own background.'
        ]
      }
    },
    {
      version: '1.9.2', date: '2026-12-15',
      items: {
        da: [
          'Tydeligere, flad skygge under brikkerne.',
          'Fliserne har ikke længere skygge, og lyset kommer fra øverste venstre hjørne, så fliser og brikker ser ud til at have samme lyskilde.'
        ],
        en: [
          'A clearer, flat shadow under the tokens.',
          'Tiles no longer have a shadow, and the light comes from the top-left corner, so tiles and tokens look lit by one light source.'
        ]
      }
    },
    {
      version: '1.9.1', date: '2026-12-15',
      items: {
        da: [
          'Pænere brikker på brættet: ens, flad skygge under alle brikker, mindre hjerte-mærke og ingen stiplet ring på hjertefliser.',
          'De stiplede hvide skillelinjer mellem terræntyper på fliserne er fjernet.'
        ],
        en: [
          'Cleaner tokens on the board: a flat, even shadow under every token, a smaller heart badge and no dotted ring on heart tiles.',
          'The dotted white divider lines between terrain types on tiles are gone.'
        ]
      }
    },
    {
      version: '1.9.0', date: '2026-12-15',
      items: {
        da: [
          'Ny fortryd-knap: tag den sidst lagte flise tilbage, indtil du har lagt brikken.',
          'Når du har lagt brikken, vises hele turens point: brikkens +N og +N/−N på de dyr, der ændrede point.',
          'Juleudgaven: fliserne er nu gavepapir med hvert sit mønster, nye fliser og brikker pakkes ud, og pointene får sne og stjerner.'
        ],
        en: [
          'New undo button: take back the tile you just placed until you place the token.',
          'After placing the token, the whole turn’s score is shown: the token’s +N and +N/−N on the creatures whose points changed.',
          'Christmas edition: tiles are now gift wrap with a pattern each, new tiles and tokens unwrap, and scores get snow and stars.'
        ]
      }
    },
    {
      version: '1.8.0', date: '2026-11-30',
      items: {
        da: [
          'Åbn 24 julelåger med nye udfordringer og fem særlige pointkort. Dagens låge vises på startskærmen fra 1. til 24. december.',
          'Gennemfør udfordringer for at samle præmier. Alle åbne julelåger kan spilles året rundt.'
        ],
        en: [
          'Open 24 Christmas doors with new challenges and five special scoring cards. Today’s door appears on the start screen from 1 to 24 December.',
          'Complete challenges to collect achievements. Open Christmas doors can be played year-round.'
        ]
      }
    },
    {
      version: '1.7.1', date: '2026-11-30',
      items: {
        da: [
          'Startskærmen tilbyder nu at logge ind med Google, før du starter, så din score kommer på highscorelisten.',
          'Vil du hellere spille med det samme, kan du stadig vælge at spille uden login.'
        ],
        en: [
          'The start screen now offers to sign in with Google before you start, so your score gets on the highscores.',
          'Prefer to jump straight in? You can still choose to play without signing in.'
        ]
      }
    },
    {
      version: '1.7.0', date: '2026-11-30',
      items: {
        da: [
          'Log ind med Google (helt frivilligt) for at gemme dine udfordringer, bedste scores og indstillinger på tværs af enheder.',
          'Highscores: se de bedste scores i frit spil og i hver udfordring. Er du logget ind, kommer din score automatisk på listen.',
          'Uden login spiller du præcis som før, og dit fremskridt gemmes på denne enhed.'
        ],
        en: [
          'Sign in with Google (entirely optional) to keep your challenges, best scores and settings across devices.',
          'Highscores: see the best scores in free games and in each challenge. When you are signed in, your score is added automatically.',
          'Without signing in you play exactly as before, and your progress is saved on this device.'
        ]
      }
    },
    {
      version: '1.6.1', date: '2026-11-30',
      items: {
        da: [
          'Roligere fliser: hver slags område har nu én klar farve med et diskret mønster, så de er lettere at kende fra hinanden.',
          'Dyrene og de delte fliser står tydeligere frem i både have- og juletemaet.',
          'Ryddeligere menu: spil og regler øverst, og tema, sprog og lyd samlet under Indstillinger.'
        ],
        en: [
          'Calmer tiles: each kind of area now has one clear colour with a subtle pattern, so they are easier to tell apart.',
          'Creatures and split tiles stand out more clearly in both the garden and the Christmas theme.',
          'Tidier menu: game and rules at the top, with theme, language and sound together under Settings.'
        ]
      }
    },
    {
      version: '1.6.0', date: '2026-11-30',
      items: {
        da: [
          'Dyrene kommer til live: hvert dyr får sin egen lille entré, når du sætter det (bien summer, frøen hopper, pindsvinet ruller ind …).',
          'Pointene flyver op fra flisen, så du kan se, hvad du lige fik.',
          'Får du en frøpose, flyver den op til din tæller.',
          'Små hyggelige lyde for hvert dyr. Slå lyden til og fra i menuen.',
          'Foretrækker du mindre bevægelse, får du en rolig udgave af animationerne.',
          'Denne nyhedsliste og et versionsnummer i menuen.'
        ],
        en: [
          'Creatures come alive: each one gets its own little entrance when you place it (the bee buzzes, the frog hops, the hedgehog rolls in …).',
          'Points float up from the tile, so you can see what you just earned.',
          'When you earn a seed packet, it flies up to your counter.',
          'Gentle little sounds for each creature. Turn sound on or off in the menu.',
          'If you prefer less motion, you get a calm version of the animations.',
          'This list of news and a version number in the menu.'
        ]
      }
    },
    {
      version: '1.5.0', date: '2026-11-30',
      items: {
        da: [
          'Udfordringer: 15 soloopgaver med faste pointregler og mål, du skal nå.',
          'Klarer du en udfordring, låses den næste op. Din bedste score gemmes.',
          'Nogle udfordringer har særlige regler, fx at to dyr ikke må stå ved siden af hinanden.',
          'Se dine mål og hvor tæt du er på dem, mens du spiller.'
        ],
        en: [
          'Challenges: 15 solo puzzles with fixed scoring rules and goals to reach.',
          'Pass a challenge to unlock the next one. Your best score is saved.',
          'Some challenges have special rules, like two creatures that may not be neighbours.',
          'See your goals and how close you are while you play.'
        ]
      }
    },
    {
      version: '1.4.0', date: '2026-11-30',
      items: {
        da: [
          'Nyt juletema: byg julemandens landsby med rensdyr, alfer, pingviner, nisser og rødhalse med nissehue.',
          'Skift mellem have og jul i menuen eller på startskærmen, også midt i et spil.'
        ],
        en: [
          "New Christmas theme: build Santa's village with reindeer, elves, penguins, gnomes and robins in Santa hats.",
          'Switch between garden and Christmas in the menu or on the start screen, even in the middle of a game.'
        ]
      }
    },
    {
      version: '1.3.0', date: '2026-11-30',
      items: {
        da: [
          'Hold musen over et dyr for at se dets pointregel.',
          'På mobil trykker du på det lille ⓘ ved dyret.'
        ],
        en: [
          'Hover over a creature to see its scoring rule.',
          'On a phone, tap the little ⓘ next to the creature.'
        ]
      }
    },
    {
      version: '1.2.0', date: '2026-11-29',
      items: {
        da: [
          'Hvert dyr kan give point på fire måder (A–D). Hvert spil trækker nye regler.',
          'Startskærm, der viser dette spils dyreregler.',
          'Ny menu i siden med point, regler, nyt spil og sprog, så haven får mere plads.'
        ],
        en: [
          'Each creature can score in four ways (A–D). Every game draws new rules.',
          "A start screen showing this game's creature rules.",
          'A new side menu with score, rules, new game and language, so the garden gets more room.'
        ]
      }
    },
    {
      version: '1.1.0', date: '2026-11-28',
      items: {
        da: [
          'Ny håndmalet grafik: dyr, bede og en græsplæne i hyggelig gouache.',
          'Planteskolen er større, når du vælger, og skjules, når du planter.',
          'Plant med ✓-knappen, og bekræft dyret med et ekstra tryk.'
        ],
        en: [
          'New hand-painted art: creatures, beds and a lawn in cozy gouache.',
          'The nursery is bigger while you choose and hides while you plant.',
          'Plant with the ✓ button, and confirm the creature with a second tap.'
        ]
      }
    },
    {
      version: '1.0.0', date: '2026-11-28',
      items: {
        da: ['Havelykke er født: et solospil, hvor du anlægger din kolonihave over 20 ture.'],
        en: ['Havelykke is born: a solo game where you grow your allotment garden over 20 turns.']
      }
    }
  ];
  var api = { VERSION: CHANGELOG[0].version, CHANGELOG: CHANGELOG };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.HLChangelog = api;
})(this);
