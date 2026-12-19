# frozen_string_literal: true

require 'date'
require_relative 'db'
require_relative 'errors'
require_relative 'price_cache'
require_relative 'stock_import'
require_relative 'stock_signal'

# The portfolio (owned) and the wishlist, with prices from Yahoo and the performance against the JKSE index.
class Stocks
  SUMMARY_PERIODS = %w[1d 5d 1mo 3mo 6mo 1y ytd].freeze
  PROGRESSION_PERIODS = %w[5d 1mo 3mo 6mo 1y ytd].freeze
  COLUMNS = %i[name best_price current_price fair_price status buy_price lot buy_date consider_sell].freeze
  INDEX = '^JKSE'
  Holding = Struct.new(:history, :shares, :since)

  def initialize(yahoo:, telegram: nil, chat_id: nil)
    @yahoo = yahoo
    @telegram = telegram
    @chat_id = chat_id
    @cache = PriceCache.new
    @refresh = Mutex.new
  end

  def table = DB[:stocks].select(*COLUMNS.map { |c| c == :status ? Sequel.lit('status = B\'1\'').as(:status) : c })

  # Every stock with its signal, in a stable order.
  def all
    table.order(:name).all.map do |s|
      s.merge(buy_date: s[:buy_date]&.iso8601, signal: StockSignal.for(s))
    end
  end

  # The raw rows (buy_date as a Date), for the import and the summary.
  def records = table.order(:name).all

  def create(input)
    row = row(input)
    DB[:stocks].insert(db_row(row))
    find(row[:name])
  rescue Sequel::UniqueConstraintViolation
    raise ValidationError, 'stock already exists'
  end

  def update(name, input)
    row = row(input.merge('name' => name))
    raise NotFound, 'not found' if DB[:stocks].where(name: name).update(db_row(row, update: true)).zero?

    find(name)
  end

  def delete(name)
    raise NotFound, 'not found' if DB[:stocks].where(name: name).delete.zero?
  end

  def find(name) = all.find { |s| s[:name] == name }

  # Applies a confirmed import in one go, then fetches fresh prices for the stocks it touched.
  def import(rows)
    steps = StockImport.validate(rows, records)
    result = { inserted: 0, updated: 0, removed: 0, flagged: 0 }
    flag = []
    unflag = []
    touched = []
    steps.each do |row, stock|
      case row['action']
      when 'update', 'update_fair'
        changes = { fair_price: row['fair_price'] }
        changes[:best_price] = row['best_price'] if row['action'] == 'update'
        DB[:stocks].where(name: stock[:name]).update(changes)
        unflag << stock[:name]
        touched << stock[:name]
        result[:updated] += 1
      when 'insert'
        name = row['name'].strip.upcase
        DB[:stocks].insert(name: name, best_price: row['best_price'], fair_price: row['fair_price'],
                           status: Sequel.lit("B'0'"))
        touched << name
        result[:inserted] += 1
      when 'consider_sell' then flag << stock[:name]
                                result[:flagged] += 1
      when 'remove' then DB[:stocks].where(name: stock[:name]).delete
                         result[:removed] += 1
      end
    end
    DB[:stocks].where(name: unflag).update(consider_sell: false)
    DB[:stocks].where(name: flag).update(consider_sell: true)
    fetch_prices(touched)
    result
  end

  # Fetches the latest prices into the database and the cache, and returns the stocks.
  def refresh
    fetch_prices(nil)
    all
  end

  # The scheduled job: refresh, then send the daily update with any alerts as one message.
  # Nothing is sent when the Indonesian market did not trade today (weekend or holiday).
  def run
    refresh
    return LOG.info('market closed today, nothing sent') unless @cache.traded_on?(INDEX, jakarta_today)

    stocks = all
    update = daily_update(stocks)
    message = StockSignal.message(update, StockSignal.alert(stocks))
    @telegram.send_message(@chat_id, message) unless message.empty?
  end

  # Loads the history of every stock at startup, so summary and progression work right away.
  def warm
    fetch_prices(nil)
  end

  def summary(period)
    raise ValidationError, 'invalid period' unless SUMMARY_PERIODS.include?(period)

    latest, base = @cache.prices(INDEX, period)
    jkse = performance(latest, base)
    index_latest = @cache.price_at(INDEX, Date.today) or raise Unavailable, 'index price history is not available yet'
    current = reference = benchmark = 0.0
    positions = {}
    records.select { |s| s[:status] && s[:lot] }.each do |s|
      latest, base, base_date = @cache.prices_since(s[:name], period, s[:buy_date])
      index_base = @cache.price_at(INDEX, base_date) or raise Unavailable, 'not enough index price history'
      shares = s[:lot] * 100.0
      current += latest * shares
      reference += base * shares
      benchmark += base * shares * index_latest / index_base
      positions[s[:name]] = performance(latest * shares, base * shares)
    end
    raise Unavailable, 'portfolio has no price history' if reference.zero?

    { jkse: jkse, portfolio: performance(current, reference), positions: positions,
      benchmark: performance(benchmark, reference) }
  end

  def progression(period)
    period = '5d' if %w[all 1d].include?(period)
    raise ValidationError, 'invalid period' unless PROGRESSION_PERIODS.include?(period)

    index = history_for_period(@cache.get(INDEX), period)
    raise Unavailable, 'index price history is not available yet' if index.empty?

    holdings = records.select { |s| s[:status] && s[:lot] }
                      .map { |s| Holding.new(@cache.get(s[:name]), s[:lot] * 100.0, s[:buy_date]) }
    raise Unavailable, 'portfolio has no holdings' if holdings.empty?

    points = build_progression(index, holdings)
    raise Unavailable, 'not enough price history for progression' if points.size < 2

    aggregate(points, period)
  end

  private

  # The index only has a close for today once the market has traded. A failed fetch (already logged
  # by `refresh`) leaves it stale, so that skips the message too.
  def jakarta_today = Time.now.getlocal('+07:00').to_date

  def daily_update(stocks)
    holdings = stocks.select { |s| s[:status] }.map { |s| @cache.day_move(s[:name]) }
    summary = summary('1d')
    StockSignal.daily_update(jakarta_today, holdings, total: summary[:portfolio][:percentage],
                                                      index: summary[:jkse][:percentage])
  rescue Unavailable
    LOG.warn('no portfolio total in the daily update')
    StockSignal.daily_update(jakarta_today, holdings)
  end

  def row(input)
    name = input['name'].to_s.strip.upcase
    raise ValidationError, 'name is required' if name.empty?

    buy_date = input['buy_date'] && parse_date(input['buy_date'])
    raise ValidationError, 'buy_date cannot be in the future' if buy_date && buy_date > Date.today

    { name: name, best_price: input['best_price'], fair_price: input['fair_price'], status: input['status'],
      buy_price: input['buy_price'], lot: input['lot'], buy_date: buy_date }
  end

  def parse_date(value)
    Date.iso8601(value)
  rescue Date::Error
    raise ValidationError, 'buy_date must be YYYY-MM-DD'
  end

  def db_row(row, update: false)
    out = row.merge(status: Sequel.lit(row[:status] ? "B'1'" : "B'0'"))
    return out unless update

    # A stock that is no longer owned loses its "consider sell" label.
    out.except(:name).merge(consider_sell: Sequel.&(Sequel[:consider_sell], row[:status]))
  end

  # `names` limits the fetch to those stocks. A refresh already in progress is not repeated.
  def fetch_prices(names)
    return unless @refresh.try_lock

    begin
      records.select { |s| names.nil? || names.include?(s[:name]) }.each { |s| fetch_stock(s[:name]) }
      @cache.put(INDEX, @yahoo.index_history)
    rescue StandardError => e
      LOG.error("fetching prices: #{e.message}")
    ensure
      @refresh.unlock
    end
  end

  def fetch_stock(name)
    history = @yahoo.stock_history(name)
    @cache.put(name, history)
    DB[:stocks].where(name: name).update(current_price: history.last.close.round)
  rescue StandardError => e
    LOG.error("#{name}: #{e.message}")
  end

  def performance(current, reference)
    delta = current - reference
    { delta: delta, percentage: delta / reference * 100 }
  end

  def history_for_period(history, period)
    return [] if history.empty?
    return history.last(6) if period == '5d'

    today = Date.today
    target = period == 'ytd' ? Date.new(today.year, 1, 1) : today << PriceCache::MONTHS[period]
    from = history.index { |p| p.date >= target }
    from ? history[from..] : history
  end

  # The cumulative return of the portfolio and of the index over the given index days. Each holding
  # enters on its buy date (or the first day), and both are measured against the same invested amount.
  def build_progression(index, holdings)
    entries = Array.new(holdings.size)
    index.filter_map do |day|
      value = invested = index_value = 0.0
      complete = true
      holdings.each_with_index do |h, i|
        next if h.since && day.date < h.since

        price = PriceCache.price_at_or_before(h.history, day.date)
        (complete = false) && break unless price

        entries[i] ||= [price, day.close]
        invested += entries[i][0] * h.shares
        value += price * h.shares
        index_value += entries[i][0] * h.shares * day.close / entries[i][1]
      end
      next unless complete && invested.positive?

      { date: day.date.iso8601, index: ((index_value / invested) - 1) * 100, portfolio: ((value / invested) - 1) * 100 }
    end
  end

  # Long ranges keep the last trading day of each week (3-6 months) or month (a year or more).
  def aggregate(points, period)
    return points if %w[5d 1mo].include?(period)

    points.chunk_while { |a, b| bucket(a, period) == bucket(b, period) }.map(&:last)
  end

  def bucket(point, period)
    date = Date.iso8601(point[:date])
    %w[3mo 6mo].include?(period) ? [date.cwyear, date.cweek] : [date.year, date.month]
  end
end
