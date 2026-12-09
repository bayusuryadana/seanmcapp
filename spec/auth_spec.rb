# frozen_string_literal: true

require 'auth'

RSpec.describe Auth do
  it 'issues a token for the right password only' do
    expect(described_class.issue('wrong')).to be_nil
    expect(described_class.valid?("Bearer #{described_class.issue('secret-pass')}")).to be true
  end

  it 'rejects missing, garbage and expired tokens' do
    expired = JWT.encode({ sub: Auth::SUBJECT, exp: Time.now.to_i - 10 }, Settings.secret_key, 'HS256')
    [nil, 'Bearer nope', "Bearer #{expired}"].each { |h| expect(described_class.valid?(h)).to be false }
  end

  it 'rejects a token signed with another key or for another subject' do
    other = JWT.encode({ sub: Auth::SUBJECT, exp: Time.now.to_i + 60 }, 'other-key', 'HS256')
    stranger = JWT.encode({ sub: 'someone', exp: Time.now.to_i + 60 }, Settings.secret_key, 'HS256')
    [other, stranger].each { |t| expect(described_class.valid?("Bearer #{t}")).to be false }
  end
end
