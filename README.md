
# 2048 Multiplayer

A real-time multiplayer version of the classic 2048 game, built with Next.js, TypeScript, and WebSockets. Play with a friend and see your moves synchronized in real-time!

![Game Screenshot](https://i.imgur.com/example.png) <!-- Placeholder image -->

## Features

- **Real-time Multiplayer:** Moves are synchronized between two players using WebSockets.
- **Pastel Color Scheme:** A beautiful and modern pastel color palette.
- **Responsive Design:** Play on any device, from a small phone to a large desktop.
- **Self-hostable:** Easily deploy your own instance using Docker.

## Getting Started

These instructions will get you a copy of the project up and running on your local machine for development and testing purposes.

### Prerequisites

- [Node.js](https://nodejs.org/) (v20 or later)
- [pnpm](https://pnpm.io/)

### Installation & Running

1.  **Clone the repository:**
    ```bash
    git clone https://github.com/your-username/2048-multiplayer.git
    cd 2048-multiplayer
    ```

2.  **Install dependencies:**
    ```bash
    pnpm install
    ```

3.  **Run the development server:**

    This will start both the Next.js frontend and the WebSocket server concurrently.
    ```bash
    pnpm dev
    ```

4.  **Open two browser windows:**

    Open [http://localhost:3010](http://localhost:3010) in two separate browser windows or tabs. When you make a move in one window, you will see it reflected in the other.

## Self-Hosting with Docker

You can easily deploy this application using Docker.

1.  **Build the Docker image:**
    ```bash
    docker build -t 2048-multiplayer .
    ```

2.  **Run the Docker container:**
    ```bash
    docker run -p 3010:3010 -p 8080:8080 2048-multiplayer
    ```

    This will start the application and expose the following ports:
    - `3010`: The Next.js application
    - `8080`: The WebSocket server

    You can now access the application by navigating to `http://localhost:3010` in your browser.

## Built With

- [Next.js](https://nextjs.org/) - React Framework
- [TypeScript](https://www.typescriptlang.org/) - Typed JavaScript
- [ws](https://github.com/websockets/ws) - WebSocket library
- [Docker](https://www.docker.com/) - Containerization

