# frozen_string_literal: true

require 'json'
require 'roda'
require_relative 'auth'
require_relative 'contract'
require_relative 'errors'
require_relative 'settings'
require_relative 'wallets'

# The JSON API under /api and the built React app for everything else. See contracts/openapi.yaml.
#
#   POST   /api/session                 {password}      -> 201 {token}
#   GET    /api/wallets?month=YYYYMM    the dashboard of a month
#   POST   /api/wallets                                 -> 201 wallet
#   PUT    /api/wallets/:id                             -> wallet
#   DELETE /api/wallets/:id                             -> 204
#   POST   /api/wallet-templates/apply  {month}         -> {inserted, skipped}
#   GET    /api/stocks
#   POST   /api/stocks                                  -> 201 stock
#   PUT    /api/stocks/:name                            -> stock
#   DELETE /api/stocks/:name                            -> 204
#   POST   /api/stocks/refresh                          -> stocks
#   GET    /api/stocks/summary?period=1d
#   GET    /api/stocks/progression?period=5d
#   POST   /api/stocks/import/preview   multipart "file" (PDF)
#   POST   /api/stocks/import           {rows}          -> {inserted, updated, removed, flagged}
#
# Errors are {"error": "..."} with 400 (bad JSON), 401, 404, 422 (invalid value) or 503 (data not ready).
class Web < Roda
  FRONTEND = File.expand_path('../ui/.build', __dir__)
  STATUS = { BadRequest => 400, Unauthorized => 401, NotFound => 404, ValidationError => 422,
             Unavailable => 503 }.freeze

  opts[:stocks] = nil # set by config.ru

  plugin :json, classes: [Hash, Array], serializer: ->(o) { JSON.generate(o) }
  plugin :json_parser, error_handler: ->(_) { raise BadRequest, 'Invalid JSON' }
  plugin :all_verbs
  plugin :halt
  plugin :public, root: FRONTEND
  plugin :error_handler do |e|
    response.status = STATUS.fetch(e.class) do
      LOG.error("#{e.class}: #{e.message}\n#{e.backtrace.first(5).join("\n")}")
      next 500
    end
    { error: response.status == 500 ? 'Internal server error' : e.message }
  end

  route do |r|
    r.on 'api' do
      r.post('session') { session(r.POST) }
      raise Unauthorized, 'Invalid token' unless Auth.valid?(env['HTTP_AUTHORIZATION'])

      r.on('wallets') { wallets(r) }
      r.post('wallet-templates', 'apply') { Wallets.apply_template(body(r, 'ApplyTemplate')['month']) }
      r.on('stocks') { stocks(r) }
      r.halt(404, { error: 'not found' })
    end

    # Static files, then index.html so the app's own routes work on reload.
    r.public
    r.get { File.file?(index) ? send_index : r.halt(404, 'index.html not found') }
  end

  private

  def session(params)
    token = Auth.issue(body_of(params, 'Login')['password']) or raise Unauthorized, 'Invalid password'
    response.status = 201
    { token: token }
  end

  def wallets(r)
    r.is do
      r.get { Wallets.dashboard(Wallets.month!(Integer(r.params['month'], exception: false))) }
      r.post { created Wallets.create(body(r, 'WalletInput')) }
    end
    r.is(Integer) do |id|
      r.put { Wallets.update(id, body(r, 'WalletInput')) }
      r.delete do
        Wallets.delete(id)
        no_content
      end
    end
  end

  def stocks(r)
    service = self.class.opts[:stocks]
    r.is do
      r.get { service.all }
      r.post { created service.create(body(r, 'StockInput')) }
    end
    r.post('refresh') { service.refresh }
    r.get('summary') { service.summary(r.params['period'] || '1d') }
    r.get('progression') { service.progression(r.params['period'] || '5d') }
    r.post('import', 'preview') { StockImport.preview(upload(r), service.records) }
    r.post('import') { service.import(body(r, 'ImportApply')['rows']) }
    r.is(String) do |name|
      r.put { service.update(name, body(r, 'StockInput')) }
      r.delete do
        service.delete(name)
        no_content
      end
    end
  end

  def body(r, schema) = body_of(r.POST, schema)

  def body_of(value, schema)
    raise ValidationError, 'body must be a JSON object' unless value.is_a?(Hash)

    Contract.check!(schema, value)
  end

  # The PDF is read into memory and never written to disk.
  def upload(r)
    file = r.params['file']
    raise ValidationError, 'Upload a PDF file' unless file.is_a?(Hash) && file[:tempfile]
    raise ValidationError, 'PDF is too large' if file[:tempfile].size > StockImport::MAX_PDF

    file[:tempfile].read
  end

  def created(value)
    response.status = 201
    value
  end

  def no_content
    response.status = 204
    nil
  end

  def index = File.join(self.class.opts[:public_root], 'index.html')

  def send_index
    response['Content-Type'] = 'text/html; charset=utf-8'
    File.read(index)
  end
end
