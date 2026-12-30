# Reservas do Wake Park (Lago 2D)

## Endereços

- `/wake-park`: reserva (cadastro, carrinho, cupom, termo, pagamento, QR Code).
- `/instrutor`: check-in da equipe na beira do lago.
- `/admin` > **Wake Park · Reservas**: painel do parque.
- `/wake-teste`: só demonstração, com dados fictícios no navegador. Não fala com o banco.

No domínio oficial (parquenovomt.com) nada disso aparece: o `middleware.js` só libera o Natal.

## Banco

1. `supabase-wake-park.sql` (etapa 1) e depois `supabase-wake-park-2.sql` (etapa 2), no SQL Editor do projeto `ogsgkwskdrunpnjzcsqz`. Os dois podem rodar mais de uma vez.
2. A etapa 2 guarda uma cópia das tabelas da etapa 1 no esquema `wake_copia`, fora da API, antes de mudar qualquer coisa. Ela só acrescenta.
3. `supabase-wake-park-2-desfazer.sql` volta atrás sem apagar dados.

## Regras que o banco garante

- Fechado, só reserva quem tem **link de teste** (criado no painel, em Acessos). Pedido de teste nasce marcado como teste.
- Preço, desconto, vaga, dia, antecedência e idade são calculados no banco. A tela só mostra.
- Hora compartilhada: até 3 pessoas. Hora exclusiva: só entra se o horário estiver vazio, e fecha o horário.
- Vaga fica guardada 15 minutos esperando o pagamento. Passou, volta sozinha para a agenda.
- CPF sozinho não abre cadastro: aparelho novo pede CPF, nascimento e celular. Cinco erros travam por 15 minutos.
- Instrutor entra por convite de uso único, por aparelho. Vê nome, horário e se é menor. Não vê CPF, telefone, e-mail nem valores. O acesso pode ser cortado no painel.
- Check-in exige documento, termo assinado, colete e capacete, e o responsável quando for menor. Só no dia da reserva (reserva de teste aceita qualquer dia).
- Tudo que a equipe e o instrutor fazem fica em `wake_eventos`.

## O que o banco recusa ao abrir ao público

Abrir só funciona quando os cinco pontos estiverem prontos: termo definitivo, aviso de privacidade definitivo, valor da hora exclusiva confirmado, pagamento de verdade ligado (`wake_config.pagamento_modo`) e reservas de teste apagadas.

## Falta fazer

- **Pagamento (Asaas):** hoje é simulado e só funciona em teste. Falta a chave da conta e a função que cria a cobrança e recebe a confirmação. A chave fica nas variáveis da Vercel, nunca no site.
- **Aviso automático:** o site não manda e-mail nem WhatsApp de confirmação. O cliente vê o QR Code na tela e pode mandar para o próprio WhatsApp.
- **Regras:** cancelamento, chuva, falta e reembolso.
- **Jurídico:** termo, aviso de privacidade e prazo de guarda dos dados.
- **Supabase:** no plano grátis o projeto pausa depois de 7 dias sem uso. Resolver antes de abrir.

## Google Agenda (opcional, desligado)

`api/wake-agenda.js` manda só horário e código. Para ligar: calendário exclusivo compartilhado com uma service account, variáveis `WAKE_GCAL_ENABLED`, `WAKE_GCAL_ID`, `GOOGLE_SA_EMAIL`, `GOOGLE_SA_KEY`, `SUPABASE_URL` e `SUPABASE_ANON_KEY` na Vercel, e `agendaGoogle: true` em `dist/wake/config.js`.
