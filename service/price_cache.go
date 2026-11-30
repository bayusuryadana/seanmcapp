package service

import (
	"errors"
	"seanmcapp/external"
	"sync"
	"time"
)

type priceCache struct {
	mu      sync.RWMutex
	history map[string][]external.HistoricalPrice
}

func newPriceCache() *priceCache {
	return &priceCache{history: map[string][]external.HistoricalPrice{}}
}

func (c *priceCache) put(symbol string, history []external.HistoricalPrice) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.history[symbol] = history
}

func (c *priceCache) get(symbol string) []external.HistoricalPrice {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return append([]external.HistoricalPrice(nil), c.history[symbol]...)
}

func (c *priceCache) prices(symbol, period string) (float64, float64, error) {
	latest, baseline, _, err := c.pricesSince(symbol, period, nil)
	return latest, baseline, err
}

// pricesSince returns the latest price, the baseline price and the baseline date for a period.
// When since (a buy date) is later than the period start, the baseline moves to the first
// trading day on or after since, so a stock is only measured over the time it was held.
func (c *priceCache) pricesSince(symbol, period string, since *time.Time) (float64, float64, time.Time, error) {
	c.mu.RLock()
	history := c.history[symbol]
	c.mu.RUnlock()
	if len(history) < 2 {
		return 0, 0, time.Time{}, errors.New("price history is not available yet")
	}
	latest := history[len(history)-1].Close
	var index int
	switch period {
	case "1d":
		index = len(history) - 2
	case "5d":
		index = len(history) - 6
	case "1mo", "3mo", "6mo", "1y", "ytd":
		months := map[string]int{"1mo": 1, "3mo": 3, "6mo": 6, "1y": 12}
		target := time.Now().AddDate(0, -months[period], 0)
		if period == "ytd" {
			now := time.Now()
			target = time.Date(now.Year(), time.January, 1, 0, 0, 0, 0, now.Location())
		}
		index = -1
		for i := len(history) - 1; i >= 0; i-- {
			if !history[i].Date.After(target) {
				index = i
				break
			}
		}
	default:
		return 0, 0, time.Time{}, errors.New("invalid period")
	}
	if index < 0 {
		return 0, 0, time.Time{}, errors.New("not enough price history")
	}
	if since != nil && dayKey(history[index].Date) < dayKey(*since) {
		index = len(history) - 1 // bought after every cached day: nothing has moved yet
		for i := range history {
			if dayKey(history[i].Date) >= dayKey(*since) {
				index = i
				break
			}
		}
	}
	return latest, history[index].Close, history[index].Date, nil
}

// priceAt returns the close of the last trading day on or before the given day.
func (c *priceCache) priceAt(symbol string, at time.Time) (float64, bool) {
	return priceAtOrBefore(c.get(symbol), at)
}

func priceAtOrBefore(history []external.HistoricalPrice, at time.Time) (float64, bool) {
	for i := len(history) - 1; i >= 0; i-- {
		if dayKey(history[i].Date) <= dayKey(at) {
			return history[i].Close, true
		}
	}
	return 0, false
}

// dayKey compares dates by calendar day, ignoring time of day and zone differences.
func dayKey(t time.Time) string {
	return t.Format("2006-01-02")
}
