# Assumptions

## Technology Stack
- **Backend**: NestJS (chosen over Express for better structure and TypeScript support)
- **Frontend**: Next.js 14 with App Router
- **Database**: PostgreSQL (better performance for large datasets than MySQL)
- **UI Library**: Tailwind CSS + shadcn/ui components
- **ORM**: Prisma (type-safe, better DX)

## CSV Update Logic Assumptions

### Update Live/Die Mode
Based on "update sample - check live or die or unlock.csv":
- "查询完成" → LIVE
- "帐号或密码错误" or "We can not process your request" → DIE
- "帐号已被锁定" → UNLOCK (new status)
- Other Chinese error messages → DIE

### Update Full Data Mode
Based on "update full infor sample.csv":
- Match by email (icloud column)
- Only update fields present in CSV
- Never overwrite with empty/null values
- Update password, q1, q2, q3, dob, country, created, date_change, info1, after_check

## Mobile UX
- Screen width < 768px → Compact view
- Hide columns: WARRANTY DATE, CREATED, DATE CHANGE, INFO fields
- Show: ID, ICLOUD, TYPE, SELLER, CHECK LIVE, SOLD
- Swipe left → Quick mark as SOLD
- Swipe right → Quick mark as CHECK

## Performance
- Pagination: 50 items per page default
- Server-side filtering and sorting
- Indexes on: icloud, seller, icloud_type, sold_status, check_live, date_buy, date_sell
- Virtual scrolling for large lists on mobile

## Export Template
Default template format: `{icloud}|{password}|{q1}|{q2}|{q3}|{dob}`
Allow custom templates with any field combination
