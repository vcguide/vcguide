import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../..");
const PROGRESS_CONFIG_PATH = path.join(ROOT, "config", "progress.config.json");

const raw = fs.readFileSync(PROGRESS_CONFIG_PATH, "utf8");
const parsed = JSON.parse(raw);

const storyChapters = [
  {
    slug: "prologo",
    chapterNumber: 0,
    anchorId: "capitulo-0",
    legacyAnchorId: "prologue",
    titlePt: "Prólogo — Leonida Penitentiary",
    titleEn: "Prologue — Leonida Penitentiary",
    subtitlePt: "A prisão de Lucia, a condicional e a primeira conexão com Jason",
    subtitleEn: "Lucia's incarceration, parole setup, and first run with Jason",
    regionPt: "Vice City & Leonida Keys",
    regionEn: "Vice City & Leonida Keys",
    estimatedHoursLabel: "~1h30",
    totalMissionsCount: 2,
    summaryPt:
      "Introdução jogável que apresenta Lucia Caminos na penitenciária estadual, o esquema de liberdade condicional com tornozeleira eletrônica e os primeiros passos ao lado de Jason Duval em Leonida Keys.",
    summaryEn:
      "Playable opening introducing Lucia Caminos inside the state penitentiary, her ankle-monitor parole terms, and the initial setup alongside Jason Duval.",
    spoilerWarning: false,
    missions: [
      {
        slug: "story-ch0-bad-luck",
        number: 1,
        titlePt: "Bad Luck, I Guess",
        titleEn: "Bad Luck, I Guess",
        protagonist: "lucia",
        summaryPt:
          "Sequência inicial dentro da Penitenciária de Leonida, revisão do processo condicional e saída para reencontro em Vice City.",
        summaryEn:
          "Opening sequence inside Leonida Penitentiary, parole review, and transition into free-roam.",
        isMissable: false,
        isPointOfNoReturn: false,
        isDecision: false,
        spoilerWarning: false,
        regionSlug: "vice-city",
        rewardPt: "Desbloqueia o Mapa de Leonida e alternância de personagem"
      },
      {
        slug: "story-ch0-house-rules",
        number: 2,
        titlePt: "Regras da Casa (Parole Setup)",
        titleEn: "House Rules (Parole Setup)",
        protagonist: "both",
        summaryPt:
          "Apresenta o primeiro refúgio compartilhado de Jason e Lucia, os limites da tornozeleira eletrônica e o gancho de dívida com Brian Heder.",
        summaryEn:
          "Establishes the first shared safehouse, ankle-monitor boundaries, and the debt hook with Brian Heder.",
        isMissable: false,
        isPointOfNoReturn: false,
        isDecision: false,
        spoilerWarning: false,
        regionSlug: "leonida-keys",
        rewardPt: "Desbloqueia Refúgio em Leonida Keys e Capítulo 1"
      }
    ]
  },
  {
    slug: "capitulo-1",
    chapterNumber: 1,
    anchorId: "capitulo-1",
    legacyAnchorId: "chapter-1",
    titlePt: "Capítulo 1 — Just Like Paradise",
    titleEn: "Chapter 1 — Just Like Paradise",
    subtitlePt: "Leonida Keys, cobranças de Brian Heder e a ponte até o continente",
    subtitleEn: "Leonida Keys, Brian Heder's rackets, and breaking out to the mainland",
    regionPt: "Leonida Keys",
    regionEn: "Leonida Keys",
    estimatedHoursLabel: "~8–10h",
    totalMissionsCount: 22,
    pointOfNoReturnWarningPt:
      "Atenção antes de iniciar 'Tourist Trap' (final do Cap. 1): conclua as tarefas perdíveis das Keys (como Boobie no Pier Fishing e Meditação da Varanda) antes de avançar para Port Gellhorn.",
    summaryPt:
      "Composto por 22 missões nas ilhas de Leonida Keys. Jason faz cobranças para Brian Heder enquanto Lucia tenta sustentar a condicional até que uma operação da polícia e contrabandistas força o casal a sair do arquipélago.",
    summaryEn:
      "22 missions across Leonida Keys covering Brian Heder's collections, contraband runs, and a forced escape toward the mainland.",
    spoilerWarning: false,
    missions: [
      {
        slug: "story-ch1-keys-collections",
        number: 1,
        titlePt: "Cobranças nas Ilhas (Brian Heder)",
        titleEn: "Keys Collections",
        protagonist: "jason",
        summaryPt:
          "Série introdutória para Brian Heder percorrendo marinas, bares de praia e docas de Leonida Keys.",
        summaryEn:
          "Early collection runs for Brian Heder across marinas and beach bars in Leonida Keys.",
        isMissable: false,
        isPointOfNoReturn: false,
        isDecision: false,
        spoilerWarning: false,
        regionSlug: "leonida-keys",
        rewardPt: "$5.000 iniciais e acesso às docas"
      },
      {
        slug: "story-ch1-boobie-pier-fishing",
        number: 6,
        titlePt: "Boobie no Pier Fishing (Missão Perdível)",
        titleEn: "Boobie's Pier Fishing Favor",
        protagonist: "both",
        summaryPt:
          "Encontro opcional nas docas do sul antes do desfecho do Capítulo 1. Conclua antes de iniciar Tourist Trap para não perder o registro.",
        summaryEn:
          "Optional dock favor available before wrapping Chapter 1.",
        isMissable: true,
        isPointOfNoReturn: false,
        isDecision: false,
        spoilerWarning: true,
        regionSlug: "leonida-keys",
        rewardPt: "Progresso de encontro perdível do Cap. 1"
      },
      {
        slug: "story-ch1-porch-meditation",
        number: 11,
        titlePt: "Meditação da Varanda — Refúgio Keys",
        titleEn: "Porch Meditation — Keys Safehouse",
        protagonist: "lucia",
        summaryPt:
          "Momento opcional de diálogo e vínculo entre Jason e Lucia na varanda da casa segura. Ajuda a subir o medidor de Relacionamento para os finais.",
        summaryEn:
          "Optional safehouse conversation boosting Jason & Lucia's Relationship rank.",
        isMissable: true,
        isPointOfNoReturn: false,
        isDecision: false,
        spoilerWarning: false,
        regionSlug: "leonida-keys",
        rewardPt: "+Vínculo Jason & Lucia"
      },
      {
        slug: "story-ch1-cartel-ambush-docks",
        number: 17,
        titlePt: "Carga Submersa nas Keys",
        titleEn: "Sunken Contraband Run",
        protagonist: "jason",
        summaryPt:
          "Operação marítima com barcos e mergulho para recuperar carregamentos antes da guarda costeira.",
        summaryEn:
          "Maritime boat and diving operation recovering contraband before Coast Guard arrival.",
        isMissable: false,
        isPointOfNoReturn: false,
        isDecision: false,
        spoilerWarning: false,
        regionSlug: "leonida-keys",
        rewardPt: "Equipamento de mergulho desbloqueado"
      },
      {
        slug: "story-ch1-tourist-trap",
        number: 22,
        titlePt: "Tourist Trap (Ponto Sem Retorno Cap. 1)",
        titleEn: "Tourist Trap (Chapter 1 Finale)",
        protagonist: "both",
        summaryPt:
          "Clímax do Capítulo 1 em Leonida Keys. Iniciar esta missão bloqueia temporariamente atividades específicas do arco inicial das ilhas e avança para o Capítulo 2.",
        summaryEn:
          "Chapter 1 climax triggering relocation toward Port Gellhorn.",
        isMissable: false,
        isPointOfNoReturn: true,
        isDecision: false,
        spoilerWarning: true,
        regionSlug: "leonida-keys",
        rewardPt: "Avança para o Capítulo 2 — Paradise Lost"
      }
    ]
  },
  {
    slug: "capitulo-2",
    chapterNumber: 2,
    anchorId: "capitulo-2",
    legacyAnchorId: "chapter-2",
    titlePt: "Capítulo 2 — Paradise Lost",
    titleEn: "Chapter 2 — Paradise Lost",
    subtitlePt: "Port Gellhorn, esquemas de motéis e a rede de Wyman",
    subtitleEn: "Port Gellhorn, motel schemes, and Wyman's underground network",
    regionPt: "Port Gellhorn",
    regionEn: "Port Gellhorn",
    estimatedHoursLabel: "~6–8h",
    totalMissionsCount: 13,
    pointOfNoReturnWarningPt:
      "Conclua todas as Encomendas de Veículos do Wyman no Capítulo 2 antes do assalto de encerramento do capítulo.",
    summaryPt:
      "Arco de 13 missões focado na costa oeste em Port Gellhorn. O casal opera em motéis esquecidos, lojas de penhores e intercepta cargas de gangues locais enquanto atrai a atenção da polícia estadual.",
    summaryEn:
      "13-mission west-coast arc centered on Port Gellhorn motels, pawn shops, and high-stakes interceptions.",
    spoilerWarning: false,
    missions: [
      {
        slug: "story-ch2-motel-hideout",
        number: 1,
        titlePt: "Esconderijo em Port Gellhorn",
        titleEn: "Port Gellhorn Motel Setup",
        protagonist: "both",
        summaryPt:
          "Estabelecimento do novo quartel-general no motel de Port Gellhorn e mapeamento de alvos locais.",
        summaryEn:
          "Establishes the Port Gellhorn motel hideout and scouts local targets.",
        isMissable: false,
        isPointOfNoReturn: false,
        isDecision: false,
        spoilerWarning: false,
        regionSlug: "port-gellhorn",
        rewardPt: "Refúgio Port Gellhorn Motel"
      },
      {
        slug: "story-ch2-wyman-vehicle-orders",
        number: 5,
        titlePt: "Encomendas de Veículos do Wyman",
        titleEn: "Wyman's Vehicle Boost Orders",
        protagonist: "jason",
        summaryPt:
          "Lista temporizada de veículos de alto valor para Wyman na oficina de Gellhorn. Perdível ao avançar para o Capítulo 3.",
        summaryEn:
          "Time-sensitive vehicle boost list for Wyman during Chapter 2.",
        isMissable: true,
        isPointOfNoReturn: false,
        isDecision: false,
        spoilerWarning: false,
        regionSlug: "port-gellhorn",
        rewardPt: "Dinheiro para Reserva da Família + desconto em garagem"
      },
      {
        slug: "story-ch2-pawnshop-heist",
        number: 9,
        titlePt: "Golpe nas Lojas de Penhores",
        titleEn: "Uncle Jack's & Pawn Strip",
        protagonist: "lucia",
        summaryPt:
          "Sequência coordenada de arrombamento de cofres e fuga pela rodovia estadual US-27.",
        summaryEn:
          "Coordinated safe-cracking run and highway getaway out of Gellhorn.",
        isMissable: false,
        isPointOfNoReturn: false,
        isDecision: false,
        spoilerWarning: false,
        regionSlug: "port-gellhorn",
        rewardPt: "+$85.000 para a Reserva"
      },
      {
        slug: "story-ch2-gellhorn-breakout",
        number: 13,
        titlePt: "Cerco em Port Gellhorn (Final do Cap. 2)",
        titleEn: "Port Gellhorn Heat (Chapter 2 Finale)",
        protagonist: "both",
        summaryPt:
          "Operação policial força Jason e Lucia a cruzarem o interior rumo a Ambrosia e aos pântanos de Grassrivers.",
        summaryEn:
          "Law enforcement crackdown pushes Jason & Lucia inland toward Ambrosia and the Grassrivers.",
        isMissable: false,
        isPointOfNoReturn: true,
        isDecision: false,
        spoilerWarning: true,
        regionSlug: "port-gellhorn",
        rewardPt: "Desbloqueia Capítulo 3 — High Stakes"
      }
    ]
  },
  {
    slug: "capitulo-3",
    chapterNumber: 3,
    anchorId: "capitulo-3",
    legacyAnchorId: "chapter-3",
    titlePt: "Capítulo 3 — High Stakes",
    titleEn: "Chapter 3 — High Stakes",
    subtitlePt: "Ambrosia, Grassrivers e a ascensão contra o Cartel",
    subtitleEn: "Ambrosia, Grassrivers, and escalation against the Cartel",
    regionPt: "Ambrosia & Grassrivers",
    regionEn: "Ambrosia & Grassrivers",
    estimatedHoursLabel: "~12–14h",
    totalMissionsCount: 26,
    pointOfNoReturnWarningPt:
      "Capítulo mais longo do interior: aproveite para juntar capital nos golpes de bancos rurais e evoluir o vínculo de Jason e Lucia antes de entrar em Vice City.",
    summaryPt:
      "São 26 missões cruzando a região industrial de Ambrosia, a rodovia dos canaviais e os pântanos de Grassrivers. O grupo se amplia com contatos como Dre'Quan Priest, Cal Hampton e os motociclistas de Final Chapter.",
    summaryEn:
      "26 missions spanning industrial Ambrosia, Grassrivers swamps, and escalating cartel warfare alongside Dre'Quan Priest and Cal Hampton.",
    spoilerWarning: false,
    missions: [
      {
        slug: "story-ch3-ambrosia-refinery",
        number: 1,
        titlePt: "Fogo em Ambrosia (Allied Crystal)",
        titleEn: "Ambrosia Smoke",
        protagonist: "jason",
        summaryPt:
          "Infiltração na refinaria e primeiros choques diretos contra a gangue de motociclistas e seguranças privados.",
        summaryEn:
          "Refinery infiltration and first major clash with biker enforcers around Ambrosia.",
        isMissable: false,
        isPointOfNoReturn: false,
        isDecision: false,
        spoilerWarning: false,
        regionSlug: "ambrosia",
        rewardPt: "Acesso ao território de Ambrosia"
      },
      {
        slug: "story-ch3-grassrivers-airboat",
        number: 8,
        titlePt: "Emboscada de Aerobarco em Grassrivers",
        titleEn: "Grassrivers Airboat Ambush",
        protagonist: "both",
        summaryPt:
          "Perseguição pelos manguezais de Grassrivers usando aerobarcos para recuperar suprimentos roubados.",
        summaryEn:
          "Swamp airboat pursuit across the Grassrivers mangroves.",
        isMissable: false,
        isPointOfNoReturn: false,
        isDecision: false,
        spoilerWarning: false,
        regionSlug: "grassrivers",
        rewardPt: "Desbloqueia docas secretas do pântano"
      },
      {
        slug: "story-ch3-drequan-studio",
        number: 15,
        titlePt: "Only Raw Records — Aliança com Dre'Quan",
        titleEn: "Only Raw Records",
        protagonist: "lucia",
        summaryPt:
          "Lucia negocia lavagem de capital e conexões de alto nível em Vice City através da gravadora de Dre'Quan Priest.",
        summaryEn:
          "Lucia brokers high-profile money laundering routes with Dre'Quan Priest.",
        isMissable: false,
        isPointOfNoReturn: false,
        isDecision: false,
        spoilerWarning: false,
        regionSlug: "vice-city",
        rewardPt: "Contratos comerciais de renda passiva"
      },
      {
        slug: "story-ch3-cartel-convoy",
        number: 26,
        titlePt: "Comboio do Cartel (Final do Cap. 3)",
        titleEn: "High Stakes Convoy (Chapter 3 Finale)",
        protagonist: "both",
        summaryPt:
          "Grande assalto ao comboio blindado no sul de Ambrosia que abre caminho definitivo para a elite de Vice City.",
        summaryEn:
          "Armored cartel convoy heist opening the path into Vice City's upper tier.",
        isMissable: false,
        isPointOfNoReturn: true,
        isDecision: false,
        spoilerWarning: true,
        regionSlug: "ambrosia",
        rewardPt: "+$350.000 e Capítulo 4 — Vice City, Baby"
      }
    ]
  },
  {
    slug: "capitulo-4",
    chapterNumber: 4,
    anchorId: "capitulo-4",
    legacyAnchorId: "chapter-4",
    titlePt: "Capítulo 4 — Vice City, Baby",
    titleEn: "Chapter 4 — Vice City, Baby",
    subtitlePt: "Coberturas em Ocean Beach, Boobie Ike, Raúl Bautista e o golpe central",
    subtitleEn: "Ocean Beach penthouses, Boobie Ike, Raúl Bautista, and major heists",
    regionPt: "Vice City & Vice Beach",
    regionEn: "Vice City & Vice Beach",
    estimatedHoursLabel: "~12–15h",
    totalMissionsCount: 25,
    pointOfNoReturnWarningPt:
      "Último aviso antes do Ato Final: antes de iniciar 'Sunset' no fim do Capítulo 4, garanta os $2.000.000 na Reserva da Família e nível 4/4 no Relacionamento se quiser o melhor final em A Ponte.",
    summaryPt:
      "Com 25 missões em Vice City e Vice Beach, o casal trabalha com Boobie Ike, Raúl Bautista e o esquema de Jack of Hearts. A pressão da traição interna e da mídia atinge o ápice em 'Sunset'.",
    summaryEn:
      "25-mission metropolitan arc in Vice City & Vice Beach leading up to the pivotal 'Sunset' setup.",
    spoilerWarning: false,
    missions: [
      {
        slug: "story-ch4-boobie-ike-empire",
        number: 1,
        titlePt: "Noite em Ocean Beach (Boobie Ike)",
        titleEn: "Ocean Beach Nights",
        protagonist: "both",
        summaryPt:
          "Entrada nos clubes de Vice Beach e parceria nas operações imobiliárias e de entretenimento de Boobie Ike.",
        summaryEn:
          "Entering Vice Beach nightlife and Boobie Ike's real estate network.",
        isMissable: false,
        isPointOfNoReturn: false,
        isDecision: false,
        spoilerWarning: false,
        regionSlug: "vice-beach",
        rewardPt: "Cobertura de Vice Beach"
      },
      {
        slug: "story-ch4-raul-bautista-vault",
        number: 10,
        titlePt: "Banco Nacional de Vice City (Raúl Bautista)",
        titleEn: "Vice City Reserve Vault",
        protagonist: "both",
        summaryPt:
          "Grande assalto coordenado por Raúl Bautista. Crucial para alcançar a meta de $2.000.000 antes do desfecho.",
        summaryEn:
          "Major bank heist led by Raúl Bautista that heavily funds the $2,000,000 savings goal.",
        isMissable: false,
        isPointOfNoReturn: false,
        isDecision: false,
        spoilerWarning: true,
        regionSlug: "vice-city",
        rewardPt: "+$1.100.000 na Reserva"
      },
      {
        slug: "story-ch4-relationship-date-night",
        number: 18,
        titlePt: "Última Noite em Starfish Island (Vínculo 4/4)",
        titleEn: "Starfish Island Night (Relationship Cap)",
        protagonist: "both",
        summaryPt:
          "Missão opcional de relacionamento antes do ponto sem retorno que eleva a confiança de Jason e Lucia ao máximo.",
        summaryEn:
          "Optional relationship milestone pushing Jason & Lucia's bond to 4/4.",
        isMissable: true,
        isPointOfNoReturn: false,
        isDecision: false,
        spoilerWarning: true,
        regionSlug: "vice-beach",
        rewardPt: "Maximiza Relacionamento (4/4)"
      },
      {
        slug: "story-ch4-sunset-ponr",
        number: 25,
        titlePt: "Sunset (Ponto Sem Retorno — Pré-Final)",
        titleEn: "Sunset (Point of No Return)",
        protagonist: "both",
        summaryPt:
          "Iniciar 'Sunset' trava o mundo aberto no clímax do Ato Final até a conclusão do Capítulo 5. Faça um save manual antes e confirme seus requisitos!",
        summaryEn:
          "Starting 'Sunset' locks free-roam into the Act Finale until Chapter 5 concludes.",
        isMissable: false,
        isPointOfNoReturn: true,
        isDecision: false,
        spoilerWarning: true,
        regionSlug: "vice-city",
        rewardPt: "Inicia o Capítulo 5 — Top of the World, Ma"
      }
    ]
  },
  {
    slug: "capitulo-5",
    chapterNumber: 5,
    anchorId: "capitulo-5",
    legacyAnchorId: "chapter-5",
    titlePt: "Capítulo 5 — Top of the World, Ma",
    titleEn: "Chapter 5 — Top of the World, Ma",
    subtitlePt: "O Ato Final, a escolha em Protective Custody e os múltiplos finais",
    subtitleEn: "The Final Act, the Protective Custody choice, and branching endings",
    regionPt: "Vice City",
    regionEn: "Vice City",
    estimatedHoursLabel: "~4–5h",
    totalMissionsCount: 7,
    pointOfNoReturnWarningPt:
      "As 7 missões do Capítulo 5 acontecem em sequência de alta tensão até 'Protective Custody' (decisão de final) e 'The End of the Road'. Após os créditos, o modo Rewind permite rejogar para ver outros finais.",
    summaryPt:
      "Ato final com 7 missões intensas em Vice City. As escolhas de perfil criminal, saldo acumulado ($2M), relacionamento (4/4) e a decisão em 'Protective Custody' determinam qual dos desfechos você verá.",
    summaryEn:
      "7-mission finale in Vice City where family savings, relationship score, criminal profile, and the Protective Custody choice determine your ending.",
    spoilerWarning: true,
    missions: [
      {
        slug: "story-ch5-manhunt",
        number: 1,
        titlePt: "Caçada em Downtown Vice City",
        titleEn: "Downtown Manhunt",
        protagonist: "jason",
        summaryPt:
          "Fuga coordenada sob cerco pesado por arranha-céus e viadutos do centro.",
        summaryEn:
          "Coordinated high-heat escape through Downtown skyscrapers and overpasses.",
        isMissable: false,
        isPointOfNoReturn: false,
        isDecision: false,
        spoilerWarning: true,
        regionSlug: "vice-city"
      },
      {
        slug: "story-ch5-protective-custody",
        number: 5,
        titlePt: "Protective Custody (Decisão Crucial)",
        titleEn: "Protective Custody (Ending Decision)",
        protagonist: "both",
        summaryPt:
          "Encruzilhada definitiva: escolher 'Atirar em Méndez' (Caminho A — A Ponte) ou 'Aceitar o Acordo' (Caminho B — A Cobertura).",
        summaryEn:
          "Crucial decision mission: Shoot Méndez (Path A — The Bridge) or Take Deal (Path B — The Penthouse).",
        isMissable: false,
        isPointOfNoReturn: true,
        isDecision: true,
        spoilerWarning: true,
        regionSlug: "vice-city",
        rewardPt: "Define Caminho A (A Ponte) ou Caminho B (A Cobertura)"
      },
      {
        slug: "story-ch5-the-end-of-the-road",
        number: 7,
        titlePt: "The End of the Road (Conclusão da História)",
        titleEn: "The End of the Road (Story Finale)",
        protagonist: "both",
        summaryPt:
          "Missão derradeira da campanha. Concede o troféu de conclusão da história e libera o Free-Roam completo + sistema Rewind de finais.",
        summaryEn:
          "Final story mission unlocking full post-game free-roam and ending Rewind mode.",
        isMissable: false,
        isPointOfNoReturn: false,
        isDecision: false,
        spoilerWarning: true,
        regionSlug: "vice-city",
        rewardPt: "Modo Rewind + Free-Roam Pós-História"
      }
    ]
  }
];

const storyEndings = {
  overviewPt:
    "O desfecho de GTA 6 não depende apenas de um botão no fim do jogo: quatro fatores acumulados ao longo da campanha (especialmente antes de 'Sunset' no Cap. 4) combinam-se com a decisão de 'Protective Custody' no Cap. 5.",
  decisionMissionPt:
    "Missão-chave de ramificação: Protective Custody (Capítulo 5) — Escolha entre Atirar em Méndez (A Ponte) ou Aceitar o Acordo (A Cobertura).",
  rewindNotePt:
    "Sistema Rewind Pós-História: após completar 'The End of the Road', você pode usar o Rewind no menu da campanha para revisitar 'Protective Custody' ou pontos anteriores sem perder o progresso do 100% nem itens comprados.",
  factors: [
    {
      slug: "factor-savings",
      titlePt: "1. Reserva da Família — $2.000.000",
      titleEn: "1. Family Savings Goal — $2,000,000",
      requirementPt: "Ter pelo menos $2.000.000 guardados antes de 'Sunset'",
      requirementEn: "Reach $2,000,000 before starting 'Sunset'",
      tipPt:
        "Complete as encomendas de veículos do Wyman, roubos a bancos secundários e contratos de negócios de Vice City antes do final do Cap. 4.",
      spoilerWarning: false
    },
    {
      slug: "factor-relationship",
      titlePt: "2. Relacionamento Jason & Lucia — 4/4",
      titleEn: "2. Jason & Lucia Relationship — 4/4",
      requirementPt: "Atingir nível máximo (4/4) de confiança entre os protagonistas",
      requirementEn: "Max out Relationship score at 4/4",
      tipPt:
        "Não pule diálogos opcionais de refúgio (como Meditação da Varanda e encontros noturnos) e apoie as decisões do parceiro.",
      spoilerWarning: false
    },
    {
      slug: "factor-profile",
      titlePt: "3. Perfil Criminal — Profissional vs Psicopata",
      titleEn: "3. Criminal Profile — Professional vs Psycho",
      requirementPt: "Equilibrar baixas civis, caos gratuito e disciplina nos golpes",
      requirementEn: "Controlled collateral damage vs high chaos playstyle",
      tipPt:
        "Evitar mortes desnecessárias de civis durante assaltos mantém o Perfil Profissional (necessário para o final perfeito).",
      spoilerWarning: false
    },
    {
      slug: "factor-decision",
      titlePt: "4. Escolha em 'Protective Custody'",
      titleEn: "4. Choice in 'Protective Custody'",
      requirementPt: "Atirar em Méndez (Caminho A) ou Aceitar o Acordo (Caminho B)",
      requirementEn: "Shoot Méndez (The Bridge) vs Take Deal (The Penthouse)",
      tipPt:
        "Para o final verdadeiro 'Happy Ever After', escolha Atirar em Méndez (A Ponte) com todos os fatores acima cumpridos.",
      spoilerWarning: true
    }
  ],
  endings: [
    {
      slug: "ending-happy-ever-after",
      pathKey: "bridge",
      pathLabelPt: "Caminho A — A Ponte (Atirar em Méndez)",
      titlePt: "Final 1: Happy Ever After (Melhor Final / Canônico)",
      titleEn: "Happy Ever After (Best Ending)",
      badgePt: "Recomendado / Final Perfeito",
      conditionsPt: [
        "Escolher 'Atirar em Méndez' em Protective Custody",
        "Relacionamento Jason & Lucia em 4/4",
        "Reserva da Família >= $2.000.000",
        "Perfil Profissional (baixo dano colateral)"
      ],
      summaryPt:
        "Jason e Lucia superam a emboscada na ponte juntos, quitam a dívida com o cartel e garantem a saída limpa de Leonida com os $2M intactos. Mantém ambos disponíveis no pós-jogo.",
      trophyImpactPt: "Desbloqueia o troféu de ouro do Melhor Desfecho na primeira jogada.",
      isRecommended: true,
      spoilerWarning: true
    },
    {
      slug: "ending-crime-pays",
      pathKey: "bridge",
      pathLabelPt: "Caminho A — A Ponte (Atirar em Méndez)",
      titlePt: "Final 2: Crime Pays",
      titleEn: "Crime Pays",
      badgePt: "Caminho A — Variação Riqueza/Perfil",
      conditionsPt: [
        "Escolher 'Atirar em Méndez' em Protective Custody",
        "Reserva da Família >= $2.000.000 ou bom desempenho nos golpes",
        "Perfil Psicopata ou Relacionamento abaixo de 4/4"
      ],
      summaryPt:
        "O casal vence o confronto final com brutalidade e garante o dinheiro, mas a tensão emocional e o cerco em Vice City deixam cicatrizes duradouras na relação.",
      trophyImpactPt: "Conta para conclusão da campanha; elegível para Rewind.",
      isRecommended: false,
      spoilerWarning: true
    },
    {
      slug: "ending-no-surrender",
      pathKey: "bridge",
      pathLabelPt: "Caminho A — A Ponte (Atirar em Méndez)",
      titlePt: "Final 3: No Surrender",
      titleEn: "No Surrender",
      badgePt: "Caminho A — Variação Vínculo Alto",
      conditionsPt: [
        "Escolher 'Atirar em Méndez' em Protective Custody",
        "Relacionamento elevado, porém Reserva abaixo de $2.000.000"
      ],
      summaryPt:
        "Apesar de sobreviverem unidos ao confronto da ponte, a falta da reserva completa obriga o casal a continuar fugindo pelas estradas secundárias de Leonida.",
      trophyImpactPt: "Não afeta o 100% pós-história; Rewind liberado.",
      isRecommended: false,
      spoilerWarning: true
    },
    {
      slug: "ending-dead-fish",
      pathKey: "bridge",
      pathLabelPt: "Caminho A — A Ponte (Atirar em Méndez)",
      titlePt: "Final 4: Dead Fish",
      titleEn: "Dead Fish",
      badgePt: "Caminho A — Pior Cenário na Ponte",
      conditionsPt: [
        "Escolher 'Atirar em Méndez' em Protective Custody",
        "Relacionamento baixo E Reserva abaixo de $2.000.000 + Perfil Psicopata"
      ],
      summaryPt:
        "O pior desfecho da rota da ponte: sem confiança mútua nem recursos para a fuga, o cerco policial e do cartel cobra um preço trágico no clímax.",
      trophyImpactPt: "Use o modo Rewind para desbloquear 'Happy Ever After'.",
      isRecommended: false,
      spoilerWarning: true
    },
    {
      slug: "ending-take-deal-penthouse",
      pathKey: "penthouse",
      pathLabelPt: "Caminho B — A Cobertura (Aceitar o Acordo)",
      titlePt: "Final 5: A Cobertura / Traição no Pântano",
      titleEn: "The Penthouse — Take Deal",
      badgePt: "Caminho B — Acordo Mortal",
      conditionsPt: [
        "Escolher 'Aceitar o Acordo' com Méndez em Protective Custody"
      ],
      summaryPt:
        "Aceitar o acordo leva o clímax para a cobertura de luxo em Vice City e uma emboscada traiçoeira em Grassrivers. Expõe os bastidores do cartel, mas custa a aliança original.",
      trophyImpactPt: "Requerido apenas se quiser assistir a todas as cinemáticas via Rewind.",
      isRecommended: false,
      spoilerWarning: true
    }
  ]
};

parsed.version = "2026.2";
parsed.storyChapters = storyChapters;
parsed.storyEndings = storyEndings;

fs.writeFileSync(PROGRESS_CONFIG_PATH, JSON.stringify(parsed, null, 2) + "\n", "utf8");
console.log(
  `Enriched progress.config.json: ${storyChapters.length} storyChapters (${storyChapters.reduce((s, c) => s + c.missions.length, 0)} key missions), ${storyEndings.factors.length} ending factors, ${storyEndings.endings.length} endings.`
);
