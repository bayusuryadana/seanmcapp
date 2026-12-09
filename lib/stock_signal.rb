# frozen_string_literal: true

# The status of a stock, computed once so the UI chips and the Telegram alert agree.
module StockSignal
  # The first matching rule wins. Owned: sell > sell or double-down (-20% from buy) > double-down >
  # good price to add > near target (within 5% of fair) > hold.
  OWNED = [
    ['time_to_sell', ->(s, cur, _buy) { cur >= s[:fair_price] }],
    ['consider_sell_or_double_down', ->(_s, cur, buy) { buy.positive? && cur * 100 <= buy * 80 }],
    ['consider_double_down', ->(s, cur, buy) { cur <= s[:best_price] && buy.positive? && cur < buy }],
    ['good_price_to_add', ->(s, cur, _buy) { cur <= s[:best_price] }],
    ['near_target', ->(s, cur, _buy) { cur * 100 >= s[:fair_price] * 95 }],
    ['hold', ->(*) { true }]
  ].freeze

  ALERT_LABELS = {
    'time_to_sell' => 'time to sell',
    'consider_sell_or_double_down' => 'consider sell or double-down',
    'consider_double_down' => 'consider double-down'
  }.freeze

  module_function

  def for(stock)
    current = stock[:current_price] or return 'no_price'
    return current <= stock[:best_price] ? 'buy_zone' : 'watch' unless stock[:status]

    buy = stock[:buy_price].to_i
    OWNED.find { |_, rule| rule.call(stock, current, buy) }.first
  end

  # The single daily Telegram message, grouped into Wishlist and Portfolio. Empty when nothing needs attention.
  def alert(stocks)
    wishlist = []
    portfolio = []
    stocks.each do |s|
      if s[:signal] == 'buy_zone'
        wishlist << "• #{s[:name]} hitting best price"
      elsif (label = ALERT_LABELS[s[:signal]])
        portfolio << "• #{s[:name]}: #{label}#{change_from_buy(s)}"
      end
    end
    sections = []
    sections << "📉 Wishlist\n#{wishlist.join("\n")}" unless wishlist.empty?
    sections << "💼 Portfolio\n#{portfolio.join("\n")}" unless portfolio.empty?
    sections.join("\n\n")
  end

  def change_from_buy(stock)
    buy = stock[:buy_price].to_i
    return '' unless stock[:current_price] && buy.positive?

    format(' (%+.1f%% from buy)', (stock[:current_price] - buy).fdiv(buy) * 100)
  end
end
