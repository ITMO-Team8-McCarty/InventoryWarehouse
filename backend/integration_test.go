package integration_test

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"net/url"
	"slices"
	"strings"
	"testing"
	"time"

	"inventorywarehouse/internal/db/postgres"
	"inventorywarehouse/internal/handler"
	"inventorywarehouse/internal/repository"
	"inventorywarehouse/internal/service"
	"inventorywarehouse/migrations"

	"github.com/testcontainers/testcontainers-go"
	pgcontainer "github.com/testcontainers/testcontainers-go/modules/postgres"
)

type productResponse struct {
	ID        int64  `json:"id"`
	Name      string `json:"name"`
	Status    string `json:"status"`
	Balance   int64  `json:"balance"`
	CreatedAt string `json:"created_at"`
}

type operationResponse struct {
	ID         int64   `json:"id"`
	ProductID  int64   `json:"product_id"`
	Type       string  `json:"type"`
	Quantity   *int32  `json:"quantity"`
	FromStatus *string `json:"from_status"`
	ToStatus   *string `json:"to_status"`
	CreatedAt  string  `json:"created_at"`
}

type productDetails struct {
	productResponse
	Operations []operationResponse `json:"operations"`
}

type errorResponse struct {
	Error struct {
		Code    string `json:"code"`
		Message string `json:"message"`
		Fields  []struct {
			Field   string `json:"field"`
			Message string `json:"message"`
		} `json:"fields"`
	} `json:"error"`
}

type testAPI struct {
	mux *http.ServeMux
	db  *postgres.Database
}

func startDatabase(t *testing.T) postgres.Config {
	t.Helper()

	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Minute)
	defer cancel()

	const (
		dbName     = "inventorywarehouse_test"
		dbUser     = "test"
		dbPassword = "test"
	)

	container, err := pgcontainer.Run(ctx, "postgres:18",
		pgcontainer.WithDatabase(dbName),
		pgcontainer.WithUsername(dbUser),
		pgcontainer.WithPassword(dbPassword),
		pgcontainer.BasicWaitStrategies(),
	)
	testcontainers.CleanupContainer(t, container)
	if err != nil {
		t.Fatalf("start test PostgreSQL: %v", err)
	}

	dsn, err := container.ConnectionString(ctx, "sslmode=disable")
	if err != nil {
		t.Fatal(err)
	}

	address, err := url.Parse(dsn)
	if err != nil {
		t.Fatal(err)
	}

	cfg := postgres.Config{
		Username: dbUser,
		Password: dbPassword,
		Host:     address.Hostname(),
		Port:     address.Port(),
		DBName:   dbName,
	}

	if err := migrations.Up(cfg); err != nil {
		t.Fatalf("migrations: %v", err)
	}

	return cfg
}

func setup(t *testing.T, cfg postgres.Config) *testAPI {
	t.Helper()

	db, err := postgres.New(cfg)
	if err != nil {
		t.Fatalf("connect to test database: %v", err)
	}
	t.Cleanup(db.Close)

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if _, err := db.Pool.Exec(ctx,
		"TRUNCATE reservations, operations, products RESTART IDENTITY"); err != nil {
		t.Fatalf("reset test database: %v", err)
	}

	productRepo := repository.NewProductRepository(db)
	operationRepo := repository.NewOperationRepository(db)

	productService := service.NewProductService(productRepo, operationRepo)
	operationService := service.NewOperationService(operationRepo)

	mux := http.NewServeMux()
	handler.NewProductHandler(productService).RegisterRoutes(mux)
	handler.NewOperationHandler(operationService).RegisterRoutes(mux)

	return &testAPI{mux: mux, db: db}
}

func request(api *testAPI, method, path, body string) *httptest.ResponseRecorder {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	req := httptest.NewRequestWithContext(ctx, method, path, strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")

	res := httptest.NewRecorder()
	api.mux.ServeHTTP(res, req)
	return res
}

func expectStatus(t *testing.T, res *httptest.ResponseRecorder, want int) {
	t.Helper()
	if res.Code != want {
		t.Fatalf("expected HTTP %d, got %d: %s", want, res.Code, res.Body.String())
	}
}

func decode[T any](t *testing.T, res *httptest.ResponseRecorder, status int) T {
	t.Helper()
	expectStatus(t, res, status)

	if !strings.HasPrefix(res.Header().Get("Content-Type"), "application/json") {
		t.Fatalf("expected JSON response, got %q", res.Header().Get("Content-Type"))
	}

	var data T
	if err := json.Unmarshal(res.Body.Bytes(), &data); err != nil {
		t.Fatalf("invalid response JSON: %v; body: %s", err, res.Body.String())
	}
	return data
}

func expectError(t *testing.T, res *httptest.ResponseRecorder, status int, code string) {
	t.Helper()
	data := decode[errorResponse](t, res, status)
	if data.Error.Code != code || data.Error.Message == "" || data.Error.Fields == nil {
		t.Fatalf("expected error %q, got %s", code, res.Body.String())
	}
}

func expectUTC(t *testing.T, value string) {
	t.Helper()
	if _, err := time.Parse(time.RFC3339Nano, value); err != nil || !strings.HasSuffix(value, "Z") {
		t.Fatalf("expected UTC RFC3339 timestamp, got %q", value)
	}
}

func productPath(id int64) string {
	return fmt.Sprintf("/api/products/%d", id)
}

func operationPath(id int64) string {
	return productPath(id) + "/operations"
}

func createProduct(t *testing.T, api *testAPI, name string) productResponse {
	t.Helper()
	body, err := json.Marshal(map[string]string{"name": name})
	if err != nil {
		t.Fatal(err)
	}
	res := request(api, http.MethodPost, "/api/products", string(body))
	product := decode[productResponse](t, res, http.StatusCreated)
	if product.ID <= 0 || product.Name != name || product.Balance != 0 || product.Status != "in_stock" {
		t.Fatalf("unexpected new product: %+v", product)
	}
	expectUTC(t, product.CreatedAt)
	return product
}

func getProduct(t *testing.T, api *testAPI, id int64) productDetails {
	t.Helper()
	res := request(api, http.MethodGet, productPath(id), "")
	product := decode[productDetails](t, res, http.StatusOK)
	if product.ID != id || product.Operations == nil {
		t.Fatalf("unexpected product details: %+v", product)
	}
	return product
}

func journal(t *testing.T, api *testAPI) []operationResponse {
	t.Helper()
	res := request(api, http.MethodGet, "/api/operations", "")
	operations := decode[[]operationResponse](t, res, http.StatusOK)
	if operations == nil {
		t.Fatal("journal must be [] instead of null")
	}
	return operations
}

func createOperation(t *testing.T, api *testAPI, id int64, body string) operationResponse {
	t.Helper()
	res := request(api, http.MethodPost, operationPath(id), body)
	op := decode[operationResponse](t, res, http.StatusCreated)

	raw := decode[map[string]json.RawMessage](t, res, http.StatusCreated)
	for _, field := range []string{"id", "product_id", "type", "quantity", "from_status", "to_status", "created_at"} {
		if _, ok := raw[field]; !ok {
			t.Fatalf("operation response is missing %q: %s", field, res.Body.String())
		}
	}
	if op.ID <= 0 || op.ProductID != id {
		t.Fatalf("unexpected operation: %+v", op)
	}
	expectUTC(t, op.CreatedAt)
	return op
}

func TestIntegration(t *testing.T) {
	cfg := startDatabase(t)

	tests := []struct {
		name string
		run  func(*testing.T, *testAPI)
	}{
		{"CreateAndGetProducts", testCreateAndGetProducts},
		{"InvalidProductName", testInvalidProductName},
		{"StockOperations", testStockOperations},
		{"InsufficientStock", testInsufficientStock},
		{"InvalidQuantity", testInvalidQuantity},
		{"MoveOperation", testMoveOperation},
		{"InvalidOperations", testInvalidOperations},
		{"OperationJournal", testOperationJournal},
		{"ProductErrors", testProductErrors},
		{"DeleteProduct", testDeleteProduct},
		{"GetStatuses", testGetStatuses},
		{"ConcurrentOutcome", testConcurrentOutcome},
		{"InternalError", testInternalError},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			tt.run(t, setup(t, cfg))
		})
	}
}

func testCreateAndGetProducts(t *testing.T, api *testAPI) {
	empty := decode[[]productResponse](t, request(api, "GET", "/api/products", ""), 200)
	if empty == nil || len(empty) != 0 {
		t.Fatalf("expected empty list, got %+v", empty)
	}

	monitor := createProduct(t, api, "Monitor")
	keyboard := createProduct(t, api, "Keyboard")
	details := getProduct(t, api, monitor.ID)
	if details.Name != monitor.Name || details.Status != "in_stock" ||
		details.Balance != 0 || len(details.Operations) != 0 {
		t.Fatalf("unexpected product details: %+v", details)
	}

	products := decode[[]productResponse](t, request(api, "GET", "/api/products", ""), 200)
	if len(products) != 2 {
		t.Fatalf("expected two products, got %+v", products)
	}

	found := decode[[]productResponse](t, request(api, "GET", "/api/products?search=KEY", ""), 200)
	if len(found) != 1 || found[0].ID != keyboard.ID {
		t.Fatalf("case-insensitive search failed: %+v", found)
	}

	missing := decode[[]productResponse](t, request(api, "GET", "/api/products?search=missing", ""), 200)
	if missing == nil || len(missing) != 0 {
		t.Fatalf("expected [], got %+v", missing)
	}
}

func testInvalidProductName(t *testing.T, api *testAPI) {
	cases := []struct {
		name string
		body string
	}{
		{"empty", `{"name":""}`},
		{"whitespace", `{"name":"   "}`},
		{"missing_name", `{}`},
		{"null_name", `{"name":null}`},
		{"too_long", fmt.Sprintf(`{"name":"%s"}`, strings.Repeat("a", 201))},
		{"wrong_type", `{"name":123}`},
		{"unknown_field", `{"name":"Monitor","status":"reserved"}`},
		{"invalid_json", `{"name":`},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			expectError(t, request(api, "POST", "/api/products", tc.body), 400, "validation_error")
		})
	}
	products := decode[[]productResponse](t, request(api, "GET", "/api/products", ""), 200)
	if len(products) != 0 {
		t.Fatal("invalid requests created products")
	}
	createProduct(t, api, strings.Repeat("а", 200))
}

func testStockOperations(t *testing.T, api *testAPI) {
	product := createProduct(t, api, "Monitor")

	income := createOperation(t, api, product.ID, `{"type":"income","quantity":10}`)
	if income.Type != "income" || income.Quantity == nil || *income.Quantity != 10 ||
		income.FromStatus != nil || income.ToStatus != nil {
		t.Fatalf("unexpected income: %+v", income)
	}
	if got := getProduct(t, api, product.ID).Balance; got != 10 {
		t.Fatalf("expected balance 10, got %d", got)
	}

	outcome := createOperation(t, api, product.ID, `{"type":"outcome","quantity":3}`)
	if outcome.Type != "outcome" || outcome.Quantity == nil || *outcome.Quantity != 3 ||
		outcome.FromStatus != nil || outcome.ToStatus != nil {
		t.Fatalf("unexpected outcome: %+v", outcome)
	}
	details := getProduct(t, api, product.ID)
	if details.Balance != 7 || len(details.Operations) != 2 {
		t.Fatalf("expected balance 7 and two operations: %+v", details)
	}

	list := decode[[]productResponse](t, request(api, "GET", "/api/products", ""), 200)
	if len(list) != 1 || list[0].Balance != 7 {
		t.Fatalf("incorrect list balance: %+v", list)
	}

	createOperation(t, api, product.ID, `{"type":"outcome","quantity":7}`)
	if got := getProduct(t, api, product.ID).Balance; got != 0 {
		t.Fatalf("expected balance 0, got %d", got)
	}
}

func testInsufficientStock(t *testing.T, api *testAPI) {
	product := createProduct(t, api, "Monitor")

	expectError(t, request(api, "POST", operationPath(product.ID),
		`{"type":"outcome","quantity":1}`), 400, "insufficient_stock")
	createOperation(t, api, product.ID, `{"type":"income","quantity":5}`)
	expectError(t, request(api, "POST", operationPath(product.ID),
		`{"type":"outcome","quantity":6}`), 400, "insufficient_stock")

	p := getProduct(t, api, product.ID)
	if p.Balance != 5 || len(p.Operations) != 1 || len(journal(t, api)) != 1 {
		t.Fatalf("failed outcomes must not modify stock or journal: %+v", p)
	}
}

func testInvalidQuantity(t *testing.T, api *testAPI) {
	product := createProduct(t, api, "Monitor")
	for _, kind := range []string{"income", "outcome"} {
		for _, quantity := range []string{"0", "-1", "100001", "null", "1.5", `"5"`} {
			t.Run(kind+"/"+quantity, func(t *testing.T) {
				body := fmt.Sprintf(`{"type":%q,"quantity":%s}`, kind, quantity)
				expectError(t, request(api, "POST", operationPath(product.ID), body), 400, "validation_error")
			})
		}
		expectError(t, request(api, "POST", operationPath(product.ID),
			fmt.Sprintf(`{"type":%q}`, kind)), 400, "validation_error")
	}
	details := getProduct(t, api, product.ID)
	if details.Balance != 0 || len(details.Operations) != 0 {
		t.Fatalf("invalid operations changed product: %+v", details)
	}
	createOperation(t, api, product.ID, `{"type":"income","quantity":100000}`)
	createOperation(t, api, product.ID, `{"type":"outcome","quantity":1}`)
	if got := getProduct(t, api, product.ID).Balance; got != 99999 {
		t.Fatalf("quantity boundaries failed: %d", got)
	}
}

func testMoveOperation(t *testing.T, api *testAPI) {
	product := createProduct(t, api, "Monitor")
	createOperation(t, api, product.ID, `{"type":"income","quantity":10}`)

	move := createOperation(t, api, product.ID,
		`{"type":"move","from_status":"in_stock","to_status":"reserved"}`)
	if move.Type != "move" || move.Quantity != nil ||
		move.FromStatus == nil || *move.FromStatus != "in_stock" ||
		move.ToStatus == nil || *move.ToStatus != "reserved" {
		t.Fatalf("unexpected move: %+v", move)
	}

	p := getProduct(t, api, product.ID)
	if p.Status != "reserved" || p.Balance != 10 || len(p.Operations) != 2 {
		t.Fatalf("unexpected product after move: %+v", p)
	}
	saved := p.Operations[0]
	if saved.ID != move.ID || saved.FromStatus == nil || *saved.FromStatus != "in_stock" ||
		saved.ToStatus == nil || *saved.ToStatus != "reserved" {
		t.Fatalf("incorrect saved move: %+v", saved)
	}

	createOperation(t, api, product.ID,
		`{"type":"move","from_status":"reserved","to_status":"issued"}`)
	p = getProduct(t, api, product.ID)
	if p.Status != "issued" || p.Balance != 10 || len(p.Operations) != 3 {
		t.Fatalf("unexpected second move: %+v", p)
	}
}

func testInvalidOperations(t *testing.T, api *testAPI) {
	p := createProduct(t, api, "Monitor")

	cases := []struct {
		name string
		body string
	}{
		{"unknown_type", `{"type":"unknown","quantity":1}`},
		{"missing_type", `{"quantity":5}`},
		{"missing_from", `{"type":"move","to_status":"issued"}`},
		{"missing_to", `{"type":"move","from_status":"in_stock"}`},
		{"null_from", `{"type":"move","from_status":null,"to_status":"issued"}`},
		{"null_to", `{"type":"move","from_status":"in_stock","to_status":null}`},
		{"invalid_from", `{"type":"move","from_status":"bad","to_status":"issued"}`},
		{"invalid_to", `{"type":"move","from_status":"in_stock","to_status":"bad"}`},
		{"mismatch", `{"type":"move","from_status":"reserved","to_status":"issued"}`},
		{"move_with_quantity", `{"type":"move","from_status":"in_stock","to_status":"issued","quantity":1}`},
		{"income_with_from", `{"type":"income","quantity":1,"from_status":"in_stock"}`},
		{"outcome_with_to", `{"type":"outcome","quantity":1,"to_status":"issued"}`},
		{"invalid_json", `{"type":`},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			expectError(t, request(api, "POST", operationPath(p.ID), tc.body), 400, "validation_error")
		})
	}
	details := getProduct(t, api, p.ID)
	if details.Status != "in_stock" || details.Balance != 0 ||
		len(details.Operations) != 0 || len(journal(t, api)) != 0 {
		t.Fatalf("invalid operations changed state: %+v", details)
	}
}

func testOperationJournal(t *testing.T, api *testAPI) {
	if len(journal(t, api)) != 0 {
		t.Fatal("expected empty journal")
	}
	p1 := createProduct(t, api, "Monitor")
	p2 := createProduct(t, api, "Keyboard")
	op1 := createOperation(t, api, p1.ID, `{"type":"income","quantity":10}`)
	op2 := createOperation(t, api, p2.ID, `{"type":"income","quantity":2}`)
	op3 := createOperation(t, api, p1.ID, `{"type":"move","from_status":"in_stock","to_status":"issued"}`)

	if _, err := api.db.Pool.Exec(context.Background(),
		"UPDATE operations SET created_at = TIMESTAMPTZ '2026-01-01 00:00:00+00'"); err != nil {
		t.Fatal(err)
	}

	ops := journal(t, api)
	if len(ops) != 3 || ops[0].ID != op3.ID || ops[1].ID != op2.ID || ops[2].ID != op1.ID {
		t.Fatalf("wrong journal order: %+v", ops)
	}
	if ops[0].FromStatus == nil || *ops[0].FromStatus != "in_stock" ||
		ops[0].ToStatus == nil || *ops[0].ToStatus != "issued" {
		t.Fatalf("journal lacks move statuses: %+v", ops[0])
	}
	details := getProduct(t, api, p1.ID)
	if len(details.Operations) != 2 || details.Operations[0].ID != op3.ID ||
		details.Operations[1].ID != op1.ID {
		t.Fatalf("wrong product history: %+v", details.Operations)
	}

	if _, err := api.db.Pool.Exec(context.Background(),
		"UPDATE operations SET created_at = TIMESTAMPTZ '2026-01-02 00:00:00+00' WHERE id = $1",
		op1.ID); err != nil {
		t.Fatal(err)
	}
	ops = journal(t, api)
	if len(ops) != 3 || ops[0].ID != op1.ID || ops[1].ID != op3.ID || ops[2].ID != op2.ID {
		t.Fatalf("expected timestamp-first journal sorting: %+v", ops)
	}
}

func testProductErrors(t *testing.T, api *testAPI) {
	for _, method := range []string{"GET", "DELETE"} {
		expectError(t, request(api, method, "/api/products/123456", ""), 404, "not_found")
	}
	expectError(t, request(api, "POST", "/api/products/123456/operations",
		`{"type":"income","quantity":1}`), 404, "not_found")

	for _, id := range []string{"0", "-1", "abc", "9007199254740992"} {
		path := "/api/products/" + id
		expectError(t, request(api, "GET", path, ""), 400, "validation_error")
		expectError(t, request(api, "DELETE", path, ""), 400, "validation_error")
		expectError(t, request(api, "POST", path+"/operations",
			`{"type":"income","quantity":1}`), 400, "validation_error")
	}
}

func testDeleteProduct(t *testing.T, api *testAPI) {
	p1 := createProduct(t, api, "Monitor")
	p2 := createProduct(t, api, "Keyboard")
	createOperation(t, api, p1.ID, `{"type":"income","quantity":2}`)
	keep := createOperation(t, api, p2.ID, `{"type":"income","quantity":3}`)

	res := request(api, "DELETE", productPath(p1.ID), "")
	expectStatus(t, res, 204)
	if res.Body.Len() != 0 {
		t.Fatal("204 response must have an empty body")
	}
	expectError(t, request(api, "GET", productPath(p1.ID), ""), 404, "not_found")

	ops := journal(t, api)
	if len(ops) != 1 || ops[0].ID != keep.ID {
		t.Fatalf("expected cascade deletion of only p1 operations: %+v", ops)
	}
	if got := getProduct(t, api, p2.ID).Balance; got != 3 {
		t.Fatalf("deleting p1 changed p2 balance: %d", got)
	}
}

func testGetStatuses(t *testing.T, api *testAPI) {
	statuses := decode[[]string](t, request(api, "GET", "/api/statuses", ""), 200)
	if !slices.Equal(statuses, []string{"in_stock", "issued", "reserved"}) {
		t.Fatalf("unexpected statuses: %v", statuses)
	}
}

func testConcurrentOutcome(t *testing.T, api *testAPI) {
	p := createProduct(t, api, "Monitor")
	createOperation(t, api, p.ID, `{"type":"income","quantity":10}`)

	start := make(chan struct{})
	results := make(chan *httptest.ResponseRecorder, 2)
	for i := 0; i < 2; i++ {
		go func() {
			<-start
			results <- request(api, "POST", operationPath(p.ID),
				`{"type":"outcome","quantity":7}`)
		}()
	}
	close(start)

	success, rejected := 0, 0
	for i := 0; i < 2; i++ {
		select {
		case res := <-results:
			switch res.Code {
			case 201:
				success++
			case 400:
				expectError(t, res, 400, "insufficient_stock")
				rejected++
			default:
				t.Fatalf("unexpected response: %d %s", res.Code, res.Body.String())
			}
		case <-time.After(15 * time.Second):
			t.Fatal("concurrent request timed out")
		}
	}
	details := getProduct(t, api, p.ID)
	if success != 1 || rejected != 1 || details.Balance != 3 ||
		len(details.Operations) != 2 {
		t.Fatalf("concurrent stock check failed: success=%d rejected=%d product=%+v",
			success, rejected, details)
	}
}

func testInternalError(t *testing.T, api *testAPI) {
	api.db.Close()
	expectError(t, request(api, "GET", "/api/products", ""), 500, "internal_error")
}
