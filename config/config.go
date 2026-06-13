package config

import (
	"os"
)

type Config struct {
	Port      string
	MongoURI  string
	DBName    string
	JWTSecret []byte
}

func Load() *Config {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	mongoURI := os.Getenv("MONGO_URI")
	if mongoURI == "" {
		mongoURI = "mongodb://localhost:27017"
	}

	dbName := os.Getenv("DB_NAME")
	if dbName == "" {
		dbName = "swiftchat"
	}

	jwtSecret := os.Getenv("JWT_SECRET")
	if jwtSecret == "" {
		jwtSecret = "swiftchat-secret-key-change-me"
	}

	return &Config{
		Port:      port,
		MongoURI:  mongoURI,
		DBName:    dbName,
		JWTSecret: []byte(jwtSecret),
	}
}
