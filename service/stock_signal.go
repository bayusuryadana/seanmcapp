package service

import (
	"fmt"
	"strings"
)

// StockSignal is the status of a stock, computed once on the backend so the UI
// chips and the Telegram alert always agree.
type StockSignal string

const (
	// Portfolio (owned) signals.
	SignalTimeToSell           StockSignal = "time_to_sell"
	SignalConsiderSellOrDouble StockSignal = "consider_sell_or_double_down"
	SignalConsiderDoubleDown   StockSignal = "consider_double_down"
	SignalGoodPriceToAdd       StockSignal = "good_price_to_add"
	SignalNearTarget           StockSignal = "near_target"
	SignalHold                 StockSignal = "hold"
	// Wishlist (not owned) signals.
	SignalBuyZone StockSignal = "buy_zone"
	SignalWatch   StockSignal = "watch"
	// Shared.
	SignalNoPrice StockSignal = "no_price"
)

const (
	// Owned stock at or below this share of the buy price (-20%) needs attention.
	bigLossPercent = 80
	// Owned stock at or above this share of the fair price is near its target (within 5%).
	nearTargetPercent = 95
)

// computeSignal returns the status of a stock. For owned stocks the first match wins:
// time to sell > sell or double-down (-20%) > double-down > good price to add > near target > hold.
func computeSignal(s DashboardStock) StockSignal {
	if s.CurrentPrice == nil {
		return SignalNoPrice
	}
	current := *s.CurrentPrice

	if !s.Status {
		if current <= s.BestPrice {
			return SignalBuyZone
		}
		return SignalWatch
	}

	hasBuy := s.BuyPrice != nil && *s.BuyPrice > 0
	switch {
	case current >= s.FairPrice:
		return SignalTimeToSell
	case hasBuy && current*100 <= *s.BuyPrice*bigLossPercent:
		return SignalConsiderSellOrDouble
	case current <= s.BestPrice && hasBuy && current < *s.BuyPrice:
		return SignalConsiderDoubleDown
	case current <= s.BestPrice:
		return SignalGoodPriceToAdd
	case current*100 >= s.FairPrice*nearTargetPercent:
		return SignalNearTarget
	default:
		return SignalHold
	}
}

// signalAlertLabel returns the Telegram wording for the signals that trigger an alert.
func signalAlertLabel(signal StockSignal) (string, bool) {
	switch signal {
	case SignalTimeToSell:
		return "time to sell", true
	case SignalConsiderSellOrDouble:
		return "consider sell or double-down", true
	case SignalConsiderDoubleDown:
		return "consider double-down", true
	}
	return "", false
}

// buildStockAlert builds the single daily Telegram message, grouped into
// Wishlist and Portfolio. It returns an empty string when nothing needs attention.
func buildStockAlert(stocks []DashboardStock) string {
	var wishlist, portfolio []string
	for _, stock := range stocks {
		if stock.Signal == SignalBuyZone {
			wishlist = append(wishlist, fmt.Sprintf("• %s hitting best price", stock.Name))
			continue
		}
		label, ok := signalAlertLabel(stock.Signal)
		if !ok {
			continue
		}
		line := fmt.Sprintf("• %s: %s", stock.Name, label)
		if stock.CurrentPrice != nil && stock.BuyPrice != nil && *stock.BuyPrice > 0 {
			change := float64(*stock.CurrentPrice-*stock.BuyPrice) / float64(*stock.BuyPrice) * 100
			line += fmt.Sprintf(" (%+.1f%% from buy)", change)
		}
		portfolio = append(portfolio, line)
	}

	var sections []string
	if len(wishlist) > 0 {
		sections = append(sections, "📉 Wishlist\n"+strings.Join(wishlist, "\n"))
	}
	if len(portfolio) > 0 {
		sections = append(sections, "💼 Portfolio\n"+strings.Join(portfolio, "\n"))
	}
	return strings.Join(sections, "\n\n")
}
