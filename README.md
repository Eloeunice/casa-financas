# CASA. — Finanças Domésticas

Sistema web de gestão financeira doméstica compartilhada para 2 pessoas.

## Stack

- **Backend**: NestJS 11 + TypeScript + TypeORM + PostgreSQL
- **Frontend**: React 18 + Vite + TypeScript + Chart.js
- **Auth**: JWT + Google OAuth
- **Infra**: Docker Compose

---

## Iniciar (recomendado)

Execute o script na raiz do projeto. Ele sobe o banco, instala dependências e abre o app automaticamente:

```powershell
powershell -ExecutionPolicy Bypass -File iniciar.ps1
```

> Requer Docker Desktop rodando.

Acesse em **http://localhost:5173**

---

## Iniciar manualmente

```bash
# 1. Sobe apenas o banco no Docker
docker compose up postgres -d

# 2. Backend (novo terminal)
cd backend
npm install
npm run start:dev

# 3. Frontend (outro terminal)
cd frontend
npm install
npm run dev
```

---

## Subir tudo com Docker

```bash
# 1. Copie as variáveis de ambiente
cp .env.example .env

# 2. Edite o .env com suas credenciais

# 3. Suba tudo
docker compose up -d --build

# Acesse em http://localhost:8080
```

---

## Variáveis de Ambiente

### Raiz — `.env` (usado pelo Docker Compose)

Copie `.env.example` para `.env` e preencha:

| Variável | Descrição |
|---|---|
| `DATABASE_USERNAME` | Usuário do PostgreSQL |
| `DATABASE_PASSWORD` | Senha do PostgreSQL |
| `DATABASE_NAME` | Nome do banco |
| `AUTH_JWT_SECRET` | Secret do JWT de acesso |
| `AUTH_REFRESH_SECRET` | Secret do JWT de refresh |
| `AUTH_FORGOT_SECRET` | Secret para recuperação de senha |
| `AUTH_CONFIRM_EMAIL_SECRET` | Secret para confirmação de e-mail |
| `GOOGLE_CLIENT_ID` | Client ID do Google OAuth |
| `GOOGLE_CLIENT_SECRET` | Client Secret do Google OAuth |

### Frontend — `frontend/.env`

```
VITE_GOOGLE_CLIENT_ID=seu_client_id_do_google
```

### Configurar Google OAuth

1. Acesse [console.cloud.google.com](https://console.cloud.google.com)
2. Crie um projeto → APIs & Serviços → Credenciais → Criar ID do cliente OAuth
3. Tipo: **Aplicativo da Web**
4. Origens autorizadas: `http://localhost:5173`
5. Copie o Client ID e Client Secret para `backend/.env` e `frontend/.env`

---

## Endpoints da API

Base URL: `http://localhost:3000/api` (dev) · `http://localhost:8080/api` (Docker)

> Todos os endpoints protegidos exigem header: `Authorization: Bearer <token>`

### Auth (público)

| Método | Rota | Body |
|--------|------|------|
| POST | `/auth/login` | `{ email, password }` |
| POST | `/auth/register` | `{ email, name, password }` |
| POST | `/auth/google/login` | `{ idToken }` |
| POST | `/auth/refresh` | `{ refreshToken }` |
| POST | `/auth/forgot/password` | `{ email }` |

### Users (JWT)

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/users` | Lista todos os usuários da casa |
| GET | `/users/:id` | Perfil de um usuário |
| PATCH | `/users/:id` | Atualiza nome, cor, limites e renda |
| PATCH | `/users/:id/password` | Altera senha |
| DELETE | `/users/:id` | Remove usuário |

### Transactions (JWT)

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/transactions` | Lista com filtros: `userId, cardId, categoryId, startDate, endDate, search, type, isIncome, page, limit` |
| POST | `/transactions` | Criar lançamento |
| PATCH | `/transactions/:id` | Editar |
| DELETE | `/transactions/:id` | Remover |
| POST | `/transactions/import` | Importação em lote |
| GET | `/transactions/daily-totals` | Totais diários `?days=30` |
| GET | `/transactions/calendar` | Transações do mês `?year=&month=` |
| GET | `/transactions/monthly-stats` | Estatísticas mensais `?year=&month=` |

### Cards (JWT)

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/cards` | Lista cartões |
| POST | `/cards` | Criar |
| PATCH | `/cards/:id` | Editar |
| DELETE | `/cards/:id` | Remover |

### Categories (JWT)

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/categories` | Lista categorias |
| PATCH | `/categories/:id/limit` | Atualizar limite mensal |

### Dashboard (JWT)

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/dashboard/summary` | Resumo mensal `?year=&month=` |
| GET | `/dashboard/evolution` | Evolução `?months=6` |

---

## Estrutura

```
casa-financas/
├── backend/           NestJS — API REST
│   └── src/
│       ├── auth/           Login, registro, JWT, refresh
│       ├── auth-google/    Login com Google OAuth
│       ├── users/          Usuários + limites e renda
│       ├── categories/     Categorias de gastos
│       ├── cards/          Cartões de crédito/débito
│       ├── transactions/   Lançamentos financeiros
│       └── dashboard/      Resumos e gráficos
├── frontend/          React + Vite
│   └── src/
│       ├── pages/
│       ├── components/
│       ├── contexts/
│       ├── hooks/
│       └── services/
├── docker-compose.yml
├── .env.example
└── iniciar.ps1        Inicialização local com um clique
```
