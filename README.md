# WebhookHub — Backend

A production-ready webhook subscription and event handling system built with NestJS, PostgreSQL, Prisma ORM, RabbitMQ, and Socket.IO.

## Features

- **JWT Authentication** — Register/Login with bcrypt password hashing
- **Webhook Subscriptions** — Subscribe, list, view, and cancel webhook endpoints
- **Event Handling** — Incoming webhook event processing with storage
- **Retry Mechanism** — Exponential backoff retry for failed deliveries (up to 3 retries)
- **RabbitMQ Integration** — Async event processing via message queue (graceful fallback if unavailable)
- **Real-time Updates** — Socket.IO broadcasts events to connected clients instantly
- **Webhook Signing** — HMAC-SHA256 signature for secure webhook delivery
- **Event Filtering** — Filter events by type and status
- **Swagger Docs** — Full API documentation at `/api/docs`
- **Docker Support** — Full containerized setup

## Technologies

- NestJS 10, TypeScript
- PostgreSQL 15 + Prisma ORM
- JWT + Passport
- RabbitMQ (amqplib)
- Socket.IO
- Swagger / OpenAPI
- Docker + Docker Compose
- bcrypt, axios

## Project Structure

```
backend/
├── src/
│   ├── main.ts                   # Entry point, Swagger, CORS
│   ├── app.module.ts             # Root module
│   ├── auth/                     # JWT auth (register, login, guard, strategy)
│   ├── webhooks/                 # Webhook CRUD (subscribe, list, cancel)
│   ├── events/                   # Event handling, delivery, retry
│   ├── gateway/                  # Socket.IO real-time gateway
│   ├── rabbitmq/                 # RabbitMQ service (queue, consume)
│   └── prisma/                   # Prisma client service
├── prisma/
│   └── schema.prisma             # Database schema
├── Dockerfile
├── .env.example
└── package.json
```

## Installation

### Prerequisites

- Node.js 18+
- PostgreSQL 15+
- RabbitMQ 3+ (optional, system works without it)

### Steps

```bash
# 1. Clone and enter backend directory
cd backend

# 2. Install dependencies
npm install

# 3. Copy and configure environment
cp .env.example .env
# Edit .env with your database and RabbitMQ credentials

# 4. Generate Prisma client
npx prisma generate

# 5. Run database migrations
npx prisma migrate dev --name init

# 6. Start development server
npm run start:dev
```

## Environment Variables

| Variable | Description | Default |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection URL | — |
| `JWT_SECRET` | JWT signing secret | — |
| `JWT_EXPIRES_IN` | JWT expiry | `7d` |
| `RABBITMQ_URL` | RabbitMQ connection URL | — |
| `PORT` | Server port | `3000` |
| `FRONTEND_URL` | CORS allowed origin | `http://localhost:5173` |

## Database Setup

```bash
# Run migrations
npx prisma migrate dev

# Open Prisma Studio (GUI)
npx prisma studio

# Reset database
npx prisma migrate reset
```

## Docker

```bash
# Start all services (PostgreSQL, RabbitMQ, Backend)
docker-compose up -d

# View logs
docker-compose logs -f backend

# Stop services
docker-compose down

# Stop and remove volumes
docker-compose down -v
```

## API Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/auth/register` | No | Register new user |
| POST | `/auth/login` | No | Login |
| POST | `/webhooks` | Yes | Subscribe to webhook |
| GET | `/webhooks` | Yes | List subscriptions |
| GET | `/webhooks/:id` | Yes | Get webhook with events |
| DELETE | `/webhooks/:id` | Yes | Cancel subscription |
| POST | `/events/incoming/:webhookId` | No | Receive webhook event |
| GET | `/events` | Yes | List events |
| POST | `/events/:id/retry` | Yes | Retry failed event |

Full interactive docs: `http://localhost:3000/api/docs`

## Sample API Requests

### Register
```bash
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"John","email":"john@example.com","password":"password123"}'
```

### Login
```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"john@example.com","password":"password123"}'
```

### Subscribe to Webhook
```bash
curl -X POST http://localhost:3000/webhooks \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"sourceUrl":"https://github.com","callbackUrl":"https://myapp.com/cb","eventType":"push"}'
```

### Send Incoming Event
```bash
curl -X POST http://localhost:3000/events/incoming/<WEBHOOK_ID> \
  -H "Content-Type: application/json" \
  -H "X-Event-Type: push" \
  -d '{"event":"push","repo":"my-repo","branch":"main"}'
```

## RabbitMQ Setup (Optional)

The system works without RabbitMQ (direct delivery mode). To use RabbitMQ:

```bash
# With Docker (included in docker-compose)
docker run -d --name rabbitmq -p 5672:5672 -p 15672:15672 rabbitmq:3-management

# Management UI: http://localhost:15672 (guest/guest)
```

## Architecture Decisions

- **Graceful RabbitMQ degradation** — If RabbitMQ is unavailable, events are delivered synchronously with retry logic using `setTimeout` with exponential backoff
- **Webhook signing** — Each subscription gets a unique `secretKey`; events are HMAC-SHA256 signed with it
- **Socket.IO global broadcast** — All clients receive all events; in production you'd scope this per user
- **Prisma** — Type-safe ORM with automatic migrations; easy to swap databases

## Future Improvements

- Per-user Socket.IO rooms for private event streams
- Webhook event pagination
- Webhook health/status dashboard
- Dead letter queue handling in RabbitMQ
- Rate limiting per subscription
- Email notifications for failed webhooks
