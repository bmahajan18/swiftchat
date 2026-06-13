package main

import (
	"log"
	"net/http"

	"swiftchat/config"
	"swiftchat/internal/auth"
	"swiftchat/internal/db"
	"swiftchat/internal/handler"
	"swiftchat/internal/hub"
)

func main() {
	log.Println("Initializing SwiftChat server...")

	// 1. Load config
	cfg := config.Load()

	// 2. Connect to MongoDB
	if err := db.Connect(cfg); err != nil {
		log.Fatalf("Failed to connect to MongoDB: %v", err)
	}
	log.Println("Connected to MongoDB successfully.")

	// 3. Initialize Authentication secret
	auth.InitAuth(cfg)

	// 4. Initialize WebSocket Hub
	h := hub.NewHub()

	// 5. Initialize Handler
	hand := handler.NewHandler(h)

	// 6. Setup Mux Router (Go 1.22+ wildcard routing)
	mux := http.NewServeMux()

	// Static asset routing
	mux.HandleFunc("GET /", func(w http.ResponseWriter, r *http.Request) {
		http.ServeFile(w, r, "./web/index.html")
	})
	mux.HandleFunc("GET /app.css", func(w http.ResponseWriter, r *http.Request) {
		http.ServeFile(w, r, "./web/app.css")
	})
	mux.HandleFunc("GET /app.js", func(w http.ResponseWriter, r *http.Request) {
		http.ServeFile(w, r, "./web/app.js")
	})

	// Public API Endpoints
	mux.HandleFunc("POST /register", hand.Register)
	mux.HandleFunc("POST /login", hand.Login)

	// Protected API Endpoints (wrapped with JWTMiddleware)
	mux.Handle("POST /rooms", auth.JWTMiddleware(http.HandlerFunc(hand.CreateRoom)))
	mux.Handle("GET /rooms", auth.JWTMiddleware(http.HandlerFunc(hand.GetRooms)))
	mux.Handle("GET /rooms/{roomID}/messages", auth.JWTMiddleware(http.HandlerFunc(hand.GetMessages)))
	mux.Handle("GET /ws/{roomID}", auth.JWTMiddleware(http.HandlerFunc(hand.HandleWS)))

	// Start server
	log.Printf("SwiftChat server starting on port %s...", cfg.Port)
	if err := http.ListenAndServe(":"+cfg.Port, mux); err != nil {
		log.Fatalf("Server error: %v", err)
	}
}
