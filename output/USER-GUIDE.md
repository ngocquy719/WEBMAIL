# iCloud Account Management - User Guide

> Complete guide for using the webmail management system for daily operations.

---

## 📖 Table of Contents

1. [Getting Started](#getting-started)
2. [Accounts Management](#accounts-management)
3. [Exporting Accounts](#exporting-accounts)
4. [Updating Accounts](#updating-accounts)
5. [Dashboard & Statistics](#dashboard--statistics)
6. [Managing Sellers & Types](#managing-sellers--types)
7. [CSV File Formats](#csv-file-formats)
8. [Tips & Best Practices](#tips--best-practices)

---

## Getting Started

### First Login
1. Open http://localhost:3000 in your browser
2. You'll see the Accounts page by default
3. Use the sidebar to navigate between Accounts and Dashboard

### Interface Overview
- **Sidebar**: Navigate between Accounts and Dashboard
- **Header**: Search bar and filter controls
- **Table**: List of accounts with status badges
- **Action Bar**: Export, Update, and Add buttons

---

## Accounts Management

### Viewing Accounts

#### Search
- Type in the search box to find accounts by:
  - Email address (icloud)
  - Customer name

#### Filters
Use the dropdown filters to narrow results:
- **Type**: Filter by iCloud type (e.g., "SUPER OLD ICLOUD 5G APPSTORE")
- **Seller**: Filter by seller name (e.g., "Ss_TS", "Nader")
- **Check Live**: Filter by status (LIVE, DIE, UNLOCK)
- **Sold Status**: Filter by sale status (AVAILABLE, SOLD, CHECK, REMOVE)

#### Sorting
Click column headers to sort by:
- ID
- Date Bought
- Date Sold
- Type
- Seller

### Status Badges

#### Check Live Status
- 🟢 **LIVE**: Account is active and working
- 🔴 **DIE**: Account is dead/invalid
- 🟡 **UNLOCK**: Account is locked

#### Sold Status
- 🔵 **AVAILABLE**: Account available for sale
- 🟣 **SOLD**: Account has been sold
- 🟠 **CHECK**: Account needs verification
- ⚪ **REMOVE**: Account marked for removal

### Selecting Accounts
- **Single Select**: Click checkbox next to account
- **Select All**: Click checkbox in table header to select all on current page
- **Clear Selection**: Click "Clear Selection" button

---

## Exporting Accounts

### Steps to Export

1. **Click "Export" button** in the action bar

2. **Set Export Conditions**:
   - **ID Range**: Export accounts from ID X to ID Y
   - **Limit**: Export first N accounts
   - **Filters**: Use type, seller, status filters
   - Leave all empty to export based on current table filters

3. **Choose Post-Export Action**:
   - **No Action**: Just export, don't change anything
   - **Mark as SOLD**:
     - Requires customer name
     - Select date (today or custom)
   - **Mark as CHECK**: Move to checking queue
   - **Mark as REMOVE**: Mark for removal

4. **Select Export Format**:
   - **CSV**: Standard CSV file with headers
   - **TXT**: Plain text (pipe-separated)
   - **JSON**: JSON format for API integration

5. **Custom Template** (optional):
   ```
   {icloud}|{password}|{q1}|{q2}|{q3}|{dob}
   ```
   Available fields: icloud, password, q1, q2, q3, dob, country, seller, type, checkLive, soldStatus

6. **Click "Export"** to download

### Example Use Cases

#### Export 20 LIVE accounts for sale
```
Limit: 20
Check Live: LIVE
Sold Status: AVAILABLE
Post-Action: Mark as SOLD
Customer: "customer_name"
Format: CSV
```

#### Export all accounts from a specific seller
```
Seller: "Ss_TS"
Post-Action: No Action
Format: CSV
```

---

## Updating Accounts

Click "Update" button and choose one of 3 modes:

### Mode 1: Live/Die Update

**Purpose**: Update account status after checking

**Input Format** (paste text or upload CSV):
```
email@icloud.com,LIVE
another@icloud.com,DIE,newpassword123
locked@icloud.com,UNLOCK
```

Format: `email,status[,password]`
- Status must be: LIVE, DIE, or UNLOCK
- Password is optional (include if it changed)

**Steps**:
1. Select "Live/Die Update" tab
2. Choose "Paste Text" or "Upload CSV"
3. Enter/upload data
4. Click "Update"

**When to use**:
- After checking accounts with external tool
- When you have a list of dead/alive accounts
- Bulk status updates

### Mode 2: Full Data Update

**Purpose**: Update complete account information

**Input Format** (CSV file):
```csv
email@icloud.com,newpass,newq1,newq2,newq3,1990-01-01,USA,John Doe,2025-02-12,info text
```

Columns: `email,password,q1,q2,q3,dob,country,name,created,info1`

**Important**:
- Only updates non-empty fields
- Never overwrites with empty values
- Email is used for matching

**Steps**:
1. Select "Full Data Update" tab
2. Upload CSV file
3. Click "Update"

**When to use**:
- After cleaning account data externally
- Batch updating security questions
- Syncing data from another system

### Mode 3: Custom Bulk Update

**Purpose**: Update specific fields for selected accounts

**Available Fields**:
- Seller
- Type (iCloud Type)
- Warranty Date
- Check Live Status
- Sold Status

**Steps**:
1. Select accounts in table
2. Click "Update"
3. Select "Custom Update" tab
4. Fill in fields you want to update
5. Click "Update"

**When to use**:
- Changing seller for a batch of accounts
- Bulk updating warranty dates
- Moving accounts to CHECK status

---

## Dashboard & Statistics

Navigate to Dashboard from sidebar to see:

### Overview Cards
- **Total Accounts**: Total number of accounts in system
- **LIVE Accounts**: Working accounts
- **DIE Accounts**: Dead accounts
- **UNLOCK Accounts**: Locked accounts
- **AVAILABLE**: Accounts for sale
- **SOLD**: Sold accounts
- **CHECK**: Accounts being verified
- **REMOVE**: Accounts marked for deletion

### Charts

#### Distribution by Seller
Bar chart showing how many accounts each seller has provided

#### Distribution by Type
Pie chart showing breakdown by iCloud type

### Auto-Refresh
Dashboard automatically refreshes every 30 seconds to show latest data

---

## Managing Sellers & Types

### Adding New Seller
Sellers are automatically added when importing CSV data with new seller names.

### Adding New iCloud Type
Types are automatically created when importing CSV with new type names. Keywords are extracted automatically:
- "OLD", "FRESH", "NEW"
- "5G", "5GB"
- "APPSTORE"
- "GMAIL", "ICLOUD"

---

## CSV File Formats

### Main Import Format
For importing into database using `import-csv.py`:

```csv
ID,DATE BUY,ICLOUD TYPE,SELLER,WARRANTY DATE,CHECK LIVE,SOLD,DATE SELL,CUSTOMER,ICLOUD,PASSWORD,Q1,Q2,Q3,DOB,COUNTRY,garcia eric,CREATED,DATE CHANGE,INFO1,INFO2,INFO3,AFTER CHECK
1035,24-12-2025,SUPER OLD ICLOUD 5G APPSTORE,Ss_TS,,,SOLD,10-01-2026,plati,email@icloud.com,pass123,answer1,answer2,answer3,12/1/1989,USA,Name Here,2025-03-02 21:28:00,2025-05-12 2:57:00,info1,info2,info3,checked
```

### Live/Die Update Format
```csv
email@icloud.com,LIVE
another@icloud.com,DIE,newpass
locked@icloud.com,UNLOCK
```

Or with status messages (Chinese):
```csv
email@icloud.com,newpass,country,phone,support,查询完成,LIVE
dead@icloud.com,pass,country,phone,support,帐号或密码错误,DIE
locked@icloud.com,pass,country,phone,support,帐号已被锁定,UNLOCK
```

### Full Info Update Format
```csv
email@icloud.com,password,q1,q2,q3,1990-01-01,USA,John Doe,2025-02-12 10:00:00,2025-02-12 10:00:00,info1,check note
```

---

## Tips & Best Practices

### Daily Operations

1. **Morning Check**:
   - Go to Dashboard to see overview
   - Check AVAILABLE accounts count
   - Review any CHECK status accounts

2. **Processing Orders**:
   - Filter AVAILABLE + LIVE accounts
   - Select quantity needed
   - Export with "Mark as SOLD" action
   - Add customer name and date

3. **Account Verification**:
   - Export accounts as "Mark as CHECK"
   - Verify externally
   - Import results with Live/Die Update
   - Dead accounts auto-marked as DIE

4. **Inventory Management**:
   - Regularly check Dashboard stats
   - Monitor seller performance
   - Review type distribution

### Performance Tips

- Use filters to reduce data load
- Clear selections after bulk operations
- Refresh page if data seems stale
- Use pagination for large result sets

### Data Quality

- Always fill required fields (email, password, q1-q3)
- Use consistent seller names
- Keep type names standardized
- Add notes in info fields for tracking

### Export Best Practices

- Test with small export first
- Use custom templates for specific formats
- Always set post-action if exporting for sale
- Keep export files organized by date

### Update Best Practices

- Backup data before large updates
- Validate CSV format before uploading
- Use Custom Update for simple field changes
- Use Full Data Update only when necessary
- Always review update results notification

---

## Common Workflows

### Workflow 1: Selling Accounts
```
1. Filter: AVAILABLE + LIVE
2. Select needed quantity
3. Export → Mark as SOLD
4. Enter customer name
5. Download and send to customer
```

### Workflow 2: Checking New Stock
```
1. Import new accounts (import-csv.py)
2. Select new accounts
3. Export → Mark as CHECK
4. Verify accounts externally
5. Import results → Live/Die Update
6. Filter: LIVE + CHECK
7. Bulk Update → AVAILABLE
```

### Workflow 3: Managing Dead Accounts
```
1. Filter: DIE
2. Review age and seller
3. Select outdated accounts
4. Custom Update → REMOVE
5. Or: Delete permanently
```

### Workflow 4: Seller Performance Review
```
1. Go to Dashboard
2. Check Distribution by Seller chart
3. Filter by specific seller
4. Review LIVE vs DIE ratio
5. Export seller report
```

---

## Keyboard Shortcuts (Future)

| Shortcut | Action |
|----------|--------|
| Ctrl/Cmd + K | Focus search |
| Ctrl/Cmd + E | Open export modal |
| Ctrl/Cmd + U | Open update modal |
| Ctrl/Cmd + A | Select all visible |
| Escape | Close modal/Clear selection |

---

## Mobile Usage

### Responsive Features
- Cards replace table on mobile
- Simplified filters
- Touch-friendly buttons
- Swipe gestures (coming soon)

### Mobile Tips
- Rotate to landscape for better view
- Use filters to reduce results
- Pin frequently used views

---

## Troubleshooting

### "No accounts found"
- Check filters are not too restrictive
- Clear all filters and try again
- Verify data was imported

### Export not downloading
- Check browser popup blocker
- Ensure accounts match filter criteria
- Try different format (CSV vs TXT)

### Update not working
- Verify CSV format matches exactly
- Check email addresses are correct
- Ensure no special characters in data
- Review error notification for details

---

**Need Help?**
- Check API logs in backend terminal
- Review browser console for errors
- Verify database connection
- Check CSV file encoding (UTF-8)

---

**Version**: 1.0.0
**Last Updated**: 2026-02-12
