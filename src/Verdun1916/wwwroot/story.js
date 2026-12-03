// ============================================================================
// VERDUN 1916 : CEUX QUI RESTENT — Scénario interactif & système de romance
// ============================================================================
// Schéma des choix :
//   text      : string | (state) => string     — libellé (préfixe [TAG] optionnel)
//   next      : string | (state) => string     — noeud suivant
//   effects   : objet | (state) => objet       — { relations, romance, stats, flags, romanceState }
//   visible   : (state) => bool                — masque le choix si faux
//   requires  : (state) => bool                — choix verrouillé (grisé) si faux
//   lockedHint: string                         — explication du verrou
//   flirt     : "claire" | "margaux" | "leonie" — signal romantique (+1)
//   kiss      : id                             — baiser (+2 signaux, mémorisé)
//   memory / majorChoice / romanceMoment {char, text}
// Noeud lettre : { letter: { to, title, sections: [{ label, options: [{ text, write, effects, flirt }] }] } }
// ============================================================================

(() => {
  const CHARACTERS = {
    henri: {
      id: "henri",
      name: "Caporal Henri Delacroix",
      shortName: "Henri",
      role: "Vétéran du 151e RI — « Le Père »",
      portrait: "assets/char_henri.png",
      depth: "assets/char_henri_depth.png",
      accent: "#d99b52",
      bio: "Ancien boiseur des mines de Lens, 38 ans. Sur le front depuis août 1914, il écoute le sifflement des obus comme d'autres écoutent l'orage et veille sur les bleus de son escouade."
    },
    gaspard: {
      id: "gaspard",
      name: "Soldat Gaspard Vasseur",
      shortName: "Gaspard",
      role: "Jeune appelé de Belleville — 19 ans",
      portrait: "assets/char_gaspard.png",
      depth: "assets/char_gaspard_depth.png",
      accent: "#7ba7c7",
      bio: "Apprenti typographe parisien arrivé par le même camion que vous sur la Voie Sacrée. Derrière ses blagues nerveuses, la terreur du pilonnage le ronge chaque heure davantage."
    },
    claire: {
      id: "claire",
      name: "Claire Beaumont",
      shortName: "Claire",
      role: "Infirmière volontaire — Citadelle de Verdun",
      portrait: "assets/char_claire.png",
      depth: "assets/char_claire_depth.png",
      accent: "#e2b8a8",
      romanceable: true,
      archetype: "La Soignante — douceur, devoir et blessure secrète",
      keepsake: "le médaillon d'argent de Claire",
      bio: "Fille d'un médecin de Bar-le-Duc, 24 ans. Depuis la disparition de son frère Paul aux Éparges, elle s'est juré de ne plus s'attacher à aucun visage qui remonte au front."
    },
    margaux: {
      id: "margaux",
      name: "Margaux Delval",
      shortName: "Margaux",
      role: "Conductrice d'ambulance — Peintre de Montparnasse",
      portrait: "assets/char_margaux.png",
      depth: "assets/char_margaux_depth.png",
      accent: "#e0764a",
      romanceable: true,
      archetype: "La Frondeuse — liberté, audace et peur de l'avenir",
      keepsake: "le croquis au fusain que Margaux a fait de vous deux",
      bio: "26 ans, rousse, jure comme un charretier et conduit son Berliet sanitaire sous les obus de la Voie Sacrée. Elle a refusé de peindre des affiches de propagande : elle dessine la vérité, dans un carnet qu'elle ne montre à personne."
    },
    leonie: {
      id: "leonie",
      name: "Léonie de Varennes",
      shortName: "Léonie",
      role: "Marraine de guerre — Violoniste du Théâtre aux Armées",
      portrait: "assets/char_leonie.png",
      depth: "assets/char_leonie_depth.png",
      accent: "#b49ad8",
      romanceable: true,
      archetype: "L'Épistolière — mots tendres, cage dorée et courage caché",
      keepsake: "la corde de violon que Léonie a nouée autour de votre doigt",
      bio: "Réfugiée de Nancy, 23 ans, issue d'une famille aristocratique ruinée. Elle écrit à un soldat inconnu par l'Œuvre des Marraines de guerre — et découvre dans ces lettres une liberté que sa famille lui refuse."
    },
    lieutenant: {
      id: "lieutenant",
      name: "Lt. Armand de Saint-Clair",
      shortName: "Saint-Clair",
      role: "Officier de compagnie — Saint-Cyrien",
      portrait: "assets/char_lieutenant.png",
      depth: "assets/char_lieutenant_depth.png",
      accent: "#9aa8b8",
      bio: "Officier de carrière balafré en Artois, 29 ans. Inflexible sur la discipline et habité par l'ordre « On ne passe pas », il ne demande jamais à un homme un risque qu'il ne prendrait pas lui-même."
    },
    lukas: {
      id: "lukas",
      name: "Pionier Lukas Weber",
      shortName: "Lukas",
      role: "Pionnier allemand — 5e Armée",
      portrait: "assets/char_lukas.png",
      depth: "assets/char_lukas_depth.png",
      accent: "#8fa893",
      bio: "Apprenti horloger de Fribourg-en-Brisgau, 22 ans. Pris au piège dans le même entonnoir d'obus que vous devant Douaumont, entre deux fusées éclairantes."
    }
  };

  // ==========================================================================
  // SYSTÈME DE ROMANCE — étapes, helpers, épilogues amoureux
  // ==========================================================================
  const ROMANCE_IDS = ["claire", "margaux", "leonie"];
  const STAGES = [
    { min: -1000, name: "Cœur blessé", icon: "💔" },
    { min: 0, name: "Simple rencontre", icon: "♡" },
    { min: 15, name: "Curiosité", icon: "♡" },
    { min: 30, name: "Complicité", icon: "❦" },
    { min: 50, name: "Tendresse", icon: "♥" },
    { min: 70, name: "Amour", icon: "♥" },
    { min: 90, name: "Âme sœur", icon: "❤" }
  ];

  function getStage(val) {
    let s = STAGES[0];
    for (const st of STAGES) if (val >= st.min) s = st;
    return s;
  }

  const aff = (s, id) => s.relations[id] || 0;
  const nm = (id) => (CHARACTERS[id] ? CHARACTERS[id].shortName : "");
  const rank = (s) => ROMANCE_IDS.map((id) => ({ id, val: aff(s, id) })).sort((a, b) => b.val - a.val);

  /** Femmes avec qui le joueur a flirté sérieusement (≥ 2 signaux) — base de la jalousie. */
  function jealousyCandidates(s) {
    return ROMANCE_IDS
      .filter((id) => (s.romance.flirt[id] || 0) >= 2 && aff(s, id) >= 25)
      .sort((a, b) => aff(s, b) - aff(s, a));
  }

  function farewellTarget(s) {
    if (s.romance.partner) return s.romance.partner;
    const top = rank(s)[0];
    return top.val >= 30 ? top.id : null;
  }

  const EVIDENCE = {
    claire: "un billet tendre de Claire glissé dans un paquet de pansements : « Reviens-moi. C. »",
    margaux: "le croquis au fusain où Margaux vous a dessiné endormi, signé « à mon passager »",
    leonie: "une lettre parfumée au lilas, signée « Votre L., qui compte les jours »"
  };

  function romanceEpilogue(s, alive) {
    const p = s.romance.partner;
    const name = s.playerName || "Julien";

    if (p && s.romance.lied) {
      const other = s.romance.liedTo;
      s.romance.outcome = "Mensonge découvert";
      return `\n\n♥ Mais les mensonges de Bras-sur-Meuse ont fini par se croiser : une lettre égarée, un regard échangé dans un hôpital de l'arrière... ${nm(p)}${other ? ` et ${nm(other)}` : ""} ont découvert la vérité. ${alive
        ? "Au matin de l'Armistice, aucune silhouette ne vous attendait sur le quai. Vous aviez survécu à Verdun, mais pas à vous-même."
        : "Sur votre croix de bois, personne ne sut quel prénom graver sous le vôtre."}`;
    }

    if (p && alive) {
      if (p === "claire") {
        s.romance.outcome = s.romance.kissed.claire ? "Réunis sur le quai de Bar-le-Duc" : "Une promesse tenue";
        return `\n\n♥ Le 11 novembre 1918, quand toutes les cloches de France sonnent à la volée, vous descendez du train sur le quai embrumé de Bar-le-Duc. Au bout du quai, Claire Beaumont porte les mains à ses lèvres en reconnaissant votre silhouette — et le médaillon d'argent dans votre paume. ${s.flags.paulPromise
          ? "Au printemps 1919, vous retrouvez ensemble la tombe de Paul aux Éparges. Elle y dépose le médaillon, enfin apaisée."
          : "Elle ne dit rien. Elle pose seulement son front contre votre épaule, comme sous la poterne."} Deux ans plus tard, une petite école communale de la Meuse accueille un instituteur et, juste à côté, le dispensaire de « Madame Moreau ».`;
      }
      if (p === "margaux") {
        s.romance.outcome = "Le siège passager, pour toujours";
        return `\n\n♥ En 1920, à Montparnasse, la galerie Berthe Weill expose « Ceux qui restent », la série de fusains de Margaux Delval qui fait scandale et pleurer tout Paris. Au centre de la salle, un seul portrait en couleur : vous, endormi dans une chapelle en ruine. Le soir du vernissage, elle vous attend dehors au volant de son vieux Berliet repeint en rouge : « Monte, soldat. La Méditerranée, c'est par là. » ${s.flags.margauxPromiseAsked ? "Elle qui ne croyait pas aux promesses a fini par en tenir une." : "Elle n'a jamais rien promis. Elle est simplement restée."}`;
      }
      if (p === "leonie") {
        s.romance.outcome = s.flags.leonieFree ? "La liberté en musique" : "Un amour contre les convenances";
        return `\n\n♥ Le 14 juillet 1919, Salle Gaveau, Léonie de Varennes donne son premier récital en soliste. Elle a rompu ses fiançailles arrangées et sa famille ne lui adresse plus la parole — mais au premier rang, il y a vous. Pour le dernier morceau, elle annonce d'une voix qui tremble : « Une pièce écrite dans des lettres, pour un soldat de Verdun. » À votre doigt, une corde de violon nouée ne vous a jamais quitté.`;
      }
    }

    if (p && !alive) {
      if (p === "claire") {
        s.romance.outcome = "Une croix blanche à Fleury";
        return `\n\n♥ En 1920, devant une croix de bois blanc face aux pentes redevenues silencieuses de Fleury, Claire Beaumont dépose une fleur séchée et murmure votre prénom. Elle deviendra médecin, l'une des premières de la Meuse. Elle ne se mariera jamais.`;
      }
      if (p === "margaux") {
        s.romance.outcome = "Un dernier portrait";
        return `\n\n♥ Margaux Delval n'a plus jamais dessiné de visage. Dans son atelier de la rue Campagne-Première, un seul portrait reste accroché au mur, face à son chevalet : un jeune soldat endormi sous un vitrail brisé. Au dos, d'une écriture rageuse : « Tu m'avais promis un lendemain. »`;
      }
      if (p === "leonie") {
        s.romance.outcome = "La Méditation de Douaumont";
        return `\n\n♥ Chaque 23 mai, jusqu'à la fin de sa vie, une vieille dame vêtue de prune vient jouer la Méditation de Thaïs sous les voûtes de l'ossuaire de Douaumont. Les gardiens ont fini par ne plus lui demander pour qui.`;
      }
    }

    const top = rank(s)[0];
    if (top.val >= 30) {
      s.romance.outcome = "Un amour inachevé";
      return alive
        ? `\n\n♡ Vous n'avez jamais osé dire à ${nm(top.id)} ce que vous ressentiez. Des années plus tard, ${name}, son souvenir dort encore dans un tiroir de votre bureau d'instituteur — et parfois, quand la classe est vide, vous vous demandez ce qui aurait pu être.`
        : `\n\n♡ ${nm(top.id)} a appris votre mort par une liste affichée à la mairie. Elle a longtemps relu vos mots en se demandant ce qui aurait pu naître, si seulement l'un de vous avait osé.`;
    }
    s.romance.outcome = "Cœur solitaire";
    return alive
      ? "\n\n♡ Vous êtes rentré seul de Verdun. Votre cœur, comme la terre de Fleury, a mis des années à reverdir."
      : "";
  }

  // ==========================================================================
  // ÉTAT INITIAL
  // ==========================================================================
  const initialState = () => ({
    playerName: "Julien",
    currentNode: "act1_arrival",
    stats: { sangFroid: 50, humanite: 50, discipline: 50 },
    relations: { henri: 15, gaspard: 15, claire: 0, margaux: 0, leonie: 0, lieutenant: 0, lukas: 0 },
    romance: {
      partner: null,
      lied: false,
      liedTo: null,
      resolved: false,
      dateWith: null,
      keepsake: null,
      outcome: "",
      flirt: { claire: 0, margaux: 0, leonie: 0 },
      kissed: { claire: false, margaux: false, leonie: false },
      moments: { claire: [], margaux: [], leonie: [] },
      letters: []
    },
    flags: {
      savedHenriAct1: false,
      henriWoundedArm: false,
      lukasStatus: "unknown",
      hasGermanMap: false,
      gaspardFate: "active",
      assaultPlan: "frontal",
      henriAlive: true,
      gaspardAlive: true,
      lieutenantAlive: true,
      playerAlive: true,
      holdForLove: false,
      endingId: ""
    },
    memories: [],
    majorChoices: [],
    history: []
  });

  // ==========================================================================
  // NOEUDS NARRATIFS
  // ==========================================================================
  const nodes = {
    // ------------------------------------------------------------------------
    // ACTE I — LE BOIS DES CAURES (21 FÉVRIER 1916)
    // ------------------------------------------------------------------------
    act1_arrival: {
      act: "ACTE I — LE BAPTÊME DE FER",
      location: "Bois des Caures, Secteur Nord de Verdun",
      date: "21 février 1916 — 06h50",
      bg: "assets/bg_trenches.png",
      weather: "snow",
      mood: "tense",
      speaker: null,
      text: "La boue glacée du Bois des Caures avale vos brodequins jusqu'aux chevilles. Depuis l'aube, un silence contre-nature pèse sur les sapins déchiquetés. Vous êtes le soldat {{playerName}} Moreau, instituteur dans le civil, versé depuis quarante-huit heures au 151e Régiment d'Infanterie. Dans le boyau étroit, la buée des respirations se mêle à l'odeur du tabac gris et de la terre gelée.",
      next: "act1_gaspard_intro"
    },

    act1_gaspard_intro: {
      act: "ACTE I — LE BAPTÊME DE FER",
      location: "Tranchée de première ligne — Bois des Caures",
      date: "21 février 1916 — 06h55",
      bg: "assets/bg_trenches.png",
      weather: "snow",
      mood: "tense",
      speaker: "gaspard",
      text: "« Dis donc, {{playerName}}... t'entends ça ? Rien. Pas un coup de fusil, même pas une corneille. » Gaspard Vasseur souffle sur ses doigts gourds, le casque Adrian de travers sur ses dix-neuf ans. Il sort de sa capote une enveloppe froissée. « Si jamais ça tourne au vinaigre aujourd'hui... tu voudras bien la poster rue de Ménilmontant ? C'est pour ma mère. »",
      choices: [
        {
          text: "« Garde-la, Gaspard. Tu la lui remettras toi-même à ta prochaine permission. »",
          effects: { relations: { gaspard: 12 }, stats: { sangFroid: 5, humanite: 5 } },
          memory: "Gaspard se souviendra de votre assurance fraternelle.",
          next: "act1_henri_intro_warm"
        },
        {
          text: "Glisser soigneusement sa lettre dans votre vareuse : « Je te le promets. »",
          effects: { relations: { gaspard: 18 }, stats: { humanite: 10 } },
          memory: "Gaspard n'oubliera pas votre pacte dans la tranchée.",
          next: "act1_henri_intro_warm"
        },
        {
          text: "Le secouer sèchement : « Arrête de parler de crever avant le premier coup de canon. »",
          effects: { relations: { gaspard: -12, henri: 5 }, stats: { sangFroid: 10, humanite: -8 } },
          memory: "Gaspard s'est refermé face à votre dureté.",
          next: "act1_henri_intro_cold"
        }
      ]
    },

    act1_henri_intro_warm: {
      act: "ACTE I — LE BAPTÊME DE FER",
      location: "Tranchée de première ligne — Bois des Caures",
      date: "21 février 1916 — 07h02",
      bg: "assets/bg_trenches.png",
      weather: "snow",
      mood: "tense",
      speaker: "henri",
      text: "Une main large comme une pelle à charbon se pose sur votre épaule. Le caporal Henri Delacroix hoche la tête sous sa moustache givrée en vous tendant son bidon. « C'est bien, l'instituteur. Ici, faut se tenir chaud au cœur autant qu'aux tripes. Mais en face, ils massent des pièces de 305 dans les bois depuis trois semaines. Quand la terre va trembler, baissez la nuque. »",
      next: "act1_lieutenant_inspection"
    },

    act1_henri_intro_cold: {
      act: "ACTE I — LE BAPTÊME DE FER",
      location: "Tranchée de première ligne — Bois des Caures",
      date: "21 février 1916 — 07h02",
      bg: "assets/bg_trenches.png",
      weather: "snow",
      mood: "tense",
      speaker: "henri",
      text: "Le caporal Henri Delacroix émerge de la sape en bourrant sa pipe éteinte. « Doucement avec le gamin, Moreau. La peur, tout le monde l'a dans le ventre ici — ceux qui disent le contraire sont des menteurs ou des morts en sursis. Économise ta salive : en face, les Boches ont enterré assez d'acier pour raser toute la colline. »",
      next: "act1_lieutenant_inspection"
    },

    act1_lieutenant_inspection: {
      act: "ACTE I — LE BAPTÊME DE FER",
      location: "Poste d'écoute avancé — Bois des Caures",
      date: "21 février 1916 — 07h12",
      bg: "assets/bg_trenches.png",
      weather: "snow",
      mood: "tense",
      speaker: "lieutenant",
      text: "Les talons claquent sur le caillebotis. Le lieutenant Armand de Saint-Clair inspecte les créneaux, sa balafre blanchie par le gel. « Soldat Moreau. Nos avions ont vu trente batteries lourdes camouflées devant nous. Si les lignes téléphoniques sautent, quelle est la consigne de la compagnie ? »",
      choices: [
        {
          text: "« Tenir la tranchée sur place jusqu'à nouvel ordre, mon lieutenant, même encerclés. »",
          effects: { relations: { lieutenant: 15, henri: -3 }, stats: { discipline: 12 } },
          memory: "Le lieutenant de Saint-Clair a apprécié votre rigueur militaire.",
          next: "act1_trommelfeuer"
        },
        {
          text: "« Protéger d'abord les hommes dans les abris pour repousser l'infanterie ensuite. »",
          effects: { relations: { lieutenant: -5, henri: 12, gaspard: 6 }, stats: { humanite: 8, sangFroid: 5 } },
          memory: "Henri approuve votre bon sens ; le lieutenant vous juge trop prudent.",
          next: "act1_trommelfeuer"
        },
        {
          text: "« Survivre assez longtemps pour qu'il reste quelqu'un à qui donner des ordres. »",
          effects: { relations: { lieutenant: -15, henri: 8 }, stats: { discipline: -12, sangFroid: 10 } },
          memory: "Le lieutenant de Saint-Clair n'oubliera pas votre insolence.",
          next: "act1_trommelfeuer"
        }
      ]
    },

    act1_trommelfeuer: {
      act: "ACTE I — LE BAPTÊME DE FER",
      location: "Abri de rondins sous pilonnage",
      date: "21 février 1916 — 07h15",
      bg: "assets/bg_trenches.png",
      weather: "embers",
      mood: "combat",
      sfx: "explosion",
      shake: true,
      speaker: "henri",
      timer: 14,
      timerDefault: 0,
      text: "07h15. L'horizon tout entier s'embrase d'un seul rugissement. Le *Trommelfeuer* ! Un obus de 210 percute le parapet ! Les étais de la sape cèdent : un madrier écrase le bras d'Henri, Gaspard hurle à demi aveuglé en grimpant vers le découvert, et le téléphone du lieutenant glisse vers les flammes du brasero renversé. Un second sifflement déchire déjà le ciel !",
      choices: [
        {
          text: "[URGENCE] Faire levier avec votre Lebel pour dégager Henri avant l'effondrement !",
          effects: { relations: { henri: 25, lieutenant: -5 }, stats: { humanite: 10, sangFroid: 8 }, flags: { savedHenriAct1: true } },
          majorChoice: "Au Bois des Caures, vous avez dégagé le caporal Henri des décombres sous les obus.",
          memory: "Henri vous doit son bras — et peut-être la vie.",
          next: "act1_aftermath_henri"
        },
        {
          text: "[URGENCE] Plaquer Gaspard au fond du boyau avant qu'il ne soit fauché à découvert !",
          effects: { relations: { gaspard: 28, henri: -4 }, stats: { humanite: 12 }, flags: { henriWoundedArm: true } },
          majorChoice: "Au Bois des Caures, vous avez sauvé Gaspard de la panique sous le premier déluge d'acier.",
          memory: "Gaspard sait que sans vous, il aurait été pulvérisé sur le parapet.",
          next: "act1_aftermath_gaspard"
        },
        {
          text: "[URGENCE] Arracher le téléphone de campagne et la caisse de grenades des flammes !",
          effects: { relations: { lieutenant: 25, henri: -10, gaspard: -10 }, stats: { discipline: 18, sangFroid: 12, humanite: -8 }, flags: { henriWoundedArm: true } },
          majorChoice: "Au Bois des Caures, vous avez sauvé les transmissions de la compagnie avant vos camarades.",
          memory: "Saint-Clair vous considère comme un soldat d'élite ; l'escouade a vu vos priorités.",
          next: "act1_aftermath_phone"
        }
      ]
    },

    act1_aftermath_henri: {
      act: "ACTE I — LE BAPTÊME DE FER",
      location: "Sape effondrée — Bois des Caures",
      date: "21 février 1916 — 11h40",
      bg: "assets/bg_trenches.png",
      weather: "embers",
      mood: "combat",
      sfx: "rumble",
      speaker: "henri",
      text: "Dans un craquement d'acier tordu, vous arrachez Henri aux rondins une seconde avant que l'obus suivant n'ensevelisse l'entrée. Saint-Clair a rattrapé Gaspard par le col, mais le téléphone n'est plus qu'un amas fondu. Henri serre votre poignet : « Nom de Dieu, {{playerName}}... sans toi, j'y restais. »",
      next: "act1_water_dilemma"
    },

    act1_aftermath_gaspard: {
      act: "ACTE I — LE BAPTÊME DE FER",
      location: "Sape effondrée — Bois des Caures",
      date: "21 février 1916 — 11h40",
      bg: "assets/bg_trenches.png",
      weather: "embers",
      mood: "combat",
      sfx: "rumble",
      speaker: "gaspard",
      text: "Vous projetez Gaspard contre la paroi au moment exact où une volée de shrapnels crible le parapet. Derrière vous, Henri s'est dégagé seul au prix d'une entaille profonde à l'avant-bras. Gaspard sanglote sans bruit contre son casque : « J'ai perdu la tête, {{playerName}}... merci... je te jure que je tiendrai. »",
      next: "act1_water_dilemma"
    },

    act1_aftermath_phone: {
      act: "ACTE I — LE BAPTÊME DE FER",
      location: "Sape effondrée — Bois des Caures",
      date: "21 février 1916 — 11h40",
      bg: "assets/bg_trenches.png",
      weather: "embers",
      mood: "combat",
      sfx: "rumble",
      speaker: "lieutenant",
      text: "Vos gants fument lorsque vous tendez le combiné intact à Saint-Clair. Henri s'est extirpé des décombres l'avant-bras en sang en tirant Gaspard groggy par son ceinturon. « Beau sang-froid, Moreau. Grâce à ce fil, l'artillerie va pouvoir tirer un barrage devant nous. » Henri, lui, bande son bras en vous jetant un regard indéchiffrable.",
      next: "act1_water_dilemma"
    },

    act1_water_dilemma: {
      act: "ACTE I — LE BAPTÊME DE FER",
      location: "Sous neuf heures de pilonnage continu",
      date: "21 février 1916 — 16h30",
      bg: "assets/bg_trenches.png",
      weather: "embers",
      mood: "tense",
      speaker: "henri",
      text: "Neuf heures que la colline brûle. La soif colle les langues aux palais noircis de poudre. Il ne vous reste qu'un demi-quart d'eau trouble au fond de votre bidon, et les chasseurs gris s'avancent déjà dans la fumée.",
      choices: [
        {
          text: "Faire passer votre bidon à Henri et Gaspard sans en garder une goutte.",
          effects: { relations: { henri: 12, gaspard: 12 }, stats: { humanite: 10, sangFroid: -3 } },
          memory: "L'escouade n'oubliera pas le bidon partagé dans la fournaise.",
          next: "inter1_voie_sacree"
        },
        {
          text: "Partager équitablement : une gorgée chacun, lieutenant compris.",
          effects: { relations: { henri: 6, gaspard: 6, lieutenant: 8 }, stats: { sangFroid: 8, discipline: 6 } },
          memory: "Votre équité a maintenu la cohésion du groupe.",
          next: "inter1_voie_sacree"
        },
        {
          text: "Boire en cachette dans l'ombre de la sape : un mort assoiffé ne sauvera personne.",
          effects: { relations: { henri: -8, gaspard: -8 }, stats: { sangFroid: 10, humanite: -14 } },
          memory: "Henri a remarqué vos lèvres humides malgré votre bidon prétendument vide.",
          next: "inter1_voie_sacree"
        }
      ]
    },

    // ------------------------------------------------------------------------
    // INTERLUDE I — LA VOIE SACRÉE : RENCONTRE AVEC MARGAUX & LÉONIE
    // ------------------------------------------------------------------------
    inter1_voie_sacree: {
      act: "INTERLUDE — LA VOIE SACRÉE",
      location: "Poste d'évacuation de Bras-sur-Meuse",
      date: "23 février 1916 — 18h20",
      bg: "assets/bg_menu.png",
      weather: "snow",
      mood: "tense",
      sfx: "rumble",
      speaker: null,
      text: (s) => `Deux jours de repli sous la neige et les obus. Vous portez ${s.flags.henriWoundedArm ? "Henri, le bras en écharpe et le visage gris" : "Gaspard, sonné par une explosion"} jusqu'au poste d'évacuation de Bras, où une colonne d'ambulances attend sur la route de Bar-le-Duc — celle que les journaux commencent à appeler la « Voie Sacrée ». Un Berliet sanitaire cale en plein milieu de la chaussée verglacée. Au volant, des lunettes de conduite relevées sur une casquette de cuir, une jeune femme rousse jure à faire rougir un sapeur.`,
      next: "inter1_margaux_meet"
    },

    inter1_margaux_meet: {
      act: "INTERLUDE — LA VOIE SACRÉE",
      location: "Route de Bar-le-Duc — sous les shrapnels",
      date: "23 février 1916 — 18h25",
      bg: "assets/bg_menu.png",
      weather: "snow",
      mood: "tense",
      speaker: "margaux",
      text: "« Toi, là, le grand avec le blessé ! » Elle pointe sur vous une clé à molette. « Margaux Delval, Section Sanitaire 17. Mon moteur a gelé, j'ai huit gars derrière qui pissent le sang et les Boches règlent leur tir sur cette route. Soit tu tournes la manivelle, soit tu dégages de ma lumière. »",
      choices: [
        {
          text: "[COURAGE] Déposer votre camarade et tourner la manivelle sous les éclats d'obus.",
          effects: { romance: { margaux: 16 }, stats: { sangFroid: 8 } },
          romanceMoment: { char: "margaux", text: "Vous avez relancé son Berliet sous les shrapnels de la Voie Sacrée." },
          next: "inter1_margaux_bond"
        },
        {
          text: "[♥] Sourire malgré tout : « Je ne savais pas que les anges conduisaient des Berliet. »",
          effects: { romance: { margaux: 10 } },
          flirt: "margaux",
          romanceMoment: { char: "margaux", text: "« Les anges ne jurent pas comme moi, soldat. » Elle a ri, pour la première fois depuis des jours." },
          next: "inter1_margaux_bond"
        },
        {
          text: "« Faites votre travail, mademoiselle. On fait le nôtre. »",
          effects: { romance: { margaux: -6 }, stats: { discipline: 6 } },
          next: "inter1_margaux_bond"
        }
      ]
    },

    inter1_margaux_bond: {
      act: "INTERLUDE — LA VOIE SACRÉE",
      location: "Cabine du Berliet sanitaire",
      date: "23 février 1916 — 18h40",
      bg: "assets/bg_menu.png",
      weather: "snow",
      mood: "romance",
      speaker: "margaux",
      text: (s) => `Le moteur rugit enfin. Pendant qu'on charge les brancards, Margaux allume une cigarette tordue et sort un carnet couvert de fusain : des visages de soldats, des chevaux morts, des mains. « Avant la guerre, je peignais des danseuses à Montparnasse. Le ministère voulait que je dessine des poilus souriants pour les affiches. » Elle crache la fumée. « Moi, je dessine ce que je vois. Quelqu'un doit s'en souvenir. » Elle vous dévisage, ${aff(s, "margaux") > 5 ? "un sourire en coin" : "méfiante"}. « Et toi, t'es qui, avant tout ça ? »`,
      choices: [
        {
          text: "« Instituteur. Dessinez-moi la vérité, alors. Mes élèves devront la connaître. »",
          effects: { romance: { margaux: 12 }, stats: { humanite: 4 } },
          romanceMoment: { char: "margaux", text: "Elle a promis de vous dessiner un jour — « pas en héros, en vrai »." },
          next: "inter1_letter_arrival"
        },
        {
          text: "[♥] « Quelqu'un qui aimerait bien une place sur votre siège passager. Après la guerre. »",
          requires: (s) => aff(s, "margaux") >= 10,
          lockedHint: "Margaux ne vous a pas encore remarqué",
          effects: { romance: { margaux: 15 } },
          flirt: "margaux",
          romanceMoment: { char: "margaux", text: "« Après la guerre ? T'es un optimiste, toi. » Mais elle a gardé votre nom au fusain dans son carnet." },
          next: "inter1_letter_arrival"
        },
        {
          text: "« Peu importe. Prenez soin de mes camarades, c'est tout ce qui compte. »",
          effects: { relations: { henri: 5, gaspard: 5 }, romance: { margaux: 4 } },
          next: "inter1_letter_arrival"
        }
      ]
    },

    inter1_letter_arrival: {
      act: "INTERLUDE — LA VOIE SACRÉE",
      location: "Cantonnement de Bras — à la lueur d'une bougie",
      date: "24 février 1916 — 22h05",
      bg: "assets/bg_trenches.png",
      weather: "snow",
      mood: "romance",
      style: "letter",
      speaker: "leonie",
      text: "Le vaguemestre vous tend une enveloppe bleue que vous n'attendiez pas, au papier fin parfumé de lilas. *« Monsieur le soldat inconnu du 151e, L'Œuvre des Marraines de guerre m'a confié votre nom. Je ne sais rien de vous, sinon que vous êtes là-bas pendant que je suis ici, au chaud, à jouer du violon pour des dames qui parlent de la guerre comme d'un feuilleton. Je voudrais vous être utile. Dites-moi ce qui vous manque — des chaussettes, du tabac, ou simplement quelqu'un à qui écrire. Votre marraine, Léonie de Varennes. »*",
      next: "inter1_letter_compose"
    },

    inter1_letter_compose: {
      act: "INTERLUDE — LA VOIE SACRÉE",
      location: "Atelier de correspondance",
      date: "24 février 1916 — 23h30",
      bg: "assets/bg_trenches.png",
      weather: "snow",
      mood: "romance",
      speaker: "leonie",
      text: "Votre crayon tremble un peu au-dessus de la feuille quadrillée arrachée à votre carnet. Que répondre à une inconnue, à la veille de remonter en ligne ?",
      letter: {
        to: "leonie",
        title: "Réponse à Léonie de Varennes",
        sections: [
          {
            label: "Formule d'ouverture",
            options: [
              { text: "Formelle et respectueuse", write: "Chère Mademoiselle de Varennes,", effects: { romance: { leonie: 4 }, stats: { discipline: 2 } } },
              { text: "Chaleureuse", write: "Chère Léonie — si vous me permettez ce prénom,", effects: { romance: { leonie: 8 } } },
              { text: "Poétique", write: "À ma bienfaitrice inconnue, qui m'a rendu le goût de l'encre,", effects: { romance: { leonie: 10 }, stats: { humanite: 3 } }, flirt: "leonie" }
            ]
          },
          {
            label: "Le cœur de la lettre",
            options: [
              { text: "Lui dire la vérité du front", write: "Je ne vous mentirai pas : ici, la terre brûle, les arbres sont des moignons et nous dormons dans l'eau. Mais votre lettre est arrivée intacte, et c'est la chose la plus propre que j'aie tenue depuis des semaines.", effects: { romance: { leonie: 10 }, stats: { humanite: 5 }, flags: { leonieTruth: true } } },
              { text: "La rassurer (mentir)", write: "Tout va bien ici, ne vous inquiétez pas. Le moral est excellent et la soupe presque chaude.", effects: { romance: { leonie: 3 }, stats: { sangFroid: 3 } } },
              { text: "L'interroger sur sa vie", write: "Parlez-moi plutôt de vous. Que jouez-vous ? Quelle musique joue-t-on encore, à Paris, quand on ferme les yeux ?", effects: { romance: { leonie: 9 } } }
            ]
          },
          {
            label: "Formule de clôture",
            options: [
              { text: "Lui demander de jouer pour vous", write: "Jouez pour moi un soir. Je vous jure que je l'entendrai jusqu'ici, par-dessus les canons.", effects: { romance: { leonie: 10 }, flags: { leonieMusicRequest: true } }, flirt: "leonie" },
              { text: "Sobre", write: "Votre dévoué filleul de guerre,", effects: { romance: { leonie: 4 } } },
              { text: "Une supplique", write: "Écrivez-moi encore, je vous en prie. Vos mots tiennent plus chaud que des chaussettes.", effects: { romance: { leonie: 7 } } }
            ]
          }
        ]
      },
      next: "act2_intro"
    },

    // ------------------------------------------------------------------------
    // ACTE II — L'ENTONNOIR DU NO MAN'S LAND
    // ------------------------------------------------------------------------
    act2_intro: {
      act: "ACTE II — L'ENTONNOIR DES OMBRES",
      location: "No Man's Land, devant le Fort de Douaumont",
      date: "25 février 1916 — 23h40",
      bg: "assets/bg_crater.png",
      weather: "rain",
      mood: "mystery",
      sfx: "rumble",
      speaker: null,
      text: (s) => `Le Fort de Douaumont vient de tomber par surprise aux mains des Brandebourgeois. Envoyé de nuit en patrouille de liaison — ${s.flags.henriWoundedArm ? "Henri, le bras encore bandé, serrait les dents à vos côtés" : "Henri marchait en tête, l'oreille aux aguets comme un vieux loup"} — un barrage d'obus fusants a dispersé votre groupe. Projeté à travers les barbelés, vous roulez au fond d'un immense entonnoir saturé d'eau noire. ${s.romance.letters.length ? "Dans votre vareuse, la lettre de Léonie est trempée." : ""}`,
      next: "act2_crater_encounter"
    },

    act2_crater_encounter: {
      act: "ACTE II — L'ENTONNOIR DES OMBRES",
      location: "Au fond de l'entonnoir — Entre les lignes",
      date: "25 février 1916 — 23h52",
      bg: "assets/bg_crater.png",
      weather: "rain",
      mood: "mystery",
      speaker: "lukas",
      text: "Une fusée éclairante s'ouvre là-haut. À deux mètres de vous, adossé à la glaise, un soldat en uniforme *feldgrau* comprime une plaie béante à son flanc. Son Mauser gît hors de sa portée. « *Bitte... nicht stechen...* Pas... baïonnette. J'ai... vingt-deux ans... » Soudain, au-dessus du cratère, des bottes cloutées allemandes approchent dans la boue !",
      next: "act2_patrol_tension"
    },

    act2_patrol_tension: {
      act: "ACTE II — L'ENTONNOIR DES OMBRES",
      location: "La patrouille allemande longe la lèvre du cratère !",
      date: "25 février 1916 — 23h54",
      bg: "assets/bg_crater.png",
      weather: "rain",
      mood: "combat",
      timer: 13,
      timerDefault: 1,
      speaker: "lukas",
      text: "« *He! Ist da jemand im Trichter?* » Des silhouettes casquées découpent l'horizon à cinq pas. Un seul appel du blessé et vous êtes criblé de balles. Le jeune Allemand fixe votre main crispée sur le manche de votre Rosalie.",
      choices: [
        {
          text: "[CONFIANCE] Ranger votre baïonnette, sortir votre pansement et poser un doigt sur vos lèvres.",
          effects: { relations: { lukas: 40 }, stats: { humanite: 18, sangFroid: 10 }, flags: { lukasStatus: "ally" } },
          majorChoice: "Dans l'entonnoir de Douaumont, vous avez rengainé votre arme et soigné Lukas sous le nez d'une patrouille.",
          memory: "Lukas n'oubliera jamais que vous lui avez fait confiance.",
          next: "act2_lukas_trust"
        },
        {
          text: "[PRUDENCE] Plaquer votre paume sur sa bouche jusqu'au départ des bottes.",
          effects: { relations: { lukas: 5 }, stats: { sangFroid: 15, discipline: 5 }, flags: { lukasStatus: "spared" } },
          majorChoice: "Dans l'entonnoir de Douaumont, vous avez maintenu Lukas bâillonné mais en vie.",
          memory: "Lukas a compris que vous ne vouliez que survivre.",
          next: "act2_lukas_restrained"
        },
        {
          text: "[MENACE] Appuyer la baïonnette sous sa gorge : un son, et nous mourons tous les deux.",
          effects: { relations: { lukas: -25 }, stats: { sangFroid: 12, humanite: -12 }, flags: { lukasStatus: "hostile" } },
          majorChoice: "Dans l'entonnoir de Douaumont, vous avez tenu Lukas sous votre lame.",
          memory: "Lukas gardera en mémoire l'acier glacé contre sa gorge.",
          next: "act2_lukas_threatened"
        },
        {
          text: "[IMPITOYABLE] L'éliminer silencieusement avant qu'il ne trahisse votre présence.",
          effects: { relations: { lukas: -100, lieutenant: 5 }, stats: { humanite: -30, sangFroid: 8, discipline: 10 }, flags: { lukasStatus: "dead", hasGermanMap: true } },
          majorChoice: "Dans l'entonnoir de Douaumont, vous avez achevé le pionnier Lukas Weber.",
          memory: "Le silence est retombé sur le cratère. Ce regard vitreux vous suivra longtemps.",
          next: "act2_lukas_dead"
        }
      ]
    },

    act2_lukas_trust: {
      act: "ACTE II — L'ENTONNOIR DES OMBRES",
      location: "Au fond de l'entonnoir",
      date: "26 février 1916 — 00h10",
      bg: "assets/bg_crater.png",
      weather: "rain",
      mood: "emotional",
      speaker: "lukas",
      text: "La patrouille s'éloigne. Tandis que vous serrez la gaze autour de ses côtes, le soldat laisse échapper un soupir tremblant. « *Danke...* Je m'appelle Lukas. Lukas Weber, horloger à Fribourg. » Il vous tend un calque plié en quatre. « Nos nids de mitrailleuses vers Fleury, et le vieux boyau effondré qu'elles ne couvrent pas. Je ne veux plus que des hommes tombent dans ce hachoir. »",
      choices: [
        {
          text: "Accepter le croquis, lui laisser votre gourde et l'aider à regagner ses lignes.",
          effects: { relations: { lukas: 25 }, stats: { humanite: 12 }, flags: { hasGermanMap: true, lukasStatus: "ally" } },
          memory: "Vous et Lukas vous êtes séparés comme deux hommes, pas deux uniformes.",
          next: "inter2_leonie_reply"
        },
        {
          text: "Prendre le croquis et tenter de le ramener prisonnier pour qu'il soit soigné.",
          effects: { relations: { lukas: 10, lieutenant: 15 }, stats: { discipline: 10, humanite: 5 }, flags: { hasGermanMap: true, lukasStatus: "spared" } },
          memory: "Un tir de barrage vous a séparés, mais Lukas a regagné ses lignes vivant.",
          next: "inter2_leonie_reply"
        }
      ]
    },

    act2_lukas_restrained: {
      act: "ACTE II — L'ENTONNOIR DES OMBRES",
      location: "Au fond de l'entonnoir",
      date: "26 février 1916 — 00h10",
      bg: "assets/bg_crater.png",
      weather: "rain",
      mood: "mystery",
      speaker: "lukas",
      text: "Quand les pas s'évanouissent, vous relâchez votre prise. L'Allemand tousse sans crier. « Je m'appelle Lukas... Tu aurais pu frapper, Français. » Sa main effleure sa sacoche de pionnier posée entre vous.",
      choices: [
        {
          text: "Panser sommairement sa blessure avant de partir, sans le dépouiller.",
          effects: { relations: { lukas: 30 }, stats: { humanite: 14 }, flags: { lukasStatus: "ally", hasGermanMap: true } },
          memory: "Touché, Lukas vous a lui-même tendu son croquis des mitrailleuses.",
          next: "inter2_leonie_reply"
        },
        {
          text: "Prendre sa sacoche pour renseigner votre compagnie, mais lui laisser un pansement.",
          effects: { relations: { lukas: 5, lieutenant: 12 }, stats: { discipline: 10, sangFroid: 6 }, flags: { lukasStatus: "spared", hasGermanMap: true } },
          memory: "Vous avez accompli votre mission tout en épargnant Lukas.",
          next: "inter2_leonie_reply"
        }
      ]
    },

    act2_lukas_threatened: {
      act: "ACTE II — L'ENTONNOIR DES OMBRES",
      location: "Au fond de l'entonnoir",
      date: "26 février 1916 — 00h10",
      bg: "assets/bg_crater.png",
      weather: "rain",
      mood: "tense",
      speaker: "lukas",
      text: "Un filet de sang perle sous votre lame tandis que la patrouille s'éloigne. Lukas Weber — d'après sa plaque — vous fixe avec une amertume glacée. Sa sacoche entrouverte laisse dépasser un calque topographique et une photographie cornée.",
      choices: [
        {
          text: "Abaisser votre arme et lui jeter votre paquet de pansement avant de partir.",
          effects: { relations: { lukas: 20 }, stats: { humanite: 8 }, flags: { lukasStatus: "spared" } },
          memory: "Malgré la menace, vous avez laissé à Lukas de quoi survivre à la nuit.",
          next: "inter2_leonie_reply"
        },
        {
          text: "Lui arracher sa sacoche et disparaître dans les barbelés.",
          effects: { relations: { lukas: -25, lieutenant: 12 }, stats: { discipline: 10, humanite: -10 }, flags: { lukasStatus: "hostile", hasGermanMap: true } },
          memory: "Lukas a survécu dans la boue glacée, le cœur plein de rancœur.",
          next: "inter2_leonie_reply"
        }
      ]
    },

    act2_lukas_dead: {
      act: "ACTE II — L'ENTONNOIR DES OMBRES",
      location: "Au fond de l'entonnoir",
      date: "26 février 1916 — 00h10",
      bg: "assets/bg_crater.png",
      weather: "rain",
      mood: "tense",
      speaker: null,
      text: "Seul le clapotis de la pluie résonne désormais dans l'entonnoir. Dans la sacoche du pionnier, vos doigts rencontrent un calque des mitrailleuses de Fleury... et la photographie d'une jeune femme devant une horlogerie de Fribourg. Vous rampez vers vos lignes, la gorge nouée d'un goût de cendre.",
      next: "inter2_leonie_reply"
    },

    // ------------------------------------------------------------------------
    // INTERLUDE II — LA RÉPONSE DE LÉONIE
    // ------------------------------------------------------------------------
    inter2_leonie_reply: {
      act: "INTERLUDE — LETTRES DU FRONT",
      location: "Abri de repos — Bois Bourrus",
      date: "8 mars 1916 — 20h15",
      bg: "assets/bg_trenches.png",
      weather: "rain",
      mood: "romance",
      style: "letter",
      speaker: "leonie",
      text: (s) => {
        const truth = s.flags.leonieTruth
          ? "Vous êtes le premier à me dire la vérité. Tous les autres filleuls de mes amies écrivent que tout va bien — je sais maintenant qu'ils mentent pour nous épargner. Merci de ne pas m'épargner."
          : "Vous dites que tout va bien. Je n'en crois pas un mot, mais je vous remercie de vouloir me protéger.";
        const music = s.flags.leonieMusicRequest
          ? " Hier soir, j'ai joué la Méditation de Thaïs, fenêtre ouverte vers l'est. Je l'ai jouée pour vous. L'avez-vous entendue ?"
          : "";
        return `*« Cher ami, ${truth}${music} Je vous envoie une photographie. Ma mère dit que c'est inconvenant. Ma mère dit beaucoup de choses — notamment que je dois épouser le commandant d'Aubigny à la fin de la guerre. Je n'ai jamais écrit cela à personne. Pourquoi est-ce si facile de vous l'écrire à vous ? — L. »*`;
      },
      choices: [
        {
          text: "Glisser sa photographie dans la coiffe de votre casque, contre votre front.",
          effects: { romance: { leonie: 8 }, flags: { leoniePhoto: true } },
          romanceMoment: { char: "leonie", text: "Sa photographie voyage désormais dans votre casque Adrian." },
          next: "act3_intro"
        },
        {
          text: "[♥] Lui répondre sans retenue : « Vos lettres sont la seule lumière de ce trou. N'épousez personne avant de m'avoir rencontré. »",
          requires: (s) => aff(s, "leonie") >= 18,
          lockedHint: "Votre correspondance n'est pas encore assez intime (Curiosité requise)",
          effects: { romance: { leonie: 12 } },
          flirt: "leonie",
          romanceMoment: { char: "leonie", text: "Votre lettre audacieuse l'a fait rougir — et rire — pendant tout un dîner de famille." },
          next: "act3_intro"
        },
        {
          text: "Répondre poliment, en gardant vos distances : elle est promise à un autre.",
          effects: { romance: { leonie: 2 }, stats: { discipline: 4 } },
          next: "act3_intro"
        }
      ]
    },

    // ------------------------------------------------------------------------
    // ACTE III — LES VOÛTES DE LA CITADELLE
    // ------------------------------------------------------------------------
    act3_intro: {
      act: "ACTE III — LES VOÛTES DE LA CITADELLE",
      location: "Ambulance souterraine — Citadelle de Verdun",
      date: "14 mars 1916 — 19h20",
      bg: "assets/bg_infirmary.png",
      weather: "dust",
      mood: "emotional",
      speaker: null,
      text: "Sous quatorze mètres de roche calcaire, le tonnerre des canons ne parvient plus que comme un battement sourd. Relevée après dix jours d'enfer, votre compagnie panse ses plaies. Une estafilade d'éclat d'obus à l'épaule vous a conduit jusqu'à l'ambulance chirurgicale éclairée aux lampes à huile.",
      next: "act3_claire_meet"
    },

    act3_claire_meet: {
      act: "ACTE III — LES VOÛTES DE LA CITADELLE",
      location: "Travée Saint-Martin — Citadelle souterraine",
      date: "14 mars 1916 — 19h30",
      bg: "assets/bg_infirmary.png",
      weather: "dust",
      mood: "emotional",
      speaker: "claire",
      text: "« Ne bougez pas l'épaule, soldat, ou ma couture va ressembler à une voie de chemin de fer. » L'infirmière a des cernes mauves sous des yeux d'une intensité saisissante. « Claire Beaumont. Votre caporal est passé demander si vous étiez arrivé entier. C'est rare, ici, quelqu'un qui demande des nouvelles d'un autre avant de réclamer du pinard. Vous faisiez quoi, avant que le monde devienne fou ? »",
      choices: [
        {
          text: "« Instituteur de village. J'apprenais à lire à des gamins qui espéraient un autre siècle. »",
          effects: { romance: { claire: 18 }, stats: { humanite: 8 } },
          romanceMoment: { char: "claire", text: "Votre réponse mélancolique l'a fait sourire derrière son masque de fatigue." },
          next: "act3_claire_bond"
        },
        {
          text: "[♥] Sourire malgré la douleur : « Quelqu'un de très maladroit qui vient de trouver une excuse pour vous parler. »",
          effects: { romance: { claire: 20 }, stats: { sangFroid: 4 } },
          flirt: "claire",
          romanceMoment: { char: "claire", text: "« Vous saignez et vous faites le joli cœur ? » Elle a ri — un vrai rire, au milieu de l'ambulance." },
          next: "act3_claire_bond"
        },
        {
          text: "« Peu importe qui j'étais. Recousez-moi vite que je retourne auprès de mon escouade. »",
          effects: { romance: { claire: -4 }, stats: { discipline: 8, sangFroid: 6 } },
          next: "act3_claire_bond"
        }
      ]
    },

    act3_claire_bond: {
      act: "ACTE III — LES VOÛTES DE LA CITADELLE",
      location: "Travée Saint-Martin",
      date: "14 mars 1916 — 20h15",
      bg: "assets/bg_infirmary.png",
      weather: "dust",
      mood: "romance",
      speaker: "claire",
      text: "Claire noue le dernier point et nettoie ses instruments. Ses doigts tremblent presque imperceptiblement — douze heures de garde sans s'asseoir. « Je sors respirer cinq minutes sous la poterne avant le prochain convoi, dit-elle sans vous quitter des yeux. L'air sent la fumée, mais au moins ce n'est pas l'éther... Vous venez, {{playerName}} ? »",
      choices: [
        {
          text: "[♥] L'accompagner et lui poser votre capote sèche sur les épaules.",
          effects: { romance: { claire: 18 }, stats: { humanite: 6 } },
          flirt: "claire",
          next: "act3_claire_confession"
        },
        {
          text: "L'accompagner en silence, épaule contre épaule, en écoutant la Meuse.",
          effects: { romance: { claire: 14 }, stats: { sangFroid: 5 } },
          next: "act3_claire_confession"
        },
        {
          text: "Décliner poliment pour aller vérifier l'état des hommes de la section.",
          effects: { relations: { henri: 10 }, romance: { claire: -4 }, stats: { discipline: 6 } },
          memory: "Vous avez privilégié votre escouade au moment d'intimité avec Claire.",
          next: "act3_gaspard_crisis"
        }
      ]
    },

    act3_claire_confession: {
      act: "ACTE III — LES VOÛTES DE LA CITADELLE",
      location: "Poterne de la Meuse — sous la bruine",
      date: "14 mars 1916 — 20h25",
      bg: "assets/bg_romance.png",
      weather: "rain",
      mood: "romance",
      speaker: "claire",
      text: "La pluie crépite sur les pavés au-delà de l'arche. Au loin, les éclairs silencieux de l'artillerie illuminent les nuages. « Mon frère Paul avait votre âge. Tombé aux Éparges, sans qu'on retrouve même sa plaque. Je m'étais juré de ne plus m'attacher à aucun visage qui remonte là-haut... » Elle lève les yeux vers vous, tout près. « Vous me rendez ce serment très difficile, {{playerName}}. »",
      choices: [
        {
          text: "[♥] Effleurer sa main : « Alors donnez-moi une raison de redescendre vivant, Claire. »",
          requires: (s) => aff(s, "claire") >= 28,
          lockedHint: "Claire ne vous connaît pas encore assez (Complicité requise)",
          effects: { romance: { claire: 18 } },
          flirt: "claire",
          majorChoice: "Sous la poterne de Verdun, vous avez demandé à Claire une raison de survivre.",
          romanceMoment: { char: "claire", text: "Sous la poterne, sa main a serré la vôtre sous la pluie. Elle n'a pas lâché." },
          next: "act3_gaspard_crisis"
        },
        {
          text: "« Gardez votre force pour ceux qui souffrent ici. Je ne veux pas être un chagrin de plus. »",
          effects: { romance: { claire: 8 }, stats: { sangFroid: 6 } },
          memory: "Claire admire votre noblesse, malgré une pointe de regret.",
          next: "act3_gaspard_crisis"
        },
        {
          text: "Être honnête : « Il y a quelqu'un d'autre dans mes pensées, Claire. Je ne veux pas vous mentir. »",
          visible: (s) => aff(s, "margaux") >= 25 || aff(s, "leonie") >= 25,
          effects: { romance: { claire: -6 }, stats: { humanite: 8 }, flags: { honestWithClaire: true } },
          memory: "Claire a respecté votre franchise, malgré la douleur dans ses yeux.",
          next: "act3_gaspard_crisis"
        }
      ]
    },

    act3_gaspard_crisis: {
      act: "ACTE III — LES VOÛTES DE LA CITADELLE",
      location: "Fond de la travée sanitaire",
      date: "14 mars 1916 — 21h00",
      bg: "assets/bg_infirmary.png",
      weather: "dust",
      mood: "tense",
      speaker: "gaspard",
      text: "Un gémissement derrière un paravent vous fige. C'est Gaspard ! Sa paume gauche est traversée de part en part — et autour du trou, la peau est piquetée de grains de poudre brûlée à bout portant. Mutilation volontaire. Le peloton d'exécution assuré dès l'aube. Claire s'apprête à laver les traces à l'éther quand les bottes du lieutenant de Saint-Clair résonnent dans l'allée : « Infirmière ! Montrez-moi la blessure du soldat Vasseur ! »",
      next: "act3_gaspard_judgment"
    },

    act3_gaspard_judgment: {
      act: "ACTE III — LES VOÛTES DE LA CITADELLE",
      location: "Le Lieutenant écarte le paravent !",
      date: "14 mars 1916 — 21h02",
      bg: "assets/bg_infirmary.png",
      weather: "dust",
      mood: "combat",
      speaker: "lieutenant",
      text: "Saint-Clair surgit, les yeux plissés sur la main tremblante de Gaspard et sur le tampon que tient Claire. « Moreau ! Vous étiez avec lui il y a vingt minutes. D'où vient cette brûlure de poudre sur la main d'un fantassin à cinq kilomètres des Boches ?! Pesez chaque mot devant le code de justice militaire. »",
      choices: [
        {
          text: "Mentir sans ciller : « C'est mon arme qui est partie en la nettoyant. Punissez-moi, pas lui. »",
          effects: { relations: { gaspard: 35, henri: 15, lieutenant: -15 }, romance: { claire: 22 }, stats: { humanite: 18, discipline: -15 }, flags: { gaspardFate: "covered" } },
          majorChoice: "À la Citadelle, vous avez endossé la faute pour sauver Gaspard du peloton.",
          memory: "Gaspard vous doit la vie ; Claire vous regarde avec une admiration bouleversée.",
          next: "act3_outcome_covered"
        },
        {
          text: (s) => s.flags.hasGermanMap
            ? "Détourner l'orage : remettre le croquis allemand à Saint-Clair en évoquant un détonateur instable."
            : "Plaider l'accident de fusée humide pendant que Claire nettoie discrètement la plaie.",
          effects: { relations: { gaspard: 25, lieutenant: 8 }, romance: { claire: 15 }, stats: { sangFroid: 18, humanite: 10 }, flags: { gaspardFate: "clever_covered" } },
          majorChoice: "À la Citadelle, votre sang-froid a détourné les soupçons sans sacrifier Gaspard.",
          memory: "Claire et Gaspard n'oublieront jamais l'habileté avec laquelle vous avez écarté le peloton.",
          next: "act3_outcome_clever"
        },
        {
          text: "Refuser de mentir : « Je n'étais pas avec lui, mon lieutenant. Vous voyez la poudre comme moi. »",
          effects: { relations: { gaspard: -60, henri: -20, lieutenant: 22 }, romance: { claire: -30 }, stats: { discipline: 22, humanite: -25 }, flags: { gaspardFate: "arrested", gaspardAlive: false } },
          majorChoice: "À la Citadelle, vous avez refusé de couvrir Gaspard, l'envoyant en cour martiale.",
          memory: "Le cri de Gaspard emmené par les gendarmes a glacé toute la travée — et le cœur de Claire.",
          next: "act3_outcome_arrested"
        }
      ]
    },

    act3_outcome_covered: {
      act: "ACTE III — LES VOÛTES DE LA CITADELLE",
      location: "Travée Saint-Martin",
      date: "14 mars 1916 — 21h15",
      bg: "assets/bg_infirmary.png",
      weather: "dust",
      mood: "emotional",
      speaker: "claire",
      text: "Saint-Clair vous dévisage longuement — sait-il que vous mentez ? La compagnie manque trop d'hommes pour fusiller deux soldats. « Huit jours de corvée de boyau pour tous les deux ! » Dès qu'il s'éloigne, Claire presse furtivement votre main : « Ce que vous venez de faire, {{playerName}}... peu d'hommes en auraient eu le courage. »",
      next: "inter3_permission"
    },

    act3_outcome_clever: {
      act: "ACTE III — LES VOÛTES DE LA CITADELLE",
      location: "Travée Saint-Martin",
      date: "14 mars 1916 — 21h15",
      bg: "assets/bg_infirmary.png",
      weather: "dust",
      mood: "emotional",
      speaker: "lieutenant",
      text: (s) => s.flags.hasGermanMap
        ? "Les yeux de Saint-Clair s'illuminent en dépliant le calque allemand. « Les angles de tir de Fleury... Voilà qui vaut dix interrogatoires ! Quant à Vasseur, qu'on le bande serré : je le veux dans le rang. » Lorsqu'il repart, Claire pousse un soupir tremblant, impressionnée par votre aplomb."
        : "Pendant que vous détaillez avec un calme olympien le fonctionnement capricieux des fusées humides, Claire passe la gaze iodée sur les brûlures suspectes. Saint-Clair rengaine son carnet : « Qu'il soit sur pied dans huit jours. J'ai horreur des maladroits. »",
      next: "inter3_permission"
    },

    act3_outcome_arrested: {
      act: "ACTE III — LES VOÛTES DE LA CITADELLE",
      location: "Travée Saint-Martin — Arrestation",
      date: "14 mars 1916 — 21h15",
      bg: "assets/bg_infirmary.png",
      weather: "dust",
      mood: "tense",
      speaker: "gaspard",
      text: "Deux prévôts bouclent les poignets ensanglantés de Gaspard. « {{playerName}}... ma mère... qu'est-ce qu'ils vont lui écrire ? » Claire détourne le visage, les lèvres blanches : « C'était un gosse brisé par dix jours d'obus. La loi militaire est sauve. J'espère qu'elle vous tiendra chaud là-haut. »",
      next: "inter3_permission"
    },

    // ------------------------------------------------------------------------
    // INTERLUDE III — LA PERMISSION (LES RENDEZ-VOUS)
    // ------------------------------------------------------------------------
    inter3_permission: {
      act: "INTERLUDE — QUARANTE-HUIT HEURES DE PERMISSION",
      location: "Verdun & Bar-le-Duc — arrière-front",
      date: "16 avril 1916 — 17h00",
      bg: "assets/bg_romance.png",
      weather: "dust",
      mood: "romance",
      speaker: null,
      text: "Un miracle administratif : quarante-huit heures de permission de détente. Pas assez pour rentrer chez vous, juste assez pour redevenir un homme. Le printemps pointe sur la Meuse. Trois lettres et un billet vous attendaient au vaguemestre. Pour la première fois depuis février, vous avez le choix de l'endroit où porter vos pas — et de la personne avec qui partager ces heures volées.",
      choices: [
        {
          text: (s) => `[♥ RENDEZ-VOUS] Retrouver Claire après sa garde, sur le quai de la Meuse. (${getStage(aff(s, "claire")).name})`,
          requires: (s) => aff(s, "claire") >= 15,
          lockedHint: "Vous ne connaissez pas assez Claire (Curiosité requise)",
          effects: { romanceState: { dateWith: "claire" } },
          flirt: "claire",
          next: "date_claire_1"
        },
        {
          text: (s) => `[♥ RENDEZ-VOUS] Accepter l'invitation griffonnée de Margaux : « Bras, 18h. Amène ta gueule, je fournis l'essence. » (${getStage(aff(s, "margaux")).name})`,
          requires: (s) => aff(s, "margaux") >= 15,
          lockedHint: "Margaux ne vous a pas assez remarqué (Curiosité requise)",
          effects: { romanceState: { dateWith: "margaux" } },
          flirt: "margaux",
          next: "date_margaux_1"
        },
        {
          text: (s) => `[♥ RENDEZ-VOUS] Assister au Concert aux Armées où Léonie doit jouer ce soir à la Citadelle. (${getStage(aff(s, "leonie")).name})`,
          requires: (s) => aff(s, "leonie") >= 15,
          lockedHint: "Votre correspondance avec Léonie est trop distante (Curiosité requise)",
          effects: { romanceState: { dateWith: "leonie" } },
          flirt: "leonie",
          next: "date_leonie_1"
        },
        {
          text: "[FRATERNITÉ] Passer la soirée à l'estaminet avec les gars de l'escouade.",
          effects: { romanceState: { dateWith: null } },
          next: "inter3_brothers"
        }
      ]
    },

    // ---- Rendez-vous : CLAIRE ----
    date_claire_1: {
      act: "RENDEZ-VOUS — CLAIRE",
      location: "Quai de la Meuse — Verdun",
      date: "16 avril 1916 — 21h10",
      bg: "assets/bg_romance.png",
      weather: "dust",
      mood: "romance",
      speaker: "claire",
      text: "Sans son voile, Claire semble plus jeune, presque fragile, ses cheveux bruns enfin libres sur ses épaules. Une lanterne veille sur le parapet et, depuis le mess des officiers, un gramophone grésille *Le Temps des cerises*. « Pour la première fois depuis des mois, je n'entends pas les obus, murmure-t-elle. Ou alors je fais semblant. » Elle sort de sa poche la dernière lettre de Paul, usée aux plis. « Il parlait d'une fille de Commercy qu'il voulait épouser. Il n'a jamais eu le temps de le lui dire. »",
      choices: [
        {
          text: "[♥] L'inviter à danser sur la chanson lointaine, au milieu des pavés mouillés.",
          effects: { romance: { claire: 14 } },
          flirt: "claire",
          romanceMoment: { char: "claire", text: "Vous avez dansé sur Le Temps des cerises au bord de la Meuse. Elle riait en vous marchant sur les pieds." },
          next: "date_claire_2"
        },
        {
          text: "Lui promettre de chercher avec elle la tombe de Paul aux Éparges, après la guerre.",
          effects: { romance: { claire: 13 }, stats: { humanite: 6 }, flags: { paulPromise: true } },
          romanceMoment: { char: "claire", text: "Vous lui avez promis de retrouver Paul. Elle a pleuré, enfin, pour la première fois depuis un an." },
          next: "date_claire_2"
        },
        {
          text: "L'écouter en silence, sa main dans la vôtre, sans rien vouloir réparer.",
          effects: { romance: { claire: 11 }, stats: { sangFroid: 4 } },
          romanceMoment: { char: "claire", text: "Vous l'avez écoutée parler de Paul pendant une heure, sans l'interrompre." },
          next: "date_claire_2"
        }
      ]
    },

    date_claire_2: {
      act: "RENDEZ-VOUS — CLAIRE",
      location: "Quai de la Meuse — sous la lune",
      date: "16 avril 1916 — 22h40",
      bg: "assets/bg_romance.png",
      weather: "dust",
      mood: "romance",
      speaker: "claire",
      text: "La chanson s'est tue. Claire pose son front contre votre épaule. Sa voix n'est plus qu'un souffle. « Si je vous embrasse, je trahis mon serment. Si je ne le fais pas... je le regretterai toute ma vie. Et la vie, ici, est si courte, {{playerName}}. »",
      choices: [
        {
          text: "[♥ BAISER] Relever doucement son visage vers le vôtre et l'embrasser sous la lune de Verdun.",
          requires: (s) => aff(s, "claire") >= 45,
          lockedHint: "Le lien n'est pas encore assez fort (affection 45 requise)",
          effects: { romance: { claire: 15 } },
          kiss: "claire",
          majorChoice: "Au bord de la Meuse, Claire et vous avez échangé votre premier baiser.",
          romanceMoment: { char: "claire", text: "Votre premier baiser, sous la lune de Verdun. Elle a tremblé — puis souri." },
          next: "inter3_return"
        },
        {
          text: "La serrer contre vous sans un mot, sans franchir la ligne.",
          effects: { romance: { claire: 8 } },
          romanceMoment: { char: "claire", text: "Une longue étreinte sur le quai, jusqu'à ce que la lanterne s'éteigne." },
          next: "inter3_return"
        },
        {
          text: "Vous écarter avec douceur : « Pas tant que la guerre peut me reprendre. Je ne veux pas vous briser une seconde fois. »",
          effects: { romance: { claire: 3 }, stats: { sangFroid: 6 } },
          memory: "Claire a compris. Elle vous en a voulu un peu, et aimé un peu plus.",
          next: "inter3_return"
        }
      ]
    },

    // ---- Rendez-vous : MARGAUX ----
    date_margaux_1: {
      act: "RENDEZ-VOUS — MARGAUX",
      location: "Chapelle en ruine de Saint-Michel — route de Bar-le-Duc",
      date: "16 avril 1916 — 19h30",
      bg: "assets/bg_menu.png",
      weather: "embers",
      mood: "romance",
      speaker: "margaux",
      text: "Margaux a « emprunté » son Berliet au parc automobile. Elle conduit trop vite sur la Voie Sacrée en chantant faux des refrains de Montparnasse, jusqu'à une chapelle éventrée par un obus. Le soleil couchant traverse le vitrail brisé en éclats rouges et or. Elle allume une bougie, sort son fusain. « Ne bouge pas, soldat. Pour une fois, je veux dessiner un homme vivant. Pas un nom sur une liste. »",
      choices: [
        {
          text: "Poser avec le plus grand sérieux, menton levé, comme pour un portrait officiel.",
          effects: { romance: { margaux: 11 } },
          romanceMoment: { char: "margaux", text: "« On dirait une statue de monument aux morts. Arrête, tu me fais peur. » Elle riait aux larmes." },
          next: "date_margaux_2"
        },
        {
          text: "[♥] La faire rire en imitant le lieutenant de Saint-Clair inspectant ses chaussettes.",
          effects: { romance: { margaux: 14 } },
          flirt: "margaux",
          romanceMoment: { char: "margaux", text: "Le rire de Margaux a résonné sous la voûte brisée. Elle a raté trois croquis." },
          next: "date_margaux_2"
        },
        {
          text: "[♥] Lui voler le fusain et la dessiner à votre tour, très maladroitement.",
          effects: { romance: { margaux: 15 } },
          flirt: "margaux",
          romanceMoment: { char: "margaux", text: "Votre affreux croquis d'elle est désormais plié dans la poche de sa veste de cuir." },
          next: "date_margaux_2"
        }
      ]
    },

    date_margaux_2: {
      act: "RENDEZ-VOUS — MARGAUX",
      location: "Chapelle Saint-Michel — à la bougie",
      date: "16 avril 1916 — 21h00",
      bg: "assets/bg_romance.png",
      weather: "dust",
      mood: "romance",
      speaker: "margaux",
      text: "Elle vous tend enfin le carnet : vous, endormi contre un pilier, dessiné pendant que vous ne regardiez pas. C'est beau à en avoir mal. « Je ne crois pas aux promesses en temps de guerre, {{playerName}}. Les promesses, c'est pour ceux qui ont un lendemain. » Elle s'approche, les doigts encore noirs de fusain. « Mais ce soir, on est vivants. Ça, au moins, c'est vrai. »",
      choices: [
        {
          text: "[♥ BAISER] L'embrasser sous le vitrail brisé, ses mains noires de fusain sur votre visage.",
          requires: (s) => aff(s, "margaux") >= 45,
          lockedHint: "Margaux garde encore ses distances (affection 45 requise)",
          effects: { romance: { margaux: 15 } },
          kiss: "margaux",
          majorChoice: "Dans une chapelle en ruine, Margaux et vous avez choisi de vivre ce soir.",
          romanceMoment: { char: "margaux", text: "Un baiser au goût de fusain et de fumée. Vous aviez des traces noires sur les joues jusqu'au matin." },
          next: "inter3_return"
        },
        {
          text: "Lui demander quand même une promesse : « Un lendemain avec toi, ça vaut la peine d'y croire. »",
          effects: { romance: { margaux: 9 }, flags: { margauxPromiseAsked: true } },
          memory: "Margaux a détourné les yeux... mais elle a gardé le croquis contre son cœur.",
          next: "inter3_return"
        },
        {
          text: "Rester amis : « Garde ton fusain pour ceux qui t'attendront. »",
          effects: { romance: { margaux: 2 } },
          next: "inter3_return"
        }
      ]
    },

    // ---- Rendez-vous : LÉONIE ----
    date_leonie_1: {
      act: "RENDEZ-VOUS — LÉONIE",
      location: "Grande galerie de la Citadelle — Concert aux Armées",
      date: "16 avril 1916 — 20h30",
      bg: "assets/bg_infirmary.png",
      weather: "dust",
      mood: "romance",
      speaker: "leonie",
      text: (s) => `Sous les voûtes, trois cents poilus en capote se taisent d'un coup. Sur l'estrade improvisée, une jeune femme en velours prune accorde son violon. Vous la reconnaissez ${s.flags.leoniePhoto ? "aussitôt — la photographie de votre casque" : "à son écriture, étrangement : elle joue comme elle écrit"}. ${s.flags.leonieMusicRequest ? "Elle termine par la Méditation de Thaïs, les yeux fermés." : "Elle joue Massenet, et des hommes pleurent sans honte."} Après le concert, elle vous cherche dans la foule, le souffle court. « Vous ressemblez à vos lettres, {{playerName}}. J'avais tellement peur que ce ne soit pas le cas. »`,
      choices: [
        {
          text: "[♥] « Chaque mot était vrai. C'est la seule chose vraie que j'aie écrite depuis 1914. »",
          effects: { romance: { leonie: 14 } },
          flirt: "leonie",
          romanceMoment: { char: "leonie", text: "« Chaque mot était vrai. » Elle a fermé les yeux comme pour graver la phrase." },
          next: "date_leonie_2"
        },
        {
          text: "Avouer en souriant que vous aviez un peu embelli certaines lettres... par pudeur.",
          effects: { romance: { leonie: 11 }, stats: { humanite: 4 } },
          romanceMoment: { char: "leonie", text: "« Moi aussi, j'ai menti : je ne joue pas si bien que ça. » Vous avez ri ensemble." },
          next: "date_leonie_2"
        },
        {
          text: "[♥] Lui demander de rejouer, rien que pour vous, dans la galerie déserte.",
          effects: { romance: { leonie: 15 } },
          flirt: "leonie",
          romanceMoment: { char: "leonie", text: "Elle a joué la Méditation de Thaïs pour vous seul, dans une galerie vide, sous quatorze mètres de roche." },
          next: "date_leonie_2"
        }
      ]
    },

    date_leonie_2: {
      act: "RENDEZ-VOUS — LÉONIE",
      location: "Galerie déserte de la Citadelle",
      date: "16 avril 1916 — 23h15",
      bg: "assets/bg_infirmary.png",
      weather: "dust",
      mood: "romance",
      speaker: "leonie",
      text: "Elle range son violon avec une lenteur calculée, comme pour retenir la nuit. « Ma mère a fixé la date. Le commandant d'Aubigny m'épousera à la première permission longue après la victoire. Il a cinquante ans, il est riche, et il ne m'a jamais demandé ce que je jouais. » Sa voix se brise. « Mes lettres étaient le seul endroit où j'étais libre, {{playerName}}. Vous étiez le seul endroit où j'étais libre. »",
      choices: [
        {
          text: "[♥ BAISER] « Alors soyez libre ce soir. » L'embrasser entre deux arches, son archet encore à la main.",
          requires: (s) => aff(s, "leonie") >= 45,
          lockedHint: "Léonie n'ose pas encore franchir le pas (affection 45 requise)",
          effects: { romance: { leonie: 15 }, flags: { leonieRebel: true } },
          kiss: "leonie",
          majorChoice: "Sous les voûtes de la Citadelle, Léonie a choisi la liberté — et vous.",
          romanceMoment: { char: "leonie", text: "Un baiser volé sous les voûtes. Son archet est tombé sur les pavés et aucun de vous ne l'a ramassé." },
          next: "inter3_return"
        },
        {
          text: "« Rompez cet arrangement. Je n'ai qu'une salle de classe à vous offrir, mais elle sera à vous. »",
          effects: { romance: { leonie: 12 }, flags: { leonieFree: true } },
          romanceMoment: { char: "leonie", text: "« Une salle de classe... » Elle a répété les mots comme on goûte un fruit défendu." },
          next: "inter3_return"
        },
        {
          text: "« Je ne veux pas briser votre avenir pour un homme qui remonte à Fleury. »",
          effects: { romance: { leonie: 3 }, stats: { sangFroid: 6 } },
          memory: "Léonie a hoché la tête, digne. Elle a pleuré dans le train du retour.",
          next: "inter3_return"
        }
      ]
    },

    // ---- Soirée entre frères d'armes ----
    inter3_brothers: {
      act: "INTERLUDE — QUARANTE-HUIT HEURES DE PERMISSION",
      location: "Estaminet « Au Poilu Joyeux » — Bar-le-Duc",
      date: "16 avril 1916 — 21h00",
      bg: "assets/bg_infirmary.png",
      weather: "dust",
      mood: "emotional",
      speaker: "henri",
      text: (s) => `Henri a commandé trois litres de pinard et entonne *La Madelon* d'une voix de basse qui fait vibrer les verres. ${s.flags.gaspardFate === "arrested" ? "La chaise de Gaspard reste vide ; personne n'ose y poser son képi." : "Gaspard, la main encore bandée, tape le rythme sur la table en riant pour la première fois depuis des semaines."} « Les femmes, c'est bien, l'instituteur, rigole Henri. Mais les copains, ça meurt avec toi. »`,
      choices: [
        {
          text: "Lever votre verre aux camarades tombés depuis février.",
          effects: { relations: { henri: 10, gaspard: 10 }, stats: { humanite: 6 } },
          memory: "Toute l'escouade a trinqué en silence aux absents.",
          next: "inter3_return"
        },
        {
          text: "Défier Henri au bras de fer devant tout l'estaminet.",
          effects: { relations: { henri: 12, gaspard: 5 }, stats: { sangFroid: 4 } },
          memory: "Henri vous a laissé gagner. Vous le savez tous les deux.",
          next: "inter3_return"
        },
        {
          text: "Écrire les lettres des camarades qui ne savent pas écrire à leurs familles.",
          effects: { relations: { henri: 8, gaspard: 8 }, stats: { humanite: 12 } },
          memory: "L'instituteur a écrit dix-sept lettres cette nuit-là.",
          next: "inter3_return"
        }
      ]
    },

    inter3_return: {
      act: "INTERLUDE — LE RETOUR",
      location: "Voie Sacrée — plateau d'un camion Berliet",
      date: "18 avril 1916 — 05h30",
      bg: "assets/bg_menu.png",
      weather: "dust",
      mood: (s) => (s.romance.dateWith ? "romance" : "emotional"),
      speaker: null,
      text: (s) => {
        const w = s.romance.dateWith;
        let memory = "Sur le plateau du camion qui remonte vers le front, vous gardez le goût du pinard et le rire d'Henri.";
        if (w === "claire") memory = s.romance.kissed.claire ? "Sur le plateau du camion, vous sentez encore les lèvres de Claire et l'odeur de pluie de ses cheveux." : "Sur le plateau du camion, la chanson du gramophone tourne encore dans votre tête.";
        if (w === "margaux") memory = s.romance.kissed.margaux ? "Vous avez encore des traces de fusain sur la joue. Gaspard se moque de vous tout le trajet. Vous vous en fichez." : "Le croquis de Margaux ne vous quitte pas, plié dans votre livret militaire.";
        if (w === "leonie") memory = s.romance.kissed.leonie ? "Au-dessus du vacarme du moteur, vous entendez encore la Méditation de Thaïs — et son archet tombant sur les pavés." : "Le parfum de lilas de Léonie s'accroche encore à votre capote.";
        return `${memory} Mille camions par jour montent et descendent la Voie Sacrée. Personne ne sait combien d'entre vous redescendront.`;
      },
      next: "act4_intro"
    },

    // ------------------------------------------------------------------------
    // ACTE IV — LA VEILLÉE DES CONDAMNÉS
    // ------------------------------------------------------------------------
    act4_intro: {
      act: "ACTE IV — LA VEILLÉE DES CONDAMNÉS",
      location: "Cantonnement de Bras-sur-Meuse — Veille d'assaut",
      date: "22 mai 1916 — 22h10",
      bg: "assets/bg_infirmary.png",
      weather: "rain",
      mood: "emotional",
      speaker: null,
      text: "Trois cent mille hommes ont déjà roulé dans la boue des deux côtés de la Meuse. Demain à l'aube, le 151e remonte pour reprendre les ruines de Fleury-devant-Douaumont — l'épicentre de la bataille. Ce soir, le convoi sanitaire et la troupe du Théâtre aux Armées font halte au même cantonnement. Tout le monde se croise. Tout le monde.",
      next: (s) => (jealousyCandidates(s).length >= 2 && !s.romance.resolved ? "act4_jealousy" : "act4_farewell")
    },

    act4_jealousy: {
      act: "ACTE IV — LA VEILLÉE DES CONDAMNÉS",
      location: "Sous l'auvent du poste sanitaire",
      date: "22 mai 1916 — 22h30",
      bg: "assets/bg_romance.png",
      weather: "rain",
      mood: "tense",
      speaker: (s) => jealousyCandidates(s)[0],
      text: (s) => {
        const [a, b] = jealousyCandidates(s);
        return `${nm(a)} se tient devant vous sous la pluie, très droite, le visage blanc. Entre ses doigts tremble ${EVIDENCE[b]}. « Je l'ai trouvé dans ta vareuse en cherchant tes papiers, {{playerName}}. » Sa voix ne tremble pas, c'est pire. « Je ne te demande pas de m'aimer. Je te demande seulement de ne pas me mentir. Pas ce soir. Pas la veille de Fleury. Qui est ${nm(b)} pour toi ? »`;
      },
      choices: [
        {
          text: (s) => { const [a] = jealousyCandidates(s); return `[♥ CHOISIR] « C'est toi, ${nm(a)}. C'est vers toi que je veux redescendre. » Et le prouver.`; },
          effects: (s) => {
            const [a, b] = jealousyCandidates(s);
            return { romance: { [a]: 12, [b]: -30 }, romanceState: { partner: a, resolved: true } };
          },
          majorChoice: "La veille de Fleury, vous avez choisi avec franchise celle que vous aimiez.",
          memory: "Celle que vous n'avez pas choisie s'en souviendra.",
          next: "act4_farewell"
        },
        {
          text: (s) => { const [a, b] = jealousyCandidates(s); return `[♥ CHOISIR] Avouer à ${nm(a)} la vérité : votre cœur appartient à ${nm(b)}.`; },
          effects: (s) => {
            const [a, b] = jealousyCandidates(s);
            return { romance: { [a]: -35, [b]: 10 }, stats: { humanite: 6 }, romanceState: { partner: b, resolved: true } };
          },
          majorChoice: "La veille de Fleury, vous avez brisé un cœur par honnêteté.",
          memory: "Ses larmes sous la pluie vous ont coûté plus qu'un assaut.",
          next: "act4_farewell"
        },
        {
          text: "[MENSONGE] « Ce n'est rien. Une camaraderie de front, une marraine parmi d'autres. »",
          effects: (s) => {
            const [a, b] = jealousyCandidates(s);
            return { romance: { [a]: 4 }, stats: { sangFroid: 6, humanite: -10 }, romanceState: { partner: a, lied: true, liedTo: b, resolved: true } };
          },
          majorChoice: "La veille de Fleury, vous avez menti pour garder deux cœurs à la fois.",
          memory: "Le mensonge a tenu. Pour ce soir.",
          next: "act4_farewell"
        },
        {
          text: "[RENONCER] « Je ne peux rien promettre à personne avant Fleury. Ni à toi, ni à elle. »",
          effects: (s) => {
            const [a, b] = jealousyCandidates(s);
            return { romance: { [a]: -12, [b]: -12 }, stats: { sangFroid: 10 }, romanceState: { partner: null, resolved: true } };
          },
          majorChoice: "La veille de Fleury, vous avez renoncé à tout amour pour affronter la mort seul.",
          memory: "Elle est partie sans se retourner. Peut-être était-ce plus juste.",
          next: "act4_farewell"
        }
      ]
    },

    act4_farewell: {
      act: "ACTE IV — LA VEILLÉE DES CONDAMNÉS",
      location: "Près du convoi — Dernière nuit",
      date: "22 mai 1916 — 23h00",
      bg: (s) => (farewellTarget(s) ? "assets/bg_romance.png" : "assets/bg_infirmary.png"),
      weather: "rain",
      mood: "romance",
      speaker: (s) => farewellTarget(s) || "claire",
      text: (s) => {
        const f = farewellTarget(s);
        const stage = f ? getStage(aff(s, f)).name : "";
        if (f === "claire") {
          if (s.flags.gaspardFate === "arrested") {
            return "Claire s'arrête à deux pas de vous sous la pluie. « Gaspard a été gracié de justesse — travaux forcés au Maroc. Je m'étais juré de ne pas venir... et pourtant me voilà. Parce que peu d'hommes redescendent de Fleury. »";
          }
          return `Dès qu'elle vous aperçoit, Claire ${s.romance.kissed.claire ? "se jette dans vos bras" : "pose ses deux mains sur vos joues râpeuses"}. « Fleury... Les brancardiers disent que le village n'existe même plus. » Elle détache une fine chaîne d'argent portant un médaillon ovale — il était à Paul. « Garde-le contre toi demain matin. » (${stage})`;
        }
        if (f === "margaux") {
          return `Margaux saute de la cabine de son Berliet et vous attrape par le col. ${s.romance.kissed.margaux ? "Elle vous embrasse avant même de dire bonjour." : "Elle vous fixe longtemps, mâchoire serrée."} « Je redescends des blessés de Fleury depuis trois jours. Je sais ce que c'est, là-haut. » Elle arrache une page de son carnet : vous et elle, dans la chapelle, dessinés de mémoire. « Tiens. Pour que tu te rappelles à quoi ressemble un lendemain. » (${stage})`;
        }
        if (f === "leonie") {
          return `La troupe du Théâtre aux Armées repart à l'aube. Léonie a fui la répétition pour vous retrouver, son étui à violon serré contre elle. ${s.flags.leonieRebel ? "« J'ai écrit à ma mère. J'ai rompu. Elle ne me parle plus. »" : "« Ma mère pense que je suis à la messe. »"} Elle sort une corde de mi de son étui et la noue autour de votre annulaire, maladroitement. « Une corde cassée ce soir, en jouant pour vous. Elle ne sert plus à rien... sauf à ça. » (${stage})`;
        }
        return "Claire s'approche sous la pluie avec un paquet de bandes propres qu'elle glisse dans votre musette. « Votre bataillon monte sur Fleury à quatre heures, {{playerName}}. Je tenais à vous voir debout une dernière fois. »";
      },
      choices: [
        {
          text: (s) => {
            const f = farewellTarget(s);
            if (f === "claire") return "[♥ PROMESSE] L'embrasser sous la pluie, médaillon serré : « Attends-moi sur le quai de Bar-le-Duc. »";
            if (f === "margaux") return "[♥ PROMESSE] Serrer le croquis contre votre cœur : « Garde-moi le siège passager. Pour toujours. »";
            return "[♥ PROMESSE] Embrasser sa main nouée : « Joue-la pour moi le jour où je reviendrai. »";
          },
          visible: (s) => !!farewellTarget(s),
          requires: (s) => { const f = farewellTarget(s); return s.romance.partner === f || aff(s, f) >= 45; },
          lockedHint: "Votre lien n'est pas encore assez profond pour une telle promesse (affection 45)",
          effects: (s) => {
            const f = farewellTarget(s);
            return {
              romance: { [f]: 15 },
              stats: { humanite: 8 },
              romanceState: { partner: f, keepsake: f },
              flags: f === "leonie" ? { leonieFree: true } : {}
            };
          },
          majorChoice: "La veille de Fleury, vous avez promis de revenir vers celle que vous aimiez.",
          romanceMoment: null,
          dynamicMoment: (s) => ({ char: farewellTarget(s), text: "La promesse de la dernière nuit. Elle brûle sous votre vareuse comme un talisman." }),
          next: "act4_war_council"
        },
        {
          text: "Rester digne sans promettre l'impossible : « Quoi qu'il m'arrive demain, ne perdez jamais cette lumière. »",
          visible: (s) => !!farewellTarget(s),
          effects: (s) => ({ romance: { [farewellTarget(s)]: 6 }, stats: { sangFroid: 10 }, romanceState: { keepsake: farewellTarget(s) } }),
          memory: "Elle a serré votre main longuement avant de disparaître dans la nuit.",
          next: "act4_war_council"
        },
        {
          text: "Remercier Claire et rejoindre l'escouade autour du brasero.",
          visible: (s) => !farewellTarget(s),
          effects: { romance: { claire: 3 }, stats: { sangFroid: 6 } },
          next: "act4_war_council"
        }
      ]
    },

    act4_war_council: {
      act: "ACTE IV — LA VEILLÉE DES CONDAMNÉS",
      location: "Bivouac d'attaque — Boyau de départ",
      date: "23 mai 1916 — 02h45",
      bg: "assets/bg_trenches.png",
      weather: "embers",
      mood: "tense",
      speaker: "henri",
      text: (s) => {
        const g = s.flags.gaspardFate === "arrested"
          ? "La place de Gaspard près du brasero est vide."
          : "Gaspard, la main bandée mais le regard endurci, vérifie ses chargeurs : « Cette fois je ne flancherai pas, {{playerName}}. »";
        const h = s.flags.savedHenriAct1
          ? "Henri vous tape l'épaule : « Avec mon bras sauvé au Bois des Caures, on fait la paire, l'instituteur. »"
          : "Henri affûte sa pelle de tranchée d'un geste méthodique.";
        const love = s.romance.partner && !s.romance.lied ? ` Il remarque votre main posée sur votre poitrine. « Pense à elle demain. Ça aide à courir moins vite vers la mort. »` : "";
        return `${h}${love} ${g} Saint-Clair étale une carte boueuse : « À 04h30, nous enlevons la casemate centrale de Fleury. Une MG08 bat tout le glacis. J'écoute vos observations. »`;
      },
      choices: [
        {
          text: (s) => s.flags.hasGermanMap
            ? "[CARTE DE LUKAS] Montrer l'angle mort du boyau effondré sur le croquis allemand !"
            : "[AUDACE] Proposer une infiltration à la grenade par les entonnoirs de gauche.",
          effects: (s) => ({
            relations: { henri: 15, lieutenant: s.flags.hasGermanMap ? 20 : 5, gaspard: 10 },
            stats: { sangFroid: 15 },
            flags: { assaultPlan: s.flags.hasGermanMap ? "tunnel" : "sapper" }
          }),
          majorChoice: "Avant Fleury, vous avez convaincu la section de contourner le glacis mortel.",
          memory: "Toute l'escouade place ses espoirs dans votre itinéraire.",
          next: "act4_tank_briefing"
        },
        {
          text: "[SAPPEUR] Avancer avant l'heure H avec Henri pour cisailler les barbelés.",
          effects: { relations: { henri: 20, lieutenant: 10 }, stats: { sangFroid: 12, humanite: 6 }, flags: { assaultPlan: "sapper" } },
          majorChoice: "Avant Fleury, vous vous êtes porté volontaire pour ouvrir une brèche.",
          memory: "Henri et le lieutenant saluent votre bravoure.",
          next: "act4_tank_briefing"
        },
        {
          text: "[DISCIPLINE] Appuyer l'assaut frontal voulu par Saint-Clair au ras du barrage roulant.",
          effects: { relations: { lieutenant: 18, henri: -10, gaspard: -8 }, stats: { discipline: 18, humanite: -6 }, flags: { assaultPlan: "frontal" } },
          majorChoice: "Avant Fleury, vous avez soutenu la charge frontale ordonnée par le lieutenant.",
          memory: "Saint-Clair compte sur votre élan ; Henri craint la boucherie.",
          next: "act4_tank_briefing"
        }
      ]
    },

    act4_tank_briefing: {
      act: "ACTE IV — PERCÉE BLINDÉE",
      location: "Ravins de Fleury — Char prototype Schneider CA1",
      date: "23 mai 1916 — 03h40",
      bg: "assets/bg_assault.png",
      weather: "embers",
      mood: "combat",
      speaker: "lieutenant",
      text: "Soudain, un grondement mécanique ébranle le boyau : le génie vient d'amener un prototype de char d'assaut français pour ouvrir la route de Fleury — mais son pilote vient d'être fauché par un éclat ! Saint-Clair vous désigne sans hésiter : « Moreau ! Vous êtes le plus lucide de la section. Prenez les commandes de ce blindé, détruisez les **trois chars allemands** qui verrouillent le plateau devant nous — il faut **3 coups au but de 75mm** pour percer chacun d'eux ! » (ZQSD : piloter • Souris : tourelle • Clic / Espace : tirer)",
      next: "act4_tank_battle"
    },

    act4_tank_battle: {
      act: "ACTE IV — PERCÉE BLINDÉE",
      location: "Plateau devant Fleury — Aux commandes du char",
      date: "23 mai 1916 — 03h50",
      bg: "assets/bg_assault.png",
      mood: "combat",
      tank: true,
      text: "Détruisez les 3 chars allemands !",
      next: "act4_tank_wrecked"
    },

    act4_tank_wrecked: {
      act: "ACTE IV — PERCÉE BLINDÉE",
      location: "Carcasse fumante du char — Ligne de départ de Fleury",
      date: "23 mai 1916 — 04h18",
      bg: "assets/bg_assault.png",
      weather: "embers",
      mood: "combat",
      sfx: "explosion",
      shake: true,
      speaker: "henri",
      text: (s) => {
        const resultNote = s.flags.tankVictory
          ? "Les trois blindés allemands brûlent sur le glacis grâce à vos tirs — mais l'artillerie lourde ennemie vient de pulvériser votre propre char d'un coup direct !"
          : "Votre char s'est embrasé sous les tirs croisés, mais la brèche est ouverte dans les lignes ennemies !";
        return `${resultNote} Étourdi, le visage noir de suie, vous ouvrez la trappe en flammes juste à temps. Henri vous attrape par le col pour vous tirer dans un entonnoir d'obus : « Sacré nom de Dieu, {{playerName}} ! On te croyait rôti là-dedans ! Reprends ton souffle et ton Lebel — l'heure H sonne dans dix minutes ! »`;
      },
      next: "act5_whistle"
    },

    // ------------------------------------------------------------------------
    // ACTE V — L'ENFER DE FLEURY
    // ------------------------------------------------------------------------
    act5_whistle: {
      act: "ACTE V — L'ENFER DE FLEURY",
      location: "Ruines de Fleury-devant-Douaumont — Heure H",
      date: "23 mai 1916 — 04h30",
      bg: "assets/bg_assault.png",
      weather: "embers",
      mood: "combat",
      sfx: "whistle_explosion",
      shake: true,
      speaker: "lieutenant",
      timer: 13,
      timerDefault: 0,
      text: (s) => {
        const p = s.flags.assaultPlan === "tunnel"
          ? "Grâce au croquis de Lukas, votre escouade a franchi cent mètres à couvert ! Mais aux trente derniers mètres, une fusée rouge trahit votre débouché :"
          : s.flags.assaultPlan === "sapper"
          ? "La cisaille d'Henri fait sauter le dernier réseau de barbelés quand soudain :"
          : "Le coup de sifflet déchire l'aube ! Vous jaillissez hors du parapet et aussitôt :";
        return `${p} la MG08 crache une bande entière à ras du sol ! Saint-Clair s'effondre le genou fracassé dans un entonnoir découvert, tandis qu'un lance-flammes allemand surgit d'une cave droit sur Henri !`;
      },
      choices: [
        {
          text: "[URGENCE] Épauler votre Lebel et abattre le servant du lance-flammes !",
          effects: { relations: { henri: 25 }, stats: { sangFroid: 12, humanite: 8 }, flags: { coveredHenriAct5: true } },
          memory: "Au cœur de Fleury, votre balle a sauvé Henri des flammes.",
          next: "act5_glacis_resolution"
        },
        {
          text: "[URGENCE] Bondir dans la fumée pour traîner le lieutenant à l'abri !",
          effects: { relations: { lieutenant: 30 }, stats: { discipline: 12, humanite: 8 }, flags: { coveredLieutenantAct5: true } },
          memory: "Vous avez arraché Saint-Clair à une mort certaine.",
          next: "act5_glacis_resolution"
        }
      ]
    },

    act5_glacis_resolution: {
      act: "ACTE V — L'ENFER DE FLEURY",
      location: "Approche de la casemate bétonnée",
      date: "23 mai 1916 — 04h38",
      bg: "assets/bg_assault.png",
      weather: "embers",
      mood: "combat",
      sfx: "explosion",
      speaker: "henri",
      text: (s) => {
        const loyalG = s.flags.gaspardAlive && s.relations.gaspard >= 20;
        const goodPlan = s.flags.assaultPlan !== "frontal";
        if (s.flags.coveredHenriAct5) {
          if (loyalG || goodPlan) {
            return "Votre tir fait exploser la conduite du lance-flammes loin d'Henri ! Au même instant, Gaspard jaillit à travers la fumée en tirant Saint-Clair vivant dans l'entonnoir ! « Je t'avais juré que je tiendrais, {{playerName}} ! » Toute la tête de section est vivante devant la casemate !";
          }
          s.flags.lieutenantAlive = false;
          return "Votre tir foudroie le porte-lance-flammes à trois pas d'Henri ! Mais personne n'a pu atteindre Saint-Clair : fauché en criant encore « En avant ! », l'officier s'immobilise dans la boue rouge. Henri saisit le commandement : « Vengez-le ! À la casemate ! »";
        }
        if (loyalG || (goodPlan && !s.flags.henriWoundedArm)) {
          return "Vous tirez Saint-Clair derrière un mur sous une grêle de balles ! À droite, Henri neutralise le lance-flammes d'une grenade lancée au jugé ! Il se relève la moustache roussie : « Bien joué, {{playerName}} ! La casemate est devant nous ! »";
        }
        s.flags.henriAlive = false;
        return "Vous arrachez Saint-Clair au feu de la mitrailleuse ! Mais à votre droite, un rugissement de flammes illumine les ruines : ralenti par son bras blessé, Henri s'est jeté sur le servant allemand pour protéger la section... et ne se relève plus. La gorge serrée, vous bondissez vers la casemate.";
      },
      next: "act5_bunker_breach"
    },

    act5_bunker_breach: {
      act: "ACTE V — L'ENFER DE FLEURY",
      location: "Intérieur de la casemate centrale",
      date: "23 mai 1916 — 04h44",
      bg: "assets/bg_assault.png",
      weather: "embers",
      mood: "combat",
      speaker: (s) => (s.flags.lukasStatus === "dead" ? null : "lukas"),
      text: (s) => {
        if (s.flags.lukasStatus === "ally" || s.flags.lukasStatus === "spared") {
          return "Vous défoncez la porte blindée. Trois Allemands acculés braquent leurs fusils sur vous ! Celui du centre blêmit : **Lukas Weber** ! « *Halt! Nicht schießen!* *Kamerad*... l'homme du cratère ! Nous déposons les armes ! » Sans un coup de feu, la casemate se rend !";
        }
        if (s.flags.lukasStatus === "hostile") {
          s.flags.gaspardAlive = false;
          return "Vous faites irruption dans le blockhaus ! Un pionnier à l'épaule cicatrisée vous reconnaît — **Lukas Weber**, le regard durci par le souvenir de votre lame ! Les coups de feu éclatent à bout portant. Vous neutralisez le réduit, mais derrière vous, Gaspard s'est affaissé, mortellement touché en vous couvrant.";
        }
        return "Vous bondissez dans la casemate saturée de cordite ! Corps-à-corps féroce d'ombres et d'étincelles. Vous prenez le blockhaus au prix d'une entaille brûlante. En retournant la mitrailleuse vers le nord, l'entonnoir de Douaumont traverse une dernière fois votre esprit.";
      },
      next: "act5_defense_intro"
    },

    act5_defense_intro: {
      act: "ACTE V — L'ENFER DE FLEURY",
      location: "Créneau de tir de la casemate — Contre-attaque !",
      date: "23 mai 1916 — 05h00",
      bg: "assets/bg_assault.png",
      weather: "embers",
      mood: "combat",
      sfx: "whistle_explosion",
      speaker: (s) => (s.flags.henriAlive ? "henri" : s.flags.lieutenantAlive ? "lieutenant" : null),
      text: "Des silhouettes *feldgrau* surgissent déjà des entonnoirs au bas de la pente ! Vous saisissez votre fusil Lebel à l'embrasure bétonnée : « Vise les casques, {{playerName}} ! Ne les laisse pas atteindre les barbelés — et baisse-toi s'ils épaulent ! » (Clic gauche : tirer • Clic droit / R : recharger • Attention : 3 touches ennemies et c'est la mort)",
      next: "act5_defense_shooter"
    },

    act5_defense_shooter: {
      act: "ACTE V — L'ENFER DE FLEURY",
      location: "Embrasure de tir — Fleury-devant-Douaumont",
      date: "23 mai 1916 — 05h02",
      bg: "assets/bg_assault.png",
      mood: "combat",
      shooter: { duration: 28 },
      text: "Repoussez l'assaut allemand depuis le créneau de la casemate !",
      next: "act5_final_stand"
    },

    act5_final_stand: {
      act: "ACTE V — L'ENFER DE FLEURY",
      location: "Casemate conquise — Contre-attaque allemande !",
      date: "23 mai 1916 — 05h15",
      bg: "assets/bg_assault.png",
      weather: "embers",
      mood: "combat",
      sfx: "explosion",
      shake: true,
      timer: 18,
      timerDefault: 1,
      speaker: (s) => (s.flags.henriAlive ? "henri" : s.flags.lieutenantAlive ? "lieutenant" : null),
      text: (s) => {
        const k = s.romance.keepsake;
        const keep = k
          ? `Sous votre vareuse déchirée, ${CHARACTERS[k].keepsake} bat contre votre poitrine.`
          : "Vos mains tremblent d'épuisement sur la culasse brûlante.";
        const surv = s.flags.henriAlive && s.flags.lieutenantAlive
          ? "Henri soutient le lieutenant blessé au genou."
          : s.flags.henriAlive
          ? "Henri, couvert de suie, recharge les derniers fusils."
          : s.flags.lieutenantAlive
          ? "Adossé au béton, Saint-Clair serre son revolver, incapable de marcher."
          : "Il ne reste qu'une poignée de survivants hagards.";
        const shootNote = s.flags.shooterOutcome === "ace"
          ? "Votre tir de précision au créneau a brisé le premier élan de leur vague d'assaut !"
          : s.flags.shooterOutcome === "overrun"
          ? "Malgré vos coups de feu, trop d'assaillants ont franchi le glacis et encerclent la pente !"
          : "Vos tirs depuis l'embrasure ont ralenti l'ennemi, mais une nouvelle vague remonte déjà la pente !";
        return `${shootNote} ${surv} Les renforts n'arriveront pas avant vingt minutes. ${keep} L'heure de votre ultime décision a sonné.`;
      },
      choices: [
        {
          text: "[FRATERNITÉ] Évacuer les blessés pendant que vous tenez seul la mitrailleuse pour couvrir leur retraite !",
          effects: { stats: { humanite: 20, sangFroid: 15 } },
          majorChoice: "À Fleury, vous êtes resté seul à la mitrailleuse pour couvrir la retraite des blessés.",
          next: "epilogue_router_sacrifice"
        },
        {
          text: "[ON NE PASSE PAS] Barricader la casemate et défendre chaque pierre jusqu'à la relève !",
          effects: { stats: { discipline: 20, sangFroid: 15 } },
          majorChoice: "À Fleury, vous avez tenu la casemate jusqu'au bout avec vos compagnons.",
          next: "epilogue_router_hold"
        },
        {
          text: "[SURVIE] Charger le blessé le plus grave sur vos épaules et replier la section.",
          effects: { stats: { humanite: 12, discipline: -15 } },
          majorChoice: "À Fleury, vous avez abandonné la ruine indéfendable pour ramener les survivants.",
          next: "epilogue_router_retreat"
        },
        {
          text: (s) => `[♥ PROMESSE] Serrer ${s.romance.partner ? CHARACTERS[s.romance.partner].keepsake : "votre talisman"} et tenir la casemate sans folie héroïque : vous avez promis de revenir.`,
          visible: (s) => !!s.romance.partner && !s.romance.lied,
          effects: { stats: { sangFroid: 12 }, flags: { holdForLove: true } },
          majorChoice: "À Fleury, l'amour vous a donné la force de tenir sans chercher la mort.",
          next: "epilogue_router_hold"
        }
      ]
    },

    // ------------------------------------------------------------------------
    // ÉPILOGUES
    // ------------------------------------------------------------------------
    epilogue_router_sacrifice: {
      act: "ÉPILOGUE — CEUX QUI RESTENT",
      location: "Colline de Fleury & après-guerre",
      date: "11 novembre 1918",
      bg: "assets/bg_menu.png",
      weather: "dust",
      mood: "emotional",
      isEnding: true,
      speaker: null,
      text: (s) => {
        const p = s.romance.partner && !s.romance.lied ? s.romance.partner : null;
        const love = p ? Math.floor(aff(s, p) / 3) : 0;
        const score = (s.flags.henriAlive ? s.relations.henri : 0) + (s.flags.gaspardAlive ? s.relations.gaspard : 0) + (s.flags.lukasStatus === "ally" ? 25 : 0) + love;
        if (score >= 60) {
          s.flags.playerAlive = true;
          s.flags.endingId = "heroic_rescued";
          const who = s.flags.henriAlive && s.flags.gaspardAlive
            ? "Henri et Gaspard ont refusé de vous laisser mourir seul : revenus en rampant avec la relève"
            : s.flags.henriAlive
            ? "Henri a refusé d'abandonner « son instituteur » : revenu sous les obus avec la relève"
            : "Vos frères d'armes ont refusé de vous abandonner : revenus avec les renforts";
          const loveLine = p ? ` Et quelque part, dans le noir, la promesse faite à ${nm(p)} vous a retenu du bon côté de la nuit.` : "";
          return `Seul derrière la MG08 brûlante, vous avez fauché vague après vague jusqu'à ce qu'un éclat fasse le noir autour de vous. ${who}, ils vous ont extrait des décombres le souffle court mais le cœur battant encore.${loveLine}${romanceEpilogue(s, true)}`;
        }
        s.flags.playerAlive = false;
        s.flags.endingId = "noble_sacrifice";
        return `Resté seul dans la casemate, vous avez tenu la mitrailleuse jusqu'à la dernière cartouche. Grâce à ces vingt minutes arrachées au destin, tous les blessés ont atteint le boyau français.\n\nQuand le 151e a repris les ruines au crépuscule, le canon de votre arme fumait encore dans vos mains glacées.${romanceEpilogue(s, false)}`;
      }
    },

    epilogue_router_hold: {
      act: "ÉPILOGUE — CEUX QUI RESTENT",
      location: "Crête de Fleury & après-guerre",
      date: "Automne 1916 — Novembre 1918",
      bg: "assets/bg_menu.png",
      weather: "dust",
      mood: "emotional",
      isEnding: true,
      speaker: null,
      text: (s) => {
        const score = s.stats.sangFroid
          + (s.flags.assaultPlan === "tunnel" ? 28 : s.flags.assaultPlan === "sapper" ? 12 : -15)
          + (s.flags.henriAlive ? 18 : -10)
          + (s.flags.gaspardAlive ? 14 : -8)
          + (s.flags.holdForLove ? 22 : 0);
        s.flags.playerAlive = true;
        if (score >= 102) {
          s.flags.endingId = "verdun_victors";
          const love = s.flags.holdForLove ? " Pas une seule fois vous n'avez cherché la mort glorieuse : vous aviez quelqu'un à retrouver." : "";
          return `« On ne passe pas ! » Épaule contre épaule derrière les blocs de béton fendus, votre poignée d'hommes a repoussé trois assauts jusqu'à ce que les clairons de la relève résonnent dans le ravin !${love} Votre préparation et la cohésion de votre escouade ont transformé un tombeau annoncé en fait d'armes légendaire du 151e.${romanceEpilogue(s, true)}`;
        }
        if (s.flags.henriAlive) s.flags.henriAlive = false;
        else if (s.flags.lieutenantAlive) s.flags.lieutenantAlive = false;
        s.flags.endingId = "bitter_hold";
        return `La casemate a tenu jusqu'à l'arrivée des renforts à 06h10 — mais à quel prix. Sous l'effondrement partiel de la voûte, un dernier compagnon est tombé à vos pieds juste avant la délivrance.\n\nCité à l'ordre de l'armée mais hanté chaque nuit par le fracas des 210, vous avez gardé la colline, mais une part de vous est restée sous ses pierres.${romanceEpilogue(s, true)}`;
      }
    },

    epilogue_router_retreat: {
      act: "ÉPILOGUE — CEUX QUI RESTENT",
      location: "Arrière-front de la Meuse & paix retrouvée",
      date: "Juin 1916 — Novembre 1918",
      bg: "assets/bg_menu.png",
      weather: "rain",
      mood: "emotional",
      isEnding: true,
      speaker: null,
      text: (s) => {
        s.flags.playerAlive = true;
        if (!s.flags.lieutenantAlive || s.relations.lieutenant >= 15) {
          s.flags.endingId = "humane_retreat";
          const officer = s.flags.lieutenantAlive
            ? "Saint-Clair, que vous avez porté sur votre dos, a couvert votre repli devant le commandant : « Moreau n'a abandonné qu'un tas de cailloux pour sauver des soldats français. »"
            : "Sans officier pour contester votre décision, l'état-major a entériné le repli.";
          return `Refusant de sacrifier les derniers hommes pour cent mètres de terre, vous avez guidé la section à travers la fumée jusqu'à la tranchée française. Trois minutes plus tard, un obus de 380 pulvérisait la casemate vide.\n\n${officer}${romanceEpilogue(s, true)}`;
        }
        s.flags.endingId = "court_martial_survivor";
        return `Vous avez sauvé vos camarades d'une mort certaine — mais Saint-Clair, ulcéré par l'abandon d'une position conquise, a exigé un rapport disciplinaire implacable.\n\nVersé dans un bataillon disciplinaire jusqu'à la fin du conflit, vous avez payé au prix fort le choix de la vie contre le dogme.${romanceEpilogue(s, true)}`;
      }
    },

    epilogue_shooter_death: {
      act: "ÉPILOGUE — MORT AU CHAMP D'HONNEUR",
      location: "Embrasure de la casemate — Fleury-devant-Douaumont",
      date: "23 mai 1916 — 05h03",
      bg: "assets/bg_assault.png",
      weather: "embers",
      mood: "emotional",
      isEnding: true,
      speaker: null,
      text: (s) => {
        s.flags.playerAlive = false;
        s.flags.endingId = "fallen_at_fleury";
        const witness = s.flags.henriAlive
          ? "Henri s'est jeté à genoux près de vous dans la poussière de béton en criant votre prénom"
          : s.flags.lieutenantAlive
          ? "Le lieutenant de Saint-Clair a fermé vos paupières d'un geste grave"
          : "Vos derniers camarades vous ont couvert de votre capote horizon-bleu";
        return `Une dernière détonation claque contre le linteau de l'embrasure. Frappé de plein fouet en défendant le créneau de Fleury, vous glissez lentement le long du mur bétonné tandis que votre fusil Lebel résonne sur les dalles.\n\n${witness}. Votre nom rejoint la longue liste des soldats du 151e tombés face à Douaumont.${romanceEpilogue(s, false)}`;
      }
    }
  };

  window.VERDUN_STORY = {
    title: "VERDUN 1916",
    subtitle: "CEUX QUI RESTENT",
    characters: CHARACTERS,
    initialState,
    nodes,
    romance: { ids: ROMANCE_IDS, stages: STAGES, getStage, rank, jealousyCandidates }
  };
})();
