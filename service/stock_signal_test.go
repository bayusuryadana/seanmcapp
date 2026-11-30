package service

import (
	"testing"

	"seanmcapp/repository"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func owned(current *int64, buy *int64) DashboardStock {
	return DashboardStock{Name: "AAAA", BestPrice: 100, FairPrice: 200, Status: true, CurrentPrice: current, BuyPrice: buy}
}

func TestComputeSignal(t *testing.T) {
	tests := []struct {
		name  string
		stock DashboardStock
		want  StockSignal
	}{
		{"owned, no price", owned(nil, ptr[int64](150)), SignalNoPrice},
		{"wishlist, no price", DashboardStock{BestPrice: 100, FairPrice: 200}, SignalNoPrice},

		{"wishlist at best", DashboardStock{BestPrice: 100, FairPrice: 200, CurrentPrice: ptr[int64](100)}, SignalBuyZone},
		{"wishlist below best", DashboardStock{BestPrice: 100, FairPrice: 200, CurrentPrice: ptr[int64](90)}, SignalBuyZone},
		{"wishlist above best", DashboardStock{BestPrice: 100, FairPrice: 200, CurrentPrice: ptr[int64](101)}, SignalWatch},
		{"wishlist above fair stays watch", DashboardStock{BestPrice: 100, FairPrice: 200, CurrentPrice: ptr[int64](300)}, SignalWatch},

		{"owned at fair", owned(ptr[int64](200), ptr[int64](150)), SignalTimeToSell},
		{"owned above fair", owned(ptr[int64](250), ptr[int64](150)), SignalTimeToSell},
		{"time to sell beats big loss", owned(ptr[int64](200), ptr[int64](1000)), SignalTimeToSell},

		{"owned exactly -20% from buy", owned(ptr[int64](160), ptr[int64](200)), SignalConsiderSellOrDouble},
		{"owned below -20% from buy", owned(ptr[int64](150), ptr[int64](200)), SignalConsiderSellOrDouble},
		{"owned just above -20% from buy", owned(ptr[int64](161), ptr[int64](200)), SignalHold},
		{"big loss beats double-down", owned(ptr[int64](90), ptr[int64](200)), SignalConsiderSellOrDouble},

		{"owned at best below buy", owned(ptr[int64](100), ptr[int64](110)), SignalConsiderDoubleDown},
		{"owned below best, buy slightly above", owned(ptr[int64](95), ptr[int64](110)), SignalConsiderDoubleDown},
		{"owned at best, at buy", owned(ptr[int64](100), ptr[int64](100)), SignalGoodPriceToAdd},
		{"owned below best, below buy price paid", owned(ptr[int64](90), ptr[int64](80)), SignalGoodPriceToAdd},
		{"owned at best, no buy price", owned(ptr[int64](100), nil), SignalGoodPriceToAdd},
		{"owned at best, zero buy price", owned(ptr[int64](100), ptr[int64](0)), SignalGoodPriceToAdd},

		{"owned exactly 95% of fair", owned(ptr[int64](190), ptr[int64](150)), SignalNearTarget},
		{"owned just under 95% of fair", owned(ptr[int64](189), ptr[int64](150)), SignalHold},
		{"owned in the middle", owned(ptr[int64](150), ptr[int64](150)), SignalHold},
		{"owned in the middle, no buy price", owned(ptr[int64](150), nil), SignalHold},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			assert.Equal(t, tt.want, computeSignal(tt.stock))
		})
	}
}

func TestBuildStockAlert(t *testing.T) {
	t.Run("groups wishlist and portfolio into one message", func(t *testing.T) {
		stocks := []DashboardStock{
			{Name: "TLKM", Signal: SignalBuyZone},
			{Name: "BBCA", Signal: SignalTimeToSell, CurrentPrice: ptr[int64](125), BuyPrice: ptr[int64](100)},
			{Name: "GOTO", Signal: SignalConsiderSellOrDouble, CurrentPrice: ptr[int64](77), BuyPrice: ptr[int64](100)},
			{Name: "ANTM", Signal: SignalConsiderDoubleDown, CurrentPrice: ptr[int64](92), BuyPrice: ptr[int64](100)},
		}
		want := "📉 Wishlist\n• TLKM hitting best price\n\n" +
			"💼 Portfolio\n• BBCA: time to sell (+25.0% from buy)\n" +
			"• GOTO: consider sell or double-down (-23.0% from buy)\n" +
			"• ANTM: consider double-down (-8.0% from buy)"
		assert.Equal(t, want, buildStockAlert(stocks))
	})

	t.Run("omits the percentage when there is no buy price", func(t *testing.T) {
		stocks := []DashboardStock{{Name: "BBCA", Signal: SignalTimeToSell, CurrentPrice: ptr[int64](125)}}
		assert.Equal(t, "💼 Portfolio\n• BBCA: time to sell", buildStockAlert(stocks))
	})

	t.Run("only one section when the other is empty", func(t *testing.T) {
		assert.Equal(t, "📉 Wishlist\n• TLKM hitting best price", buildStockAlert([]DashboardStock{{Name: "TLKM", Signal: SignalBuyZone}}))
	})

	t.Run("ignores non-alert signals", func(t *testing.T) {
		stocks := []DashboardStock{
			{Name: "A", Signal: SignalGoodPriceToAdd},
			{Name: "B", Signal: SignalNearTarget},
			{Name: "C", Signal: SignalHold},
			{Name: "D", Signal: SignalWatch},
			{Name: "E", Signal: SignalNoPrice},
		}
		assert.Empty(t, buildStockAlert(stocks))
	})
}

func TestStockRunSendsOneCombinedMessage(t *testing.T) {
	stocks := []repository.Stock{
		{Name: "TLKM", BestPrice: 300, FairPrice: 400, Status: false, CurrentPrice: ptr[int64](290)},
		{Name: "BBCA", BestPrice: 100, FairPrice: 200, Status: true, CurrentPrice: ptr[int64](210), BuyPrice: ptr[int64](150)},
		{Name: "GOTO", BestPrice: 50, FairPrice: 80, Status: true, CurrentPrice: ptr[int64](60), BuyPrice: ptr[int64](100)},
	}
	repo := &fakeStockRepo{getAllFn: func() ([]repository.Stock, error) { return stocks, nil }}
	client := &fakeStockClient{prices: map[string]int64{"TLKM": 290, "BBCA": 210, "GOTO": 60}}
	tg := &fakeTelegramClient{}
	svc := &StockServiceImpl{StockRepo: repo, StockClient: client, TelegramClient: tg, PersonalChatID: 99}

	svc.Run()

	require.Len(t, tg.messages, 1)
	assert.Contains(t, tg.messages[0].text, "TLKM hitting best price")
	assert.Contains(t, tg.messages[0].text, "BBCA: time to sell (+40.0% from buy)")
	assert.Contains(t, tg.messages[0].text, "GOTO: consider sell or double-down (-40.0% from buy)")
}

func TestStockGetAllIncludesSignal(t *testing.T) {
	repo := &fakeStockRepo{getAllFn: func() ([]repository.Stock, error) {
		return []repository.Stock{{Name: "BBCA", BestPrice: 100, FairPrice: 200, Status: true, CurrentPrice: ptr[int64](250)}}, nil
	}}
	got, err := (&StockServiceImpl{StockRepo: repo}).GetAll()
	require.NoError(t, err)
	require.Len(t, got, 1)
	assert.Equal(t, SignalTimeToSell, got[0].Signal)
}
