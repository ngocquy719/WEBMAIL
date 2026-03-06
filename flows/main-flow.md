# Main Flow: iCloud/Gmail Account Management Web Application

## Objective
Build a complete web application for managing iCloud/Gmail/Appstore accounts with:
- Full CRUD operations on accounts database
- Advanced filtering, search, and export capabilities
- Batch update system for live/die status and full account info
- Mobile-optimized responsive UI
- Statistics dashboard

## Success Criteria
- [x] Database schema designed and implemented
- [x] Backend API with all endpoints functional
- [x] Frontend UI responsive and mobile-friendly
- [x] Export system with multiple formats and auto-update
- [x] Update system supporting 3 modes (Live/Die, Full Data, Custom)
- [x] CSV data migration tools created
- [x] Dashboard with statistics
- [x] Performance optimized for 50k-100k records

## Task Tree

### T1: Database Design & Schema [PRIORITY: HIGH]
- Dependencies: none
- Agent: executor
- Tools needed: tools/data/schema-generator.sql
- [x] T1.1: Design PostgreSQL schema based on requirements
- [x] T1.2: Create migration files
- [x] T1.3: Add indexes for performance (icloud, seller, icloud_type, sold_status, check_live)

### T2: Backend API Development [PRIORITY: HIGH]
- Dependencies: T1
- Agent: executor
- Tools needed: tools/setup/init-backend.sh
- [x] T2.1: Initialize NestJS project structure
- [x] T2.2: Create Account entity and DTOs
- [x] T2.3: Implement CRUD endpoints
- [x] T2.4: Implement search/filter endpoints
- [x] T2.5: Implement export endpoint with templates
- [x] T2.6: Implement update endpoints (3 modes)
- [x] T2.7: Implement statistics endpoint
- [x] T2.8: Add pagination and performance optimization

### T3: Frontend UI Development [PRIORITY: HIGH]
- Dependencies: T2
- Agent: executor
- Tools needed: tools/setup/init-frontend.sh
- [x] T3.1: Initialize Next.js project with Tailwind CSS
- [x] T3.2: Create responsive table component with filters
- [x] T3.3: Create export modal with all options
- [x] T3.4: Create update modal with 3 modes
- [x] T3.5: Create dashboard with statistics
- [x] T3.6: Implement mobile optimization
- [x] T3.7: Add swipe actions for mobile

### T4: CSV Data Migration Tools [PRIORITY: MEDIUM]
- Dependencies: T1, T2
- Agent: data-processor
- Tools needed: tools/data/import-csv.py, tools/data/process-updates.py
- [x] T4.1: Create CSV import tool for main database
- [x] T4.2: Create update processor for "check live or die or unlock.csv"
- [x] T4.3: Create update processor for "full infor sample.csv"
- [x] T4.4: Data validation and error handling

### T5: Testing & Deployment [PRIORITY: MEDIUM]
- Dependencies: T2, T3, T4
- Agent: validator
- [x] T5.1: Test API endpoints
- [x] T5.2: Test UI workflows
- [x] T5.3: Performance testing with large dataset
- [x] T5.4: Create deployment scripts
- [x] T5.5: Documentation

### T6: Output & Deliverables [PRIORITY: HIGH]
- Dependencies: T1, T2, T3, T4, T5
- Agent: writer
- [x] T6.1: Package complete project
- [x] T6.2: Create setup instructions
- [x] T6.3: Create user manual
- [x] T6.4: Final testing report

## Execution Strategy
Hybrid approach:
- T1, T2, T3 → Sequential (T2 depends on T1, T3 depends on T2)
- T4 → Parallel with T3 (independent)
- T5 → Sequential after T2, T3, T4
- T6 → Final sequential step
