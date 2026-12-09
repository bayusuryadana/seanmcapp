# frozen_string_literal: true

require 'sequel'
require_relative 'settings'

DB = Sequel.connect(Settings.database_url, max_connections: 10, logger: nil)
