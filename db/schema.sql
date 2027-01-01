-- Tables the app uses. Production already has them; the specs load this file into a local database.
CREATE TABLE IF NOT EXISTS wallets (
  id       serial PRIMARY KEY,
  date     integer NOT NULL, -- YYYYMM
  name     varchar NOT NULL,
  category varchar NOT NULL,
  currency varchar NOT NULL,
  amount   integer NOT NULL,
  status   varchar NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'on_cc', 'done')), -- on_cc: charged to the card, not deducted yet
  account  varchar NOT NULL
);
-- The dashboard filters by month (detail, year to date) and sums per account up to a month (balance, planned).
-- On production run them once with CREATE INDEX CONCURRENTLY to avoid blocking writes.
CREATE INDEX IF NOT EXISTS wallets_date_idx ON wallets (date);
CREATE INDEX IF NOT EXISTS wallets_account_date_idx ON wallets (account, date) INCLUDE (amount, status);

CREATE TABLE IF NOT EXISTS allocations (
  category varchar PRIMARY KEY,
  amount   integer NOT NULL
);

CREATE TABLE IF NOT EXISTS wallet_templates (
  id       serial PRIMARY KEY,
  name     text NOT NULL,
  category text NOT NULL,
  currency text NOT NULL,
  amount   integer NOT NULL,
  account  text NOT NULL
);

CREATE TABLE IF NOT EXISTS stocks (
  name          varchar PRIMARY KEY,
  best_price    bigint,
  current_price bigint,
  fair_price    bigint,
  status        bit NOT NULL, -- B'1' owned, B'0' wishlist
  buy_price     integer,
  lot           integer,
  buy_date      date,
  consider_sell boolean NOT NULL DEFAULT false
);
