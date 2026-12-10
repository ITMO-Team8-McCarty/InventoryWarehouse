package main

import (
	"fmt"
	"inventorywarehouse/internal/config"
	"inventorywarehouse/internal/db/postgres"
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

	http.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		logger.Info("Health check")
		w.Write([]byte(`{"status": "ok"}`))
	})

	address := fmt.Sprintf("%s:%d", cfg.HttpHost, cfg.HttpPort)

	logger.Info(
		"Server started",
		zap.String("address", address),
		zap.String("environment", cfg.Env),
	)

	db, err := postgres.New(cfg.Postgres)
	if err != nil {
		logger.Error("Failed to connect to PostgreSQL")
		return
	}
	defer db.Close()

	logger.Info("Connected to PostgreSQL")


	if err := http.ListenAndServe(address, nil); err != nil {
		logger.Fatal("Failed to start server", zap.Error(err))
	}
}
