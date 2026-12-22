package postgres

import (
	"context"
	"net"
	"net/url"

	"github.com/jackc/pgx/v5/pgxpool"
)

type Config struct {
	Username string `env:"POSTGRES_USER"     env-default:"postgres"`
	Password string `env:"POSTGRES_PASSWORD" env-default:"postgres"`
	Host     string `env:"POSTGRES_HOST"     env-default:"db"`
	Port     string `env:"POSTGRES_PORT"     env-default:"5432"`
	DBName   string `env:"POSTGRES_DB"       env-default:"postgres"`
}

type Database struct {
	Pool *pgxpool.Pool
}

func New(config Config) (*Database, error) {
	dataSource := url.URL{
		Scheme:   "postgres",
		User:     url.UserPassword(config.Username, config.Password),
		Host:     net.JoinHostPort(config.Host, config.Port),
		Path:     "/" + config.DBName,
		RawQuery: "sslmode=disable",
	}

	pool, err := pgxpool.New(context.Background(), dataSource.String())
	if err != nil {
		return nil, err
	}

	err = pool.Ping(context.Background())
	if err != nil {
		pool.Close()
		return nil, err
	}

	return &Database{
		Pool: pool,
	}, nil
}

func (d *Database) Close() {
	if d.Pool != nil {
		d.Pool.Close()
	}
}
