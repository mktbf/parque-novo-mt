# Reservas do Wake Park 2D (vai e vem)

Este documento resume a implementação em homologação e o que falta fazer para ativar reservas reais no site oficial.

## O que foi criado

- **Site (`#espaco/wake-park`):** fluxo de 4 passos (1 Horário → 2 Seus dados → 3 Termo de ciência → 4 Confirmar) com emissão de voucher (`WK-XXXXXX`), botão copiar, imprimir/salvar e download `.ics`. A pista **Full Cable** aparece como **Próxima fase**, sem reserva.
- **Painel (`/admin.html` → aba "Wake Park · Reservas"):** visualização de reservas, status do termo (versão, data/hora e assinante), confirmar/cancelar, bloqueio de dia inteiro ou horário, configuração de dias/horários/vagas/preço/instruções, gestão de versões do termo e aviso sobre o Google Agenda.
- **Banco (`supabase-wake-park.sql`):** migração idempotente com tabelas protegidas por RLS, sem leitura pública de dados pessoais, e RPCs `SECURITY DEFINER` com lock transacional (`pg_advisory_xact_lock`) contra duplicidade de vagas.
- **Google Agenda (`api/wake-agenda.js`):** sincroniza **somente horário e código** (`Wake 2D · WK-XXXXXX`). Nunca envia nome, CPF, nascimento, WhatsApp ou e-mail. Vem **desligada** por padrão.

## Abrir e fechar as reservas

- As reservas nascem **fechadas**. Quem abre e fecha é a equipe, em `/admin.html` > **Wake Park · Reservas** > **Abrir reservas ao público**.
- A trava é do banco (`wake_config.aberto`), não da tela: fechado, `wake_reservar` recusa qualquer pessoa que não seja da equipe (`WAKE_FECHADO`).
- Fechado, o público vê "Reservas em breve". Quem está logado no painel vê o formulário em `#espaco/wake-park` e pode testar; essas reservas ficam marcadas como **teste** e saem pelo botão "Apagar de teste".
- O banco não deixa abrir enquanto o termo vigente ou o aviso de privacidade forem provisórios.
- `/wake-teste` continua sendo só demonstração, com dados fictícios no navegador.

## Banco

1. Rodar `supabase-wake-park.sql` no SQL Editor do projeto `ogsgkwskdrunpnjzcsqz` (pode rodar mais de uma vez).
2. Usuários da equipe ficam em `public.site_admins`.

## Como ativar o Google Agenda (opcional)

1. Crie um calendário exclusivo da operação no Google Agenda e anote o **ID do calendário**.
2. Crie uma **service account** no Google Cloud com acesso à API Calendar e compartilhe o calendário apenas com o e-mail dessa service account (permissão de edição).
3. Configure as variáveis de ambiente na Vercel:
   - `WAKE_GCAL_ENABLED=true`
   - `WAKE_GCAL_ID=<id do calendário>`
   - `GOOGLE_SA_EMAIL=<e-mail da service account>`
   - `GOOGLE_SA_KEY=<chave privada PEM com \n>`
   - `SUPABASE_URL=https://ogsgkwskdrunpnjzcsqz.supabase.co`
   - `SUPABASE_ANON_KEY=<chave publishable do projeto>`
4. Em `dist/wake/config.js`, mude `agendaGoogle: true`.

## Pendências antes de abrir ao público

- **Jurídico:** termo definitivo e aviso de privacidade definitivo, com prazo de guarda. Os dois se trocam pelo painel.
- **Operação:** quem confirma as reservas e por qual WhatsApp. O painel tem o botão WhatsApp com a mensagem pronta; o envio é manual.
- **Pagamento:** definir se cobra antes ou na chegada.
- **Supabase:** no plano grátis o projeto pausa por pouco uso. Resolver antes de abrir.
- **Google Agenda (opcional):** calendário exclusivo e service account.
