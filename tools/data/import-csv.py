#!/usr/bin/env python3
"""
Tool: CSV Data Importer
Category: data
Created: 2026-02-12
Purpose: Import icloud sample.csv into PostgreSQL database
Usage: python tools/data/import-csv.py <csv_file> <db_connection_string>
"""

import csv
import sys
import psycopg2
from psycopg2 import sql
from datetime import datetime
import os

def parse_date(date_str):
    """Parse various date formats from CSV"""
    if not date_str or date_str.strip() == '':
        return None

    # Try different formats
    formats = ['%d-%m-%Y', '%Y-%m-%d', '%m/%d/%Y', '%d/%m/%Y']
    for fmt in formats:
        try:
            return datetime.strptime(date_str.strip(), fmt).date()
        except ValueError:
            continue
    return None

def parse_datetime(dt_str):
    """Parse datetime formats from CSV"""
    if not dt_str or dt_str.strip() == '':
        return None

    formats = ['%Y-%m-%d %H:%M:%S', '%Y-%m-%d %H:%M:%S.%f']
    for fmt in formats:
        try:
            return datetime.strptime(dt_str.strip(), fmt)
        except ValueError:
            continue
    return None

def get_or_create_seller(cursor, seller_name):
    """Get seller ID or create new seller"""
    if not seller_name or seller_name.strip() == '':
        return None

    cursor.execute("SELECT id FROM sellers WHERE name = %s", (seller_name,))
    result = cursor.fetchone()

    if result:
        return result[0]
    else:
        cursor.execute("INSERT INTO sellers (name) VALUES (%s) RETURNING id", (seller_name,))
        return cursor.fetchone()[0]

def get_or_create_icloud_type(cursor, type_name):
    """Get icloud_type ID or create new type with keywords"""
    if not type_name or type_name.strip() == '':
        return None

    cursor.execute("SELECT id FROM icloud_types WHERE name = %s", (type_name,))
    result = cursor.fetchone()

    if result:
        return result[0]
    else:
        # Extract keywords
        keywords = []
        type_upper = type_name.upper()

        if 'OLD' in type_upper or '2016' in type_upper or '2015' in type_upper:
            keywords.append('OLD')
        if 'FRESH' in type_upper or 'NEW' in type_upper:
            keywords.append('FRESH')
        if '5G' in type_upper or '5GB' in type_upper:
            keywords.append('5G')
        if 'APPSTORE' in type_upper:
            keywords.append('APPSTORE')
        if 'GMAIL' in type_upper:
            keywords.append('GMAIL')
        if 'ICLOUD' in type_upper:
            keywords.append('ICLOUD')

        cursor.execute(
            "INSERT INTO icloud_types (name, keywords) VALUES (%s, %s) RETURNING id",
            (type_name, keywords)
        )
        return cursor.fetchone()[0]

def import_csv(csv_file, db_conn_string):
    """Main import function"""
    try:
        conn = psycopg2.connect(db_conn_string)
        cursor = conn.cursor()

        imported = 0
        errors = 0
        skipped = 0

        with open(csv_file, 'r', encoding='utf-8') as f:
            reader = csv.DictReader(f)

            for row in reader:
                try:
                    # Skip if email is empty
                    if not row.get('ICLOUD') or row['ICLOUD'].strip() == '':
                        skipped += 1
                        continue

                    # Get or create foreign keys
                    seller_id = get_or_create_seller(cursor, row.get('SELLER'))
                    icloud_type_id = get_or_create_icloud_type(cursor, row.get('ICLOUD TYPE'))

                    # Parse dates
                    date_buy = parse_date(row.get('DATE BUY'))
                    warranty_date = parse_date(row.get('WARRANTY DATE'))
                    date_sell = parse_date(row.get('DATE SELL'))
                    created = parse_datetime(row.get('CREATED'))
                    date_change = parse_datetime(row.get('DATE CHANGE'))

                    # Determine check_live status
                    check_live = 'LIVE'  # Default
                    if row.get('CHECK LIVE'):
                        cl = row['CHECK LIVE'].upper().strip()
                        if cl in ['LIVE', 'DIE', 'UNLOCK']:
                            check_live = cl

                    # Determine sold_status
                    sold_status = 'AVAILABLE'  # Default
                    if row.get('SOLD'):
                        ss = row['SOLD'].upper().strip()
                        if ss in ['AVAILABLE', 'SOLD', 'REMOVE', 'CHECK']:
                            sold_status = ss

                    # Insert account
                    cursor.execute("""
                        INSERT INTO accounts (
                            date_buy, icloud_type_id, seller_id, warranty_date,
                            check_live, sold_status, date_sell, customer,
                            icloud, password, q1, q2, q3, dob, country,
                            garcia_eric, created, date_change,
                            info1, info2, info3, after_check
                        ) VALUES (
                            %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s
                        )
                        ON CONFLICT (icloud) DO UPDATE SET
                            date_buy = EXCLUDED.date_buy,
                            icloud_type_id = EXCLUDED.icloud_type_id,
                            seller_id = EXCLUDED.seller_id,
                            warranty_date = EXCLUDED.warranty_date,
                            check_live = EXCLUDED.check_live,
                            sold_status = EXCLUDED.sold_status,
                            date_sell = EXCLUDED.date_sell,
                            customer = EXCLUDED.customer,
                            password = EXCLUDED.password,
                            q1 = EXCLUDED.q1,
                            q2 = EXCLUDED.q2,
                            q3 = EXCLUDED.q3,
                            dob = EXCLUDED.dob,
                            country = EXCLUDED.country,
                            garcia_eric = EXCLUDED.garcia_eric,
                            date_change = EXCLUDED.date_change,
                            info1 = EXCLUDED.info1,
                            info2 = EXCLUDED.info2,
                            info3 = EXCLUDED.info3,
                            after_check = EXCLUDED.after_check
                    """, (
                        date_buy, icloud_type_id, seller_id, warranty_date,
                        check_live, sold_status, date_sell, row.get('CUSTOMER'),
                        row['ICLOUD'], row.get('PASSWORD', ''),
                        row.get('Q1', ''), row.get('Q2', ''), row.get('Q3', ''),
                        row.get('DOB'), row.get('COUNTRY'),
                        row.get('garcia eric'), created, date_change,
                        row.get('INFO1'), row.get('INFO2'), row.get('INFO3'), row.get('AFTER CHECK')
                    ))

                    imported += 1

                    if imported % 100 == 0:
                        print(f"Imported {imported} records...", flush=True)
                        conn.commit()

                except Exception as e:
                    errors += 1
                    print(f"Error importing row: {e}", file=sys.stderr)
                    print(f"Row data: {row.get('ICLOUD', 'unknown')}", file=sys.stderr)

        conn.commit()
        cursor.close()
        conn.close()

        print(f"\n=== Import Complete ===")
        print(f"Successfully imported: {imported}")
        print(f"Skipped (empty email): {skipped}")
        print(f"Errors: {errors}")

        return 0 if errors == 0 else 1

    except Exception as e:
        print(f"Fatal error: {e}", file=sys.stderr)
        return 1

if __name__ == '__main__':
    if len(sys.argv) < 3:
        print("Usage: python import-csv.py <csv_file> <db_connection_string>")
        print("Example: python import-csv.py icloud_sample.csv 'postgresql://user:pass@localhost/dbname'")
        sys.exit(1)

    csv_file = sys.argv[1]
    db_conn = sys.argv[2]

    if not os.path.exists(csv_file):
        print(f"Error: CSV file not found: {csv_file}", file=sys.stderr)
        sys.exit(1)

    sys.exit(import_csv(csv_file, db_conn))
