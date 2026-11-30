package service

import (
	"errors"
	"log"
	"seanmcapp/repository"
)

type WalletTemplateService interface {
	Apply(req ApplyTemplateRequest) (*ApplyTemplateResult, error)
}

type WalletTemplateServiceImpl struct {
	TemplateRepo repository.WalletTemplateRepo
}

type ApplyTemplateRequest struct {
	Date int `json:"date"`
}

type ApplyTemplateResult struct {
	Inserted int `json:"inserted"`
	Skipped  int `json:"skipped"`
}

func (s *WalletTemplateServiceImpl) Apply(req ApplyTemplateRequest) (*ApplyTemplateResult, error) {
	month := req.Date % 100
	if req.Date < 100000 || req.Date > 999999 || month < 1 || month > 12 {
		return nil, ValidationError{Message: "date must be in YYYYMM format"}
	}

	inserted, skipped, err := s.TemplateRepo.Apply(req.Date)
	if err != nil {
		if !errors.Is(err, repository.ErrNotFound) {
			log.Println("Failed to apply wallet template", err)
		}
		return nil, err
	}
	return &ApplyTemplateResult{Inserted: inserted, Skipped: skipped}, nil
}
