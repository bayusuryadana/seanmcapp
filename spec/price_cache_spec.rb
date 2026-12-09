# frozen_string_literal: true

require 'date'
require 'errors'
require 'price_cache'
require 'yahoo'

RSpec.describe PriceCache do
  let(:cache) { described_class.new }
  let(:today) { Date.today }

  def history(*closes) = closes.each_with_index.map { |c, i| Price.new(today - (closes.size - 1 - i), c.to_f) }

  it 'stores history per symbol and returns copies' do
    cache.put('A', history(1, 2))
    cache.get('A').clear
    expect(cache.get('A').size).to eq 2
    expect(cache.get('NONE')).to eq []
  end

  it 'compares with the previous close for 1d and 5 days back for 5d' do
    cache.put('A', history(10, 11, 12, 13, 14, 15, 20))
    expect(cache.prices('A', '1d')).to eq [20.0, 15.0]
    expect(cache.prices('A', '5d')).to eq [20.0, 11.0]
  end

  it 'finds the last close on or before the month, year or ytd start' do
    h = [Price.new(today << 2, 1.0), Price.new(today << 1, 2.0), Price.new(today, 3.0)]
    cache.put('A', h)
    expect(cache.prices('A', '1mo')).to eq [3.0, 2.0]
  end

  it 'moves the baseline to the buy date when the stock was bought later' do
    cache.put('A', history(10, 11, 12, 13, 14, 15, 20))
    since = today - 2
    expect(cache.prices_since('A', '5d', since)).to eq [20.0, 14.0, today - 2]
    expect(cache.prices_since('A', '5d', today + 5).first(2)).to eq [20.0, 20.0]
  end

  it 'is unavailable without history, enough history, or with a bad period' do
    expect { cache.prices('A', '1d') }.to raise_error(Unavailable)
    cache.put('A', history(1, 2))
    expect { cache.prices('A', '5d') }.to raise_error(Unavailable, /enough/)
    expect { cache.prices('A', 'x') }.to raise_error(ValidationError)
  end

  it 'reads the close on or before a day' do
    cache.put('A', history(1, 2, 3))
    expect(cache.price_at('A', today - 1)).to eq 2.0
    expect(cache.price_at('A', today - 9)).to be_nil
  end
end
