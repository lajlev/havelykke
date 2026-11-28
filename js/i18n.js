/* Havelykke – all player-facing text, Danish (default) and English. */
(function (root) {
  'use strict';

  var I18N = {
    da: {
      langName: 'Dansk',
      title: 'Havelykke',
      subtitle: 'Et solospil om at anlægge den perfekte kolonihave',
      turn: 'Tur {n}/{max}',
      seeds: 'Frøposer',
      seedsShort: 'frøposer',
      rules: 'Regler',
      newGame: 'Nyt spil',
      confirmNew: 'Starte et nyt spil? Det nuværende spil går tabt.',
      langToggle: 'EN',
      langToggleTitle: 'Switch to English',
      market: 'Planteskolen',
      marketHint: 'Bunken ligger til venstre. Efter hver tur fjernes flisen og brikken længst til højre, og resten rykker mod højre.',
      stack: 'Bunke',
      tilesLeft: '{n} fliser tilbage',
      empty: 'Tom',
      held: 'I hånden',
      allows: 'Tiltrækker',
      heartBed: 'Hjertebed: giver en frøpose',
      // actions
      rotL: 'Drej mod venstre',
      rotR: 'Drej mod højre',
      place: 'Plant flisen',
      undo: 'Fortryd valg',
      discardToken: 'Læg brikken tilbage i posen',
      cancel: 'Annullér',
      confirm: 'Bekræft',
      natureFree: 'Frøpose: frit valg',
      natureWipe: 'Frøpose: skift brikker',
      wipeThree: 'Myldretid: skift de 3 ens',
      close: 'Luk',
      playAgain: 'Spil igen',
      zoomIn: 'Zoom ind',
      zoomOut: 'Zoom ud',
      recenter: 'Centrér haven',
      // hints
      hintChoose: 'Vælg et par (flise + dyr) fra planteskolen.',
      hintFreeTile: 'Frit valg: vælg en flise.',
      hintFreeToken: 'Frit valg: vælg nu en dyrebrik.',
      hintWipe: 'Vælg de dyrebrikker, der skal skiftes, og bekræft.',
      hintPlaceTile: 'Tryk på et lysende felt for at plante flisen.',
      hintPlaceTileGhost: 'Drej flisen (eller tryk på den igen), og tryk så "Plant flisen".',
      hintPlaceToken: 'Sæt {creature} på en lysende flise, eller læg den tilbage.',
      hintConfirmToken: 'Tryk igen på flisen (eller ✓) for at sætte {creature} dér. Tryk på en anden flise for at flytte den.',
      tapAgain: 'Tryk igen for at bekræfte',
      hintNoTarget: 'Ingen flise kan tage {creature}. Læg brikken tilbage i posen.',
      hintNoToken: 'Der er ingen dyrebrik. Fortsæt til næste tur.',
      hintEnd: 'Sæsonen er slut! Se din slutscore.',
      continueBtn: 'Fortsæt',
      // events
      ev_auto: 'Myldretid! Fire ens brikker ({creature}) er skiftet automatisk.',
      ev_three: 'Myldretid: tre ens brikker ({creature}) er skiftet ud.',
      ev_natureWipe: 'Frøpose brugt: {n} brikker skiftet.',
      ev_seed: 'Hjertebed! Du får en frøpose <img class="ico" src="assets/art/icon_seed.webp" width="20" height="20" alt="">',
      ev_discard: 'Brikken er lagt tilbage i posen.',
      ev_noTarget: 'Ingen plads til {creature} i haven.',
      // score
      score: 'Point',
      creaturesHdr: 'Havens dyr',
      terrainsHdr: 'Bede (største sammenhængende)',
      seedsHdr: 'Ubrugte frøposer',
      total: 'I alt',
      bonus: '+{n} bonus',
      liveNote: 'Opdateres løbende',
      count_bee: '{n} rækker',
      count_hedgehog: '{n} par',
      count_frog: '{n} kæder',
      count_robin: '{n} enlige',
      count_butterfly: '{n} sommerfugle',
      count_bee_one: '1 række',
      count_hedgehog_one: '1 par',
      count_frog_one: '1 kæde',
      count_robin_one: '1 enlig',
      count_butterfly_one: '1 sommerfugl',
      // final
      finalTitle: 'Sæsonen er slut',
      finalScore: 'Du fik {n} point',
      ratingLabel: 'Din titel',
      rating_0: 'Spirende spadestikker',
      rating_1: 'Flittig lugemester',
      rating_2: 'Kolonihavens stolthed',
      rating_3: 'Grønne fingre',
      rating_4: 'Mester i muldjord',
      rating_5: 'Havekongen af parcellen',
      rating_6: 'Årets kolonihave',
      // names
      terrain_veg: 'Grøntsagsbed',
      terrain_flower: 'Blomsterbed',
      terrain_pond: 'Havedam',
      terrain_herb: 'Krydderurtebed',
      terrain_orchard: 'Frugthave',
      creature_bee: 'Bi',
      creature_hedgehog: 'Pindsvin',
      creature_frog: 'Frø',
      creature_butterfly: 'Sommerfugl',
      creature_robin: 'Rødhals',
      ruleName_bee: 'Bierækker',
      ruleName_hedgehog: 'Pindsvinepar',
      ruleName_frog: 'Frøkæder',
      ruleName_butterfly: 'Blomsterbesøg',
      ruleName_robin: 'Enegængere',
      rule_bee: 'Bierne flyver i lige rækker. Del dine bier op i lige linjer (i alle tre retninger, højst 4 lange). Hver bi tæller kun i én række. Spillet finder selv den bedste opdeling.',
      rule_hedgehog: 'Pindsvin går to og to. Hver gruppe på præcis 2 pindsvin er et par. Grupper på 1 eller 3+ giver intet. Point efter antal par.',
      rule_frog: 'Frøer hopper i kæder. En kæde er en gruppe frøer, hvor ingen frø rører mere end 2 andre frøer. Point efter kædens længde (7+ giver maks).',
      rule_butterfly: 'Sommerfugle elsker variation. Hver sommerfugl giver 1 point for hver forskellig dyreart på nabofelterne (også sommerfugle).',
      rule_robin: 'Rødhalsen vil have sit eget territorium. Tæl de rødhalse, der ikke har en anden rødhals som nabo. Point efter antallet.',
      tableBy_bee: 'Rækkens længde',
      tableBy_hedgehog: 'Antal par',
      tableBy_frog: 'Kædens længde',
      tableBy_robin: 'Antal enlige',
      tableBy_butterfly: 'Arter rundt om',
      points: 'Point',
      each: 'pr. par',
      collapse: 'Skjul planteskolen',
      expand: 'Vis planteskolen',
      perButterfly: '1 point pr. art',
      rulesTitle: 'Sådan spiller du Havelykke',
      titlesHdr: 'Titler',
      below: 'Under {n}',
      creatureRulesTitle: 'Dyrenes pointregler',
      rulesHtml:
        '<p>Du har <b>20 ture</b> til at anlægge en kolonihave. Du starter med 3 fliser. Hver tur tager du en flise og en dyrebrik fra <b>planteskolen</b> og sætter dem i din have.</p>' +
        '<h3>En tur</h3><ol>' +
        '<li><b>Vælg et par:</b> tryk på en af de fire søjler. Du får flisen og dyret over hinanden.</li>' +
        '<li><b>Plant flisen:</b> den skal ligge op ad en flise, du allerede har. Du kan dreje den frit. Bedene behøver ikke passe sammen, men det giver point, når de gør.</li>' +
        '<li><b>Sæt dyret:</b> på en flise uden dyr, der viser det dyr. Kan eller vil du ikke, lægger du brikken tilbage i posen.</li>' +
        '<li><b>Planteskolen fyldes op:</b> det par, du tog, fjernes. Flisen og brikken længst fra bunken (til højre) fjernes også. Resten rykker mod højre, og to nye fliser og to nye brikker kommer ind fra venstre.</li></ol>' +
        '<h3>Myldretid</h3><p>Er alle fire dyr i planteskolen ens, skiftes de automatisk. Er tre ens, må du én gang pr. tur skifte de tre ud gratis.</p>' +
        '<h3>Frøposer <img class="ico" src="assets/art/icon_seed.webp" width="24" height="24" alt=""></h3><p>Fliser med kun én slags bed og ét dyr er <b>hjertebede</b> <img class="ico" src="assets/art/icon_heart.webp" width="20" height="20" alt="">. Sætter du dyret på et hjertebed, får du en frøpose. Brug en frøpose før du vælger til:</p>' +
        '<ul><li><b>Frit valg:</b> tag en vilkårlig flise og en vilkårlig dyrebrik, også fra forskellige søjler.</li>' +
        '<li><b>Skift brikker:</b> skift så mange af de fire dyrebrikker, du vil.</li></ul><p>Hver ubrugt frøpose giver 1 point til sidst.</p>' +
        '<h3>Point</h3><ul><li><b>Dyr:</b> efter mønstrene nedenfor.</li>' +
        '<li><b>Bede:</b> for hver af de fem bedtyper får du 1 point pr. flise i din største sammenhængende gruppe. Fliser hænger sammen, når de rører hinanden med samme bedtype på kanten. En gruppe på 7+ giver 2 ekstra point.</li>' +
        '<li><b>Frøposer:</b> 1 point pr. ubrugt.</li></ul>' +
        '<h3>Betjening</h3><p>Træk i haven for at flytte den, og brug mushjulet eller knib for at zoome. Tasterne Q/E drejer flisen, og Enter planter den.</p>'
    },
    en: {
      langName: 'English',
      title: 'Havelykke',
      subtitle: 'A solo game about growing the perfect allotment garden',
      turn: 'Turn {n}/{max}',
      seeds: 'Seed packets',
      seedsShort: 'seed packets',
      rules: 'Rules',
      newGame: 'New game',
      confirmNew: 'Start a new game? The current game will be lost.',
      langToggle: 'DA',
      langToggleTitle: 'Skift til dansk',
      market: 'The nursery',
      marketHint: 'The stack is on the left. After each turn the tile and token furthest right are removed, and the rest slide right.',
      stack: 'Stack',
      tilesLeft: '{n} tiles left',
      empty: 'Empty',
      held: 'In hand',
      allows: 'Attracts',
      heartBed: 'Heart bed: earns a seed packet',
      rotL: 'Rotate left',
      rotR: 'Rotate right',
      place: 'Plant tile',
      undo: 'Undo choice',
      discardToken: 'Return token to the bag',
      cancel: 'Cancel',
      confirm: 'Confirm',
      natureFree: 'Seed packet: free pick',
      natureWipe: 'Seed packet: swap tokens',
      wipeThree: 'Swarm time: swap the 3 alike',
      close: 'Close',
      playAgain: 'Play again',
      zoomIn: 'Zoom in',
      zoomOut: 'Zoom out',
      recenter: 'Center garden',
      hintChoose: 'Pick a pair (tile + creature) from the nursery.',
      hintFreeTile: 'Free pick: choose a tile.',
      hintFreeToken: 'Free pick: now choose a creature token.',
      hintWipe: 'Choose the creature tokens to swap, then confirm.',
      hintPlaceTile: 'Tap a glowing space to plant the tile.',
      hintPlaceTileGhost: 'Rotate the tile (or tap it again), then press "Plant tile".',
      hintPlaceToken: 'Put the {creature} on a glowing tile, or return it.',
      hintConfirmToken: 'Tap the tile again (or ✓) to place the {creature} there. Tap another tile to move it.',
      tapAgain: 'Tap again to confirm',
      hintNoTarget: 'No tile can take the {creature}. Return the token to the bag.',
      hintNoToken: 'There is no creature token. Continue to the next turn.',
      hintEnd: 'The season is over! See your final score.',
      continueBtn: 'Continue',
      ev_auto: 'Swarm time! Four matching tokens ({creature}) were swapped automatically.',
      ev_three: 'Swarm time: three matching tokens ({creature}) were swapped.',
      ev_natureWipe: 'Seed packet used: {n} tokens swapped.',
      ev_seed: 'Heart bed! You gain a seed packet <img class="ico" src="assets/art/icon_seed.webp" width="20" height="20" alt="">',
      ev_discard: 'The token went back into the bag.',
      ev_noTarget: 'No room for the {creature} in your garden.',
      score: 'Score',
      creaturesHdr: 'Garden creatures',
      terrainsHdr: 'Beds (largest connected)',
      seedsHdr: 'Unused seed packets',
      total: 'Total',
      bonus: '+{n} bonus',
      liveNote: 'Updates live',
      count_bee: '{n} lines',
      count_hedgehog: '{n} pairs',
      count_frog: '{n} chains',
      count_robin: '{n} loners',
      count_butterfly: '{n} butterflies',
      count_bee_one: '1 line',
      count_hedgehog_one: '1 pair',
      count_frog_one: '1 chain',
      count_robin_one: '1 loner',
      count_butterfly_one: '1 butterfly',
      finalTitle: 'The season is over',
      finalScore: 'You scored {n} points',
      ratingLabel: 'Your title',
      rating_0: 'Sprouting digger',
      rating_1: 'Diligent weeder',
      rating_2: 'Pride of the allotments',
      rating_3: 'Green fingers',
      rating_4: 'Master of the mulch',
      rating_5: 'King of the plot',
      rating_6: 'Allotment of the year',
      terrain_veg: 'Vegetable bed',
      terrain_flower: 'Flower bed',
      terrain_pond: 'Garden pond',
      terrain_herb: 'Herb bed',
      terrain_orchard: 'Orchard',
      creature_bee: 'Bee',
      creature_hedgehog: 'Hedgehog',
      creature_frog: 'Frog',
      creature_butterfly: 'Butterfly',
      creature_robin: 'Robin',
      ruleName_bee: 'Bee lines',
      ruleName_hedgehog: 'Hedgehog pairs',
      ruleName_frog: 'Frog chains',
      ruleName_butterfly: 'Flower visits',
      ruleName_robin: 'Loners',
      rule_bee: 'Bees fly in straight lines. Split your bees into straight lines (any of the three directions, at most 4 long). Each bee counts in one line only. The game finds the best split for you.',
      rule_hedgehog: 'Hedgehogs go two by two. Each group of exactly 2 hedgehogs is a pair. Groups of 1 or 3+ score nothing. Points by number of pairs.',
      rule_frog: 'Frogs hop in chains. A chain is a group of frogs where no frog touches more than 2 other frogs. Points by chain length (7+ scores the maximum).',
      rule_butterfly: 'Butterflies love variety. Each butterfly scores 1 point for every different creature type on its neighbouring spaces (butterflies included).',
      rule_robin: 'Robins want their own territory. Count the robins with no other robin as a neighbour. Points by how many there are.',
      tableBy_bee: 'Line length',
      tableBy_hedgehog: 'Number of pairs',
      tableBy_frog: 'Chain length',
      tableBy_robin: 'Number of loners',
      tableBy_butterfly: 'Types around it',
      points: 'Points',
      each: 'per pair',
      collapse: 'Hide the nursery',
      expand: 'Show the nursery',
      perButterfly: '1 point per type',
      rulesTitle: 'How to play Havelykke',
      titlesHdr: 'Titles',
      below: 'Below {n}',
      creatureRulesTitle: 'Creature scoring',
      rulesHtml:
        '<p>You have <b>20 turns</b> to grow an allotment garden. You start with 3 tiles. Each turn you take one tile and one creature token from <b>the nursery</b> and add them to your garden.</p>' +
        '<h3>A turn</h3><ol>' +
        '<li><b>Pick a pair:</b> tap one of the four columns. You get the tile and the creature shown together.</li>' +
        '<li><b>Plant the tile:</b> it must touch a tile you already have. You may rotate it freely. Beds do not have to match, but matching edges score points.</li>' +
        '<li><b>Place the creature:</b> on a tile without a creature that shows that creature. If you can\'t or won\'t, return it to the bag.</li>' +
        '<li><b>The nursery refills:</b> the pair you took is gone. The tile and token furthest from the stack (on the right) are removed too. The rest slide right, and two new tiles and two new tokens come in from the left.</li></ol>' +
        '<h3>Swarm time</h3><p>If all four creatures in the nursery are the same, they are swapped automatically. If three are the same, you may swap those three for free once per turn.</p>' +
        '<h3>Seed packets <img class="ico" src="assets/art/icon_seed.webp" width="24" height="24" alt=""></h3><p>Tiles with a single bed type and a single creature are <b>heart beds</b> <img class="ico" src="assets/art/icon_heart.webp" width="20" height="20" alt="">. Placing that creature on a heart bed earns you a seed packet. Spend one before picking to:</p>' +
        '<ul><li><b>Free pick:</b> take any tile and any creature token, even from different columns.</li>' +
        '<li><b>Swap tokens:</b> swap as many of the four creature tokens as you like.</li></ul><p>Each unused seed packet is worth 1 point at the end.</p>' +
        '<h3>Scoring</h3><ul><li><b>Creatures:</b> by the patterns below.</li>' +
        '<li><b>Beds:</b> for each of the five bed types you score 1 point per tile in your largest connected group. Tiles connect when they touch with the same bed type on the shared edge. A group of 7+ earns 2 extra points.</li>' +
        '<li><b>Seed packets:</b> 1 point each if unused.</li></ul>' +
        '<h3>Controls</h3><p>Drag the garden to move it, and use the mouse wheel or pinch to zoom. Q/E rotate the tile and Enter plants it.</p>'
    }
  };

  function format(str, params) {
    return String(str).replace(/\{(\w+)\}/g, function (m, k) { return params && params[k] != null ? params[k] : m; });
  }
  function translate(lang, k, params) {
    var dict = I18N[lang] || I18N.da;
    var s = dict[k];
    if (s == null) s = I18N.da[k];
    if (s == null) return k;
    return format(s, params);
  }

  var api = { I18N: I18N, format: format, translate: translate, LANGS: ['da', 'en'], DEFAULT_LANG: 'da' };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.HLi18n = api;
})(this);
