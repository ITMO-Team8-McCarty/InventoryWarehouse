package main

import (
	"fmt"
	"inventorywarehouse/internal/config"
	"inventorywarehouse/internal/db/postgres"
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
		logger.Error("Failed to connect to PostgreSQL")
		return
	}
	defer db.Close()
	logger.Info("Connected to PostgreSQL")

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
	if err := http.ListenAndServe(address, nil); err != nil {
		logger.Fatal("Failed to start server", zap.Error(err))
	}
}
