# frozen_string_literal: true

require 'stock_signal'

RSpec.describe StockSignal do
  def owned(current, buy: 200, best: 100, fair: 300)
    { status: true, current_price: current, buy_price: buy, best_price: best, fair_price: fair }
  end

  it 'applies the owned rules in order' do
    {
      'no_price' => owned(nil), 'time_to_sell' => owned(300),
      'consider_sell_or_double_down' => owned(160), 'consider_double_down' => owned(100, buy: 110),
      'good_price_to_add' => owned(100, buy: nil), 'near_target' => owned(285), 'hold' => owned(200)
    }.each { |signal, stock| expect(described_class.for(stock)).to eq(signal), signal }
  end

  it 'lets a big loss beat double-down and ignores a missing buy price' do
    expect(described_class.for(owned(90))).to eq 'consider_sell_or_double_down'
    expect(described_class.for(owned(90, buy: 0))).to eq 'good_price_to_add'
  end

  it 'marks the wishlist as buy zone or watch' do
    wish = { status: false, best_price: 100, current_price: 100 }
    expect(described_class.for(wish)).to eq 'buy_zone'
    expect(described_class.for(wish.merge(current_price: 101))).to eq 'watch'
  end

  describe '.alert' do
    it 'groups wishlist and portfolio and shows the change from buy' do
      stocks = [
        { name: 'AAAA', signal: 'buy_zone' },
        { name: 'BBBB', signal: 'time_to_sell', current_price: 330, buy_price: 300 },
        { name: 'CCCC', signal: 'consider_double_down', current_price: 100, buy_price: nil },
        { name: 'DDDD', signal: 'hold' }
      ]
      expect(described_class.alert(stocks)).to eq(
        "📉 Wishlist\n• AAAA hitting best price\n\n" \
        "💼 Portfolio\n• BBBB: time to sell (+10.0% from buy)\n• CCCC: consider double-down"
      )
    end

    it 'is empty when nothing needs attention' do
      expect(described_class.alert([{ name: 'X', signal: 'hold' }])).to eq ''
    end
  end
end
