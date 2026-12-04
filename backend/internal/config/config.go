package config

import (
	"fmt"

	"github.com/ilyakaznacheev/cleanenv"
	"github.com/joho/godotenv"
)

type Config struct {
	HttpHost string `env:"HTTP_HOST" env-default:"localhost"`
	HttpPort int    `env:"HTTP_PORT" env-default:"8080"`
	Env      string `env:"ENV" env-default:"dev"`
}

func ParseConfig() (*Config, error) {
	_ = godotenv.Load()
	cfg := &Config{}

	if err := cleanenv.ReadEnv(cfg); err != nil {
		return nil, fmt.Errorf("failed to parse config from env: %w", err)
	}

	return cfg, nil
}
