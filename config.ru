# frozen_string_literal: true

$LOAD_PATH.unshift File.expand_path('lib', __dir__)
require 'dotenv/load' if ENV['RACK_ENV'] != 'production' && Gem.loaded_specs.key?('dotenv')
require 'db'
require 'jobs'
require 'news'
require 'stocks'
require 'telegram'
require 'web'
require 'yahoo'

telegram = Telegram.new(Settings.telegram_endpoint)
stocks = Stocks.new(yahoo: Yahoo.new, telegram: telegram, chat_id: Settings.personal_chat_id)
Web.opts[:stocks] = stocks

Thread.new { stocks.warm } # price history for the summary and the progression
Jobs.start(news: News.new(telegram: telegram, chat_id: Settings.group_chat_id), stocks: stocks)

run Web.freeze.app
