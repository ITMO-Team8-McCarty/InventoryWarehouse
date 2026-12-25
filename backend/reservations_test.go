//go:build integration

package integration_test

import (
	"context"
	"fmt"
	"net/http/httptest"
	"net/url"
	"testing"
	"time"

	"inventorywarehouse/internal/model"
)

func TestReservationsAndPages(t *testing.T) {
	cfg := startDatabase(t)
	for _, tc := range []struct {
		name string
		run  func(*testing.T, *testAPI)
	}{
		{"Lifecycle", testReservationLifecycle},
		{"Invalid", testInvalidReservation},
		{"Concurrent", testReservationRaces},
		{"Rollback", testFulfillRollback},
		{"Pages", testListPages},
		{"Filters", testFilters},
	} {
		t.Run(tc.name, func(t *testing.T) { tc.run(t, setup(t, cfg)) })
	}
}

func reservationPath(id int64) string {
	return fmt.Sprintf("/api/reservations/%d", id)
}

func reserve(t *testing.T, api *testAPI, id int64, qty int32) model.Reservation {
	t.Helper()
	res := request(api, "POST", productPath(id)+"/reservations", fmt.Sprintf(`{"quantity":%d}`, qty))
	v := decode[model.Reservation](t, res, 201)
	if v.ID < 1 || v.ProductID != id || v.Status != "active" || v.Quantity != qty || v.CreatedAt.IsZero() {
		t.Fatalf("invalid reservation: %+v", v)
	}
	return v
}

func checkStock(t *testing.T, api *testAPI, id, balance, reserved int64) {
	t.Helper()
	p := decode[model.Product](t, request(api, "GET", productPath(id), ""), 200)
	if p.Balance != balance || p.ReservedQuantity != reserved || p.Available != balance-reserved {
		t.Fatalf("want balance=%d reserved=%d, got %+v", balance, reserved, p)
	}
}

func testReservationLifecycle(t *testing.T, api *testAPI) {
	p := createProduct(t, api, "Mouse")
	other := createProduct(t, api, "Mouse")
	createOperation(t, api, p.ID, `{"type":"income","quantity":10}`)
	a := reserve(t, api, p.ID, 3)
	b := reserve(t, api, p.ID, 4)
	checkStock(t, api, p.ID, 10, 7)
	checkStock(t, api, other.ID, 0, 0)
	expectError(t, request(api, "POST", operationPath(p.ID), `{"type":"outcome","quantity":4}`), 400, "insufficient_stock")
	expectError(t, request(api, "POST", productPath(p.ID)+"/reservations", `{"quantity":4}`), 400, "insufficient_stock")
	createOperation(t, api, p.ID, `{"type":"outcome","quantity":3}`)
	createOperation(t, api, p.ID, `{"type":"move","from_status":"in_stock","to_status":"issued"}`)
	checkStock(t, api, p.ID, 7, 7)
	const cancel = `{"status":"cancelled"}`
	const fulfill = `{"status":"fulfilled"}`
	v := decode[model.Reservation](t, request(api, "PATCH", reservationPath(b.ID), fulfill), 200)
	if v.Status != "fulfilled" || v.ID != b.ID {
		t.Fatal(v)
	}
	checkStock(t, api, p.ID, 3, 3)
	v = decode[model.Reservation](t, request(api, "PATCH", reservationPath(a.ID), cancel), 200)
	if v.Status != "cancelled" || v.ID != a.ID {
		t.Fatal(v)
	}
	expectError(t, request(api, "PATCH", reservationPath(b.ID), cancel), 400, "reservation_inactive")
	expectError(t, request(api, "PATCH", reservationPath(a.ID), fulfill), 400, "reservation_inactive")
	checkStock(t, api, p.ID, 3, 0)
	ops := journal(t, api)
	if len(ops) != 4 || ops[0].Type != "outcome" || ops[0].Quantity == nil || *ops[0].Quantity != 4 {
		t.Fatalf("incorrect journal: %+v", ops)
	}
	expectStatus(t, request(api, "DELETE", productPath(p.ID), ""), 204)
	if len(decode[[]model.Reservation](t, request(api, "GET", "/api/reservations", ""), 200)) != 0 {
		t.Fatal("reservations survived cascade")
	}
}

func testInvalidReservation(t *testing.T, api *testAPI) {
	p := createProduct(t, api, "Keyboard")
	path := productPath(p.ID) + "/reservations"
	for _, body := range []string{`{}`, `null`, `{"quantity":0}`, `{"quantity":-1}`, `{"quantity":null}`,
		`{"quantity":1.5}`, `{"quantity":100001}`, `{"quantity":"1"}`, `{"quantity":1,"status":"active"}`} {
		expectError(t, request(api, "POST", path, body), 400, "validation_error")
	}
	expectError(t, request(api, "POST", path, `{"quantity":1}`), 400, "insufficient_stock")
	expectError(t, request(api, "POST", "/api/products/999999/reservations", `{"quantity":1}`), 404, "not_found")
	expectError(t, request(api, "PATCH", "/api/reservations/999999", `{"status":"cancelled"}`), 404, "not_found")
	createOperation(t, api, p.ID, `{"type":"income","quantity":100000}`)
	v := reserve(t, api, p.ID, 100000)
	for _, body := range []string{`{}`, `{"status":"active"}`, `{"status":"cancelled","quantity":5}`} {
		expectError(t, request(api, "PATCH", reservationPath(v.ID), body), 400, "validation_error")
	}
	checkStock(t, api, p.ID, 100000, 100000)
}

func testReservationRaces(t *testing.T, api *testAPI) {
	p := createProduct(t, api, "Cable")
	createOperation(t, api, p.ID, `{"type":"income","quantity":10}`)
	type call struct{ method, path, body string }
	race := func(a, b call, success int, code string) {
		t.Helper()
		start := make(chan struct{})
		results := make(chan *httptest.ResponseRecorder, 2)
		for _, c := range []call{a, b} {
			go func(c call) {
				<-start
				results <- request(api, c.method, c.path, c.body)
			}(c)
		}
		close(start)
		ok := 0
		for i := 0; i < 2; i++ {
			select {
			case res := <-results:
				if res.Code == success {
					ok++
				} else {
					expectError(t, res, 400, code)
				}
			case <-time.After(15 * time.Second):
				t.Fatal("timed out")
			}
		}
		if ok != 1 {
			t.Fatalf("expected exactly one commit, got %d", ok)
		}
	}
	add := call{"POST", productPath(p.ID) + "/reservations", `{"quantity":7}`}
	race(add, add, 201, "insufficient_stock")
	checkStock(t, api, p.ID, 10, 7)
	vs := decode[[]model.Reservation](t, request(api, "GET", "/api/reservations", ""), 200)
	if len(vs) != 1 {
		t.Fatalf("unexpected reservations: %+v", vs)
	}
	finish := call{"PATCH", reservationPath(vs[0].ID), `{"status":"fulfilled"}`}
	race(finish, finish, 200, "reservation_inactive")
	checkStock(t, api, p.ID, 3, 0)
	if len(journal(t, api)) != 2 {
		t.Fatal("duplicate outcome")
	}
	add.body = `{"quantity":3}`
	race(add, call{"POST", operationPath(p.ID), `{"type":"outcome","quantity":3}`}, 201, "insufficient_stock")
	got := decode[model.Product](t, request(api, "GET", productPath(p.ID), ""), 200)
	if got.Available != 0 || got.Balance != got.ReservedQuantity {
		t.Fatal(got)
	}
}

func testFilters(t *testing.T, api *testAPI) {
	p := createProduct(t, api, "Стол письменный")
	createProduct(t, api, "Стул")
	createOperation(t, api, p.ID, `{"type":"income","quantity":7}`)
	createOperation(t, api, p.ID, `{"type":"outcome","quantity":5}`)
	v := reserve(t, api, p.ID, 1)
	reserve(t, api, p.ID, 1)
	search := url.QueryEscape("стол")
	items := decode[[]model.Product](t, request(api, "GET", "/api/products?search="+search, ""), 200)
	if len(items) != 1 || items[0].ID != p.ID || items[0].Available != 0 || items[0].ReservedQuantity != 2 {
		t.Fatal(items)
	}
	filter := fmt.Sprintf("?product_id=%d&search=%s", p.ID, search)
	res := request(api, "GET", "/api/reservations"+filter+"&status=active&limit=1", "")
	vs := decode[[]model.Reservation](t, res, 200)
	if len(vs) != 1 || vs[0].ID == v.ID || res.Header().Get("X-Has-More") != "true" {
		t.Fatal(vs)
	}
	ops := decode[[]model.Operation](t, request(api, "GET", "/api/operations"+filter+"&type=outcome", ""), 200)
	if len(ops) != 1 || ops[0].ProductName != p.Name || ops[0].Type != "outcome" {
		t.Fatal(ops)
	}
	for _, bad := range []string{"reservations?status=bad", "reservations?product_id=-1", "operations?type=x", "operations?product_id=0"} {
		expectError(t, request(api, "GET", "/api/"+bad, ""), 400, "validation_error")
	}
}

func testListPages(t *testing.T, api *testAPI) {
	other := createProduct(t, api, "Mouse")
	a := createProduct(t, api, "Keyboard A")
	b := createProduct(t, api, "Keyboard B")
	path := "/api/products?search=KEY&limit=1&offset="
	for i, suffix := range []string{"0", "1", "2"} {
		res := request(api, "GET", path+suffix, "")
		items := decode[[]productResponse](t, res, 200)
		want := "false"
		if i == 0 {
			want = "true"
		}
		if res.Header().Get("X-Has-More") != want {
			t.Fatalf("wrong X-Has-More for offset %s", suffix)
		}
		if i == 2 {
			if items == nil || len(items) != 0 {
				t.Fatalf("expected [], got %+v", items)
			}
		} else if len(items) != 1 || items[0].ID != ([]productResponse{a, b})[i].ID {
			t.Fatalf("wrong page at offset %s: %+v", suffix, items)
		}
	}

	const body = `{"type":"income","quantity":1}`
	first := createOperation(t, api, a.ID, body)
	createOperation(t, api, b.ID, body)
	createOperation(t, api, other.ID, body)
	res := request(api, "GET", "/api/operations?search=key&limit=1&offset=1", "")
	ops := decode[[]operationResponse](t, res, 200)
	if len(ops) != 1 || ops[0].ID != first.ID || res.Header().Get("X-Has-More") != "false" {
		t.Fatalf("wrong journal page: %+v", ops)
	}

	for _, path := range []string{"/api/products", "/api/operations"} {
		for _, bad := range []string{"limit=0", "limit=101", "limit=x", "offset=-1", "offset=", "limit=1&limit=2"} {
			expectError(t, request(api, "GET", path+"?"+bad, ""), 400, "validation_error")
		}
	}
}


// Force the outcome insert to fail after the active reservation was updated.
// This constraint exists only inside the disposable integration database.
func testFulfillRollback(t *testing.T, api *testAPI) {
	p := createProduct(t, api, "Monitor")
	createOperation(t, api, p.ID, `{"type":"income","quantity":5}`)
	v := reserve(t, api, p.ID, 5)
	ctx := context.Background()
	if _, err := api.db.Pool.Exec(ctx,
		"ALTER TABLE operations ADD CONSTRAINT test_reject_outcome CHECK (type <> 'outcome')"); err != nil {
		t.Fatal(err)
	}
	defer func() {
		if _, err := api.db.Pool.Exec(ctx, "ALTER TABLE operations DROP CONSTRAINT test_reject_outcome"); err != nil {
			t.Error(err)
		}
	}()
	expectError(t, request(api, "PATCH", reservationPath(v.ID), `{"status":"fulfilled"}`), 500, "internal_error")
	checkStock(t, api, p.ID, 5, 5)
	if len(journal(t, api)) != 1 {
		t.Fatal("failed fulfillment changed the journal")
	}
}
