# frozen_string_literal: true

require_relative 'errors'

# Daily closes per symbol, kept in memory. Each history is an array of Price(date, close), oldest first.
class PriceCache
  MONTHS = { '1mo' => 1, '3mo' => 3, '6mo' => 6, '1y' => 12 }.freeze

  def initialize
    @history = {}
    @mutex = Mutex.new
  end

  def put(symbol, history) = @mutex.synchronize { @history[symbol] = history }
  def get(symbol) = @mutex.synchronize { (@history[symbol] || []).dup }

  # [latest, baseline] for the period.
  def prices(symbol, period)
    prices_since(symbol, period).first(2)
  end

  # [latest, baseline, baseline date]. When `since` (a buy date) is later than the period start, the
  # baseline moves to the first trading day on or after it, so a stock is measured only while it was held.
  def prices_since(symbol, period, since = nil)
    history = get(symbol)
    raise Unavailable, 'price history is not available yet' if history.size < 2

    index = baseline_index(history, period)
    raise Unavailable, 'not enough price history' if index.nil? || index.negative?

    index = history.index { |p| p.date >= since } || (history.size - 1) if since && history[index].date < since
    [history.last.close, history[index].close, history[index].date]
  end

  # The close of the last trading day on or before `day`.
  def price_at(symbol, day) = self.class.price_at_or_before(get(symbol), day)

  def self.price_at_or_before(history, day)
    history.reverse_each { |p| return p.close if p.date <= day }
    nil
  end

  private

  def baseline_index(history, period)
    case period
    when '1d' then history.size - 2
    when '5d' then history.size - 6
    when *MONTHS.keys then history.rindex { |p| p.date <= Date.today << MONTHS[period] }
    when 'ytd' then history.rindex { |p| p.date <= Date.new(Date.today.year, 1, 1) }
    else raise ValidationError, 'invalid period'
    end
  end
end
