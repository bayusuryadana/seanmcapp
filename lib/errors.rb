# frozen_string_literal: true

# Each error maps to one HTTP status in Web.
class AppError < StandardError; end
# 400
class BadRequest < AppError; end
# 401
class Unauthorized < AppError; end
# 404
class NotFound < AppError; end
# 422
class ValidationError < AppError; end
# 503, data is not ready yet
class Unavailable < AppError; end
