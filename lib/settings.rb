# frozen_string_literal: true

require 'logger'
require 'uri'

LOG = Logger.new($stdout)

# Configuration, read from the environment when asked for.
module Settings
  module_function

  def env(key) = ENV.fetch(key) { raise "#{key} is not set" }

  def database_url
    ENV['DATABASE_URL'] || begin
      enc = ->(value) { URI.encode_www_form_component(value) }
      "postgres://#{enc.call(env('DATABASE_USER'))}:#{enc.call(env('DATABASE_PASS'))}@#{env('DATABASE_HOST')}:5432/" \
      "#{env('DATABASE_NAME')}?sslmode=require"
    end
  end

  def password = env('APPS_PASSWORD')
  def secret_key = env('APPS_SECRET_KEY')
  def telegram_endpoint = env('TELEGRAM_BOT_ENDPOINT')
  def personal_chat_id = Integer(env('TELEGRAM_PERSONAL_CHAT_ID'))
  def group_chat_id = Integer(env('TELEGRAM_GROUP_CHAT_ID'))
end
