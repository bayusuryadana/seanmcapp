package repository

import (
	"database/sql"
	"errors"
	"regexp"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestStockGetAll(t *testing.T) {
	db, mock := newMockDB(t)
	repo := &StockRepoImpl{DB: db}

	buyDate := time.Date(2026, 3, 14, 0, 0, 0, 0, time.UTC)
	rows := sqlmock.NewRows([]string{"name", "best_price", "current_price", "fair_price", "status", "buy_price", "lot", "buy_date"}).
		AddRow("BBCA", 100, 150, 200, true, 90, 5, buyDate)
	mock.ExpectQuery(regexp.QuoteMeta("SELECT name, best_price, current_price, fair_price, status, buy_price, lot, buy_date FROM stocks")).WillReturnRows(rows)

	got, err := repo.GetAll()
	require.NoError(t, err)
	require.Len(t, got, 1)
	assert.Equal(t, "BBCA", got[0].Name)
	assert.Equal(t, int64(150), *got[0].CurrentPrice)
	require.NotNil(t, got[0].BuyDate)
	assert.Equal(t, buyDate, *got[0].BuyDate)
	assert.NoError(t, mock.ExpectationsWereMet())
}

func TestStockCreate(t *testing.T) {
	db, mock := newMockDB(t)
	repo := &StockRepoImpl{DB: db}

	mock.ExpectQuery(regexp.QuoteMeta("INSERT INTO stocks")).
		WillReturnRows(sqlmock.NewRows([]string{"name"}).AddRow("BBCA"))

	name, err := repo.Create(Stock{Name: "BBCA", BestPrice: 100, FairPrice: 200, Status: true})
	require.NoError(t, err)
	assert.Equal(t, "BBCA", name)
	assert.NoError(t, mock.ExpectationsWereMet())
}

func TestStockUpdate(t *testing.T) {
	t.Run("requires name", func(t *testing.T) {
		db, _ := newMockDB(t)
		repo := &StockRepoImpl{DB: db}
		_, err := repo.Update(Stock{})
		assert.Error(t, err)
	})

	t.Run("success", func(t *testing.T) {
		db, mock := newMockDB(t)
		repo := &StockRepoImpl{DB: db}
		mock.ExpectQuery(regexp.QuoteMeta("UPDATE stocks")).
			WillReturnRows(sqlmock.NewRows([]string{"name"}).AddRow("BBCA"))
		name, err := repo.Update(Stock{Name: "BBCA"})
		require.NoError(t, err)
		assert.Equal(t, "BBCA", name)
	})

	t.Run("keeps the stored price when none is sent", func(t *testing.T) {
		db, mock := newMockDB(t)
		repo := &StockRepoImpl{DB: db}
		mock.ExpectQuery(regexp.QuoteMeta("current_price=COALESCE($2, current_price)")).
			WillReturnRows(sqlmock.NewRows([]string{"name"}).AddRow("BBCA"))
		_, err := repo.Update(Stock{Name: "BBCA"})
		require.NoError(t, err)
		assert.NoError(t, mock.ExpectationsWereMet())
	})

	t.Run("not found", func(t *testing.T) {
		db, mock := newMockDB(t)
		repo := &StockRepoImpl{DB: db}
		mock.ExpectQuery(regexp.QuoteMeta("UPDATE stocks")).WillReturnError(sql.ErrNoRows)
		_, err := repo.Update(Stock{Name: "BBCA"})
		assert.ErrorIs(t, err, ErrNotFound)
	})
}

func TestStockDelete(t *testing.T) {
	t.Run("success", func(t *testing.T) {
		db, mock := newMockDB(t)
		repo := &StockRepoImpl{DB: db}
		mock.ExpectQuery(regexp.QuoteMeta("DELETE FROM stocks")).
			WillReturnRows(sqlmock.NewRows([]string{"name"}).AddRow("BBCA"))
		name, err := repo.Delete("BBCA")
		require.NoError(t, err)
		assert.Equal(t, "BBCA", name)
	})

	t.Run("not found", func(t *testing.T) {
		db, mock := newMockDB(t)
		repo := &StockRepoImpl{DB: db}
		mock.ExpectQuery(regexp.QuoteMeta("DELETE FROM stocks")).WillReturnError(sql.ErrNoRows)
		_, err := repo.Delete("BBCA")
		assert.ErrorIs(t, err, ErrNotFound)
	})
}

func TestStockGetAllError(t *testing.T) {
	db, mock := newMockDB(t)
	repo := &StockRepoImpl{DB: db}

	mock.ExpectQuery(regexp.QuoteMeta("SELECT name, best_price, current_price, fair_price, status, buy_price, lot, buy_date FROM stocks")).WillReturnError(errors.New("query failed"))

	_, err := repo.GetAll()
	assert.Error(t, err)
}

func TestStockCreateError(t *testing.T) {
	db, mock := newMockDB(t)
	repo := &StockRepoImpl{DB: db}

	mock.ExpectQuery(regexp.QuoteMeta("INSERT INTO stocks")).WillReturnError(errors.New("insert failed"))

	_, err := repo.Create(Stock{Name: "BBCA", BestPrice: 100, FairPrice: 200, Status: true})
	assert.Error(t, err)
}
