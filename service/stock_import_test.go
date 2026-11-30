package service

import (
	"bytes"
	"errors"
	"fmt"
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"seanmcapp/external"
	"seanmcapp/repository"
)

// fakeEdition builds page texts in the layout of the real PDF: cells split over lines
// in the summary table, and a "Best buying price" line inside each stock's pages.
// It contains made-up data only.
func fakeEdition(rows int) []string {
	table := "DAFTAR ISI\nNo.\n \nKode Page\nCurrent Fair Price Rating\nComments Risks\n"
	codes := []string{"AAAA", "BBBB", "CCCC", "DDDD", "EEEE", "FFFF", "GGGG", "HHHH", "IIII", "JJJJ", "KKKK", "LLLL"}
	best := []string{"Di bawah 4,000", "Dibawah 900", "Pada harga yang sedikit diatas harga right issuenya.", "500 - 550", "1,400 – 1,700"}
	ratings := []string{"AA", "A", "AAA", "A"}
	pages := []string{"cover", "intro", ""}
	for i := 0; i < rows; i++ {
		page := 4 + i
		if i%2 == 0 {
			table += fmt.Sprintf("%d \n%s \n%d 1,000 %d,000  %s Comment here! Low \n", i+1, codes[i], page, 2+i, ratings[i%4])
		} else {
			table += fmt.Sprintf("%d \n%s \n%d 1,000 %d,000  %s \nSome comment \nModerate \n", i+1, codes[i], page, 2+i, ratings[i%4])
		}
	}
	table += "Catatan: Best buy 9 ZZZZ 99 1 2 AAA ignored\n"
	pages[2] = table
	for i := 0; i < rows; i++ {
		pages = append(pages, fmt.Sprintf("%d. Company %s\nlong text\nBest buying price: %s \n", i+1, codes[i], best[i%len(best)]))
	}
	return pages
}

func TestParseBestPrice(t *testing.T) {
	assert.Equal(t, int64(4000), parseBestPrice(" Di bawah 4,000 "))
	assert.Equal(t, int64(900), parseBestPrice(" Dibawah 900"))
	assert.Equal(t, int64(550), parseBestPrice(" 500 - 550"))
	assert.Equal(t, int64(1700), parseBestPrice(" 1,400 – 1,700"))
	assert.Equal(t, int64(0), parseBestPrice(" Pada harga yang sedikit diatas harga right issuenya."))
}

func TestParseEIP(t *testing.T) {
	entries, err := parseEIP(fakeEdition(12))
	require.NoError(t, err)
	require.Len(t, entries, 12)

	assert.Equal(t, EIPEntry{Code: "AAAA", Fair: 2000, Rating: "AA", Best: 4000}, entries[0])
	assert.Equal(t, int64(900), entries[1].Best)
	assert.Equal(t, int64(0), entries[2].Best, "sentence without a number")
	assert.Equal(t, int64(550), entries[3].Best, "upper end of a range")
	assert.Equal(t, int64(1700), entries[4].Best, "en dash range")
	assert.Equal(t, "AAA", entries[2].Rating, "rows whose cells are split over lines are read too")
	for _, e := range entries {
		assert.NotEqual(t, "ZZZZ", e.Code, "text after the table is ignored")
	}
}

func TestParseEIPRefusesUnknownLayout(t *testing.T) {
	_, err := parseEIP([]string{"nothing useful"})
	assert.ErrorAs(t, err, &ValidationError{})

	_, err = parseEIP(fakeEdition(5))
	var ve ValidationError
	require.ErrorAs(t, err, &ve)
	assert.Contains(t, ve.Message, "at least")
}

func TestParseEIPRefusesMismatchedBestPrices(t *testing.T) {
	pages := fakeEdition(12)
	_, err := parseEIP(pages[:len(pages)-1])
	var ve ValidationError
	require.ErrorAs(t, err, &ve)
	assert.Contains(t, ve.Message, "best buying prices")
}

func TestExtractPDFPagesRejectsNonPDF(t *testing.T) {
	_, err := extractPDFPages([]byte("hello"))
	assert.ErrorAs(t, err, &ValidationError{})
	_, err = extractPDFPages([]byte("%PDF-1.4 broken"))
	assert.ErrorAs(t, err, &ValidationError{})
}

func rowFor(t *testing.T, p ImportPreview, name string) ImportRow {
	t.Helper()
	for _, r := range p.Rows {
		if r.Name == name {
			return r
		}
	}
	t.Fatalf("no row for %s", name)
	return ImportRow{}
}

func TestPlanImport(t *testing.T) {
	entries := []EIPEntry{
		{Code: "OWND", Fair: 200, Best: 100, Rating: "A"},  // owned, in edition, rating A: still updated
		{Code: "WISH", Fair: 300, Best: 150, Rating: "A"},  // wishlist, in edition
		{Code: "NOBS", Fair: 400, Best: 0, Rating: "AA"},   // owned, edition has no best number
		{Code: "NEWA", Fair: 500, Best: 250, Rating: "AA"}, // new, AA: insert
		{Code: "NEWB", Fair: 500, Best: 250, Rating: "A"},  // new, A: skip
		{Code: "NEWC", Fair: 500, Best: 0, Rating: "AAA"},  // new, no best: skip
		{Code: "BADP", Fair: 100, Best: 120, Rating: "AA"}, // new, best above fair: warning
	}
	stocks := []repository.Stock{
		{Name: "OWND", BestPrice: 90, FairPrice: 180, Status: true},
		{Name: "WISH", BestPrice: 140, FairPrice: 280},
		{Name: "NOBS", BestPrice: 333, FairPrice: 380, Status: true},
		{Name: "GONE", BestPrice: 1, FairPrice: 2, Status: true},                     // owned, missing
		{Name: "OLDL", BestPrice: 1, FairPrice: 2, Status: true, ConsiderSell: true}, // already labelled
		{Name: "DROP", BestPrice: 1, FairPrice: 2},                                   // wishlist, missing
	}
	p := planImport(entries, stocks)

	assert.Equal(t, 2, p.Skipped)
	assert.Equal(t, ImportRow{Name: "OWND", Action: ImportUpdate, Owned: true, Rating: "A", OldBest: 90, NewBest: 100, OldFair: 180, NewFair: 200}, rowFor(t, p, "OWND"))
	assert.Equal(t, ImportUpdate, rowFor(t, p, "WISH").Action)

	nobs := rowFor(t, p, "NOBS")
	assert.Equal(t, ImportUpdateFair, nobs.Action)
	assert.Equal(t, int64(333), nobs.NewBest, "best price is kept")
	assert.Equal(t, int64(400), nobs.NewFair)

	assert.Equal(t, ImportInsert, rowFor(t, p, "NEWA").Action)
	assert.Equal(t, ImportConsiderSell, rowFor(t, p, "GONE").Action)
	assert.Equal(t, ImportRemove, rowFor(t, p, "DROP").Action)
	assert.NotEmpty(t, rowFor(t, p, "BADP").Warning)
	assert.Empty(t, rowFor(t, p, "OWND").Warning)

	for _, r := range p.Rows {
		assert.NotEqual(t, "NEWB", r.Name)
		assert.NotEqual(t, "NEWC", r.Name)
		assert.NotEqual(t, "OLDL", r.Name, "an already labelled stock needs no change")
		if r.Owned {
			assert.NotEqual(t, ImportRemove, r.Action, "an owned stock is never removed")
		}
	}
}

func newImportService(stocks []repository.Stock) (*StockServiceImpl, *fakeStockRepo) {
	repo := &fakeStockRepo{
		getAllFn: func() ([]repository.Stock, error) { return stocks, nil },
		createFn: func(s repository.Stock) (string, error) { return s.Name, nil },
	}
	return &StockServiceImpl{StockRepo: repo, StockClient: &fakeStockClient{}}, repo
}

func TestApplyImport(t *testing.T) {
	buyPrice, lot := int64(90), int64(5)
	stocks := []repository.Stock{
		{Name: "OWND", BestPrice: 90, FairPrice: 180, Status: true, BuyPrice: &buyPrice, Lot: &lot, ConsiderSell: true},
		{Name: "GONE", BestPrice: 1, FairPrice: 2, Status: true},
		{Name: "DROP", BestPrice: 1, FairPrice: 2},
		{Name: "KEEP", BestPrice: 1, FairPrice: 2},
		{Name: "KEP2", BestPrice: 1, FairPrice: 2},
		{Name: "KEP3", BestPrice: 1, FairPrice: 2},
	}
	svc, repo := newImportService(stocks)
	repo.createFn = func(s repository.Stock) (string, error) {
		assert.False(t, s.Status, "new stocks go to the wishlist")
		assert.Equal(t, int64(250), s.BestPrice)
		return s.Name, nil
	}

	res, err := svc.ApplyImport(ImportApplyRequest{Rows: []ImportApplyRow{
		{Name: "OWND", Action: ImportUpdate, BestPrice: 100, FairPrice: 200},
		{Name: "newa", Action: ImportInsert, BestPrice: 250, FairPrice: 500},
		{Name: "GONE", Action: ImportConsiderSell},
		{Name: "DROP", Action: ImportRemove},
	}})
	require.NoError(t, err)
	assert.Equal(t, ImportResult{Inserted: 1, Updated: 1, Removed: 1, Flagged: 1}, res)

	require.Len(t, repo.updated, 2, "the import update, then the price refresh")
	u := repo.updated[0]
	assert.Equal(t, int64(100), u.BestPrice)
	assert.Equal(t, int64(200), u.FairPrice)
	assert.True(t, u.Status, "owned flag is untouched")
	assert.Equal(t, &buyPrice, u.BuyPrice)
	assert.Equal(t, &lot, u.Lot)
	assert.Equal(t, []string{"DROP"}, repo.deleted)
	assert.Equal(t, []string{"GONE"}, repo.flagged)
	assert.Equal(t, []string{"OWND"}, repo.unflagged, "an updated stock loses its label")
}

func TestApplyImportRefreshesPricesOfChangedStocksOnly(t *testing.T) {
	stocks := []repository.Stock{
		{Name: "UPDT", BestPrice: 1, FairPrice: 2},
		{Name: "OTHR", BestPrice: 1, FairPrice: 2},
		{Name: "GONE", BestPrice: 1, FairPrice: 2, Status: true},
	}
	svc, repo := newImportService(stocks)
	client := svc.StockClient.(*fakeStockClient)
	client.history = []external.HistoricalPrice{{Close: 123}}

	_, err := svc.ApplyImport(ImportApplyRequest{Rows: []ImportApplyRow{
		{Name: "UPDT", Action: ImportUpdate, BestPrice: 10, FairPrice: 20},
		{Name: "GONE", Action: ImportConsiderSell},
	}})
	require.NoError(t, err)

	assert.Equal(t, []string{"UPDT"}, client.calls, "only updated or inserted stocks are fetched")
	require.Len(t, repo.updated, 2)
	last := repo.updated[1]
	assert.Equal(t, "UPDT", last.Name)
	require.NotNil(t, last.CurrentPrice)
	assert.Equal(t, int64(123), *last.CurrentPrice)
}

func TestApplyImportKeepsResultWhenPriceFetchFails(t *testing.T) {
	svc, _ := newImportService([]repository.Stock{{Name: "UPDT", BestPrice: 1, FairPrice: 2}})
	svc.StockClient.(*fakeStockClient).err = errors.New("offline")

	res, err := svc.ApplyImport(ImportApplyRequest{Rows: []ImportApplyRow{{Name: "UPDT", Action: ImportUpdate, BestPrice: 10, FairPrice: 20}}})
	require.NoError(t, err)
	assert.Equal(t, 1, res.Updated)
}

func TestApplyImportUpdateFairKeepsBest(t *testing.T) {
	svc, repo := newImportService([]repository.Stock{{Name: "NOBS", BestPrice: 333, FairPrice: 380, Status: true}})
	_, err := svc.ApplyImport(ImportApplyRequest{Rows: []ImportApplyRow{{Name: "NOBS", Action: ImportUpdateFair, FairPrice: 400}}})
	require.NoError(t, err)
	assert.Equal(t, int64(333), repo.updated[0].BestPrice)
	assert.Equal(t, int64(400), repo.updated[0].FairPrice)
}

func TestApplyImportValidatesBeforeChangingAnything(t *testing.T) {
	stocks := []repository.Stock{
		{Name: "OWND", BestPrice: 90, FairPrice: 180, Status: true},
		{Name: "WISH", BestPrice: 1, FairPrice: 2},
		{Name: "WIS2", BestPrice: 1, FairPrice: 2},
	}
	good := ImportApplyRow{Name: "WISH", Action: ImportUpdate, BestPrice: 10, FairPrice: 20}

	cases := map[string]ImportApplyRow{
		"owned stock removed":       {Name: "OWND", Action: ImportRemove},
		"unknown stock":             {Name: "NOPE", Action: ImportUpdate, BestPrice: 1, FairPrice: 2},
		"existing stock inserted":   {Name: "WIS2", Action: ImportInsert, BestPrice: 1, FairPrice: 2},
		"not owned labelled":        {Name: "WIS2", Action: ImportConsiderSell},
		"zero best price":           {Name: "WIS2", Action: ImportUpdate, BestPrice: 0, FairPrice: 2},
		"unknown action":            {Name: "WIS2", Action: "explode"},
		"empty name":                {Name: " ", Action: ImportRemove},
		"duplicate":                 {Name: "WISH", Action: ImportUpdate, BestPrice: 1, FairPrice: 2},
		"insert without best price": {Name: "NEWA", Action: ImportInsert, FairPrice: 2},
	}
	for name, bad := range cases {
		t.Run(name, func(t *testing.T) {
			svc, repo := newImportService(stocks)
			_, err := svc.ApplyImport(ImportApplyRequest{Rows: []ImportApplyRow{good, bad}})
			assert.ErrorAs(t, err, &ValidationError{})
			assert.Empty(t, repo.updated)
			assert.Empty(t, repo.deleted)
			assert.Empty(t, repo.flagged)
		})
	}
}

func TestApplyImportRefusesToRemoveMostOfTheWishlist(t *testing.T) {
	stocks := []repository.Stock{{Name: "AAAA"}, {Name: "BBBB"}, {Name: "CCCC"}}
	svc, repo := newImportService(stocks)
	_, err := svc.ApplyImport(ImportApplyRequest{Rows: []ImportApplyRow{
		{Name: "AAAA", Action: ImportRemove}, {Name: "BBBB", Action: ImportRemove},
	}})
	var ve ValidationError
	require.ErrorAs(t, err, &ve)
	assert.Contains(t, ve.Message, "looks wrong")
	assert.Empty(t, repo.deleted)
}

func TestApplyImportRepoErrors(t *testing.T) {
	svc, repo := newImportService([]repository.Stock{{Name: "OWND", Status: true}})
	repo.updateFn = func(repository.Stock) (string, error) { return "", errors.New("db down") }
	_, err := svc.ApplyImport(ImportApplyRequest{Rows: []ImportApplyRow{{Name: "OWND", Action: ImportUpdate, BestPrice: 1, FairPrice: 2}}})
	assert.EqualError(t, err, "db down")
	assert.False(t, strings.Contains(fmt.Sprint(repo.flagged), "OWND"))
}

func TestPreviewImportRefusesNonPDF(t *testing.T) {
	svc, _ := newImportService(nil)
	_, err := svc.PreviewImport([]byte("not a pdf"))
	assert.ErrorAs(t, err, &ValidationError{})
}

// buildPDF writes a minimal text-only PDF, one page per entry, so the real extraction is tested
// without a copyrighted file. Each line of a page becomes one text line.
func buildPDF(pages []string) []byte {
	var buf bytes.Buffer
	var offsets []int
	obj := func(body string) {
		offsets = append(offsets, buf.Len())
		fmt.Fprintf(&buf, "%d 0 obj\n%s\nendobj\n", len(offsets), body)
	}
	buf.WriteString("%PDF-1.4\n")
	obj("<< /Type /Catalog /Pages 2 0 R >>")
	kids := make([]string, len(pages))
	for i := range pages {
		kids[i] = fmt.Sprintf("%d 0 R", 4+i*2)
	}
	obj(fmt.Sprintf("<< /Type /Pages /Kids [%s] /Count %d >>", strings.Join(kids, " "), len(pages)))
	obj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>")
	esc := strings.NewReplacer(`\`, `\\`, "(", `\(`, ")", `\)`)
	for i, text := range pages {
		var stream strings.Builder
		stream.WriteString("BT /F1 10 Tf 12 TL 40 760 Td\n")
		for _, line := range strings.Split(text, "\n") {
			fmt.Fprintf(&stream, "(%s) Tj T*\n", esc.Replace(line))
		}
		stream.WriteString("ET")
		obj(fmt.Sprintf("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents %d 0 R >>", 5+i*2))
		obj(fmt.Sprintf("<< /Length %d >>\nstream\n%s\nendstream", stream.Len(), stream.String()))
	}
	xref := buf.Len()
	fmt.Fprintf(&buf, "xref\n0 %d\n0000000000 65535 f \n", len(offsets)+1)
	for _, off := range offsets {
		fmt.Fprintf(&buf, "%010d 00000 n \n", off)
	}
	fmt.Fprintf(&buf, "trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n", len(offsets)+1, xref)
	return buf.Bytes()
}

func TestExtractPDFPagesReadsText(t *testing.T) {
	pages, err := extractPDFPages(buildPDF([]string{"first page", "second page"}))
	require.NoError(t, err)
	require.Len(t, pages, 2)
	assert.Contains(t, pages[0], "first page")
	assert.Contains(t, pages[1], "second page")
}

func TestExtractPDFPagesRejectsOversizedFile(t *testing.T) {
	_, err := extractPDFPages(make([]byte, maxImportPDF+1))
	assert.ErrorAs(t, err, &ValidationError{})
}

func TestPreviewImportFromPDF(t *testing.T) {
	stocks := []repository.Stock{
		{Name: "AAAA", BestPrice: 1, FairPrice: 2, Status: true},
		{Name: "GONE", BestPrice: 1, FairPrice: 2, Status: true},
	}
	svc, _ := newImportService(stocks)

	preview, err := svc.PreviewImport(buildPDF(fakeEdition(12)))
	require.NoError(t, err)
	assert.Equal(t, ImportUpdate, rowFor(t, preview, "AAAA").Action)
	assert.Equal(t, ImportConsiderSell, rowFor(t, preview, "GONE").Action)
}

func TestPreviewImportRefusesWhenTooManyWishlistStocksWouldGo(t *testing.T) {
	var stocks []repository.Stock
	for _, name := range []string{"WISA", "WISB", "WISC"} {
		stocks = append(stocks, repository.Stock{Name: name, BestPrice: 1, FairPrice: 2})
	}
	svc, _ := newImportService(stocks)

	_, err := svc.PreviewImport(buildPDF(fakeEdition(12)))
	var ve ValidationError
	require.ErrorAs(t, err, &ve)
	assert.Contains(t, ve.Message, "wishlist")
}

func TestPreviewImportReportsRepoError(t *testing.T) {
	svc, repo := newImportService(nil)
	repo.getAllFn = func() ([]repository.Stock, error) { return nil, errors.New("db down") }
	_, err := svc.PreviewImport(buildPDF(fakeEdition(12)))
	assert.EqualError(t, err, "db down")
}
