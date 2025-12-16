# Database Migration Suite

A modern web application for database migration and transformation operations.

## Features

- **Database Connections**: Connect to SQL Server databases with authentication
- **Table Selection**: Browse and select tables from your database
- **Data Operations**: Apply transformations, joins, filters, and other operations
- **Real-time Validation**: Actual database connection testing and table fetching

## Setup

### Prerequisites

- Node.js (v16 or higher)
- SQL Server instance running locally or remotely

### Installation

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```

### Running the Application

1. **Start the Backend API Server** (handles database connections):
   ```bash
   npm run server
   ```
   The server will run on `http://localhost:3001`

2. **Start the Frontend** (in a separate terminal):
   ```bash
   npm run dev
   ```
   The frontend will run on `http://localhost:5173`

3. **Or run both together**:
   ```bash
   npm run dev:full
   ```

## Connecting to SQL Server

1. Open the application in your browser
2. Select "SQL Server" as the database type
3. Enter your connection details:
   - **Host**: Your SQL Server host (e.g., `localhost`, `192.168.1.100`)
   - **Port**: SQL Server port (default: `1433`)
   - **Database**: Your database name
   - **Username**: SQL Server username
   - **Password**: SQL Server password

4. Click "Connect Database" to test the connection
5. If successful, proceed to select tables from your database

## API Endpoints

- `POST /api/test-connection` - Test database connection
- `POST /api/get-tables` - Fetch tables from connected database
- `GET /api/health` - Health check

## Architecture

- **Frontend**: React + TypeScript + Vite + Tailwind CSS + Shadcn/ui
- **Backend**: Node.js + Express + MSSQL
- **Database**: SQL Server (with potential for PostgreSQL support)

## Security Notes

- The backend server includes CORS support for development
- Connection strings are handled securely on the server side
- For production deployment, configure proper SSL/TLS encryption
- Set `encrypt: true` and `trustServerCertificate: false` for production SQL Server connections

## Troubleshooting

### Connection Issues

- Ensure SQL Server is running and accessible
- Check firewall settings allow connections on port 1433
- Verify SQL Server authentication mode allows SQL Server authentication
- Confirm username/password are correct

### Port Conflicts

- Backend API runs on port 3001 by default
- Frontend runs on port 5173 by default
- Change ports using environment variables if needed

## Development

### Available Scripts

- `npm run dev` - Start frontend development server
- `npm run server` - Start backend API server
- `npm run dev:full` - Start both frontend and backend
- `npm run build` - Build for production
- `npm run lint` - Run ESLint

### Project Structure

```
├── src/
│   ├── components/     # React components
│   ├── pages/         # Page components
│   ├── lib/           # Utilities and services
│   └── hooks/         # Custom React hooks
├── server.cjs         # Backend API server
├── package.json
└── README.md
