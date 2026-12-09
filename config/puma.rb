# frozen_string_literal: true

# Threads only, no cluster workers: the daily jobs and the price cache live in this one process.
port ENV.fetch('PORT', 8080)
threads 2, 8
