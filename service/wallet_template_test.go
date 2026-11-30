package service

import (
	"errors"
	"testing"

	"seanmcapp/repository"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestWalletTemplateApply(t *testing.T) {
	t.Run("success", func(t *testing.T) {
		repo := &fakeWalletTemplateRepo{applyFn: func(date int) (int, int, error) {
			assert.Equal(t, 202406, date)
			return 3, 2, nil
		}}
		svc := &WalletTemplateServiceImpl{TemplateRepo: repo}

		res, err := svc.Apply(ApplyTemplateRequest{Date: 202406})
		require.NoError(t, err)
		assert.Equal(t, &ApplyTemplateResult{Inserted: 3, Skipped: 2}, res)
	})

	t.Run("invalid date", func(t *testing.T) {
		svc := &WalletTemplateServiceImpl{TemplateRepo: &fakeWalletTemplateRepo{}}
		for _, date := range []int{0, 2024, 202413, 202400, 1234567} {
			_, err := svc.Apply(ApplyTemplateRequest{Date: date})
			assert.ErrorAs(t, err, &ValidationError{}, "date %d", date)
		}
	})

	t.Run("no templates passes through ErrNotFound", func(t *testing.T) {
		repo := &fakeWalletTemplateRepo{applyFn: func(int) (int, int, error) { return 0, 0, repository.ErrNotFound }}
		svc := &WalletTemplateServiceImpl{TemplateRepo: repo}

		_, err := svc.Apply(ApplyTemplateRequest{Date: 202406})
		assert.ErrorIs(t, err, repository.ErrNotFound)
	})

	t.Run("repo error", func(t *testing.T) {
		boom := errors.New("boom")
		repo := &fakeWalletTemplateRepo{applyFn: func(int) (int, int, error) { return 0, 0, boom }}
		svc := &WalletTemplateServiceImpl{TemplateRepo: repo}

		_, err := svc.Apply(ApplyTemplateRequest{Date: 202406})
		assert.ErrorIs(t, err, boom)
	})
}
