# Rallies V1 — Feedback Survey Blueprint & Tester Invite Kit

Use this document to set up your external wrap-up survey (in **Google Forms** or **Tally.so**), invite testers via WhatsApp or email, and keep the PDF guides in sync whenever your links change.

---

## 1. Before You Send the PDFs (2-Minute Setup)

1. Create your feedback form using the blueprint in **Section 2** (takes ~5 minutes in Google Forms or Tally).
2. Open both Markdown guides:
   - `docs/tester-guide/rallies-tester-guide-en.md`
   - `docs/tester-guide/rallies-tester-guide-pt-BR.md`
3. Replace the three placeholders at the top (and the survey placeholder at the bottom):
   - `[INSERT APP URL HERE — e.g., https://rallies.app]` / `[INSIRA A URL DO APP AQUI — ex.: https://rallies.app]`
   - `[INSERT GOOGLE FORMS / TALLY LINK HERE]` / `[INSIRA O LINK DO GOOGLE FORMS / TALLY AQUI]`
   - `[INSERT YOUR EMAIL OR WHATSAPP HERE]` / `[INSIRA SEU E-MAIL OU WHATSAPP AQUI]`
4. Rebuild the branded PDFs from the project root:
   ```bash
   node docs/tester-guide/build-pdfs.mjs
   ```
   This regenerates:
   - `docs/tester-guide/rallies-tester-guide-en.pdf`
   - `docs/tester-guide/rallies-tester-guide-pt-BR.pdf`

---

## 2. Google Forms / Tally Survey Blueprint

Keep the survey under **5 minutes**. A short form with clear, specific prompts gets 3x more replies than a 30-question form.

### Version A — English Survey (`Rallies V1 — Tester Feedback`)

**Form Description:**
> Thank you for testing Rallies V1! Your honest impressions help us turn this into the best platform for table tennis players, clubs, and organizers. You don't need to be technical — if something confused you, tell us!

1. **Which track did you test?** *(Multiple Choice — Required)*
   - Quick Player Track (Missions 1–4 + 11)
   - Full Organizer Track (All Missions 1–11)
   - Just explored freely without following the guide

2. **What device & language did you mostly use?** *(Checkboxes — Required)*
   - Phone / Mobile browser
   - Desktop / Laptop browser
   - English (`EN`)
   - Portuguese (`PT-BR`)

3. **How would you describe your table tennis role?** *(Multiple Choice — Optional)*
   - Casual / recreational player
   - Competitive / league player
   - Club owner / coach
   - Tournament or league organizer

4. **Overall, how easy was it to understand and use Rallies?** *(Linear Scale 1–5 — Required)*
   - `1` = Very confusing · `5` = Super intuitive

5. **How likely are you to use Rallies or recommend it to your club/teammates once it launches?** *(Linear Scale 1–5 — Required)*
   - `1` = Probably wouldn't use it · `5` = Would definitely use it

6. **Rate the areas you tried** *(Multiple Choice Grid — Rows: Landing & Free Scoreboard, Onboarding & Profile Card, Live Scoreboard & Broadcast, Clubs, Events, Tournaments & Brackets, Leagues, Wallet & Test Checkout, Notifications, Support; Columns: Loved it / Good / Confusing / Didn't test)*

7. **What was your FAVORITE feature or moment in Rallies?** *(Long Text — Required)*
   - *Helper text:* "What made you smile or think 'my club really needs this'?"

8. **What was the MOST CONFUSING, awkward, or frustrating part?** *(Long Text — Required)*
   - *Helper text:* "Even tiny things count — unclear labels, too many clicks, slow screens, or mobile layout quirks."

9. **Did you run into any bugs or broken things?** *(Long Text — Optional)*
   - *Helper text:* "3-line formula: (1) What you tried, (2) What you expected, (3) What actually happened."

10. **The Magic Wand Question:** *If you could change, fix, or add just ONE thing to make Rallies indispensable for your table tennis routine, what would it be?* *(Long Text — Required)*

11. **Your name or `@username` on Rallies** *(Short Text — Optional)*
    - *Helper text:* "Only if you'd like us to follow up or thank you in early-supporter credits!"

---

### Version B — Portuguese Survey (`Rallies V1 — Feedback dos Testadores`)

**Descrição do Formulário:**
> Muito obrigado por testar o Rallies V1! Suas impressões sinceras ajudam a transformar o app na melhor plataforma para jogadores, clubes e organizadores de tênis de mesa. Não precisa ser da área de tecnologia — se algo deixou você em dúvida, conte para nós!

1. **Qual trilha você testou?** *(Múltipla escolha — Obrigatória)*
   - Trilha Rápida do Jogador (Missões 1–4 + 11)
   - Trilha Completa do Organizador (Todas as Missões 1–11)
   - Explorei livremente sem seguir o guia

2. **Qual dispositivo e idioma você mais usou?** *(Caixas de seleção — Obrigatória)*
   - Celular
   - Computador / Notebook
   - Português (`PT-BR`)
   - Inglês (`EN`)

3. **Qual é o seu perfil principal no tênis de mesa?** *(Múltipla escolha — Opcional)*
   - Jogador casual / recreativo
   - Atleta competidor / de liga
   - Dono(a) de clube / técnico(a)
   - Organizador(a) de torneios ou ligas

4. **No geral, quão fácil foi entender e usar o Rallies?** *(Escala linear 1–5 — Obrigatória)*
   - `1` = Muito confuso · `5` = Muito intuitivo

5. **Qual a chance de você usar o Rallies ou recomendar para seu clube/amigos quando lançar?** *(Escala linear 1–5 — Obrigatória)*
   - `1` = Provavelmente não usaria · `5` = Com certeza usaria

6. **Avalie as áreas que você testou** *(Grade de múltipla escolha — Linhas: Página Inicial e Placar Grátis, Cadastro e Cartão de Atleta, Placar ao Vivo e Transmissão, Clubes, Eventos, Torneios e Chaves, Ligas, Carteira e Pagamento Teste, Notificações, Suporte; Colunas: Adorei / Bom / Confuso / Não testei)*

7. **Qual foi o seu recurso ou momento FAVORITO no Rallies?** *(Texto longo — Obrigatória)*
   - *Texto de apoio:* "O que fez você pensar 'meu clube precisa disso'?"

8. **Qual foi a parte MAIS CONFUSA, travada ou frustrante?** *(Texto longo — Obrigatória)*
   - *Texto de apoio:* "Detalhes pequenos também valem: palavras difíceis, cliques demais, tela apertada no celular, etc."

9. **Você encontrou algum bug ou erro?** *(Texto longo — Opcional)*
   - *Texto de apoio:* "Fórmula em 3 linhas: (1) O que tentou fazer, (2) O que esperava, (3) O que aconteceu."

10. **Pergunta da Varinha Mágica:** *Se você pudesse mudar, consertar ou criar apenas UMA coisa para o Rallies virar indispensável no seu tênis de mesa, o que seria?* *(Texto longo — Obrigatória)*

11. **Seu nome ou `@usuário` no Rallies** *(Texto curto — Opcional)*
    - *Texto de apoio:* "Apenas se quiser que a gente responda ou agradeça nos créditos iniciais!"

---

## 3. Ready-to-Send Tester Invite Messages

### WhatsApp / DM Invite — English

> Hey! I just launched the first test version of **Rallies**, a new app I'm building for table tennis players, clubs, and tournaments (live mobile scoreboard, player cards, club pages, brackets, and league rankings).
>
> Could you spend **10–15 minutes** playing around with it as a normal user and tell me what feels awesome vs. what feels confusing?
>
> - **App:** https://dev.playrallies.com
> - **Tester Guide (PDF attached):** Follow the *Quick Player Track* (or *Full Organizer Track* if you run clubs/tournaments).
> - **Final Feedback (5 min):** https://forms.gle/FXmi2P3Nqe8iqiYVA — and you can also send bugs/ideas straight inside the app's **Support** tab!
>
> Note: The Wallet uses **Stripe Test Mode** (use the Stripe test button in the bottom-right corner of the checkout form, or card `4242 4242 4242 4242`), so zero real money is ever charged. Thanks a ton for helping shape V1!

### WhatsApp / DM Invite — Português (Brasil)

> E aí! Acabei de colocar no ar a primeira versão de testes do **Rallies**, uma plataforma que estou criando para o tênis de mesa (placar ao vivo no celular, ficha de atleta, páginas de clubes, chaves de torneio e rankings de ligas).
>
> Você consegue tirar **10 a 15 minutinhos** para testar como usuário normal e me dizer o que achou legal e o que ficou confuso?
>
> - **App:** https://dev.playrallies.com
> - **Guia de Testes (PDF em anexo):** É só seguir a *Trilha Rápida do Jogador* (ou a *Trilha Completa do Organizador* se você organiza torneios/clubes).
> - **Formulário Final (5 min):** https://forms.gle/FXmi2P3Nqe8iqiYVA — e você também pode mandar sugestões ou bugs direto na aba **Suporte** dentro do app!
>
> Obs.: A Carteira está em **Modo de Teste do Stripe** (use o botão de simulação do Stripe no canto inferior direito do formulário ou o cartão `4242 4242 4242 4242`), então nada é cobrado de verdade. Valeu demais pela ajuda!
