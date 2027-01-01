# frozen_string_literal: true

require 'tmpdir'
require 'web'
require 'stocks'
require 'yahoo'

RSpec.describe Web do
  include Rack::Test::Methods

  let(:yahoo) { instance_double(Yahoo, index_history: [], stock_history: []) }
  let(:stocks) { Stocks.new(yahoo: yahoo) }
  let(:token) { Auth.issue('secret-pass') }
  let(:wallet) do
    { 'date' => 202_401, 'name' => 'Lunch', 'category' => 'Daily', 'currency' => 'SGD',
      'amount' => -5, 'status' => 'done', 'account' => 'DBS' }
  end

  def app = Web.app.tap { Web.opts[:stocks] = stocks }

  def call(verb, path, body = nil, auth: true)
    header 'Authorization', "Bearer #{token}" if auth
    header 'Content-Type', 'application/json'
    send(verb, path, body && JSON.generate(body))
  end

  def json = JSON.parse(last_response.body)

  it 'logs in and rejects a wrong password' do
    call(:post, '/api/session', { password: 'secret-pass' }, auth: false)
    expect(last_response.status).to eq 201
    expect(json['token']).not_to be_empty
    call(:post, '/api/session', { password: 'nope' }, auth: false)
    expect([last_response.status, json]).to eq [401, { 'error' => 'Invalid password' }]
    call(:post, '/api/session', {}, auth: false)
    expect([last_response.status, json['error']]).to eq [422, 'password is required']
  end

  it 'requires a token for everything else' do
    call(:get, '/api/stocks', auth: false)
    expect(last_response.status).to eq 401
  end

  it 'rejects invalid JSON and non-object bodies' do
    header 'Authorization', "Bearer #{token}"
    post '/api/wallets', '{nope', 'CONTENT_TYPE' => 'application/json'
    expect([last_response.status, json['error']]).to eq [400, 'Invalid JSON']
    call(:post, '/api/wallets', [1])
    expect(last_response.status).to eq 422
  end

  it 'manages wallets' do
    call(:post, '/api/wallets', wallet)
    expect([last_response.status, json['id']]).to eq [201, 1]
    expect(Contract.valid?('Wallet', json)).to be true

    call(:put, '/api/wallets/1', wallet.merge('amount' => -9))
    expect(json['amount']).to eq(-9)
    call(:get, '/api/wallets?month=202401')
    expect(Contract.valid?('Dashboard', json)).to be true
    expect(json['detail'].size).to eq 1

    call(:delete, '/api/wallets/1')
    expect([last_response.status, last_response.body]).to eq [204, '']
    call(:delete, '/api/wallets/1')
    expect(last_response.status).to eq 404
  end

  it 'validates wallet input and month' do
    call(:post, '/api/wallets', wallet.merge('amount' => 'x'))
    expect(last_response.status).to eq 422
    call(:get, '/api/wallets?month=abc')
    expect(last_response.status).to eq 422
  end

  it 'applies the wallet templates' do
    DB[:wallet_templates].insert(name: 'Rent', category: 'Rent', currency: 'SGD', amount: -900, account: 'DBS')
    call(:post, '/api/wallet-templates/apply', { month: 202_402 })
    expect(json).to eq('inserted' => 1, 'skipped' => 0)
  end

  it 'manages stocks' do
    input = { 'name' => 'bbca', 'best_price' => 100, 'fair_price' => 200, 'status' => false }
    call(:post, '/api/stocks', input)
    expect([last_response.status, json['name']]).to eq [201, 'BBCA']
    expect(Contract.valid?('Stock', json)).to be true
    call(:put, '/api/stocks/BBCA', input.merge('status' => true))
    expect(json['status']).to be true
    call(:get, '/api/stocks')
    expect(json.size).to eq 1
    call(:delete, '/api/stocks/BBCA')
    expect(last_response.status).to eq 204
  end

  it 'refreshes and reports unavailable data' do
    call(:post, '/api/stocks/refresh')
    expect(last_response.status).to eq 200
    call(:get, '/api/stocks/summary')
    expect(last_response.status).to eq 503
    call(:get, '/api/stocks/progression?period=zzz')
    expect(last_response.status).to eq 422
  end

  it 'previews and applies an import' do
    header 'Authorization', "Bearer #{token}"
    allow(StockImport).to receive(:preview).and_return(rows: [], skipped: 0)
    post '/api/stocks/import/preview',
         file: Rack::Test::UploadedFile.new(StringIO.new('%PDF-x'), 'application/pdf', original_filename: 'a.pdf')
    expect([last_response.status, json]).to eq [200, { 'rows' => [], 'skipped' => 0 }]
    post '/api/stocks/import/preview', {}
    expect([last_response.status, json['error']]).to eq [422, 'Upload a PDF file']

    call(:post, '/api/stocks/import', { rows: [] })
    expect(json).to eq('inserted' => 0, 'updated' => 0, 'removed' => 0, 'flagged' => 0)
  end

  it 'answers 404 for unknown api paths and hides internal errors' do
    call(:get, '/api/nothing')
    expect(last_response.status).to eq 404
    allow(Wallets).to receive(:dashboard).and_raise('secret detail')
    allow(LOG).to receive(:error)
    call(:get, '/api/wallets?month=202401')
    expect([last_response.status, json['error']]).to eq [500, 'Internal server error']
  end

  describe 'frontend' do
    let(:dir) { Dir.mktmpdir }
    let(:app) { Class.new(Web) { plugin :public, root: ENV.fetch('SPEC_PUBLIC') } }

    before do
      File.write("#{dir}/index.html", '<html>app</html>')
      File.write("#{dir}/app.js", 'js')
      ENV['SPEC_PUBLIC'] = dir
      Web.opts[:stocks] = stocks
    end

    after { FileUtils.remove_entry(dir) }

    it 'serves assets and falls back to index.html' do
      get '/app.js'
      expect(last_response.body).to eq 'js'
      get '/wallet/deep/link'
      expect([last_response.status, last_response.body]).to eq [200, '<html>app</html>']
    end

    it 'says so when the UI is not built' do
      File.delete("#{dir}/index.html")
      get '/x'
      expect(last_response.status).to eq 404
    end
  end
end
