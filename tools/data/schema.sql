-- Tool: PostgreSQL Database Schema for iCloud Account Management
-- Category: data
-- Created: 2026-02-12
-- Purpose: Complete database schema with indexes for performance

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Drop tables if exist (for clean reinstall)
DROP TABLE IF EXISTS accounts CASCADE;
DROP TABLE IF EXISTS sellers CASCADE;
DROP TABLE IF EXISTS icloud_types CASCADE;

-- Sellers table (dynamic tags)
CREATE TABLE sellers (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- iCloud Types table (dynamic tags)
CREATE TABLE icloud_types (
    id SERIAL PRIMARY KEY,
    name VARCHAR(200) UNIQUE NOT NULL,
    keywords TEXT[], -- Array for searchable keywords like 'OLD', 'FRESH', '5G', 'APPSTORE'
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Main Accounts table
CREATE TABLE accounts (
    id SERIAL PRIMARY KEY,

    -- Purchase info
    date_buy DATE,
    icloud_type_id INTEGER REFERENCES icloud_types(id) ON DELETE SET NULL,
    seller_id INTEGER REFERENCES sellers(id) ON DELETE SET NULL,
    warranty_date DATE,

    -- Status fields
    check_live VARCHAR(20) DEFAULT 'LIVE' CHECK (check_live IN ('LIVE', 'DIE', 'UNLOCK')),
    sold_status VARCHAR(20) DEFAULT 'AVAILABLE' CHECK (sold_status IN ('AVAILABLE', 'SOLD', 'REMOVE', 'CHECK')),

    -- Sale info
    date_sell DATE,
    customer VARCHAR(200),

    -- Required account credentials
    icloud VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    q1 VARCHAR(255) NOT NULL,
    q2 VARCHAR(255) NOT NULL,
    q3 VARCHAR(255) NOT NULL,

    -- Optional fields
    dob VARCHAR(50),
    country VARCHAR(100),
    garcia_eric TEXT, -- Original column from CSV

    -- Metadata
    created TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    date_change TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    -- Additional info
    info1 TEXT,
    info2 TEXT,
    info3 TEXT,
    after_check TEXT
);

-- Indexes for performance (critical for 50k-100k records)
CREATE INDEX idx_accounts_icloud ON accounts(icloud);
CREATE INDEX idx_accounts_seller_id ON accounts(seller_id);
CREATE INDEX idx_accounts_icloud_type_id ON accounts(icloud_type_id);
CREATE INDEX idx_accounts_sold_status ON accounts(sold_status);
CREATE INDEX idx_accounts_check_live ON accounts(check_live);
CREATE INDEX idx_accounts_date_buy ON accounts(date_buy);
CREATE INDEX idx_accounts_date_sell ON accounts(date_sell);
CREATE INDEX idx_accounts_customer ON accounts(customer);
CREATE INDEX idx_accounts_created ON accounts(created);

-- Composite indexes for common queries
CREATE INDEX idx_accounts_status_combo ON accounts(sold_status, check_live);
CREATE INDEX idx_accounts_seller_type ON accounts(seller_id, icloud_type_id);

-- Full-text search index for customer names
CREATE INDEX idx_accounts_customer_text ON accounts USING gin(to_tsvector('english', COALESCE(customer, '')));

-- Function to auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    NEW.date_change = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Trigger for accounts table
CREATE TRIGGER update_accounts_updated_at BEFORE UPDATE ON accounts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Trigger for sellers table
CREATE TRIGGER update_sellers_updated_at BEFORE UPDATE ON sellers
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Trigger for icloud_types table
CREATE TRIGGER update_icloud_types_updated_at BEFORE UPDATE ON icloud_types
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert default sellers from CSV analysis
INSERT INTO sellers (name) VALUES
    ('Ss_TS'),
    ('Nader'),
    ('Omar'),
    ('Joseph'),
    ('Tokyo'),
    ('Fawzy')
ON CONFLICT (name) DO NOTHING;

-- Insert default icloud types from CSV analysis
INSERT INTO icloud_types (name, keywords) VALUES
    ('SUPER OLD ICLOUD 5G APPSTORE', ARRAY['OLD', '5G', 'APPSTORE', 'ICLOUD']),
    ('GMAIL NEW - APPSTORE', ARRAY['FRESH', 'GMAIL', 'APPSTORE']),
    ('GMAIL 8MO - APPSTORE 5GB', ARRAY['GMAIL', '8MO', 'APPSTORE', '5GB']),
    ('ICLOUD 2016 - ICLOUD ONLY', ARRAY['OLD', '2016', 'ICLOUD']),
    ('FRESH ICLOUD 5G', ARRAY['FRESH', '5G', 'ICLOUD'])
ON CONFLICT (name) DO NOTHING;

-- Create view for easy querying with joined data
CREATE OR REPLACE VIEW accounts_full AS
SELECT
    a.id,
    a.date_buy,
    it.name as icloud_type,
    s.name as seller,
    a.warranty_date,
    a.check_live,
    a.sold_status,
    a.date_sell,
    a.customer,
    a.icloud,
    a.password,
    a.q1,
    a.q2,
    a.q3,
    a.dob,
    a.country,
    a.garcia_eric,
    a.created,
    a.date_change,
    a.info1,
    a.info2,
    a.info3,
    a.after_check,
    a.updated_at
FROM accounts a
LEFT JOIN sellers s ON a.seller_id = s.id
LEFT JOIN icloud_types it ON a.icloud_type_id = it.id;

-- Statistics views for dashboard
CREATE OR REPLACE VIEW dashboard_stats AS
SELECT
    COUNT(*) as total_accounts,
    COUNT(CASE WHEN check_live = 'LIVE' THEN 1 END) as live_count,
    COUNT(CASE WHEN check_live = 'DIE' THEN 1 END) as die_count,
    COUNT(CASE WHEN check_live = 'UNLOCK' THEN 1 END) as unlock_count,
    COUNT(CASE WHEN sold_status = 'AVAILABLE' THEN 1 END) as available_count,
    COUNT(CASE WHEN sold_status = 'SOLD' THEN 1 END) as sold_count,
    COUNT(CASE WHEN sold_status = 'CHECK' THEN 1 END) as check_count,
    COUNT(CASE WHEN sold_status = 'REMOVE' THEN 1 END) as remove_count
FROM accounts;

COMMENT ON TABLE accounts IS 'Main table storing iCloud/Gmail account information';
COMMENT ON TABLE sellers IS 'Dynamic list of sellers (tags)';
COMMENT ON TABLE icloud_types IS 'Dynamic list of iCloud account types (tags with keywords)';
COMMENT ON VIEW accounts_full IS 'Denormalized view of accounts with seller and type names';
COMMENT ON VIEW dashboard_stats IS 'Aggregated statistics for dashboard';
