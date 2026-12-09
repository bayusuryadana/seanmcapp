# frozen_string_literal: true

require 'json_schemer'
require 'yaml'
require_relative 'errors'

# Validates request bodies against contracts/openapi.yaml, the single model shared with the UI.
module Contract
  SPEC = YAML.safe_load_file(File.expand_path('../contracts/openapi.yaml', __dir__), aliases: true).freeze
  DOC = JSONSchemer.openapi(SPEC)

  module_function

  # Raises ValidationError unless `value` matches the named schema. Returns the value.
  def check!(name, value)
    error = DOC.ref("#/components/schemas/#{name}").validate(value).first
    return value unless error

    where = error['data_pointer'].to_s.delete_prefix('/')
    detail = if error['type'] == 'required'
               "#{error.dig('details',
                            'missing_keys')&.join(', ')} is required"
             else
               "#{where} is invalid"
             end
    raise ValidationError, detail
  end

  # True when `value` matches the named schema. Used by specs to check responses against the contract.
  def valid?(name, value) = DOC.ref("#/components/schemas/#{name}").valid?(JSON.parse(JSON.generate(value)))
end
