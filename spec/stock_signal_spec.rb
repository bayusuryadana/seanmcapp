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

  describe '.daily_update' do
    let(:date) { Date.new(2026, 12, 19) }

    it 'lists the day move of each holding and the portfolio against the index' do
      holdings = [{ name: 'BBCA', price: 9_250.0, change: 110.0, percentage: 1.2 },
                  { name: 'TLKM', price: 3_100.0, change: -25.0, percentage: -0.8 },
                  { name: 'GOTO' }]
      expect(described_class.daily_update(date, holdings, total: 0.4, index: -0.2)).to eq(
        "📊 Daily Update · Sat 19 Dec\n💼 Holdings\n• BBCA  9,250  ▲ +1.2% (+110)\n" \
        "• TLKM  3,100  ▼ -0.8% (-25)\n• GOTO  n/a\nPortfolio today: ▲ +0.4% (JKSE ▼ -0.2%)"
      )
    end

    it 'leaves out the total line when unknown and is empty without holdings' do
      holdings = [{ name: 'BBCA', price: 100.0, change: 0.0, percentage: 0.0 }]
      expect(described_class.daily_update(date, holdings)).not_to include('Portfolio today')
      expect(described_class.daily_update(date, [])).to eq ''
    end
  end

  describe '.message' do
    it 'puts the alerts under their own heading below the update' do
      expect(described_class.message('UPDATE', 'ALERT')).to eq "UPDATE\n\n🔔 Alerts\nALERT"
      expect(described_class.message('UPDATE', '')).to eq 'UPDATE'
      expect(described_class.message('', 'ALERT')).to eq "🔔 Alerts\nALERT"
      expect(described_class.message('', '')).to eq ''
    end
  end
end
