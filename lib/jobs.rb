# frozen_string_literal: true

require 'rufus-scheduler'

# The daily jobs, in Jakarta time (WIB). They run inside the web process, so keep one web dyno.
module Jobs
  TIMEZONE = 'Asia/Jakarta'
  NEWS_AT = '0 9 * * *'
  STOCKS_AT = '0 19 * * *'

  module_function

  def start(news:, stocks:)
    scheduler = Rufus::Scheduler.new
    { 'news' => [NEWS_AT, news], 'stock alert' => [STOCKS_AT, stocks] }.each do |name, (cron, job)|
      scheduler.cron("#{cron} #{TIMEZONE}", overlap: false) do
        LOG.info("running #{name}")
        job.run
      rescue StandardError => e
        LOG.error("#{name} failed: #{e.class}: #{e.message}")
      end
    end
    scheduler
  end
end
