-- Tables the app uses. Production already has them; the specs load this file into a local database.
CREATE TABLE IF NOT EXISTS wallets (
  id       serial,
  date     integer NOT NULL, -- YYYYMM
  name     varchar NOT NULL,
  category varchar NOT NULL,
  currency varchar NOT NULL,
  amount   integer NOT NULL,
  done     boolean NOT NULL,
  account  varchar NOT NULL
);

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
