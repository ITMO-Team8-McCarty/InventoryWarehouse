package handler

import (
	"net/http"
	"strconv"
	"strings"
	"unicode/utf8"

	"inventorywarehouse/internal/utils"
)

type listPage struct {
	search string
	limit  int64
	offset int64
}

func parsePage(w http.ResponseWriter, r *http.Request) (listPage, bool) {
	q := r.URL.Query()
	p := listPage{search: strings.TrimSpace(q.Get("search"))}
	if len(q["search"]) > 1 || !utf8.ValidString(p.search) || strings.ContainsRune(p.search, 0) {
		utils.WriteValidationError(w, "search", "Некорректный поисковый запрос")
		return listPage{}, false
	}
	if !q.Has("limit") && !q.Has("offset") {
		return p, true
	}

	p.limit = 20
	var err error
	if q.Has("limit") {
		p.limit, err = strconv.ParseInt(q.Get("limit"), 10, 64)
		if err != nil || len(q["limit"]) != 1 || p.limit < 1 || p.limit > 100 {
			utils.WriteValidationError(w, "limit", "Укажите одно число от 1 до 100")
			return listPage{}, false
		}
	}
	if q.Has("offset") {
		p.offset, err = strconv.ParseInt(q.Get("offset"), 10, 64)
		if err != nil || len(q["offset"]) != 1 || p.offset < 0 {
			utils.WriteValidationError(w, "offset", "Укажите одно неотрицательное целое число")
			return listPage{}, false
		}
	}
	return p, true
}

// Zero keeps the original unpaginated API. Otherwise read one extra row.
func (p listPage) fetchLimit() int64 {
	if p.limit == 0 {
		return 0
	}
	return p.limit + 1
}

func pageItems[T any](w http.ResponseWriter, p listPage, items []T) []T {
	more := p.limit > 0 && int64(len(items)) > p.limit
	w.Header().Set("X-Has-More", strconv.FormatBool(more))
	if more {
		return items[:p.limit]
	}
	return items
}
