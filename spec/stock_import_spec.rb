# frozen_string_literal: true

require 'stock_import'

RSpec.describe StockImport do
  def stock(name, owned: false, best: 100, fair: 200, consider_sell: false)
    { name: name, status: owned, best_price: best, fair_price: fair, consider_sell: consider_sell }
  end

  def table(count)
    rows = (1..count).map do |i|
      " #{i}    #{('AAA'..'ZZZ').to_a[i - 1][0, 3]}A    #{i + 8}    1,000   2,000     AA      comment     Low"
    end
    "DAFTAR ISI\n\n#{rows.join("\n")}\n\n Catatan: foo 9,999 AAAA"
  end

  def sections(count, line = 'Best buying price: Di bawah 1,500')
    Array.new(count) { "text\n#{line}\n" }
  end

  describe '.parse' do
    it 'reads the table and the best prices in order, with the ticker on the next line' do
      text = "DAFTAR ISI\n 1    BMRI    9     3,700   6,500     AA      Comment     Moderate\n " \
             "2           26    725     1,200     A       Comment     Moderate\n      NCKL\n" + (3..10).map { |i|
                                                                                                  " #{i} ABC#{('A'..'H').to_a[i - 3]}  5  1  2,400  AAA  x  Low\n"
                                                                                                }.join
      pages = ['cover', text, "Best buying price: 500 - 550\n" + (1..9).map {
        "Best buying price: Di bawah 4,000\n"
      }.join]
      entries = described_class.parse(pages)
      expect(entries.size).to eq 10
      expect(entries.first.to_a).to eq ['BMRI', 6500, 'AA', 550]
      expect(entries[1].code).to eq 'NCKL'
    end

    it 'fails when the table, the rows or the prices are missing' do
      expect { described_class.parse(['nothing']) }.to raise_error(ValidationError, /summary table/)
      expect { described_class.parse([table(3)]) }.to raise_error(ValidationError, /at least/)
      expect do
        described_class.parse([table(10), 'Best buying price: 1'])
      end.to raise_error(ValidationError, /best buying prices/)
    end

    it 'treats a line without numbers as no best price' do
      expect(described_class.best_price('Tidak ada')).to eq 0
    end
  end

  describe '.pages' do
    it 'rejects what is not a readable PDF' do
      expect { described_class.pages('hello') }.to raise_error(ValidationError, /not a PDF/)
      expect { described_class.pages('%PDF-broken') }.to raise_error(ValidationError, /Could not read/)
      expect do
        described_class.pages("%PDF-#{'x' * described_class::MAX_PDF}")
      end.to raise_error(ValidationError, /large/)
    end
  end

  describe '.plan' do
    let(:entries) do
      [described_class::Entry.new('OLDA', 300, 'A', 120), described_class::Entry.new('NOBE', 300, 'A', 0),
       described_class::Entry.new('NEWA', 500, 'AA', 400), described_class::Entry.new('NEWB', 500, 'A', 400),
       described_class::Entry.new('NEWC', 500, 'AAA', 0), described_class::Entry.new('HIGH', 100, 'A', 150)]
    end
    let(:stocks) do
      [stock('OLDA', owned: true), stock('NOBE', best: 90), stock('HIGH'), stock('WISH'), stock('OWND', owned: true),
       stock('DONE', owned: true, consider_sell: true)]
    end

    it 'decides an action per stock' do
      plan = described_class.plan(entries, stocks)
      actions = plan[:rows].to_h { |r| [r[:name], r[:action]] }
      expect(actions).to eq('HIGH' => 'update', 'NEWA' => 'insert', 'NOBE' => 'update_fair', 'OLDA' => 'update',
                            'OWND' => 'consider_sell', 'WISH' => 'remove')
      expect(plan[:skipped]).to eq 2
      expect(plan[:rows].find { |r| r[:name] == 'HIGH' }[:warning]).to match(/not below/)
      expect(plan[:rows].find { |r| r[:name] == 'NOBE' }).to include(new_best: 90, new_fair: 300)
    end
  end

  describe '.check_removals' do
    it 'refuses to remove more than half of the wishlist' do
      wishlist = Array.new(4) { |i| stock("W#{i}") }
      expect { described_class.check_removals(2, wishlist) }.not_to raise_error
      expect { described_class.check_removals(3, wishlist) }.to raise_error(ValidationError, /looks wrong/)
    end
  end

  describe '.preview' do
    it 'parses, plans and checks removals' do
      allow(described_class).to receive(:pages).and_return([table(10), *sections(10)])
      stocks = Array.new(3) { |i| stock("GONE#{i}") }
      expect { described_class.preview('pdf', stocks) }.to raise_error(ValidationError, /looks wrong/)
      expect(described_class.preview('pdf', [])[:rows].size).to eq 10
    end
  end

  describe '.validate' do
    let(:stocks) { [stock('WISH'), stock('OWND', owned: true), stock('W2'), stock('W3')] }

    def check(row) = described_class.validate([row], stocks)

    it 'accepts every action when valid' do
      rows = [{ 'name' => 'wish', 'action' => 'update', 'best_price' => 1, 'fair_price' => 2 },
              { 'name' => 'W2', 'action' => 'update_fair', 'fair_price' => 2 },
              { 'name' => 'NEW', 'action' => 'insert', 'best_price' => 1, 'fair_price' => 2 },
              { 'name' => 'OWND', 'action' => 'consider_sell' },
              { 'name' => 'W3', 'action' => 'remove' }]
      expect(described_class.validate(rows, stocks).size).to eq 5
    end

    it 'rejects bad rows with the stock name' do
      [
        [{ 'name' => '', 'action' => 'update' }, /invalid or duplicate/],
        [{ 'name' => 'NONE', 'action' => 'update', 'best_price' => 1, 'fair_price' => 1 }, /NONE: stock not found/],
        [{ 'name' => 'WISH', 'action' => 'update', 'best_price' => 0, 'fair_price' => 1 }, />\s*0/],
        [{ 'name' => 'WISH', 'action' => 'insert', 'best_price' => 1, 'fair_price' => 1 }, /already exists/],
        [{ 'name' => 'WISH', 'action' => 'consider_sell' }, /owned/],
        [{ 'name' => 'OWND', 'action' => 'remove' }, /never removed/],
        [{ 'name' => 'WISH', 'action' => 'dance' }, /unknown action/]
      ].each { |row, message| expect { check(row) }.to raise_error(ValidationError, message) }
    end

    it 'rejects duplicates and mass removal' do
      dup = { 'name' => 'WISH', 'action' => 'update', 'best_price' => 1, 'fair_price' => 2 }
      expect { described_class.validate([dup, dup], stocks) }.to raise_error(ValidationError, /duplicate/)
      removals = %w[WISH W2 W3].map { |n| { 'name' => n, 'action' => 'remove' } }
      expect { described_class.validate(removals, stocks) }.to raise_error(ValidationError, /looks wrong/)
    end
  end
end
