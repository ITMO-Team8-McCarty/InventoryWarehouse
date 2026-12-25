package main

import (
	"fmt"

	"inventorywarehouse/internal/config"
	"inventorywarehouse/internal/db/postgres"
	"inventorywarehouse/internal/handler"
	"inventorywarehouse/internal/repository"
	"inventorywarehouse/internal/service"
	"inventorywarehouse/internal/utils"
	"inventorywarehouse/migrations"

	"net/http"

	"go.uber.org/zap"
)

func main() {
	logger, _ := zap.NewProduction()
	defer logger.Sync()

	cfg, errParse := config.ParseConfig()
	if errParse != nil {
		logger.Fatal("failed to parse config: ", zap.Error(errParse))
	}

	if err := migrations.Up(cfg.Postgres); err != nil {
		logger.Fatal("Failed to apply migrations", zap.Error(err))
	}

	db, err := postgres.New(cfg.Postgres)
	if err != nil {
		logger.Fatal("Failed to connect to PostgreSQL")
		return
	}
	defer db.Close()
	logger.Info("Connected to PostgreSQL")

	productRepo := repository.NewProductRepository(db)
	operationRepo := repository.NewOperationRepository(db)

	productService := service.NewProductService(
		productRepo,
		operationRepo,
	)

	operationService := service.NewOperationService(operationRepo)

	productHandler := handler.NewProductHandler(productService)
	operationHandler := handler.NewOperationHandler(operationService)

	mux := http.NewServeMux()

	productHandler.RegisterRoutes(mux)
	operationHandler.RegisterRoutes(mux)
	mux.Handle("/api/", http.NotFoundHandler())
	mux.Handle("/", http.FileServer(http.Dir("web/dist")))

	address := fmt.Sprintf("%s:%d", cfg.HttpHost, cfg.HttpPort)

	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		logger.Info("Health check")
		utils.WriteJSON(w, http.StatusOK, map[string]string{
			"status": "ok",
		})
	})

	logger.Info(
		"Server started",
		zap.String("address", address),
		zap.String("environment", cfg.Env),
	)

	if err := http.ListenAndServe(address, mux); err != nil {
		logger.Fatal("Failed to start server", zap.Error(err))
	}
}
