#!/usr/bin/env python3
"""
Tool: Update Full Account Information
Category: data
Created: 2026-02-12
Purpose: Process "update full infor sample.csv" and update account details
Usage: python tools/data/update-full-info.py <csv_file> <db_connection_string>
"""

import csv
import sys
import psycopg2
from datetime import datetime
import os

def parse_datetime(dt_str):
    """Parse datetime formats from CSV"""
    if not dt_str or dt_str.strip() == '':
        return None

    formats = ['%Y-%m-%d %H:%M:%S', '%Y-%m-%d %H:%M:%S.%f', '%Y-%m-%d']
    for fmt in formats:
        try:
            return datetime.strptime(dt_str.strip(), fmt)
        except ValueError:
            continue
    return None

def update_full_info(csv_file, db_conn_string):
    """Main update function - only update non-empty fields"""
    try:
        conn = psycopg2.connect(db_conn_string)
        cursor = conn.cursor()

        updated = 0
        not_found = 0
        errors = 0

        with open(csv_file, 'r', encoding='utf-8') as f:
            # Read header to understand column structure
            first_line = f.readline()
            f.seek(0)

            reader = csv.DictReader(f)

            for row in reader:
                try:
                    # First column is email
                    email = None
                    values = list(row.values())

                    if values and '@' in values[0]:
                        email = values[0].strip()
                    else:
                        continue

                    # Build dynamic update query
                    update_fields = []
                    params = []

                    # Map CSV columns to database columns
                    # Expected format: icloud,password,q1,q2,q3,dob,country,name,created,date_change,info1,after_check
                    field_mapping = {
                        1: 'password',
                        2: 'q1',
                        3: 'q2',
                        4: 'q3',
                        5: 'dob',
                        6: 'country',
                        7: 'garcia_eric',  # name field
                        8: 'created',
                        9: 'date_change',
                        10: 'info1',
                        11: 'after_check'
                    }

                    for idx, (col_idx, db_field) in enumerate(field_mapping.items()):
                        if col_idx < len(values):
                            value = values[col_idx]

                            # Skip empty values - NEVER overwrite with empty
                            if value and value.strip() != '':
                                # Special handling for datetime fields
                                if db_field in ['created', 'date_change']:
                                    value = parse_datetime(value)
                                    if value:
                                        update_fields.append(f"{db_field} = %s")
                                        params.append(value)
                                else:
                                    update_fields.append(f"{db_field} = %s")
                                    params.append(value.strip())

                    # Only proceed if there are fields to update
                    if update_fields:
                        query = f"UPDATE accounts SET {', '.join(update_fields)} WHERE LOWER(icloud) = LOWER(%s)"
                        params.append(email)

                        cursor.execute(query, params)

                        if cursor.rowcount > 0:
                            updated += 1
                        else:
                            not_found += 1
                            print(f"Warning: Email not found: {email}", file=sys.stderr)

                        if updated % 50 == 0:
                            print(f"Updated {updated} records...", flush=True)
                            conn.commit()

                except Exception as e:
                    errors += 1
                    print(f"Error processing row: {e}", file=sys.stderr)
                    print(f"Row data: {values[0] if values else 'unknown'}", file=sys.stderr)

        conn.commit()
        cursor.close()
        conn.close()

        print(f"\n=== Update Complete ===")
        print(f"Successfully updated: {updated}")
        print(f"Not found in database: {not_found}")
        print(f"Errors: {errors}")

        return 0 if errors == 0 else 1

    except Exception as e:
        print(f"Fatal error: {e}", file=sys.stderr)
        return 1

if __name__ == '__main__':
    if len(sys.argv) < 3:
        print("Usage: python update-full-info.py <csv_file> <db_connection_string>")
        print("Example: python update-full-info.py update.csv 'postgresql://user:pass@localhost/dbname'")
        sys.exit(1)

    csv_file = sys.argv[1]
    db_conn = sys.argv[2]

    if not os.path.exists(csv_file):
        print(f"Error: CSV file not found: {csv_file}", file=sys.stderr)
        sys.exit(1)

    sys.exit(update_full_info(csv_file, db_conn))
