# frozen_string_literal: true

require 'date'
require 'json'
require_relative 'http'

Price = Struct.new(:date, :close)

# Daily closes of the last year from Yahoo Finance.
class Yahoo
  URL = 'https://query1.finance.yahoo.com/v8/finance/chart/%<symbol>s?range=1y&interval=1d'

  def stock_history(name) = history("#{name}.jk")
  def index_history = history('%5EJKSE')

  private

  def history(symbol)
    result = JSON.parse(Http.get(format(URL, symbol: symbol))).dig('chart', 'result', 0)
    times = result&.dig('timestamp').to_a
    closes = result&.dig('indicators', 'quote', 0, 'close').to_a
    raise 'stock history not found in json' if times.empty? || times.size != closes.size

    times.zip(closes).filter_map { |time, close| Price.new(Time.at(time).utc.to_date, close.to_f) if close }
  end
end
