package main

import (
	"context"
	"errors"
	"flag"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"eneba-marketplace/internal/auth"
	"eneba-marketplace/internal/catalog"
	"eneba-marketplace/internal/checkout"
	"eneba-marketplace/internal/config"
	"eneba-marketplace/internal/db"
	"eneba-marketplace/internal/homepage"
	"eneba-marketplace/internal/httpserver"
	"eneba-marketplace/internal/wallet"
)

func main() {
	seedOnly := flag.Bool("seed-only", false, "run migrations and seed data, then exit")
	flag.Parse()

	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("load config: %v", err)
	}

	ctx := context.Background()
	pool, err := db.NewPool(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("connect database: %v", err)
	}
	defer pool.Close()

	if err := db.Migrate(ctx, pool); err != nil {
		log.Fatalf("run migrations: %v", err)
	}
	log.Println("database migrations up to date")

	if cfg.SeedOnStart || *seedOnly {
		if err := db.Seed(ctx, pool); err != nil {
			log.Fatalf("seed database: %v", err)
		}
		log.Println("database seed completed")
	}

	if *seedOnly {
		return
	}

	tokens := auth.NewTokenManager(cfg.JWTSecret)
	authService := auth.NewService(auth.NewPGStore(pool), tokens)
	authHandler := auth.NewHandler(authService, tokens)

	catalogStore := catalog.NewStore(pool)
	catalogHandler := catalog.NewHandler(catalogStore)

	homepageAssembler := homepage.NewAssembler(homepage.NewPGBlockStore(pool), catalogStore)
	homepageHandler := homepage.NewHandler(homepageAssembler)

	checkoutStore := checkout.NewPGStore(pool)
	checkoutHandler := checkout.NewHandler(checkoutStore)

	walletStore := wallet.NewPGStore(pool)
	walletHandler := wallet.NewHandler(walletStore)

	router := httpserver.NewRouter(cfg.CORSOrigin, httpserver.Dependencies{
		Pinger:   pool,
		Auth:     authHandler,
		Catalog:  catalogHandler,
		Homepage: homepageHandler,
		Checkout: checkoutHandler,
		Wallet:   walletHandler,
	})

	srv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           router,
		ReadHeaderTimeout: 10 * time.Second,
	}

	go func() {
		log.Printf("API server listening on :%s", cfg.Port)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("listen: %v", err)
		}
	}()

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, syscall.SIGINT, syscall.SIGTERM)
	<-stop

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		log.Printf("graceful shutdown error: %v", err)
	}
	log.Println("server stopped")
}
