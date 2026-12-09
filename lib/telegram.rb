# frozen_string_literal: true

require_relative 'http'

# Sends messages through the bot. The endpoint already contains the bot token.
class Telegram
  def initialize(endpoint)
    @endpoint = endpoint
  end

  def send_message(chat_id, text)
    Http.post_form("#{@endpoint}/sendmessage",
                   chat_id: chat_id, text: text, parse_mode: 'markdown',
                   disable_web_page_preview: true, disable_notification: true)
  end
end
