# frozen_string_literal: true

require 'news'
require 'telegram'
require 'yahoo'

RSpec.describe Http do
  it 'follows redirects and fails on errors' do
    stub_request(:get, 'https://a.test/').to_return(status: 302, headers: { 'Location' => '/b' })
    stub_request(:get, 'https://a.test/b').to_return(body: 'ok')
    expect(described_class.get('https://a.test/')).to eq 'ok'
    stub_request(:get, 'https://a.test/bad').to_return(status: 500)
    expect { described_class.get('https://a.test/bad') }.to raise_error(/500/)
    stub_request(:get, 'https://a.test/loop').to_return(status: 302, headers: { 'Location' => '/loop' })
    expect { described_class.get('https://a.test/loop') }.to raise_error(/redirects/)
  end

  it 'posts forms and fails on errors' do
    stub_request(:post, 'https://a.test/p').with(body: 'x=1').to_return(body: 'done')
    expect(described_class.post_form('https://a.test/p', x: 1)).to eq 'done'
    stub_request(:post, 'https://a.test/e').to_return(status: 400)
    expect { described_class.post_form('https://a.test/e', x: 1) }.to raise_error(/400/)
  end
end

RSpec.describe Telegram do
  it 'sends a markdown message without previews or notification' do
    stub = stub_request(:post, 'https://t.test/bot/sendmessage')
           .with(body: hash_including('chat_id' => '5', 'text' => 'hi', 'parse_mode' => 'markdown',
                                      'disable_web_page_preview' => 'true', 'disable_notification' => 'true'))
    described_class.new('https://t.test/bot').send_message(5, 'hi')
    expect(stub).to have_been_requested
  end
end

RSpec.describe Yahoo do
  def chart(times, closes)
    { chart: { result: [{ timestamp: times, indicators: { quote: [{ close: closes }] } }] } }.to_json
  end

  it 'returns daily closes and skips missing ones' do
    stub_request(:get, %r{chart/BBCA\.jk}).to_return(body: chart([1_700_000_000, 1_700_086_400], [100.4, nil]))
    expect(described_class.new.stock_history('BBCA')).to eq [Price.new(Date.new(2023, 11, 14), 100.4)]
  end

  it 'reads the index and rejects an empty answer' do
    stub_request(:get, %r{chart/%5EJKSE}).to_return(body: chart([1_700_000_000], [7000]))
    expect(described_class.new.index_history.first.close).to eq 7000.0
    stub_request(:get, %r{chart/NONE\.jk}).to_return(body: '{"chart":{"result":null}}')
    expect { described_class.new.stock_history('NONE') }.to raise_error(/not found/)
  end
end

RSpec.describe News do
  let(:telegram) { instance_double(Telegram, send_message: true) }

  def source(name, html)
    News::Source.new(name, "https://#{name}.test/", 'F', News::SOURCES.find do |s|
      s.name == name
    end.parse).tap { stub_request(:get, "https://#{name}.test/").to_return(body: html) }
  end

  it 'parses the headline of every source' do
    pages = {
      'Detik' => '<a dtr-evt="headline" dtr-ttl="T1" href="https://d/1"></a>',
      'Tirtol' => '<div><div><div><p class="welcome-title">POPULER</p><div class="mb-3"><a href="/x">T2</a></div></div></div></div>',
      'Kumparan' => '<div data-qa-id="news-item"><span data-qa-id="title">T3</span><a href="/k"></a></div>',
      'CNA' => '<div class="card-object"><h3><a href="/c">T4</a></h3></div>',
      'Mothership' => '<div class="main-item"><div class="top-story"><h1>T5</h1><a href="https://m/1"></a></div></div>',
      'Reuters' => '<div id="main-content"><div><div><a href="/world/"></a><a data-testid="Heading" href="/r">T6</a></div></div></div>'
    }
    sources = pages.map { |name, html| source(name, html) }
    described_class.new(telegram: telegram, chat_id: 9, sources: sources).run
    expect(telegram).to have_received(:send_message) do |chat, text|
      expect(chat).to eq 9
      expect(text).to include('Detik - [T1](https://d/1)', 'Tirtol - [T2](https://tirto.id/x)', 'Kumparan - [T3](https://kumparan.com/k)',
                              'CNA - [T4](https://www.channelnewsasia.com/c)', 'Mothership - [T5](https://m/1)',
                              'Reuters - [T6](https://www.reuters.com/r)')
    end
  end

  it 'skips a source that fails' do
    allow(LOG).to receive(:error)
    sources = [source('Detik', '<p>nothing</p>'),
               source('CNA', '<div class="card-object"><h3><a href="/c">T4</a></h3></div>')]
    sources << News::Source.new('Broken', 'https://broken.test/', 'F', ->(_) {}).tap { stub_request(:get, 'https://broken.test/').to_return(status: 500) }
    described_class.new(telegram: telegram, chat_id: 9, sources: sources).run
    expect(telegram).to have_received(:send_message).with(9, satisfy { |t| t.include?('CNA') && !t.include?('Detik') })
  end

  it 'picks nothing without a title or link' do
    expect(described_class.pick(' ', '/x')).to be_nil
    expect(described_class.pick('t', '')).to be_nil
  end
end
