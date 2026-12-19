# frozen_string_literal: true

require 'stocks'
require 'yahoo'

RSpec.describe Stocks do
  let(:today) { Date.today }
  let(:yahoo) { instance_double(Yahoo) }
  let(:telegram) { double('telegram', send_message: true) }
  let(:service) { described_class.new(yahoo: yahoo, telegram: telegram, chat_id: 7) }

  def series(*closes) = closes.each_with_index.map { |c, i| Price.new(today - (closes.size - 1 - i), c.to_f) }

  def input(overrides = {})
    { 'name' => 'bbca', 'best_price' => 100, 'fair_price' => 200, 'status' => false }.merge(overrides)
  end

  describe 'CRUD' do
    it 'creates, lists with a signal, updates and deletes' do
      created = service.create(input)
      expect(created).to include(name: 'BBCA', status: false, consider_sell: false, signal: 'no_price')

      updated = service.update('BBCA',
                               input('status' => true, 'buy_price' => 150, 'lot' => 2, 'buy_date' => '2024-01-05'))
      expect(updated).to include(status: true, lot: 2, buy_date: '2024-01-05')
      expect(service.all.map { |s| s[:name] }).to eq ['BBCA']

      service.delete('BBCA')
      expect(service.all).to eq []
    end

    it 'rejects duplicates, future buy dates, bad dates and missing stocks' do
      service.create(input)
      expect { service.create(input) }.to raise_error(ValidationError, /exists/)
      expect do
        service.create(input('name' => 'x', 'buy_date' => (today + 1).iso8601))
      end.to raise_error(ValidationError, /future/)
      expect do
        service.create(input('name' => 'x', 'buy_date' => 'tomorrow'))
      end.to raise_error(ValidationError, /YYYY-MM-DD/)
      expect { service.create(input('name' => ' ')) }.to raise_error(ValidationError, /name/)
      expect { service.update('NONE', input) }.to raise_error(NotFound)
      expect { service.delete('NONE') }.to raise_error(NotFound)
    end

    it 'drops the consider-sell label when a stock is no longer owned' do
      DB[:stocks].insert(name: 'GONE', best_price: 1, fair_price: 2, status: Sequel.lit("B'1'"), consider_sell: true)
      expect(service.update('GONE', input('name' => 'GONE', 'status' => true))[:consider_sell]).to be true
      expect(service.update('GONE', input('name' => 'GONE', 'status' => false))[:consider_sell]).to be false
    end
  end

  describe 'prices' do
    before do
      service.create(input('name' => 'OWND', 'status' => true, 'lot' => 10, 'buy_price' => 100))
      service.create(input('name' => 'WISH'))
      allow(yahoo).to receive(:index_history).and_return(series(7_000, 7_100, 7_200, 7_300, 7_400, 7_500, 7_700))
      allow(yahoo).to receive(:stock_history).with('OWND').and_return(series(100, 110, 120, 130, 140, 150, 160))
      allow(yahoo).to receive(:stock_history).with('WISH').and_raise('boom')
    end

    it 'refreshes prices, keeps going when one stock fails and returns the stocks' do
      stocks = service.refresh.to_h { |s| [s[:name], s] }
      expect(stocks['OWND'][:current_price]).to eq 160
      expect(stocks['WISH'][:current_price]).to be_nil
    end

    it 'summarises the portfolio against the index' do
      service.refresh
      summary = service.summary('1d')
      expect(summary[:jkse]).to include(delta: 200.0)
      expect(summary[:portfolio]).to include(delta: 10_000.0) # 1000 shares * (160 - 150)
      expect(summary[:positions].keys).to eq ['OWND']
      expect(summary[:benchmark][:percentage]).to be_within(0.001).of(2.666)
    end

    it 'builds the progression of the portfolio and the index' do
      service.refresh
      points = service.progression('5d')
      expect(points.size).to eq 6
      expect(points.first).to eq(date: (today - 5).iso8601, index: 0.0, portfolio: 0.0)
      expect(points.last[:portfolio]).to be_within(0.001).of(45.4545)
      expect(service.progression('all')).to eq points
    end

    it 'groups a long range per month' do
      long = (0...90).map { |i| Price.new(today - 89 + i, 100.0 + i) }
      allow(yahoo).to receive(:index_history).and_return(long)
      allow(yahoo).to receive(:stock_history).with('OWND').and_return(long)
      service.refresh
      expect(service.progression('1y').size).to be <= 4
      expect(service.progression('6mo').size).to be > service.progression('1y').size
    end

    it 'rejects bad periods and reports missing data' do
      expect { service.summary('2d') }.to raise_error(ValidationError)
      expect { service.progression('2d') }.to raise_error(ValidationError)
      expect { service.summary('1d') }.to raise_error(Unavailable)
      expect { service.progression('5d') }.to raise_error(Unavailable)
    end

    it 'is unavailable with no owned lots' do
      DB[:stocks].where(name: 'OWND').update(lot: nil)
      service.refresh
      expect { service.summary('1d') }.to raise_error(Unavailable, /portfolio/)
      expect { service.progression('5d') }.to raise_error(Unavailable, /holdings/)
    end

    it 'warms the cache and does not fetch twice at once' do
      service.warm
      expect(service.summary('1d')).to include(:jkse)
      mutex = service.instance_variable_get(:@refresh)
      mutex.lock
      expect(yahoo).not_to receive(:index_history)
      service.refresh
      mutex.unlock
    end
  end

  describe '#import' do
    def add(name, owned: false, flagged: false)
      DB[:stocks].insert(name: name, best_price: 10, fair_price: 20, status: Sequel.lit(owned ? "B'1'" : "B'0'"),
                         consider_sell: flagged)
    end

    it 'applies every action, clears and sets the label, and refreshes touched stocks' do
      %w[UPDA FAIR W1 W2 W3 W4].each { |n| add(n) }
      add('OWND', owned: true)
      add('OLDO', owned: true, flagged: true)
      allow(yahoo).to receive_messages(stock_history: series(5, 6), index_history: series(1, 2))
      rows = [
        { 'name' => 'UPDA', 'action' => 'update', 'best_price' => 11, 'fair_price' => 21 },
        { 'name' => 'FAIR', 'action' => 'update_fair', 'fair_price' => 22 },
        { 'name' => 'new', 'action' => 'insert', 'best_price' => 5, 'fair_price' => 9 },
        { 'name' => 'OWND', 'action' => 'consider_sell' },
        { 'name' => 'OLDO', 'action' => 'update', 'best_price' => 12, 'fair_price' => 23 },
        { 'name' => 'W1', 'action' => 'remove' }
      ]
      expect(service.import(rows)).to eq(inserted: 1, updated: 3, removed: 1, flagged: 1)
      stocks = service.all.to_h { |s| [s[:name], s] }
      expect(stocks['UPDA']).to include(best_price: 11, fair_price: 21, current_price: 6)
      expect(stocks['FAIR']).to include(best_price: 10, fair_price: 22)
      expect(stocks['NEW']).to include(status: false, best_price: 5)
      expect(stocks['OWND'][:consider_sell]).to be true
      expect(stocks['OLDO'][:consider_sell]).to be false
      expect(stocks).not_to have_key('W1')
      expect(stocks['W2'][:current_price]).to be_nil
    end

    it 'changes nothing when one row is invalid' do
      add('W1')
      rows = [{ 'name' => 'W1', 'action' => 'update', 'best_price' => 11, 'fair_price' => 21 },
              { 'name' => 'NONE', 'action' => 'update', 'best_price' => 1, 'fair_price' => 1 }]
      expect { service.import(rows) }.to raise_error(ValidationError)
      expect(DB[:stocks].where(name: 'W1').get(:best_price)).to eq 10
    end
  end

  describe '#run' do
    let(:jakarta_today) { Time.now.getlocal('+07:00').to_date }

    def series_to(date, *closes) = closes.each_with_index.map { |c, i| Price.new(date - (closes.size - 1 - i), c.to_f) }

    it 'sends the update with the alerts as one message' do
      service.create(input('name' => 'BUYZ', 'best_price' => 500))
      service.create(input('name' => 'OWND', 'status' => true, 'lot' => 1, 'buy_price' => 100, 'fair_price' => 1000))
      service.create(input('name' => 'NOHI', 'status' => true, 'lot' => 1, 'buy_price' => 100, 'fair_price' => 1000))
      allow(yahoo).to receive(:stock_history).with('BUYZ').and_return(series_to(jakarta_today, 400, 400))
      allow(yahoo).to receive(:stock_history).with('OWND').and_return(series_to(jakarta_today, 1_000, 1_010))
      allow(yahoo).to receive(:stock_history).with('NOHI').and_raise('boom')
      allow(yahoo).to receive(:index_history).and_return(series_to(jakarta_today, 7_000, 7_070))
      service.run
      expect(telegram).to have_received(:send_message).with(7, <<~TEXT.chomp)
        📊 Daily Update · #{jakarta_today.strftime('%a %-d %b')}
        💼 Holdings
        • NOHI  n/a
        • OWND  1,010  ▲ +1.0% (+10)

        🔔 Alerts
        📉 Wishlist
        • BUYZ hitting best price

        💼 Portfolio
        • OWND: time to sell (+910.0% from buy)
      TEXT
    end

    it 'sends only the update when nothing needs attention' do
      service.create(input('name' => 'OWND', 'status' => true, 'lot' => 1, 'buy_price' => 1_000, 'fair_price' => 2_000))
      allow(yahoo).to receive(:stock_history).and_return(series_to(jakarta_today, 1_010, 990))
      allow(yahoo).to receive(:index_history).and_return(series_to(jakarta_today, 100, 99))
      service.run
      expect(telegram).to have_received(:send_message).with(7, a_string_including('▼ -2.0% (-20)')
        .and(a_string_including('JKSE ▼ -1.0%')).and(satisfy { |t| !t.include?('Alerts') }))
    end

    it 'sends nothing when the market did not trade today' do
      service.create(input('name' => 'OWND', 'status' => true, 'lot' => 1, 'buy_price' => 100))
      allow(yahoo).to receive(:stock_history).and_return(series_to(jakarta_today - 1, 100, 110))
      allow(yahoo).to receive(:index_history).and_return(series_to(jakarta_today - 1, 1, 2))
      service.run
      expect(telegram).not_to have_received(:send_message)
    end

    it 'sends nothing when the index could not be fetched' do
      allow(yahoo).to receive(:index_history).and_raise('down')
      service.run
      expect(telegram).not_to have_received(:send_message)
    end

    it 'stays quiet when nothing is owned and nothing needs attention' do
      allow(yahoo).to receive(:index_history).and_return(series_to(jakarta_today, 1, 2))
      service.run
      expect(telegram).not_to have_received(:send_message)
    end
  end
end
