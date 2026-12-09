# frozen_string_literal: true

require 'pdf/reader'
require 'stringio'
require_relative 'errors'

# Reads the quarterly EIP edition (a PDF) and plans how the stored stocks change.
#
#   In the edition: update best and fair (fair only when there is no best number); an owned stock also loses its label.
#   Not in the edition: owned -> "consider sell", wishlist -> remove.
#   New in the edition: rated AA/AAA with a best price -> insert to the wishlist, otherwise skipped.
module StockImport
  Entry = Struct.new(:code, :fair, :rating, :best)

  MAX_PDF = 20 << 20
  # A table with fewer rows than this means the layout changed, so nothing is applied.
  MIN_ROWS = 10
  # "1 BMRI 9 3,700 6,500 AA ..." The ticker may sit on the line below the row.
  # rubocop:disable-next Layout/LineLength
  ROW = /(\d{1,2})[ \t]+(?:([A-Z]{4})[ \t]+)?\d{1,3}[ \t]+[\d,]+[ \t]+([\d,]+)[ \t]+(AAA|AA|A)\b[^\n]*(?:\n[ \t]*([A-Z]{4})[ \t]*$)?/
  BEST = /best buying price:([^\n]*)/i
  ACTIONS = %w[update update_fair insert consider_sell remove].freeze

  module_function

  def pages(data)
    raise ValidationError, 'PDF is too large' if data.bytesize > MAX_PDF
    raise ValidationError, 'File is not a PDF' unless data.start_with?('%PDF-')

    PDF::Reader.new(StringIO.new(data)).pages.map(&:text)
  rescue PDF::Reader::MalformedPDFError, PDF::Reader::UnsupportedFeatureError, PDF::Reader::InvalidObjectError
    raise ValidationError, 'Could not read this PDF'
  end

  def number(text) = text.delete(',').to_i

  # The upper end of the numbers in a "Best buying price" line: "Di bawah 4,000" -> 4000, "500 - 550" -> 550.
  def best_price(line) = line.scan(/\d[\d,]*/).map { |n| number(n) }.max || 0

  def parse(pages)
    start = pages.index { |p| p.include?('DAFTAR ISI') } or
      raise ValidationError, 'Could not find the summary table in this PDF'
    text = pages[start].split('Catatan:').first
    entries = text.to_enum(:scan, ROW).map do
      m = Regexp.last_match
      Entry.new(m[2] || m[5], number(m[3]), m[4], 0)
    end
    if entries.size < MIN_ROWS
      raise ValidationError, "Could only read #{entries.size} rows from the summary table, " \
                             "expected at least #{MIN_ROWS}. Check the PDF"
    end

    # Each stock's section ends with exactly one "Best buying price" line, in table order.
    lines = pages[(start + 1)..].join("\n").scan(BEST).flatten
    if lines.size != entries.size
      raise ValidationError, "Found #{entries.size} stocks but #{lines.size} best buying prices. Check the PDF"
    end

    entries.zip(lines) { |entry, line| entry.best = best_price(line) }
    entries
  end

  def preview(data, stocks)
    plan = plan(parse(pages(data)), stocks)
    check_removals(plan[:rows].count { |r| r[:action] == 'remove' }, stocks)
    plan
  end

  def plan(entries, stocks)
    by_name = stocks.to_h { |s| [s[:name].upcase, s] }
    rows = []
    skipped = 0
    entries.each do |e|
      row = { name: e.code, action: 'update', owned: false, old_best: 0, new_best: e.best,
              old_fair: 0, new_fair: e.fair }
      row[:rating] = e.rating
      if (s = by_name[e.code])
        row.merge!(name: s[:name], owned: s[:status], old_best: s[:best_price], old_fair: s[:fair_price])
        row.merge!(action: 'update_fair', new_best: s[:best_price]) if e.best.zero?
      elsif %w[AA AAA].include?(e.rating) && e.best.positive?
        row[:action] = 'insert'
      else
        skipped += 1
        next
      end
      row[:warning] = 'Best price is not below fair price' if row[:new_best] >= row[:new_fair]
      rows << row
    end
    rows.concat(missing_rows(stocks, entries.map(&:code)))
    { rows: rows.sort_by { |r| r[:name] }, skipped: skipped }
  end

  # Stored stocks that are not in the edition: owned ones get labelled once, wishlist ones are removed.
  def missing_rows(stocks, codes)
    stocks.reject { |s| codes.include?(s[:name].upcase) || (s[:status] && s[:consider_sell]) }.map do |s|
      { name: s[:name], action: s[:status] ? 'consider_sell' : 'remove', owned: s[:status],
        old_best: s[:best_price], new_best: s[:best_price], old_fair: s[:fair_price], new_fair: s[:fair_price] }
    end
  end

  # Refuses an import that would remove more than half of the wishlist.
  def check_removals(removals, stocks)
    wishlist = stocks.count { |s| !s[:status] }
    return unless removals * 2 > wishlist

    raise ValidationError, "This looks wrong: it would remove #{removals} of #{wishlist} wishlist stocks. Check the PDF"
  end

  # Checks every row against the stored stocks, so a bad row changes nothing. Returns [row, stock] steps.
  def validate(rows, stocks)
    by_name = stocks.to_h { |s| [s[:name].upcase, s] }
    seen = {}
    steps = rows.map do |row|
      key = row['name'].to_s.strip.upcase
      raise ValidationError, 'invalid or duplicate stock name' if key.empty? || seen[key]

      seen[key] = true
      stock = by_name[key]
      check_row(row, stock) { |msg| raise ValidationError, "#{key}: #{msg}" }
      [row, stock]
    end
    check_removals(steps.count { |row, _| row['action'] == 'remove' }, stocks)
    steps
  end

  def check_row(row, stock)
    best_ok = row['best_price'].to_i.positive?
    fair_ok = row['fair_price'].to_i.positive?
    case row['action']
    when 'update', 'update_fair'
      yield 'stock not found' unless stock
      yield 'best_price and fair_price must be > 0' unless fair_ok && (row['action'] == 'update_fair' || best_ok)
    when 'insert'
      yield 'stock already exists' if stock
      yield 'best_price and fair_price must be > 0' unless best_ok && fair_ok
    when 'consider_sell'
      yield 'only an owned stock can be labelled' unless stock && stock[:status]
    when 'remove'
      yield 'stock not found' unless stock
      yield 'an owned stock is never removed' if stock[:status]
    else yield 'unknown action'
    end
  end
end
