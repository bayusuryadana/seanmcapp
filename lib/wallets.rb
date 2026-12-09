# frozen_string_literal: true

require_relative 'db'
require_relative 'errors'

# The wallet ledger: one row per entry, with a monthly dashboard computed from all rows.
module Wallets
  EXPENSE_CATEGORIES = ['Daily', 'Rent', 'Travel', 'Fashion', 'IT Stuff', 'Misc', 'Wellness', 'Funding'].freeze
  IDR_PER_SGD = 12_700
  CHART_MONTHS = 6
  COLUMNS = %i[id date name category currency amount done account].freeze

  module_function

  # YYYYMM as an integer, e.g. 202412.
  def month!(value)
    ok = value.is_a?(Integer) && value.between?(100_000, 999_999) && (value % 100).between?(1, 12)
    raise ValidationError, 'month must be in YYYYMM format' unless ok

    value
  end

  def dashboard(month)
    wallets = DB[:wallets].select(*COLUMNS).order(:id).all
    {
      chart: { balance: balance_history(wallets, month) },
      allocations: allocations(wallets, month / 100),
      savings: { dbs: total(wallets, 'DBS') { |w| w[:done] }, bca: total(wallets, 'BCA') { |w| w[:done] } },
      planned: { sgd: total(wallets, 'DBS') { |w| month >= w[:date] },
                 idr: total(wallets, 'BCA') { |w| month >= w[:date] } },
      detail: wallets.select { |w| w[:date] == month }
    }
  end

  def create(input) = DB[:wallets].returning(*COLUMNS).insert(row(input)).first

  def update(id, input)
    DB[:wallets].where(id: id).returning(*COLUMNS).update(row(input)).first or raise NotFound, 'not found'
  end

  def delete(id)
    raise NotFound, 'not found' if DB[:wallets].where(id: id).delete.zero?
  end

  # Copies every template into the month, skipping entries that already exist there.
  def apply_template(month)
    month!(month)
    total, inserted = DB.fetch(<<~SQL, month: month).first.values_at(:total, :inserted)
      WITH ins AS (
        INSERT INTO wallets (date, name, category, currency, amount, done, account)
        SELECT :month, t.name, t.category, t.currency, t.amount, false, t.account
        FROM wallet_templates t
        WHERE NOT EXISTS (
          SELECT 1 FROM wallets w
          WHERE w.date = :month AND w.name = t.name AND w.category = t.category AND w.currency = t.currency
        )
        RETURNING id
      )
      SELECT (SELECT COUNT(*) FROM wallet_templates) AS total, (SELECT COUNT(*) FROM ins) AS inserted
    SQL
    raise NotFound, 'not found' if total.zero?

    { inserted: inserted, skipped: total - inserted }
  end

  def row(input) = input.slice(*(COLUMNS - [:id]).map(&:to_s)).transform_keys(&:to_sym)

  # The DBS balance after each month, cumulative, for the last months up to `month`, newest first.
  def balance_history(wallets, month)
    sums = wallets.select { |w| w[:account] == 'DBS' && w[:date] <= month }
                  .group_by { |w| w[:date] }.transform_values { |ws| ws.sum { |w| w[:amount] } }
    running = 0
    sums.sort.map { |date, sum| { date: date, sum: running += sum } }.last(CHART_MONTHS).reverse
  end

  # Year-to-date expense per category (in SGD) next to its allocation.
  def allocations(wallets, year)
    allocated = DB[:allocations].to_hash(:category, :amount)
    spent = Hash.new(0)
    wallets.each do |w|
      next unless w[:done] && w[:date] / 100 == year && EXPENSE_CATEGORIES.include?(w[:category])

      case w[:account]
      when 'DBS' then spent[w[:category]] -= w[:amount]
      when 'BCA' then spent[w[:category]] -= (w[:amount] / IDR_PER_SGD.to_f).truncate
      end
    end
    EXPENSE_CATEGORIES.map { |c| { name: c, expense: spent[c], alloc: allocated[c] || 0 } }
  end

  def total(wallets, account, &filter)
    wallets.select { |w| w[:account] == account && filter.call(w) }.sum { |w| w[:amount] }
  end
end
