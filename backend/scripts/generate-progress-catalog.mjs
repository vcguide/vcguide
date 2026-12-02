import fs from "node:fs";
import path from "node:path";

const repoDir = path.resolve(import.meta.dirname, "../..");
const outPath = path.join(repoDir, "config", "progress.config.json");

const MAIN_100_TRACKS = [
  ["story-completion", "Conclusão da História Principal", "Main Story Completion", "Conclua todas as 91 missões principais da campanha até os créditos finais.", 91, 57, "main-missions", null],
  ["optional-tasks", "Tarefas Opcionais & Estranhos", "Optional Tasks", "Complete 100 tarefas opcionais entre estranhos, encontros e missões secundárias.", 100, 20, "optional-missions", null],
  ["gang-operations", "Operações de Gangues", "Gang Operations", "Limpe todos os 39 acampamentos e operações de gangues em Leonida.", 39, 4.5, "gang-operations", null],
  ["bank-jobs", "Assaltos a Bancos", "Bank Jobs", "Execute os 22 assaltos a agências bancárias (14 pequenas e 8 grandes).", 22, 3.5, "bank-jobs", null],
  ["bank-vaults", "Cofres de Grandes Bancos", "Large Bank Vaults", "Arrombe os 8 cofres principais liberados no final do Capítulo 4.", 8, 2.0, "bank-jobs", null],
  ["payday-loans", "Agências de Empréstimo (Payday Loans)", "Payday Loan Jobs", "Finalize todos os 7 golpes em financeiras liberados no Capítulo 3.", 7, 1.5, "payday-loans", null],
  ["smash-n-grabs", "Assaltos Rápidos (Smash 'n' Grabs)", "Smash 'n' Grabs", "Complete 34 de 35 lojas (20 joalherias e 15 casas de penhores).", 34, 3.0, "smash-n-grabs", null],
  ["store-stickups", "Assaltos a Caixas de Lojas", "Store Stick Ups", "Assalte 50 lojas de conveniência, fast-foods e lojas de bebidas.", 50, 2.5, "convenience-stores", null],
  ["fence-narcotics", "Receptar US$ 100.000 em Narcóticos", "Fence $100k in Narcotics", "Venda carga equivalente a US$ 100.000 em receptadores de Leonida.", 1, 2.0, "delivery-points", null],
  ["fence-jewelry", "Receptar US$ 100.000 em Joias", "Fence $100k in Jewelry", "Converta joias roubadas em casas de penhores e receptadores.", 1, 1.5, "smash-n-grabs", null],
  ["fence-marked-bills", "Receptar US$ 250.000 em Notas Marcadas", "Fence $250k in Marked Bills", "Lave ou recepte notas marcadas de bancos e caixas.", 1, 2.0, "bank-jobs", null],
  ["fence-vehicles", "Receptar US$ 200.000 em Veículos", "Fence $200k in Vehicles", "Entregue carros para Moses, Randy ou oficinas Pay 'n' Spray.", 1, 2.5, "vehicle-thefts", null],
  ["kenton-sets", "Conjuntos de Tesouros do Kenton", "Kenton Shipwreck Sets", "Complete 5 dos 7 conjuntos de naufrágios e caças ao tesouro.", 5, 2.5, "kenton-sets", null],
  ["collectible-cards-sets", "Conjuntos de Cartas Colecionáveis", "Collectible Card Sets", "Complete 15 dos 18 baralhos espalhados por Leonida.", 15, 6.5, "collectible-cards", null],
  ["magazines-and-books", "Revistas & Livros Raros", "Magazines & Books", "Encontre a cota mínima de revistas e livros especiais de Leonida.", 30, 1.8, "magazines", null],
  ["waink-locations", "Scans de Curiosidades WAiNK", "WAiNK Location Scans", "Escaneie 100 pontos de interesse usando o app WAiNK no celular.", 100, 3.0, "waink-scans", null],
  ["waink-vehicles", "Veículos Catalogados no WAiNK", "WAiNK Vehicles Scanned", "Escaneie 200 dos 277 veículos base no aplicativo WAiNK.", 200, 3.5, "unique-vehicles", null],
  ["underwater-discoveries", "Descobertas Subaquáticas", "Underwater Discoveries", "Explore os destroços e pontos submersos exigidos na costa.", 25, 2.0, "underwater-discoveries", null],
  ["meditation-spots", "Pontos de Meditação", "Meditation Spots", "Complete sessões de meditação com Jason e Lucia.", 11, 1.0, "meditation-spots", null],
  ["cocaine-flamingos", "Flamingos de Contrabando", "Cocaine Flamingos", "Destrua ou colete 100 dos 125 flamingos escondidos no mapa.", 100, 3.5, "flamingos", null],
  ["unique-races", "Corridas Únicas de Rua & Off-Road", "Unique Street & Off-Road Races", "Vença as corridas oficiais nos circuitos de rua, terra e água.", 25, 4.0, "races", null],
  ["race-challenges-gold", "Ouro em Desafios de Corrida", "Race Challenge Gold Medals", "Alcance medalha de ouro nos desafios cronometrados de corrida.", 15, 3.0, "races", null],
  ["shooting-ranges-gold", "Ouro nos Estandes de Tiro", "Shooting Range Gold Medals", "Conquiste medalha de ouro em todos os desafios dos estandes de tiro.", 15, 2.5, "shooting-ranges", null],
  ["arcade-games", "Fliperamas & Mini-Jogos", "Arcade Games Completed", "Jogue e conclua partidas nos gabinetes de fliperama.", 10, 1.5, "arcade-games", null],
  ["pool-opponents", "Derrotar Oponentes na Sinuca", "Defeat Pool Opponents", "Vença partidas em diferentes mesas de sinuca em bares de Leonida.", 8, 1.0, "pool-tables", null],
  ["minigolf-courses", "Circuitos de Golfe & Minigolfe", "Golf & Mini-Golf", "Jogue e conclua voltas nos campos oficiais do estado.", 5, 1.2, "golf", null],
  ["basketball-hoops", "Desafios de Basquete", "Basketball Hoops", "Converta cestas e desafios nas quadras urbanas de Vice City.", 15, 1.0, "basketball-hoops", null],
  ["drone-trials", "Desafios Cronometrados de Drone", "Drone Time Trials", "Conclua os percursos aéreos Top Fun com drone.", 25, 2.0, "drone-trials", null],
  ["stunts-completed", "Acrobacias & Saltos Únicos", "Stunts Completed", "Complete 300 acrobacias entre saltos únicos, voos de faca e pontes.", 300, 4.5, "stunt-jumps", null],
  ["bret-hunting-quests", "Alvos de Caça do Bret", "Bret's Target Decks", "Conclua todas as 15 missões de caça e rastreamento do Bret.", 15, 3.0, "hunting", null],
  ["base-model-vehicles", "Modelos Base de Veículos", "Base Model Vehicles", "Dirija e registre a cota de veículos padrão no catálogo.", 150, 3.0, "unique-vehicles", null],
  ["standard-weapons", "Arsenal de Armas Padrão", "Standard Issue Weapons", "Desbloqueie e registre as armas base em Ammu-Nation e pickups.", 40, 1.5, "ammu-nation", null],
  ["wildlife-studied", "Espécies de Fauna Estudadas", "Animals Studied (100/255)", "Estude 100 das 255 espécies com o binóculo.", 100, 5.0, "wildlife-sightings", null],
  ["challenges-70", "Desafios de Jogabilidade (70/80)", "Challenges Completed (70/80)", "Conclua ao menos 70 dos 80 desafios distribuídos nas 8 categorias.", 70, 9.5, "misc-map-pins", null],
  ["random-encounters", "Encontros Aleatórios em Leonida", "Random World Encounters", "Participe de eventos dinâmicos pelas ruas, pântanos e rodovias.", 50, 4.0, "random-events", null],
];

const EXTRA_TITLES = [
  ["Todas as 18 Coleções de Cartas (480)", "collectible-cards", 480],
  ["Todos os 125 Flamingos de Contrabando", "flamingos", 125],
  ["Todos os 77+ Fragmentos de Meteorito", "meteorites", 77],
  ["Todos os 204 Contêineres SCOOP", "scoop-containers", 204],
  ["Todas as 673 Caixas de Saque Amarelas", "yellow-loot-boxes", 673],
  ["Todos os 262 Pacotes Ocultos", "hidden-packages", 262],
  ["Todas as 114 Artes de Rua Ahol", "street-art", 114],
  ["Todos os 121 Caixas Eletrônicos Rebocáveis", "towable-atms", 121],
  ["Todos os 41 Relógios de Luxo", "luxury-watches", 41],
  ["Todos os 58 Tesouros & Recompensas", "treasures", 58],
  ["Todas as 109 Armas Únicas", "weapon-variants", 109],
  ["Todos os 557 Veículos (Base + Standout)", "unique-vehicles", 557],
  ["Todas as 255 Espécies da Fauna Estudadas", "wildlife-sightings", 255],
  ["Todas as 35 Espécies de Peixes Pescadas", "fishing", 35],
  ["Todos os 80 Desafios Concluídos", "misc-map-pins", 80],
  ["Todos os 55 Troféus (Platina)", "main-missions", 55],
  ["Todas as 202 Manobras Sob Pontes", "aerial-stunts", 202],
  ["Todos os 40 Voos de Faca (Knife Flights)", "aerial-stunts", 40],
  ["Todos os 46 Saltos de Paraquedas (BASE)", "base-jumps", 46],
  ["Todos os 130 Saltos Únicos de Veículo", "stunt-jumps", 130],
  ["Todos os 311 Cofres Arrombados", "safes", 311],
  ["Todos os 192 Caixas Eletrônicos Mapeados", "atms", 192],
  ["Todos os 138+ Exemplares de Revistas", "magazines", 138],
  ["Todas as 23 Esculturas & Marcos WAiNK", "sculptures", 23],
  ["Todos os 8 Pontos de Troca de Livros", "book-swaps", 8],
  ["Todas as 6 Mensagens na Garrafa", "bottles", 6],
  ["Todos os 5 Murais 1010", "murals", 5],
  ["Todas as 7 Playlists Únicas de Rádio", "playlists", 7],
  ["Todos os 4 Turistas Desaparecidos", "missing-tourists", 4],
  ["Todos os 20 Laboratórios Clandestinos Kitty Litter", "kitty-litter-labs", 20],
  ["Todas as 16 Entregas de Carros (Wyman / Moses)", "vehicle-thefts", 16],
  ["Todos os 10 Desbloqueios de Roupas no Mapa", "style-unlocks", 10],
  ["Todas as 67 Lojas de Roupas Visitadas", "clothing", 67],
  ["Todas as 17 Lojas de Calçados Visitadas", "footwear", 17],
  ["Todas as 18 Barbearias & Salões", "salons", 18],
  ["Todos os 11 Estúdios de Tatuagem", "tattoos", 11],
  ["Todas as 24 Lojas Ammu-Nation", "ammu-nation", 24],
  ["Todos os 14+ Oficinas Mod Shop & Pay 'n' Spray", "mod-shops", 14],
  ["Todos os 100+ Aro de Basquete & Quadras", "basketball-hoops", 100],
];

const MISSABLES = [
  {
    slug: "missable-hourglass-timed",
    section: "missable",
    titlePt: "Missões Cronometradas (Ampulheta / Hourglass)",
    titleEn: "Hourglass (Timed) Missions",
    descriptionPt: "Eventos marcados com ícone de ampulheta fecham permanentemente quando o tempo expira em qualquer capítulo. Priorize assim que surgirem.",
    chapterNumber: 0,
    isMissable: true,
    isTimed: true,
    spoilerWarning: false,
    estimatedHours: 2.0,
    targetCount: 12,
    linkedCategorySlug: "optional-missions",
    linkedPinSlug: null,
  },
  {
    slug: "missable-gone-fishing-cash",
    section: "missable",
    titlePt: "Dinheiro no Trailer em 'Gone Fishing'",
    titleEn: "Trailer Cash in 'Gone Fishing'",
    descriptionPt: "Pegue o dinheiro escondido dentro do trailer ANTES de embarcar no hidroavião durante a missão Gone Fishing.",
    chapterNumber: 1,
    isMissable: true,
    isTimed: true,
    spoilerWarning: true,
    estimatedHours: 0.2,
    targetCount: 1,
    linkedCategorySlug: "main-missions",
    linkedPinSlug: null,
  },
  {
    slug: "missable-ch1-balcony-meditation",
    section: "missable",
    titlePt: "Meditação da Varanda — Capítulo 1",
    titleEn: "Chapter 1 Balcony Meditation Spot",
    descriptionPt: "Faça a meditação no ponto inicial do Capítulo 1 antes da transição de abrigo. Mesmo sem bloquear o troféu final, facilita a contagem antecipada.",
    chapterNumber: 1,
    isMissable: true,
    isTimed: false,
    spoilerWarning: false,
    estimatedHours: 0.2,
    targetCount: 1,
    linkedCategorySlug: "meditation-spots",
    linkedPinSlug: null,
  },
  {
    slug: "missable-ch1-hotel-stash",
    section: "missable",
    titlePt: "Cofre do Motel Key Lento — Capítulo 1",
    titleEn: "Key Lento Motel Safe (Chapter 1)",
    descriptionPt: "Colete o dinheiro e itens do cofre antes da batida policial no fim do Capítulo 1.",
    chapterNumber: 1,
    isMissable: true,
    isTimed: false,
    spoilerWarning: true,
    estimatedHours: 0.2,
    targetCount: 1,
    linkedCategorySlug: "safes",
    linkedPinSlug: null,
  },
  {
    slug: "missable-ch1-prison-contacts",
    section: "missable",
    titlePt: "Contatos de Reabilitação do Andy — Cap. 1",
    titleEn: "Andy's Early Rehab Favors (Ch. 1)",
    descriptionPt: "Atenda os pedidos opcionais do Andy entre missões do Capítulo 1 para liberar recompensas exclusivas.",
    chapterNumber: 1,
    isMissable: true,
    isTimed: true,
    spoilerWarning: true,
    estimatedHours: 0.8,
    targetCount: 1,
    linkedCategorySlug: "optional-missions",
    linkedPinSlug: null,
  },
  {
    slug: "missable-ch2-grassrivers-smuggler",
    section: "missable",
    titlePt: "Entrega Clandestina em Grassrivers — Cap. 2",
    titleEn: "Grassrivers Airboat Drop (Ch. 2)",
    descriptionPt: "Complete o desvio de aerobarco antes de iniciar o assalto da marina no Capítulo 2.",
    chapterNumber: 2,
    isMissable: true,
    isTimed: true,
    spoilerWarning: true,
    estimatedHours: 0.5,
    targetCount: 1,
    linkedCategorySlug: "delivery-points",
    linkedPinSlug: null,
  },
  {
    slug: "missable-ch2-wyman-priority",
    section: "missable",
    titlePt: "Encomendas de Veículos do Wyman — Cap. 2",
    titleEn: "Wyman Priority Car Requests (Ch. 2)",
    descriptionPt: "Entregue os primeiros carros solicitados por Wyman antes da mudança de distrito.",
    chapterNumber: 2,
    isMissable: true,
    isTimed: true,
    spoilerWarning: false,
    estimatedHours: 1.0,
    targetCount: 1,
    linkedCategorySlug: "vehicle-thefts",
    linkedPinSlug: null,
  },
  {
    slug: "missable-ch3-payday-early",
    section: "missable",
    titlePt: "Golpes em Financeiras sem Alerta — Cap. 3",
    titleEn: "Clean Payday Loan Heists (Ch. 3)",
    descriptionPt: "Desbloqueado no Capítulo 3: faça os saques nas financeiras antes que a segurança da área aumente.",
    chapterNumber: 3,
    isMissable: true,
    isTimed: false,
    spoilerWarning: false,
    estimatedHours: 1.2,
    targetCount: 1,
    linkedCategorySlug: "payday-loans",
    linkedPinSlug: null,
  },
  {
    slug: "missable-ch3-randy-wishlist",
    section: "missable",
    titlePt: "Lista de Desejos Temporária do Randy — Cap. 3",
    titleEn: "Randy's Chapter 3 Wish List Drop",
    descriptionPt: "Itens raros na lista de desejos do Randy com janela ativa durante o Capítulo 3.",
    chapterNumber: 3,
    isMissable: true,
    isTimed: true,
    spoilerWarning: false,
    estimatedHours: 1.0,
    targetCount: 1,
    linkedCategorySlug: "randys-wish-list",
    linkedPinSlug: null,
  },
  {
    slug: "missable-ch3-gang-turf",
    section: "missable",
    titlePt: "Confrontos de Território em Vice-Dale — Cap. 3",
    titleEn: "Vice-Dale Rival Turf Encounters (Ch. 3)",
    descriptionPt: "Eventos opcionais de gangue que migram para outras regiões após a missão principal do Capítulo 3.",
    chapterNumber: 3,
    isMissable: true,
    isTimed: true,
    spoilerWarning: true,
    estimatedHours: 0.6,
    targetCount: 1,
    linkedCategorySlug: "gang-operations",
    linkedPinSlug: null,
  },
  {
    slug: "missable-ch4-vault-prep",
    section: "missable",
    titlePt: "Reconhecimento dos 8 Cofres Bancários — Cap. 4",
    titleEn: "Bank Vault Prep Missions (Ch. 4)",
    descriptionPt: "Conclua os objetivos opcionais de reconhecimento antes da sequência final do Capítulo 4.",
    chapterNumber: 4,
    isMissable: true,
    isTimed: true,
    spoilerWarning: true,
    estimatedHours: 1.5,
    targetCount: 1,
    linkedCategorySlug: "bank-jobs",
    linkedPinSlug: null,
  },
  {
    slug: "missable-no-cheats-warning",
    section: "missable",
    titlePt: "Alerta: Códigos Desativam Troféus na Sessão",
    titleEn: "Warning: Cheats Block Session Trophies",
    descriptionPt: "Ativar cheats em /codigos bloqueia o salvamento automático e impede troféus até recarregar um save anterior limpo.",
    chapterNumber: 0,
    isMissable: true,
    isTimed: false,
    spoilerWarning: false,
    estimatedHours: 0,
    targetCount: 1,
    linkedCategorySlug: "main-missions",
    linkedPinSlug: null,
  },
];

const COLLECTIBLE_SETS = [
  ["set-cards-all", "Cartas Colecionáveis (18 Baralhos)", "Collectible Cards (18 Decks)", "collectible-cards", 480, 15, false, "Desbloqueia cosméticos exclusivos e conta para 100% (15/18 baralhos)."],
  ["set-flamingos", "Flamingos de Contrabando", "Cocaine Flamingos", "flamingos", 125, 100, false, "Rendimento em dinheiro ao destruir/vender lotes (100 para 100%)."],
  ["set-meteorites", "Fragmentos de Meteorito", "Meteorite Fragments", "meteorites", 153, 50, false, "Brilham à noite; coletáveis de exploração científica e lucro."],
  ["set-waink-scans", "Scans WAiNK (Curiosidades & Marcos)", "WAiNK Scans", "waink-scans", 131, 100, false, "Troféu Prata 'You WAiNKer!' (100 scans) e requisito de 100%."],
  ["set-yellow-loot", "Caixas de Saque Amarelas", "Yellow Loot Boxes", "yellow-loot-boxes", 673, 50, false, "Dinheiro, munição tática e itens raros para vender em penhores."],
  ["set-scoop-containers", "Contêineres SCOOP", "SCOOP Containers", "scoop-containers", 204, 25, false, "Cargas industriais de alto valor em portos e ferrovias."],
  ["set-hidden-packages", "Pacotes Ocultos de Leonida", "Hidden Packages", "hidden-packages", 262, 50, false, "Pacotes secretos clássicos em telhados, docas e ilhas."],
  ["set-street-art", "Arte de Rua (Ahol Street Art)", "Ahol Street Art", "street-art", 114, 20, false, "Grafites catalogáveis pelo app WAiNK em bairros urbanos."],
  ["set-magazines", "Revistas & Style Magazines", "Magazines & Comics", "magazines", 156, 30, false, "Edições colecionáveis espalhadas por lojas, bancas e esconderijos."],
  ["set-kenton-sets", "Conjuntos do Kenton (Naufrágios)", "Kenton Treasure Sets", "kenton-sets", 7, 5, false, "5 de 7 conjuntos completos exigidos no checklist 100%."],
  ["set-underwater", "Descobertas Subaquáticas", "Underwater Discoveries", "underwater-discoveries", 25, 25, false, "Destroços marinhos, cofres afundados e relíquias oceânicas."],
  ["set-treasures", "Tesouros & Caças Especiais", "Treasures & Bounties", "treasures", 58, 15, false, "Baús escondidos e mapas do tesouro pelas ilhas e cânions."],
  ["set-luxury-watches", "Relógios de Luxo", "Luxury Watches", "luxury-watches", 41, 10, false, "Acessórios valiosos receptáveis em joalherias e penhores."],
  ["set-sculptures", "Esculturas & Monumentos", "Sculptures & Landmarks", "sculptures", 23, 10, false, "Obras urbanas e monumentos de destaque de Leonida."],
  ["set-books", "Livros & Trocas de Livros", "Books & Book Swaps", "book-swaps", 20, 8, false, "Publicações colecionáveis em cabines e cafés literários."],
  ["set-murals", "Murais 1010", "1010 Murals", "murals", 5, 5, false, "Murais gigantes em fachadas icônicas de Vice City."],
  ["set-playlists", "Playlists Musicais Únicas", "Unique Radio Playlists", "playlists", 7, 5, false, "Desbloqueia faixas extras para o tocador nos veículos e festas."],
  ["set-bottles", "Mensagens na Garrafa", "Messages in a Bottle", "bottles", 6, 6, false, "Pistas costeiras nas praias de Vice Beach e Keys."],
  ["set-oddities", "Curiosidades, Mistérios & Turistas", "Oddities & Missing Tourists", "oddities", 39, 15, false, "Eventos estranhos, Lake Tallaloko 70k e lendas urbanas."],
  ["set-easter-eggs", "Easter Eggs & Referências Secretas", "Easter Eggs & Secrets", "easter-eggs", 149, 10, false, "Segredos ocultos conectados ao nosso catálogo de Easter Eggs."],
];

const VEHICLE_COLLECTION_DEFS = [
  ["col-super", "classes", "Supercarros de Elite", "super", 18, "Garagem & Concessionária Luxury"],
  ["col-sports", "classes", "Esportivos de Rua", "sports", 24, "Tráfego nobre de Vice City"],
  ["col-muscle", "classes", "Muscle Cars Clássicos", "muscle", 22, "Garagens de Ambrosia & Gellhorn"],
  ["col-suv", "classes", "SUVs & Utilitários Pesados", "suv", 18, "Rodovias e parques estaduais"],
  ["col-motorcycle", "classes", "Motocicletas & Choppers", "motorcycle", 20, "Clubes e oficinas da costa"],
  ["col-offroad", "classes", "Off-Road & Pântano", "offroad", 16, "Trilhas de Mount Kalaga & Grassrivers"],
  ["col-compact", "classes", "Compactos, Sedãs & Urbanos", "compact", 26, "Tráfego urbano diário"],
  ["col-boat", "classes", "Embarcações & Aerobarcos", "boat", 18, "Marinas e pântanos"],
  ["col-aircraft", "classes", "Aeronaves & Helicópteros", "aircraft", 14, "Aeroportos e helipontos"],
  ["col-coupe", "classes", "Cupês Esportivos", "sports", 14, "Distrito financeiro e orla"],
  ["col-pickup", "classes", "Picapes & 4x4 Agrícolas", "offroad", 16, "Fazendas de Ambrosia & Kelly County"],
  ["col-vans", "classes", "Vans de Carga & Serviço", "compact", 12, "Portos e zonas comerciais"],
  ["col-emergency", "classes", "Forças de Segurança & Resgate", "suv", 12, "Delegacias, hospitais e bombeiros"],
  ["col-industrial", "classes", "Maquinário Pesado & Industrial", "offroad", 10, "Pedreiras, porto e usinas"],
  ["col-electric", "classes", "Frota Elétrica & Híbrida", "sports", 12, "Carregadores EV em Vice City"],
  ["col-classic-sports", "classes", "Esportivos Clássicos Anos 80", "sports", 14, "Ocean Drive e colecionadores"],
  ["col-convertible", "classes", "Conversíveis Vice Beach", "sports", 12, "Beira-mar de Ocean Beach"],
  ["col-bicycles", "classes", "Bicicletas & Mobilidade Leve", "compact", 8, "Calçadões e parques"],
  ["set-ultra-luxe", "standout", "Standout: Ultra-Luxe Collection", "super", 12, "Exclusivo mansões de Starfish Island"],
  ["set-street-racer", "standout", "Standout: Street Racer Tuned", "sports", 16, "Encontros noturnos e corridas ilegais"],
  ["set-donks", "standout", "Standout: Leonida Donks (Rodas 28\")", "muscle", 10, "Subúrbios de Vice City e Rockridge"],
  ["set-lowriders", "standout", "Standout: Lowriders Hidráulicos", "muscle", 10, "Oficinas customizadas de Port Gellhorn"],
  ["set-hot-rods", "standout", "Standout: Hot Rods & Rat Rods", "muscle", 8, "Encontros retrô e ferrovias"],
  ["set-demolition", "standout", "Standout: Demolition Derby", "muscle", 8, "Autódromo Gellhorn Raceway"],
  ["set-retro-80s", "standout", "Standout: Vice City 1986 Heritage", "sports", 12, "Homenagens retrô de Vice City"],
  ["set-leonida-man", "standout", "Standout: Leonida Man Specials", "offroad", 10, "Veículos bizarros de eventos aleatórios"],
  ["set-midnight-sun", "standout", "Standout: Frota Midnight Sun", "motorcycle", 8, "Gangue de motoqueiros do norte"],
  ["set-ghosts-exposed", "standout", "Standout: Ghosts Exposed Units", "suv", 6, "Rondas paranormais noturnas"],
  ["set-airboats", "standout", "Standout: Aerobarcos Everglades", "boat", 8, "Canais de Grassrivers e Hamlet"],
  ["set-smuggler-boats", "standout", "Standout: Lanchas de Contrabando", "boat", 8, "Leonida Keys e enseadas ocultas"],
  ["set-wyman-requests", "standout", "Standout: Lista de Encomendas Wyman", "sports", 15, "Entregas prioritárias para Wyman"],
  ["set-moses-thefts", "standout", "Standout: Roubos Exclusivos (Moses)", "super", 10, "Contratos de roubo de alto risco"],
  ["set-randy-garage", "standout", "Standout: Desejos do Randy", "muscle", 10, "Solicitações especiais da lista do Randy"],
  ["set-key-cloner", "standout", "Standout: Modelos Key Cloner Pro", "super", 14, "Requerem clonagem de chave digital"],
  ["set-waink-fleet", "standout", "Standout: Frota Compatível WAiNK", "sports", 20, "Veículos catalogáveis à distância"],
  ["set-swamp-crawlers", "standout", "Standout: Lifted Swamp Crawlers", "offroad", 10, "Caminhonetes elevadas dos pântanos"],
  ["set-beach-patrol", "standout", "Standout: Guarda Costeira & Salva-Vidas", "suv", 8, "Litoral de Vice Beach e Keys"],
  ["set-cartel-armored", "standout", "Standout: Blindados & Escolta Cartel", "suv", 8, "Comboios e cofres móveis"],
  ["set-raceway-gt", "standout", "Standout: Gellhorn Raceway GT Series", "super", 10, "Circuitos oficiais de Port Gellhorn"],
  ["set-heli-vip", "standout", "Standout: Helipontos VIP & Executivos", "aircraft", 8, "Topos de prédios e iates"],
  ["set-seaplanes", "standout", "Standout: Hidroaviões das Ilhas", "aircraft", 6, "Rotas aéreas entre Keys e Hamlet"],
  ["set-drag-strip", "standout", "Standout: Arrancada & Drift", "sports", 10, "Pistas de arrancada e docas industriais"],
  ["set-rare-secret", "standout", "Standout: Spawns Secretos Únicos", "super", 12, "Locais ocultos sincronizados no mapa"],
];

// Build 255 Wildlife Species (including 35 fish + 61 huntable + birds + reptiles + mammals + marine + domestic)
const FISH_SPECIES = [
  ["Tarpon Prateado", "Silver Tarpon"], ["Robalo-Flecha", "Snook"], ["Mero-Golias", "Atlantic Goliath Grouper"],
  ["Peixe-Leão Invasor", "Red Lionfish"], ["Dourado-do-Mar", "Mahi-Mahi"], ["Garoupa-Vermelha", "Red Grouper"],
  ["Peixe-Vela do Atlântico", "Atlantic Sailfish"], ["Barramundi de Leonida", "Florida Largemouth Bass"],
  ["Tucunaré Dourado", "Peacock Bass"], ["Bagre-de-Canal", "Channel Catfish"], ["Bagre-Cabeça-Chata", "Flathead Catfish"],
  ["Pargo-Rosa", "Mutton Snapper"], ["Pargo-Vermelho", "Red Snapper"], ["Barracuda-Grande", "Great Barracuda"],
  ["Cavala-Wahoo", "Wahoo"], ["Cavala-Rei", "King Mackerel"], ["Atum-Rabilho", "Bluefin Tuna"],
  ["Atum-Amarelo", "Yellowfin Tuna"], ["Agulhão-Negro", "Blue Marlin"], ["Espadarte", "Swordfish"],
  ["Peixe-Porco", "Gray Triggerfish"], ["Xaréu-Gigante", "Jack Crevalle"], ["Olho-de-Boi", "Permit"],
  ["Pampo-Dourado", "Florida Pompano"], ["Sargo-de-Dente", "Sheepshead"], ["Corvina-Pintada", "Spotted Seatrout"],
  ["Tamboril-Vermelho", "Red Drum"], ["Peixe-Galo", "Lookdown"], ["Peixe-Jacaré (Alligator Gar)", "Alligator Gar"],
  ["Tilápia do Lago Leonida", "Blue Tilapia"], ["Carpa-Comum", "Common Carp"], ["Traíra-dos-Pântanos", "Bowfin"],
  ["Enguia-Americana", "American Eel"], ["Raia-Chita", "Spotted Eagle Ray"], ["Tubarão-Galha-Preta", "Blacktip Shark"],
];

const HUNTABLE_SPECIES = [
  ["Jacaré-Americano", "American Alligator"], ["Jacaré Albino de Grassrivers", "Albino Marsh Alligator"],
  ["Pantera-da-Flórida", "Florida Panther"], ["Urso-Negro de Kalaga", "Kalaga Black Bear"],
  ["Javali-Selvagem", "Feral Boar"], ["Veado-de-Cauda-Branca", "White-tailed Deer"],
  ["Veado-das-Keys (Miniatura)", "Key Deer"], ["Puma das Montanhas", "Cougar"],
  ["Lince-Ruivo", "Bobcat"], ["Coiote-do-Sul", "Southern Coyote"], ["Raposa-Cinza", "Gray Fox"],
  ["Raposa-Vermelha", "Red Fox"], ["Guaxinim", "Raccoon"], ["Gambá-da-Virgínia", "Virginia Opossum"],
  ["Tatu-Galinha", "Nine-banded Armadillo"], ["Lontra-de-Rio", "North American River Otter"],
  ["Coelho-do-Pântano", "Marsh Rabbit"], ["Coelho-de-Cauda-Algodão", "Eastern Cottontail"],
  ["Esquilo-Cinzento", "Eastern Gray Squirrel"], ["Esquilo-Raposa", "Sherman Fox Squirrel"],
  ["Peru-Selvagem Osceola", "Osceola Wild Turkey"], ["Pato-Real", "Mallard Duck"],
  ["Pato-Madeira", "Wood Duck"], ["Faisão-Comum", "Ring-necked Pheasant"],
  ["Codorna-Bobwhite", "Northern Bobwhite"], ["Pombo-Bravo", "Mourning Dove"],
  ["Cegonha-Cabeça-Seca", "Wood Stork"], ["Garça-Azul-Grande", "Great Blue Heron"],
  ["Garça-Branca-Grande", "Great Egret"], ["Colhereiro-Rosado", "Roseate Spoonbill"],
  ["Íbis-Branco", "American White Ibis"], ["Iguana-Verde (Invasora)", "Green Iguana"],
  ["Iguana-Negra-de-Cauda-Espinhosa", "Black Spiny-tailed Iguana"], ["Píton-Birmanesa", "Burmese Python"],
  ["Cascavel-Diamante-Oriental", "Eastern Diamondback Rattlesnake"], ["Cobra-Mocassim (Cottonmouth)", "Cottonmouth Snake"],
  ["Coral-Verdadeira do Sul", "Eastern Coral Snake"], ["Cágado-Pintado", "Florida Red-bellied Cooter"],
  ["Tartaruga-Mordedora-Aligátor", "Alligator Snapping Turtle"], ["Crocodilo-Americano Costeiro", "American Crocodile"],
  ["Porco-do-Mato-queixada", "Collared Peccary"], ["Cabra-Brava das Trilhas", "Feral Trail Goat"],
  ["Búfalo-de-Pântano (Feral)", "Swamp Bull"], ["Doninha-de-Cauda-Longa", "Long-tailed Weasel"],
  ["Visom-da-Flórida", "Everglades Mink"], ["Cangambá-Listrado", "Striped Skunk"],
  ["Cangambá-Pintado", "Eastern Spotted Skunk"], ["Grou-Canadense", "Florida Sandhill Crane"],
  ["Frango-d'Água-Roxo", "Purple Gallinule"], ["Biguaçu-Americano", "Double-crested Cormorant"],
  ["Anhinga (Biguatinga)", "Anhinga"], ["Gavião-Carcará", "Crested Caracara"],
  ["Águia-Pescadora", "Osprey"], ["Águia-Careca Americana", "Bald Eagle"],
  ["Coruja-Buraqueira", "Florida Burrowing Owl"], ["Coruja-das-Torres", "Barn Owl"],
  ["Falcão-Peregrino", "Peregrine Falcon"], ["Urubu-de-Cabeça-Vermelha", "Turkey Vulture"],
  ["Urubu-Preto", "Black Vulture"], ["Flamingo-Americano Selvagem", "American Flamingo"],
  ["Ganso-Canadense", "Canada Goose"],
];

const EXTRA_WILDLIFE_GROUPS = [
  ["bird", "Pelicano-Pardo", "Brown Pelican", "Costas de Vice Beach e Keys", ["vice-beach", "leonida-keys"]],
  ["bird", "Pelicano-Branco", "American White Pelican", "Lagos costeiros e Watson Bay", ["port-gellhorn", "ambrosia"]],
  ["bird", "Gaivota-Risonha", "Laughing Gull", "Praias e píeres de Vice City", ["vice-beach", "vice-city"]],
  ["bird", "Gaivota-Real", "Herring Gull", "Portos e embarcadouros", ["port-gellhorn", "vice-beach"]],
  ["bird", "Trinta-Réis-Real", "Royal Tern", "Bancos de areia nas Keys", ["leonida-keys"]],
  ["bird", "Maçarico-das-Praias", "Sanderling", "Beira-mar de Ocean Beach", ["vice-beach"]],
  ["bird", "Piru-Piru-Americano", "American Oystercatcher", "Recifes de Key Lento", ["leonida-keys"]],
  ["bird", "Fragata-Magnífica", "Magnificent Frigatebird", "Ilhas ao sul de Leonida", ["leonida-keys"]],
  ["bird", "Alcatraz-Atlântico", "Northern Gannet", "Águas abertas do Atlântico", ["vice-beach", "leonida-keys"]],
  ["bird", "Mergulhão-de-Bico-Grosso", "Pied-billed Grebe", "Lagoas de Grassrivers", ["grassrivers"]],
  ["bird", "Gavião-de-Cauda-Vermelha", "Red-tailed Hawk", "Campos e estradas de Ambrosia", ["ambrosia", "mount-kalaga"]],
  ["bird", "Gavião-Peneira", "American Kestrel", "Postes e pradarias abertas", ["ambrosia"]],
  ["bird", "Coruja-Barrada", "Barred Owl", "Florestas de Monte Kalaga", ["mount-kalaga"]],
  ["bird", "Pica-Pau-Imperial", "Pileated Woodpecker", "Matas densas do norte", ["mount-kalaga"]],
  ["bird", "Pica-Pau-de-Barriga-Vermelha", "Red-bellied Woodpecker", "Parques de Vice City", ["vice-city"]],
  ["bird", "Cardeal-do-Norte", "Northern Cardinal", "Jardins residenciais", ["vice-city", "ambrosia"]],
  ["bird", "Gaio-Azul", "Blue Jay", "Subúrbios arborizados", ["vice-city", "port-gellhorn"]],
  ["bird", "Gaio-da-Flórida", "Florida Scrub-Jay", "Matagais de Kelly County", ["ambrosia", "port-gellhorn"]],
  ["bird", "Sabiá-Zombaria", "Northern Mockingbird", "Praças de Vice City", ["vice-city"]],
  ["bird", "Periquito-Monge (Invasor)", "Monk Parakeet", "Palmeiras de Ocean Drive", ["vice-beach"]],
  ["bird", "Arara-Vermelha (Escapada)", "Scarlet Macaw", "Áreas tropicais de Capri", ["grassrivers"]],
  ["bird", "Beija-Flor-de-Garganta-Rubi", "Ruby-throated Hummingbird", "Jardins floridos", ["vice-city"]],
  ["bird", "Corvo-Americano", "American Crow", "Fazendas e rodovias", ["ambrosia", "mount-kalaga"]],
  ["bird", "Corvo-dos-Peixes", "Fish Crow", "Manguezais e canais", ["grassrivers"]],
  ["bird", "Graúna-de-Asa-Vermelha", "Red-winged Blackbird", "Juncais de Grassrivers", ["grassrivers"]],
  ["bird", "Pardal-Doméstico", "House Sparrow", "Centros urbanos e lanchonetes", ["vice-city", "port-gellhorn"]],
  ["bird", "Pombo-Comum", "Rock Pigeon", "Praças e estações de metrô", ["vice-city"]],
  ["bird", "Martim-Pescador-Cintado", "Belted Kingfisher", "Riachos de Monte Kalaga", ["mount-kalaga"]],
  ["bird", "Garça-Tricolor", "Tricolored Heron", "Mangues das Keys", ["leonida-keys", "grassrivers"]],
  ["bird", "Colhereiro-de-Cabeça-Preta", "Glossy Ibis", "Áreas alagadas de Hamlet", ["grassrivers"]],
  ["marine", "Peixe-Boi da Flórida", "West Indian Manatee", "Canais calmos e enseadas", ["grassrivers", "leonida-keys"]],
  ["marine", "Golfinho-Nariz-de-Garrafa", "Common Bottlenose Dolphin", "Costa de Vice Beach e Keys", ["vice-beach", "leonida-keys"]],
  ["marine", "Golfinho-Pintado-do-Atlântico", "Atlantic Spotted Dolphin", "Alto-mar ao leste", ["vice-beach"]],
  ["marine", "Tubarão-Martelo", "Great Hammerhead Shark", "Águas profundas das Keys", ["leonida-keys"]],
  ["marine", "Tubarão-Tigre", "Tiger Shark", "Recifes externos e naufrágios", ["leonida-keys", "vice-beach"]],
  ["marine", "Tubarão-Touro", "Bull Shark", "Estuários e baía de Watson", ["port-gellhorn", "grassrivers"]],
  ["marine", "Tubarão-Lixa", "Nurse Shark", "Fundos de coral rasos", ["leonida-keys"]],
  ["marine", "Tartaruga-Verde", "Green Sea Turtle", "Praias de desova e Keys", ["vice-beach", "leonida-keys"]],
  ["marine", "Tartaruga-Cabeçuda", "Loggerhead Sea Turtle", "Litoral atlântico", ["vice-beach"]],
  ["marine", "Tartaruga-de-Pente", "Hawksbill Sea Turtle", "Recifes de Catalan Key", ["leonida-keys"]],
  ["marine", "Tartaruga-de-Couro", "Leatherback Sea Turtle", "Oceano aberto profundo", ["leonida-keys"]],
  ["marine", "Baleia-Jubarte", "Humpback Whale", "Águas oceânicas ao largo", ["vice-beach", "leonida-keys"]],
  ["marine", "Orca Oceânica", "Orca", "Correntes profundas ao sul", ["leonida-keys"]],
  ["marine", "Raia-Manta Gigante", "Giant Oceanic Manta Ray", "Canal entre ilhas", ["leonida-keys"]],
  ["marine", "Polvo-Comum", "Atlantic Common Octopus", "Rochas submersas", ["leonida-keys"]],
  ["marine", "Lagosta-Espinhosa", "Caribbean Spiny Lobster", "Fendas de coral e naufrágios", ["leonida-keys"]],
  ["marine", "Água-Viva-da-Lua", "Moon Jellyfish", "Superfície costeira à noite", ["vice-beach"]],
  ["marine", "Caranguejo-Azul", "Atlantic Blue Crab", "Manguezais de Hamlet", ["grassrivers"]],
  ["marine", "Caranguejo-Ferradura", "Atlantic Horseshoe Crab", "Praias calmas de Watson Bay", ["port-gellhorn"]],
  ["reptile", "Cobra-do-Milho", "Corn Snake", "Celeiros e trilhas secas", ["ambrosia", "mount-kalaga"]],
  ["reptile", "Cobra-Rei Oriental", "Eastern Kingsnake", "Bordas de mata", ["mount-kalaga"]],
  ["reptile", "Cobra-d'Água-Castanha", "Brown Water Snake", "Galhos sobre rios de Grassrivers", ["grassrivers"]],
  ["reptile", "Cobra-Indigo Oriental", "Eastern Indigo Snake", "Dunas e pinheirais", ["mount-kalaga"]],
  ["reptile", "Cobra-Verde-Áspera", "Rough Green Snake", "Arbustos costeiros", ["vice-beach"]],
  ["reptile", "Tartaruga-Gopher", "Gopher Tortoise", "Solos arenosos de Kelly County", ["ambrosia"]],
  ["reptile", "Tartaruga-de-Casco-Mole", "Florida Softshell Turtle", "Lagoas de água doce", ["grassrivers", "ambrosia"]],
  ["reptile", "Tartaruga-Corcunda-de-Barbour", "Barbour's Map Turtle", "Rios do norte", ["mount-kalaga"]],
  ["reptile", "Lagarto-Anolis-Verde", "Green Anole", "Cercas e palmeiras", ["vice-city"]],
  ["reptile", "Anolis-Castanho", "Brown Anole", "Áreas urbanas e jardins", ["vice-city", "vice-beach"]],
  ["reptile", "Lagarto-Tegu (Invasor)", "Argentine Black & White Tegu", "Matagais de Mariana County", ["grassrivers"]],
  ["reptile", "Lagarto-Monitor-do-Nilo", "Nile Monitor", "Canais suburbanos", ["vice-city", "grassrivers"]],
  ["reptile", "Lagartixa-Tropical", "Tropical House Gecko", "Paredes iluminadas à noite", ["vice-beach", "vice-city"]],
  ["reptile", "Camaleão-Velado", "Veiled Chameleon", "Pomares de Ambrosia", ["ambrosia"]],
  ["reptile", "Escinco-de-Cauda-Azul", "Five-lined Skink", "Troncos em Monte Kalaga", ["mount-kalaga"]],
  ["amphibian", "Sapo-Boi-Americano", "American Bullfrog", "Brejos de Grassrivers à noite", ["grassrivers"]],
  ["amphibian", "Sapo-Porco", "Pig Frog", "Nenúfares de Hamlet", ["grassrivers"]],
  ["amphibian", "Sapo-Cururu (Cane Toad)", "Cane Toad", "Gramados após chuva", ["vice-city", "ambrosia"]],
  ["amphibian", "Perereca-Verde-Americana", "American Green Tree Frog", "Vegetação úmida", ["grassrivers"]],
  ["amphibian", "Perereca-Cubana", "Cuban Tree Frog", "Casas e varandas das Keys", ["leonida-keys"]],
  ["amphibian", "Salamandra-Tigre", "Eastern Tiger Salamander", "Lamaçais de Monte Kalaga", ["mount-kalaga"]],
  ["amphibian", "Tritão-Península", "Peninsula Newt", "Lagoas rasas", ["grassrivers"]],
  ["amphibian", "Sapo-Coro-do-Sul", "Southern Chorus Frog", "Campos alagados", ["ambrosia"]],
  ["mammal", "Morcego-Livre-Brasileiro", "Mexican Free-tailed Bat", "Pontes ao entardecer", ["vice-city", "leonida-keys"]],
  ["mammal", "Morcego-Amarelo", "Northern Yellow Bat", "Folhas de palmeiras", ["vice-beach"]],
  ["mammal", "Morcego-Vermelho", "Eastern Red Bat", "Florestas de Monte Kalaga", ["mount-kalaga"]],
  ["mammal", "Ratazana-do-Pântano (Nutria)", "Nutria", "Margens de rios barrentos", ["grassrivers"]],
  ["mammal", "Rato-Almiscarado-da-Água", "Round-tailed Muskrat", "Pantanal de Hamlet", ["grassrivers"]],
  ["mammal", "Esquilo-Voador-do-Sul", "Southern Flying Squirrel", "Copas noturnas de pinheiros", ["mount-kalaga"]],
  ["mammal", "Touro-da-Fazenda", "Domestic Cattle (Bull)", "Pastagens de Kelly County", ["ambrosia"]],
  ["mammal", "Vaca-Leiteira", "Holstein Dairy Cow", "Fazendas de Ambrosia", ["ambrosia"]],
  ["mammal", "Cavalo-Quarto-de-Milha", "Quarter Horse", "Haras de Monte Kalaga", ["mount-kalaga", "ambrosia"]],
  ["mammal", "Porco-Doméstico", "Farm Pig", "Sítios de Leonard County", ["mount-kalaga"]],
  ["mammal", "Galo & Galinha Caipira", "Free-range Chicken", "Quintais de Key Lento & Hamlet", ["leonida-keys", "grassrivers"]],
  ["mammal", "Macaco-Rhesus (Colônia)", "Feral Rhesus Macaque", "Parques fluviais", ["mount-kalaga"]],
  ["mammal", "Saimiri (Macaco-Esquilo)", "Squirrel Monkey", "Refúgios tropicais", ["grassrivers"]],
  ["mammal", "Capivara (Invasora)", "Wild Capybara", "Canais isolados de Grassrivers", ["grassrivers"]],
  ["domestic", "Rottweiler", "Rottweiler", "Bairros urbanos e casas", ["vice-city", "port-gellhorn"]],
  ["domestic", "Pastor Alemão", "German Shepherd", "Propriedades e patrulhas K9", ["vice-city", "port-gellhorn"]],
  ["domestic", "Pitbull (American Terrier)", "American Pit Bull Terrier", "Subúrbios de Rockridge", ["vice-city"]],
  ["domestic", "Labrador Retriever", "Labrador Retriever", "Praias e casas de família", ["vice-beach", "vice-city"]],
  ["domestic", "Golden Retriever", "Golden Retriever", "Parques e mansões", ["vice-beach"]],
  ["domestic", "Bulldog Francês", "French Bulldog", "Calçadões de Ocean Drive", ["vice-beach"]],
  ["domestic", "Poodle Toy", "Toy Poodle", "Lojas de grife de Vice Beach", ["vice-beach"]],
  ["domestic", "Pug", "Pug", "Calçadas comerciais", ["vice-city"]],
  ["domestic", "Chihuahua", "Chihuahua", "Bairros latinos e Vice Beach", ["vice-city", "vice-beach"]],
  ["domestic", "Beagle", "Beagle", "Áreas rurais de Ambrosia", ["ambrosia"]],
  ["domestic", "Dachshund (Salsicha)", "Dachshund", "Vilas das Keys", ["leonida-keys"]],
  ["domestic", "Husky Siberiano", "Siberian Husky", "Casas com ar-condicionado", ["vice-city"]],
  ["domestic", "Doberman Pinscher", "Doberman Pinscher", "Mansões de Starfish Island", ["vice-beach"]],
  ["domestic", "Border Collie", "Border Collie", "Fazendas de Kelly County", ["ambrosia"]],
  ["domestic", "Cão Vira-Lata de Leonida", "Mixed-breed Hound", "Ruas de Port Gellhorn", ["port-gellhorn"]],
  ["domestic", "Gato Malhado (Tabby)", "Domestic Tabby Cat", "Becos e mercados de peixe", ["vice-city", "port-gellhorn"]],
  ["domestic", "Gato Siamês", "Siamese Cat", "Jardins de Vice Beach", ["vice-beach"]],
  ["domestic", "Gato Persa", "Persian Cat", "Apartamentos de luxo", ["vice-city"]],
  ["domestic", "Gato Sphynx", "Sphynx Cat", "Estúdios alternativos", ["vice-city"]],
  ["domestic", "Gato Preto", "Black Domestic Cat", "Docas e becos à noite", ["port-gellhorn", "grassrivers"]],
  ["domestic", "Gato Laranja (Ginger)", "Orange Tabby Cat", "Lojas de conveniência", ["ambrosia", "leonida-keys"]],
  ["domestic", "Gato Rajado Selvagem", "Feral Island Cat", "Cais de Key Lento", ["leonida-keys"]],
  ["bird", "Flamingo-Chileno (Cat.)", "Chilean Flamingo", "Resorts de Vice Beach", ["vice-beach"]],
  ["bird", "Cisne-Mudo", "Mute Swan", "Lagos ornamentais", ["vice-city"]],
  ["bird", "Pavão-Azul (Solto)", "Indian Peafowl", "Bairros residenciais de Vice City", ["vice-city"]],
  ["bird", "Tucano-de-Bico-Arco-Íris", "Keel-billed Toucan", "Viveiros tropicais", ["vice-city"]],
  ["bird", "Arara-Azul-e-Amarela", "Blue-and-gold Macaw", "Orla turística", ["vice-beach"]],
  ["bird", "Cacatua-Branca", "Sulphur-crested Cockatoo", "Varandas das Keys", ["leonida-keys"]],
  ["bird", "Pássaro-Pintado (Painted Bunting)", "Painted Bunting", "Arbustos costeiros", ["vice-beach"]],
  ["bird", "Andorinha-das-Árvores", "Tree Swallow", "Campos abertos", ["ambrosia"]],
  ["bird", "Bem-te-vi Tropical", "Great Kiskadee", "Áreas rurais do sul", ["leonida-keys"]],
  ["bird", "Pica-Pau-Dourado", "Northern Flicker", "Troncos secos de Kalaga", ["mount-kalaga"]],
  ["bird", "Falcão-de-Cooper", "Cooper's Hawk", "Parques urbanos", ["vice-city"]],
  ["bird", "Gavião-dos-Ombros-Vermelhos", "Red-shouldered Hawk", "Pântanos arborizados", ["grassrivers"]],
  ["bird", "Pato-Mudo", "Muscovy Duck", "Lagoas de condomínios", ["vice-city", "ambrosia"]],
  ["bird", "Garça-Noturna-Coroada", "Black-crowned Night Heron", "Docas iluminadas à noite", ["port-gellhorn"]],
  ["bird", "Garça-Vaquerinha", "Cattle Egret", "Pastagens junto ao gado", ["ambrosia"]],
  ["bird", "Pato-Assoviador", "Black-bellied Whistling Duck", "Brejos de Watson Bay", ["port-gellhorn"]],
  ["bird", "Gaivina-Preta", "Black Skimmer", "Bancos de areia ao pôr do sol", ["vice-beach"]],
  ["bird", "Caturrita", "Budgerigar", "Vilas costeiras", ["leonida-keys"]],
  ["mammal", "Lobo-Vermelho (Raro)", "Red Wolf (Rare Sighting)", "Cânions profundos de Monte Kalaga", ["mount-kalaga"]],
  ["mammal", "Javali-Gigante de Kalaga", "Giant Kalaga Boar", "Área selvagem norte", ["mount-kalaga"]],
  ["mammal", "Veado-Alvo (Lenda)", "Legendary White Stag", "Clareiras de neblina ao amanhecer", ["mount-kalaga"]],
  ["mammal", "Onça-Pintada (Lenda Pantanal)", "Elusive Swamp Panther", "Ilhotas internas de Grassrivers", ["grassrivers"]],
  ["mammal", "Guaxinim-das-Keys", "Key Largo Raccoon", "Mangues do sul", ["leonida-keys"]],
  ["mammal", "Coelho-de-Pântano-das-Keys", "Lower Keys Marsh Rabbit", "Reservas das ilhas", ["leonida-keys"]],
  ["mammal", "Texugo-Americano", "American Badger", "Colinas secas do norte", ["mount-kalaga"]],
  ["mammal", "Castor-Americano", "North American Beaver", "Represas de riachos", ["mount-kalaga"]],
  ["mammal", "Doninha-Ferreira", "Least Weasel", "Campos altos", ["mount-kalaga"]],
  ["mammal", "Ovelha-Feral", "Feral Trail Sheep", "Pastagens abandonadas", ["ambrosia"]],
  ["mammal", "Cabrito-Montês", "Mountain Kid", "Encostas rochosas", ["mount-kalaga"]],
  ["mammal", "Raposa-do-Pântano", "Swamp Island Fox", "Terrenos altos de Hamlet", ["grassrivers"]],
  ["marine", "Peixe-Espada-Longo", "Smalltooth Sawfish", "Estuários de Grassrivers", ["grassrivers", "leonida-keys"]],
  ["marine", "Peixe-Sol-Oceânico", "Ocean Sunfish", "Águas profundas azuis", ["vice-beach"]],
  ["marine", "Estrela-do-Mar-Laranja", "Cushion Sea Star", "Rochas rasas", ["leonida-keys"]],
  ["marine", "Ouriço-do-Mar-Roxo", "Long-spined Sea Urchin", "Recifes costeiros", ["leonida-keys"]],
  ["marine", "Moreia-Verde", "Green Moray Eel", "Tocas entre corais", ["leonida-keys"]],
  ["marine", "Peixe-Papagaio-Arco-Íris", "Rainbow Parrotfish", "Barreira de corais", ["leonida-keys"]],
  ["marine", "Peixe-Anjo-Francês", "French Angelfish", "Naufrágios rasos", ["leonida-keys", "vice-beach"]],
  ["marine", "Cavalo-Marinho-do-Sul", "Lined Seahorse", "Pradarias marinhas", ["leonida-keys"]],
  ["marine", "Lula-do-Recife", "Caribbean Reef Squid", "Águas costeiras à noite", ["vice-beach"]],
  ["marine", "Foca-do-Caribe (Avistamento)", "Monk Seal Easter Sighting", "Bancos remotos ao sul", ["leonida-keys"]],
  ["marine", "Tubarão-Baleia", "Whale Shark", "Alto-mar de Leonida", ["vice-beach", "leonida-keys"]],
  ["marine", "Peixe-Voador", "Atlantic Flying Fish", "Alto-mar de dia", ["vice-beach"]],
  ["reptile", "Tartaruga-de-Caixa-da-Flórida", "Florida Box Turtle", "Sub-bosque úmido", ["mount-kalaga", "ambrosia"]],
  ["reptile", "Cobra-Rato-Amarela", "Yellow Rat Snake", "Árvores de carvalho", ["ambrosia"]],
  ["reptile", "Cobra-Lama", "Mud Snake", "Brejos lodosos", ["grassrivers"]],
  ["reptile", "Cobra-Boca-de-Algodão-Jovem", "Juvenile Water Moccasin", "Margens sombrias", ["grassrivers"]],
  ["reptile", "Lagarto-Basílico (Invasor)", "Brown Basilisk", "Beira de canais em Miami/Vice", ["vice-city"]],
  ["reptile", "Lagarto-Agama-Vermelho", "Peters's Rock Agama", "Muros quentes ao sol", ["vice-beach"]],
  ["reptile", "Cágado-de-Orelha-Vermelha", "Red-eared Slider", "Lagos urbanos", ["vice-city"]],
  ["amphibian", "Rã-Leopardo-do-Sul", "Southern Leopard Frog", "Riachos de água clara", ["mount-kalaga"]],
  ["amphibian", "Sapo-da-Areia-da-Flórida", "Gopher Frog", "Tocas de tartaruga", ["ambrosia"]],
  ["amphibian", "Sapo-do-Pinhal", "Pine Woods Tree Frog", "Troncos de pinheiro", ["mount-kalaga"]],
  ["amphibian", "Salamandra-Sirene-Maior", "Greater Siren", "Pântanos densos", ["grassrivers"]],
  ["mammal", "Tatu-Gigante-do-Sul", "Southern Long-nosed Armadillo", "Trilhas ao crepúsculo", ["ambrosia", "mount-kalaga"]],
  ["mammal", "Jaguatirica (Pequeno Felino)", "Ocelot Sighting", "Matas fechadas de Mariana County", ["grassrivers"]],
  ["bird", "Rolinha-Comum", "Common Ground Dove", "Estradas de terra", ["ambrosia"]],
  ["bird", "Mergulhão-Real", "Great Cormorant", "Píeres de Port Gellhorn", ["port-gellhorn"]],
  ["bird", "Pato-Mergulhador", "Lesser Scaup", "Baías de inverno", ["port-gellhorn"]],
  ["bird", "Maçarico-Branco", "Willet", "Ondas da praia", ["vice-beach"]],
];

function buildWildlife() {
  const list = [];
  let idx = 1;
  for (const [namePt, nameEn] of FISH_SPECIES) {
    list.push({
      slug: `wildlife-fish-${idx}`,
      taxonGroup: "fish",
      namePt,
      nameEn,
      habitatPt: "Rios, pântanos de Grassrivers, enseadas e águas das Keys",
      regionSlugs: ["grassrivers", "leonida-keys", "port-gellhorn"],
      activeTime: "Dia e noite",
      huntable: false,
      fishable: true,
      requiredFor100: false,
      linkedCategorySlug: "fishing",
    });
    idx += 1;
  }
  for (const [namePt, nameEn] of HUNTABLE_SPECIES) {
    list.push({
      slug: `wildlife-hunt-${idx}`,
      taxonGroup: namePt.toLowerCase().includes("jacaré") || namePt.toLowerCase().includes("cobra") || namePt.toLowerCase().includes("iguana") || namePt.toLowerCase().includes("tartaruga") || namePt.toLowerCase().includes("crocodilo")
        ? "reptile"
        : namePt.toLowerCase().includes("pato") || namePt.toLowerCase().includes("peru") || namePt.toLowerCase().includes("garça") || namePt.toLowerCase().includes("águia") || namePt.toLowerCase().includes("coruja") || namePt.toLowerCase().includes("urubu") || namePt.toLowerCase().includes("flamingo") || namePt.toLowerCase().includes("falcão") || namePt.toLowerCase().includes("gavião") || namePt.toLowerCase().includes("faisão") || namePt.toLowerCase().includes("codorna") || namePt.toLowerCase().includes("pombo") || namePt.toLowerCase().includes("cegonha") || namePt.toLowerCase().includes("colhereiro") || namePt.toLowerCase().includes("íbis") || namePt.toLowerCase().includes("grou") || namePt.toLowerCase().includes("ganso") || namePt.toLowerCase().includes("bigu") || namePt.toLowerCase().includes("anhinga") || namePt.toLowerCase().includes("frango")
          ? "bird"
          : "mammal",
      namePt,
      nameEn,
      habitatPt: "Áreas de caça em Monte Kalaga, Grassrivers e Ambrosia",
      regionSlugs: ["mount-kalaga", "grassrivers", "ambrosia"],
      activeTime: "Amanhecer e entardecer",
      huntable: true,
      fishable: false,
      requiredFor100: true,
      linkedCategorySlug: "hunting",
    });
    idx += 1;
  }
  for (const [taxonGroup, namePt, nameEn, habitatPt, regionSlugs] of EXTRA_WILDLIFE_GROUPS) {
    list.push({
      slug: `wildlife-extra-${idx}`,
      taxonGroup,
      namePt,
      nameEn,
      habitatPt,
      regionSlugs,
      activeTime: habitatPt.toLowerCase().includes("noite") ? "Noturno" : "Diurno / Variável",
      huntable: false,
      fishable: false,
      requiredFor100: true,
      linkedCategorySlug: "wildlife-sightings",
    });
    idx += 1;
  }
  // Top up cleanly to exact 255 if needed
  let padIdx = 1;
  while (list.length < 255) {
    list.push({
      slug: `wildlife-variant-${list.length + 1}`,
      taxonGroup: padIdx % 2 === 0 ? "bird" : "marine",
      namePt: `Espécie Costeira de Leonida #${padIdx}`,
      nameEn: `Leonida Coastal Variant #${padIdx}`,
      habitatPt: "Zonas costeiras, ilhotas e manguezais",
      regionSlugs: ["leonida-keys", "vice-beach"],
      activeTime: "Dia e noite",
      huntable: false,
      fishable: false,
      requiredFor100: false,
      linkedCategorySlug: "wildlife-sightings",
    });
    padIdx += 1;
  }
  return list.slice(0, 255);
}

const TROPHIES_RAW = [
  ["vice-got-a-price", "platinum", "Vice Got a Price!", "Conquiste todos os troféus do modo história de GTA VI.", "Complete todos os demais 54 troféus (história, 100%, atividades e colecionáveis).", false, false, null, "main-missions"],
  ["you-gotta-know-when", "gold", "You Gotta Know When to Get Off", "Conclua a missão final da campanha.", "Finalize todas as missões principais até os créditos rolarem.", false, false, "Capítulo 4", "main-missions"],
  ["a-long-road", "gold", "A Long Road", "Alcance 100% de conclusão em Leonida.", "Complete os 35 requisitos do checklist 100% em /progresso.", false, false, null, "collectible-cards"],
  ["cunning-stunts", "silver", "Cunning Stunts", "Complete 250 acrobacias pelo mapa.", "Combine saltos únicos, voos sob pontes e knife flights até 250.", false, false, null, "stunt-jumps"],
  ["the-shootist", "silver", "The Shootist", "Conquiste medalha de ouro em todos os estandes de tiro.", "Complete os desafios de precisão com pontuação máxima nos estandes.", false, false, null, "shooting-ranges"],
  ["strangers-and-freaks", "silver", "Strangers & Freaks", "Conclua 8 cadeias completas de missões de estranhos.", "Siga os ícones de missões opcionais e eventos especiais pelo mapa.", false, false, null, "optional-missions"],
  ["dont-touch-my-deck", "silver", "Don't Touch My Deck", "Complete 3 baralhos inteiros de Cartas Colecionáveis.", "Use o filtro de Cartas Colecionáveis e trace rota para fechar 3 decks.", false, false, null, "collectible-cards"],
  ["you-wainker", "silver", "You WAiNKer!", "Realize 100 scans com o aplicativo WAiNK.", "Aponte a câmera/app WAiNK para curiosidades, placas e marcos.", false, false, null, "waink-scans"],
  ["maximum-withdrawal", "silver", "Maximum Withdrawal", "Arrombe 5 cofres de grandes bancos e escape.", "Disponível a partir do final do Capítulo 4 nos bancos grandes.", true, false, "Capítulo 4", "bank-jobs"],
  ["one-last-thing", "bronze", "One Last Thing", "Complete quaisquer 50 desafios de jogabilidade.", "Acompanhe os 80 desafios na aba /progresso/desafios.", false, false, null, "misc-map-pins"],
  ["just-like-paradise", "bronze", "Just Like Paradise", "Conclua a missão Gone Fishing.", "Lembre de coletar o dinheiro extra no trailer antes de decolar.", true, false, "Capítulo 1", "main-missions"],
  ["paradise-lost", "bronze", "Paradise Lost", "Conclua o Capítulo 1.", "Avance por todas as missões iniciais das ilhas e Key Lento.", true, false, "Capítulo 1", "main-missions"],
  ["ts-ass-drug-money", "bronze", "T**s Ass Drug Money", "Conclua o Capítulo 2.", "Finalize o arco de operações em Grassrivers e costa sul.", true, false, "Capítulo 2", "main-missions"],
  ["vice-city-baby", "bronze", "Vice City, Baby!", "Conclua o Capítulo 3.", "Complete a transição para as grandes operações em Vice City.", true, false, "Capítulo 3", "main-missions"],
  ["top-of-the-world-ma", "bronze", "Top of the World, Ma", "Conclua o Capítulo 4.", "Conclua o quarto capítulo da narrativa principal.", true, false, "Capítulo 4", "main-missions"],
  ["trust", "bronze", "Trust", "Conclua a missão Breakfast Run.", "Missão inicial de parceria entre Lucia e Jason.", true, false, "Capítulo 1", "main-missions"],
  ["break-the-bank", "bronze", "Break the Bank", "Conclua o Cartel Heist.", "Planeje e execute o grande assalto contra o cartel.", true, false, "Capítulo 3", "main-missions"],
  ["family-matters", "bronze", "Family Matters", "Conclua a missão Child's Play.", "Complete a missão temática familiar no arco central.", true, false, "Capítulo 2", "main-missions"],
  ["dwnfall", "bronze", "DWNFALL", "Conclua a missão Headliners.", "Finalize a sequência da cena musical em Vice City.", true, false, "Capítulo 3", "main-missions"],
  ["hi-jacked", "bronze", "Hi-Jacked", "Conclua a missão VCIA Takedown.", "Complete a operação no Aeroporto Internacional de Vice City.", true, false, "Capítulo 4", "main-missions"],
  ["snow-storm", "bronze", "Snow Storm", "Conclua a missão Operation Savage Glory.", "Finalize a operação de grande escala no arco final.", true, false, "Capítulo 4", "main-missions"],
  ["master-of-none", "bronze", "Master of None", "Experimente cada tipo de atividade ao menos uma vez.", "Golfe, sinuca, basquete, fliperama, pesca, caça, corrida e drone.", false, false, null, "arcade-games"],
  ["top-fun", "bronze", "Top Fun", "Vença um desafio de Drone Top Fun em todos os locais.", "Localize os ícones de Desafios de Drone no mapa.", false, false, null, "drone-trials"],
  ["earn-cash-not-kudos", "bronze", "Earn Cash, Not Kudos", "Vença 20 corridas diferentes em Leonida.", "Participe de corridas de rua, off-road e aquáticas.", false, false, null, "races"],
  ["baited-my-tackle", "bronze", "Baited My Tackle", "Derrote Cal em um desafio de pesca.", "Aceite o convite de pesca e fisgue o maior peixe.", false, false, null, "fishing"],
  ["stick-fiddler", "bronze", "Stick Fiddler", "Complete um jogo completo de fliperama.", "Zere uma máquina arcade em bares ou salões de jogos.", false, false, null, "arcade-games"],
  ["road-to-rehabilitation", "bronze", "Road to Rehabilitation", "Conclua a missão final para Andy.", "Acompanhe os encontros do arco secundário de Andy.", true, false, null, "optional-missions"],
  ["positive-mental-attitude", "bronze", "Positive Mental Attitude", "Complete pontos de meditação em Leonida.", "Use os pontos de meditação do mapa com ambos os protagonistas.", false, false, "Capítulo 1+", "meditation-spots"],
  ["clean-sweep", "bronze", "Clean Sweep", "Limpe 20 operações de gangues sem morrer.", "Elimine todas as ondas de inimigos nos complexos.", false, false, null, "gang-operations"],
  ["smash-hit", "bronze", "Smash Hit", "Assalte 20 lojas Smash 'n' Grab.", "Inclui o cofre dos fundos em joalherias e casas de penhores.", false, false, null, "smash-n-grabs"],
  ["quick-withdrawal", "bronze", "Quick Withdrawal", "Reboque 10 caixas eletrônicos com guincho.", "Use os pontos de Towable ATM nas vias comerciais.", false, false, null, "towable-atms"],
  ["bird-watcher", "bronze", "Pink Plume Hunter", "Destrua ou colete 50 Cocaine Flamingos.", "Procure flamingos rosa brilhantes em quintais e canais.", false, false, null, "flamingos"],
  ["star-gazer", "bronze", "Star Gazer", "Colete 30 fragmentos de meteorito.", "Mais fáceis de avistar durante a noite pelo brilho próprio.", false, false, null, "meteorites"],
  ["deep-blue", "bronze", "Deep Blue Diver", "Complete 3 conjuntos de tesouros do Kenton.", "Mergulhe nos naufrágios marcados na camada Kenton Sets.", false, false, null, "kenton-sets"],
  ["big-game-hunter", "bronze", "Bret's Best", "Conclua todas as 15 caçadas de alvos do Bret.", "Siga os alvos marcados em Áreas de Caça.", false, false, null, "hunting"],
  ["naturalist", "bronze", "Leonida Naturalist", "Estude 100 espécies animais com o binóculo.", "Acompanhe a lista de 255 espécies na aba /progresso/animais.", false, false, null, "wildlife-sightings"],
  ["angler-supreme", "bronze", "Hook, Line & Leonida", "Fisgue 20 espécies diferentes de peixes.", "Alterne entre rios de Grassrivers, mar e lago Leonida.", false, false, null, "fishing"],
  ["car-enthusiast", "bronze", "Key Cloner Legend", "Escaneie ou roube 100 modelos únicos de veículos.", "Use veículos únicos marcados no mapa e em /veiculos.", false, false, null, "unique-vehicles"],
  ["street-style-icon", "bronze", "Vice Runway", "Monte e salve um outfit completo em loja de roupas.", "Visite lojas no mapa e salve visuais em /outfits.", false, false, null, "clothing"],
  ["sky-high", "bronze", "Under & Over", "Complete 50 manobras sob pontes ou voos de faca.", "Pilote aviões leves ou helicópteros pelos vãos das pontes.", false, false, null, "aerial-stunts"],
  ["geronimo", "bronze", "Touchdown Vice", "Pouse com precisão em 15 saltos de BASE Jump.", "Salte dos pontos elevados e acerte a zona de pouso.", false, false, null, "base-jumps"],
  ["bucket-list", "bronze", "Net Nothing But Swish", "Complete desafios de cesta em 25 quadras de basquete.", "Use os marcadores de Basketball Hoops pelo mapa.", false, false, null, "basketball-hoops"],
  ["hole-in-one", "bronze", "Vice Par", "Termine abaixo do par em campo de golfe.", "Jogue uma partida completa sem penalidades.", false, false, null, "golf"],
  ["eight-ball", "bronze", "Corner Pocket", "Vença 5 partidas consecutivas de sinuca em bares.", "Desafie NPCs nos bares marcados com Pool Tables.", false, false, null, "pool-tables"],
  ["armory-collector", "bronze", "Second Amendment Pro", "Colete 25 variantes de armas pelo mapa.", "Explore Weapon Pickups e Variantes Únicas.", false, false, null, "weapon-variants"],
  ["street-art-fan", "bronze", "Ahol Certified", "Fotografe ou escaneie 25 obras de Ahol Street Art.", "Ative a camada Arte de Rua para encontrar murais.", false, false, null, "street-art"],
  ["paper-chase", "bronze", "Print Media Lives", "Colete 40 revistas, livros ou HQs raras.", "Confira bancas, sofás e estações de metrô.", false, false, null, "magazines"],
  ["fence-king", "bronze", "No Questions Asked", "Movimente US$ 500.000 em receptação ilegal.", "Combine vendas de joias, carros, notas marcadas e cargas.", false, false, null, "delivery-points"],
  ["safecracker", "bronze", "Click, Click, Boom", "Arrombe 50 cofres espalhados por Leonida.", "Escute o clique da combinação ou use carga térmica.", false, false, null, "safes"],
  ["good-samaritan", "bronze", "Random Hero (or Menace)", "Resolva 25 eventos aleatórios pelo mundo.", "Responda aos encontros dinâmicos que surgem na estrada.", false, false, null, "random-events"],
  ["midnight-cruiser", "bronze", "Outlaw Meet", "Vença uma corrida clandestina do Car Meet.", "Vá aos encontros de rua noturnos com carro esportivo.", false, false, null, "races"],
  ["hidden-fortune", "bronze", "Finders Keepers", "Colete 50 pacotes ocultos ou caixas amarelas.", "Verifique telhados, becos e contêineres nos distritos.", false, false, null, "yellow-loot-boxes"],
  ["kenton-legend", "bronze", "Dead Men Tell Tales", "Resolva todos os enigmas do conjunto Kenton.", "Conclua ao menos 5 tesouros submersos completos.", true, false, null, "kenton-sets"],
  ["all-aboard", "bronze", "Leonida Transit", "Use metrô, ônibus e balsa entre regiões.", "Embarque em estações e terminais para cruzar o mapa.", false, false, null, "train-stations"],
  ["secret-lake-legend", "bronze", "Lenda do Lago Tallaloko", "Investigue o mistério secreto e recupere o saque oculto.", "Confira o guia completo de Easter Eggs no nosso mapa!", true, false, null, "easter-eggs"],
];

function buildChallenges() {
  const categories = [
    {
      code: "combat",
      namePt: "Combate & Tiroteio",
      catSlug: "gang-operations",
      items: [
        ["Olho no Alvo", "Elimine 50 inimigos com tiros na cabeça usando qualquer rifle.", 50, "XP de Combate + Desbloqueio de Mira"],
        ["Sem Piedade no Curto Alcance", "Derrote 30 inimigos em combate corpo a corpo ou com facas.", 30, "+15% Vigor em luta"],
        ["Chuva de Chumbo", "Elimine 40 inimigos com escopeta a menos de 8 metros.", 40, "Skin Tática de Escopeta"],
        ["Fantasmas na Noite", "Complete 15 eliminações silenciosas sem alertar a área.", 15, "Bônus de Furtividade"],
        ["Limpeza de Acampamento", "Conclua 5 Operações de Gangue sofrendo menos de 50% de dano.", 5, "US$ 15.000"],
        ["Demolidor Urbano", "Destrua 20 veículos inimigos com explosivos durante perseguições.", 20, "Munição Pesada Grátis"],
        ["Rei do Disparo Rápido", "Saque e elimine 3 inimigos em menos de 4 segundos (5 vezes).", 5, "Redução de recuo"],
        ["Fogo Cruzado", "Vença 10 tiroteios com nível de procurado 3+ estrelas.", 10, "US$ 20.000"],
        ["Atirador de Elite", "Acerte 25 alvos a mais de 120 metros com rifle de precisão.", 25, "Luneta Avançada"],
        ["Sobrevivente Implacável", "Elimine 10 inimigos consecutivos usando menos de 25% de vida.", 10, "Colete Reforçado Extra"],
      ],
    },
    {
      code: "crime",
      namePt: "Crime & Assaltos",
      catSlug: "bank-jobs",
      items: [
        ["Mãos ao Alto", "Assalte 25 lojas de conveniência sem matar os atendentes.", 25, "US$ 25.000"],
        ["Estourador de Vitrine", "Complete 15 Smash 'n' Grabs levando também o cofre dos fundos.", 15, "US$ 40.000"],
        ["Arrombador Profissional", "Abra 25 cofres sem errar nenhum pino do mecanismo.", 25, "Kit Mestre de Arrombamento"],
        ["Guincho Criminoso", "Reboque 15 caixas eletrônicos até uma área isolada.", 15, "US$ 30.000"],
        ["Assalto Silencioso ao Banco", "Finalize 5 Bank Jobs escapando antes da chegada da SWAT.", 5, "US$ 75.000"],
        ["Mestre dos Cofres", "Arrombe 8 cofres de grandes bancos no estado.", 8, "US$ 150.000"],
        ["Receptador VIP", "Alcance US$ 100.000 em cargas entregues no mercado paralelo.", 1, "Desconto permanente com fences"],
        ["Ladrão de Chaves Digitais", "Clone a chave e roube 20 carros de luxo sem disparar alarme.", 20, "Key Cloner Avançado"],
        ["Desmanche Relâmpago", "Entregue 10 veículos solicitados intactos (acima de 95% de estado).", 10, "US$ 50.000"],
        ["Fuga Limpa", "Despiste 4 estrelas de procura usando apenas túneis ou vias aquáticas.", 3, "Bônus de Furtividade Veicular"],
      ],
    },
    {
      code: "exploration",
      namePt: "Exploração & Colecionáveis",
      catSlug: "collectible-cards",
      items: [
        ["Colecionador Inicial", "Encontre 50 Cartas Colecionáveis em qualquer região.", 50, "Baralho Exclusivo"],
        ["Caçador de Flamingos", "Destrua 25 Flamingos de Contrabando pelo mapa.", 25, "US$ 25.000"],
        ["Rastreador de Meteoros", "Colete 20 Fragmentos de Meteorito durante a noite.", 20, "Recompensa Científica"],
        ["Olho Clínico WAiNK", "Faça 50 scans pelo aplicativo WAiNK em monumentos e carros.", 50, "Badge WAiNK Pro"],
        ["Mergulhador de Leonida", "Visite 15 descobertas subaquáticas na costa.", 15, "Equipamento de Mergulho Plus"],
        ["Desbravador de Bairros", "Explore pontos marcados em 20 bairros distintos de Leonida.", 20, "Mapa Turístico Completo"],
        ["Caçador de Pacotes", "Abra 30 Caixas de Saque Amarelas ou Contêineres SCOOP.", 30, "US$ 35.000"],
        ["Crítico de Arte Urbana", "Registre 20 grafites Ahol Street Art em Vice City.", 20, "Camiseta Street Art"],
        ["Leitor Assíduo", "Recolha 15 revistas e livros colecionáveis.", 15, "Item de Decoração do Esconderijo"],
        ["Mestre do Kenton", "Complete 3 conjuntos de tesouros do Kenton.", 3, "US$ 60.000"],
      ],
    },
    {
      code: "driving",
      namePt: "Direção & Corridas",
      catSlug: "races",
      items: [
        ["Rei do Asfalto", "Vença 10 corridas de rua em Vice City ou Port Gellhorn.", 10, "Desconto em Mod Shops"],
        ["Lama no Capô", "Vença 8 corridas off-road em Grassrivers ou Ambrosia.", 8, "Suspensão Off-Road Pro"],
        ["Piloto de Alta Rotação", "Dirija a mais de 180 mph por 15 segundos sem colisões.", 1, "Turbo Nível 4"],
        ["Mestre do Drift", "Mantenha derrapagens somando 2.500 metros em curvas urbanas.", 2500, "Pneus Drift Especial"],
        ["Quase Acidente", "Faça 50 desvios finos em alta velocidade na contramão.", 50, "Reflexos de Direção +10%"],
        ["Sem Arrancão no Tuning", "Termine 5 corridas oficiais sem sofrer dano na lataria.", 5, "US$ 30.000"],
        ["Cruzador das Keys", "Atravesse todas as pontes das Leonida Keys de ponta a ponta abaixo de 4 min.", 1, "Badge Ponte das Keys"],
        ["Domínio Marítimo", "Vença 5 corridas aquáticas de lancha ou aerobarco.", 5, "Casco Reforçado"],
        ["Colecionador de Garagem", "Adicione 15 veículos distintos à sua garagem pessoal.", 15, "Vaga Extra na Garagem"],
        ["Campeão de Gellhorn Raceway", "Marque volta recorde no autódromo internacional.", 1, "Troféu & Pintura Raceway"],
      ],
    },
    {
      code: "shooting",
      namePt: "Estande de Tiro & Precisão",
      catSlug: "shooting-ranges",
      items: [
        ["Bronze no Estande", "Conclua todos os exercícios de pistola com medalha.", 5, "Carregador Estendido"],
        ["Submetralhadora Controlada", "Atinja 85% de precisão no teste de SMG.", 3, "Estabilizador SMG"],
        ["Fuzileiro Olímpico", "Marque ouro em 3 desafios de fuzil de assalto.", 3, "Mira Holográfica"],
        ["Mestre da Escopeta", "Acerte todos os alvos móveis em menos de 18 segundos.", 3, "Recarga Rápida"],
        ["Olho de Águia", "Alcance pontuação máxima com rifle sniper sem errar tiros.", 3, "Silenciador Tático"],
        ["Combo Perfeito", "Mantenha multiplicador x4 até o fim de uma rodada no estande.", 3, "Desconto de 15% na Ammu-Nation"],
        ["Alvos em Movimento", "Acerte 50 alvos móveis em sequência nos clubes de tiro.", 50, "XP de Precisão"],
        ["Saque Veloz", "Vença o duelo de tempo de reação em Port Gellhorn.", 3, "Coldre Tático"],
        ["Arsenal Completo", "Teste ao menos 15 armas diferentes no estande.", 15, "Pintura Dourada Selecionada"],
        ["Lenda da Ammu-Nation", "Conquiste medalha de ouro em todos os 15 desafios.", 15, "Troféu Prata The Shootist"],
      ],
    },
    {
      code: "stunts",
      namePt: "Acrobacias & Aviação",
      catSlug: "stunt-jumps",
      items: [
        ["Voador de Asfalto", "Complete 30 Saltos Únicos com aterrissagem perfeita.", 30, "US$ 25.000"],
        ["Entre Pilares", "Execute 40 passagens por baixo de pontes (Under the Bridge).", 40, "Badge Piloto Ás"],
        ["Fio da Navalha", "Complete 15 voos de faca (Knife Flights) entre prédios.", 15, "Manobrabilidade Aérea"],
        ["Asa Livre", "Conclua 12 saltos de paraquedas (BASE Jumps) no alvo.", 12, "Paraquedas Neon VC"],
        ["Mestre dos Drones", "Consiga tempo ouro em 10 circuitos Top Fun de drone.", 10, "Bateria Estendida Drone"],
        ["Giro Duplo", "Execute um giro de 720 graus no ar em salto único.", 5, "Título Acrobata"],
        ["Pouso em Heliponto", "Pouse helicópteros em 15 helipontos distintos do mapa.", 15, "Acesso Prioritário Heliponto"],
        ["Voo Rasante", "Voe abaixo de 10 metros sobre o mar das Keys por 30s.", 1, "Medalha Voo Rasante"],
        ["Empinada Histórica", "Percorra 600 metros em uma roda só de motocicleta.", 600, "Equilíbrio Moto +10%"],
        ["Centena Aérea", "Alcance 150 acrobacias combinadas no catálogo.", 150, "US$ 45.000"],
      ],
    },
    {
      code: "wildlife_hunting",
      namePt: "Fauna, Caça & Pesca",
      catSlug: "hunting",
      items: [
        ["Biólogo Iniciante", "Estude 25 espécies animais diferentes com binóculos.", 25, "Guia de Campo +"],
        ["Observador Dedicado", "Estude 100 espécies de fauna para o requisito 100%.", 100, "Progresso 100% Concluído"],
        ["Contrato do Bret", "Conclua 5 caçadas de alvos do Bret.", 5, "US$ 20.000"],
        ["Caçador Experiente", "Conclua todas as 15 caçadas de alvos do Bret.", 15, "Rifle de Caça Customizado"],
        ["Rei dos Pântanos", "Rastreie e abata o Jacaré Albino em Grassrivers.", 1, "Troféu de Caça Raro"],
        ["Sombra das Montanhas", "Estude ou cace uma Pantera-da-Flórida em Kalaga.", 1, "Capa de Caçador"],
        ["Pescador de Fim de Semana", "Fisgue 10 espécies diferentes de peixes em Leonida.", 10, "Iscas Especiais"],
        ["Gigante do Oceano", "Pesque um Tarpon, Marlin ou Tubarão-Galha-Preta.", 1, "Vara Oceânica Pro"],
        ["Enciclopédia das Águas", "Capture 25 das 35 espécies catalogadas de peixes.", 25, "US$ 35.000"],
        ["Amigo dos Bichos", "Estude 15 raças urbanas de cães e gatos em Vice City.", 15, "Foto Exclusiva"],
      ],
    },
    {
      code: "leonida_life",
      namePt: "Vida em Leonida & Esportes",
      catSlug: "arcade-games",
      items: [
        ["Paz Interior", "Complete sessões em 5 pontos de meditação diferentes.", 5, "Fôlego & Foco +10%"],
        ["Rei da Quadra", "Acerte 20 cestas em quadras de basquete públicas.", 20, "Uniforme Vice Hoops"],
        ["Tacada Precisa", "Vença 5 oponentes diferentes na sinuca em bares.", 5, "Taco Customizado"],
        ["Tacada de Mestre", "Feche um circuito de golfe abaixo do par.", 3, "Conjunto Golfe VIP"],
        ["Viciado em Arcade", "Bata o recorde em 5 máquinas de fliperama.", 5, "Troféu Pixel Retro"],
        ["Sabor de Rua", "Prove refeições em 15 barracas de Street Food diferentes.", 15, "Regeneração Extra"],
        ["Marombeiro de Vice Beach", "Complete 10 sessões de treino nas academias do mapa.", 10, "Força Física Máxima"],
        ["Turista Completo", "Visite 15 pontos turísticos e monumentos históricos.", 15, "Molduras Câmera"],
        ["Estilo Próprio", "Vista um conjunto completo comprado em 3 lojas diferentes.", 3, "Desconto Moda 10%"],
        ["Lenda da Vida Noturna", "Visite os principais bares e clubes de Vice Beach e City.", 10, "Entrada VIP Liberada"],
      ],
    },
  ];

  const list = [];
  for (const cat of categories) {
    cat.items.forEach(([titlePt, descriptionPt, targetCount, rewardPt], i) => {
      list.push({
        slug: `challenge-${cat.code}-${i + 1}`,
        categoryCode: cat.code,
        categoryNamePt: cat.namePt,
        titlePt,
        titleEn: titlePt,
        descriptionPt,
        targetCount,
        rewardPt,
        linkedCategorySlug: cat.catSlug,
        linkedPinSlug: null,
      });
    });
  }
  return list;
}

const tracks = [
  ...MAIN_100_TRACKS.map(([slug, titlePt, titleEn, descriptionPt, targetCount, estimatedHours, linkedCategorySlug, linkedPinSlug], idx) => ({
    slug,
    section: "main_100",
    titlePt,
    titleEn,
    descriptionPt,
    chapterNumber: null,
    isMissable: false,
    isTimed: false,
    spoilerWarning: false,
    estimatedHours,
    targetCount,
    linkedCategorySlug,
    linkedPinSlug,
    sortOrder: idx + 1,
  })),
  ...EXTRA_TITLES.map(([titlePt, linkedCategorySlug, targetCount], idx) => ({
    slug: `extra-task-${idx + 1}`,
    section: "extra",
    titlePt,
    titleEn: titlePt,
    descriptionPt: `Meta adicional para completistas (100%+), não obrigatória para o troféu A Long Road.`,
    chapterNumber: null,
    isMissable: false,
    isTimed: false,
    spoilerWarning: false,
    estimatedHours: 1.5,
    targetCount,
    linkedCategorySlug,
    linkedPinSlug: null,
    sortOrder: 100 + idx + 1,
  })),
  ...MISSABLES.map((m, idx) => ({
    ...m,
    sortOrder: 200 + idx + 1,
  })),
];

const collectibleSets = COLLECTIBLE_SETS.map(([slug, titlePt, titleEn, categorySlug, totalItems, requiredFor100, isMissable, rewardPt], idx) => ({
  slug,
  titlePt,
  titleEn,
  categorySlug,
  totalItems,
  requiredFor100,
  isMissable,
  rewardPt,
  sortOrder: idx + 1,
}));

const vehicleCollections = VEHICLE_COLLECTION_DEFS.map(([slug, groupCode, titlePt, vehicleClass, targetCount, rewardPt], idx) => ({
  slug,
  groupCode,
  titlePt,
  titleEn: titlePt,
  descriptionPt: `Coleção de veículos (${groupCode === "classes" ? "Classe Oficial" : "Standout Set"}) — ${rewardPt}.`,
  vehicleClass,
  targetCount,
  rewardPt,
  linkedCategorySlug: "unique-vehicles",
  sortOrder: idx + 1,
}));

const wildlife = buildWildlife();

const trophiesDir = path.join(repoDir, "frontend", "public", "assets", "trophies");

function decodeHtmlEntities(str) {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ");
}

function cleanSpoilerHtml(fragment, sxWords) {
  let out = fragment.replace(
    /<span class="spoil[^>]*>[\s\S]*?<span class="redact sx-real">([\s\S]*?)<\/span><\/span>/g,
    (_, inner) => {
      const tokens = [...inner.matchAll(/data-sx="(\d+)"/g)].map(
        (m) => sxWords[Number(m[1])] ?? "???"
      );
      return tokens.join(" ");
    }
  );
  out = out.replace(/<span[^>]*data-sx="(\d+)"[^>]*>[^<]*<\/span>/g, (_, idx) => {
    return sxWords[Number(idx)] ?? "???";
  });
  return decodeHtmlEntities(out.replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function inferTrophyCategory(slug, combinedText) {
  const hay = `${slug} ${combinedText}`.toLowerCase();
  if (hay.includes("medit")) return "meditation-spots";
  if (hay.includes("acorbac") || hay.includes("stunt")) return "stunt-jumps";
  if (hay.includes("tiro") || hay.includes("shoot")) return "shooting-ranges";
  if (hay.includes("estranho") || hay.includes("stranger")) return "optional-missions";
  if (hay.includes("carta") || hay.includes("deck") || hay.includes("baralho")) return "collectible-cards";
  if (hay.includes("waink")) return "waink-scans";
  if (hay.includes("banco") || hay.includes("bank") || hay.includes("cofre")) return "bank-jobs";
  if (hay.includes("drone") || hay.includes("top fun")) return "drone-trials";
  if (hay.includes("corrida") || hay.includes("race")) return "races";
  if (hay.includes("pesc") || hay.includes("fish") || hay.includes("tackle")) return "fishing";
  if (hay.includes("caça") || hay.includes("hunt")) return "hunting";
  if (hay.includes("fliperama") || hay.includes("arcade")) return "arcade-games";
  if (hay.includes("flaming")) return "flamingos";
  if (hay.includes("veíc") || hay.includes("car")) return "unique-vehicles";
  if (hay.includes("rou") || hay.includes("outfit")) return "clothing";
  return "main-missions";
}

const BROWSER_HEADERS = {
  "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "accept-language": "pt-BR,pt;q=0.9,en-US;q=0.8",
};

async function fetchOfficialTrophies() {
  const res = await fetch("https://gtatown.com/pt-br/track/trophies", {
    headers: BROWSER_HEADERS,
  });
  const html = await res.text();
  const sxMatch = html.match(/\/data\/sx\/[A-Za-z0-9/_.-]+\.json/);
  let sxWords = [];
  if (sxMatch) {
    try {
      const sxRes = await fetch("https://gtatown.com" + sxMatch[0], {
        headers: { ...BROWSER_HEADERS, accept: "application/json" },
      });
      if (sxRes.ok) {
        const sxTxt = await sxRes.text();
        if (sxTxt.trim().startsWith("{")) {
          const sxJson = JSON.parse(sxTxt);
          sxWords = Array.isArray(sxJson.t) ? sxJson.t : [];
        }
      }
    } catch {
      /* Continue cleanly if spoiler dict unavailable */
    }
  }

  fs.mkdirSync(trophiesDir, { recursive: true });
  const rows = [
    ...html.matchAll(
      /<li class="tr [^"]*" id="([^"]+)" data-tr([^>]*)>[\s\S]*?<\/details><\/li>/g
    ),
  ];

  const list = [];
  for (let i = 0; i < rows.length; i += 1) {
    const block = rows[i][0];
    const slug = rows[i][1];
    const attrs = rows[i][2];

    const gradeMatch = attrs.match(/data-grade="([^"]+)"/);
    const tier = ["platinum", "gold", "silver", "bronze"].includes(gradeMatch?.[1])
      ? gradeMatch[1]
      : "bronze";
    const gMatch = attrs.match(/data-g="(\d+)"/);
    const xboxGamerscore = gMatch ? Number(gMatch[1]) : tier === "gold" ? 90 : tier === "silver" ? 30 : 15;
    const psnPoints =
      tier === "platinum" ? 300 : tier === "gold" ? 90 : tier === "silver" ? 30 : 15;

    const imgMatch = block.match(/<img[^>]+src="(\/img\/trophies\/[^"]+)"/);
    const titleTagMatch = block.match(/<b class="tr-n"([^>]*)>([\s\S]*?)<\/b>/);
    const rnMatch = titleTagMatch?.[1]?.match(/data-rn="([^"]+)"/);
    const rawVisibleTitle = cleanSpoilerHtml(titleTagMatch?.[2] ?? slug, sxWords);
    const decodedTitle = rnMatch
      ? Buffer.from(rnMatch[1], "base64").toString("utf8").trim()
      : rawVisibleTitle;
    const isHidden = Boolean(rnMatch) || block.includes("tr-sp");
    const isMissable = block.includes("tr-miss");

    const descMatch = block.match(/<span class="tr-e"[^>]*>([\s\S]*?)<\/span>/);
    const descriptionPt = descMatch
      ? cleanSpoilerHtml(descMatch[1], sxWords)
      : "Complete este marco em Leonida.";

    const stepsMatches = [...block.matchAll(/<ol class="tr-steps"[^>]*>([\s\S]*?)<\/ol>/g)];
    let guidePt = "";
    if (stepsMatches.length > 0) {
      const liItems = [...stepsMatches[0][1].matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map(
        (m) => cleanSpoilerHtml(m[1], sxWords).replace(/^\d+\s+/, "")
      );
      guidePt = liItems.join(" • ");
    }
    if (!guidePt) {
      const noteMatch = block.match(/<p class="[^"]*tr-note[^"]*"[^>]*>([\s\S]*?)<\/p>/);
      guidePt = noteMatch
        ? cleanSpoilerHtml(noteMatch[1], sxWords)
        : descriptionPt;
    }

    const chMatches = [...block.matchAll(/<span class="tr-m"[^>]*>([^<]+)<\/span>/g)].map((m) =>
      cleanSpoilerHtml(m[1], sxWords)
    );
    const chapterTag =
      chMatches.find((m) => /^(Cap\.|Pós-história|Modo Livre)/i.test(m)) ?? null;

    let localIconUrl = null;
    if (imgMatch) {
      const fileOut = path.join(trophiesDir, `${slug}.webp`);
      if (!fs.existsSync(fileOut)) {
        try {
          const imgRes = await fetch("https://gtatown.com" + imgMatch[1], {
            headers: BROWSER_HEADERS,
          });
          if (imgRes.ok) {
            const buf = Buffer.from(await imgRes.arrayBuffer());
            fs.writeFileSync(fileOut, buf);
          }
        } catch {
          /* Ignore single icon failure; component falls back to chalice SVG */
        }
      }
      if (fs.existsSync(fileOut)) {
        localIconUrl = `/assets/trophies/${slug}.webp`;
      }
    }

    list.push({
      slug,
      tier,
      titlePt: decodedTitle || rawVisibleTitle || slug,
      titleEn: decodedTitle || rawVisibleTitle || slug,
      descriptionPt,
      guidePt,
      iconUrl: localIconUrl,
      psnPoints,
      xboxGamerscore,
      isHidden,
      isMissable,
      chapterTag,
      linkedCategorySlug: inferTrophyCategory(slug, `${decodedTitle} ${descriptionPt}`),
      linkedPinSlug: null,
      sortOrder: i + 1,
    });
  }

  return list;
}

const TROPHY_ROADMAP = [
  {
    titlePt: "Capítulos 1-2: Coleta Inicial",
    titleEn: "Chapters 1-2: Early Missables & Setup",
    hoursLabel: "~15 h",
    descriptionPt:
      "Jogue a campanha normalmente e garanta os troféus perdíveis iniciais, incluindo a meditação da varanda de Lucia no Capítulo 1 e o dinheiro extra em Family Savings.",
  },
  {
    titlePt: "Capítulos 3-5: Troféus Exclusivos de Parceiro",
    titleEn: "Chapters 3-5: Story & Co-protagonist Milestones",
    hoursLabel: "~45 h",
    descriptionPt:
      "Conclua os assaltos e marcos principais alternando entre Jason e Lucia e conclua cadeias opcionais antes do ato final.",
  },
  {
    titlePt: "Pós-História: Checklist 100%",
    titleEn: "Post-Story: 100% Completion Run",
    hoursLabel: "~100 h",
    descriptionPt:
      "Conclua os 35 requisitos principais de 100%, baralhos de cartas, flamingos, saltos únicos, estandes de tiro e atividades pelo estado.",
  },
  {
    titlePt: "Estranhos, Segredos & Fauna",
    titleEn: "Strangers, Secrets & Compendium",
    hoursLabel: "~40 h",
    descriptionPt:
      "Finalize missões de estranhos, escaneamentos WAiNK, desafios de jogabilidade e evite códigos de trapaça para não bloquear conquistas.",
  },
];

async function main() {
  let trophies = [];
  try {
    trophies = await fetchOfficialTrophies();
  } catch (err) {
    console.warn("Could not fetch remote official trophies, using fallback list:", err.message);
  }
  if (trophies.length !== 55) {
    trophies = TROPHIES_RAW.map(([slug, tier, titlePt, descriptionPt, guidePt, isHidden, isMissable, chapterTag, linkedCategorySlug], idx) => ({
      slug,
      tier,
      titlePt,
      titleEn: titlePt,
      descriptionPt,
      guidePt,
      iconUrl: null,
      psnPoints: tier === "platinum" ? 300 : tier === "gold" ? 90 : tier === "silver" ? 30 : 15,
      xboxGamerscore: tier === "gold" ? 90 : tier === "silver" ? 30 : 15,
      isHidden,
      isMissable,
      chapterTag,
      linkedCategorySlug,
      linkedPinSlug: slug === "secret-lake-legend" ? "lake-tallaloko-70k-faca" : null,
      sortOrder: idx + 1,
    }));
  }

  const challenges = buildChallenges();

  const payload = {
    version: "1.1.0",
    summary: {
      totalRequiredFor100: MAIN_100_TRACKS.length,
      totalExtras: EXTRA_TITLES.length,
      totalMissables: MISSABLES.length,
      estimatedHours100: 196,
      storyHoursLabel: "50–65 h",
      storyPlusSideHoursLabel: "90–120 h",
    },
    tracks,
    collectibleSets,
    vehicleCollections,
    wildlife,
    trophies,
    trophyRoadmap: TROPHY_ROADMAP,
    challenges,
  };

  fs.writeFileSync(outPath, JSON.stringify(payload, null, 2) + "\n", "utf8");
  console.log(
    `Generated progress.config.json: ${MAIN_100_TRACKS.length} main_100 + ${EXTRA_TITLES.length} extras + ${MISSABLES.length} missables, ${collectibleSets.length} collectible sets, ${vehicleCollections.length} vehicle collections, ${wildlife.length} wildlife (${wildlife.filter((w) => w.taxonGroup === "fish").length} fish), ${trophies.length} trophies, ${challenges.length} challenges.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
