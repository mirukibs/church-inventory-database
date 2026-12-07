# System Architecture

## Overview

The Church Asset Management & Tracking System pairs a strictly normalized PostgreSQL 16 core with a Clean Architecture TypeScript API (Fastify) and a React + Tailwind CSS web application served via Nginx.

```mermaid
flowchart LR
    User["Church Staff / Admin / Auditor"] --> Web["Nginx + React 18 SPA (Port 3000)"]
    Web -->|"/api/* Reverse Proxy"| Api["Fastify TypeScript API (Port 4000)"]
    Api -->|"Parameterized SQL + Actor Context"| Db["PostgreSQL 16 (Port 5435)"]
    Admin["DBA / Developer"] --> PgAdmin["pgAdmin 4 (Port 5050)"] --> Db
```

## Authentication & Token Rotation Flow

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Browser as React Memory State
    participant Cookie as HttpOnly Cookie
    participant API as Fastify Auth API
    participant DB as PostgreSQL

    User->>API: POST /api/auth/login
    API->>DB: Verify bcrypt hash + store refresh token hash
    API-->>Browser: 15m JWT Access Token (memory only)
    API-->>Cookie: Set-Cookie refresh_token (HttpOnly, SameSite=Strict)
    Browser->>API: GET /api/equipment (Bearer accessToken)
    API-->>Browser: 200 OK
    Browser->>API: POST /api/auth/refresh (Cookie sent automatically)
    API->>DB: Rotate token family (revoke old, detect reuse)
    API-->>Browser: New Access Token + Rotated Cookie
```

