# Technical Documentation

> Developer reference for the iCloud Account Management System

---

## Architecture Overview

### System Architecture
```
┌─────────────┐         ┌─────────────┐         ┌──────────────┐
│             │  HTTP   │             │  SQL    │              │
│  Frontend   │────────▶│   Backend   │────────▶│  PostgreSQL  │
│  (Next.js)  │◀────────│  (NestJS)   │◀────────│   Database   │
│             │  JSON   │             │         │              │
└─────────────┘         └─────────────┘         └──────────────┘
     │                        │
     │                        │
     ▼                        ▼
┌─────────────┐         ┌─────────────┐
│   React     │         │   Python    │
│  Components │         │  CSV Tools  │
└─────────────┘         └─────────────┘
```

### Technology Stack

| Layer | Technology | Version | Purpose |
|-------|-----------|---------|---------|
| Frontend | Next.js | 14.1.0 | React framework with App Router |
| Frontend | React | 18.2.0 | UI components |
| Frontend | TanStack Query | 5.17.9 | Server state management |
| Frontend | Tailwind CSS | 3.4.1 | Styling |
| Backend | NestJS | 10.3.0 | Node.js framework |
| Backend | Prisma | 5.8.0 | Database ORM |
| Database | PostgreSQL | 14+ | Relational database |
| Tools | Python | 3.8+ | CSV processing |

---

## Database Design

### Entity Relationship Diagram

```
┌───────────────┐       ┌──────────────────┐       ┌──────────────┐
│   Sellers     │       │    Accounts      │       │ IcloudTypes  │
├───────────────┤       ├──────────────────┤       ├──────────────┤
│ id (PK)       │◀──┐   │ id (PK)          │   ┌──▶│ id (PK)      │
│ name          │   └───│ seller_id (FK)   │   │   │ name         │
│ created_at    │       │ icloud_type_id(FK)│───┘   │ keywords[]   │
│ updated_at    │       │ icloud (unique)  │       │ created_at   │
└───────────────┘       │ password         │       │ updated_at   │
                        │ q1, q2, q3       │       └──────────────┘
                        │ check_live       │
                        │ sold_status      │
                        │ date_buy         │
                        │ date_sell        │
                        │ customer         │
                        │ ... (20+ fields) │
                        └──────────────────┘
```

### Table Schemas

#### accounts
```sql
CREATE TABLE accounts (
    id SERIAL PRIMARY KEY,
    date_buy DATE,
    icloud_type_id INTEGER REFERENCES icloud_types(id),
    seller_id INTEGER REFERENCES sellers(id),
    warranty_date DATE,
    check_live VARCHAR(20) DEFAULT 'LIVE',
    sold_status VARCHAR(20) DEFAULT 'AVAILABLE',
    date_sell DATE,
    customer VARCHAR(200),
    icloud VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    q1 VARCHAR(255) NOT NULL,
    q2 VARCHAR(255) NOT NULL,
    q3 VARCHAR(255) NOT NULL,
    dob VARCHAR(50),
    country VARCHAR(100),
    created TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    date_change TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    info1 TEXT,
    info2 TEXT,
    info3 TEXT,
    after_check TEXT
);
```

#### Indexes
```sql
CREATE INDEX idx_accounts_icloud ON accounts(icloud);
CREATE INDEX idx_accounts_seller_id ON accounts(seller_id);
CREATE INDEX idx_accounts_icloud_type_id ON accounts(icloud_type_id);
CREATE INDEX idx_accounts_sold_status ON accounts(sold_status);
CREATE INDEX idx_accounts_check_live ON accounts(check_live);
CREATE INDEX idx_accounts_date_buy ON accounts(date_buy);
CREATE INDEX idx_accounts_date_sell ON accounts(date_sell);
CREATE INDEX idx_accounts_customer ON accounts(customer);
CREATE INDEX idx_accounts_status_combo ON accounts(sold_status, check_live);
CREATE INDEX idx_accounts_seller_type ON accounts(seller_id, icloud_type_id);
```

### Enums

```typescript
enum CheckLive {
  LIVE = 'LIVE',      // Account is active
  DIE = 'DIE',        // Account is dead/invalid
  UNLOCK = 'UNLOCK'   // Account is locked
}

enum SoldStatus {
  AVAILABLE = 'AVAILABLE',  // Available for sale
  SOLD = 'SOLD',            // Has been sold
  REMOVE = 'REMOVE',        // Marked for removal
  CHECK = 'CHECK'           // Needs verification
}
```

---

## API Reference

### Base URL
```
http://localhost:3001
```

### Authentication
Currently no authentication. Add JWT/session auth for production.

### Common Headers
```http
Content-Type: application/json
```

### Accounts API

#### GET /accounts
List accounts with pagination and filters.

**Query Parameters:**
```typescript
{
  search?: string              // Search by email or customer
  icloudType?: string         // Filter by type name
  seller?: string             // Filter by seller name
  checkLive?: 'LIVE'|'DIE'|'UNLOCK'
  soldStatus?: 'AVAILABLE'|'SOLD'|'REMOVE'|'CHECK'
  sortBy?: string             // Default: 'id'
  sortOrder?: 'asc'|'desc'    // Default: 'desc'
  page?: number               // Default: 1
  limit?: number              // Default: 50
}
```

**Response:**
```json
{
  "data": [
    {
      "id": 1035,
      "icloud": "email@icloud.com",
      "password": "pass123",
      "q1": "answer1",
      "q2": "answer2",
      "q3": "answer3",
      "checkLive": "LIVE",
      "soldStatus": "AVAILABLE",
      "seller": { "id": 1, "name": "Ss_TS" },
      "icloudType": { "id": 1, "name": "SUPER OLD ICLOUD 5G APPSTORE" },
      ...
    }
  ],
  "pagination": {
    "total": 10000,
    "page": 1,
    "limit": 50,
    "totalPages": 200
  }
}
```

#### GET /accounts/:id
Get single account by ID.

**Response:**
```json
{
  "id": 1035,
  "icloud": "email@icloud.com",
  ...
}
```

#### POST /accounts
Create new account.

**Request Body:**
```json
{
  "icloud": "email@icloud.com",
  "password": "pass123",
  "q1": "answer1",
  "q2": "answer2",
  "q3": "answer3",
  "sellerId": 1,
  "icloudTypeId": 1,
  ...
}
```

#### PUT /accounts/:id
Update account.

**Request Body:**
```json
{
  "password": "newpass",
  "checkLive": "DIE",
  ...
}
```

#### DELETE /accounts/:id
Delete account.

**Response:** 204 No Content

#### POST /accounts/export
Export accounts with filters and post-action.

**Request Body:**
```json
{
  "idFrom": 1000,
  "idTo": 2000,
  "limit": 100,
  "icloudType": "SUPER OLD ICLOUD 5G APPSTORE",
  "seller": "Ss_TS",
  "checkLive": "LIVE",
  "soldStatus": "AVAILABLE",
  "postAction": "mark_sold",
  "customer": "Customer Name",
  "dateSell": "2026-02-12",
  "format": "csv",
  "template": "{icloud}|{password}|{q1}|{q2}|{q3}",
  "fields": ["icloud", "password", "q1", "q2", "q3"]
}
```

**Response:**
```json
{
  "data": "CSV or TXT content or JSON array"
}
```

#### POST /accounts/batch-update
Batch update accounts.

**Request Body - Mode 1 (Live/Die):**
```json
{
  "mode": "live_die",
  "liveDieUpdates": [
    {
      "email": "email@icloud.com",
      "status": "DIE",
      "password": "newpass"
    }
  ]
}
```

**Request Body - Mode 2 (Full Data):**
```json
{
  "mode": "full_data",
  "fullDataUpdates": [
    {
      "email": "email@icloud.com",
      "password": "newpass",
      "q1": "newq1",
      "dob": "1990-01-01"
    }
  ]
}
```

**Request Body - Mode 3 (Custom):**
```json
{
  "mode": "custom",
  "customUpdate": {
    "ids": [1, 2, 3],
    "seller": "New Seller",
    "checkLive": "LIVE",
    "soldStatus": "CHECK"
  }
}
```

**Response:**
```json
{
  "updated": 50,
  "notFound": 2,
  "errors": []
}
```

### Sellers API

#### GET /sellers
```json
[
  { "id": 1, "name": "Ss_TS", "createdAt": "...", "updatedAt": "..." }
]
```

#### POST /sellers
```json
{ "name": "New Seller" }
```

#### PUT /sellers/:id
```json
{ "name": "Updated Name" }
```

#### DELETE /sellers/:id
204 No Content

### iCloud Types API

#### GET /icloud-types
```json
[
  {
    "id": 1,
    "name": "SUPER OLD ICLOUD 5G APPSTORE",
    "keywords": ["OLD", "5G", "APPSTORE", "ICLOUD"],
    "createdAt": "...",
    "updatedAt": "..."
  }
]
```

#### GET /icloud-types/search?keyword=5G
Search types by keyword.

#### POST /icloud-types
```json
{
  "name": "NEW TYPE",
  "keywords": ["FRESH", "APPSTORE"]
}
```

#### PUT /icloud-types/:id
```json
{
  "name": "Updated Type",
  "keywords": ["FRESH", "5G"]
}
```

#### DELETE /icloud-types/:id
204 No Content

### Statistics API

#### GET /stats/dashboard
```json
{
  "total": 10000,
  "checkLive": {
    "live": 8000,
    "die": 1500,
    "unlock": 500
  },
  "soldStatus": {
    "available": 6000,
    "sold": 3000,
    "check": 800,
    "remove": 200
  },
  "bySeller": [
    { "seller": "Ss_TS", "count": 5000 },
    { "seller": "Nader", "count": 3000 }
  ],
  "byType": [
    { "type": "SUPER OLD ICLOUD 5G APPSTORE", "count": 7000 },
    { "type": "GMAIL NEW - APPSTORE", "count": 3000 }
  ]
}
```

---

## Frontend Architecture

### Component Structure

```
src/
├── app/
│   ├── layout.tsx          # Root layout
│   ├── page.tsx            # Home page
│   ├── providers.tsx       # React Query provider
│   └── globals.css         # Global styles
├── components/
│   ├── Sidebar.tsx         # Navigation sidebar
│   ├── AccountsTable.tsx   # Main accounts table
│   ├── Dashboard.tsx       # Statistics dashboard
│   ├── ExportModal.tsx     # Export functionality
│   └── UpdateModal.tsx     # Update functionality
└── lib/
    └── api.ts              # API client & types
```

### State Management

#### React Query
Used for server state (API data):

```typescript
const { data, isLoading, error, refetch } = useQuery({
  queryKey: ['accounts', filters],
  queryFn: () => accountsApi.getAll(filters),
  staleTime: 30000,  // 30s
  gcTime: 60000,     // 60s
})
```

#### Local State (useState)
Used for UI state:
- Modal open/close
- Form inputs
- Selected items
- Filters

### Routing

Next.js App Router (single-page app):
- `/` - Main page with Accounts table
- Dashboard accessed via sidebar (client-side routing)

### Styling

Tailwind CSS utility classes:
```tsx
<button className="btn btn-primary">
  Export
</button>
```

Custom components in `globals.css`:
- `.btn`, `.btn-primary`, `.btn-secondary`
- `.badge-live`, `.badge-die`, `.badge-unlock`
- `.input`, `.select`, `.card`

---

## Backend Architecture

### Module Structure

```
src/
├── main.ts              # Application entry
├── app.module.ts        # Root module
├── prisma/
│   ├── prisma.module.ts
│   └── prisma.service.ts
├── accounts/
│   ├── accounts.module.ts
│   ├── accounts.controller.ts
│   ├── accounts.service.ts
│   └── dto/
│       ├── filter-accounts.dto.ts
│       ├── export-accounts.dto.ts
│       └── update-accounts.dto.ts
├── sellers/
│   ├── sellers.module.ts
│   ├── sellers.controller.ts
│   └── sellers.service.ts
├── icloud-types/
│   ├── icloud-types.module.ts
│   ├── icloud-types.controller.ts
│   └── icloud-types.service.ts
└── stats/
    ├── stats.module.ts
    ├── stats.controller.ts
    └── stats.service.ts
```

### Design Patterns

#### Dependency Injection
```typescript
@Injectable()
export class AccountsService {
  constructor(private prisma: PrismaService) {}
}
```

#### DTOs (Data Transfer Objects)
```typescript
export class FilterAccountsDto {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsEnum(CheckLive)
  checkLive?: CheckLive;
}
```

#### Service Layer Pattern
Controllers handle HTTP, Services handle business logic:
```typescript
@Controller('accounts')
export class AccountsController {
  constructor(private readonly accountsService: AccountsService) {}

  @Get()
  findAll(@Query() filterDto: FilterAccountsDto) {
    return this.accountsService.findAll(filterDto);
  }
}
```

---

## Performance Optimizations

### Database
1. **Indexes**: 10+ indexes on frequently queried columns
2. **Pagination**: Server-side pagination (50 items default)
3. **Query Optimization**: Use of composite indexes
4. **Connection Pooling**: Prisma built-in pooling

### Backend
1. **Efficient Queries**: Prisma ORM with optimized SQL
2. **Async Operations**: All DB operations are async
3. **Streaming**: For large exports (CSV)

### Frontend
1. **React Query Caching**: 30s stale time, 60s garbage collection
2. **Debounced Search**: 300ms delay
3. **Pagination**: Load 50 items at a time
4. **Code Splitting**: Next.js automatic splitting
5. **Optimized Re-renders**: useMemo, useCallback
6. **Lazy Loading**: Components loaded on demand

---

## Security Considerations

### Current State
- No authentication (development only)
- No authorization
- SQL injection prevented by Prisma
- XSS prevented by React
- CORS enabled for development

### Production Requirements
1. **Authentication**: Implement JWT or session-based auth
2. **Authorization**: Role-based access control
3. **Rate Limiting**: Prevent API abuse
4. **HTTPS**: Enforce HTTPS only
5. **Environment Variables**: Never commit secrets
6. **Input Validation**: Already implemented with class-validator
7. **SQL Injection**: Already prevented by Prisma
8. **XSS**: Already prevented by React

### Recommended Auth Flow
```
1. User logs in → POST /auth/login
2. Server returns JWT token
3. Frontend stores token in httpOnly cookie
4. All API requests include token
5. Backend verifies token on each request
6. Token expires after X hours
```

---

## Testing

### Backend Testing (Future)
```bash
npm run test          # Unit tests
npm run test:e2e      # E2E tests
npm run test:cov      # Coverage
```

### Frontend Testing (Future)
```bash
npm run test          # Jest + React Testing Library
npm run test:e2e      # Playwright
```

### Manual Testing
1. Create account
2. Filter and search
3. Export with different options
4. Batch update all modes
5. Check dashboard stats
6. Mobile responsiveness

---

## Deployment

### Environment Variables

#### Backend (.env)
```env
DATABASE_URL="postgresql://user:pass@host:5432/dbname"
PORT=3001
NODE_ENV=production
```

#### Frontend (.env.local)
```env
NEXT_PUBLIC_API_URL=https://api.yourdomain.com
```

### Build Commands

#### Backend
```bash
cd backend
npm run build
npm run start
```

#### Frontend
```bash
cd frontend
npm run build
npm run start
```

### Docker Deployment (Future)

```dockerfile
# Backend Dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx prisma generate
RUN npm run build
CMD ["npm", "run", "start"]
```

```dockerfile
# Frontend Dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
CMD ["npm", "run", "start"]
```

### Hosting Options
- **Backend**: Heroku, Railway, DigitalOcean, AWS EC2
- **Frontend**: Vercel, Netlify, AWS Amplify
- **Database**: AWS RDS, DigitalOcean Managed Database
- **All-in-one**: Docker + DigitalOcean Droplet

---

## Error Handling

### Backend Errors
```typescript
throw new NotFoundException('Account not found');
throw new BadRequestException('Invalid data');
```

### Frontend Errors
```typescript
try {
  await accountsApi.export(params);
  toast.success('Exported successfully');
} catch (error) {
  toast.error('Export failed: ' + error.message);
}
```

---

## Logging

### Development
- Backend: Console logs
- Frontend: Browser console

### Production (Recommended)
- Backend: Winston or Pino
- Frontend: Sentry
- Database: Query logging

---

## Maintenance

### Database Migrations
```bash
cd backend
npx prisma migrate dev --name migration_name
npx prisma migrate deploy  # Production
```

### Backup Strategy
```bash
# Daily backups
pg_dump -U postgres webmail_management > backup_$(date +%Y%m%d).sql

# Restore
psql -U postgres webmail_management < backup_20260212.sql
```

### Monitoring
- Database size: `SELECT pg_size_pretty(pg_database_size('webmail_management'));`
- Active connections: `SELECT count(*) FROM pg_stat_activity;`
- Slow queries: Enable PostgreSQL query logging

---

## Development Workflow

### Adding New Feature
1. Create new branch
2. Backend: Add/modify service and controller
3. Frontend: Add/modify components
4. Test manually
5. Commit and push
6. Deploy

### Database Schema Changes
1. Modify `prisma/schema.prisma`
2. Run `npx prisma migrate dev`
3. Run `npx prisma generate`
4. Update DTOs and types
5. Update components

---

**Version**: 1.0.0
**Last Updated**: 2026-02-12
