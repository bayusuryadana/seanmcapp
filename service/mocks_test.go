package service

import (
	"seanmcapp/external"
	"seanmcapp/repository"
)

type fakeWalletRepo struct {
	getAllFn         func() ([]repository.Wallet, error)
	getAllocationsFn func() (map[string]int, error)
	insertFn         func(repository.Wallet) (int, error)
	updateFn         func(repository.Wallet) (int, error)
	deleteFn         func(int) (int, error)
}

func (f *fakeWalletRepo) GetAll() ([]repository.Wallet, error)    { return f.getAllFn() }
func (f *fakeWalletRepo) GetAllocations() (map[string]int, error) { return f.getAllocationsFn() }
func (f *fakeWalletRepo) Insert(w repository.Wallet) (int, error) { return f.insertFn(w) }
func (f *fakeWalletRepo) Update(w repository.Wallet) (int, error) { return f.updateFn(w) }
func (f *fakeWalletRepo) Delete(id int) (int, error)              { return f.deleteFn(id) }

type fakeWalletTemplateRepo struct {
	applyFn func(int) (int, int, error)
}

func (f *fakeWalletTemplateRepo) Apply(date int) (int, int, error) { return f.applyFn(date) }

type fakeStockRepo struct {
	getAllFn func() ([]repository.Stock, error)
	createFn func(repository.Stock) (string, error)
	updateFn func(repository.Stock) (string, error)
	deleteFn func(string) (string, error)

	updated []repository.Stock

	created      []repository.Stock
	deleted      []string
	flagged      []string
	unflagged    []string
	considerFail error
}

func (f *fakeStockRepo) GetAll() ([]repository.Stock, error) { return f.getAllFn() }
func (f *fakeStockRepo) Create(s repository.Stock) (string, error) {
	return f.createFn(s)
}
func (f *fakeStockRepo) Update(s repository.Stock) (string, error) {
	f.updated = append(f.updated, s)
	if f.updateFn != nil {
		return f.updateFn(s)
	}
	return s.Name, nil
}
func (f *fakeStockRepo) Delete(name string) (string, error) {
	f.deleted = append(f.deleted, name)
	if f.deleteFn != nil {
		return f.deleteFn(name)
	}
	return name, nil
}
func (f *fakeStockRepo) SetConsiderSell(names []string, value bool) error {
	if value {
		f.flagged = append(f.flagged, names...)
	} else {
		f.unflagged = append(f.unflagged, names...)
	}
	return f.considerFail
}

type fakeInstagramRepo struct {
	getAllFn func() ([]repository.InstagramAccount, error)
	updateFn func(username, shortcodes string) error

	updatedShortcodes map[string]string
	updatedUserIDs    map[string]string
}

func (f *fakeInstagramRepo) GetAll() ([]repository.InstagramAccount, error) { return f.getAllFn() }
func (f *fakeInstagramRepo) UpdateLastShortcodes(username, shortcodes string) error {
	if f.updatedShortcodes == nil {
		f.updatedShortcodes = map[string]string{}
	}
	f.updatedShortcodes[username] = shortcodes
	if f.updateFn != nil {
		return f.updateFn(username, shortcodes)
	}
	return nil
}

func (f *fakeInstagramRepo) UpdateUserID(username, userID string) error {
	if f.updatedUserIDs == nil {
		f.updatedUserIDs = map[string]string{}
	}
	f.updatedUserIDs[username] = userID
	return nil
}

type fakeStockClient struct {
	prices  map[string]int64
	err     error
	calls   []string
	jkse    external.IndexQuote
	jkseErr error
	history []external.HistoricalPrice
}

func (f *fakeStockClient) GetPrice(name string) (int64, error) {
	f.calls = append(f.calls, name)
	if f.err != nil {
		return 0, f.err
	}
	return f.prices[name], nil
}

func (f *fakeStockClient) GetJKSE() (external.IndexQuote, error) {
	if f.jkseErr != nil {
		return external.IndexQuote{}, f.jkseErr
	}
	return f.jkse, nil
}

func (f *fakeStockClient) GetStockHistory(name string) ([]external.HistoricalPrice, error) {
	f.calls = append(f.calls, name)
	if f.err != nil {
		return nil, f.err
	}
	if f.history != nil {
		return f.history, nil
	}
	return []external.HistoricalPrice{{Close: float64(f.prices[name])}}, nil
}

func (f *fakeStockClient) GetJKSEHistory() ([]external.HistoricalPrice, error) {
	return f.history, f.jkseErr
}

type telegramMessage struct {
	chatID int64
	text   string
}

type telegramPhoto struct {
	chatID  int64
	url     string
	caption string
}

type telegramVideo struct {
	chatID  int64
	url     string
	caption string
}

type telegramVideoUpload struct {
	chatID   int64
	filename string
	caption  string
	size     int
}

type fakeTelegramClient struct {
	messages []telegramMessage
	photos   []telegramPhoto
	videos   []telegramVideo
	uploads  []telegramVideoUpload
	err      error

	videoURLFails bool
	uploadFails   bool
}

func (f *fakeTelegramClient) SendMessage(chatID int64, text string) (external.TelegramResponse, error) {
	f.messages = append(f.messages, telegramMessage{chatID, text})
	return external.TelegramResponse{Ok: true}, f.err
}

func (f *fakeTelegramClient) SendPhoto(chatID int64, photoURL, caption string) (external.TelegramResponse, error) {
	f.photos = append(f.photos, telegramPhoto{chatID, photoURL, caption})
	return external.TelegramResponse{Ok: true}, f.err
}

func (f *fakeTelegramClient) SendVideo(chatID int64, videoURL, caption string) (external.TelegramResponse, error) {
	f.videos = append(f.videos, telegramVideo{chatID, videoURL, caption})
	return external.TelegramResponse{Ok: !f.videoURLFails}, f.err
}

func (f *fakeTelegramClient) SendVideoUpload(chatID int64, data []byte, filename, caption string) (external.TelegramResponse, error) {
	f.uploads = append(f.uploads, telegramVideoUpload{chatID, filename, caption, len(data)})
	return external.TelegramResponse{Ok: !f.uploadFails}, f.err
}

type fakeInstagramClient struct {
	getFn func(url string) ([]byte, error)
}

func (f *fakeInstagramClient) Get(url string) ([]byte, error) { return f.getFn(url) }
