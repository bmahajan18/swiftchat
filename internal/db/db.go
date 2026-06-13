package db

import (
	"context"
	"errors"
	"time"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"

	"swiftchat/config"
	"swiftchat/internal/model"
)

var (
	Client   *mongo.Client
	Database *mongo.Database
)

func Connect(cfg *config.Config) error {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	clientOpts := options.Client().ApplyURI(cfg.MongoURI)
	client, err := mongo.Connect(ctx, clientOpts)
	if err != nil {
		return err
	}

	err = client.Ping(ctx, nil)
	if err != nil {
		return err
	}

	Client = client
	Database = client.Database(cfg.DBName)
	return nil
}

// User operations
func SaveUser(user *model.User) error {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	collection := Database.Collection("users")
	
	// Check if username already exists
	var existing model.User
	err := collection.FindOne(ctx, bson.M{"username": user.Username}).Decode(&existing)
	if err == nil {
		return errors.New("username already exists")
	} else if err != mongo.ErrNoDocuments {
		return err
	}

	_, err = collection.InsertOne(ctx, user)
	return err
}

func GetUserByUsername(username string) (*model.User, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	collection := Database.Collection("users")
	var user model.User
	err := collection.FindOne(ctx, bson.M{"username": username}).Decode(&user)
	if err != nil {
		return nil, err
	}
	return &user, nil
}

// Room operations
func SaveRoom(room *model.Room) error {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	collection := Database.Collection("rooms")

	// Check if room ID already exists
	var existing model.Room
	err := collection.FindOne(ctx, bson.M{"_id": room.ID}).Decode(&existing)
	if err == nil {
		return errors.New("room ID already exists")
	} else if err != mongo.ErrNoDocuments {
		return err
	}

	_, err = collection.InsertOne(ctx, room)
	return err
}

func GetRooms() ([]model.Room, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	collection := Database.Collection("rooms")
	cursor, err := collection.Find(ctx, bson.M{}, options.Find().SetSort(bson.M{"created_at": 1}))
	if err != nil {
		return nil, err
	}
	defer cursor.Close(ctx)

	var rooms []model.Room
	if err := cursor.All(ctx, &rooms); err != nil {
		return nil, err
	}
	if rooms == nil {
		rooms = []model.Room{}
	}
	return rooms, nil
}

func RoomExists(roomID string) (bool, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	collection := Database.Collection("rooms")
	count, err := collection.CountDocuments(ctx, bson.M{"_id": roomID})
	if err != nil {
		return false, err
	}
	return count > 0, nil
}

// Message operations
func SaveMessage(msg *model.Message) error {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	collection := Database.Collection("messages")
	_, err := collection.InsertOne(ctx, msg)
	return err
}

func GetMessageHistory(roomID string, limit int64) ([]model.Message, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	collection := Database.Collection("messages")
	findOptions := options.Find().
		SetSort(bson.M{"timestamp": -1}). // Get latest messages first
		SetLimit(limit)

	cursor, err := collection.Find(ctx, bson.M{"room_id": roomID}, findOptions)
	if err != nil {
		return nil, err
	}
	defer cursor.Close(ctx)

	var messages []model.Message
	if err := cursor.All(ctx, &messages); err != nil {
		return nil, err
	}

	// Reverse messages to return them in chronological order
	for i, j := 0, len(messages)-1; i < j; i, j = i+1, j-1 {
		messages[i], messages[j] = messages[j], messages[i]
	}

	if messages == nil {
		messages = []model.Message{}
	}
	return messages, nil
}
