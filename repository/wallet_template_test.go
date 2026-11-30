package repository

import (
	"errors"
	"regexp"
	"testing"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestWalletTemplateApply(t *testing.T) {
	query := regexp.QuoteMeta("INSERT INTO wallets")
	cols := []string{"total", "inserted"}

	t.Run("inserts new and skips existing", func(t *testing.T) {
		db, mock := newMockDB(t)
		repo := &WalletTemplateRepoImpl{DB: db}
		mock.ExpectQuery(query).WithArgs(202406).WillReturnRows(sqlmock.NewRows(cols).AddRow(5, 3))

		inserted, skipped, err := repo.Apply(202406)
		require.NoError(t, err)
		assert.Equal(t, 3, inserted)
		assert.Equal(t, 2, skipped)
		assert.NoError(t, mock.ExpectationsWereMet())
	})

	t.Run("no templates configured", func(t *testing.T) {
		db, mock := newMockDB(t)
		repo := &WalletTemplateRepoImpl{DB: db}
		mock.ExpectQuery(query).WillReturnRows(sqlmock.NewRows(cols).AddRow(0, 0))

		_, _, err := repo.Apply(202406)
		assert.ErrorIs(t, err, ErrNotFound)
	})

	t.Run("query error", func(t *testing.T) {
		db, mock := newMockDB(t)
		repo := &WalletTemplateRepoImpl{DB: db}
		mock.ExpectQuery(query).WillReturnError(errors.New("boom"))

		_, _, err := repo.Apply(202406)
		assert.Error(t, err)
		assert.NotErrorIs(t, err, ErrNotFound)
	})
}
