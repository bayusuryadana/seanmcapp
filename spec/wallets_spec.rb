# frozen_string_literal: true

require 'wallets'

RSpec.describe Wallets do
  def add(date:, amount:, account: 'DBS', category: 'Daily', status: 'done', name: 'x', currency: 'SGD')
    DB[:wallets].insert(date: date, name: name, category: category, currency: currency,
                        amount: amount, status: status, account: account)
  end

  describe '.month!' do
    it 'accepts YYYYMM and rejects the rest' do
      expect(described_class.month!(202_412)).to eq 202_412
      [nil, 'x', 99_999, 1_000_000, 202_413, 202_400].each do |bad|
        expect { described_class.month!(bad) }.to raise_error(ValidationError, /YYYYMM/)
      end
    end
  end

  describe '.dashboard' do
    it 'accumulates the DBS balance, keeps the last 6 months and lists the newest first' do
      (1..8).each { |m| add(date: 202_400 + m, amount: 100) }
      add(date: 202_401, amount: 999, account: 'BCA') # other accounts are not in the chart
      balance = described_class.dashboard(202_408)[:chart][:balance]
      expect(balance.map { |b| b[:date] }).to eq [202_408, 202_407, 202_406, 202_405, 202_404, 202_403]
      expect(balance.map { |b| b[:sum] }).to eq [800, 700, 600, 500, 400, 300]
    end

    it 'ignores months after the selected one in the chart' do
      add(date: 202_401, amount: 10)
      add(date: 202_405, amount: 20)
      expect(described_class.dashboard(202_402)[:chart][:balance]).to eq [{ date: 202_401, sum: 10 }]
    end

    it 'sums savings from done rows and planned from every row up to the month' do
      add(date: 202_401, amount: 100)
      add(date: 202_402, amount: 50, status: 'planned')
      add(date: 202_403, amount: 7, status: 'planned')
      add(date: 202_401, amount: 1_000_000, account: 'BCA', currency: 'IDR')
      add(date: 202_402, amount: 5, account: 'OTHER')
      dash = described_class.dashboard(202_402)
      expect(dash[:savings]).to eq(dbs: 100, bca: 1_000_000)
      expect(dash[:planned]).to eq(sgd: 150, idr: 1_000_000)
    end

    it 'keeps on_cc rows out of savings and expenses but in planned' do
      add(date: 202_401, amount: 100, category: 'Salary')
      add(date: 202_401, amount: -40, status: 'on_cc')
      dashboard = described_class.dashboard(202_401)
      expect(dashboard[:savings][:dbs]).to eq 100
      expect(dashboard[:planned][:sgd]).to eq 60
      expect(dashboard[:allocations].first[:expense]).to eq 0
    end

    it 'adds up this year\'s expenses per category, BCA converted at 12700 per row' do
      DB[:allocations].multi_insert([{ category: 'Daily', amount: 500 }, { category: 'Rent', amount: 900 }])
      add(date: 202_401, amount: -30, category: 'Daily')
      add(date: 202_402, amount: -20, category: 'Daily')
      add(date: 202_402, amount: -25_400, category: 'Daily', account: 'BCA') # -2 SGD
      add(date: 202_402, amount: -19_050, category: 'Daily', account: 'BCA') # -1.5 truncates to -1
      add(date: 202_402, amount: -99, category: 'Daily', status: 'planned') # not done yet
      add(date: 202_312, amount: -99, category: 'Daily')                     # last year
      add(date: 202_402, amount: -99, category: 'Salary')                    # not an expense category
      daily = described_class.dashboard(202_403)[:allocations].first
      expect(daily).to eq(name: 'Daily', expense: 53, alloc: 500)
    end

    it 'lists the 8 expense categories in a fixed order, with 0 for missing allocations' do
      names = described_class.dashboard(202_401)[:allocations]
      expect(names.map { |a| a[:name] }).to eq Wallets::EXPENSE_CATEGORIES
      expect(names.map { |a| a[:alloc] }.uniq).to eq [0]
    end

    it 'returns zeros and no rows for an empty ledger' do
      dash = described_class.dashboard(202_401)
      expect(dash).to include(chart: { balance: [] }, savings: { dbs: 0, bca: 0 }, planned: { sgd: 0, idr: 0 }, detail: [])
    end

    it 'keeps the running balance across a year boundary and counts expenses per year' do
      add(date: 202_312, amount: 100)
      add(date: 202_401, amount: -10)
      add(date: 202_312, amount: -40)
      dash = described_class.dashboard(202_401)
      expect(dash[:chart][:balance]).to eq [{ date: 202_401, sum: 50 }, { date: 202_312, sum: 60 }]
      expect(dash[:allocations].first[:expense]).to eq 10
    end

    it 'returns the entries of the month as detail' do
      add(date: 202_401, amount: 1, name: 'a')
      add(date: 202_402, amount: 2, name: 'b')
      expect(described_class.dashboard(202_402)[:detail].map { |w| w[:name] }).to eq ['b']
    end
  end

  describe 'create, update and delete' do
    let(:input) do
      { 'date' => 202_401, 'name' => 'Lunch', 'category' => 'Daily', 'currency' => 'SGD',
        'amount' => -5, 'status' => 'done', 'account' => 'DBS' }
    end

    it 'round-trips an entry' do
      created = described_class.create(input)
      expect(created).to include(id: 1, name: 'Lunch', amount: -5)
      expect(described_class.update(created[:id], input.merge('name' => 'Dinner'))[:name]).to eq 'Dinner'
      described_class.delete(created[:id])
      expect(DB[:wallets].count).to eq 0
    end

    it 'raises NotFound for a missing id' do
      expect { described_class.update(9, input) }.to raise_error(NotFound)
      expect { described_class.delete(9) }.to raise_error(NotFound)
    end
  end

  describe '.apply_template' do
    before do
      DB[:wallet_templates].multi_insert([
                                           { name: 'Rent', category: 'Rent', currency: 'SGD', amount: -900,
                                             account: 'DBS' },
                                           { name: 'Phone', category: 'Misc', currency: 'SGD', amount: -30,
                                             account: 'DBS' }
                                         ])
    end

    it 'copies the templates once and skips what exists' do
      expect(described_class.apply_template(202_401)).to eq(inserted: 2, skipped: 0)
      expect(described_class.apply_template(202_401)).to eq(inserted: 0, skipped: 2)
      expect(DB[:wallets].where(status: 'planned').count).to eq 2
    end

    it 'raises NotFound without templates and validates the month' do
      DB[:wallet_templates].delete
      expect { described_class.apply_template(202_401) }.to raise_error(NotFound)
      expect { described_class.apply_template(1) }.to raise_error(ValidationError)
    end
  end
end
