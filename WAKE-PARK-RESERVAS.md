# Reservas do Wake Park 2D (vai e vem)

Este documento resume a implementação em homologação e o que falta fazer para ativar reservas reais no site oficial.

## O que foi criado

- **Site (`#espaco/wake-park`):** fluxo de 4 passos (1 Horário → 2 Seus dados → 3 Termo de ciência → 4 Confirmar) com emissão de voucher (`WK-XXXXXX`), botão copiar, imprimir/salvar e download `.ics`. A pista **Full Cable** aparece como **Próxima fase**, sem reserva.
- **Painel (`/admin.html` → aba "Wake Park · Reservas"):** visualização de reservas, status do termo (versão, data/hora e assinante), confirmar/cancelar, bloqueio de dia inteiro ou horário, configuração de dias/horários/vagas/preço/instruções, gestão de versões do termo e aviso sobre o Google Agenda.
- **Banco (`supabase-wake-park.sql`):** migração idempotente com tabelas protegidas por RLS, sem leitura pública de dados pessoais, e RPCs `SECURITY DEFINER` com lock transacional (`pg_advisory_xact_lock`) contra duplicidade de vagas.
- **Google Agenda (`api/wake-agenda.js`):** sincroniza **somente horário e código** (`Wake 2D · WK-XXXXXX`). Nunca envia nome, CPF, nascimento, WhatsApp ou e-mail. Vem **desligada** por padrão.

## Segurança de homologação

Enquanto estiver em homologação:
- `dist/wake/config.js` mantém `modo: 'demo'` (dados fictícios em `localStorage`), `ambiente: 'homologacao'`, `liberadoProducao: false` e `agendaGoogle: false`.
- Mesmo que o código chegue à `main` antes da liberação, nos hosts de produção (`parque-novo-mt.vercel.app`, `parquenovomt.com`, `www.parquenovomt.com`) a página exibe apenas **"Reservas em breve"**.
- Nenhuma cobrança é ativada.

## Como ativar no Supabase (após aprovação)

1. Abra o **SQL Editor** do projeto Supabase do parque (`ogsgkwskdrunpnjzcsqz`).
2. Execute o conteúdo de `supabase-wake-park.sql` (pode rodar mais de uma vez com segurança).
3. Cadastre os usuários da equipe na tabela `public.site_admins` (se ainda não estiverem lá).
4. Em `dist/wake/config.js`, mude:
   - `modo: 'supabase'`
   - `ambiente: 'producao'`
   - `liberadoProducao: true` (somente quando estiver pronto para receber reservas reais).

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

## Pendências antes de ir para produção

- **Jurídico / Operação:** fornecer o texto definitivo do Termo de Ciência de Risco e publicar como nova versão no painel (substituindo `MINUTA-HOMOLOG-01`).
- **LGPD:** validar o aviso de privacidade definitivo e definir o prazo de retenção dos dados pessoais.
- **Pagamento:** definir o meio de cobrança (PIX, cartão, pagamento presencial no check-in etc.).
- **Google Agenda:** criar o calendário exclusivo e a service account.
- **Liberação:** rodar `supabase-wake-park.sql`, conferir o fluxo no ambiente real e só então ativar `liberadoProducao: true`.
