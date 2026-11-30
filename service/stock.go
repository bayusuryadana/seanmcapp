package service

import (
	"errors"
	"fmt"
	"log"
	"math"
	"seanmcapp/external"
	"seanmcapp/repository"
	"time"
)

type StockService interface {
	Run()
	InitializeSnapshots()
	RefreshPrices() ([]DashboardStock, error)

	GetAll() ([]DashboardStock, error)
	GetJKSE() (JKSEQuote, error)
	GetSummary(period string) (DashboardSummary, error)
	GetProgression(period string) ([]DashboardProgressPoint, error)
	Create(stock DashboardStock) (string, error)
	Update(stock DashboardStock) (string, error)
	Delete(name string) (string, error)
	PreviewImport(pdf []byte) (ImportPreview, error)
	ApplyImport(req ImportApplyRequest) (ImportResult, error)
}

type JKSEQuote struct {
	CurrentPrice  float64 `json:"current_price"`
	PreviousClose float64 `json:"previous_close"`
}

type StockServiceImpl struct {
	StockRepo      repository.StockRepo
	priceCache     *priceCache
	StockClient    external.StockClient
	TelegramClient external.TelegramClient
	PersonalChatID int64
	guard          runGuard
}

type DashboardPerformance struct {
	Delta      float64 `json:"delta"`
	Percentage float64 `json:"percentage"`
}

type DashboardSummary struct {
	JKSE      DashboardPerformance            `json:"jkse"`
	Portfolio DashboardPerformance            `json:"portfolio"`
	Positions map[string]DashboardPerformance `json:"positions"`
	// Benchmark is the Index return over the same holding windows as the portfolio,
	// weighted by position size, so it can be compared with Portfolio like for like.
	Benchmark DashboardPerformance `json:"benchmark"`
}

// DashboardProgressPoint compares each series' return from the first point in
// the selected range, so the Index and Portfolio remain comparable on one axis.
type DashboardProgressPoint struct {
	Date      string  `json:"date"`
	Index     float64 `json:"index"`
	Portfolio float64 `json:"portfolio"`
}

func (s *StockServiceImpl) Run() {
	stocks, err := s.GetAll()
	if err != nil {
		log.Printf("[ERROR] cannot retrieve data from DB: %v\n", err)
		return
	}

	s.fetchAndUpdatePrices(stocks)
	stocks, err = s.GetAll()
	if err != nil {
		log.Printf("[ERROR] cannot retrieve refreshed data from DB: %v\n", err)
		return
	}

	message := buildStockAlert(stocks)
	if message == "" {
		return
	}

	log.Println("[INFO] stocks need attention")
	if _, err := s.TelegramClient.SendMessage(s.PersonalChatID, message); err != nil {
		log.Printf("[ERROR] cannot send message for the final result: %v\n", err)
	}
}

func (s *StockServiceImpl) InitializeSnapshots() {
	stocks, err := s.GetAll()
	if err != nil {
		log.Printf("[ERROR] cannot initialize price snapshots: %v", err)
		return
	}
	s.cacheHistory(stocks)
}

func (s *StockServiceImpl) fetchAndUpdatePrices(stocks []DashboardStock) {
	s.guard.run("stock refresh", func() {
		if s.priceCache == nil {
			s.priceCache = newPriceCache()
		}
		for _, stock := range stocks {
			history, err := s.StockClient.GetStockHistory(stock.Name)
			if err != nil {
				log.Printf("[ERROR] %v\n", err)
				continue
			}
			if len(history) == 0 {
				log.Printf("[ERROR] no price history for %s\n", stock.Name)
				continue
			}
			s.priceCache.put(stock.Name, history)
			currentPrice := int64(math.Round(history[len(history)-1].Close))

			updatedStock := repository.Stock{
				Name:         stock.Name,
				BestPrice:    stock.BestPrice,
				CurrentPrice: &currentPrice,
				FairPrice:    stock.FairPrice,
				Status:       stock.Status,
				BuyPrice:     stock.BuyPrice,
				Lot:          stock.Lot,
				BuyDate:      stock.BuyDate.toTime(),
			}
			if _, err := s.StockRepo.Update(updatedStock); err != nil {
				log.Printf("[ERROR] cannot update stock: %v\n", err)
				continue
			}
		}
		history, err := s.StockClient.GetJKSEHistory()
		if err != nil {
			log.Printf("[ERROR] caching JKSE history: %v", err)
			return
		}
		s.priceCache.put("^JKSE", history)
	})
}

func (s *StockServiceImpl) RefreshPrices() ([]DashboardStock, error) {
	stocks, err := s.GetAll()
	if err != nil {
		log.Printf("[ERROR] cannot retrieve data from DB: %v\n", err)
		return nil, err
	}

	s.fetchAndUpdatePrices(stocks)
	updated, err := s.GetAll()
	if err != nil {
		return nil, err
	}
	return updated, nil
}

func (s *StockServiceImpl) GetAll() ([]DashboardStock, error) {
	stocks, err := s.StockRepo.GetAll()
	if err != nil {
		log.Printf("[ERROR] cannot retrieve stocks: %v\n", err)
		return nil, err
	}
	var dashboardStocks []DashboardStock
	for _, st := range stocks {
		dashboardStocks = append(dashboardStocks, toDashboardStock(st))
	}
	return dashboardStocks, nil
}

func (s *StockServiceImpl) GetJKSE() (JKSEQuote, error) {
	quote, err := s.StockClient.GetJKSE()
	if err != nil {
		return JKSEQuote{}, err
	}
	return JKSEQuote{CurrentPrice: quote.CurrentPrice, PreviousClose: quote.PreviousClose}, nil
}

func (s *StockServiceImpl) GetSummary(period string) (DashboardSummary, error) {
	if period != "1d" && period != "5d" && period != "1mo" && period != "3mo" && period != "6mo" && period != "1y" && period != "ytd" {
		return DashboardSummary{}, ValidationError{Message: "invalid period"}
	}
	jkse, err := s.performance("^JKSE", period)
	if err != nil {
		return DashboardSummary{}, err
	}
	stocks, err := s.StockRepo.GetAll()
	if err != nil {
		return DashboardSummary{}, err
	}
	var current, reference, benchmarkCurrent float64
	positions := map[string]DashboardPerformance{}
	indexLatest, ok := s.priceCache.priceAt("^JKSE", time.Now())
	if !ok {
		return DashboardSummary{}, errors.New("index price history is not available yet")
	}
	for _, stock := range stocks {
		if !stock.Status || stock.Lot == nil {
			continue
		}
		latest, baseline, baselineDate, err := s.priceCache.pricesSince(stock.Name, period, stock.BuyDate)
		if err != nil {
			return DashboardSummary{}, err
		}
		indexBase, ok := s.priceCache.priceAt("^JKSE", baselineDate)
		if !ok {
			return DashboardSummary{}, errors.New("not enough index price history")
		}
		shares := float64(*stock.Lot * 100)
		current += latest * shares
		reference += baseline * shares
		benchmarkCurrent += baseline * shares * indexLatest / indexBase
		positions[stock.Name] = performanceFrom(latest*shares, baseline*shares)
	}
	if reference == 0 {
		return DashboardSummary{}, errors.New("portfolio has no price history")
	}
	return DashboardSummary{
		JKSE:      jkse,
		Portfolio: performanceFrom(current, reference),
		Positions: positions,
		Benchmark: performanceFrom(benchmarkCurrent, reference),
	}, nil
}

func (s *StockServiceImpl) GetProgression(period string) ([]DashboardProgressPoint, error) {
	if period == "all" || period == "1d" {
		period = "5d"
	}
	if period != "5d" && period != "1mo" && period != "3mo" && period != "6mo" && period != "1y" && period != "ytd" {
		return nil, ValidationError{Message: "invalid period"}
	}
	if s.priceCache == nil {
		return nil, errors.New("price history is not available yet")
	}
	indexHistory := historyForPeriod(s.priceCache.get("^JKSE"), period)
	if len(indexHistory) == 0 {
		return nil, errors.New("index price history is not available yet")
	}
	stocks, err := s.StockRepo.GetAll()
	if err != nil {
		return nil, err
	}
	holdings := make([]holding, 0, len(stocks))
	for _, stock := range stocks {
		if stock.Status && stock.Lot != nil {
			holdings = append(holdings, holding{
				history: s.priceCache.get(stock.Name),
				shares:  float64(*stock.Lot * 100),
				since:   stock.BuyDate,
			})
		}
	}
	if len(holdings) == 0 {
		return nil, errors.New("portfolio has no holdings")
	}

	points := buildProgression(indexHistory, holdings)
	if len(points) < 2 {
		return nil, errors.New("not enough price history for progression")
	}
	return aggregateProgression(points, period), nil
}

func historyForPeriod(history []external.HistoricalPrice, period string) []external.HistoricalPrice {
	if len(history) == 0 {
		return nil
	}
	if period == "5d" {
		start := len(history) - 6
		if start < 0 {
			start = 0
		}
		return history[start:]
	}
	now := time.Now()
	targets := map[string]time.Time{
		"1mo": now.AddDate(0, -1, 0), "3mo": now.AddDate(0, -3, 0),
		"6mo": now.AddDate(0, -6, 0), "1y": now.AddDate(-1, 0, 0),
		"ytd": time.Date(now.Year(), time.January, 1, 0, 0, 0, 0, now.Location()),
	}
	for i, point := range history {
		if !point.Date.Before(targets[period]) {
			return history[i:]
		}
	}
	return history
}

type holding struct {
	history []external.HistoricalPrice
	shares  float64
	since   *time.Time
}

// buildProgression returns the cumulative return of the portfolio and of the Index over
// the given index days. Each holding enters on its buy date (or the first day when it has
// none or it is older than the range), and both series are measured against the same
// invested amount, so a late purchase does not make the lines jump.
func buildProgression(indexHistory []external.HistoricalPrice, holdings []holding) []DashboardProgressPoint {
	type entry struct{ stockPrice, indexPrice float64 }
	entries := make([]*entry, len(holdings))
	var points []DashboardProgressPoint
	for _, day := range indexHistory {
		var value, invested, indexValue float64
		complete := true
		for i, h := range holdings {
			if h.since != nil && dayKey(day.Date) < dayKey(*h.since) {
				continue // not bought yet
			}
			price, ok := priceAtOrBefore(h.history, day.Date)
			if !ok {
				complete = false
				break
			}
			if entries[i] == nil {
				entries[i] = &entry{stockPrice: price, indexPrice: day.Close}
			}
			invested += entries[i].stockPrice * h.shares
			value += price * h.shares
			indexValue += entries[i].stockPrice * h.shares * day.Close / entries[i].indexPrice
		}
		if !complete || invested == 0 {
			continue
		}
		points = append(points, DashboardProgressPoint{
			Date:      day.Date.Format(dateLayout),
			Index:     (indexValue/invested - 1) * 100,
			Portfolio: (value/invested - 1) * 100,
		})
	}
	return points
}

func aggregateProgression(points []DashboardProgressPoint, period string) []DashboardProgressPoint {
	if period == "5d" || period == "1mo" {
		return points
	}
	grouped := make([]DashboardProgressPoint, 0, len(points))
	lastKey := ""
	for _, point := range points {
		date, _ := time.Parse("2006-01-02", point.Date)
		key := date.Format("2006-01")
		if period == "3mo" || period == "6mo" {
			year, week := date.ISOWeek()
			key = fmt.Sprintf("%d-%02d", year, week)
		}
		if key != lastKey {
			grouped = append(grouped, point)
			lastKey = key
			continue
		}
		grouped[len(grouped)-1] = point // use the last trading day in the bucket
	}
	return grouped
}

func (s *StockServiceImpl) performance(symbol, period string) (DashboardPerformance, error) {
	latest, reference, err := s.priceCache.prices(symbol, period)
	if err != nil {
		return DashboardPerformance{}, err
	}
	return performanceFrom(latest, reference), nil
}

func performanceFrom(current, reference float64) DashboardPerformance {
	delta := current - reference
	return DashboardPerformance{Delta: delta, Percentage: (delta / reference) * 100}
}

func (s *StockServiceImpl) cacheHistory(stocks []DashboardStock) {
	if s.priceCache == nil {
		s.priceCache = newPriceCache()
	}
	for _, stock := range stocks {
		history, err := s.StockClient.GetStockHistory(stock.Name)
		if err != nil {
			log.Printf("[ERROR] caching %s history: %v", stock.Name, err)
			continue
		}
		s.priceCache.put(stock.Name, history)
	}
	history, err := s.StockClient.GetJKSEHistory()
	if err != nil {
		log.Printf("[ERROR] caching JKSE history: %v", err)
		return
	}
	s.priceCache.put("^JKSE", history)
}

func (s *StockServiceImpl) Create(stock DashboardStock) (string, error) {
	if err := stock.validate(); err != nil {
		return "", err
	}
	name, err := s.StockRepo.Create(stock.toRepository())
	if err != nil {
		log.Printf("[ERROR] cannot create stock: %v\n", err)
	}
	return name, err
}

func (s *StockServiceImpl) Update(stock DashboardStock) (string, error) {
	if err := stock.validate(); err != nil {
		return "", err
	}
	name, err := s.StockRepo.Update(stock.toRepository())
	if err != nil && !errors.Is(err, repository.ErrNotFound) {
		log.Printf("[ERROR] cannot update stock: %v\n", err)
	}
	return name, err
}

func (s *StockServiceImpl) Delete(name string) (string, error) {
	deletedName, err := s.StockRepo.Delete(name)
	if err != nil && !errors.Is(err, repository.ErrNotFound) {
		log.Printf("[ERROR] cannot delete stock: %v\n", err)
	}
	return deletedName, err
}

type DashboardStock struct {
	Name         string    `json:"name"`
	BestPrice    int64     `json:"best_price"`
	CurrentPrice *int64    `json:"current_price,omitempty"`
	FairPrice    int64     `json:"fair_price"`
	Status       bool      `json:"status"`
	BuyPrice     *int64    `json:"buy_price,omitempty"`
	Lot          *int64    `json:"lot,omitempty"`
	BuyDate      *DateOnly `json:"buy_date,omitempty"`
	// ConsiderSell is set by the quarterly import for owned stocks missing from the latest edition.
	ConsiderSell bool `json:"consider_sell"`
	// Signal is computed by the backend and ignored on create/update.
	Signal StockSignal `json:"signal"`
}

func toDashboardStock(st repository.Stock) DashboardStock {
	stock := DashboardStock{
		Name:         st.Name,
		BestPrice:    st.BestPrice,
		CurrentPrice: st.CurrentPrice,
		FairPrice:    st.FairPrice,
		Status:       st.Status,
		BuyPrice:     st.BuyPrice,
		Lot:          st.Lot,
		ConsiderSell: st.ConsiderSell,
	}
	if st.BuyDate != nil {
		stock.BuyDate = &DateOnly{*st.BuyDate}
	}
	stock.Signal = computeSignal(stock)
	return stock
}

func (s DashboardStock) toRepository() repository.Stock {
	return repository.Stock{
		Name:         s.Name,
		BestPrice:    s.BestPrice,
		CurrentPrice: s.CurrentPrice,
		FairPrice:    s.FairPrice,
		Status:       s.Status,
		BuyPrice:     s.BuyPrice,
		Lot:          s.Lot,
		BuyDate:      s.BuyDate.toTime(),
	}
}

func (d *DateOnly) toTime() *time.Time {
	if d == nil {
		return nil
	}
	t := d.Time
	return &t
}

func (s DashboardStock) validate() error {
	if s.BestPrice <= 0 || s.FairPrice <= 0 {
		return ValidationError{Message: "best_price and fair_price are required and must be > 0"}
	}
	if s.BuyDate != nil && dayKey(s.BuyDate.Time) > dayKey(time.Now()) {
		return ValidationError{Message: "buy_date cannot be in the future"}
	}
	return nil
}
