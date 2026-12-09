# frozen_string_literal: true

require 'net/http'

# Minimal HTTP helpers: a 15 second timeout, and redirects followed for GET.
module Http
  TIMEOUT = 15
  USER_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 ' \
               '(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

  module_function

  def get(url, redirects: 5)
    uri = URI(url)
    res = start(uri) { |http| http.request(Net::HTTP::Get.new(uri, 'User-Agent' => USER_AGENT)) }
    case res
    when Net::HTTPSuccess then res.body
    when Net::HTTPRedirection
      raise "too many redirects for #{url}" if redirects.zero?

      get(URI.join(url, res['location']).to_s, redirects: redirects - 1)
    else raise "GET #{url} returned #{res.code}"
    end
  end

  def post_form(url, params)
    uri = URI(url)
    res = start(uri) { |http| http.request(Net::HTTP::Post.new(uri).tap { |r| r.set_form_data(params) }) }
    raise "POST #{uri.host} returned #{res.code}" unless res.is_a?(Net::HTTPSuccess)

    res.body
  end

  def start(uri, &)
    Net::HTTP.start(uri.host, uri.port, use_ssl: uri.scheme == 'https',
                                        open_timeout: TIMEOUT, read_timeout: TIMEOUT, &)
  end
end
