package service

import (
	"bytes"
	"errors"
	"fmt"
	"log"
	"regexp"
	"sort"
	"strconv"
	"strings"

	"github.com/ledongthuc/pdf"

	"seanmcapp/repository"
)

// Import actions, as shown in the preview and sent back on apply.
const (
	ImportUpdate       = "update"        // owned or wishlist: best and fair price
	ImportUpdateFair   = "update_fair"   // the edition has no best price number
	ImportInsert       = "insert"        // new wishlist stock
	ImportConsiderSell = "consider_sell" // owned, missing from the edition
	ImportRemove       = "remove"        // wishlist, missing from the edition
)

const (
	// A table with fewer rows than this means the layout changed, so nothing is applied.
	minImportRows = 10
	maxImportPDF  = 20 << 20
)

// EIPEntry is one row of the edition's summary table plus its best buying price.
type EIPEntry struct {
	Code   string
	Fair   int64
	Rating string
	// Best is 0 when the section has no price number (e.g. "a bit above the right issue price").
	Best int64
}

var (
	// "1 BMRI 9 3,700 6,500 AA ..." - the cells may be split over several lines in the extracted text.
	eipRowRe = regexp.MustCompile(`(\d{1,2})\s+([A-Z]{4})\s+\d{1,3}\s+[\d,]+\s+([\d,]+)\s+(AAA|AA|A)\b`)
	bestRe   = regexp.MustCompile(`(?i)best buying price:([^\n]*)`)
	numberRe = regexp.MustCompile(`\d[\d,]*`)
)

func parseNumber(s string) int64 {
	n, _ := strconv.ParseInt(strings.ReplaceAll(s, ",", ""), 10, 64)
	return n
}

// parseBestPrice returns the upper end of the numbers in a "Best buying price" line:
// "Di bawah 4,000" -> 4000, "500 - 550" -> 550, a sentence without numbers -> 0.
func parseBestPrice(line string) int64 {
	var best int64
	for _, m := range numberRe.FindAllString(line, -1) {
		if n := parseNumber(m); n > best {
			best = n
		}
	}
	return best
}

// parseEIP reads the summary table ("DAFTAR ISI") and each stock's best buying price.
func parseEIP(pages []string) ([]EIPEntry, error) {
	tableStart := -1
	for i, p := range pages {
		if strings.Contains(p, "DAFTAR ISI") {
			tableStart = i
			break
		}
	}
	if tableStart < 0 {
		return nil, ValidationError{Message: "Could not find the summary table in this PDF"}
	}
	text := pages[tableStart]
	if end := strings.Index(text, "Catatan:"); end >= 0 {
		text = text[:end]
	}

	var entries []EIPEntry
	for _, m := range eipRowRe.FindAllStringSubmatch(text, -1) {
		entries = append(entries, EIPEntry{Code: m[2], Fair: parseNumber(m[3]), Rating: m[4]})
	}
	if len(entries) < minImportRows {
		return nil, ValidationError{Message: fmt.Sprintf("Could only read %d rows from the summary table, expected at least %d. Check the PDF", len(entries), minImportRows)}
	}

	// Each stock's section ends with exactly one "Best buying price" line, in table order.
	// Sections share pages, so the lines are matched by order and not by page.
	lines := bestRe.FindAllStringSubmatch(strings.Join(pages[tableStart+1:], "\n"), -1)
	if len(lines) != len(entries) {
		return nil, ValidationError{Message: fmt.Sprintf("Found %d stocks but %d best buying prices. Check the PDF", len(entries), len(lines))}
	}
	for i := range entries {
		entries[i].Best = parseBestPrice(lines[i][1])
	}
	return entries, nil
}

// extractPDFPages returns the plain text of each page.
func extractPDFPages(data []byte) (pages []string, err error) {
	if len(data) > maxImportPDF {
		return nil, ValidationError{Message: "PDF is too large"}
	}
	if !bytes.HasPrefix(data, []byte("%PDF-")) {
		return nil, ValidationError{Message: "File is not a PDF"}
	}
	// The library can panic on malformed files.
	defer func() {
		if r := recover(); r != nil {
			log.Printf("[ERROR] reading PDF: %v", r)
			pages, err = nil, ValidationError{Message: "Could not read this PDF"}
		}
	}()
	reader, err := pdf.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		return nil, ValidationError{Message: "Could not read this PDF"}
	}
	for i := 1; i <= reader.NumPage(); i++ {
		page := reader.Page(i)
		if page.V.IsNull() {
			pages = append(pages, "")
			continue
		}
		text, err := page.GetPlainText(nil)
		if err != nil {
			pages = append(pages, "")
			continue
		}
		pages = append(pages, text)
	}
	return pages, nil
}

type ImportRow struct {
	Name    string `json:"name"`
	Action  string `json:"action"`
	Owned   bool   `json:"owned"`
	Rating  string `json:"rating,omitempty"`
	OldBest int64  `json:"old_best"`
	NewBest int64  `json:"new_best"`
	OldFair int64  `json:"old_fair"`
	NewFair int64  `json:"new_fair"`
	// Warning explains why a row is not ticked by default.
	Warning string `json:"warning,omitempty"`
}

type ImportPreview struct {
	Rows    []ImportRow `json:"rows"`
	Skipped int         `json:"skipped"`
}

type ImportApplyRow struct {
	Name      string `json:"name"`
	Action    string `json:"action"`
	BestPrice int64  `json:"best_price"`
	FairPrice int64  `json:"fair_price"`
}

type ImportApplyRequest struct {
	Rows []ImportApplyRow `json:"rows"`
}

type ImportResult struct {
	Inserted int `json:"inserted"`
	Updated  int `json:"updated"`
	Removed  int `json:"removed"`
	Flagged  int `json:"flagged"`
}

// planImport applies the import rules to the stored stocks.
//
//	In the edition: update best and fair (fair only when there is no best number); an owned stock also loses its label.
//	Not in the edition: owned -> "consider sell", wishlist -> remove.
//	New in the edition: rated AA/AAA with a best price -> insert to the wishlist, otherwise skipped.
func planImport(entries []EIPEntry, stocks []repository.Stock) ImportPreview {
	byName := make(map[string]repository.Stock, len(stocks))
	for _, s := range stocks {
		byName[strings.ToUpper(s.Name)] = s
	}
	var preview ImportPreview
	seen := map[string]bool{}

	for _, e := range entries {
		seen[e.Code] = true
		row := ImportRow{Name: e.Code, Rating: e.Rating, NewBest: e.Best, NewFair: e.Fair}
		s, exists := byName[e.Code]
		switch {
		case exists:
			row.Name, row.Owned, row.OldBest, row.OldFair = s.Name, s.Status, s.BestPrice, s.FairPrice
			row.Action = ImportUpdate
			if e.Best == 0 {
				row.Action, row.NewBest = ImportUpdateFair, s.BestPrice
			}
		case (e.Rating == "AA" || e.Rating == "AAA") && e.Best > 0:
			row.Action = ImportInsert
		default:
			preview.Skipped++
			continue
		}
		if row.NewBest >= row.NewFair {
			row.Warning = "Best price is not below fair price"
		}
		preview.Rows = append(preview.Rows, row)
	}

	for _, s := range stocks {
		if seen[strings.ToUpper(s.Name)] {
			continue
		}
		row := ImportRow{Name: s.Name, Owned: s.Status, OldBest: s.BestPrice, OldFair: s.FairPrice, NewBest: s.BestPrice, NewFair: s.FairPrice}
		if s.Status {
			if s.ConsiderSell {
				continue // already labelled
			}
			row.Action = ImportConsiderSell
		} else {
			row.Action = ImportRemove
		}
		preview.Rows = append(preview.Rows, row)
	}

	sort.SliceStable(preview.Rows, func(i, j int) bool { return preview.Rows[i].Name < preview.Rows[j].Name })
	return preview
}

// checkRemovals refuses an import that would remove more than half of the wishlist.
func checkRemovals(removals int, stocks []repository.Stock) error {
	wishlist := 0
	for _, s := range stocks {
		if !s.Status {
			wishlist++
		}
	}
	if removals*2 > wishlist {
		return ValidationError{Message: fmt.Sprintf("This looks wrong: it would remove %d of %d wishlist stocks. Check the PDF", removals, wishlist)}
	}
	return nil
}

func (s *StockServiceImpl) PreviewImport(data []byte) (ImportPreview, error) {
	pages, err := extractPDFPages(data)
	if err != nil {
		return ImportPreview{}, err
	}
	entries, err := parseEIP(pages)
	if err != nil {
		return ImportPreview{}, err
	}
	stocks, err := s.StockRepo.GetAll()
	if err != nil {
		log.Printf("[ERROR] cannot load stocks for import: %v\n", err)
		return ImportPreview{}, err
	}
	preview := planImport(entries, stocks)
	removals := 0
	for _, r := range preview.Rows {
		if r.Action == ImportRemove {
			removals++
		}
	}
	if err := checkRemovals(removals, stocks); err != nil {
		return ImportPreview{}, err
	}
	return preview, nil
}

// ApplyImport validates every row against the stored stocks first, so a bad row changes nothing.
func (s *StockServiceImpl) ApplyImport(req ImportApplyRequest) (ImportResult, error) {
	var result ImportResult
	stocks, err := s.StockRepo.GetAll()
	if err != nil {
		log.Printf("[ERROR] cannot load stocks for import: %v\n", err)
		return result, err
	}
	byName := make(map[string]repository.Stock, len(stocks))
	for _, st := range stocks {
		byName[strings.ToUpper(st.Name)] = st
	}

	type step struct {
		row   ImportApplyRow
		stock repository.Stock
	}
	var steps []step
	seen := map[string]bool{}
	removals := 0
	for _, r := range req.Rows {
		key := strings.ToUpper(strings.TrimSpace(r.Name))
		if key == "" || seen[key] {
			return result, ValidationError{Message: "invalid or duplicate stock name"}
		}
		seen[key] = true
		st, exists := byName[key]
		bad := func(msg string) error { return ValidationError{Message: fmt.Sprintf("%s: %s", key, msg)} }

		switch r.Action {
		case ImportUpdate, ImportUpdateFair:
			if !exists {
				return result, bad("stock not found")
			}
			if r.FairPrice <= 0 || (r.Action == ImportUpdate && r.BestPrice <= 0) {
				return result, bad("best_price and fair_price must be > 0")
			}
		case ImportInsert:
			if exists {
				return result, bad("stock already exists")
			}
			if r.BestPrice <= 0 || r.FairPrice <= 0 {
				return result, bad("best_price and fair_price must be > 0")
			}
		case ImportConsiderSell:
			if !exists || !st.Status {
				return result, bad("only an owned stock can be labelled")
			}
		case ImportRemove:
			if !exists {
				return result, bad("stock not found")
			}
			if st.Status {
				return result, bad("an owned stock is never removed")
			}
			removals++
		default:
			return result, bad("unknown action")
		}
		steps = append(steps, step{row: r, stock: st})
	}
	if err := checkRemovals(removals, stocks); err != nil {
		return result, err
	}

	var flag, unflag, touched []string
	for _, st := range steps {
		r := st.row
		switch r.Action {
		case ImportUpdate, ImportUpdateFair:
			updated := st.stock
			updated.FairPrice = r.FairPrice
			if r.Action == ImportUpdate {
				updated.BestPrice = r.BestPrice
			}
			if _, err := s.StockRepo.Update(updated); err != nil {
				return result, s.importFailure("update", err)
			}
			unflag = append(unflag, updated.Name)
			touched = append(touched, updated.Name)
			result.Updated++
		case ImportInsert:
			name := strings.ToUpper(strings.TrimSpace(r.Name))
			if _, err := s.StockRepo.Create(repository.Stock{Name: name, BestPrice: r.BestPrice, FairPrice: r.FairPrice}); err != nil {
				return result, s.importFailure("insert", err)
			}
			touched = append(touched, name)
			result.Inserted++
		case ImportConsiderSell:
			flag = append(flag, st.stock.Name)
			result.Flagged++
		case ImportRemove:
			if _, err := s.StockRepo.Delete(st.stock.Name); err != nil && !errors.Is(err, repository.ErrNotFound) {
				return result, s.importFailure("remove", err)
			}
			result.Removed++
		}
	}
	if err := s.StockRepo.SetConsiderSell(unflag, false); err != nil {
		return result, s.importFailure("clear label", err)
	}
	if err := s.StockRepo.SetConsiderSell(flag, true); err != nil {
		return result, s.importFailure("set label", err)
	}
	s.refreshPricesFor(touched)
	return result, nil
}

// refreshPricesFor fetches the current price of the given stocks, reading them back from the
// database so the new best and fair prices are kept. It is best effort: a failed fetch is logged
// and the stock keeps its previous price.
func (s *StockServiceImpl) refreshPricesFor(names []string) {
	if len(names) == 0 {
		return
	}
	stocks, err := s.GetAll()
	if err != nil {
		return
	}
	wanted := make(map[string]bool, len(names))
	for _, n := range names {
		wanted[n] = true
	}
	var subset []DashboardStock
	for _, st := range stocks {
		if wanted[st.Name] {
			subset = append(subset, st)
		}
	}
	s.fetchAndUpdatePrices(subset)
}

func (s *StockServiceImpl) importFailure(step string, err error) error {
	log.Printf("[ERROR] stock import (%s): %v\n", step, err)
	return err
}
