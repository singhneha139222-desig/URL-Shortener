# SnipLink - URL Shortener

SnipLink is a premium, high-performance URL shortener application built with Node.js, Express, and MongoDB. It allows users to quickly shorten long URLs, create custom aliases, and track clicks and analytics for their links.

## Features
- **URL Shortening:** Convert long URLs into concise, manageable short links.
- **Custom Aliases:** Personalize your short links with custom names (e.g., `snip.link/my-brand`).
- **Expiry Dates:** Set temporary links that automatically expire.
- **Real-time Analytics:** Track link clicks, browser usage, and device data.
- **QR Code Generation:** Automatically generate QR codes for your short links.
- **User Authentication:** Secure signup and login functionality.

## Tech Stack
- **Frontend:** HTML5, CSS3 (Vanilla), JavaScript, Chart.js for analytics.
- **Backend:** Node.js, Express.js.
- **Database:** MongoDB (Mongoose).
- **Authentication:** JSON Web Tokens (JWT).

## Installation & Setup
1. Clone the repository.
2. Run `npm install` in the backend folder.
3. Create a `.env` file and configure `MONGO_URI`, `JWT_SECRET`, and `BASE_URL`.
4. Start the server: `npm start` or `node server.js`.
5. Access the app at `http://localhost:5000`.
