# iCloud Account Management System - Final Deliverables

> Complete web application for managing iCloud/Gmail/Appstore accounts with advanced filtering, export, and update capabilities.

---

## 📦 What's Included

### 1. Backend API (NestJS + PostgreSQL)
- **Location**: `backend/`
- **Technology**: NestJS, Prisma ORM, PostgreSQL
- **Features**:
  - Complete REST API with CRUD operations
  - Advanced filtering and search
  - Export system with custom formats
  - Batch update system (3 modes: Live/Die, Full Data, Custom)
  - Statistics and dashboard APIs
  - Optimized for 50k-100k records

### 2. Frontend UI (Next.js + React)
- **Location**: `frontend/`
- **Technology**: Next.js 14, React, Tailwind CSS, TanStack Query
- **Features**:
  - Responsive table with search and filters
  - Mobile-optimized design
  - Export modal with post-action options
  - Update modal with 3 modes
  - Statistics dashboard with charts
  - Real-time notifications

### 3. Database Schema
- **Location**: `tools/data/schema.sql`
- **Features**:
  - Normalized schema with sellers and icloud_types tables
  - Performance indexes for large datasets
  - Views for statistics
  - Automatic timestamp updates

### 4. CSV Import/Update Tools
- **Location**: `tools/data/`
- **Files**:
  - `import-csv.py` - Import main CSV data
  - `update-live-die.py` - Update account status from CSV
  - `update-full-info.py` - Update full account information from CSV

### 5. Setup Scripts
- **Location**: `tools/setup/`
- **Files**:
  - `install-all.sh` - Install all dependencies
  - `setup-database.sh` - Create database and schema
  - `start-dev.sh` / `start-dev.bat` - Start development servers

---

## 🚀 Quick Start Guide

### Prerequisites
- Node.js 18+
- PostgreSQL 14+
- Python 3.8+ (for CSV tools)

### Step 1: Install Dependencies
```bash
bash tools/setup/install-all.sh
```

### Step 2: Setup Database
```bash
bash tools/setup/setup-database.sh webmail_management postgres your_password
```

### Step 3: Configure Environment
```bash
# Backend
cp backend/.env.example backend/.env
# Edit backend/.env and set DATABASE_URL

# Frontend
cp frontend/.env.example frontend/.env
# Edit if needed (default: http://localhost:3001)
```

### Step 4: Import CSV Data
```bash
python tools/data/import-csv.py "icloud sample.csv" "postgresql://postgres:password@localhost:5432/webmail_management"
```

### Step 5: Start Development Servers
```bash
# Linux/Mac
bash tools/setup/start-dev.sh

# Windows
tools\setup\start-dev.bat
```

### Access Application
- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:3001

---

## 📊 Features Documentation

### Account Management
- **Search**: Search by email or customer name
- **Filter**: Filter by type, seller, status (LIVE/DIE/UNLOCK), sold status
- **Sort**: Sort by ID, date bought, date sold
- **Multi-Select**: Select multiple accounts for bulk operations

### Export System
- **Conditions**: Export by ID range, limit, or filters
- **Formats**: CSV, TXT, JSON, Custom template
- **Post-Actions**:
  - Mark as SOLD (with customer and date)
  - Mark as CHECK
  - Mark as REMOVE
  - No action

### Update System
1. **Live/Die Update Mode**:
   - Import CSV with format: `email,status[,password]`
   - Status: LIVE, DIE, or UNLOCK
   - Optionally update password

2. **Full Data Update Mode**:
   - Import CSV with full account details
   - Only updates non-empty fields
   - Never overwrites with empty values

3. **Custom Bulk Update**:
   - Select multiple accounts
   - Update seller, type, warranty, or status
   - Applies to selected accounts only

### Dashboard
- Total accounts count
- Check Live statistics (LIVE, DIE, UNLOCK)
- Sold Status statistics (AVAILABLE, SOLD, CHECK, REMOVE)
- Distribution charts by seller and type
- Auto-refresh every 30 seconds

---

## 🔧 API Endpoints

### Accounts
- `GET /accounts` - List accounts with filters
- `GET /accounts/:id` - Get single account
- `POST /accounts` - Create account
- `PUT /accounts/:id` - Update account
- `DELETE /accounts/:id` - Delete account
- `POST /accounts/export` - Export accounts
- `POST /accounts/batch-update` - Batch update

### Sellers
- `GET /sellers` - List all sellers
- `POST /sellers` - Create seller
- `PUT /sellers/:id` - Update seller
- `DELETE /sellers/:id` - Delete seller

### iCloud Types
- `GET /icloud-types` - List all types
- `GET /icloud-types/search?keyword=` - Search by keyword
- `POST /icloud-types` - Create type
- `PUT /icloud-types/:id` - Update type
- `DELETE /icloud-types/:id` - Delete type

### Statistics
- `GET /stats/dashboard` - Dashboard statistics

---

## 📁 Project Structure

```
webmail-management/
├── backend/               # NestJS Backend
│   ├── src/
│   │   ├── accounts/     # Accounts module
│   │   ├── sellers/      # Sellers module
│   │   ├── icloud-types/ # Types module
│   │   ├── stats/        # Statistics module
│   │   └── prisma/       # Database service
│   ├── prisma/
│   │   └── schema.prisma # Database schema
│   └── package.json
├── frontend/             # Next.js Frontend
│   ├── src/
│   │   ├── app/         # Next.js app router
│   │   ├── components/  # React components
│   │   └── lib/         # API client
│   └── package.json
├── tools/
│   ├── data/            # CSV import/update scripts
│   ├── setup/           # Setup scripts
│   └── output/          # Report generation
├── flows/               # Workflow documentation
├── output/              # Final deliverables (this folder)
└── CLAUDE.md           # Project workflow instructions
```

---

## 🎨 UI Screenshots & Features

### Desktop View
- Full-featured table with all columns visible
- Advanced filters in header
- Multi-select with bulk actions

### Mobile View
- Card-based layout for better mobile UX
- Compact filters
- Swipe actions (planned feature)

### Status Badges
- **LIVE**: Green - Account is active
- **DIE**: Red - Account is dead/invalid
- **UNLOCK**: Yellow - Account is locked
- **AVAILABLE**: Blue - Account available for sale
- **SOLD**: Purple - Account has been sold
- **CHECK**: Orange - Account needs checking
- **REMOVE**: Gray - Account marked for removal

---

## 🔐 Security Notes

- Never commit `.env` files
- Use strong passwords for database
- In production:
  - Use environment variables for secrets
  - Enable HTTPS
  - Add authentication/authorization
  - Rate limiting
  - Input sanitization (already included in NestJS)

---

## 🐛 Troubleshooting

### Database Connection Error
```bash
# Check PostgreSQL is running
sudo systemctl status postgresql

# Test connection
psql -U postgres -d webmail_management
```

### Port Already in Use
```bash
# Find process using port 3001
lsof -i :3001
# Kill process
kill -9 <PID>
```

### Prisma Schema Sync
```bash
cd backend
npx prisma generate
npx prisma db push
```

---

## 📈 Performance Optimization

- Database indexes on key columns
- Server-side pagination (50 items default)
- Query caching with React Query (30s stale time)
- Debounced search (300ms)
- Optimized bundle size with Next.js

---

## 🔄 Future Enhancements

- [ ] User authentication and authorization
- [ ] Role-based access control
- [ ] Activity log and audit trail
- [ ] Email notifications
- [ ] Advanced analytics
- [ ] API documentation with Swagger
- [ ] Docker containerization
- [ ] CI/CD pipeline

---

## 📞 Support

For issues or questions:
1. Check this documentation
2. Review code comments
3. Check API responses in browser devtools
4. Review backend logs

---

**Version**: 1.0.0
**Built**: 2026-02-12
**Tech Stack**: Next.js 14, NestJS 10, PostgreSQL 14, Prisma 5
