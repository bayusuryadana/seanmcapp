# frozen_string_literal: true

require 'simplecov'
SimpleCov.start do
  enable_coverage :branch
  skip '/spec/'
  skip 'lib/jobs.rb' # wiring, started from config.ru
  minimum_coverage line: 90
end

ENV['RACK_ENV'] = 'test'
ENV['DATABASE_URL'] = ENV.fetch('TEST_DATABASE_URL', 'postgres://postgres:test@localhost:54329/postgres')
ENV['APPS_PASSWORD'] = 'secret-pass'
ENV['APPS_SECRET_KEY'] = 'test-signing-key-at-least-32-bytes-long'
ENV['TELEGRAM_BOT_ENDPOINT'] = 'https://telegram.test/botX'
ENV['TELEGRAM_PERSONAL_CHAT_ID'] = '1'
ENV['TELEGRAM_GROUP_CHAT_ID'] = '2'

$LOAD_PATH.unshift File.expand_path('../lib', __dir__)
require 'rack/test'
require 'webmock/rspec'
require 'db'

# Specs run against a throwaway Postgres (see the readme), never the real database.
abort 'Refusing to run: DATABASE_URL must point to localhost' unless ENV['DATABASE_URL'].include?('@localhost')
DB.run(File.read(File.expand_path('../db/schema.sql', __dir__)))

RSpec.configure do |config|
  config.before do
    DB.run('TRUNCATE wallets, allocations, wallet_templates, stocks RESTART IDENTITY')
  end
  config.disable_monkey_patching!
end
