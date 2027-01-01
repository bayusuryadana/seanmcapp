# frozen_string_literal: true

require_relative 'db'
require_relative 'errors'

# The wallet ledger: one row per entry, with a monthly dashboard aggregated in SQL.
module Wallets
  EXPENSE_CATEGORIES = ['Daily', 'Rent', 'Travel', 'Fashion', 'IT Stuff', 'Misc', 'Wellness', 'Funding'].freeze
  IDR_PER_SGD = 12_700
  CHART_MONTHS = 6
  COLUMNS = %i[id date name category currency amount status account].freeze

  module_function

  # YYYYMM as an integer, e.g. 202412.
  def month!(value)
    ok = value.is_a?(Integer) && value.between?(100_000, 999_999) && (value % 100).between?(1, 12)
    raise ValidationError, 'month must be in YYYYMM format' unless ok

    value
  end

  def dashboard(month)
    sums = totals(month)
    {
      chart: { balance: balance_history(month) },
      allocations: allocations(month / 100),
      savings: { dbs: sums[:dbs_saved], bca: sums[:bca_saved] },
      planned: { sgd: sums[:dbs_planned], idr: sums[:bca_planned] },
      detail: DB[:wallets].select(*COLUMNS).where(date: month).order(:id).all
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
        INSERT INTO wallets (date, name, category, currency, amount, status, account)
        SELECT :month, t.name, t.category, t.currency, t.amount, 'planned', t.account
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

  # Per account: everything done so far (saved; on_cc does not count yet) and every entry up to `month` (planned).
  def totals(month)
    DB.fetch(<<~SQL, month: month).first
      SELECT
        COALESCE(SUM(amount) FILTER (WHERE account = 'DBS' AND status = 'done'), 0) AS dbs_saved,
        COALESCE(SUM(amount) FILTER (WHERE account = 'BCA' AND status = 'done'), 0) AS bca_saved,
        COALESCE(SUM(amount) FILTER (WHERE account = 'DBS' AND date <= :month), 0) AS dbs_planned,
        COALESCE(SUM(amount) FILTER (WHERE account = 'BCA' AND date <= :month), 0) AS bca_planned
      FROM wallets
    SQL
  end

  # The DBS balance after each month, cumulative, for the last months up to `month`, newest first.
  def balance_history(month)
    DB.fetch(<<~SQL, month: month, months: CHART_MONTHS).all
      SELECT date, sum FROM (
        SELECT date, CAST(SUM(SUM(amount)) OVER (ORDER BY date) AS bigint) AS sum
        FROM wallets
        WHERE account = 'DBS' AND date <= :month
        GROUP BY date
      ) running
      ORDER BY date DESC
      LIMIT :months
    SQL
  end

  # Year-to-date expense per category (in SGD) next to its allocation. BCA rows are converted one by one,
  # truncating towards zero, which is what integer division does in Postgres.
  def allocations(year)
    allocated = DB[:allocations].to_hash(:category, :amount)
    params = { from: (year * 100) + 1, to: (year * 100) + 12, categories: EXPENSE_CATEGORIES, rate: IDR_PER_SGD }
    spent = DB.fetch(<<~SQL, params)
      SELECT category, CAST(-SUM(CASE account WHEN 'DBS' THEN amount ELSE amount / :rate END) AS bigint) AS spent
      FROM wallets
      WHERE status = 'done' AND account IN ('DBS', 'BCA') AND date BETWEEN :from AND :to AND category IN :categories
      GROUP BY category
    SQL
              .to_hash(:category, :spent)
    EXPENSE_CATEGORIES.map { |c| { name: c, expense: spent[c] || 0, alloc: allocated[c] || 0 } }
  end
end
