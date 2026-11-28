# Feature Specification: Blindagem Arquitetural, Completude Operacional e Evolução do GTA6Maps Brasil

- **Feature Slug:** `001-platform-hardening-evolution`
- **Status:** `Planned`
- **Created At:** `2026-11-26`
- **Owner Skill Chain:** `spec-kit` -> `spec-writer`

> **Regra de Ouro da Especificação (SDD):** Este documento descreve exclusivamente **O QUÊ** construir e **POR QUÊ** (valor para o jogador/negócio, jornadas, critérios de aceitação e regras). **Não mencione stacks, tabelas SQL, nomes de classes ou rotas técnicas aqui** — isso pertence ao `plan.md`.

---

## 1. Visão Geral & Problema a Resolver

Uma auditoria integral de produto, confiabilidade, segurança, experiência do usuário e operação revelou que o **GTA6Maps Brasil** já oferece um catálogo rico de pontos de interesse em Leonida, rotas viárias, progresso sincronizado e páginas de conformidade legal, mas apresenta quatro frentes críticas de melhoria e evolução:

1. **Confiabilidade, Segurança e Consistência:** Existem brechas em fluxos de proteção contra tentativas abusivas de acesso, atualização ou revogação imediata de sessões após suspensão/troca de senha, validação de endereços externos e imagens enviadas, registro preciso de país em eventos analíticos, proteção de dados sensíveis em painéis de monitoramento na primeira instalação e remoção integral de dados em memória temporária após exclusão de conta sob a LGPD.
2. **Completude Operacional & Gestão de Conteúdo:** A operação diária de moderação, catálogo e administração ainda possui lacunas funcionais: ações simultâneas de moderação podem gerar conflito ou duplicidade; faltam fluxos completos para editar ou arquivar marcadores, vídeos e dicas abusivas, editar/revogar cargos com consulta ao histórico, suspender/reativar contas com efeito imediato e navegar por listagens administrativas paginadas; além disso, jogadores ainda não conseguem gerenciar todas as preferências da conta, desfazer votos ou cancelar envios pendentes.
3. **Precisão de Rotas, Busca e Experiência Bilíngue ("Segunda Tela"):** O traçado de rotas multi-paradas atualmente omite o deslocamento inicial entre o ponto de partida e a primeira parada, não diferencia corretamente a velocidade/peso real entre rodovias, avenidas, pontes e estradas de terra, e gera desvios inconsistentes perto de pontos distantes de vias. Paralelamente, a busca não tolera erros de digitação e aplica critérios diferentes entre a paleta rápida, a barra lateral e o catálogo remoto; o carregamento inicial da página do mapa transfere o catálogo completo de forma duplicada; e dezenas de telas ainda exibem textos fixos em português mesmo quando o jogador seleciona inglês (`EN-US`).
4. **Evolução de Produto:** Recursos já anunciados ou essenciais para retenção — como acesso via contas sociais (Google e Discord), rotas salvas e compartilháveis na nuvem, modo offline para celulares usados como segunda tela ao lado do console, comparador visual interativo entre jogo e Flórida real e ranking de colaboradores — ainda não foram disponibilizados aos jogadores.

Esta especificação consolida os requisitos de negócio e critérios de aceitação necessários para blindar a plataforma atual, fechar as lacunas operacionais e habilitar a próxima onda de evolução do produto.

---

## 2. Histórias de Usuário & Critérios de Aceitação

### US-01 (Prioridade P1 — Essencial): Confiabilidade, Segurança e Consistência em Contas, Sessões e LGPD
**Como** jogador com conta cadastrada ou titular de dados pessoais,
**quero** que meu acesso, minhas sessões ativas, os links/imagens que envio e minhas solicitações de privacidade funcionem com segurança e integridade totais,
**para que** minha conta fique protegida contra invasões e meus direitos de privacidade previstos na LGPD sejam cumpridos sem resíduos.

- **Cenários de Aceitação (Given / When / Then):**
  1. **Dado** múltiplas tentativas falhas de acesso em sequência vindas da mesma origem ou contra a mesma conta, **quando** o limite de segurança for atingido, **então** o sistema bloqueia temporariamente novas tentativas de forma consistente e sem revelar por tempo de resposta se o usuário ou e-mail existe.
  2. **Dado** um jogador autenticado em dois dispositivos diferentes, **quando** sua senha for alterada, sua conta for suspensa por um administrador ou um cargo temporário expirar, **então** as sessões afetadas deixam de ter acesso privilegiado imediatamente na próxima requisição.
  3. **Dado** um jogador que solicita a exportação dos seus dados pessoais (LGPD Art. 18), **quando** o pacote de exportação for gerado, **então** ele inclui integralmente dados cadastrais, preferências, sessões, progresso do mapa, submissões, dicas publicadas, votos registrados, vínculos sociais e histórico de cargos.
  4. **Dado** um jogador que confirma a exclusão permanente da própria conta, **quando** a exclusão concluir, **então** todos os seus dados pessoais e listas em armazenamento temporário de acesso rápido são removidos ou anonimizados sem deixar progresso em cache residual.
  5. **Dado** um usuário tentando enviar um endereço de imagem ou link de vídeo malicioso (endereços internos de rede local, redirecionamentos privados ou arquivos disfarçados), **quando** o envio for avaliado, **então** o sistema recusa a entrada com mensagem clara de validação no idioma do usuário.

### US-02 (Prioridade P1 — Essencial): Rotas Precisas pelas Ruas, Busca Consistente e Carregamento Ágil no Mapa
**Como** jogador explorando Leonida no computador ou celular,
**quero** que as rotas multi-paradas incluam todo o trajeto desde o meu ponto de partida, que a busca entenda pequenos erros de digitação de maneira uniforme e que o mapa carregue rápido sem baixar os mesmos dados duas vezes,
**para que** eu use o site como segunda tela fluida enquanto jogo sem travamentos nem caminhos incorretos.

- **Cenários de Aceitação (Given / When / Then):**
  1. **Dado** um jogador que seleciona um ponto de partida e duas ou mais paradas para traçar uma rota pelas ruas, **quando** a rota for calculada, **então** o trajeto exibido e a distância total incluem o trecho entre o ponto de partida e a primeira parada, além de todas as paradas subsequentes na ordem otimizada pelo custo real das vias.
  2. **Dado** uma rota que passa perto de rodovias, pontes, avenidas e estradas de terra, **quando** o caminho mais eficiente for escolhido, **então** a classificação real de cada tipo de via é respeitada no cálculo de preferência e distância.
  3. **Dado** um marcador distante de qualquer rua (como ilhas ou áreas marítimas), **quando** o jogador traça uma rota curta ou saindo dele, **então** o sistema escolhe o caminho mais coerente comparando desvio até a via mais próxima versus linha direta, sinalizando quando houver trecho fora de estrada.
  4. **Dado** um jogador digitando termos com várias palavras ou pequenos erros de digitação na barra lateral, na paleta de busca rápida ou na busca remota, **quando** os resultados aparecerem, **então** todas as interfaces aplicam a mesma lógica de correspondência e mantêm resposta instantânea durante a digitação em dispositivos móveis.
  5. **Dado** um jogador abrindo o mapa pela primeira vez ou acessando um link compartilhado contendo uma rota, marcador selecionado ou anotações pessoais, **quando** o mapa concluir o carregamento inicial, **então** o catálogo de marcadores é transferido uma única vez e todos os elementos do link compartilhado aparecem imediatamente na tela.

### US-03 (Prioridade P1 — Essencial): Experiência 100% Bilíngue (PT-BR e EN-US) e Zero Conteúdo Fixo
**Como** jogador brasileiro ou internacional alternando entre Português (`PT-BR`) e Inglês (`EN-US`),
**quero** que cada botão, filtro, rótulo de região no mapa, formulário de conta, planejador de rotas, mensagem de confirmação e mensagem de erro apareça integralmente no idioma ativo,
**para que** eu nunca encontre textos misturados ou mensagens técnicas sem tradução.

- **Cenários de Aceitação (Given / When / Then):**
  1. **Dado** o mapa aberto com idioma alterado para Inglês (`EN-US`), **quando** o jogador navegar pela barra lateral, abrir filtros, planejar uma rota, visualizar dicas, abrir modais de conta/sincronização ou observar os nomes das regiões diretamente sobre o mapa, **então** 100% dos textos visíveis são exibidos em inglês, sem trechos residuais em português.
  2. **Dado** qualquer erro de validação ou falha de requisição enviada pelo cliente, **quando** a resposta for exibida ao jogador, **então** o detalhamento específico de cada campo inválido e a mensagem principal aparecem traduzidos no idioma solicitado sem sobrescrever detalhes úteis por textos genéricos.
  3. **Dado** uma alteração futura de horários sugeridos, regras de cargos, limites de paginação ou URLs operacionais nas configurações externas da plataforma, **quando** a aplicação carregar ou recarregar configurações, **então** o comportamento atualizado passa a valer sem exigir alteração de código-fonte.

### US-04 (Prioridade P1 — Essencial): Operação Completa de Moderação, Catálogo e Administração
**Como** moderador ou administrador da plataforma,
**quero** gerenciar todo o ciclo de vida de marcadores, vídeos, dicas, envios comunitários, cargos e contas de usuários de forma segura e auditável,
**para que** eu consiga manter o catálogo íntegro e moderar abusos rapidamente sem depender de intervenção manual em servidor.

- **Cenários de Aceitação (Given / When / Then):**
  1. **Dado** um envio pendente de novo marcador na fila de moderação, **quando** dois moderadores clicarem em aprovar quase ao mesmo tempo, **então** apenas a primeira revisão é efetivada e a segunda recebe aviso claro de que o item já foi processado, evitando marcadores duplicados.
  2. **Dado** um administrador ou moderador autorizado, **quando** precisar criar, editar metadados/coordenadas/verificação, arquivar um marcador, remover um vídeo inadequado ou remover uma dica ofensiva publicada por um usuário, **então** a operação é executada com validação, trilha de auditoria e atualização imediata no mapa público.
  3. **Dado** um administrador gerenciando acessos da equipe e planos de apoiadores, **quando** precisar editar permissões de um cargo existente, excluir um cargo personalizado não-sistêmico, revogar um cargo atribuído a um usuário, consultar o histórico de alterações de cargos ou suspender/banir uma conta, **então** todas essas ações ficam disponíveis com proteção hierárquica e efeito imediato nas sessões do usuário afetado.
  4. **Dado** listas extensas de usuários, incidentes de erro, envios ou códigos de trapaça no painel administrativo, **quando** o operador pesquisar ou navegar entre páginas, **então** os resultados são paginados de forma consistente e buscas com caracteres especiais não causam correspondências falsas.

### US-05 (Prioridade P2 — Importante): Controle Completo de Conta, Progresso e Comunidade pelo Jogador
**Como** jogador (anônimo, gratuito ou VIP),
**quero** controlar minhas preferências completas, sessões conectadas, votos, envios pendentes e backups do meu progresso,
**para que** eu tenha autonomia total sobre minha conta e sobre como sincronizo ou protejo minhas descobertas.

- **Cenários de Aceitação (Given / When / Then):**
  1. **Dado** um jogador autenticado acessando configurações de conta, **quando** consultar ou atualizar preferências (idioma, ocultar concluídos, sessão rápida, estilo padrão do mapa) ou editar seu avatar/nome de exibição, **então** os valores atuais são carregados e salvos de forma persistente entre dispositivos.
  2. **Dado** um jogador que suspeita de acesso aberto em outro aparelho, **quando** selecionar a opção de encerrar todas as outras sessões, **então** apenas a sessão atual permanece ativa e todas as demais são revogadas imediatamente.
  3. **Dado** um jogador que curtiu uma dica ou guia em vídeo por engano, ou enviou uma sugestão ainda pendente, **quando** clicar para desfazer o voto ou cancelar o envio pendente, **então** a contagem é ajustada ou o envio é retirado da fila de moderação.
  4. **Dado** um jogador com progresso local diferente do progresso salvo na conta, **quando** escolher entre mesclar progresso, usar apenas a nuvem, manter apenas local ou substituir a nuvem pelo progresso local, **então** todas as estratégias funcionam de ponta a ponta conforme a escolha explícita do usuário.
  5. **Dado** um jogador anônimo que prefere não criar conta, **quando** quiser trocar de navegador ou guardar cópia de segurança, **então** pode exportar e importar seu progresso local em arquivo portátil diretamente pela interface.

### US-06 (Prioridade P2 — Importante): Blindagem Operacional, Resiliência e Garantias de Qualidade Contínua
**Como** operador responsável pela estabilidade da plataforma,
**quero** que o sistema suporte oscilações temporárias de dependências, proteja estritamente credenciais em painéis analíticos, detecte marcadores duplicados e passe por testes automatizados completos antes de cada publicação,
**para que** atualizações cheguem à produção com zero vazamentos, sem quedas inesperadas e com desempenho estável sob picos de acesso.

- **Cenários de Aceitação (Given / When / Then):**
  1. **Dado** uma reinicialização breve de um serviço auxiliar de armazenamento ou cache, **quando** requisições chegarem durante a reconexão, **então** o serviço principal continua respondendo em modo degradado seguro sem encerramento abrupto do processo nem travamento por ausência de tempo limite.
  2. **Dado** um ambiente recém-provisionado do zero para painéis de observabilidade somente-leitura, **quando** a primeira inicialização concluir, **então** o acesso analítico nunca enxerga credenciais sensíveis ou senhas de usuários em nenhuma etapa do provisionamento.
  3. **Dado** uma revogação seguida de novo aceite no banner de consentimento de cookies e telemetria, **quando** o usuário continuar navegando pelo mapa, **então** a coleta respeita o estado vigente sem duplicar ouvintes de eventos nem disparar envios repetidos.
  4. **Dado** um colaborador sugerindo um novo marcador muito próximo de outro já existente com nome semelhante, **quando** preencher a sugestão, **então** recebe alerta de possível duplicidade antes de enviar para revisão.

### US-07 (Prioridade P3 — Desejável / Futuro): Evolução de Produto (Login Social, Rotas na Nuvem, Modo Offline, Comparador Visual e Ranking)
**Como** jogador recorrente ou apoiador VIP da comunidade brasileira,
**quero** entrar com minha conta Google ou Discord, salvar e compartilhar rotas curtas na nuvem, usar o mapa offline no celular, comparar visualmente fotos do jogo com a Flórida real e acompanhar um ranking de colaboradores,
**para que** o GTA6Maps Brasil seja minha ferramenta definitiva de exploração e comunidade para GTA 6.

- **Cenários de Aceitação (Given / When / Then):**
  1. **Dado** um jogador que escolhe entrar com Google ou Discord, **quando** concluir a autorização externa, **então** sua conta é vinculada com segurança (ou criada com maioridade confirmada e sincronização de progresso) sem exigir cadastro manual de senha.
  2. **Dado** um jogador que montou uma rota de coleta personalizada, **quando** salvá-la na nuvem, **então** recebe um link curto compartilhável para abrir a mesma rota em outro aparelho ou enviar para amigos.
  3. **Dado** um jogador usando o celular sem conexão estável à internet, **quando** abrir o mapa instalado como aplicativo web, **então** consegue consultar os marcadores já carregados e marcar itens encontrados, sincronizando automaticamente quando a conexão voltar.
  4. **Dado** um marcador que possui foto do jogo (`GTA VI`) e referência real (`Flórida Real`), **quando** o jogador abrir os detalhes do local, **então** pode alternar ou deslizar um comparador visual interativo entre as duas imagens.

---

## 3. Requisitos Funcionais & Não-Funcionais

### Requisitos Funcionais
- **RF-01 (Segurança de Acesso & Sessão):** Aplicar proteção contra força bruta por origem e por conta, resposta com tempo constante quando a conta não existir, renovação com rotação de identificador de sessão, encerramento imediato de sessões após suspensão/banimento ou troca de senha e encerramento em lote das demais sessões ativas.
- **RF-02 (Higienização de Entradas Externas & GeoIP):** Bloquear endereços internos, reservados ou disfarçados na validação de URLs e imagens (incluindo verificação real do conteúdo de imagens codificadas e restrição de protocolo seguro em produção) e corrigir o registro do código de país nas consultas geográficas de acesso.
- **RF-03 (LGPD Art. 18 Integral & Consentimento):** Incluir todas as contribuições e vínculos do titular na exportação de dados pessoais, remover integralmente caches vinculados ao usuário na exclusão da conta e garantir ausência de duplicação de eventos ao alternar consentimento de telemetria.
- **RF-04 (Motor de Rotas Viárias & Espacial):** Preservar corretamente a classificação das vias (rodovias, avenidas, ruas, pontes, estradas de terra), incluir o trecho inicial do ponto de partida até a primeira parada, otimizar a ordem de paradas com base nos custos reais das vias, tratar pontos distantes de ruas comparando desvio vs linha direta e oferecer índice espacial para consultas rápidas de proximidade.
- **RF-05 (Busca Unificada & Tolerante a Erros):** Unificar a lógica de busca entre barra lateral, paleta rápida e consulta remota, com pré-normalização de acentos e tolerância básica a erros de digitação, evitando cálculos pesados enquanto seletores de busca estiverem fechados.
- **RF-06 (Carregamento Inicial & Sincronização de Estado do Mapa):** Eliminar download duplicado do catálogo inicial de marcadores na abertura do mapa, garantir a renderização imediata de links com rota/pino/notas pré-selecionadas e suportar na interface todas as estratégias de sincronização (mesclar, apenas nuvem, apenas local e substituir nuvem) além de backup local exportável/importável.
- **RF-07 (Idioma 100% Bilíngue PT-BR / EN-US):** Extrair todos os textos fixos restantes na interface e nos fluxos de rota, autenticação, barra lateral, moderação e administração para dicionários traduzidos, atualizar rótulos de regiões no mapa ao trocar o idioma e preservar detalhes específicos de campos inválidos em mensagens de erro traduzidas.
- **RF-08 (Zero Conteúdo Fixo em Regras de Produto):** Mover horários de funcionamento por categoria, lista de cargos/permissões exibidas na interface, limites de paginação/taxa e URLs operacionais para configurações externas declarativas.
- **RF-09 (Completude CRUD de Catálogo & Moderação):** Disponibilizar criação/edição/arquivamento administrativo de marcadores e códigos, remoção/moderação de vídeos e dicas (por autor ou moderador), cancelamento de envios pendentes pelo autor, remoção de votos em dicas e vídeos, sugestão de correção de marcadores existentes e revisão concorrente atômica sem duplicidade.
- **RF-10 (Completude CRUD de Cargos, Contas & Preferências):** Disponibilizar edição e exclusão segura de cargos customizados, revogação de cargo atribuído a usuário, consulta ao histórico de cargos, suspensão/reativação administrativa de contas, leitura/atualização completa de preferências e edição de avatar/recuperação de acesso.
- **RF-11 (Paginação, Idempotência & Contratos Públicos):** Padronizar paginação nas listagens administrativas e comunitárias, adotar chave de idempotência opcional em operações de criação críticas e manter documentação contratual completa de entradas e saídas de cada operação.
- **RF-12 (Detecção de Duplicidade Espacial):** Alertar colaboradores quando um novo marcador sugerido estiver muito próximo e com título semelhante a um marcador já publicado.
- **RF-13 (Proteção Estrita de Observabilidade):** Garantir que o perfil somente-leitura usado por painéis analíticos jamais receba acesso a dados confidenciais de autenticação mesmo em primeira inicialização do ambiente.
- **RF-14 (Evolução P3 — Sob Priorização):** Habilitar autenticação social (Google/Discord), armazenamento otimizado de mídia fora de campos textuais longos, rotas salvas compartilháveis na nuvem, comparador visual antes/depois, modo offline e ranking comunitário.

### Requisitos Não-Funcionais
- **RNF-01 (Performance & Mobile-First):** O carregamento inicial do mapa em dispositivos móveis deve eliminar transferência duplicada do catálogo e manter digitação fluida (sem travamento perceptível por tecla) sobre mais de 2.800 marcadores.
- **RNF-02 (Idioma PT-BR & EN-US):** 100% dos rótulos, alertas, rótulos de regiões e mensagens de validação devem funcionar em Português (`PT-BR`) e Inglês (`EN-US`) com paridade completa.
- **RNF-03 (Privacidade & LGPD):** Uso anônimo integral sem login obrigatório mantido; coleta analítica estritamente subordinada ao consentimento explícito; proteção de IPs e senhas sem exceções.
- **RNF-04 (Resiliência & Previsibilidade):** Requisições de rede devem possuir tempo limite definido, falhas transitórias de serviços auxiliares não podem derrubar o atendimento principal e erros inesperados devem gerar código de incidente rastreável.
- **RNF-05 (Qualidade & Verificação Contínua):** Todos os fluxos críticos (acesso, checklist, rotas, moderação, responsividade mobile e acessibilidade) devem ser cobertos por testes automatizados de integração e ponta-a-ponta executados continuamente antes de entregas em produção.
- **RNF-06 (Separação Arquitetural & Manutenibilidade):** Serviços de negócio e controladores devem respeitar responsabilidade única e inversão de dependências por contratos claros, eliminando operações silenciosas que retornam sucesso falso quando algum componente não está disponível.

---

## 4. Casos de Borda & Restrições

- **Uso Anônimo e Sem Rede:** Jogadores sem login continuam marcando itens encontrados, filtrando o mapa e traçando rotas normalmente no navegador; ao criar ou entrar em uma conta posteriormente, o diálogo de sincronização oferece claramente as opções de mesclar ou substituir.
- **Aprovação Simultânea na Moderação:** Se dois moderadores tentarem aprovar a mesma sugestão de novo marcador no mesmo instante, apenas uma aprovação cria o marcador e conclui a tarefa; a segunda recebe aviso de conflito/já revisado.
- **Pontos Isolados da Malha Viária:** Marcadores subaquáticos, aéreos ou em ilhas sem ligação terrestre não devem gerar desvios artificiais gigantescos; quando o trajeto direto for significativamente mais curto ou não houver conexão viária, o sistema deve traçar o segmento direto e indicar ao jogador que há trecho fora de estrada.
- **Conta Suspensa ou Cargo Expirado Durante Sessão Ativa:** Um usuário banido ou cujo benefício temporário expirou não pode continuar realizando ações privilegiadas usando uma sessão aberta anteriormente.
- **Alternância Rápida de Consentimento:** Se o usuário aceitar, revogar e aceitar novamente cookies analíticos na mesma visita, os eventos da visita devem ser enviados uma única vez por interação, sem multiplicação.
- **Envio de Links ou Imagens Suspeitos:** Qualquer tentativa de enviar imagem com conteúdo que não corresponda ao formato declarado ou endereço que aponte para rede interna/local deve ser rejeitada antes da persistência.
- **Operações Destrutivas em Proxies Restritivos:** Fluxos de exclusão de conta ou remoção de itens administrativos não podem falhar quando intermediários de rede descartarem corpos de requisição em operações de remoção.

---

## 5. Impacto em LGPD, Direitos Autorais & Monetização

- **Dados Pessoais Envolvidos:** Dados cadastrais (`username`, `displayName`, e-mail, preferências), registros de sessão e histórico limitado de IP (máximo de 10 entradas), envios comunitários (dicas, vídeos, fotos, sugestões), votos registrados e histórico de cargos. Todos devem constar na exportação do titular (Art. 18) e ser apagados/anonimizados — inclusive em memória cache — na exclusão da conta.
- **Direitos Autorais / Marcas / Licenças:** Todo o catálogo respeita a atribuição `CC BY 4.0` (`gtadb.org and all contributors`) na página de créditos, utiliza exclusivamente ícones vetoriais originais próprios e exige validação de procedência e política de remoção (`DMCA / Notice & Takedown`) para mídias enviadas pela comunidade.
- **Regra VIP / Anúncios:** A exploração base do mapa, busca, checklist local/em conta e visualização de locais permanecem gratuitos. Recursos exclusivos de software para apoiadores VIP (como remoção de anúncios, rotas avançadas na nuvem ou vantagens operacionais configuráveis) nunca devem vender ativos de terceiros como produto próprio nem violar permissões definidas na configuração de cargos.

---

## 6. Fora de Escopo (Non-Goals)

- Redesenho visual completo da identidade gráfica atual (paleta Vice City e estrutura visual principal permanecem preservadas).
- Desenvolvimento de aplicativos móveis nativos dedicados nesta iniciativa (embora o contrato público/privado da plataforma continue preparando terreno para eles).
- Migração de provedor de nuvem ou mudança de topologia física de hospedagem.
- Alteração das diretrizes jurídicas das páginas legais existentes ou remoção da atribuição `CC BY 4.0`.

---

## 7. Pontos em Aberto (`[NEEDS CLARIFICATION]`)

- [x] **Decisão de Escopo Definida pelo Usuário (2026-11-27):** Esta entrega foca **100% em blindagem, refatoração estrutural, completude operacional de cadastros/moderação/administração, integridade relacional, melhoria de algoritmos e polimento integral sobre o que já existe** (US-01 a US-06), **sem adicionar novas funcionalidades de produto** nesta etapa. Todos os itens de evolução futura da **US-07** (acesso social externo, rotas na nuvem, modo offline, comparador visual antes/depois e ranking comunitário) ficam adiados para especificações dedicadas posteriores.
- [ ] `[NEEDS CLARIFICATION (Não-bloqueante para o plano técnico): Para dicas curtas da comunidade em marcadores, elas devem continuar sendo publicadas instantaneamente (com edição/exclusão pelo autor e moderação/denúncia posterior) ou passar por aprovação prévia para contas recém-criadas?]`
- [ ] `[NEEDS CLARIFICATION (Não-bloqueante para o plano técnico): Para fotos enviadas por usuários ("GTA VI" e "Flórida Real"), manter suporte a upload direto otimizado em armazenamento dedicado ou aceitar apenas endereços seguros verificados?]`

---

## 8. Critérios de Sucesso Mensuráveis

- [ ] **Zero falhas críticas P0 abertas:** Todos os bugs confirmados de roteamento, segurança de links/sessões, corrida de moderação, exposição de dados sensíveis e remoção incompleta na exclusão de conta resolvidos e verificados por testes.
- [ ] **Redução do carregamento inicial:** Eliminação do download duplicado do catálogo completo de marcadores ao abrir a página inicial do mapa.
- [ ] **100% de paridade bilíngue visível:** Navegação completa pelo mapa, rotas, contas, moderação e erros em `PT-BR` e `EN-US` sem textos misturados.
- [ ] **Completude CRUD validada:** Todas as operações essenciais de moderação, catálogo, cargos, preferências, sessões e votos funcionando de ponta a ponta com auditoria e paginação.
- [ ] **Cobertura automatizada contínua:** Suítes unitárias, de integração (banco e cache reais) e ponta-a-ponta (desktop e celular) executando automaticamente com 100% de aprovação antes de cada deploy.
