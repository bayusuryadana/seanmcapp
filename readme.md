# Seanmcapp3

Personal apps: a wallet tracker, a stock tracker and a resume page.
Port of [seanmcapp](https://github.com/bayusuryadana/seanmcapp).

- **Backend** (`lib/`, `config.ru`): Ruby, Roda, Sequel on Postgres. It also runs the daily jobs in-process
  (`rufus-scheduler`, Asia/Jakarta): news at 09:00 and the daily stock update and alerts at 19:00 (skipped when the market did not trade), both sent to Telegram.
- **UI** (`ui/`): React, MUI, Vite. The backend serves it from `ui/.build`.
- **Contract** (`contracts/openapi.yaml`): the one model for the API. The backend validates requests and
  responses against it, and `ui/src/schema.d.ts` is generated from it (`cd ui && yarn types`). CI fails when it is stale.

## Run
1. Copy `.env.example` to `.env` and fill it in. `APPS_SECRET_KEY` should be at least 32 bytes.
2. Create the tables with `db/schema.sql`.
3. Backend: `bundle install && bundle exec puma -C config/puma.rb` (port 8080).
4. UI: `cd ui && yarn install && yarn dev` (proxies `/api` to port 8080).

## Test
```sh
docker run -d --name seanmcapp-test-pg -p 54329:5432 -e POSTGRES_PASSWORD=test postgres:16-alpine
bundle exec rubocop && bundle exec rspec     # 90% line coverage gate
cd ui && yarn lint && yarn test --coverage   # 90% coverage gate
```
Specs refuse to run against a database that is not on `localhost`. Override the URL with `TEST_DATABASE_URL`.

## Deploy (Heroku)
One web dyno. Buildpacks in order: `heroku/nodejs`, then `heroku/ruby`. `heroku-postbuild` builds the UI.

## Contact
feel free to contact me at bayusuryadana@gmail.com  
happy coding ^^
