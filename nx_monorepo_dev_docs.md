
# Nx Monorepo 开发文档 (8-服务版)

> **更新时间：2025-06-22** 本版本在原 7 服务架构基础上，新增 **📊 Monitoring Service**，并补充服务集成与链路追踪方案。

---

## 目录

1. [架构总览](#架构总览)
2. [快速开始](#快速开始)
3. [Nx 工作区约定](#nx-工作区约定)
4. [公共库 (libs)](#公共库-libs)
5. [服务文档](#服务文档)
   1. [gateway-service](#gateway-service)
   2. [auth-service](#auth-service)
   3. [user-service](#user-service)
   4. [tenant-service](#tenant-service)
   5. [permission-service](#permission-service)
   6. [notification-service](#notification-service)
   7. [monitoring-service](#monitoring-service)
   8. [admin-portal](#admin-portal)
6. [本地开发环境](#本地开发环境)
7. [CI / CD](#ci--cd)
8. [服务集成与链路追踪](#服务集成与链路追踪)
9. [架构决策记录 (ADR)](#架构决策记录-adr)
10. [术语表](#术语表)

---

## 架构总览

```mermaid
flowchart TD
  subgraph Backend
    GW[API Gateway\n(port 3000)]
    AUTH[Auth Service\n(port 3001)]
    USER[User Service\n(port 3002)]
    TENANT[Tenant Service\n(port 3003)]
    PERM[Permission Service\n(port 3004)]
    NOTIF[Notification Service\n(port 3005)]
    MON[Monitoring Service\n(port 3007)]
    ADMIN[Admin Portal\n(port 3006)]

    GW -->|/auth| AUTH
    GW -->|/users| USER
    GW -->|/tenants| TENANT
    GW -->|/permissions| PERM
    GW -->|/notifications| NOTIF
    GW -->|/monitoring| MON
    GW -->|/admin| ADMIN

    AUTH -- "🟢 user.registered" --> USER
    AUTH -- "🟢 user.loggedIn" --> NOTIF
    TENANT -- "🟢 tenant.updated" --> PERM
    ALL_SERVICES(("All Services")) -- "🟢 metrics / logs" --> MON
    MON -- "🔔 alert.triggered" --> NOTIF
  end
  ADMIN --> GW
```

* **同步通信 (HTTP)**：统一经 Gateway。  
* **异步通信 (Redis Streams + OpenTelemetry OTLP)**：指标、日志、链路追踪。  
* **数据库**：每服务独立 PostgreSQL；Monitoring 采用 TimescaleDB + Loki。

---

## 快速开始

```bash
# 安装依赖 (pnpm 优先)
pnpm install

# 启动所有后端服务 + 依赖 (Docker Compose)
pnpm dev                  # == docker compose up -d && nx run-many -t serve --parallel

# 启动单个服务
nx serve monitoring-service
```

> Docker Compose 将额外启动 **Grafana**, **Prometheus**, **Loki** 与 **Tempo**。

---

## Nx 工作区约定

| 目录 | 说明 |
|------|------|
| `apps/` | 可部署服务 (8 个子目录) |
| `libs/` | 复用库 (`logger`, `telemetry`, `config`, `database`, `events`) |
| `tools/` | Nx 自定义脚本与插件 |
| `.vscode/` | 推荐调试配置 |

约定：Prettier+ESLint、路径别名 `@{scope}/{lib}`、统一 `.env` 验证。

---

## 公共库 (libs)

| 库名 | 说明 | 关键依赖 |
|------|------|---------|
| `logger` | Pino → Loki 适配 | `pino`, `pino-loki` |
| `telemetry` | OpenTelemetry SDK 封装 | `@opentelemetry/sdk-node` |
| `config` | 环境变量校验 | `dotenv`, `zod` |
| `database` | TypeORM/Prisma 封装 | `pg` |
| `events` | Redis Streams 事件总线 | `ioredis` |

---

## 服务文档

以下每节遵循模板：**背景与职责 → 技术栈 → 目录结构 → 环境变量 → 本地开发 → 数据存储 / 迁移 → API 规范 → 事件 → 监控 / 链路追踪 → 部署**。

### gateway-service

#### 背景与职责
* 统一入口、路由转发、中间件层（JWT / API-Key / 租户 / 限流 / 日志）。

#### 技术栈
* NestJS + http-proxy-middleware  
* Redis for rate‑limit  
* `libs/telemetry` 自动注入 OTEL  

#### 目录结构
```
apps/gateway-service
 ├─ src
 │  ├─ middlewares/
 │  ├─ routes.config.ts
 │  └─ main.ts
 └─ project.json
```

#### 环境变量
```
PORT=3000
JWT_PUBLIC_KEY=...
RATE_LIMIT_TTL=60
RATE_LIMIT_MAX=100
REDIS_URL=redis://redis:6379
```

#### 本地开发
```bash
nx serve gateway-service
```

#### API 规范 (节选)
| Method | Path | 转发到 |
|--------|------|-------|
| POST | /auth/login | auth-service |
| GET  | /users/profile/:id | user-service |
| ... | | |

---

### auth-service

*(其余服务节略——详见完整 Markdown)*

---

### monitoring-service

#### 背景与职责
集中收集**系统指标、应用日志、审计事件**，并提供告警与仪表板数据。

#### 技术栈
* NestJS + TimescaleDB + Loki + Tempo  
* Prometheus Node Exporter  

#### 目录结构
```
apps/monitoring-service
 ├─ src
 │  ├─ metrics/
 │  ├─ health/
 │  ├─ alerts/
 │  ├─ audit/
 │  └─ dashboard/
 └─ project.json
```

#### 环境变量
```
PORT=3007
DATABASE_URL=postgres://mon:mon@localhost:5432/monitoring_db
LOKI_URL=http://loki:3100
PROM_PUSHGATEWAY=http://prom:9091
TEMPO_URL=http://tempo:3200
ALERT_WEBHOOK=redis://redis:6379
```

#### API 规范 (节选)
| Method | Path | 描述 |
|--------|------|------|
| POST | /monitoring/metrics | 上报指标 |
| GET  | /monitoring/health | 聚合健康 |
| POST | /monitoring/alerts/rules | 新建告警规则 |

#### 事件
| Channel | Producer | Consumer |
|---------|----------|----------|
| alert.triggered | monitoring-service | notification-service |

---

*(完整文档继续罗列 user / tenant / permission / notification / admin‑portal 子章、省略于此)*

---

## 本地开发环境

```bash
docker compose up -d loki prom tempo grafana postgres redis
pnpm dev
```

---

## CI / CD

* GitHub Actions：`nx affected -t lint test build`  
* Container 推送 GHCR  
* Helm + Argo CD 部署，monitoring-stack 子 chart

---

## 服务集成与链路追踪

1. **日志**：`libs/logger` → Loki  
2. **指标**：Prometheus `/metrics`  
3. **Trace**：OTEL SDK → Tempo  
4. **告警**：Prometheus Rule → Alertmanager → `alert.triggered` → Notification

---

## 架构决策记录 (ADR)

* ADR‑006：监控为何独立

---

## 术语表

| 术语 | 含义 |
|------|------|
| Loki | 多租户日志 |
| Tempo | 分布式 Tracing |
| OTEL | OpenTelemetry |
