package migrations

import (
	"errors"
	"fmt"
	"net"
	"net/url"

	"inventorywarehouse/internal/db/postgres"

	"github.com/golang-migrate/migrate/v4"
	_ "github.com/golang-migrate/migrate/v4/database/pgx/v5"
	_ "github.com/golang-migrate/migrate/v4/source/file"
)

func Up(config postgres.Config) error {
	dataSource := url.URL{
		Scheme:   "pgx5",
		User:     url.UserPassword(config.Username, config.Password),
		Host:     net.JoinHostPort(config.Host, config.Port),
		Path:     "/" + config.DBName,
		RawQuery: "sslmode=disable&x-multi-statement=true",
	}

	m, err := migrate.New(
		"file://migrations",
		dataSource.String(),
	)
	if err != nil {
		return fmt.Errorf("create migrator: %w", err)
	}
	defer m.Close()

	if err := m.Up(); err != nil && !errors.Is(err, migrate.ErrNoChange) {
		return fmt.Errorf("apply migrations: %w", err)
	}

	return nil
}
