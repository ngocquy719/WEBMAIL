#!/usr/bin/env python3
"""
Tool: Update Live/Die/Unlock Status
Category: data
Created: 2026-02-12
Purpose: Process "update sample - check live or die or unlock.csv" and update account status
Usage: python tools/data/update-live-die.py <csv_file> <db_connection_string> [--auto-die-others]
"""

import csv
import sys
import psycopg2
import argparse
from datetime import datetime

def determine_status(row):
    """Determine status from Chinese messages or explain column"""
    status_field = row.get('查询完成', '') or row.get('status', '')
    explain = row.get('explain', '')

    # Check for LIVE indicators
    if '查询完成' in status_field or 'LIVE' in explain.upper():
        return 'LIVE'

    # Check for UNLOCK indicators
    if '帐号已被锁定' in status_field or 'locked' in explain.lower() or 'unlock' in explain.lower():
        return 'UNLOCK'

    # Check for DIE indicators
    if any(phrase in status_field for phrase in [
        '帐号或密码错误',
        'We can not process your request',
        '你的答案与我们的记录不相符',
        'wrong password'
    ]) or 'dead' in explain.lower() or 'die' in explain.lower():
        return 'DIE'

    return None

def update_live_die(csv_file, db_conn_string, auto_die_others=False):
    """Main update function"""
    try:
        conn = psycopg2.connect(db_conn_string)
        cursor = conn.cursor()

        updated = 0
        not_found = 0
        errors = 0
        live_emails = set()

        with open(csv_file, 'r', encoding='utf-8') as f:
            reader = csv.DictReader(f)

            for row in reader:
                try:
                    email = row.get('PaulPaxton957@icloud.com') or row.get('email') or row.get('icloud')
                    password = None
                    status = None

                    # Try different column name patterns
                    if not email:
                        # First column is usually email
                        first_col = list(row.values())[0] if row else None
                        if first_col and '@' in first_col:
                            email = first_col
                            password = list(row.values())[1] if len(row.values()) > 1 else None

                    if not email or '@' not in email:
                        continue

                    status = determine_status(row)

                    if not status:
                        # Default to existing or skip
                        continue

                    # Track LIVE emails for auto-die feature
                    if status == 'LIVE':
                        live_emails.add(email.lower().strip())

                    # Update account
                    update_query = "UPDATE accounts SET check_live = %s"
                    params = [status]

                    if password:
                        update_query += ", password = %s"
                        params.append(password)

                    update_query += " WHERE LOWER(icloud) = LOWER(%s)"
                    params.append(email)

                    cursor.execute(update_query, params)

                    if cursor.rowcount > 0:
                        updated += 1
                    else:
                        not_found += 1
                        print(f"Warning: Email not found in database: {email}", file=sys.stderr)

                    if updated % 50 == 0:
                        print(f"Updated {updated} records...", flush=True)
                        conn.commit()

                except Exception as e:
                    errors += 1
                    print(f"Error processing row: {e}", file=sys.stderr)

        # Auto-die feature: mark all non-LIVE accounts in this batch as DIE
        if auto_die_others and live_emails:
            print(f"\nAuto-DIE mode: Marking accounts not in LIVE list as DIE...")
            # This would require knowing which batch of accounts to affect
            # For safety, we skip this in this implementation
            print("Warning: Auto-DIE mode not implemented in this version for safety")

        conn.commit()
        cursor.close()
        conn.close()

        print(f"\n=== Update Complete ===")
        print(f"Successfully updated: {updated}")
        print(f"Not found in database: {not_found}")
        print(f"Errors: {errors}")
        print(f"LIVE accounts found: {len(live_emails)}")

        return 0 if errors == 0 else 1

    except Exception as e:
        print(f"Fatal error: {e}", file=sys.stderr)
        return 1

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Update account live/die/unlock status')
    parser.add_argument('csv_file', help='CSV file with status updates')
    parser.add_argument('db_connection', help='PostgreSQL connection string')
    parser.add_argument('--auto-die-others', action='store_true',
                        help='Mark all other accounts in batch as DIE (use with caution)')

    args = parser.parse_args()

    import os
    if not os.path.exists(args.csv_file):
        print(f"Error: CSV file not found: {args.csv_file}", file=sys.stderr)
        sys.exit(1)

    sys.exit(update_live_die(args.csv_file, args.db_connection, args.auto_die_others))
