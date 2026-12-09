# frozen_string_literal: true

require 'nokogiri'
require_relative 'http'

# The top headline of a few news sites, sent to the group chat. Each source returns [title, link].
class News
  Source = Struct.new(:name, :url, :flag, :parse)

  ID = '🇮🇩'
  SG = '🇸🇬'
  HEADER = "Awali harimu dengan berita 📰 dari **Seanmctoday** by @seanmcbot\n\n"

  # The title and link, or nil when the page has no such element.
  def self.pick(title, link, base = '')
    return unless title && link && !title.strip.empty? && !link.empty?

    [title, base + link]
  end

  SOURCES = [
    Source.new('Detik', 'https://www.detik.com/', ID, lambda { |doc|
      tag = doc.at_css('[dtr-evt=headline]')
      tag && [tag['dtr-ttl'].to_s, tag['href'].to_s]
    }),
    Source.new('Tirtol', 'https://tirto.id', ID, lambda { |doc|
      title = doc.css('.welcome-title').find { |n| n.text.strip == 'POPULER' }
      tag = title&.parent&.parent&.parent&.at_css('.mb-3 a')
      tag && [tag.text, "https://tirto.id#{tag['href']}"]
    }),
    Source.new('Kumparan', 'https://kumparan.com/trending', ID, lambda { |doc|
      item = doc.at_css('[data-qa-id=news-item]')
      item && pick(item.css('[data-qa-id=title]').text, item.at_css('a')&.[]('href').to_s, 'https://kumparan.com')
    }),
    Source.new('CNA', 'https://www.channelnewsasia.com/news/singapore', SG, lambda { |doc|
      tag = doc.at_css('.card-object h3')
      tag && pick(tag.text, tag.at_css('a')&.[]('href').to_s, 'https://www.channelnewsasia.com')
    }),
    Source.new('Mothership', 'https://mothership.sg', SG, lambda { |doc|
      tag = doc.at_css('.main-item > .top-story')
      tag && pick(tag.css('h1').text, tag.at_css('a')&.[]('href').to_s)
    }),
    Source.new('Reuters', 'https://www.reuters.com', '🌏', lambda { |doc|
      links = doc.at_css('#main-content')&.css("[href='/world/']").to_a
      tag = links.filter_map { |n| n.parent&.parent&.at_css('[data-testid=Heading]') }.first
      tag && pick(tag.text, tag['href'].to_s, 'https://www.reuters.com')
    })
  ].freeze

  def initialize(telegram:, chat_id:, sources: SOURCES)
    @telegram = telegram
    @chat_id = chat_id
    @sources = sources
  end

  # A source that fails is skipped, so one broken site does not stop the digest.
  def run
    lines = @sources.filter_map do |source|
      title, link = fetch(source)
      "#{source.flag} #{source.name} - [#{title.strip}](#{link})\n\n"
    rescue StandardError => e
      LOG.error("#{source.name}: #{e.message}")
      nil
    end
    @telegram.send_message(@chat_id, HEADER + lines.join)
  end

  private

  def fetch(source)
    source.parse.call(Nokogiri::HTML(Http.get(source.url))) or raise 'headline not found'
  end
end
