# SwiftChat

A lightweight, real-time chat server with multiple chat rooms/channels, featuring JWT-based user authentication and room message history persistence in MongoDB. Built using Go's standard library `net/http` (no external routing framework) and Gorilla WebSockets, alongside a premium dark glassmorphic single-page frontend.

## Features

- **Multi-room Channels**: Users can create new rooms and join any room from the channels list.
- **Real-time Bidirectional Messaging**: Uses Gorilla WebSockets to broadcast messages instantly to all users connected to the same room.
- **JWT-Based Authentication**: Manually coded middleware chain for securing routes (`POST /rooms`, `GET /rooms`, `GET /rooms/:roomID/messages`, and `GET /ws/:roomID`).
- **MongoDB Persistence**: Chat history is persisted and retrieved chronologically when joining a room.
- **Premium SPA Frontend**: Custom glassmorphic responsive layout, autocomplete forms, password visibility toggles, and native modals with click-outside light dismiss.

---

## Technical Architecture

- **Go 1.22+ Standard Routing**: Wildcard pattern routing in standard `http.ServeMux` (e.g. `GET /rooms/{roomID}/messages`).
- **Hub Pattern Concurrency**:
  - A thread-safe central `Hub` coordinates active room lifecycles.
  - Each active room runs in its own dedicated broadcasting goroutine.
  - Every user WebSocket client connection utilizes independent, dedicated read and write pump goroutines.

---

## Prerequisites

- **Go**: 1.22 or higher (tested on Go 1.26)
- **MongoDB**: Running instance accessible via port `27017`

---

## Environment Variables

SwiftChat loads configuration options from the following environment variables (with default values provided):

| Environment Variable | Default Value | Description |
|---|---|---|
| `PORT` | `8080` | Port the server listens on |
| `MONGO_URI` | `mongodb://localhost:27017` | Connection string for MongoDB |
| `DB_NAME` | `swiftchat` | MongoDB database name |
| `JWT_SECRET` | `swiftchat-secret-key-change-me` | Key used to sign authentication tokens |

---

## Running the Server

1. **Verify MongoDB is running**: Ensure you have MongoDB running locally on port `27017`.
2. **Clone/Place directory**: Ensure files are in the directory.
3. **Run the server**:
   ```bash
   go run cmd/main.go
   ```
4. **Access the Web Interface**: Open your browser and navigate to:
   ```
   http://localhost:8080
   ```

---

## Manual Verification Guide

To test the multi-client real-time synchronization:

1. Open `http://localhost:8080` in your web browser.
2. Click **Register** to create a new user account (e.g. `user1`).
3. Log in with the registered credentials.
4. Click **+ Create** next to Channels, enter a channel name (e.g., `General Chat`), and click **Create Channel**.
5. Open a second browser window (e.g. incognito mode or another browser) and navigate to `http://localhost:8080`.
6. Register and log in as a second user (e.g. `user2`).
7. You should see `# General Chat` in the channels list. Click on it to join.
8. Send messages from `user1` and watch them appear instantly in `user2`'s browser window.
9. Refresh the page for both users and verify that the message history loads from MongoDB.
