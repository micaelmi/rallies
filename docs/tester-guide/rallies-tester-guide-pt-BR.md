# Rallies V1 — Guia de Testes e Feedback (Português)

> **Links Rápidos (Acesse antes de começar)**
> - **URL do App:** [https://dev.playrallies.com](https://dev.playrallies.com)
> - **Formulário Final de Feedback (5 min):** [https://forms.gle/FXmi2P3Nqe8iqiYVA](https://forms.gle/FXmi2P3Nqe8iqiYVA)
> - **Contato Direto:** [micaelmiranda124@gmail.com](mailto:micaelmiranda124@gmail.com)

---

## Boas-Vindas e Regras de Ouro

Muito obrigado por ajudar a testar a primeira versão do **Rallies** — uma plataforma multilíngue feita para jogadores, clubes e organizadores de torneios de tênis de mesa!

Antes de começar, lembre-se de três regras de ouro:

1. **Quem está sendo testado é o app, não você.** Não existe clique errado. Se um botão estiver difícil de achar, uma palavra parecer confusa ou uma tela parecer lenta ou estranha, **isso é uma falha nossa que queremos corrigir**, nunca culpa sua.
2. **Teste como na vida real.** Use nomes reais de atletas, horários reais de treino e imagine um árbitro (ou quem estiver marcando) operando o placar durante a partida.
3. **Seja sincero(a) nos detalhes.** *"Achei legal"* ajuda pouco; já *"Eu esperava acontecer X quando toquei em Y, e fiquei perdido na etapa 2"* é ouro puro para melhorarmos o app.

### Escolha Sua Trilha de Testes

Você não precisa testar tudo de uma vez. Escolha a trilha que cabe no seu tempo:

| Trilha | Para quem é | Tempo Estimado | Missões Incluídas |
| :--- | :--- | :--- | :--- |
| **Trilha Rápida do Jogador** | Atletas casuais e competidores | **~10–15 min** | Missões **1–4** + **11** |
| **Trilha Completa do Organizador** | Donos de clube, técnicos e organizadores | **~25–35 min** | Todas as Missões **1–11** |

---

## Mapa Rápido de Navegação

- **No Computador:** Use a **barra lateral esquerda** retrátil (`App`, `Clubes`, `Eventos`, `Placar`, `Meu Perfil`, além de `Ligas`, `Torneios`, `Perfis`, `Histórico`, `Carteira`, `Suporte`) e o seletor de **Idioma (`EN` / `PT-BR`)** no rodapé da barra. No topo direito ficam o **Sino de Notificações**, seu **Saldo de Moedas** e sua **Foto de Conta**.
- **No Celular:** Use a **barra inferior** (`App`, `Clubes`, `Eventos`, `Placar`, `Meu Perfil`) para o dia a dia e toque no **botão `☰`** (topo direito) para abrir `Ligas`, `Torneios`, `Perfis`, `Histórico`, `Carteira`, `Suporte` e Idioma.

---

## Missão 1 — Primeiras Impressões e Placar Grátis
**Tempo estimado:** ~2 minutos · **Onde ir:** `/` (Página inicial, antes de entrar na conta)

- [ ] Abra a página inicial do Rallies no celular ou computador e observe a primeira tela por 20 segundos.
- [ ] Alterne entre **Português (`PT-BR`)** e **Inglês (`EN`)** na barra superior.
- [ ] Role a página para ver as prévias de **Próximos Eventos** e **Clubes em Destaque**.
- [ ] Chegue até a seção **PLACAR GRÁTIS**:
  - [ ] Toque em **Lado A** ou **Lado B** (`Toque para marcar +1`) para marcar pontos e observe o indicador de **Saque** alternar a cada 2 pontos (e a cada 1 ponto no **Vai a 2** / 10–10).
  - [ ] Jogue até 11 pontos (ou 2 de diferença) para ver os avisos de **Set Point**, **Match Point** e **Sets Concluídos**.
  - [ ] Teste **Desfazer -1**, o seletor **Melhor de** sets e **Reiniciar Demo**.

> **Reflita e Anote**
> - Em uma frase, o que você entendeu que o Rallies faz nos primeiros 10 segundos?
> - A demonstração do Placar Grátis pareceu clara e fácil de operar por um árbitro ou jogador durante uma partida?
> - Alguma parte da página inicial pareceu confusa ou poluída?

---

## Missão 2 — Cadastro, Cartão de Atleta e +50 Moedas Grátis
**Tempo estimado:** ~3 minutos · **Onde ir:** `Criar conta` → `/profiles/setup` → `/app`

- [ ] Clique em **Criar conta grátis** (ou **Criar conta** no topo) e faça seu cadastro de testador.
- [ ] Preencha o assistente de 3 etapas (**Complete seu cartão de atleta**):
  - [ ] **Etapa 1 — Handle do Jogador:** Escolha um nome de usuário único (`3–30` letras, números ou underlines), preencha seu **Nome de Exibição** e observe a verificação automática e a **Pré-visualização do Cartão**.
  - [ ] **Etapa 2 — Identidade Esportiva:** Selecione **Estilo de Empunhadura** (*Clássica / Shakehand*, *Caneta Chinesa* ou *Caneta Japonesa*), **Mão Dominante**, **Estilo de Jogo** (*Ofensivo*, *Allround* ou *Defensivo*), **Categoria** (ex.: `Absoluto`, `Sênior`, `SUB 19 M`), **Rating Oficial** (ou marque **Ainda não tenho rating oficial — Casual / Iniciante**), Biografia e Instagram opcional.
  - [ ] **Etapa 3 — Localização Principal:** Selecione País, Estado e Cidade e clique em **Publicar Cartão de Atleta**.
- [ ] Confirme o ganho de **+50 Moedas** por completar sua ficha e explore o painel **App** (`/app`).
- [ ] Em `/app`, digite uma cidade ou estado em **Região / localização preferida**, veja que fica salvo no navegador e confira **Eventos na sua região**, **Clubes para conhecer**, **Meus Clubes** e **Últimas dos meus clubes**.

> **Reflita e Anote**
> - Algum campo ou etapa do cadastro inicial gerou dúvida (por exemplo, Categoria ou Rating)?
> - Você percebeu a recompensa de **+50 Moedas**? Ela deu vontade de completar a ficha até o fim?
> - Na tela inicial `/app`, o que você quis clicar primeiro — e foi fácil encontrar?

---

## Missão 3 — Perfis de Jogadores, Busca e Privacidade
**Tempo estimado:** ~3 minutos · **Onde ir:** `Perfis` (`/profiles`) e `Meu Perfil` (`/profiles/me`)

- [ ] Abra **Perfis** (`/profiles`) e faça uma busca em **Fichas Públicas de Jogadores** por nome ou `@usuário`.
- [ ] Abra a ficha de outro jogador (se houver algum listado) e teste **Seguir** / **Deixar de seguir**, além de abrir as listas de **Seguidores** e **Seguindo**.
- [ ] Abra **Meu Perfil** (`/profiles/me`) e clique em **Editar Perfil**:
  - [ ] Adicione um rating oficial em **Ratings** (*CBTM*, *ITTF*, *Ratings Central*, *USATT*, *TTR* ou *Outro*) ou marque **Ainda não tenho rating oficial**.
  - [ ] Adicione uma conquista em **Melhores Resultados** (ex.: *Campeão Paulista Adulto, 2026*) e veja a pré-visualização.
  - [ ] Confira **Visibilidade do Perfil** (*Público para todos* vs. *Apenas colegas de clube*) e as opções **Importar automaticamente resultados de ligas e torneios** e **Exibir meus clubes e equipes no perfil público**.
  - [ ] Salve as alterações, teste **Compartilhar Perfil** e role até **Meus Clubes e Eventos**.

> **Reflita e Anote**
> - Sua Ficha de Atleta parece algo que você teria orgulho de compartilhar com amigos ou no Instagram? O que está faltando?
> - A diferença entre **Público para todos** e **Apenas colegas de clube** ficou clara e passou segurança?
> - Os sistemas de rating e conquistas fazem sentido para a sua realidade no tênis de mesa?

---

## Missão 4 — Placar ao Vivo, Transmissão Pública e Histórico
**Tempo estimado:** ~4 minutos · **Onde ir:** `Placar` (`/scoreboard`) → `Histórico` (`/profiles/history`)

- [ ] Abra **Placar** (`/scoreboard`). Inicie uma partida escolhendo **Simples (1v1)** ou **Duplas (2v2)**, **Melhor de Sets** (ex.: 3 ou 5) e os nomes dos lados. **Sessão Privada** já vem marcada por padrão (ao desmarcar, a transmissão pública é ativada na hora por **20 moedas**).
- [ ] Clique em **Iniciar Placar ao Vivo**:
  - [ ] Toque em cada lado para somar pontos (`+1`) e teste **Desfazer -1** (ou deslizar para baixo no celular), **Trocar Lados** e **Trocar Saque**.
  - [ ] Feche um set para ver a janela de confirmação — teste **Negar e Remover Último Ponto** uma vez e depois **Confirmar e Iniciar Próximo Set**.
- [ ] Teste a **Transmissão Pública** usando 20 das suas 50 Moedas grátis:
  - [ ] Clique em **Liberar Transmissão (20 moedas)** e confirme **Desbloquear por 20 Moedas** (ou inicie uma nova partida com **Sessão Privada** desmarcada).
  - [ ] Clique em **Copiar Link de Espectador** e abra esse link em uma **aba anônima** (não precisa ter conta para assistir!) ou em outro dispositivo.
  - [ ] Marque alguns pontos na tela principal e confirme que o modo espectador atualiza ao vivo!
- [ ] Conclua a partida (ou clique em **Encerrar Partida**) e abra **Histórico** (`/profiles/history`) para verificar se o jogo ficou salvo.

> **Reflita e Anote**
> - Imagine um árbitro (ou alguém marcando a partida) operando o placar em um jogo rápido: os botões têm bom tamanho e a confirmação de set ajuda ou atrapalha?
> - A diferença entre **Sessão Privada** e **Transmissão Pública (20 moedas)** ficou clara?
> - Jogadores, técnicos ou familiares usariam esse link de espectador durante um torneio?

---

## Missão 5 — Carteira de Moedas e Pagamento de Teste (Stripe)
**Tempo estimado:** ~3 minutos · **Onde ir:** `Carteira` (`/wallet`)

> **Modo de Teste — Nenhum Valor Real Será Cobrado!**
> Durante os testes do Rallies, os pagamentos usam o **Modo Sandbox / Teste do Stripe**. Nunca digite seu cartão real. Use apenas os dados de cartão de teste abaixo.

Você vai precisar de moedas de teste extras para criar clubes pagos, eventos, torneios e ligas nas Missões 6 a 9. Vamos recarregar sua Carteira com o cartão fictício:

- [ ] Abra **Carteira** (`/wallet`) e confira seu **Saldo Atual** e os 4 pacotes disponíveis (escolha **qualquer um** para testar a compra!):
  - **Saque Inicial** — **100 Moedas** (`Avulso` — `R$ 15,00`)
  - **Topspin Pack** — **350 Moedas** (`Avulso` — `R$ 42,00`, `-20%`)
  - **Smash de Ouro** — **800 Moedas** (`Avulso` — `R$ 80,00`, `-33%`)
  - **Passe Lendário** — **500 Moedas/mês** (`Assinatura` — `R$ 45,00/mês`, `-40%`)
- [ ] Clique em **Selecionar Pacote** no pacote que quiser testar para abrir o formulário **Finalizar Pagamento**.
- [ ] Como estamos no **Modo de Teste do Stripe**, observe o **botão do Stripe no canto inferior direito** ao abrir o formulário — por ele você consegue testar/simular diferentes opções e resultados de pagamento (aprovado, recusado, etc.). Se preferir, também pode preencher o cartão de teste `4242 4242 4242 4242` (validade futura como `12/28`, CVC `123`, nome/CEP fictícios).
- [ ] Envie o pagamento e aguarde alguns segundos até aparecer **Confirmando pagamento e atualizando seu saldo...** → **Pagamento confirmado!**. Confira se o saldo no topo e o **Histórico de Transações** atualizaram corretamente.
- [ ] *(Teste opcional)* Simule uma recusa pelo botão de teste do Stripe (ou cartão `4000 0000 0000 0002`) e veja se a mensagem de recusa é clara.

> **Reflita e Anote**
> - O fluxo de pagamento pareceu simples e confiável? Ficou claro para que servem as Moedas Rallies?
> - Após finalizar, o saldo atualizou rápido sem deixar você na dúvida?
> - Os 4 pacotes e preços em reais parecem equilibrados para jogadores e organizadores?

---

## Missão 6 — Clubes, Horários de Treino e Avisos
**Tempo estimado:** ~4 minutos · **Onde ir:** `Clubes` (`/clubs`)

- [ ] Em **Descobrir Clubes de Tênis de Mesa**, teste os filtros por **nome do clube** e **cidade, estado ou país**.
- [ ] Abra um clube existente e visite **Visão Geral**, **Avisos**, **Chat**, **Localização** e **Membros do Clube**. Confira se o histórico do chat fica oculto antes de clicar em **Solicitar Entrada** e enquanto o pedido aguarda aprovação.
- [ ] Como membro ativo, envie `<b>Treino?</b>` no **Chat**. Confira se as tags aparecem como texto. Peça a outro membro que acompanhe a chegada da mensagem e sua exclusão sem atualizar a página.
- [ ] Volte para `/clubs`, clique em **Criar Clube** (abre a página dedicada `/clubs/create`) e complete o assistente de 3 etapas:
  - [ ] **Etapa 1 — Dados do Clube:** Envie um Logo (ou escolha *Criar sem um logo*), defina **Imagem** ou **Cor** de capa, texto, contatos/Instagram/preços e cadastre pelo menos 1 faixa em **Horários de Treino** (Dia, Início, Fim e descrição opcional).
  - [ ] **Etapa 2 — Endereço:** Preencha País, Estado, Cidade, Rua/Número e link do Maps *(Dica: teste preencher um **CEP** brasileiro para ver o preenchimento automático pelo ViaCEP!)*.
  - [ ] **Etapa 3 — Plano:** Compare **Grátis** (`0 moedas` · até 5 membros), **Padrão** (`250 moedas/mês` · até 35 membros) e **Super** (`600 moedas/mês` · até 150 membros + visibilidade extra). Escolha **Grátis** ou **Padrão** (usando suas moedas de teste) e clique em **Finalizar**.
- [ ] Dentro do seu clube criado:
  - [ ] Vá em **Avisos** → abra o formulário recolhível de avisos, publique um aviso (*Somente Membros* ou *Público*), teste **Fixar** (máx. 3) e **Notificar membros ativos**.
  - [ ] Teste **Editar Clube**, abra a aba exclusiva do dono **Plano** (upgrades, downgrades agendados e próxima cobrança), confira os controles em **Membros do Clube** (*Aceitar / Recusar*, *Promover a Admin / Rebaixar / Remover*) e observe a opção de **Desativar Clube**.

> **Reflita e Anote**
> - Se alguém novo procurasse seu clube hoje, a página mostraria tudo o que importa (horários, valores, endereço, contato)?
> - O editor de **Horários de Treino** foi fácil de preencher na sua tela?
> - Os limites dos 3 planos (5 / 35 / 150 membros) combinam com os clubes que você conhece?

---

## Missão 7 — Marketplace de Eventos e Divulgação
**Tempo estimado:** ~4 minutos · **Onde ir:** `Eventos` (`/events`) → `Criar Evento` (`/events/create`)

- [ ] Em **Eventos** (`/events`), navegue pelas seções **Eventos Impulsionados**, **Próximos Eventos**, **Acontecendo Agora** e **Eventos Encerrados**, e teste os filtros por **nome**, **localização** e **tags**.
- [ ] Clique em **Criar Evento** (`/events/create`):
  - [ ] Envie uma **Imagem de Capa (Banner)** horizontal, preencha Título, Descrição, Tags, Endereço/Local, Datas de Início e Término, Link do Google Maps e Site / Link de Inscrição.
  - [ ] Em **Contato e WhatsApp (Opcional)**, informe um telefone com DDD/DDI e ative **Chamar no WhatsApp** com uma mensagem padrão.
- [ ] Clique em **Salvar Rascunho e Continuar** (gratuito!).
- [ ] Revise o custo e clique em **Publicar Evento (80 Moedas)** — e, se quiser, teste **Impulsionar Evento (150 Moedas)** (7 dias de destaque *Impulsionado*).
- [ ] Abra a página do evento publicado e teste **Abrir no Google Maps** e **Chamar no WhatsApp**.

> **Reflita e Anote**
> - Como atleta procurando um torneio para jogar, foi fácil filtrar e achar eventos interessantes?
> - Como organizador, salvar como rascunho antes de gastar **80 Moedas** para publicar passou segurança?
> - O botão **Chamar no WhatsApp** ajuda no dia a dia das inscrições?

---

## Missão 8 — Torneios Independentes, Chaves e Card de Pódio
**Tempo estimado:** ~5 minutos · **Onde ir:** `Torneios` (`/tournaments`)

- [ ] Abra **Torneios** (`/tournaments`), veja os torneios públicos e clique em **Criar Torneio**.
  - *(Obs.: Criar um torneio independente custa **150 Moedas** e já inclui até **3 categorias**; categorias extras custam **25 Moedas** cada dentro de 7 dias após a data de início.)*
- [ ] Preencha nome, local, data de início, visibilidade e categoria inicial (`Simples` ou `Duplas`) e crie o torneio.
- [ ] Dentro do torneio, teste adicionar uma 2ª categoria (inclusa grátis até 3) e siga o assistente **Configuração da Categoria**:
  - [ ] **1. Formato e Regras de Sets:** Escolha *Fase de Grupos + Mata-Mata*, *Eliminatória Simples* ou *Apenas Grupos*, critério de sorteio (*Cabeças de Chave — Serpentina + Proteção de Clube* ou *Sorteio Aleatório*), quantidade de sets por fase e **Disputa de 3º Lugar**. Clique em **Salvar Formato e Regras**.
  - [ ] **2. Participantes e Cabeças:** Cadastre 4 a 8 atletas (testando vincular um `@usuário` real, clube ou cabeça de chave) e clique em **Salvar Inscritos**.
  - [ ] **3. Revisar e Sortear:** Clique em **Gerar Grupos / Chave**.
- [ ] Simule a disputa até o fim:
  - [ ] Abra jogos dos grupos para lançar parciais (teste também definir **Mesa** / **Horário**, marcar **W.O.** ou clicar em **Abrir Placar ao Vivo** → **Sincronizar Placar Finalizado**).
  - [ ] Ao concluir os grupos, resolva eventual desempate manual e clique em **Confirmar e Iniciar Mata-Mata** / **Gerar Chave Eliminatória**.
  - [ ] Na **Chave Eliminatória**, teste os botões **Zoom - / 100% / Zoom +** e **Buscar Atleta**, lance os placares até a Final e clique em **Finalizar Torneio**.
- [ ] Clique em **Compartilhar Pódio**: alterne entre **Post (4:5)** e **Story (9:16)** e teste **Baixar PNG** e **Copiar Link**.

> **Reflita e Anote**
> - As 3 etapas para montar a chave fizeram sentido, ou você travou em algum momento pensando no próximo passo?
> - Os grupos e a chave eliminatória ficaram fáceis de ler no celular e no computador?
> - Olhando o card PNG gerado em **Compartilhar Pódio**, você postaria isso no WhatsApp ou Instagram Stories após um torneio?

---

## Missão 9 — Ligas e Rankings por Etapas
**Tempo estimado:** ~5 minutos · **Onde ir:** `Ligas` (`/leagues`)

- [ ] Abra **Ligas** (`/leagues`) e explore uma liga pública (se houver): alterne Temporada, Etapa e Categoria, veja o **Pódio Top 3**, busque por atleta/clube, toque em uma linha para expandir os pontos por etapa e leia os **Critérios de Desempate da Temporada**.
- [ ] Em `/leagues`, clique em **Criar Liga** (**300 Moedas** pelos primeiros 30 dias), preencha nome, descrição e temporada inicial e crie a liga.
- [ ] Abra a aba **Painel do Organizador** dentro da sua liga:
  - [ ] Adicione uma **Categoria** (código, nome, Individual/Duplas e opção *Concorre a premiação anual*).
  - [ ] Em **Elenco de Jogadores**, cadastre 2–3 atletas (testando buscar `@username` para convidar/vincular um perfil real) e conheça a ferramenta **Mesclar Atletas Duplicados**.
  - [ ] Crie uma **Etapa do Torneio** (**150 Moedas**) no modo **Lançamento Manual de Resultados** ou **Chave e Grupos Automáticos**.
  - [ ] Lance e clique em **Publicar Resultados e Atualizar Ranking**, depois volte na aba **Classificação** para ver o pódio e a tabela atualizados na hora!

> **Reflita e Anote**
> - A diferença entre **Eventos** (divulgação/calendário), **Torneios** (campeonato único) e **Ligas** (ranking contínuo por etapas) ficou clara para você?
> - O que no **Painel do Organizador** você achou mais útil, e o que pareceu trabalhoso demais?
> - O **Pódio Top 3** e a tabela expansível por etapa foram fáceis de entender?

---

## Missão 10 — Sino e Caixa de Notificações
**Tempo estimado:** ~2 minutos · **Onde ir:** Ícone de Sino no topo → `Notificações` (`/notifications`)

- [ ] Clique no ícone de **Sino** no canto superior direito e clique em **Ver todas** para abrir `/notifications`.
- [ ] Alterne entre os filtros **Todas** e **Não lidas**.
- [ ] Se você tiver convites de liga/torneio, pedidos de clube, comunicados ou novos seguidores (ou testar com uma segunda conta), experimente **Aceitar / Recusar**, **Aprovar / Recusar**, **Marcar como lida**, **Marcar todas como lidas** e **Dispensar**.

> **Reflita e Anote**
> - As notificações apareceram onde e quando você esperava?
> - Os textos deixam claro o que vai acontecer antes de você clicar em **Aceitar** ou **Aprovar**?

---

## Missão 11 — Suporte e Portal de Feedback no App
**Tempo estimado:** ~2 minutos · **Onde ir:** `Suporte` (`/support`)

- [ ] Abra **Suporte** (`/support`).
- [ ] Escolha um **Tipo de Solicitação** (**Feedback**, **Sugestão de Recurso** ou **Pedido de Ajuda**), escreva um **Assunto** breve e uma **Mensagem** com impressões reais do seu teste e clique em **Enviar Chamado**.
- [ ] Confira se o chamado aparece em **Meus Chamados** com o status **Aberto**.
- [ ] *(Opcional)* Crie um chamado de teste e clique em **Cancelar envio / Remover** → **Confirmar Remoção** para verificar o cancelamento.

> **Reflita e Anote**
> - Se acontecesse um problema no meio de um torneio real, você usaria esta tela para falar com a equipe?
> - Faltou algum recurso útil neste formulário (como anexar print ou escolher uma categoria do erro)?

---

## Checagens Rápidas Extras (~2 minutos)

- [ ] **Uso no Celular:** Se você testou mais no computador, abra 2 ou 3 telas (como **Placar** e **Torneios**) no celular para testar o tamanho dos botões e a rolagem.
- [ ] **Troca de Idioma:** Alterne entre `PT-BR` e `EN` em páginas cheias de texto (como Clubes ou Ligas) e veja se apareceu algo sem tradução ou estranho.

---

## Fórmula Simples para Reportar Erros (3 Linhas)

Sempre que algo quebrar ou agir de forma estranha, envie um **Pedido de Ajuda** em `/support` (ou no formulário final) usando estas 3 linhas:

1. **O que tentei fazer:** *(ex.: "Cliquei em Publicar Resultados na Etapa 1 usando o Safari no iPhone")*
2. **O que eu esperava:** *(ex.: "Esperava ver o pódio atualizado")*
3. **O que realmente aconteceu:** *(ex.: "Apareceu um aviso vermelho e não salvou" + mande um print se puder)*

---

## Envie Seu Feedback Final (2 Passos Simples)

1. **Dentro do App (`/support`):** Envie bugs pontuais, erros de texto ou sugestões diretamente na página de **Suporte e Feedback**.
2. **Formulário Final de 5 Minutos:** Abra [https://forms.gle/FXmi2P3Nqe8iqiYVA](https://forms.gle/FXmi2P3Nqe8iqiYVA) para responder a 5 perguntas rápidas de fechamento:
   - Nota geral (1–5) e se você recomendaria o Rallies para o seu clube;
   - Qual foi seu **recurso ou momento favorito**;
   - Qual foi a parte **mais confusa ou frustrante**;
   - Qual **idioma** (`PT-BR` / `EN`) e **dispositivo** (celular / computador) você usou;
   - **Pergunta da Varinha Mágica:** *Se você pudesse mudar, consertar ou criar apenas UMA coisa para o Rallies virar indispensável no seu dia a dia de tênis de mesa, o que seria?*

**Obrigado por ajudar a construir o Rallies desde o primeiro dia!**
