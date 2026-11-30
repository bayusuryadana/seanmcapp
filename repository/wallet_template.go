package repository

import "database/sql"

type WalletTemplateRepo interface {
	// Apply copies every template into wallets for the given date, skipping
	// entries that already exist for that date (same name, category and currency).
	// It returns ErrNotFound when no templates are configured.
	Apply(date int) (inserted int, skipped int, err error)
}

type WalletTemplateRepoImpl struct {
	DB *sql.DB
}

func (r *WalletTemplateRepoImpl) Apply(date int) (int, int, error) {
	// Single statement so counting and inserting are atomic.
	var total, inserted int
	err := r.DB.QueryRow(`
		WITH ins AS (
			INSERT INTO wallets (date, name, category, currency, amount, done, account)
			SELECT $1, t.name, t.category, t.currency, t.amount, false, t.account
			FROM wallet_templates t
			WHERE NOT EXISTS (
				SELECT 1 FROM wallets w
				WHERE w.date = $1 AND w.name = t.name
					AND w.category = t.category AND w.currency = t.currency
			)
			RETURNING id
		)
		SELECT (SELECT COUNT(*) FROM wallet_templates), (SELECT COUNT(*) FROM ins)`,
		date).Scan(&total, &inserted)
	if err != nil {
		return 0, 0, err
	}
	if total == 0 {
		return 0, 0, ErrNotFound
	}
	return inserted, total - inserted, nil
}
