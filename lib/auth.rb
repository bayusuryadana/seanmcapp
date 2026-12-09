# frozen_string_literal: true

require 'jwt'
require 'rack/utils'
require_relative 'settings'

# One shared password. A token is valid for 12 hours.
module Auth
  SUBJECT = 'wallet-user'
  TTL = 12 * 3600

  module_function

  def issue(password)
    return unless Rack::Utils.secure_compare(password.to_s, Settings.password)

    now = Time.now.to_i
    JWT.encode({ sub: SUBJECT, iat: now, exp: now + TTL }, Settings.secret_key, 'HS256')
  end

  def valid?(header)
    token = header.to_s.delete_prefix('Bearer ')
    JWT.decode(token, Settings.secret_key, true, algorithm: 'HS256').first['sub'] == SUBJECT
  rescue JWT::DecodeError
    false
  end
end
