package hub

import (
	"log"
	"time"

	"go.mongodb.org/mongo-driver/bson/primitive"

	"swiftchat/internal/db"
	"swiftchat/internal/model"
)

type Room struct {
	ID         string
	Clients    map[*Client]bool
	Broadcast  chan model.Message
	Register   chan *Client
	Unregister chan *Client
}

func NewRoom(id string) *Room {
	return &Room{
		ID:         id,
		Clients:    make(map[*Client]bool),
		Broadcast:  make(chan model.Message),
		Register:   make(chan *Client),
		Unregister: make(chan *Client),
	}
}

func (r *Room) Run() {
	log.Printf("[Room %s] Started dedicated broadcast goroutine", r.ID)
	for {
		select {
		case client := <-r.Register:
			r.Clients[client] = true
			log.Printf("[Room %s] Client registered: %s (total: %d)", r.ID, client.Username, len(r.Clients))
		case client := <-r.Unregister:
			if _, ok := r.Clients[client]; ok {
				delete(r.Clients, client)
				close(client.Send)
				log.Printf("[Room %s] Client unregistered: %s (total: %d)", r.ID, client.Username, len(r.Clients))
			}
		case message := <-r.Broadcast:
			// 1. Persist the message in MongoDB
			message.Timestamp = time.Now()
			message.ID = primitive.NewObjectID()
			err := db.SaveMessage(&message)
			if err != nil {
				log.Printf("[Room %s] Error persisting message: %v", r.ID, err)
			}

			// 2. Broadcast to all active clients in the room
			for client := range r.Clients {
				select {
				case client.Send <- message:
				default:
					// If a client's channel is blocked, clean it up
					close(client.Send)
					delete(r.Clients, client)
				}
			}
		}
	}
}
